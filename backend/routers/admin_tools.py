"""
Module 1, Phase 6 - admin dashboard tools. Included into routers/admin.py,
so every endpoint inherits its admin check (401 logged out, 403 non-admin).

GET   /admin/overview?days=7|30|90       -> dashboard + reports numbers
GET   /admin/users/{user_id}             -> one account in detail
PATCH /admin/users/{user_id}             -> edit name / phone
GET   /admin/vendors                     -> shops with owner and order counts
GET   /admin/vendors/{vendor_id}         -> one shop in detail
PATCH /admin/vendors/{vendor_id}         -> name, category, halal, visible, owner
POST  /admin/vendors/{vendor_id}/review  -> approve / reject / back to pending
GET   /admin/deals                       -> every shop's deals, any status, with counts
GET   /admin/activity                    -> the admin activity log

Every change is written to the activity log (core/activity_log.py).
"""

import logging
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from postgrest.exceptions import APIError
from pydantic import BaseModel, ConfigDict, Field, field_validator

from core.activity_log import ACTION_LABELS, changed_fields, log_admin_action
from core.admin_helpers import clean_search, page_range
from core.admin_reports import ALLOWED_RANGES, build_overview
from core.orders import STATUS_LABELS, order_status
from core.supabase_admin import get_supabase_admin
from dependencies.auth import CurrentUser, require_admin
from core.vendor_stats import MALAYSIA
from routers.deals import attach_vendor_names
from routers.users import ProfileUpdate

logger = logging.getLogger(__name__)
router = APIRouter()

SETUP_MESSAGE = "The admin tools are not set up yet. Run backend/sql/014_admin_tools.sql in Supabase."
USER_DETAIL_COLUMNS = (
    "id, email, full_name, phone, role, account_status, verification_status, "
    "avatar_url, created_at, updated_at, deleted_at"
)
VENDOR_COLUMNS = "id, name, category, latitude, longitude, is_active, is_halal, approval_status, owner_id, created_at"
MAX_ROWS = 10000  # far above today's data; keeps one request bounded


def rows(query) -> list[dict]:
    return query.limit(MAX_ROWS).execute().data or []


def get_one(table: str, columns: str, row_id: UUID, missing: str) -> dict:
    found = get_supabase_admin().table(table).select(columns).eq("id", str(row_id)).limit(1).execute()
    if not found.data:
        raise HTTPException(status_code=404, detail=missing)
    return found.data[0]


# ---------------------------------------------------------------------------
# Activity log (read side)
# ---------------------------------------------------------------------------
def names_for(table: str, ids: set[str], column: str) -> dict[str, str]:
    if not ids:
        return {}
    data = get_supabase_admin().table(table).select(f"id, {column}").in_("id", list(ids)).execute().data
    return {row["id"]: row[column] for row in data}


def describe(entries: list[dict]) -> list[dict]:
    """Add the admin's name, a label for the target and the action in words."""
    user_ids = {e["admin_id"] for e in entries if e["admin_id"]}
    user_ids |= {e["target_id"] for e in entries if e["target_type"] == "user"}
    vendor_ids = {e["target_id"] for e in entries if e["target_type"] == "vendor"}
    request_ids = {e["target_id"] for e in entries if e["target_type"] == "verification"}

    requests = {}
    if request_ids:
        data = (
            get_supabase_admin().table("student_verifications")
            .select("id, user_id").in_("id", list(request_ids)).execute().data
        )
        requests = {r["id"]: r["user_id"] for r in data}
        user_ids |= set(requests.values())

    users = names_for("users", user_ids, "full_name")
    vendors = names_for("vendors", vendor_ids, "name")

    described = []
    for e in entries:
        if e["target_type"] == "user":
            label, link = users.get(e["target_id"], "Removed account"), {"screen": "user", "id": e["target_id"]}
        elif e["target_type"] == "vendor":
            label, link = vendors.get(e["target_id"], "Removed shop"), {"screen": "vendor", "id": e["target_id"]}
        else:
            student = requests.get(e["target_id"])
            label = users.get(student, "Removed account") if student else "Removed request"
            link = {"screen": "user", "id": student} if student else None
        described.append({
            "id": e["id"],
            "action": e["action"],
            "action_label": ACTION_LABELS.get(e["action"], e["action"]),
            "target_type": e["target_type"],
            "target_id": e["target_id"],
            "target_label": label,
            "link": link,
            "details": e["details"],
            "admin_name": users.get(e["admin_id"], "Removed admin") if e["admin_id"] else "Removed admin",
            "created_at": e["created_at"],
        })
    return described


