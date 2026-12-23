"""
End-to-end test for Module 1 (User Account & Admin Management).

WHAT IT DOES
  Creates 3 temporary, auto-confirmed accounts (student, vendor, admin) whose
  emails start with "munchi-e2e-", logs in as each one, checks every Module 1
  feature and security rule against the REAL Supabase project in .env, then
  permanently deletes those 3 accounts. Nothing else is touched, and no
  emails are sent.

HOW TO RUN (from the backend folder, with the virtual environment active)
  python tests/e2e_module1.py

Requires SQL files 001-003 to have been run, and SUPABASE_URL, SUPABASE_KEY
(publishable) and SUPABASE_SERVICE_ROLE_KEY in the project's .env file.
"""

import contextlib
import os
import secrets
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv

# Make "import main" work when this file is run from the backend folder.
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))
load_dotenv(BACKEND_DIR.parent / ".env")

from fastapi.testclient import TestClient  # noqa: E402
from supabase import create_client  # noqa: E402

from main import app  # noqa: E402

SUPABASE_URL = os.environ["SUPABASE_URL"]
PUBLISHABLE_KEY = os.environ["SUPABASE_KEY"]
SERVICE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TEST_PREFIX = "munchi-e2e-"

service = create_client(SUPABASE_URL, SERVICE_KEY)  # test setup/cleanup only
api = TestClient(app)  # calls our FastAPI backend in-process
results: list[tuple[bool, str]] = []


def check(condition: bool, description: str, detail: object = "") -> None:
    results.append((bool(condition), description))
    mark = "PASS" if condition else "FAIL"
    print(f"  [{mark}] {description}" + ("" if condition else f"  -> {detail}"))


def make_user(kind: str, metadata: dict, domain: str = "example.com") -> dict:
    email = f"{TEST_PREFIX}{kind}-{secrets.token_hex(3)}@{domain}"
    password = "E2e-" + secrets.token_urlsafe(12) + "1a"
    created = service.auth.admin.create_user(
        {"email": email, "password": password, "email_confirm": True, "user_metadata": metadata}
    )
    created_ids.append(created.user.id)  # register for cleanup straight away
    # Log in with the PUBLIC key, exactly like the mobile app does.
    login = create_client(SUPABASE_URL, PUBLISHABLE_KEY).auth.sign_in_with_password(
        {"email": email, "password": password}
    )
    token = login.session.access_token
    return {
        "id": created.user.id,
        "email": email,
        "token": token,
        "headers": {"Authorization": f"Bearer {token}"},
        # For calling Supabase directly, bypassing our backend (attack tests).
        "rest": {"apikey": PUBLISHABLE_KEY, "Authorization": f"Bearer {token}"},
    }


def delete_leftover_test_users() -> None:
    """Remove munchi-e2e accounts and users rows left by earlier runs."""
    for user in service.auth.admin.list_users(per_page=1000):
        if (user.email or "").startswith(TEST_PREFIX):
            delete_test_user(user.id)
    # Rows whose login account is already gone (see delete_test_user).
    leftovers = service.table("users").select("id").ilike("email", f"{TEST_PREFIX}%").execute().data
    for row in leftovers:
        delete_test_user(row["id"])


def delete_test_user(user_id: str) -> None:
    # The FK student_verifications.reviewed_by blocks deleting a reviewer, so
    # clear that link on test data first (only rows reviewed by this user).
    try:
        service.table("student_verifications").update({"reviewed_by": None}).eq("reviewed_by", user_id).execute()
    except Exception:
        pass  # table missing: nothing to unlink
    # Deleting the login account does NOT remove the public.users row (the
    # team's users table has no cascade link to auth.users), so remove both.
    # Its student_verifications rows go with it (ON DELETE CASCADE).
    service.table("users").delete().eq("id", user_id).execute()
    with contextlib.suppress(Exception):  # may already be gone
        service.auth.admin.delete_user(user_id)


