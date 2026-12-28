"""
Module 1 - account settings for the logged-in user (Phase 4).

GET    /users/me/food-profile  -> allergies, price range, pickup shops (+ choices)
PUT    /users/me/food-profile  -> save them
GET    /users/me/settings      -> notification and privacy choices
PUT    /users/me/settings      -> save them
POST   /users/me/avatar        -> upload a profile photo (base64 JPEG/PNG/WebP, max 2 MB)
DELETE /users/me/avatar        -> remove the profile photo
DELETE /users/me               -> delete my account (anonymise; see sql/013)

Password and email changes are done in the app with Supabase Auth directly
(the user's own login session), not here.

Security: every endpoint only touches the logged-in user's own rows (the id
comes from the verified login token). The new tables can only be written
through this backend (sql/013 gives app users read-only access).
"""

import base64
import binascii
import logging
import time
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from postgrest.exceptions import APIError
from pydantic import BaseModel, ConfigDict, Field, model_validator

from core.supabase_admin import get_supabase_admin
from dependencies.auth import CurrentUser, get_current_user

router = APIRouter()
logger = logging.getLogger(__name__)

SETUP_MESSAGE = "This feature is not set up on the server yet (run sql/013_profile_settings.sql)."

# Must match the CHECK constraint in sql/013_profile_settings.sql.
Allergy = Literal["peanuts", "tree_nuts", "dairy", "eggs", "gluten", "soy", "seafood", "shellfish", "sesame"]

DEFAULT_FOOD_PROFILE = {"allergies": [], "price_min": None, "price_max": None, "pickup_vendor_ids": []}
DEFAULT_SETTINGS = {
    "notify_new_deals": True,
    "notify_order_updates": True,
    "notify_promotions": False,
    "personalised_recommendations": True,
}


def run(query):
    """Execute a query; a missing table means sql/013 has not been run."""
    try:
        return query.execute()
    except APIError as error:
        logger.warning("Account settings query failed: %s", error.message)
        raise HTTPException(status_code=503, detail=SETUP_MESSAGE) from error


# ---------------------------------------------------------------------------
# Food profile
# ---------------------------------------------------------------------------
class FoodProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    allergies: list[Allergy] = Field(default_factory=list, max_length=9)
    price_min: float | None = Field(default=None, ge=0, le=1000)
    price_max: float | None = Field(default=None, gt=0, le=1000)
    pickup_vendor_ids: list[UUID] = Field(default_factory=list, max_length=20)

    @model_validator(mode="after")
    def check_range(self):
        if self.price_min is not None and self.price_max is not None and self.price_min > self.price_max:
            raise ValueError("The minimum price cannot be higher than the maximum price")
        return self


def active_shops() -> list[dict]:
    return (
        get_supabase_admin()
        .table("vendors")
        .select("id, name, category")
        .eq("is_active", True)
        .order("name")
        .execute()
    ).data


@router.get("/me/food-profile")
def get_food_profile(current_user: CurrentUser = Depends(get_current_user)):
    rows = run(
        get_supabase_admin()
        .table("user_food_profile")
        .select("allergies, price_min, price_max, pickup_vendor_ids")
        .eq("user_id", current_user.id)
    ).data
    return {
        "food_profile": rows[0] if rows else DEFAULT_FOOD_PROFILE,
        # The tag preferences (diet, taste, meal type) stay in users.preferences.
        "preferences": current_user.profile.get("preferences") or [],
        "shops": active_shops(),
    }


@router.put("/me/food-profile")
def save_food_profile(payload: FoodProfileUpdate, current_user: CurrentUser = Depends(get_current_user)):
    vendor_ids = list(dict.fromkeys(str(v) for v in payload.pickup_vendor_ids))
    if vendor_ids:
        known = {shop["id"] for shop in active_shops()}
        unknown = [v for v in vendor_ids if v not in known]
        if unknown:
            raise HTTPException(status_code=422, detail="One of the chosen pickup shops is not available")

    row = {
        "user_id": current_user.id,
        "allergies": list(dict.fromkeys(payload.allergies)),
        "price_min": payload.price_min,
        "price_max": payload.price_max,
        "pickup_vendor_ids": vendor_ids,
    }
    result = run(get_supabase_admin().table("user_food_profile").upsert(row, on_conflict="user_id"))
    saved = result.data[0]
    return {"food_profile": {k: saved[k] for k in DEFAULT_FOOD_PROFILE}}


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------
class SettingsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    notify_new_deals: bool | None = None
    notify_order_updates: bool | None = None
    notify_promotions: bool | None = None
    personalised_recommendations: bool | None = None


def read_settings(user_id: str) -> dict:
    rows = run(
        get_supabase_admin().table("user_settings").select(", ".join(DEFAULT_SETTINGS)).eq("user_id", user_id)
    ).data
    return {**DEFAULT_SETTINGS, **(rows[0] if rows else {})}


