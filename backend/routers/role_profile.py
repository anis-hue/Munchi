"""
Module 1 - role-based profile data (Phase 5).

GET /users/me/permissions   -> what my role may do (any logged-in user)
GET /users/me/shop-summary  -> my shops, listings, orders received, sales
                               (vendors only: 403 for everyone else)

The role comes from the users table on the server (dependencies/auth.py),
never from the app, so changing anything in the app cannot unlock another
role's data. A vendor only ever sees shops where vendors.owner_id is their id.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from core.permissions import permissions_for
from core.supabase_admin import get_supabase_admin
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
