"""Unit tests for core/admin_reports.py and core/activity_log.changed_fields.

Run from the backend folder:  python -m unittest tests.test_admin_reports
"""

import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core.activity_log import ACTION_LABELS, changed_fields, log_admin_action  # noqa: E402
from core.admin_reports import build_overview  # noqa: E402

NOW = datetime(2026, 12, 28, 4, 0, tzinfo=timezone.utc)  # 12:00 in Malaysia


def ago(days=0, hours=0):
    return (NOW - timedelta(days=days, hours=hours)).isoformat()


def user(role="student", days=0, status="active", verification="unverified", deleted=False):
    return {"id": f"u{role}{days}", "role": role, "account_status": status, "verification_status": verification,
            "created_at": ago(days), "deleted_at": ago(0) if deleted else None}


def claim(status="redeemed", days=0, paid="5.00", deal="d1", minutes_left=-30):
    created = ago(days)
    return {"id": f"c{days}{status}", "deal_id": deal, "status": status, "locked_price": paid, "created_at": created,
            "redeemed_at": created if status == "redeemed" else None,
            "expires_at": (NOW + timedelta(minutes=minutes_left)).isoformat()}


BASE = dict(
    deals=[{"id": "d1", "vendor_id": "v1", "status": "active", "original_price": "8.00"},
           {"id": "d2", "vendor_id": "v2", "status": "sold_out", "original_price": "4.00"}],
    vendors=[{"id": "v1", "name": "FamilyMart", "is_active": True, "approval_status": "approved"},
             {"id": "v2", "name": "Cafe", "is_active": False, "approval_status": "pending"}],
    verifications=[],
)


def overview(users=(), claims=(), days=7, **extra):
    args = {**BASE, **extra}
    return build_overview(users=list(users), claims=list(claims), days=days, now=NOW, **args)


class OverviewTests(unittest.TestCase):
    def test_empty(self):
        o = overview()
        self.assertEqual(o["users"]["total"], 0)
        self.assertEqual(o["orders"]["total"], 0)
        self.assertIsNone(o["orders"]["completion_rate"])
        self.assertEqual(len(o["series"]["signups"]), 7)
        self.assertEqual(o["top_shops"], [])

    def test_users_by_role_and_deleted_are_not_counted(self):
        o = overview(users=[user(), user(verification="approved", days=1), user("vendor", 3),
                            user("admin", 40), user(days=2, deleted=True), user(days=1, status="suspended")])
        self.assertEqual(o["users"]["total"], 5)
        self.assertEqual(o["users"]["by_role"], {"student": 3, "vendor": 1, "admin": 1})
        self.assertEqual(o["users"]["verified_students"], 1)
        self.assertEqual(o["users"]["suspended"], 1)
        self.assertEqual(o["users"]["deleted"], 1)
        self.assertEqual(o["users"]["new_in_range"], 4)  # admin joined 40 days ago

    def test_orders_money_and_top_shops(self):
        o = overview(claims=[claim(), claim(days=1, paid="6.00"), claim("cancelled"),
                             claim("reserved", minutes_left=10), claim(days=10)])  # 10 days ago: outside 7
        self.assertEqual(o["orders"]["counts"], {"reserved": 1, "completed": 2, "cancelled": 1, "expired": 0})
        self.assertEqual(o["orders"]["revenue"], 11.0)
        self.assertEqual(o["orders"]["money_saved"], 5.0)  # (8-5) + (8-6)
        self.assertAlmostEqual(o["orders"]["completion_rate"], 0.667)
        self.assertEqual(o["top_shops"], [{"id": "v1", "name": "FamilyMart", "orders": 2, "revenue": 11.0}])

    def test_daily_series_ends_today(self):
        o = overview(claims=[claim(), claim(days=1), claim(days=1)])
        series = o["series"]["completed_orders"]
        self.assertEqual(series[-1], {"start": "2026-12-28", "end": "2026-12-28", "value": 1.0})
        self.assertEqual(series[-2]["value"], 2.0)
        self.assertEqual(sum(b["value"] for b in o["series"]["claims"]), 3.0)

    def test_ninety_days_grouped_by_week(self):
        o = overview(users=[user(days=89), user(days=0)], days=90)
        self.assertEqual(o["range"]["bucket"], "week")
        self.assertEqual(len(o["series"]["signups"]), 13)  # 12 full weeks + 6 days
        self.assertEqual(sum(b["value"] for b in o["series"]["signups"]), 2.0)
        self.assertEqual(o["series"]["signups"][-1]["end"], "2026-12-28")

    def test_vendor_and_verification_counts(self):
        o = overview(verifications=[
            {"id": "r1", "status": "approved", "submitted_at": ago(1, 3), "reviewed_at": ago(1)},
            {"id": "r2", "status": "pending", "submitted_at": ago(0), "reviewed_at": None},
        ])
        self.assertEqual(o["vendors"]["counts"], {"pending": 1, "approved": 1, "rejected": 0})
        self.assertEqual(o["vendors"]["visible"], 1)
        self.assertEqual(o["verifications"]["counts"]["pending"], 1)
        self.assertEqual(o["verifications"]["average_review_hours"], 3.0)
        self.assertEqual(o["deals"]["counts"]["sold_out"], 1)

    def test_rejects_other_ranges(self):
        with self.assertRaises(ValueError):
            overview(days=14)


class ActivityLogTests(unittest.TestCase):
    def test_changed_fields_lists_names_only(self):
        self.assertEqual(changed_fields({"full_name": "A", "phone": "1"}, {"full_name": "B", "phone": "1"}), ["full_name"])
        self.assertEqual(changed_fields({"phone": None}, {"phone": None}), [])

    def test_unknown_action_is_refused(self):
        with self.assertRaises(ValueError):
            log_admin_action("a", "user.deleted_everything", "user", "x")

    def test_actions_match_the_database_list(self):
        sql = (Path(__file__).resolve().parents[1] / "sql" / "014_admin_tools.sql").read_text(encoding="utf-8")
        for action in ACTION_LABELS:
            self.assertIn(f"'{action}'", sql)


if __name__ == "__main__":
    unittest.main()