def activity_about(target_ids: list[str], limit: int = 15) -> list[dict] | None:
    """Recent log entries about these targets, or None if the log is not set up."""
    try:
        data = (
            get_supabase_admin().table("admin_activity_log").select("*")
            .in_("target_id", target_ids).order("created_at", desc=True).limit(limit).execute().data
        )
    except APIError as error:
        logger.warning("Activity log unavailable: %s", error.message)
        return None
    return describe(data)


@router.get("/activity")
def list_activity(
    target_type: Literal["user", "vendor", "verification"] | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
):
    """The admin activity log, newest first."""
    query = get_supabase_admin().table("admin_activity_log").select("*", count="exact")
    if target_type:
        query = query.eq("target_type", target_type)
    start, end = page_range(page, page_size)
    try:
        result = query.order("created_at", desc=True).range(start, end).execute()
    except APIError as error:
        raise HTTPException(status_code=503, detail=SETUP_MESSAGE) from error
    return {"entries": describe(result.data), "total": result.count or 0, "page": page, "page_size": page_size}


# ---------------------------------------------------------------------------
# Overview / reports
# ---------------------------------------------------------------------------
@router.get("/overview")
def get_overview(days: int = Query(default=30)):
    """Numbers and day-by-day series for the dashboard and the reports screen."""
    if days not in ALLOWED_RANGES:
        raise HTTPException(status_code=422, detail=f"days must be one of {list(ALLOWED_RANGES)}")
    supabase = get_supabase_admin()
    now = datetime.now(timezone.utc)
    # One extra day so a claim made just after midnight in Malaysia is included.
    since = (now - timedelta(days=days + 1)).isoformat()

    vendors_query = supabase.table("vendors")
    try:
        vendors = rows(vendors_query.select("id, name, is_active, approval_status"))
    except APIError:
        # Before 014 there is no approval column: treat every shop as approved.
        vendors = rows(vendors_query.select("id, name, is_active"))

    overview = build_overview(
        users=rows(supabase.table("users").select("id, role, account_status, verification_status, created_at, deleted_at")),
        claims=rows(
            supabase.table("redemptions")
            .select("id, deal_id, status, locked_price, created_at, redeemed_at, expires_at")
            .gte("created_at", since)
        ),
        deals=rows(supabase.table("deals").select("id, vendor_id, status, original_price")),
        vendors=vendors,
        verifications=rows(supabase.table("student_verifications").select("id, status, submitted_at, reviewed_at")),
        days=days,
        now=now,
    )
    # All time, unlike the numbers above. A transaction is a collected order.
    overview["orders"]["transactions_total"] = (
        supabase.table("redemptions").select("id", count="exact", head=True).eq("status", "redeemed").execute().count or 0
    )
    overview["generated_at"] = now.isoformat()
    return overview


