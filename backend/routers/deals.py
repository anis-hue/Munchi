"""
Module 2 - Product & Deal Management.

GET    /deals              -> list deals (students see only what they may see)
GET    /deals/{deal_id}    -> one deal (404 if the user may not see it)
POST   /deals              -> create a deal (vendor for own shop, or admin)
PATCH  /deals/{deal_id}    -> change price, discount, stock or status
DELETE /deals/{deal_id}    -> delete a deal, only if it has no redemptions

Security: every endpoint needs a login (Module 1's get_current_user). All
reads and writes use the server-side service-role client, so the rules in
this file are the real rules. The database also blocks direct writes from
the app (see backend/sql/004_deals_module.sql).
"""
import sys
from pathlib import Path
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from postgrest.exceptions import APIError
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from core.supabase_admin import get_supabase_admin
from dependencies.auth import CurrentUser, get_current_user, require_role

BACKEND_DIR = str(Path(__file__).resolve().parent.parent)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

router = APIRouter()

DealStatus = Literal["active", "sold_out", "expired", "paused"]
# Tags stored on a deal. Halal is not one of them: it comes from the shop
# setting or the deal's halal_choice (see effective_tags).
DealTag = Literal["veg", "no_nuts", "spicy"]
# What the vendor picks for a deal. "follow_shop" is stored as null.
HalalChoice = Literal["follow_shop", "halal", "not_halal"]
MAX_TAGS = 4
PRICE_TOLERANCE = Decimal("0.01")
MANAGER_ROLES = ("vendor", "admin")


# ---------------------------------------------------------------------------
# Price rules
# ---------------------------------------------------------------------------
def expected_current_price(original_price: float, discount_pct: float) -> Decimal:
    """original x (1 - discount%), rounded to cents."""
    original = Decimal(str(original_price))
    discount = Decimal(str(discount_pct))
    return (original * (Decimal(100) - discount) / Decimal(100)).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


def check_prices(original_price: float, discount_pct: float, current_price: float) -> None:
    """Raise ValueError if the three prices do not agree with each other."""
    if Decimal(str(current_price)) > Decimal(str(original_price)):
        raise ValueError("Current price cannot be higher than the original price")
    expected = expected_current_price(original_price, discount_pct)
    if abs(Decimal(str(current_price)) - expected) > PRICE_TOLERANCE:
        raise ValueError(
            f"Current price should be RM {expected} for a {discount_pct:g}% discount"
        )


def is_non_student_viewer(user: CurrentUser) -> bool:
    """A student account without a verified USM email. Such users can browse
    and claim student-only deals, but get half of the student discount."""
    return user.role == "student" and not user.is_verified_student


def apply_viewer_pricing(deals: list[dict], user: CurrentUser) -> list[dict]:
    """
    Give a non-student half of the student discount on student-only deals
    (40% off for verified students -> 20% off). Nothing is stored: the price
    is worked out on every read. Claims use the same rule in
    backend/sql/009_non_student_deal_access.sql.
    """
    if not is_non_student_viewer(user):
        return deals
    priced = []
    for deal in deals:
        if not deal["student_only"]:
            priced.append(deal)
            continue
        full_pct = float(deal.get("discount_pct") or 0)
        half_pct = full_pct / 2
        priced.append(
            {
                **deal,
                "full_discount_pct": full_pct,  # shown in the "verify for X% off" nudge
                "discount_pct": half_pct,
                "current_price": float(
                    expected_current_price(float(deal["original_price"]), half_pct)
                ),
            }
        )
    return priced


