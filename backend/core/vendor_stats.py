"""
Vendor profile numbers (Module 1, Phase 5). Pure functions, see
tests/test_vendor_stats.py. The router passes in the vendor's own shops,
deals and the claims made on those deals, straight from Supabase.

Privacy: these numbers never say who placed an order (no student names or
emails). See core/vendor_orders.py for what the order list may show.
"""

from datetime import date, datetime, timedelta, timezone
from decimal import ROUND_HALF_UP, Decimal

from core.orders import STATUS_LABELS, order_status

# Malaysia has no daylight saving time, so a fixed UTC+8 is exact.
MALAYSIA = timezone(timedelta(hours=8))

DEAL_STATUSES = ["active", "paused", "sold_out", "expired"]


def _money(value: Decimal) -> float:
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _local_date(iso: str) -> date:
    return datetime.fromisoformat(iso).astimezone(MALAYSIA).date()


def summarise_shop(deals: list[dict], claims: list[dict], now: datetime) -> dict:
    """Listings, orders received, sales and performance for one vendor."""
    deals_by_id = {d["id"]: d for d in deals}
    today = now.astimezone(MALAYSIA).date()
    week = [today - timedelta(days=i) for i in range(6, -1, -1)]  # oldest first

    # ---- orders received -------------------------------------------------
    order_counts = {s: 0 for s in STATUS_LABELS}
    sold_per_deal: dict[str, int] = {}
    claims_per_deal: dict[str, int] = {}
    revenue = discount = month_revenue = Decimal(0)
    items_sold = 0
    daily = {day: {"revenue": Decimal(0), "items": 0} for day in week}
    recent = []

    for claim in sorted(claims, key=lambda c: c["created_at"], reverse=True):
        deal = deals_by_id.get(claim["deal_id"], {})
        status = order_status(claim["status"], claim.get("expires_at"), now)
        order_counts[status] += 1
        claims_per_deal[claim["deal_id"]] = claims_per_deal.get(claim["deal_id"], 0) + 1
        paid = Decimal(str(claim["locked_price"]))

        if status == "completed":
            original = Decimal(str(deal.get("original_price") or paid))
            items_sold += 1
            sold_per_deal[claim["deal_id"]] = sold_per_deal.get(claim["deal_id"], 0) + 1
            revenue += paid
            discount += max(original - paid, Decimal(0))
            sold_on = _local_date(claim.get("redeemed_at") or claim["created_at"])
            if (sold_on.year, sold_on.month) == (today.year, today.month):
                month_revenue += paid
            if sold_on in daily:
                daily[sold_on]["revenue"] += paid
                daily[sold_on]["items"] += 1

        if len(recent) < 10:
            recent.append({
                "id": claim["id"],
                "reference": claim["id"][:8].upper(),
                "deal_title": deal.get("title") or "Deleted deal",
                "status": status,
                "status_label": STATUS_LABELS[status],
                "price": _money(paid),
                "ordered_at": claim["created_at"],
                "completed_at": claim.get("redeemed_at"),
            })

    # ---- listings ----------------------------------------------------------
    listing_counts = {s: 0 for s in DEAL_STATUSES}
    stock_left = 0
    for deal in deals:
        listing_counts[deal["status"]] = listing_counts.get(deal["status"], 0) + 1
        if deal["status"] == "active":
            stock_left += deal.get("stock_quantity") or 0

    items = [
        {
            "id": d["id"],
            "title": d["title"],
            "status": d["status"],
            "stock_quantity": d.get("stock_quantity") or 0,
            "current_price": _money(Decimal(str(d["current_price"]))),
            "original_price": _money(Decimal(str(d["original_price"]))),
            "student_only": d.get("student_only", False),
            "expiry_date": d.get("expiry_date"),
            "image_url": d.get("image_url"),
            "claims": claims_per_deal.get(d["id"], 0),
            "sold": sold_per_deal.get(d["id"], 0),
        }
        for d in sorted(deals, key=lambda d: d["created_at"], reverse=True)
    ]

    # Best sellers: deals with at least one completed order, most sold first.
    best = sorted(sold_per_deal.items(), key=lambda item: -item[1])[:5]
    top_deals = [
        {"id": deal_id, "title": deals_by_id.get(deal_id, {}).get("title") or "Deleted deal", "sold": sold}
        for deal_id, sold in best
    ]

    finished = order_counts["completed"] + order_counts["cancelled"] + order_counts["expired"]
    return {
        "listings": {"counts": listing_counts, "total": len(deals), "stock_left": stock_left, "items": items[:20]},
        "orders": {"counts": order_counts, "total": len(claims), "recent": recent},
        "sales": {
            "revenue_total": _money(revenue),
            "revenue_this_month": _money(month_revenue),
            "items_sold": items_sold,
            "discount_given": _money(discount),
            "average_order": _money(revenue / items_sold) if items_sold else 0.0,
            "last_7_days": [
                {"date": day.isoformat(), "revenue": _money(v["revenue"]), "items": v["items"]}
                for day, v in daily.items()
            ],
        },
        "performance": {
            "meals_rescued": items_sold,
            # Share of finished claims that were collected (None until any finish).
            "completion_rate": round(order_counts["completed"] / finished, 3) if finished else None,
            "active_listings": listing_counts["active"],
            "sold_out_listings": listing_counts["sold_out"],
            "top_deals": top_deals,
        },
    }
