"""
"My Orders" rules (Module 1, Phase 4). Pure functions, see tests/test_orders.py.

An order is a claim (a row in the redemptions table, owned by the claims module).
Its stored status is reserved / redeemed / cancelled / expired. A reserved claim
whose 10 minutes have passed is only marked 'expired' in the database the next
time a claim is created or scanned, so we check expires_at ourselves.
"""

from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

# What the user sees, in the order the filter chips are shown.
ORDER_STATUSES = ["reserved", "completed", "cancelled", "expired"]

STATUS_LABELS = {
    "reserved": "Reserved",
    "completed": "Completed",
    "cancelled": "Cancelled",
    "expired": "Expired",
}


def order_status(stored_status: str, expires_at: str | None, now: datetime) -> str:
    """Map the database status to the status shown in My Orders."""
    if stored_status == "redeemed":
        return "completed"
    if stored_status == "cancelled":
        return "cancelled"
    if stored_status == "reserved":
        if expires_at and datetime.fromisoformat(expires_at) > now:
            return "reserved"
        return "expired"
    return "expired"


def _money(value: Decimal) -> float:
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def build_order(row: dict, now: datetime, points_by_claim: dict[str, int]) -> dict:
    """Turn one redemptions row (with its deal and vendor) into an order."""
    deal = row.get("deals") or {}
    vendor = deal.get("vendors") or {}
    status = order_status(row["status"], row.get("expires_at"), now)

    original = Decimal(str(deal.get("original_price") or 0))
    paid = Decimal(str(row["locked_price"]))
    saving = max(original - paid, Decimal(0))

    order = {
        "id": row["id"],
        "status": status,
        "status_label": STATUS_LABELS[status],
        "deal_id": deal.get("id"),
        "deal_title": deal.get("title") or "Deal no longer available",
        "deal_category": deal.get("category"),
        "image_url": deal.get("image_url"),
        "vendor_name": vendor.get("name") or "Unknown shop",
        "vendor_category": vendor.get("category"),
        "original_price": _money(original),
        "paid_price": _money(paid),
        "saving": _money(saving),
        "ordered_at": row["created_at"],
        "completed_at": row.get("redeemed_at"),
        "cancelled_at": row.get("cancelled_at"),
        "expires_at": row.get("expires_at"),
        "points_earned": points_by_claim.get(row["id"], 0),
    }
    # The QR code and backup code are only useful (and only shown) while the
    # claim can still be collected.
    if status == "reserved":
        order["qr_token"] = row.get("qr_token")
        order["backup_code"] = row.get("backup_code")
    return order


def summarise(orders: list[dict]) -> dict:
    """Counts per status and total savings (completed orders only)."""
    counts = {status: 0 for status in ORDER_STATUSES}
    saved = Decimal(0)
    for order in orders:
        counts[order["status"]] += 1
        if order["status"] == "completed":
            saved += Decimal(str(order["saving"]))
    return {"total_orders": len(orders), "counts": counts, "total_saved": _money(saved)}
