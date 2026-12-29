"""Unit tests for core/vendor_stats.py and core/permissions.py.

Run from the backend folder:  python -m unittest tests.test_vendor_stats
"""

import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core.permissions import permissions_for  # noqa: E402
from core.vendor_stats import summarise_shop  # noqa: E402

NOW = datetime(2026, 12, 28, 12, 0, tzinfo=timezone.utc)  # 8pm in Malaysia


def deal(id_, status="active", stock=3, original="10.00", current="6.00", created="2026-12-20T00:00:00+00:00"):
    return {"id": id_, "vendor_id": "shop-1", "title": f"Deal {id_}", "status": status,
            "stock_quantity": stock, "original_price": original, "current_price": current,
            "expiry_date": None, "student_only": False, "image_url": None, "created_at": created}


def claim(id_, deal_id, status="redeemed", paid="6.00", created=None, redeemed=None, minutes_left=-60):
    created = created or (NOW - timedelta(hours=1)).isoformat()
    return {"id": id_, "deal_id": deal_id, "status": status, "locked_price": paid,
            "created_at": created, "redeemed_at": redeemed if redeemed is not None else (created if status == "redeemed" else None),
            "expires_at": (NOW + timedelta(minutes=minutes_left)).isoformat()}


class SummariseShopTests(unittest.TestCase):
    def test_empty_shop(self):
        s = summarise_shop([], [], NOW)
        self.assertEqual(s["listings"]["total"], 0)
        self.assertEqual(s["orders"]["total"], 0)
        self.assertEqual(s["sales"]["revenue_total"], 0.0)
        self.assertEqual(s["sales"]["average_order"], 0.0)
        self.assertIsNone(s["performance"]["completion_rate"])
        self.assertEqual(len(s["sales"]["last_7_days"]), 7)

    def test_only_completed_orders_count_as_sales(self):
        deals = [deal("d1")]
        claims = [
            claim("c1", "d1", "redeemed"),
            claim("c2", "d1", "cancelled"),
            claim("c3", "d1", "reserved", minutes_left=10),   # still waiting
            claim("c4", "d1", "reserved", minutes_left=-5),   # lapsed -> expired
        ]
        s = summarise_shop(deals, claims, NOW)
        self.assertEqual(s["orders"]["counts"], {"reserved": 1, "completed": 1, "cancelled": 1, "expired": 1})
        self.assertEqual(s["sales"]["items_sold"], 1)
        self.assertEqual(s["sales"]["revenue_total"], 6.0)
        self.assertEqual(s["sales"]["discount_given"], 4.0)
        # 1 collected out of 3 finished (the waiting one is not finished yet).
        self.assertAlmostEqual(s["performance"]["completion_rate"], 0.333)
        self.assertEqual(s["listings"]["items"][0]["claims"], 4)
        self.assertEqual(s["listings"]["items"][0]["sold"], 1)

    def test_this_month_and_last_7_days_use_malaysia_time(self):
        deals = [deal("d1")]
        claims = [
            # 30 Nov 17:00 UTC = 1 Dec 01:00 in Malaysia -> counts as December.
            claim("c1", "d1", created="2026-11-30T17:00:00+00:00"),
            claim("c2", "d1", created="2026-11-30T15:00:00+00:00"),  # 30 Nov 23:00 MY
            claim("c3", "d1", paid="4.00"),                            # today
        ]
        s = summarise_shop(deals, claims, NOW)
        self.assertEqual(s["sales"]["revenue_total"], 16.0)
        self.assertEqual(s["sales"]["revenue_this_month"], 10.0)
        last = s["sales"]["last_7_days"]
        self.assertEqual(last[-1], {"date": "2026-12-28", "revenue": 4.0, "items": 1})
        self.assertEqual(last[0]["date"], "2026-12-22")

    def test_listing_counts_and_stock(self):
        deals = [deal("d1", stock=3), deal("d2", "sold_out", 0), deal("d3", "paused", 5)]
        s = summarise_shop(deals, [], NOW)
        self.assertEqual(s["listings"]["counts"]["active"], 1)
        self.assertEqual(s["listings"]["counts"]["sold_out"], 1)
        self.assertEqual(s["listings"]["stock_left"], 3)  # paused stock is not on sale

    def test_recent_orders_have_no_student_identity(self):
        c = claim("abcdef123456", "d1")
        c["student_id"] = "student-uuid"
        s = summarise_shop([deal("d1")], [c], NOW)
        order = s["orders"]["recent"][0]
        self.assertNotIn("student_id", order)
        self.assertEqual(order["reference"], "ABCDEF12")

    def test_claim_on_deleted_deal(self):
        s = summarise_shop([], [claim("c1", "gone")], NOW)
        self.assertEqual(s["orders"]["recent"][0]["deal_title"], "Deleted deal")


class PermissionTests(unittest.TestCase):
    def test_each_role(self):
        self.assertIn("manage_deals", [p["key"] for p in permissions_for("vendor")["allowed"]])
        self.assertIn("manage_users", [p["key"] for p in permissions_for("admin")["allowed"]])
        self.assertNotIn("manage_users", [p["key"] for p in permissions_for("student")["allowed"]])

    def test_unknown_role_gets_nothing(self):
        self.assertEqual(permissions_for("hacker")["allowed"], [])


if __name__ == "__main__":
    unittest.main()