def run_tests() -> None:
    rest = f"{SUPABASE_URL}/rest/v1"

    print("\nSetting up test accounts...")
    # The student asks to be "admin" at sign-up: the trigger must ignore that.
    student = make_user("student", {"full_name": "E2E Student", "role": "admin"}, "student.usm.my")
    vendor = make_user("vendor", {"full_name": "E2E Vendor", "role": "vendor"})
    admin = make_user("admin", {"full_name": "E2E Admin", "role": "student"})
    service.table("users").update({"role": "admin"}).eq("id", admin["id"]).execute()

    print("\n1. Registration, login and roles")
    check(api.get("/users/me").status_code == 401, "No token -> 401")
    check(api.get("/users/me", headers={"Authorization": "Bearer fake"}).status_code == 401, "Fake token -> 401")
    me = api.get("/users/me", headers=student["headers"]).json()
    check(me["profile"]["role"] == "student", "Sign-up trigger ignores self-chosen 'admin' role", me)
    check(me["profile"]["verification_status"] == "unverified", "New student starts unverified")
    vendor_me = api.get("/users/me", headers=vendor["headers"]).json()
    check(vendor_me["profile"]["role"] == "vendor", "Vendor role saved from sign-up")

    print("\n2. Profile management")
    r = api.patch("/users/me", headers=student["headers"],
                  json={"full_name": "E2E Renamed", "phone": "+60 12-345 6789"})
    check(r.status_code == 200 and r.json()["profile"]["full_name"] == "E2E Renamed", "Edit own name + phone", r.text)
    r = api.patch("/users/me", headers=student["headers"], json={"phone": ""})
    check(r.status_code == 200 and r.json()["profile"]["phone"] is None, "Clear own phone", r.text)
    check(api.patch("/users/me", headers=student["headers"], json={"role": "admin"}).status_code == 422,
          "Backend rejects changing own role (422)")
    check(api.patch("/users/me", headers=student["headers"], json={"phone": "abc"}).status_code == 422,
          "Backend rejects invalid phone (422)")

    print("\n3. Database security (calling Supabase directly, bypassing the backend)")
    r = httpx.patch(f"{rest}/users?id=eq.{student['id']}", headers=student["rest"], json={"role": "admin"})
    check(r.status_code in (401, 403), "RLS: student cannot set own role to admin", r.text)
    r = httpx.patch(f"{rest}/users?id=eq.{student['id']}", headers=student["rest"],
                    json={"verification_status": "approved"})
    check(r.status_code in (401, 403), "RLS: student cannot approve themselves", r.text)
    r = httpx.patch(f"{rest}/users?id=eq.{vendor['id']}",
                    headers={**student["rest"], "Prefer": "return=representation"},
                    json={"full_name": "Hacked"})
    check(r.status_code == 200 and r.json() == [], "RLS: student cannot edit someone else's profile", r.text)
    r = httpx.get(f"{rest}/users?select=id", headers=student["rest"])
    check(r.status_code == 200 and [row["id"] for row in r.json()] == [student["id"]],
          "RLS: student can only read their own profile", r.text)
    r = httpx.post(f"{rest}/student_verifications", headers=student["rest"],
                   json={"user_id": student["id"], "usm_email": student["email"], "status": "approved"})
    check(r.status_code in (401, 403), "RLS: student cannot insert a verification row", r.text)
    r = httpx.post(f"{rest}/rpc/submit_student_verification", headers=student["rest"],
                   json={"p_user_id": student["id"], "p_usm_email": student["email"]})
    check(r.status_code in (401, 403, 404), "Student cannot call the submit function directly", r.text)
    r = httpx.post(f"{rest}/rpc/review_student_verification", headers=student["rest"],
                   json={"p_request_id": student["id"], "p_admin_id": student["id"], "p_decision": "approved"})
    check(r.status_code in (401, 403, 404), "Student cannot call the review function directly", r.text)
    r = httpx.get(f"{rest}/users?select=id", headers={"apikey": PUBLISHABLE_KEY})
    check(r.status_code in (401, 403) or r.json() == [], "Logged-out visitor cannot read users", r.text)

    print("\n4. Student verification")
    v = api.get("/verification/me", headers=vendor["headers"]).json()
    check(v["can_request"] is False, "Vendor cannot request verification")
    check(api.post("/verification/request", headers=vendor["headers"]).status_code == 409, "Vendor request -> 409")
    v = api.get("/verification/me", headers=student["headers"]).json()
    check(v["can_request"] is True and v["latest_request"] is None, "USM student can request", v)
    r = api.post("/verification/request", headers=student["headers"])
    check(r.status_code == 201, "Student submits request (201)", r.text)
    v = api.get("/verification/me", headers=student["headers"]).json()
    check(v["verification_status"] == "pending" and v["can_request"] is False, "Status is now Pending", v)
    check(api.post("/verification/request", headers=student["headers"]).status_code == 409, "Second request -> 409")

    print("\n5. Admin access control")
    for name, user in (("student", student), ("vendor", vendor)):
        codes = {api.get(path, headers=user["headers"]).status_code for path in
                 ("/admin/stats", "/admin/users", "/admin/verifications")}
        check(codes == {403}, f"{name} gets 403 on admin endpoints", codes)

    print("\n6. Admin dashboard and review")
    stats = api.get("/admin/stats", headers=admin["headers"])
    check(stats.status_code == 200 and stats.json()["pending_verifications"] >= 1, "Dashboard stats load", stats.text)
    users = api.get("/admin/users", headers=admin["headers"], params={"search": TEST_PREFIX}).json()
    check(users["total"] == 3, "Search finds the 3 test accounts", users["total"])
    vendors = api.get("/admin/users", headers=admin["headers"], params={"search": TEST_PREFIX, "role": "vendor"}).json()
    check(vendors["total"] == 1, "Role filter works", vendors["total"])
    pending = api.get("/admin/verifications", headers=admin["headers"], params={"page_size": 100}).json()["requests"]
    mine = [req for req in pending if req["usm_email"] == student["email"].lower()]
    check(len(mine) == 1 and mine[0]["student"]["full_name"] == "E2E Renamed",
          "Pending queue shows the request with the student's name", mine)
    request_id = mine[0]["id"] if mine else "00000000-0000-0000-0000-000000000000"

    check(api.post(f"/admin/verifications/{request_id}/reject", headers=admin["headers"],
                   json={"reason": " "}).status_code == 422, "Reject without a reason -> 422")
    r = api.post(f"/admin/verifications/{request_id}/reject", headers=admin["headers"],
                 json={"reason": "E2E test rejection"})
    check(r.status_code == 200, "Admin rejects request", r.text)
    v = api.get("/verification/me", headers=student["headers"]).json()
    check(v["verification_status"] == "rejected" and v["latest_request"]["rejection_reason"] == "E2E test rejection"
          and v["can_request"] is True, "Student sees Rejected + reason, can retry", v)
    synced = service.table("users").select("is_student_verified").eq("id", student["id"]).execute().data
    check(synced and synced[0]["is_student_verified"] is False,
          "Team column users.is_student_verified stays false", synced)
    check(api.post(f"/admin/verifications/{request_id}/approve", headers=admin["headers"]).status_code == 409,
          "Reviewing an already-reviewed request -> 409")

    api.post("/verification/request", headers=student["headers"])
    pending = api.get("/admin/verifications", headers=admin["headers"], params={"page_size": 100}).json()["requests"]
    new_id = next((req["id"] for req in pending if req["usm_email"] == student["email"].lower()), None)
    r = api.post(f"/admin/verifications/{new_id}/approve", headers=admin["headers"])
    check(r.status_code == 200, "Admin approves the resubmitted request", r.text)
    v = api.get("/verification/me", headers=student["headers"]).json()
    check(v["verification_status"] == "approved", "Student is now Approved", v)
    synced = service.table("users").select("is_student_verified").eq("id", student["id"]).execute().data
    check(synced and synced[0]["is_student_verified"] is True, "Team column users.is_student_verified = true", synced)
    r = httpx.post(f"{rest}/rpc/is_verified_student", headers=student["rest"], json={"uid": student["id"]})
    check(r.status_code == 200 and r.json() is True, "is_verified_student() = true (for Modules 2/3)", r.text)
    r = httpx.post(f"{rest}/rpc/is_verified_student", headers=student["rest"], json={"uid": vendor["id"]})
    check(r.status_code == 200 and r.json() is False, "is_verified_student() = false for a vendor", r.text)

    print("\n7. Account status management")
    check(api.patch(f"/admin/users/{admin['id']}/status", headers=admin["headers"],
                    json={"account_status": "suspended"}).status_code == 400, "Admin cannot suspend themselves")
    r = api.patch(f"/admin/users/{vendor['id']}/status", headers=admin["headers"], json={"account_status": "suspended"})
    check(r.status_code == 200, "Admin suspends vendor", r.text)
    r = api.get("/users/me", headers=vendor["headers"])
    check(r.status_code == 403 and "suspended" in r.json()["detail"], "Suspended vendor is blocked (403)", r.text)
    api.patch(f"/admin/users/{vendor['id']}/status", headers=admin["headers"], json={"account_status": "active"})
    check(api.get("/users/me", headers=vendor["headers"]).status_code == 200, "Reactivated vendor works again")