# ---------------------------------------------------------------------------
# Users
# ---------------------------------------------------------------------------
@router.get("/users/{user_id}")
def get_user_detail(user_id: UUID):
    """One account: profile, sign-in info, verification history, orders or shops, activity."""
    supabase = get_supabase_admin()
    profile = get_one("users", USER_DETAIL_COLUMNS, user_id, "User not found")

    sign_in = {"last_sign_in_at": None, "email_confirmed_at": None}
    if not profile["deleted_at"]:
        try:
            auth_user = supabase.auth.admin.get_user_by_id(str(user_id)).user
            sign_in = {
                "last_sign_in_at": auth_user.last_sign_in_at and auth_user.last_sign_in_at.isoformat(),
                "email_confirmed_at": auth_user.email_confirmed_at and auth_user.email_confirmed_at.isoformat(),
            }
        except Exception as error:  # noqa: BLE001 - login record missing: show unknown
            logger.warning("No auth record for %s: %s", user_id, error)

    verifications = (
        supabase.table("student_verifications")
        .select("id, usm_email, status, rejection_reason, submitted_at, reviewed_at, "
                "reviewer:users!student_verifications_reviewed_by_fkey(full_name)")
        .eq("user_id", str(user_id)).order("submitted_at", desc=True).limit(10).execute().data
    )

    orders = None
    if profile["role"] == "student":
        now = datetime.now(timezone.utc)
        counts = {s: 0 for s in STATUS_LABELS}
        saved = Decimal(0)
        last_order = None
        for claim in rows(
            supabase.table("redemptions")
            .select("status, locked_price, created_at, expires_at, deals(original_price)")
            .eq("student_id", str(user_id))
        ):
            status = order_status(claim["status"], claim.get("expires_at"), now)
            counts[status] += 1
            last_order = max(last_order or claim["created_at"], claim["created_at"])
            if status == "completed":
                paid = Decimal(str(claim["locked_price"]))
                original = Decimal(str((claim.get("deals") or {}).get("original_price") or paid))
                saved += max(original - paid, Decimal(0))
        orders = {"counts": counts, "total": sum(counts.values()), "money_saved": float(saved), "last_order_at": last_order}

    shops = None
    if profile["role"] == "vendor":
        shops = (
            supabase.table("vendors").select("id, name, is_active, is_halal")
            .eq("owner_id", str(user_id)).order("name").execute().data
        )

    activity = activity_about([str(user_id), *[v["id"] for v in verifications]])
    return {
        "user": {**profile, **sign_in},
        "verifications": verifications,
        "orders": orders,
        "shops": shops,
        "activity": activity or [],
        "activity_available": activity is not None,
    }


class AdminUserEdit(ProfileUpdate):
    """Same fields and rules as a user editing their own profile: name and phone."""


@router.patch("/users/{user_id}")
def edit_user(user_id: UUID, payload: AdminUserEdit, admin: CurrentUser = Depends(require_admin)):
    """Correct another account's name or phone. Email, role and password are not editable here."""
    profile = get_one("users", USER_DETAIL_COLUMNS, user_id, "User not found")
    if profile["deleted_at"]:
        raise HTTPException(status_code=409, detail="This account was deleted by its owner")
    if profile["role"] == "admin" and str(user_id) != admin.id:
        raise HTTPException(status_code=403, detail="Administrator accounts can only be edited by their owner")

    changes = payload.model_dump(exclude_unset=True)
    if "phone" in changes and not changes["phone"]:
        changes["phone"] = None
    if "full_name" in changes and changes["full_name"] is None:
        del changes["full_name"]  # the name is required, so null means "leave it"
    fields = changed_fields(profile, changes)
    if not fields:
        return {"user": profile, "changed": []}

    result = get_supabase_admin().table("users").update(changes).eq("id", str(user_id)).execute()
    log_admin_action(admin.id, "user.edited", "user", str(user_id), {"fields": fields})
    return {"user": {**profile, **result.data[0]}, "changed": fields}


# ---------------------------------------------------------------------------
# Vendors
# ---------------------------------------------------------------------------
def require_vendor_setup(query):
    try:
        return query.execute()
    except APIError as error:
        raise HTTPException(status_code=503, detail=SETUP_MESSAGE) from error


