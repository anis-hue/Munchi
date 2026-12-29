"""Unit tests for core/vendor_orders.py.

Run from the backend folder:  python -m unittest tests.test_vendor_orders
"""

import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core.vendor_orders import build_vendor_order, count_by_status, customer_view, short_name  # noqa: E402

NOW = datetime(2026, 12, 28, 12, 0, tzinfo=timezone.utc)
USERS = {"u1": {"id": "u1", "full_name": "Nur Aisyah binti Ahmad", "verification_status": "approved", "deleted_at": None}}


def row(status="reserved", minutes_left=5, **extra):
    return {"id": "abcdef12-0000", "student_id": "u1", "status": status, "locked_price": "6.00",
            "created_at": NOW.isoformat(), "expires_at": (NOW + timedelta(minutes=minutes_left)).isoformat(),
            "qr_token": "secret-token", "backup_code": "1234",
            "deals": {"title": "Nasi", "original_price": "10.00", "vendors": {"name": "Cafe"}}, **extra}


class VendorOrderTests(unittest.TestCase):
    def test_short_name(self):
        self.assertEqual(short_name("Nur Aisyah binti Ahmad"), "Nur A.")
        self.assertEqual(short_name("Mei"), "Mei")
        self.assertEqual(short_name("  "), "Munchi customer")
        self.assertEqual(short_name(None), "Munchi customer")

    def test_never_leaks_identity_or_codes(self):
        text = str(build_vendor_order(row(), USERS, NOW))
        for secret in ("u1", "Ahmad", "Aisyah", "secret-token", "1234"):
            self.assertNotIn(secret, text)

    def test_prices_and_status(self):
        order = build_vendor_order(row(), USERS, NOW)
        self.assertEqual((order["status"], order["price"], order["discount"]), ("reserved", 6.0, 4.0))
        self.assertEqual(build_vendor_order(row(minutes_left=-1), USERS, NOW)["status"], "expired")

    def test_deleted_customer_and_deal(self):
        self.assertEqual(customer_view(None)["name"], "Deleted account")
        self.assertEqual(customer_view({"full_name": "Deleted user", "deleted_at": "x"})["name"], "Deleted account")
        self.assertEqual(build_vendor_order(row(deals=None), USERS, NOW)["deal_title"], "Deleted deal")

    def test_counts(self):
        orders = [build_vendor_order(row(s), USERS, NOW) for s in ("reserved", "redeemed", "redeemed")]
        self.assertEqual(count_by_status(orders), {"reserved": 1, "completed": 2, "cancelled": 0, "expired": 0})


if __name__ == "__main__":
    unittest.main()
