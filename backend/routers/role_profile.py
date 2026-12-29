"""
Module 1 - role-based profile data (Phase 5).

GET /users/me/permissions   -> what my role may do (any logged-in user)
GET /users/me/shop-summary  -> my shops, listings, orders received, sales
                               (vendors only: 403 for everyone else)
GET /users/me/shop-orders              -> orders on my deals (optional ?status=)
GET /users/me/shop-orders/{id}         -> one of those orders
POST /users/me/shop-orders/{id}/cancel -> cancel an order that is still waiting
                               (vendors only; completing an order goes through
                               POST /redemptions/verify with the customer's code)

The role comes from the users table on the server (dependencies/auth.py),
never from the app, so changing anything in the app cannot unlock another
role's data. A vendor only ever sees shops where vendors.owner_id is their id.
"""

from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from core.permissions import permissions_for
from core.supabase_admin import get_supabase_admin
from core.vendor_orders import build_vendor_order, count_by_status
from core.vendor_stats import summarise_shop
from dependencies.auth import CurrentUser, get_current_user, require_role

router = APIRouter()

DEAL_COLUMNS = (
    "id, vendor_id, title, status, stock_quantity, current_price, original_price, "
    "expiry_date, student_only, image_url, created_at"
)
# No student_id: vendors see their orders, not who placed them.
CLAIM_COLUMNS = "id, deal_id, status, locked_price, created_at, redeemed_at, expires_at"


@router.get("/me/permissions")
def my_permissions(current_user: CurrentUser = Depends(get_current_user)):
    return permissions_for(current_user.role)


@router.get("/me/shop-summary")
def my_shop_summary(current_user: CurrentUser = Depends(require_role("vendor"))):
    supabase = get_supabase_admin()
    shops = (
        supabase.table("vendors")
        .select("id, name, category, is_active, is_halal, latitude, longitude, created_at")
        .eq("owner_id", current_user.id)
        .order("created_at")
        .execute()
    ).data

    shop_ids = [shop["id"] for shop in shops]
    deals = claims = []
    if shop_ids:
        deals = (
            supabase.table("deals").select(DEAL_COLUMNS).in_("vendor_id", shop_ids).limit(1000).execute()
        ).data
        deal_ids = [deal["id"] for deal in deals]
        if deal_ids:
            claims = (
                supabase.table("redemptions").select(CLAIM_COLUMNS).in_("deal_id", deal_ids).limit(5000).execute()
            ).data

    return {
        "account": {
            "full_name": current_user.profile.get("full_name"),
            "account_status": current_user.profile["account_status"],
            "member_since": current_user.profile.get("created_at"),
        },
        "shops": shops,
        **summarise_shop(deals, claims, datetime.now(timezone.utc)),
    }


# ---------------------------------------------------------------------------
# Orders received (vendors only)
# ---------------------------------------------------------------------------
# student_id is only used here to look up a short name; it is never returned.
VENDOR_ORDER_COLUMNS = (
    "id, student_id, status, locked_price, created_at, redeemed_at, cancelled_at, expires_at, "
    "deals!inner(id, title, category, original_price, stock_quantity, image_url, vendor_id, vendors(name))"
)
ORDER_LIMIT = 500


def load_vendor_orders(vendor_user_id: str, order_id: UUID | None = None) -> list[dict]:
    """Orders on deals of shops this user owns, newest first."""
    supabase = get_supabase_admin()
    shops = supabase.table("vendors").select("id").eq("owner_id", vendor_user_id).execute().data
    if not shops:
        return []

    query = (
        supabase.table("redemptions")
        .select(VENDOR_ORDER_COLUMNS)
        .in_("deals.vendor_id", [shop["id"] for shop in shops])
    )
    if order_id:
        query = query.eq("id", str(order_id))
    rows = query.order("created_at", desc=True).limit(ORDER_LIMIT).execute().data

    user_ids = sorted({row["student_id"] for row in rows if row.get("student_id")})
    users: dict[str, dict] = {}
    for i in range(0, len(user_ids), 100):  # in parts, so the request URL stays short
        found = (
            supabase.table("users")
            .select("id, full_name, verification_status, deleted_at")
            .in_("id", user_ids[i : i + 100])
            .execute()
        ).data
        users.update({user["id"]: user for user in found})

    now = datetime.now(timezone.utc)
    return [build_vendor_order(row, users, now) for row in rows]


def get_vendor_order(vendor_user_id: str, order_id: UUID) -> dict:
    orders = load_vendor_orders(vendor_user_id, order_id)
    if not orders:
        # Same answer for another shop's order, so nothing is revealed.
        raise HTTPException(status_code=404, detail="Order not found")
    return orders[0]


@router.get("/me/shop-orders")
def list_shop_orders(
    status: Literal["reserved", "completed", "cancelled", "expired"] | None = None,
    current_user: CurrentUser = Depends(require_role("vendor")),
):
    orders = load_vendor_orders(current_user.id)
    return {
        "orders": [o for o in orders if status is None or o["status"] == status],
        # Counts always cover all orders, whatever filter is selected.
        "counts": count_by_status(orders),
        "total": len(orders),
    }


@router.get("/me/shop-orders/{order_id}")
def get_shop_order(order_id: UUID, current_user: CurrentUser = Depends(require_role("vendor"))):
    return {"order": get_vendor_order(current_user.id, order_id)}


@router.post("/me/shop-orders/{order_id}/cancel")
def cancel_shop_order(order_id: UUID, current_user: CurrentUser = Depends(require_role("vendor"))):
    """Cancel an order that is still waiting, e.g. because the food ran out.

    A claim reserves no stock, so there is nothing to put back.
    """
    order = get_vendor_order(current_user.id, order_id)
    if order["status"] != "reserved":
        raise HTTPException(status_code=409, detail=f"This order is already {order['status_label'].lower()}")
    result = (
        get_supabase_admin()
        .table("redemptions")
        .update({"status": "cancelled", "cancelled_at": datetime.now(timezone.utc).isoformat(), "backup_code": None})
        .eq("id", str(order_id))
        .eq("status", "reserved")  # loses safely if it was collected a moment ago
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=409, detail="This order was just collected or cancelled")
    return {"order": get_vendor_order(current_user.id, order_id)}