# ---------------------------------------------------------------------------
# Request models
# ---------------------------------------------------------------------------
class DealCreate(BaseModel):
    # extra="forbid": unknown fields are an error, not silently dropped.
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    vendor_id: UUID
    title: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=50)
    original_price: float = Field(gt=0, le=10000)
    discount_pct: float = Field(default=0, ge=0, le=90)
    current_price: float = Field(ge=0)
    stock_quantity: int = Field(default=0, ge=0, le=100000)
    expiry_date: date | None = None
    student_only: bool = True
    status: DealStatus = "active"
    image_url: str | None = Field(default=None, max_length=500)
    tags: list[DealTag] = Field(default_factory=list, max_length=MAX_TAGS)
    halal_choice: HalalChoice = "follow_shop"

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if not value.lower().startswith(("http://", "https://")):
            raise ValueError("Photo link must start with http:// or https://")
        return value

    @model_validator(mode="after")
    def check_rules(self):
        check_prices(self.original_price, self.discount_pct, self.current_price)
        if self.expiry_date is not None and self.expiry_date < date.today():
            raise ValueError("Expiry date cannot be in the past")
        return self


class DealUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_price: float | None = Field(default=None, ge=0)
    discount_pct: float | None = Field(default=None, ge=0, le=90)
    stock_quantity: int | None = Field(default=None, ge=0, le=100000)
    status: DealStatus | None = None
    expiry_date: date | None = None
    # Set true to remove the expiry date (an empty expiry_date is not allowed).
    clear_expiry: bool = False
    image_url: str | None = Field(default=None, max_length=500)
    # Set true to remove the photo (an empty image_url is not allowed).
    clear_image: bool = False
    # Full list of tags to set (an empty list removes all tags).
    tags: list[DealTag] | None = Field(default=None, max_length=MAX_TAGS)
    # Halal choice: "follow_shop", "halal" or "not_halal". Omit to leave it unchanged.
    halal_choice: HalalChoice | None = None

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, value: str | None) -> str | None:
        if value is not None and not value.lower().startswith(("http://", "https://")):
            raise ValueError("Photo link must start with http:// or https://")
        return value


class VendorUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    is_halal: bool


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def load_deal(deal_id: UUID) -> dict:
    result = (
        get_supabase_admin()
        .table("deals")
        .select("*")
        .eq("id", str(deal_id))
        .limit(1)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Deal not found")
    return result.data[0]


def owns_vendor(vendor_id: str, user: CurrentUser) -> bool:
    result = (
        get_supabase_admin()
        .table("vendors")
        .select("owner_id")
        .eq("id", str(vendor_id))
        .limit(1)
        .execute()
    )
    return bool(result.data) and result.data[0]["owner_id"] == user.id


def ensure_can_manage_vendor(vendor_id: str, user: CurrentUser) -> None:
    """Admins manage every vendor. Vendors manage only the vendor they own."""
    result = (
        get_supabase_admin()
        .table("vendors")
        .select("owner_id")
        .eq("id", str(vendor_id))
        .limit(1)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Vendor not found")
    if user.role != "admin" and result.data[0]["owner_id"] != user.id:
        raise HTTPException(
            status_code=403,
            detail="You can only manage deals for your own vendor",
        )


def can_view(deal: dict, user: CurrentUser) -> bool:
    """Student-only deals: any student account (verified or not, at different
    prices), admins and the owning vendor."""
    if not deal["student_only"] or user.role in ("admin", "student"):
        return True
    return user.role == "vendor" and owns_vendor(deal["vendor_id"], user)


def page_range(page: int, page_size: int) -> tuple[int, int]:
    start = (page - 1) * page_size
    return start, start + page_size - 1


def halal_choice_to_db(choice: str) -> str | None:
    """"follow_shop" is stored as null, so the shop setting applies."""
    return None if choice == "follow_shop" else choice


def effective_halal(halal_choice: str | None, shop_is_halal: bool) -> bool:
    """A deal's own choice wins over the shop setting."""
    return {"halal": True, "not_halal": False}.get(halal_choice, shop_is_halal)


def effective_tags(stored_tags: list[str], halal_choice: str | None, shop_is_halal: bool) -> list[str]:
    """The tags a student sees: stored tags plus halal, worked out now."""
    tags = [tag for tag in stored_tags if tag != "halal"]
    return ["halal", *tags] if effective_halal(halal_choice, shop_is_halal) else tags


def attach_vendor_names(deals: list[dict]) -> list[dict]:
    """
    Attach vendor_name and the effective tags (halal from the shop or the
    deal's own choice) to each deal, without exposing vendor owner_id.
    """
    if not deals:
        return deals
    vendor_ids = sorted({str(deal["vendor_id"]) for deal in deals if deal.get("vendor_id")})
    if not vendor_ids:
        return deals
    vendors = (
        get_supabase_admin()
        .table("vendors")
        .select("id, name, is_halal")
        .in_("id", vendor_ids)
        .execute()
    )
    vendor_by_id = {row["id"]: row for row in vendors.data}
    attached = []
    for deal in deals:
        vendor = vendor_by_id.get(str(deal.get("vendor_id")), {})
        choice = deal.get("halal_choice")
        shop_is_halal = bool(vendor.get("is_halal"))
        attached.append(
            {
                **deal,
                "vendor_name": vendor.get("name"),
                "tags": effective_tags(deal.get("tags") or [], choice, shop_is_halal),
                # True or False for every deal, so the app can say "Not halal".
                "is_halal": effective_halal(choice, shop_is_halal),
                # The form needs the choice in one of the three API values.
                "halal_choice": choice or "follow_shop",
                "shop_is_halal": bool(vendor.get("is_halal")),
            }
        )
    return attached


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@router.get("/vendors")
def list_vendors(
    mine: bool = Query(default=False, description="Only vendors I can manage"),
    user: CurrentUser = Depends(get_current_user),
):
    """List active vendors (without exposing owner_id) for deal browsing and forms."""
    db = get_supabase_admin()
    query = (
        db.table("vendors")
        .select("id, name, category, latitude, longitude, is_active, is_halal")
        .eq("is_active", True)
    )
    if mine and user.role != "admin":
        query = query.eq("owner_id", user.id)
    result = query.order("name").execute()
    return {"vendors": result.data}


@router.patch("/vendors/{vendor_id}")
def update_vendor(
    vendor_id: UUID,
    payload: VendorUpdate,
    user: CurrentUser = Depends(require_role(*MANAGER_ROLES)),
):
    """Set whether a shop is halal. Its deals follow this unless they override it."""
    ensure_can_manage_vendor(str(vendor_id), user)
    result = (
        get_supabase_admin()
        .table("vendors")
        .update({"is_halal": payload.is_halal})
        .eq("id", str(vendor_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Vendor not found")
    row = result.data[0]
    return {"vendor": {"id": row["id"], "name": row["name"], "is_halal": row["is_halal"]}}


@router.get("")
def list_deals(
    deal_status: DealStatus | None = Query(default=None, alias="status"),
    mine: bool = Query(default=False, description="Only deals from my vendor(s)"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
):
    """
    Public list shows active, unexpired deals. Student-only deals are shown to
    student accounts (non-students at half the discount) and admins; vendors
    see only the non-student deals. With mine=true a vendor sees all of their
    own deals, filtered by status if asked.
    """
    db = get_supabase_admin()
    query = db.table("deals").select("*", count="exact")

    if mine:
        owned = db.table("vendors").select("id").eq("owner_id", user.id).execute()
        vendor_ids = [row["id"] for row in owned.data]
        if not vendor_ids:
            return {"deals": [], "total": 0, "page": page, "page_size": page_size}
        query = query.in_("vendor_id", vendor_ids)
        if deal_status:
            query = query.eq("status", deal_status)
    else:
        query = query.eq("status", deal_status or "active")
        today = date.today().isoformat()
        query = query.or_(f"expiry_date.is.null,expiry_date.gte.{today}")
        if user.role == "vendor":
            query = query.eq("student_only", False)

    start, end = page_range(page, page_size)
    result = query.order("created_at", desc=True).range(start, end).execute()
    return {
        "deals": attach_vendor_names(apply_viewer_pricing(result.data, user)),
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
    }


@router.get("/{deal_id}")
def get_deal(deal_id: UUID, user: CurrentUser = Depends(get_current_user)):
    deal = load_deal(deal_id)
    if not can_view(deal, user):
        # 404, not 403: do not reveal that a student-only deal exists.
        raise HTTPException(status_code=404, detail="Deal not found")
    return {"deal": attach_vendor_names(apply_viewer_pricing([deal], user))[0]}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_deal(payload: DealCreate, user: CurrentUser = Depends(require_role(*MANAGER_ROLES))):
    ensure_can_manage_vendor(str(payload.vendor_id), user)
    row = payload.model_dump(mode="json")
    row["halal_choice"] = halal_choice_to_db(row["halal_choice"])
    try:
        result = get_supabase_admin().table("deals").insert(row).execute()
    except APIError as error:
        raise HTTPException(status_code=400, detail=error.message or "Could not create deal") from error
    return {"deal": result.data[0]}


@router.patch("/{deal_id}")
def update_deal(
    deal_id: UUID,
    payload: DealUpdate,
    user: CurrentUser = Depends(require_role(*MANAGER_ROLES)),
):
    existing = load_deal(deal_id)
    ensure_can_manage_vendor(existing["vendor_id"], user)

    if payload.expiry_date is not None and payload.clear_expiry:
        raise HTTPException(status_code=422, detail="Choose either a new expiry date or clear it, not both")
    if payload.expiry_date is not None and payload.expiry_date < date.today():
        raise HTTPException(status_code=422, detail="Expiry date cannot be in the past")
    if payload.image_url is not None and payload.clear_image:
        raise HTTPException(status_code=422, detail="Choose either a new photo link or remove it, not both")

    updates = payload.model_dump(exclude_none=True, exclude={"clear_expiry", "clear_image"})
    if "halal_choice" in updates:
        updates["halal_choice"] = halal_choice_to_db(updates["halal_choice"])
    if payload.clear_expiry:
        updates["expiry_date"] = None
    if payload.clear_image:
        updates["image_url"] = None
    if "expiry_date" in updates:
        updates["expiry_date"] = updates["expiry_date"].isoformat() if updates["expiry_date"] else None
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update")

    # Changing the discount without a price: work out the new price.
    if "discount_pct" in updates and "current_price" not in updates:
        updates["current_price"] = float(
            expected_current_price(float(existing["original_price"]), updates["discount_pct"])
        )

    # The price rules must hold for the final values.
    try:
        check_prices(
            float(existing["original_price"]),
            updates.get("discount_pct", float(existing["discount_pct"])),
            updates.get("current_price", float(existing["current_price"])),
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    # Stock drives the status, unless the caller sets status explicitly.
    if "stock_quantity" in updates and "status" not in updates:
        if updates["stock_quantity"] == 0 and existing["status"] == "active":
            updates["status"] = "sold_out"
        elif updates["stock_quantity"] > 0 and existing["status"] == "sold_out":
            updates["status"] = "active"

    result = (
        get_supabase_admin()
        .table("deals")
        .update(updates)
        .eq("id", str(deal_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Deal not found")
    return {"deal": result.data[0]}


@router.delete("/{deal_id}")
def delete_deal(deal_id: UUID, user: CurrentUser = Depends(require_role(*MANAGER_ROLES))):
    existing = load_deal(deal_id)
    ensure_can_manage_vendor(existing["vendor_id"], user)

    db = get_supabase_admin()
    history = (
        db.table("redemptions")
        .select("id", count="exact", head=True)
        .eq("deal_id", str(deal_id))
        .execute()
    )
    if (history.count or 0) > 0:
        # Deleting would also erase the redemption records (ON DELETE CASCADE).
        raise HTTPException(
            status_code=409,
            detail="This deal has redemption history. Set its status to 'paused' instead.",
        )

    db.table("deals").delete().eq("id", str(deal_id)).execute()
    return {"deleted": True, "id": str(deal_id)}
