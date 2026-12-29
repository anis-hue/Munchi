"""
End-to-end test for Module 1 (User Account & Admin Management).

WHAT IT DOES
  Creates 3 temporary, auto-confirmed accounts (student, vendor, admin) whose
  emails start with "munchi-e2e-", logs in as each one, checks every Module 1
  feature and security rule against the REAL Supabase project in .env, then
  permanently deletes those 3 accounts. Sections 8-12 (profile upgrade,
  phases 3-6) also use one temporary shop named "munchi-e2e shop", which is
  kept hidden from students the whole time and deleted at the end. Nothing
  else is changed, and no emails are sent.

  The admin activity log is append-only, so the entries this test makes stay
  in it (shown as "Removed account" / "Removed shop" after cleanup).

HOW TO RUN (from the backend folder, with the virtual environment active)
  python tests/e2e_module1.py

Requires SQL files 001-014 to have been run, and SUPABASE_URL, SUPABASE_KEY
(publishable) and SUPABASE_SERVICE_ROLE_KEY in the project's .env file.
"""

import contextlib
import os
import secrets
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
from dotenv import load_dotenv

# Make "import main" work when this file is run from the backend folder.
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))
load_dotenv(BACKEND_DIR.parent / ".env")

import base64  # noqa: E402
import struct  # noqa: E402
import zlib  # noqa: E402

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


def tiny_png() -> str:
    """A real 1x1 PNG as base64, made here so the test needs no image files."""
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    png = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(b"\x00\xea\x58\x0c")) + chunk(b"IEND", b""))
    return base64.b64encode(png * 3).decode()  # repeated so it passes the minimum length


