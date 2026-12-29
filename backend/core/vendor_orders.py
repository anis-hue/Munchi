"""
"Orders received" rules for vendors. Pure functions, see tests/test_vendor_orders.py.

An order is a claim (a redemptions row) on one of the vendor's own deals.

Privacy: a vendor sees only what helps them serve the person at the counter: a
short name ("Aisyah A.") and the account type. Never the full name, email,
phone or user id. The QR token and 4-digit code are never sent either: the
customer has to show them, which is what proves the order is theirs.
"""

from datetime import datetime
from decimal import Decimal

from core.orders import ORDER_STATUSES, STATUS_LABELS, _money, order_status


def short_name(full_name: str | None) -> str:
    """"Aisyah Ahmad" -> "Aisyah A."."""
    words = (full_name or "").split()
    if not words:
        return "Munchi customer"
    return words[0] if len(words) == 1 else f"{words[0]} {words[1][0].upper()}."


def customer_view(user: dict | None) -> dict:
    if not user or user.get("deleted_at"):
        return {"name": "Deleted account", "account_type": None}
    verified = user.get("verification_status") == "approved"
    return {
        "name": short_name(user.get("full_name")),
        "account_type": "verified_student" if verified else "public",
    }


def build_vendor_order(row: dict, users_by_id: dict[str, dict], now: datetime) -> dict:
    """Turn one redemptions row (with its deal and shop) into an order for the vendor."""
    deal = row.get("deals") or {}
    status = order_status(row["status"], row.get("expires_at"), now)
    price = Decimal(str(row["locked_price"]))
    original = Decimal(str(deal.get("original_price") or price))
    return {
        "id": row["id"],
        "reference": row["id"][:8].upper(),
        "status": status,
        "status_label": STATUS_LABELS[status],
        "deal_title": deal.get("title") or "Deleted deal",
        "deal_category": deal.get("category"),
        "image_url": deal.get("image_url"),
        "shop_name": (deal.get("vendors") or {}).get("name"),
        "stock_left": deal.get("stock_quantity"),
        "price": _money(price),
        "original_price": _money(original),
        "discount": _money(max(original - price, Decimal(0))),
        "ordered_at": row["created_at"],
        "expires_at": row.get("expires_at"),
        "completed_at": row.get("redeemed_at"),
        "cancelled_at": row.get("cancelled_at"),
        "customer": customer_view(users_by_id.get(row.get("student_id"))),
    }


def count_by_status(orders: list[dict]) -> dict[str, int]:
    counts = {status: 0 for status in ORDER_STATUSES}
    for order in orders:
        counts[order["status"]] += 1
    return counts
