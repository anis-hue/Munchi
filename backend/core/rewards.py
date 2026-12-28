"""
Munchi Impact, levels and achievements (Module 1, Phase 3).

Pure functions only (no database), so they are easy to unit-test
(see tests/test_rewards.py). The router passes in the user's real
completed orders and point total from Supabase.

A "completed order" is a claim with status 'redeemed' (scanned at the counter).
One claim is one food item, so meals rescued = completed orders.
"""

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

# Points for one completed order. MUST match sync_reward_points() in
# sql/012_rewards.sql (the database is what actually awards them).
BASE_POINTS_PER_ORDER = 10


def points_for_order(original_price: Decimal, paid_price: Decimal) -> int:
    """10 points + 1 per whole RM saved (same rule as the SQL function)."""
    saved = max(original_price - paid_price, Decimal(0))
    return BASE_POINTS_PER_ORDER + int(saved // 1)


@dataclass(frozen=True)
class Level:
    key: str
    name: str
    min_points: int
    icon: str


# Ordered from lowest to highest.
LEVELS = [
    Level("seedling", "Seedling", 0, "seed-outline"),
    Level("sprout", "Sprout", 100, "sprout"),
    Level("rescuer", "Food Rescuer", 300, "leaf"),
    Level("legend", "Munchi Legend", 700, "crown"),
]


@dataclass(frozen=True)
class Achievement:
    key: str
    name: str
    description: str
    icon: str
    metric: str  # which stat it counts: "orders", "saved", "shops"
    target: int


ACHIEVEMENTS = [
    Achievement("eco_starter", "Eco Starter", "Complete your first order", "sprout", "orders", 1),
    Achievement("deal_hunter", "Deal Hunter", "Complete 5 orders", "tag-heart", "orders", 5),
    Achievement("smart_saver", "Smart Saver", "Save RM 20 in total", "piggy-bank", "saved", 20),
    Achievement("shop_explorer", "Shop Explorer", "Rescue food from 3 different shops", "store-marker", "shops", 3),
    Achievement("food_hero", "Food Hero", "Complete 15 orders", "trophy", "orders", 15),
    Achievement("planet_protector", "Planet Protector", "Complete 30 orders", "earth", "orders", 30),
]


def money(value: Decimal) -> float:
    """Round to sen for the JSON response."""
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def calculate_impact(completed_orders: list[dict]) -> dict:
    """Totals from the user's completed orders.

    Each order dict needs: original_price, paid_price (numbers or strings)
    and vendor_id.
    """
    saved = Decimal(0)
    spent = Decimal(0)
    shops = set()
    for order in completed_orders:
        original = Decimal(str(order["original_price"]))
        paid = Decimal(str(order["paid_price"]))
        saved += max(original - paid, Decimal(0))
        spent += paid
        if order.get("vendor_id"):
            shops.add(order["vendor_id"])
    return {
        "meals_rescued": len(completed_orders),
        "completed_orders": len(completed_orders),
        "money_saved": money(saved),
        "money_spent": money(spent),
        "shops_supported": len(shops),
    }


def calculate_level(points: int) -> dict:
    """The user's level, and how far they are from the next one."""
    current = LEVELS[0]
    for level in LEVELS:
        if points >= level.min_points:
            current = level
    index = LEVELS.index(current)
    nxt = LEVELS[index + 1] if index + 1 < len(LEVELS) else None

    if nxt is None:
        progress = 1.0
    else:
        span = nxt.min_points - current.min_points
        progress = (points - current.min_points) / span
    return {
        "key": current.key,
        "name": current.name,
        "icon": current.icon,
        "min_points": current.min_points,
        "next": None if nxt is None else {
            "key": nxt.key,
            "name": nxt.name,
            "icon": nxt.icon,
            "min_points": nxt.min_points,
            "points_needed": nxt.min_points - points,
        },
        "progress": round(min(max(progress, 0.0), 1.0), 3),
    }


def calculate_achievements(impact: dict) -> list[dict]:
    """Every achievement with unlocked/locked state and progress."""
    values = {
        "orders": impact["completed_orders"],
        "saved": impact["money_saved"],
        "shops": impact["shops_supported"],
    }
    result = []
    for achievement in ACHIEVEMENTS:
        current = values[achievement.metric]
        result.append({
            "key": achievement.key,
            "name": achievement.name,
            "description": achievement.description,
            "icon": achievement.icon,
            "metric": achievement.metric,
            "target": achievement.target,
            "current": min(current, achievement.target),
            "progress": round(min(current / achievement.target, 1.0), 3),
            "unlocked": current >= achievement.target,
        })
    return result


def next_achievement(achievements: list[dict]) -> dict | None:
    """The locked achievement the user is closest to (None when all unlocked)."""
    locked = [a for a in achievements if not a["unlocked"]]
    if not locked:
        return None
    # Closest first; ties go to the one listed first (the easier one).
    return max(locked, key=lambda a: (a["progress"], -ACHIEVEMENT_ORDER[a["key"]]))


ACHIEVEMENT_ORDER = {a.key: i for i, a in enumerate(ACHIEVEMENTS)}
