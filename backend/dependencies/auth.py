"""
Authentication and role checks shared by every Munchi module.

How it works:
1. The mobile app logs in with Supabase Auth and receives an access token.
2. The app sends it to FastAPI in the header:  Authorization: Bearer <token>
3. get_current_user() asks Supabase whether the token is valid, then loads the
   user's row from the team's "users" table (role, account status, verification).

Usage in any router:
    from dependencies.auth import get_current_user, require_role

    @router.get("/something")
    def something(user: CurrentUser = Depends(get_current_user)): ...

    @router.post("/admin-only")
    def admin_only(user: CurrentUser = Depends(require_role("admin"))): ...
"""

from dataclasses import dataclass

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase_auth.errors import AuthApiError

from core.supabase_admin import get_supabase_admin

# auto_error=False lets us return our own clear 401 message.
bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class CurrentUser:
    """The logged-in user, as seen by the backend."""

    id: str
    email: str
    email_confirmed: bool
    profile: dict

    @property
    def role(self) -> str:
        return self.profile["role"]

    @property
    def is_verified_student(self) -> bool:
        return self.role == "student" and self.profile["verification_status"] == "approved"


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> CurrentUser:
    """Return the logged-in user, or stop the request with 401/403."""
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="You must be logged in",
            headers={"WWW-Authenticate": "Bearer"},
        )

    supabase = get_supabase_admin()

    # Ask Supabase Auth who owns this token (also checks it hasn't expired).
    try:
        auth_response = supabase.auth.get_user(credentials.credentials)
    except AuthApiError as error:
        if "invalid api key" in (error.message or "").lower():
            # The SERVER's key is wrong, not the user's login: say so clearly
            # instead of telling the user their session expired.
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Server misconfigured: SUPABASE_SERVICE_ROLE_KEY in .env is not a valid Supabase secret key",
            ) from error
        auth_response = None  # bad, expired or tampered token
    except Exception:
        auth_response = None
    user = auth_response.user if auth_response else None
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your session is invalid or has expired. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Load the app profile (created automatically by the sign-up trigger).
    result = supabase.table("users").select("*").eq("id", user.id).execute()
    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No Munchi user record found for this account",
        )
    profile = result.data[0]

    if profile.get("deleted_at"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deleted.",
        )

    if profile["account_status"] == "suspended":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been suspended. Please contact an administrator.",
        )

    return CurrentUser(
        id=user.id,
        email=user.email or profile["email"],
        email_confirmed=user.email_confirmed_at is not None,
        profile=profile,
    )


def require_role(*allowed_roles: str):
    """Build a dependency that only lets the given roles through (else 403)."""

    def role_checker(current_user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to do this",
            )
        return current_user

    return role_checker


# One shared admin check, so a router and the endpoints inside it reuse the
# same dependency (FastAPI then runs it once per request).
require_admin = require_role("admin")
