"""
Module 2 - Claim in store and counter redemption.

POST   /redemptions/claims                 -> student taps "Claim in store"
GET    /redemptions/claims/mine?view=live|redeemed|past -> student's claims
POST   /redemptions/claims/{claim_id}/cancel -> student cancels a live claim
POST   /redemptions/verify                 -> vendor scans QR or types the 4-digit code

Rules live in the database functions create_claim and redeem_claim
(backend/sql/007_claims.sql). This file checks who is calling and turns
the function results into HTTP responses.
"""
import secrets
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field, model_validator

from core.supabase_admin import get_supabase_admin
from dependencies.auth import CurrentUser, get_current_user, require_role
from routers.deals import ensure_can_manage_vendor

router = APIRouter()

MANAGER_ROLES = ("vendor", "admin")

CLAIM_ERRORS = {
    "deal_not_found": (404, "Deal not found"),
    "deal_unavailable": (409, "This deal is no longer available"),
    "sold_out": (409, "This deal is sold out"),
    "limit_reached": (409, "You have reached the limit of 3 claims for this deal"),
    "try_again": (503, "Could not create a code, please try again"),
}

REDEEM_ERRORS = {
    "not_found": (404, "No live claim matches this QR code or 4-digit code at your counter"),
    "already_redeemed": (409, "This claim has already been redeemed"),
    "expired": (410, "This claim has expired"),
    "not_valid": (409, "This claim is no longer valid (it was cancelled)"),
    "sold_out": (409, "This deal is out of stock"),
}


# ---------------------------------------------------------------------------
# Request bodies
# ---------------------------------------------------------------------------
class ClaimCreate(BaseModel):
    deal_id: UUID


class VerifyRequest(BaseModel):
    vendor_id: UUID
    qr_token: str | None = Field(default=None, min_length=10, max_length=100)
    backup_code: str | None = Field(default=None, pattern=r"^[0-9]{4}$")

    @model_validator(mode="after")
    def exactly_one_method(self):
        if (self.qr_token is None) == (self.backup_code is None):
            raise ValueError("Send either qr_token or backup_code, not both or neither")
        return self


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def require_student(user: CurrentUser) -> None:
    if user.role != "student":
        raise HTTPException(status_code=403, detail="Only students can claim deals")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------------------------------------------------------------------------
# Student endpoints
# ---------------------------------------------------------------------------
@router.post("/claims", status_code=status.HTTP_201_CREATED)
def create_claim(payload: ClaimCreate, user: CurrentUser = Depends(get_current_user)):
    require_student(user)
    qr_token = secrets.token_urlsafe(24)

    result = (
        get_supabase_admin()
        .rpc(
            "create_claim",
            {
                "p_student_id": user.id,
                "p_deal_id": str(payload.deal_id),
                "p_qr_token": qr_token,
                "p_is_verified": user.is_verified_student,
            },
        )
        .execute()
    )
    outcome = result.data or {}
    if "error" in outcome:
        code, message = CLAIM_ERRORS.get(outcome["error"], (400, "Could not create claim"))
        raise HTTPException(status_code=code, detail=message)

    return {"claim": outcome["claim"], "deal_title": outcome["deal_title"]}


@router.get("/claims/mine")
def my_claims(
    view: Literal["live", "redeemed", "past"] = Query(default="live"),
    user: CurrentUser = Depends(get_current_user),
):
    """
    live     -> claims you can still use at the counter (QR and code shown)
    redeemed -> claims the counter has verified
    past     -> cancelled or expired claims
    """
    require_student(user)
    result = (
        get_supabase_admin()
        .table("redemptions")
        .select(
            "id, deal_id, qr_token, backup_code, locked_price, expires_at, status, "
            "created_at, redeemed_at, cancelled_at, deals(title)"
        )
        .eq("student_id", user.id)
        .order("created_at", desc=True)
        .limit(200)
        .execute()
    )

    now = datetime.now(timezone.utc)
    claims = []
    for row in result.data:
        expires_at = datetime.fromisoformat(row["expires_at"]) if row["expires_at"] else None
        if row["status"] == "redeemed":
            state = "redeemed"
        elif row["status"] == "reserved" and expires_at and expires_at > now:
            state = "live"
        else:
            state = "past"
        if state == view:
            claims.append({**row, "state": state})

    return {"claims": claims}


@router.post("/claims/{claim_id}/cancel")
def cancel_claim(claim_id: UUID, user: CurrentUser = Depends(get_current_user)):
    require_student(user)
    result = (
        get_supabase_admin()
        .table("redemptions")
        .update({"status": "cancelled", "cancelled_at": now_iso(), "backup_code": None})
        .eq("id", str(claim_id))
        .eq("student_id", user.id)
        .eq("status", "reserved")
        .execute()
    )
    if not result.data:
        # Already redeemed, cancelled or expired, or not this student's claim.
        raise HTTPException(status_code=404, detail="No live claim found to cancel")
    return {"cancelled": True}


# ---------------------------------------------------------------------------
# Vendor endpoint
# ---------------------------------------------------------------------------
@router.post("/verify")
def verify_claim(payload: VerifyRequest, user: CurrentUser = Depends(require_role(*MANAGER_ROLES))):
    ensure_can_manage_vendor(str(payload.vendor_id), user)

    result = (
        get_supabase_admin()
        .rpc(
            "redeem_claim",
            {
                "p_vendor_id": str(payload.vendor_id),
                "p_qr_token": payload.qr_token,
                "p_backup_code": payload.backup_code,
            },
        )
        .execute()
    )
    outcome = result.data or {}
    if "error" in outcome:
        code, message = REDEEM_ERRORS.get(outcome["error"], (400, "Could not redeem claim"))
        raise HTTPException(status_code=code, detail=message)

    return {
        "ok": True,
        "deal_title": outcome["deal_title"],
        "stock_left": outcome["stock_left"],
        "redeemed_at": outcome["claim"]["redeemed_at"],
    }
