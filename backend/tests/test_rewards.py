"""Unit tests for the reward rules in core/rewards.py (no database needed).

Run from the backend folder:  python -m unittest tests.test_rewards
"""

import sys
import unittest
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core import rewards  # noqa: E402


def order(original, paid, vendor="shop-a"):
    return {"original_price": original, "paid_price": paid, "vendor_id": vendor}


class PointsTests(unittest.TestCase):
    def test_points_are_base_plus_whole_ringgit_saved(self):
        self.assertEqual(rewards.points_for_order(Decimal("8.00"), Decimal("3.00")), 15)
        self.assertEqual(rewards.points_for_order(Decimal("5.00"), Decimal("3.50")), 11)  # RM1.50 -> 1

    def test_no_negative_savings(self):
        self.assertEqual(rewards.points_for_order(Decimal("3.00"), Decimal("4.00")), 10)


class ImpactTests(unittest.TestCase):
    def test_empty_history_is_all_zero(self):
        impact = rewards.calculate_impact([])
        self.assertEqual(impact["completed_orders"], 0)
        self.assertEqual(impact["money_saved"], 0.0)
        self.assertEqual(impact["shops_supported"], 0)

    def test_totals_use_real_prices(self):
        impact = rewards.calculate_impact([
            order("4.00", "3.00", "a"),
            order("5.00", "3.00", "b"),
            order("6.50", "2.25", "a"),
        ])
        self.assertEqual(impact["meals_rescued"], 3)
        self.assertEqual(impact["completed_orders"], 3)
        self.assertEqual(impact["money_saved"], 7.25)  # 1 + 2 + 4.25
        self.assertEqual(impact["money_spent"], 8.25)
        self.assertEqual(impact["shops_supported"], 2)


class LevelTests(unittest.TestCase):
    def test_starts_as_seedling(self):
        level = rewards.calculate_level(0)
        self.assertEqual(level["key"], "seedling")
        self.assertEqual(level["next"]["points_needed"], 100)
        self.assertEqual(level["progress"], 0.0)

    def test_progress_between_levels(self):
        level = rewards.calculate_level(200)
        self.assertEqual(level["key"], "sprout")
        self.assertEqual(level["progress"], 0.5)  # halfway from 100 to 300

    def test_top_level_has_no_next(self):
        level = rewards.calculate_level(5000)
        self.assertEqual(level["key"], "legend")
        self.assertIsNone(level["next"])
        self.assertEqual(level["progress"], 1.0)


class AchievementTests(unittest.TestCase):
    def test_first_order_unlocks_eco_starter_only(self):
        impact = rewards.calculate_impact([order("4.00", "3.00")])
        achievements = {a["key"]: a for a in rewards.calculate_achievements(impact)}
        self.assertTrue(achievements["eco_starter"]["unlocked"])
        self.assertFalse(achievements["deal_hunter"]["unlocked"])
        self.assertEqual(achievements["deal_hunter"]["current"], 1)
        self.assertEqual(achievements["deal_hunter"]["progress"], 0.2)

    def test_next_achievement_is_the_closest_locked_one(self):
        impact = rewards.calculate_impact([order("10.00", "2.00", s) for s in ("a", "b")])
        achievements = rewards.calculate_achievements(impact)
        # orders 2/5 = 0.4, saved 16/20 = 0.8, shops 2/3 = 0.667 -> Smart Saver
        self.assertEqual(rewards.next_achievement(achievements)["key"], "smart_saver")

    def test_progress_never_goes_above_target(self):
        impact = rewards.calculate_impact([order("100.00", "1.00")])
        saver = next(a for a in rewards.calculate_achievements(impact) if a["key"] == "smart_saver")
        self.assertEqual(saver["current"], 20)
        self.assertEqual(saver["progress"], 1.0)


if __name__ == "__main__":
    unittest.main()
