"""
Module 1 - "My Orders" (order history) for the logged-in user.

GET /users/me/orders             -> all my orders + totals (optional ?status=)
GET /users/me/orders/{order_id}  -> one of my orders

Read-only: orders are claims in the redemptions table (claims module). Every
query filters by the logged-in user's id from the login token, so a user can
never read someone else's orders, even by guessing an order id.
"""

from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from postgrest.exceptions import APIError

from core import orders as order_rules
from core.supabase_admin import get_supabase_admin
from dependencies.auth import CurrentUser, get_current_user

router = APIRouter()

ORDER_COLUMNS = (
    "id, status, locked_price, qr_token, backup_code, created_at, redeemed_at, "
    "cancelled_at, expires_at, "
    "deals(id, title, category, original_price, image_url, vendors(name, category))"
)


def points_for(user_id: str) -> dict[str, int]:
    """Points earned per claim id (from reward_points, sql/012)."""
    supabase = get_supabase_admin()
    try:
        supabase.rpc("sync_reward_points", {"p_user_id": user_id}).execute()
        rows = (
            supabase.table("reward_points")
            .select("redemption_id, points")
            .eq("user_id", user_id)
            .execute()
        ).data
    except APIError:
        return {}  # rewards not set up yet: show orders without points
    return {row["redemption_id"]: row["points"] for row in rows}


@router.get("/me/orders")
def list_my_orders(
    status: Literal["reserved", "completed", "cancelled", "expired"] | None = None,
    current_user: CurrentUser = Depends(get_current_user),
):
    rows = (
        get_supabase_admin()
        .table("redemptions")
        .select(ORDER_COLUMNS)
        .eq("student_id", current_user.id)
        .order("created_at", desc=True)
        .limit(500)
        .execute()
    ).data

    now = datetime.now(timezone.utc)
    points = points_for(current_user.id)
    all_orders = [order_rules.build_order(row, now, points) for row in rows]

    shown = [o for o in all_orders if status is None or o["status"] == status]
    return {
        "orders": shown,
        # Totals always cover all orders, whatever filter is selected.
        "summary": order_rules.summarise(all_orders),
    }


@router.get("/me/orders/{order_id}")
def get_my_order(order_id: UUID, current_user: CurrentUser = Depends(get_current_user)):
    rows = (
        get_supabase_admin()
        .table("redemptions")
        .select(ORDER_COLUMNS)
        .eq("id", str(order_id))
        .eq("student_id", current_user.id)  # only the user's own order
        .execute()
    ).data
    if not rows:
        raise HTTPException(status_code=404, detail="Order not found")

    now = datetime.now(timezone.utc)
    return {"order": order_rules.build_order(rows[0], now, points_for(current_user.id))}
