"""
Module 1 - student verification (the student's side).

GET  /verification/me       -> my verification status, my latest request,
                               and whether I can submit a request now
POST /verification/request  -> submit a request (status becomes "pending")

Verification method (confirmed by the team): the student's account must use a
confirmed @student.usm.my email address. An administrator then reviews the
request manually (Phase 6). Nothing is ever approved automatically.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from postgrest.exceptions import APIError

from core.supabase_admin import get_supabase_admin
from dependencies.auth import CurrentUser, get_current_user

router = APIRouter()

USM_STUDENT_DOMAIN = "@student.usm.my"

# Email domain -> university. Only USM verification is offered today.
UNIVERSITIES = {"student.usm.my": "Universiti Sains Malaysia (USM)"}


def university_for(email: str | None) -> str | None:
    domain = (email or "").lower().rsplit("@", 1)[-1]
    return UNIVERSITIES.get(domain)


def get_approved_request(user_id: str) -> dict | None:
    """The request an administrator approved (date and verified email)."""
    result = (
        get_supabase_admin()
        .table("student_verifications")
        .select("usm_email, reviewed_at")
        .eq("user_id", user_id)
        .eq("status", "approved")
        .order("reviewed_at", desc=True)
        .limit(1)
        .execute()
    )
    return result.data[0] if result.data else None


def count_student_deals() -> int:
    """Active student-only deals that verification unlocks."""
    result = (
        get_supabase_admin()
        .table("deals")
        .select("id", count="exact", head=True)
        .eq("student_only", True)
        .eq("status", "active")
        .execute()
    )
    return result.count or 0


def why_cannot_request(user: CurrentUser) -> str | None:
    """Return the reason this user can't submit a request, or None if they can."""
    verification_status = user.profile["verification_status"]

    if user.role != "student":
        return "Only student accounts can be verified."
    if verification_status == "approved":
        return "You are already a verified student."
    if verification_status == "pending":
        return "Your request is waiting for an administrator to review it."
    if not user.email.lower().endswith(USM_STUDENT_DOMAIN):
        return (
            f"Verification needs an account registered with a {USM_STUDENT_DOMAIN} email. "
            "Please register a new student account using your USM email."
        )
    if not user.email_confirmed:
        return "Please confirm your email address first, using the link we emailed you."
    return None


def get_latest_request(user_id: str) -> dict | None:
    """The user's most recent verification request (or None)."""
    result = (
        get_supabase_admin()
        .table("student_verifications")
        .select("id, usm_email, status, rejection_reason, submitted_at, reviewed_at")
        .eq("user_id", user_id)
        .order("submitted_at", desc=True)
        .limit(1)
        .execute()
    )
    return result.data[0] if result.data else None


@router.get("/me")
def get_my_verification(current_user: CurrentUser = Depends(get_current_user)):
    """Everything the verification screen needs, in one call."""
    reason = why_cannot_request(current_user)
    verification_status = current_user.profile["verification_status"]
    approved = get_approved_request(current_user.id) if verification_status == "approved" else None
    return {
        "verification_status": verification_status,
        "email": current_user.email,
        "can_request": reason is None,
        "reason": reason,
        "latest_request": get_latest_request(current_user.id),
        # Shown on the profile. All of it comes from the verification records.
        "university": university_for(approved["usm_email"] if approved else current_user.email),
        "verified_at": approved["reviewed_at"] if approved else None,
        "student_deals_available": count_student_deals(),
    }


@router.post("/request", status_code=status.HTTP_201_CREATED)
def submit_verification_request(current_user: CurrentUser = Depends(get_current_user)):
    """Submit a verification request for the logged-in student."""
    reason = why_cannot_request(current_user)
    if reason:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=reason)

    # The email comes from the verified login token, not from the request
    # body, so a student can't claim an email address they don't own.
    try:
        result = get_supabase_admin().rpc(
            "submit_student_verification",
            {"p_user_id": current_user.id, "p_usm_email": current_user.email},
        ).execute()
    except APIError as error:
        # Raised by the checks inside the SQL function (e.g. a double tap).
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=error.message or "Could not submit your request. Please try again.",
        ) from error

    return {"request": result.data, "verification_status": "pending"}
