"""
Module 1 - the logged-in user's own profile.

GET   /users/me  -> view my profile
PATCH /users/me  -> edit my full name and phone number

Security: both endpoints only ever touch the row whose id comes from the
verified login token (current_user.id). The request body can never choose
which user is updated, and can never change role, account status or
verification status (those are admin-only, see Phase 6).
"""

import re
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator

from core.supabase_admin import get_supabase_admin
from dependencies.auth import CurrentUser, get_current_user

router = APIRouter()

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
