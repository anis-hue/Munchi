"""
Module 1 - the logged-in user's own profile.

GET   /users/me  -> view my profile
PATCH /users/me  -> edit my full name and phone number
GET   /users/me/impact -> My Munchi Impact, reward points, level, achievements
(see also routers/my_orders.py, routers/account.py and routers/role_profile.py)

Security: both endpoints only ever touch the row whose id comes from the
verified login token (current_user.id). The request body can never choose
which user is updated, and can never change role, account status or
verification status (those are admin-only, see Phase 6).
"""

import re
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from postgrest.exceptions import APIError
from pydantic import BaseModel, ConfigDict, Field, field_validator

from core import rewards
from core.supabase_admin import get_supabase_admin
from dependencies.auth import CurrentUser, get_current_user
from routers import account, my_orders, role_profile

router = APIRouter()
# Phase 4: order history and account settings live in their own files but
# share the /users prefix.
router.include_router(my_orders.router)
router.include_router(account.router)
# Phase 5: role-based profile (permissions, vendor shop summary).
router.include_router(role_profile.router)

# Same rule as the CHECK constraint in sql/001_user_account_module.sql:
# optional +, then 7-20 digits, spaces or dashes. e.g. +60 12-345 6789
PHONE_PATTERN = re.compile(r"^\+?[0-9 -]{7,20}$")


class ProfileUpdate(BaseModel):
    """Fields a user may change on their own profile."""

    # extra="forbid": sending any other field (e.g. "role": "admin") is
    # rejected with a 422 error instead of being silently ignored.
    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, max_length=100)
    phone: str | None = None  # send "" or null to remove the phone number

    @field_validator("full_name")
    @classmethod
    def check_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Full name must be at least 2 characters")
        return value

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if value and not PHONE_PATTERN.fullmatch(value):
            raise ValueError("Enter a valid phone number, e.g. +60 12-345 6789")
        return value


# Must match the CHECK constraint in sql/008_food_preferences.sql.
FoodPreferenceTag = Literal[
    "halal", "vegetarian", "no_pork_lard", "dairy_free", "nut_free",
    "spicy", "sweet", "savory", "comfort_food",
    "rice_mains", "noodles", "snacks_pastries", "drinks_coffee", "ready_to_eat", "groceries",
    "under_rm5", "half_off_plus", "supper",
]


class FoodPreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tags: list[FoodPreferenceTag] = Field(default_factory=list, max_length=18)


@router.put("/me/preferences")
def save_food_preferences(
    payload: FoodPreferences,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Save the logged-in user's food preferences and mark the prompt as done."""
    tags = list(dict.fromkeys(payload.tags))  # drop duplicates, keep order
    result = (
        get_supabase_admin()
        .table("users")
        .update({"preferences": tags, "preferences_onboarded": True})
        .eq("id", current_user.id)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Profile not found")
    return {"profile": result.data[0]}


@router.post("/me/preferences/skip")
def skip_food_preferences(current_user: CurrentUser = Depends(get_current_user)):
    """Mark the first-sign-in prompt as done without saving any tags."""
    result = (
        get_supabase_admin()
        .table("users")
        .update({"preferences_onboarded": True})
        .eq("id", current_user.id)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Profile not found")
    return {"profile": result.data[0]}


@router.get("/me/impact")
def get_my_impact(current_user: CurrentUser = Depends(get_current_user)):
    """My Munchi Impact, reward points, level and achievements.

    Everything is calculated from the user's real completed orders
    (claims with status 'redeemed'). Points are first brought up to date by
    sync_reward_points() (sql/012_rewards.sql), which never awards the same
    claim twice.
    """
    supabase = get_supabase_admin()

    try:
        supabase.rpc("sync_reward_points", {"p_user_id": current_user.id}).execute()
    except APIError as error:
        # Most likely sql/012_rewards.sql has not been run yet.
        raise HTTPException(
            status_code=503,
            detail="Rewards are not set up on the server yet (run sql/012_rewards.sql).",
        ) from error

    orders = (
        supabase.table("redemptions")
        .select("id, locked_price, redeemed_at, deals(original_price, vendor_id)")
        .eq("student_id", current_user.id)
        .eq("status", "redeemed")
        .limit(1000)
        .execute()
    ).data
    completed = [
        {
            "original_price": row["deals"]["original_price"],
            "paid_price": row["locked_price"],
            "vendor_id": row["deals"]["vendor_id"],
        }
        for row in orders
        if row.get("deals")
    ]

    awards = (
        supabase.table("reward_points")
        .select("points, reason, created_at, redemptions(redeemed_at, deals(title))")
        .eq("user_id", current_user.id)
        .order("created_at", desc=True)
        .limit(1000)
        .execute()
    ).data
    total_points = sum(row["points"] for row in awards)
    recent_points = [
        {
            "points": row["points"],
            "reason": row["reason"],
            "awarded_at": row["created_at"],
            "deal_title": ((row.get("redemptions") or {}).get("deals") or {}).get("title"),
        }
        for row in awards[:10]
    ]

    impact = rewards.calculate_impact(completed)
    achievements = rewards.calculate_achievements(impact)
    return {
        "impact": impact,
        "points": {
            "total": total_points,
            "recent": recent_points,
            "rule": {
                "base_per_order": rewards.BASE_POINTS_PER_ORDER,
                "per_rm_saved": 1,
            },
        },
        "level": rewards.calculate_level(total_points),
        "levels": [
            {"key": lv.key, "name": lv.name, "min_points": lv.min_points, "icon": lv.icon}
            for lv in rewards.LEVELS
        ],
        "achievements": achievements,
        "next_achievement": rewards.next_achievement(achievements),
    }


@router.get("/me")
def get_my_profile(current_user: CurrentUser = Depends(get_current_user)):
    """Return the logged-in user's own profile."""
    return {
        "profile": current_user.profile,
        "email_confirmed": current_user.email_confirmed,
    }


@router.patch("/me")
def update_my_profile(
    payload: ProfileUpdate,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Update the logged-in user's own name and/or phone number."""
    # exclude_unset: only include fields the app actually sent, so sending
    # just {"phone": "..."} does not wipe the name.
    updates = payload.model_dump(exclude_unset=True)

    if "full_name" in updates and updates["full_name"] is None:
        del updates["full_name"]  # a name can be changed, but not removed
    if "phone" in updates and not updates["phone"]:
        updates["phone"] = None  # "" means "remove my phone number"

    if not updates:
        raise HTTPException(status_code=400, detail="No changes were provided")

    supabase = get_supabase_admin()
    result = (
        supabase.table("users")
        .update(updates)
        .eq("id", current_user.id)  # always the logged-in user's own row
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Profile not found")
    return {"profile": result.data[0]}