@router.get("/me/settings")
def get_settings(current_user: CurrentUser = Depends(get_current_user)):
    return {"settings": read_settings(current_user.id)}


@router.put("/me/settings")
def save_settings(payload: SettingsUpdate, current_user: CurrentUser = Depends(get_current_user)):
    changes = payload.model_dump(exclude_none=True)
    if not changes:
        raise HTTPException(status_code=400, detail="No changes were provided")
    merged = {**read_settings(current_user.id), **changes, "user_id": current_user.id}
    run(get_supabase_admin().table("user_settings").upsert(merged, on_conflict="user_id"))
    return {"settings": read_settings(current_user.id)}


# ---------------------------------------------------------------------------
# Profile photo
# ---------------------------------------------------------------------------
AVATAR_BUCKET = "avatars"
MAX_AVATAR_BYTES = 2 * 1024 * 1024
EXTENSIONS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}


def detect_image_type(data: bytes) -> str | None:
    """Trust the file's first bytes, not the name or type the app claims."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


class AvatarUpload(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # base64 of a 2 MB file is about 2.7 million characters
    image_base64: str = Field(min_length=100, max_length=2_900_000)


def remove_avatar_files(user_id: str) -> None:
    bucket = get_supabase_admin().storage.from_(AVATAR_BUCKET)
    try:
        files = bucket.list(user_id)
        paths = [f"{user_id}/{f['name']}" for f in files if f.get("name")]
        if paths:
            bucket.remove(paths)
    except Exception as error:  # an old file left behind is not worth failing for
        logger.warning("Could not remove old avatar files: %s", error)


@router.post("/me/avatar")
def upload_avatar(payload: AvatarUpload, current_user: CurrentUser = Depends(get_current_user)):
    try:
        data = base64.b64decode(payload.image_base64, validate=True)
    except (binascii.Error, ValueError) as error:
        raise HTTPException(status_code=422, detail="The photo could not be read") from error
    if len(data) > MAX_AVATAR_BYTES:
        raise HTTPException(status_code=413, detail="The photo is too large (max 2 MB)")
    content_type = detect_image_type(data)
    if content_type is None:
        raise HTTPException(status_code=415, detail="Please choose a JPEG, PNG or WebP photo")

    supabase = get_supabase_admin()
    remove_avatar_files(current_user.id)
    # A new file name each time, so phones do not keep showing a cached old photo.
    path = f"{current_user.id}/avatar-{int(time.time())}.{EXTENSIONS[content_type]}"
    try:
        supabase.storage.from_(AVATAR_BUCKET).upload(path, data, {"content-type": content_type})
    except Exception as error:
        logger.warning("Avatar upload failed: %s", error)
        raise HTTPException(status_code=503, detail="Could not upload the photo. " + SETUP_MESSAGE) from error

    url = supabase.storage.from_(AVATAR_BUCKET).get_public_url(path).rstrip("?")
    result = run(supabase.table("users").update({"avatar_url": url}).eq("id", current_user.id))
    return {"profile": result.data[0]}


@router.delete("/me/avatar")
def delete_avatar(current_user: CurrentUser = Depends(get_current_user)):
    remove_avatar_files(current_user.id)
    result = run(get_supabase_admin().table("users").update({"avatar_url": None}).eq("id", current_user.id))
    return {"profile": result.data[0]}


# ---------------------------------------------------------------------------
# Account deletion
# ---------------------------------------------------------------------------
class DeleteAccount(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirm: str  # the user must type DELETE


@router.delete("/me", status_code=status.HTTP_200_OK)
def delete_my_account(payload: DeleteAccount, current_user: CurrentUser = Depends(get_current_user)):
    """Delete my account: erase personal details, keep claim history, remove the login."""
    if payload.confirm.strip() != "DELETE":
        raise HTTPException(status_code=400, detail='Type DELETE to confirm')
    if current_user.role != "student":
        # A vendor owns shops and an admin manages others; removing them needs an admin.
        raise HTTPException(
            status_code=403,
            detail="Vendor and administrator accounts can only be closed by an administrator.",
        )

    supabase = get_supabase_admin()
    remove_avatar_files(current_user.id)
    try:
        supabase.rpc("anonymise_user", {"p_user_id": current_user.id}).execute()
    except APIError as error:
        raise HTTPException(status_code=503, detail=SETUP_MESSAGE) from error

    try:
        supabase.auth.admin.delete_user(current_user.id)
    except Exception as error:
        # The account is already anonymised and marked deleted, so it can no
        # longer be used (dependencies/auth.py refuses deleted accounts).
        logger.error("Login removal failed for a deleted account: %s", error)

    return {"deleted": True}