@router.get("/vendors")
def list_vendors(
    approval: Literal["pending", "approved", "rejected"] | None = None,
    visible: bool | None = None,
    search: str | None = Query(default=None, max_length=100),
):
    """Every shop, with its owner, number of deals and completed orders."""
    supabase = get_supabase_admin()
    query = supabase.table("vendors").select(VENDOR_COLUMNS + ", owner:users!vendors_owner_id_fkey(id, full_name, email)")
    if approval:
        query = query.eq("approval_status", approval)
    if visible is not None:
        query = query.eq("is_active", visible)
    if search and (term := clean_search(search)):
        query = query.ilike("name", f"*{term}*")
    shops = require_vendor_setup(query.order("name")).data

    ids = [s["id"] for s in shops]
    deals = rows(supabase.table("deals").select("id, vendor_id, status").in_("vendor_id", ids)) if ids else []
    shop_of_deal = {d["id"]: d["vendor_id"] for d in deals}
    completed = (
        rows(supabase.table("redemptions").select("deal_id").eq("status", "redeemed").in_("deal_id", list(shop_of_deal)))
        if shop_of_deal else []
    )
    for shop in shops:
        shop["deals_total"] = sum(1 for d in deals if d["vendor_id"] == shop["id"])
        shop["deals_active"] = sum(1 for d in deals if d["vendor_id"] == shop["id"] and d["status"] == "active")
        shop["orders_completed"] = sum(1 for c in completed if shop_of_deal.get(c["deal_id"]) == shop["id"])
        shop.pop("owner_id", None)
    counts = {"pending": 0, "approved": 0, "rejected": 0}
    for shop in shops:
        counts[shop["approval_status"]] += 1
    return {"vendors": shops, "total": len(shops), "counts": counts}


@router.get("/vendors/{vendor_id}")
def get_vendor_detail(vendor_id: UUID):
    supabase = get_supabase_admin()
    found = require_vendor_setup(
        supabase.table("vendors")
        .select(VENDOR_COLUMNS + ", owner:users!vendors_owner_id_fkey(id, full_name, email, account_status)")
        .eq("id", str(vendor_id)).limit(1)
    ).data
    if not found:
        raise HTTPException(status_code=404, detail="Shop not found")
    shop = found[0]
    shop.pop("owner_id", None)

    deals = rows(supabase.table("deals").select("id, status").eq("vendor_id", str(vendor_id)))
    deal_counts = {"active": 0, "paused": 0, "sold_out": 0, "expired": 0}
    for d in deals:
        deal_counts[d["status"]] = deal_counts.get(d["status"], 0) + 1
    completed = (
        rows(supabase.table("redemptions").select("locked_price").eq("status", "redeemed").in_("deal_id", [d["id"] for d in deals]))
        if deals else []
    )
    activity = activity_about([str(vendor_id)])
    return {
        "vendor": shop,
        "deals": {"counts": deal_counts, "total": len(deals)},
        "orders": {"completed": len(completed), "revenue": float(sum(Decimal(str(c["locked_price"])) for c in completed))},
        "activity": activity or [],
        "activity_available": activity is not None,
    }


# Must match the CHECK constraint vendors_category_check (team's sql/004).
ShopCategory = Literal["cafe", "coop_mart", "stall"]


