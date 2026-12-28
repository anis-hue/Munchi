"""Unit tests for core/orders.py and the image check in routers/account.py.

Run from the backend folder:  python -m unittest tests.test_orders
"""

import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core import orders  # noqa: E402

NOW = datetime(2026, 12, 28, 12, 0, tzinfo=timezone.utc)


def row(status="redeemed", minutes_left=5, original="8.50", paid="5.10"):
    return {
        "id": "claim-1",
        "status": status,
        "locked_price": paid,
        "qr_token": "secret-qr",
        "backup_code": "1234",
        "created_at": "2026-12-28T11:55:00+00:00",
        "redeemed_at": None,
        "cancelled_at": None,
        "expires_at": (NOW + timedelta(minutes=minutes_left)).isoformat(),
        "deals": {
            "id": "deal-1",
            "title": "Nasi Lemak",
            "category": "meal",
            "original_price": original,
            "image_url": None,
            "vendors": {"name": "Cafe Aman", "category": "cafe"},
        },
    }


class StatusTests(unittest.TestCase):
    def test_database_statuses_map_to_order_statuses(self):
        future = (NOW + timedelta(minutes=5)).isoformat()
        past = (NOW - timedelta(minutes=1)).isoformat()
        self.assertEqual(orders.order_status("redeemed", past, NOW), "completed")
        self.assertEqual(orders.order_status("cancelled", future, NOW), "cancelled")
        self.assertEqual(orders.order_status("expired", future, NOW), "expired")
        self.assertEqual(orders.order_status("reserved", future, NOW), "reserved")

    def test_reserved_claim_past_its_time_is_expired(self):
        past = (NOW - timedelta(seconds=1)).isoformat()
        self.assertEqual(orders.order_status("reserved", past, NOW), "expired")


class BuildOrderTests(unittest.TestCase):
    def test_prices_saving_vendor_and_points(self):
        order = orders.build_order(row(), NOW, {"claim-1": 13})
        self.assertEqual(order["status_label"], "Completed")
        self.assertEqual(order["vendor_name"], "Cafe Aman")
        self.assertEqual(order["original_price"], 8.5)
        self.assertEqual(order["paid_price"], 5.1)
        self.assertEqual(order["saving"], 3.4)
        self.assertEqual(order["points_earned"], 13)

    def test_qr_code_only_shown_while_reserved(self):
        self.assertNotIn("qr_token", orders.build_order(row("redeemed"), NOW, {}))
        self.assertNotIn("backup_code", orders.build_order(row("cancelled"), NOW, {}))
        live = orders.build_order(row("reserved", minutes_left=3), NOW, {})
        self.assertEqual(live["qr_token"], "secret-qr")
        self.assertEqual(live["backup_code"], "1234")

    def test_deleted_deal_does_not_crash(self):
        broken = row()
        broken["deals"] = None
        order = orders.build_order(broken, NOW, {})
        self.assertEqual(order["deal_title"], "Deal no longer available")
        self.assertEqual(order["saving"], 0.0)


class SummaryTests(unittest.TestCase):
    def test_savings_count_completed_orders_only(self):
        built = [
            orders.build_order(row("redeemed", original="8.50", paid="5.10"), NOW, {}),
            orders.build_order(row("redeemed", original="5.00", paid="2.50"), NOW, {}),
            orders.build_order(row("cancelled", original="9.00", paid="1.00"), NOW, {}),
        ]
        summary = orders.summarise(built)
        self.assertEqual(summary["total_orders"], 3)
        self.assertEqual(summary["counts"]["completed"], 2)
        self.assertEqual(summary["counts"]["cancelled"], 1)
        self.assertEqual(summary["total_saved"], 5.9)


class ImageCheckTests(unittest.TestCase):
    def test_only_real_images_are_accepted(self):
        from routers.account import detect_image_type

        self.assertEqual(detect_image_type(b"\xff\xd8\xff\xe0rest"), "image/jpeg")
        self.assertEqual(detect_image_type(b"\x89PNG\r\n\x1a\nrest"), "image/png")
        self.assertEqual(detect_image_type(b"RIFF1234WEBPrest"), "image/webp")
        self.assertIsNone(detect_image_type(b"<script>alert(1)</script>"))


if __name__ == "__main__":
    unittest.main()
