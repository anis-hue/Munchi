"""
Module 2 - offline tests for the deals rules.

These need NO Supabase connection and NO network. They check:
  * the price rules (discount maths, current <= original),
  * request validation (bad prices, past expiry, unknown fields, bad status),
  * the role and login checks that run before the database is touched.

Run from the backend folder:
    python -m pytest tests/test_deals_rules.py -q
"""

import sys
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Make "main", "routers", "dependencies" importable when run from anywhere.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from dependencies.auth import CurrentUser, get_current_user  # noqa: E402
from main import app  # noqa: E402
from routers.deals import (  # noqa: E402
    apply_viewer_pricing,
    can_view,
    check_prices,
    expected_current_price,
)

VENDOR_ID = "11111111-1111-1111-1111-111111111111"
client = TestClient(app)


def make_user(role: str, verified: bool = False) -> CurrentUser:
    profile = {
        "role": role,
        "verification_status": "approved" if verified else "unverified",
        "account_status": "active",
    }
    return CurrentUser(
        id="00000000-0000-0000-0000-000000000001",
        email="tester@example.com",
        email_confirmed=True,
        profile=profile,
    )


def valid_body(**changes) -> dict:
    body = {
        "vendor_id": VENDOR_ID,
        "title": "Onigiri Tuna Mayo",
        "category": "Ready-to-Eat",
        "original_price": 5.90,
        "discount_pct": 50,
        "current_price": 2.95,
        "stock_quantity": 8,
        "expiry_date": date.today().isoformat(),
        "student_only": True,
        "status": "active",
    }
    body.update(changes)
    return body


@pytest.fixture(autouse=True)
def reset_overrides():
    yield
    app.dependency_overrides.clear()


def login_as(user: CurrentUser) -> None:
    app.dependency_overrides[get_current_user] = lambda: user


# ---------------------------------------------------------------------------
# Price rules
# ---------------------------------------------------------------------------
def test_seed_deals_pass_the_price_rules():
    # The two rows inserted in the Supabase seed script.
    check_prices(5.90, 50, 2.95)
    check_prices(8.50, 40, 5.10)


def test_expected_price_is_rounded_to_cents():
    assert expected_current_price(5.90, 50) == Decimal("2.95")
    assert expected_current_price(8.50, 40) == Decimal("5.10")


def test_wrong_discounted_price_is_rejected():
    with pytest.raises(ValueError, match="should be RM 2.95"):
        check_prices(5.90, 50, 4.00)


def test_current_price_above_original_is_rejected():
    with pytest.raises(ValueError, match="cannot be higher"):
        check_prices(5.00, 0, 6.00)


# ---------------------------------------------------------------------------
# Non-students: half the student discount on student-only deals
# ---------------------------------------------------------------------------
def stored_deal(student_only: bool = True, discount: float = 40, original: float = 8.50) -> dict:
    return {
        "id": "22222222-2222-2222-2222-222222222222",
        "vendor_id": VENDOR_ID,
        "original_price": original,
        "discount_pct": discount,
        "current_price": float(expected_current_price(original, discount)),
        "student_only": student_only,
    }


def test_verified_student_sees_the_full_discount():
    deal = stored_deal()
    [shown] = apply_viewer_pricing([deal], make_user("student", verified=True))
    assert shown is deal  # untouched
    assert shown["current_price"] == 5.10


def test_non_student_gets_half_the_discount_on_student_only_deals():
    [shown] = apply_viewer_pricing([stored_deal()], make_user("student", verified=False))
    assert shown["discount_pct"] == 20
    assert shown["full_discount_pct"] == 40
    assert shown["current_price"] == 6.80  # 8.50 x (1 - 20%)


def test_half_discount_rounds_to_cents():
    [shown] = apply_viewer_pricing(
        [stored_deal(discount=25, original=5.90)], make_user("student", verified=False)
    )
    assert shown["discount_pct"] == 12.5
    assert shown["current_price"] == 5.16  # 5.90 x 0.875 = 5.1625