class VendorEdit(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, max_length=80)
    category: ShopCategory | None = None
    is_halal: bool | None = None
    is_active: bool | None = None
    # A vendor-role account's id, or null to unlink the owner.
    owner_id: UUID | None = None

    @field_validator("name")
    @classmethod
    def not_blank(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Must be at least 2 characters")
        return value


@router.patch("/vendors/{vendor_id}")
def edit_vendor(vendor_id: UUID, payload: VendorEdit, admin: CurrentUser = Depends(require_admin)):
    """Change a shop's details, halal status, visibility or owner. Each change is logged."""
    supabase = get_supabase_admin()
    shop = require_vendor_setup(supabase.table("vendors").select(VENDOR_COLUMNS).eq("id", str(vendor_id)).limit(1)).data
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")
    shop = shop[0]

    changes = payload.model_dump(exclude_unset=True, mode="json")
    for key in ("name", "category", "is_halal", "is_active"):
        if key in changes and changes[key] is None:
            del changes[key]
    if changes.get("is_active") and shop["approval_status"] != "approved":
        raise HTTPException(status_code=409, detail="Approve this shop before making it visible to students")
    if changes.get("owner_id"):
        owner = supabase.table("users").select("role, deleted_at").eq("id", changes["owner_id"]).limit(1).execute().data
        if not owner or owner[0]["role"] != "vendor" or owner[0]["deleted_at"]:
            raise HTTPException(status_code=422, detail="The owner must be an existing vendor account")

    fields = changed_fields(shop, changes)
    if not fields:
        return {"vendor": shop, "changed": []}
    result = supabase.table("vendors").update({k: changes[k] for k in fields}).eq("id", str(vendor_id)).execute()

    if "owner_id" in fields:
        log_admin_action(admin.id, "vendor.owner_changed", "vendor", str(vendor_id),
                         {"owner": "linked" if changes["owner_id"] else "removed"})
    if "is_active" in fields:
        log_admin_action(admin.id, "vendor.shown" if changes["is_active"] else "vendor.hidden", "vendor", str(vendor_id))
    if "is_halal" in fields:
        log_admin_action(admin.id, "vendor.halal_changed", "vendor", str(vendor_id), {"is_halal": changes["is_halal"]})
    if details := [f for f in fields if f in ("name", "category")]:
        log_admin_action(admin.id, "vendor.edited", "vendor", str(vendor_id), {"fields": details})

    updated = result.data[0]
    updated.pop("owner_id", None)
    return {"vendor": updated, "changed": fields}


# ---------------------------------------------------------------------------
# Deals
# ---------------------------------------------------------------------------
@router.get("/deals")
def list_all_deals(
    status: Literal["active", "paused", "sold_out", "expired"] | None = None,
    search: str | None = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    """Every shop's deals, including those past their expiry date.

    GET /deals leaves lapsed deals out because it is for customers. Here a deal
    whose date has passed counts as expired even if its stored status is still
    active. Editing and deleting use the normal /deals endpoints, which already
    allow admins.
    """
    supabase = get_supabase_admin()
    today = datetime.now(timezone.utc).astimezone(MALAYSIA).date().isoformat()
    not_lapsed = f"expiry_date.is.null,expiry_date.gte.{today}"

    def with_status(query, wanted: str | None):
        if wanted == "active":
            return query.eq("status", "active").or_(not_lapsed)
        if wanted == "expired":
            return query.or_(f"status.eq.expired,and(status.eq.active,expiry_date.lt.{today})")
        return query.eq("status", wanted) if wanted else query

    counts = {
        name: with_status(supabase.table("deals").select("id", count="exact", head=True), name).execute().count or 0
        for name in ("active", "paused", "sold_out", "expired")
    }

    query = with_status(supabase.table("deals").select("*", count="exact"), status)
    if search and (term := clean_search(search)):
        query = query.ilike("title", f"*{term}*")
    start, end = page_range(page, page_size)
    result = query.order("created_at", desc=True).range(start, end).execute()
    return {
        "deals": attach_vendor_names(result.data),
        "total": result.count or 0,
        "counts": counts,
        "page": page,
        "page_size": page_size,
    }


class VendorReview(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["approved", "rejected", "pending"]
    note: str | None = Field(default=None, max_length=300)

    @field_validator("note")
    @classmethod
    def strip_note(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None


@router.post("/vendors/{vendor_id}/review")
def review_vendor(vendor_id: UUID, payload: VendorReview, admin: CurrentUser = Depends(require_admin)):
    """Approve (shop becomes visible), reject (hidden) or put back to pending (hidden).

    A reason is required to reject, so the decision is explained in the log.
    """
    if payload.decision == "rejected" and not payload.note:
        raise HTTPException(status_code=422, detail="Please give a reason for rejecting this shop")
    supabase = get_supabase_admin()
    shop = require_vendor_setup(supabase.table("vendors").select(VENDOR_COLUMNS).eq("id", str(vendor_id)).limit(1)).data
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")
    if shop[0]["approval_status"] == payload.decision:
        raise HTTPException(status_code=409, detail=f"This shop is already {payload.decision}")

    # The database trigger also hides any shop that is not approved.
    update = {"approval_status": payload.decision, "is_active": payload.decision == "approved"}
    result = supabase.table("vendors").update(update).eq("id", str(vendor_id)).execute()
    action = {"approved": "vendor.approved", "rejected": "vendor.rejected", "pending": "vendor.set_pending"}[payload.decision]
    log_admin_action(admin.id, action, "vendor", str(vendor_id), {"note": payload.note} if payload.note else {})
    updated = result.data[0]
    updated.pop("owner_id", None)
    return {"vendor": updated}