created_ids: list[str] = []

if __name__ == "__main__":
    if not SERVICE_KEY.startswith(("sb_secret_", "eyJ")):
        sys.exit("SUPABASE_SERVICE_ROLE_KEY in .env is not set to a real Supabase secret key. Aborting.")
    for table in ("users", "student_verifications"):
        try:
            service.table(table).select("id", count="exact", head=True).execute()
        except Exception as error:
            sys.exit(f"Table '{table}' is not usable ({error}). Run backend/sql/001-003 in Supabase first.")
    delete_leftover_test_users()
    try:
        run_tests()
    finally:
        print("\nCleaning up test accounts...")
        for user_id in created_ids:
            try:
                delete_test_user(user_id)
            except Exception as error:  # keep cleaning the others
                print(f"  Could not delete {user_id}: {error}")
        left = [u.email for u in service.auth.admin.list_users(per_page=1000)
                if (u.email or "").startswith(TEST_PREFIX)]
        left += [r["email"] for r in service.table("users").select("email")
                 .ilike("email", f"{TEST_PREFIX}%").execute().data]
        print("  All test accounts and users rows removed." if not left else f"  Still present: {left}")

    passed = sum(ok for ok, _ in results)
    print(f"\n{passed}/{len(results)} checks passed")
    sys.exit(0 if passed == len(results) else 1)