def test_non_student_pricing_leaves_open_deals_alone():
    deal = stored_deal(student_only=False)
    [shown] = apply_viewer_pricing([deal], make_user("student", verified=False))
    assert shown is deal


def test_vendors_and_admins_do_not_get_viewer_pricing():
    deal = stored_deal()
    assert apply_viewer_pricing([deal], make_user("vendor")) == [deal]
    assert apply_viewer_pricing([deal], make_user("admin")) == [deal]


def test_non_student_can_view_student_only_deals():
    assert can_view(stored_deal(), make_user("student", verified=False)) is True


# ---------------------------------------------------------------------------
# Create: validation runs before the database is touched
# ---------------------------------------------------------------------------
def test_create_rejects_inconsistent_prices():
    login_as(make_user("vendor"))
    response = client.post("/deals", json=valid_body(current_price=4.00))
    assert response.status_code == 422


def test_create_rejects_past_expiry():
    login_as(make_user("vendor"))
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    response = client.post("/deals", json=valid_body(expiry_date=yesterday))
    assert response.status_code == 422


def test_create_rejects_unknown_status():
    login_as(make_user("vendor"))
    response = client.post("/deals", json=valid_body(status="banana"))
    assert response.status_code == 422


def test_create_rejects_unknown_field():
    login_as(make_user("vendor"))
    response = client.post("/deals", json=valid_body(role="admin"))
    assert response.status_code == 422


def test_create_rejects_discount_over_90_percent():
    login_as(make_user("vendor"))
    response = client.post(
        "/deals", json=valid_body(discount_pct=95, current_price=0.30)
    )
    assert response.status_code == 422


def test_student_cannot_create_deals():
    login_as(make_user("student", verified=True))
    response = client.post("/deals", json=valid_body())
    assert response.status_code == 403


# ---------------------------------------------------------------------------
# Login is required on every deals endpoint
# ---------------------------------------------------------------------------
def test_listing_requires_login():
    response = client.get("/deals")
    assert response.status_code == 401


def test_writes_require_login():
    assert client.post("/deals", json=valid_body()).status_code == 401
    assert client.patch(f"/deals/{VENDOR_ID}", json={"stock_quantity": 1}).status_code == 401
    assert client.delete(f"/deals/{VENDOR_ID}").status_code == 401


# ---------------------------------------------------------------------------
# Halal: set per shop, with a per-deal override
# ---------------------------------------------------------------------------
from routers.deals import effective_tags, halal_choice_to_db  # noqa: E402


def test_deal_follows_a_halal_shop():
    assert effective_tags(["veg"], None, shop_is_halal=True) == ["halal", "veg"]


def test_deal_follows_a_non_halal_shop():
    assert effective_tags(["veg"], None, shop_is_halal=False) == ["veg"]


def test_deal_can_say_not_halal_in_a_halal_shop():
    assert effective_tags([], "not_halal", shop_is_halal=True) == []


def test_deal_can_say_halal_in_a_non_halal_shop():
    assert effective_tags(["spicy"], "halal", shop_is_halal=False) == ["halal", "spicy"]


def test_stored_halal_tag_never_leaks_through_as_a_tag():
    # Old rows may still hold 'halal' in the stored tags: the shop decides.
    assert effective_tags(["halal"], None, shop_is_halal=False) == []


def test_follow_shop_is_stored_as_null():
    assert halal_choice_to_db("follow_shop") is None
    assert halal_choice_to_db("halal") == "halal"
    assert halal_choice_to_db("not_halal") == "not_halal"


def test_halal_is_no_longer_a_stored_tag_in_requests():
    from pydantic import ValidationError
    from routers.deals import DealCreate

    with pytest.raises(ValidationError):
        DealCreate(**valid_body(tags=["halal"]))


from routers.deals import effective_halal  # noqa: E402


def test_effective_halal_is_false_for_a_non_halal_product():
    assert effective_halal(None, shop_is_halal=False) is False
    assert effective_halal("not_halal", shop_is_halal=True) is False
    assert effective_halal("halal", shop_is_halal=False) is True