def delete_test_shops() -> None:
    service.table("vendors").delete().like("name", f"{TEST_PREFIX[:-1]} shop%").execute()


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


    # ---------------------------------------------------------------------
    # Profile upgrade (phases 3-6)
    # ---------------------------------------------------------------------
    print("\n8. Impact, orders, food profile, settings, photo (phases 3-4)")
    r = api.get("/users/me/impact", headers=student["headers"])
    body = r.json() if r.status_code == 200 else {}
    check(r.status_code == 200 and body["impact"]["completed_orders"] == 0 and body["points"]["total"] == 0,
          "New student: impact and points start at zero", r.text)
    check(len(body.get("achievements", [])) == 6 and not any(a["unlocked"] for a in body.get("achievements", [])),
          "6 achievements, none unlocked yet", body.get("achievements"))
    r = api.get("/users/me/orders", headers=student["headers"])
    check(r.status_code == 200 and r.json()["orders"] == [], "My orders: empty for a new student", r.text)
    check(api.get("/users/me/orders/00000000-0000-0000-0000-000000000000", headers=student["headers"]).status_code == 404,
          "Someone else's / unknown order -> 404")
    r = api.put("/users/me/food-profile", headers=student["headers"],
                json={"allergies": ["peanuts", "dairy"], "price_min": 1, "price_max": 8})
    check(r.status_code == 200 and r.json()["food_profile"]["allergies"] == ["peanuts", "dairy"], "Save food profile", r.text)
    check(api.put("/users/me/food-profile", headers=student["headers"], json={"allergies": ["chocolate"]}).status_code == 422,
          "Unknown allergy -> 422")
    check(api.put("/users/me/food-profile", headers=student["headers"],
                  json={"price_min": 9, "price_max": 2}).status_code in (400, 422), "Min price above max -> refused")
    r = api.put("/users/me/settings", headers=student["headers"], json={"notify_promotions": True})
    check(r.status_code == 200 and r.json()["settings"]["notify_promotions"] is True, "Save a notification setting", r.text)
    r = httpx.get(f"{rest}/user_food_profile?select=user_id", headers=vendor["rest"])
    check(r.status_code in (401, 403) or r.json() == [], "RLS: vendor cannot read the student's food profile", r.text)
    r = httpx.post(f"{rest}/reward_points", headers=student["rest"],
                   json={"user_id": student["id"], "points": 999, "reason": "cheat"})
    check(r.status_code in (401, 403), "RLS: student cannot give themselves points", r.text)
    r = api.post("/users/me/avatar", headers=student["headers"], json={"image_base64": tiny_png()})
    url = r.json().get("profile", {}).get("avatar_url", "") if r.status_code == 200 else ""
    check(r.status_code == 200 and url.startswith("https://"), "Upload a profile photo", r.text)
    check(api.post("/users/me/avatar", headers=student["headers"],
                   json={"image_base64": base64.b64encode(b"not an image " * 20).decode()}).status_code == 415,
          "Non-image upload -> 415")
    r = api.delete("/users/me/avatar", headers=student["headers"])
    check(r.status_code == 200 and r.json()["profile"]["avatar_url"] is None, "Remove the profile photo", r.text)

    print("\n9. Role-based profiles (phase 5)")
    for who, account, key in (("student", student, "claim_deals"), ("vendor", vendor, "manage_deals"), ("admin", admin, "manage_users")):
        r = api.get("/users/me/permissions", headers=account["headers"])
        check(r.status_code == 200 and key in [p["key"] for p in r.json()["allowed"]], f"Permissions list for {who}", r.text)
    r = api.get("/users/me/shop-summary", headers=vendor["headers"])
    check(r.status_code == 200 and r.json()["shops"] == [], "Vendor without a shop: empty shop summary", r.text)
    check(api.get("/users/me/shop-summary", headers=student["headers"]).status_code == 403, "Student -> 403 on shop summary")
    check(api.get("/users/me/shop-summary", headers=admin["headers"]).status_code == 403, "Admin -> 403 on shop summary")

    print("\n10. Admin dashboard, users, vendors, activity log (phase 6)")
    r = api.get("/admin/overview?days=7", headers=admin["headers"])
    check(r.status_code == 200 and r.json()["users"]["new_in_range"] >= 3, "Overview counts the new accounts", r.text[:200])
    check(api.get("/admin/overview?days=14", headers=admin["headers"]).status_code == 422, "Unsupported range -> 422")
    r = api.get(f"/admin/users/{student['id']}", headers=admin["headers"])
    detail = r.json() if r.status_code == 200 else {}
    check(r.status_code == 200 and len(detail["verifications"]) == 2 and detail["user"]["last_sign_in_at"],
          "User detail: 2 verification requests + last sign-in", r.text[:200])
    check({"verification.rejected", "verification.approved"} <= {e["action"] for e in detail.get("activity", [])},
          "Verification reviews are in the activity log", detail.get("activity"))
    r = api.patch(f"/admin/users/{student['id']}", headers=admin["headers"], json={"full_name": "E2E Fixed Name"})
    check(r.status_code == 200 and r.json()["changed"] == ["full_name"], "Admin corrects a name", r.text)
    check(api.patch(f"/admin/users/{student['id']}", headers=admin["headers"], json={"role": "admin"}).status_code == 422,
          "Admin cannot change a role -> 422")
    log = api.get("/admin/activity?target_type=user&page_size=100", headers=admin["headers"]).json()["entries"]
    mine = [e for e in log if e["target_id"] == student["id"] and e["action"] == "user.edited"]
    check(mine and mine[0]["details"] == {"fields": ["full_name"]}, "Log keeps the field name, not the new value", mine[:1])
    suspended = [e for e in log if e["target_id"] == vendor["id"] and e["action"] == "user.suspended"]
    check(len(suspended) == 1, "Suspension (section 7) is in the log", len(suspended))

    shop = service.table("vendors").insert({
        "name": f"{TEST_PREFIX[:-1]} shop", "category": "stall", "latitude": 5.356, "longitude": 100.302,
        "approval_status": "pending", "is_active": True,
    }).execute().data[0]
    check(shop["is_active"] is False, "Database keeps a pending shop hidden (even if inserted as visible)", shop)
    sid = shop["id"]
    r = api.get("/admin/vendors?approval=pending", headers=admin["headers"])
    check(sid in [v["id"] for v in r.json().get("vendors", [])], "Pending filter lists the new shop", r.text[:200])
    r = api.patch(f"/admin/vendors/{sid}", headers=admin["headers"], json={"is_active": True})
    check(r.status_code == 409, "Cannot show a shop before it is approved", r.text)
    check(api.patch(f"/admin/vendors/{sid}", headers=admin["headers"], json={"owner_id": student["id"]}).status_code == 422,
          "A student cannot be made shop owner")
    r = api.patch(f"/admin/vendors/{sid}", headers=admin["headers"], json={"owner_id": vendor["id"], "is_halal": True})
    check(r.status_code == 200 and sorted(r.json()["changed"]) == ["is_halal", "owner_id"], "Link owner + set halal", r.text)
    r = api.get("/users/me/shop-summary", headers=vendor["headers"])
    check(r.status_code == 200 and [s["id"] for s in r.json()["shops"]] == [sid], "The vendor now sees their shop", r.text[:200])
    check(api.post(f"/admin/vendors/{sid}/review", headers=admin["headers"], json={"decision": "rejected"}).status_code == 422,
          "Reject without a reason -> 422")
    r = api.post(f"/admin/vendors/{sid}/review", headers=admin["headers"], json={"decision": "rejected", "note": "E2E test"})
    check(r.status_code == 200 and r.json()["vendor"]["is_active"] is False and "owner_id" not in r.json()["vendor"],
          "Reject a shop (stays hidden, owner id not exposed)", r.text)
    r = api.get(f"/admin/vendors/{sid}", headers=admin["headers"])
    actions = {e["action"] for e in r.json().get("activity", [])}
    check({"vendor.owner_changed", "vendor.halal_changed", "vendor.rejected"} <= actions, "Shop changes are in the log", actions)
    print("\n10b. Orders received (vendor) and all deals (admin)")
    lapsed = service.table("deals").insert({
        "vendor_id": sid, "title": f"{TEST_PREFIX}lapsed deal", "category": "Bakery", "original_price": 10,
        "discount_pct": 40, "current_price": 6, "stock_quantity": 2, "status": "active", "student_only": True,
        "expiry_date": "2020-01-01",
    }).execute().data[0]
    soon = (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
    order = service.table("redemptions").insert({
        "deal_id": lapsed["id"], "student_id": student["id"], "qr_token": secrets.token_urlsafe(24),
        "locked_price": 6, "status": "reserved", "expires_at": soon,
    }).execute().data[0]
    oid = order["id"]
    r = api.get("/users/me/shop-orders", headers=vendor["headers"])
    check(r.status_code == 200 and [o["id"] for o in r.json()["orders"]] == [oid] and r.json()["counts"]["reserved"] == 1,
          "Vendor sees the order on their deal", r.text[:300])
    check(not any(secret in r.text for secret in (student["id"], student["email"], order["qr_token"], "Fixed Name")),
          "Order hides the customer's id, email, full name and QR token", r.text[:300])
    for name, account in (("student", student), ("admin", admin)):
        check(api.get("/users/me/shop-orders", headers=account["headers"]).status_code == 403, f"{name} -> 403 on shop orders")
        check(api.post(f"/users/me/shop-orders/{oid}/cancel", headers=account["headers"]).status_code == 403,
              f"{name} cannot cancel through the vendor endpoint")
    api.patch(f"/admin/vendors/{sid}", headers=admin["headers"], json={"owner_id": None})
    check(api.get("/users/me/shop-orders", headers=vendor["headers"]).json()["orders"] == [], "Not the owner: no orders listed")
    check(api.post(f"/users/me/shop-orders/{oid}/cancel", headers=vendor["headers"]).status_code == 404,
          "Not the owner: cannot cancel (404)")
    api.patch(f"/admin/vendors/{sid}", headers=admin["headers"], json={"owner_id": vendor["id"]})
    r = api.post(f"/users/me/shop-orders/{oid}/cancel", headers=vendor["headers"])
    check(r.status_code == 200 and r.json()["order"]["status"] == "cancelled", "Vendor cancels a waiting order", r.text)
    check(api.post(f"/users/me/shop-orders/{oid}/cancel", headers=vendor["headers"]).status_code == 409, "Cancel twice -> 409")
    find = {"search": f"{TEST_PREFIX}lapsed"}
    r = api.get("/admin/deals", headers=admin["headers"], params={**find, "status": "expired"})
    check(r.status_code == 200 and [d["id"] for d in r.json()["deals"]] == [lapsed["id"]], "Admin sees a deal past its date as expired", r.text[:300])
    r = api.get("/admin/deals", headers=admin["headers"], params={**find, "status": "active"})
    check(r.status_code == 200 and r.json()["deals"] == [], "...and not as active", r.text[:300])
    service.table("redemptions").delete().eq("deal_id", lapsed["id"]).execute()
    service.table("deals").delete().eq("id", lapsed["id"]).execute()

    for name, account in (("student", student), ("vendor", vendor)):
        codes = {api.get(path, headers=account["headers"]).status_code
                 for path in ("/admin/overview", "/admin/deals", "/admin/vendors", f"/admin/vendors/{sid}", "/admin/activity",
                              f"/admin/users/{student['id']}")}
        check(codes == {403}, f"{name} gets 403 on the new admin endpoints", codes)
    for name, headers in (("logged-in user", admin["rest"]), ("logged-out visitor", {"apikey": PUBLISHABLE_KEY})):
        r = httpx.get(f"{rest}/admin_activity_log?select=id&limit=1", headers=headers)
        check(r.status_code in (401, 403) or r.json() == [], f"RLS: {name} cannot read the activity log directly", r.text)

    print("\n11. Email change keeps users in step (sql/013)")
    new_email = f"{TEST_PREFIX}moved-{secrets.token_hex(3)}@example.com"
    service.auth.admin.update_user_by_id(student["id"], {"email": new_email, "email_confirm": True})
    row = service.table("users").select("email, verification_status").eq("id", student["id"]).execute().data[0]
    check(row["email"] == new_email, "users.email follows the login email", row)
    check(row["verification_status"] == "unverified", "Leaving the USM address removes student verification", row)

    print("\n12. Deleting an account (anonymise)")
    check(api.request("DELETE", "/users/me", headers=vendor["headers"], json={"confirm": "DELETE"}).status_code == 403,
          "Vendors cannot self-delete (shops depend on them)")
    check(api.request("DELETE", "/users/me", headers=student["headers"], json={"confirm": "yes"}).status_code == 400,
          "Wrong confirmation word -> 400")
    r = api.request("DELETE", "/users/me", headers=student["headers"], json={"confirm": "DELETE"})
    check(r.status_code == 200, "Student deletes their account", r.text)
    row = service.table("users").select("full_name, email, phone, deleted_at, account_status").eq("id", student["id"]).execute().data
    check(row and row[0]["full_name"] == "Deleted user" and row[0]["email"].endswith("@deleted.munchi.invalid")
          and row[0]["phone"] is None and row[0]["deleted_at"], "Personal details erased, row kept for history", row)
    food = service.table("user_food_profile").select("user_id").eq("user_id", student["id"]).execute().data
    check(food == [], "Food profile removed", food)
    check(api.get("/users/me", headers=student["headers"]).status_code in (401, 403), "Old login no longer works")
    check(api.patch(f"/admin/users/{student['id']}", headers=admin["headers"], json={"full_name": "Back"}).status_code == 409,
          "Admin cannot edit a deleted account")
    check(api.patch(f"/admin/users/{student['id']}/status", headers=admin["headers"],
                    json={"account_status": "active"}).status_code == 409, "Admin cannot reactivate a deleted account")


created_ids: list[str] = []

if __name__ == "__main__":
    if not SERVICE_KEY.startswith(("sb_secret_", "eyJ")):
        sys.exit("SUPABASE_SERVICE_ROLE_KEY in .env is not set to a real Supabase secret key. Aborting.")
    for table in ("users", "student_verifications"):
        try:
            service.table(table).select("id", count="exact", head=True).execute()
        except Exception as error:
            sys.exit(f"Table '{table}' is not usable ({error}). Run backend/sql/001-003 in Supabase first.")
    delete_test_shops()
    delete_leftover_test_users()
    try:
        run_tests()
    finally:
        print("\nCleaning up test accounts...")
        delete_test_shops()  # first: a shop's owner link would block deleting the vendor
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
