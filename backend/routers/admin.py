"""
Module 1 - administrator endpoints.

GET   /admin/stats                              -> dashboard numbers
GET   /admin/users                              -> list/search registered accounts
PATCH /admin/users/{user_id}/status             -> suspend or reactivate an account
GET   /admin/verifications                      -> list verification requests
POST  /admin/verifications/{request_id}/approve -> approve a request
POST  /admin/verifications/{request_id}/reject  -> reject a request (reason required)

Phase 6 added (routers/admin_tools.py, included below): overview/reports,
user detail and edit, vendor management and approval, and the activity log.
Every change made here is written to the admin activity log.

Security: the admin check is attached to the WHOLE router (see `router = ...`
below), so every endpoint here returns 401 to logged-out users and 403 to
non-admins, even if someone forgets to add the check to a new endpoint.

Deliberately NOT included (they need the team's agreement first):
deleting accounts and changing a user's role. Admins may edit another
user's name and phone (admin_tools.py), never their email, role or password.
"""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from postgrest.exceptions import APIError
from pydantic import BaseModel, ConfigDict, Field, field_validator

from core.activity_log import log_admin_action
from core.admin_helpers import clean_search, page_range
from core.supabase_admin import get_supabase_admin
from dependencies.auth import CurrentUser, require_admin
from routers import admin_tools

router = APIRouter(dependencies=[Depends(require_admin)])

PROFILE_COLUMNS = (
    "id, email, full_name, phone, role, account_status, verification_status, created_at"
)
VERIFICATION_COLUMNS = (
    "id, usm_email, status, rejection_reason, submitted_at, reviewed_at, "
    # The table has two links to users (the student and the reviewer), so
    # we name the foreign key to say which one we mean.
    "student:users!student_verifications_user_id_fkey(id, full_name, email, account_status), "
    "reviewer:users!student_verifications_reviewed_by_fkey(full_name)"
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def count_rows(table: str, **filters: str) -> int:
    """Count rows without downloading them (head=True)."""
    query = get_supabase_admin().table(table).select("id", count="exact", head=True)
    for column, value in filters.items():
        query = query.eq(column, value)
    return query.execute().count or 0


# ---------------------------------------------------------------------------
# Dashboard
# ---------------------------------------------------------------------------
@router.get("/stats")
def get_dashboard_stats():
    """Numbers for the admin dashboard."""
    return {
        "total_users": count_rows("users"),
        "students": count_rows("users", role="student"),
        "vendors": count_rows("users", role="vendor"),
        "admins": count_rows("users", role="admin"),
        "verified_students": count_rows("users", role="student", verification_status="approved"),
        "suspended_users": count_rows("users", account_status="suspended"),
        "pending_verifications": count_rows("student_verifications", status="pending"),
    }


# ---------------------------------------------------------------------------
# User accounts
# ---------------------------------------------------------------------------
@router.get("/users")
def list_users(
    role: Literal["student", "vendor", "admin"] | None = None,
    account_status: Literal["active", "suspended"] | None = None,
    search: str | None = Query(default=None, max_length=100, description="Name or email"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    """List registered accounts, newest first, with optional filters."""
    query = get_supabase_admin().table("users").select(PROFILE_COLUMNS, count="exact")
    if role:
        query = query.eq("role", role)
    if account_status:
        query = query.eq("account_status", account_status)
    if search and (term := clean_search(search)):
        query = query.or_(f'full_name.ilike."*{term}*",email.ilike."*{term}*"')

    start, end = page_range(page, page_size)
    result = query.order("created_at", desc=True).range(start, end).execute()
    return {"users": result.data, "total": result.count or 0, "page": page, "page_size": page_size}


class AccountStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    account_status: Literal["active", "suspended"]
    # Optional note for the activity log, e.g. why the account was suspended.
    reason: str | None = Field(default=None, max_length=300)


@router.patch("/users/{user_id}/status")
def update_account_status(
    user_id: UUID,
    payload: AccountStatusUpdate,
    admin: CurrentUser = Depends(require_admin),
):
    """Suspend or reactivate a student or vendor account.

    A suspended user is refused by every backend endpoint (see
    dependencies/auth.py) and is logged out of the app. Nothing is deleted,
    so the account can be reactivated at any time.
    """
    if str(user_id) == admin.id:
        raise HTTPException(status_code=400, detail="You cannot change your own account status")

    supabase = get_supabase_admin()
    found = supabase.table("users").select("*").eq("id", str(user_id)).execute()
    if not found.data:
        raise HTTPException(status_code=404, detail="User not found")
    if found.data[0]["role"] == "admin":
        # Stops admins from locking each other out through the app.
        raise HTTPException(status_code=403, detail="Administrator accounts cannot be suspended here")
    if found.data[0].get("deleted_at"):
        raise HTTPException(status_code=409, detail="This account was deleted by its owner and cannot be reactivated")

    result = (
        supabase.table("users")
        .update({"account_status": payload.account_status})
        .eq("id", str(user_id))
        .execute()
    )
    if found.data[0]["account_status"] != payload.account_status:
        reason = (payload.reason or "").strip()
        log_admin_action(
            admin.id,
            "user.suspended" if payload.account_status == "suspended" else "user.reactivated",
            "user",
            str(user_id),
            {"reason": reason} if reason else {},
        )
    return {"user": result.data[0]}


# ---------------------------------------------------------------------------
# Student verification review
# ---------------------------------------------------------------------------
@router.get("/verifications")
def list_verifications(
    status_filter: Literal["pending", "approved", "rejected"] = Query(default="pending", alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    """List verification requests. Pending ones are shown oldest first (fair queue)."""
    start, end = page_range(page, page_size)
    result = (
        get_supabase_admin()
        .table("student_verifications")
        .select(VERIFICATION_COLUMNS, count="exact")
        .eq("status", status_filter)
        .order("submitted_at", desc=status_filter != "pending")
        .range(start, end)
        .execute()
    )
    return {"requests": result.data, "total": result.count or 0, "page": page, "page_size": page_size}


class RejectRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: str = Field(min_length=3, max_length=500)

    @field_validator("reason")
    @classmethod
    def strip_reason(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 3:
            raise ValueError("Please give a reason (at least 3 characters)")
        return value


def review_request(request_id: UUID, admin: CurrentUser, decision: str, reason: str | None = None):
    """Run the review_student_verification database function (one transaction)."""
    try:
        result = get_supabase_admin().rpc(
            "review_student_verification",
            {
                "p_request_id": str(request_id),
                "p_admin_id": admin.id,
                "p_decision": decision,
                "p_reason": reason,
            },
        ).execute()
    except APIError as error:
        message = error.message or "Could not review this request"
        code = status.HTTP_404_NOT_FOUND if "not found" in message.lower() else status.HTTP_409_CONFLICT
        raise HTTPException(status_code=code, detail=message) from error
    log_admin_action(
        admin.id, f"verification.{decision}", "verification", str(request_id),
        {"reason": reason} if reason else {},
    )
    return {"request": result.data}


@router.post("/verifications/{request_id}/approve")
def approve_verification(request_id: UUID, admin: CurrentUser = Depends(require_admin)):
    return review_request(request_id, admin, "approved")


@router.post("/verifications/{request_id}/reject")
def reject_verification(
    request_id: UUID,
    payload: RejectRequest,
    admin: CurrentUser = Depends(require_admin),
):
    return review_request(request_id, admin, "rejected", payload.reason)


# Phase 6 endpoints. Included into this router, so they inherit its admin check.
router.include_router(admin_tools.router)
