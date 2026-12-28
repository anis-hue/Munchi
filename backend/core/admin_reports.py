"""
Numbers for the admin dashboard and reports (Module 1, Phase 6).
Pure functions, see tests/test_admin_reports.py. The router loads the rows
from Supabase and passes them in; nothing here is invented or sampled.

Days are Malaysian calendar days (UTC+8). Ranges of 7 and 30 days are shown
day by day; 90 days are grouped by week so the chart stays readable.
"""

from datetime import date, datetime, timedelta
from decimal import Decimal

from core.orders import STATUS_LABELS, order_status
from core.vendor_stats import MALAYSIA, _local_date, _money

ALLOWED_RANGES = (7, 30, 90)


def _buckets(today: date, days: int) -> list[tuple[date, date]]:
    """(first day, last day) of each bar, oldest first."""
    start = today - timedelta(days=days - 1)
    step = 7 if days > 31 else 1
    buckets = []
    first = start
    while first <= today:
        last = min(first + timedelta(days=step - 1), today)
        buckets.append((first, last))
        first = last + timedelta(days=1)
    return buckets


def _series(buckets, dates_and_values) -> list[dict]:
    """Add up (date, value) pairs into the buckets."""
    totals = [Decimal(0)] * len(buckets)
    for day, value in dates_and_values:
        for i, (first, last) in enumerate(buckets):
            if first <= day <= last:
                totals[i] += Decimal(str(value))
                break
    return [
        {"start": first.isoformat(), "end": last.isoformat(), "value": float(total)}
        for (first, last), total in zip(buckets, totals)
    ]


def build_overview(
    *,
    users: list[dict],
    claims: list[dict],
    deals: list[dict],
    vendors: list[dict],
    verifications: list[dict],
    days: int,
    now: datetime,
) -> dict:
    """Everything the dashboard and reports screens show for the last `days` days.

    users:         id, role, account_status, verification_status, created_at, deleted_at
    claims:        id, deal_id, status, locked_price, created_at, redeemed_at, expires_at
                   (only those created in the range; older ones are not needed)
    deals:         id, vendor_id, status, original_price
    vendors:       id, name, is_active, approval_status
    verifications: id, status, submitted_at, reviewed_at
    """
    if days not in ALLOWED_RANGES:
        raise ValueError(f"days must be one of {ALLOWED_RANGES}")

    today = now.astimezone(MALAYSIA).date()
    start = today - timedelta(days=days - 1)
    buckets = _buckets(today, days)
    in_range = lambda iso: iso is not None and start <= _local_date(iso) <= today  # noqa: E731

    # ---- users -------------------------------------------------------------
    live_users = [u for u in users if not u.get("deleted_at")]
    roles = {"student": 0, "vendor": 0, "admin": 0}
    for u in live_users:
        roles[u["role"]] = roles.get(u["role"], 0) + 1
    new_users = [u for u in live_users if in_range(u["created_at"])]

    # ---- orders (claims) ---------------------------------------------------
    deals_by_id = {d["id"]: d for d in deals}
    vendor_names = {v["id"]: v["name"] for v in vendors}
    order_counts = {s: 0 for s in STATUS_LABELS}
    revenue = saved = Decimal(0)
    completed_dates = []
    claim_dates = []
    per_shop: dict[str, dict] = {}

    for claim in claims:
        if not in_range(claim["created_at"]):
            continue
        status = order_status(claim["status"], claim.get("expires_at"), now)
        order_counts[status] += 1
        claim_dates.append((_local_date(claim["created_at"]), 1))
        if status != "completed":
            continue
        deal = deals_by_id.get(claim["deal_id"], {})
        paid = Decimal(str(claim["locked_price"]))
        original = Decimal(str(deal.get("original_price") or paid))
        revenue += paid
        saved += max(original - paid, Decimal(0))
        completed_dates.append((_local_date(claim.get("redeemed_at") or claim["created_at"]), 1))
        shop_id = deal.get("vendor_id")
        if shop_id:
            shop = per_shop.setdefault(shop_id, {"orders": 0, "revenue": Decimal(0)})
            shop["orders"] += 1
            shop["revenue"] += paid

    finished = order_counts["completed"] + order_counts["cancelled"] + order_counts["expired"]
    top_shops = sorted(per_shop.items(), key=lambda item: (-item[1]["orders"], -item[1]["revenue"]))[:5]

    # ---- deals, vendors, verification ---------------------------------------
    deal_counts = {"active": 0, "paused": 0, "sold_out": 0, "expired": 0}
    for d in deals:
        deal_counts[d["status"]] = deal_counts.get(d["status"], 0) + 1

    vendor_counts = {"pending": 0, "approved": 0, "rejected": 0}
    for v in vendors:
        vendor_counts[v.get("approval_status") or "approved"] += 1

    verification_counts = {"pending": 0, "approved": 0, "rejected": 0}
    review_hours = []
    for r in verifications:
        verification_counts[r["status"]] = verification_counts.get(r["status"], 0) + 1
        if r.get("reviewed_at") and r.get("submitted_at") and in_range(r["reviewed_at"]):
            waited = datetime.fromisoformat(r["reviewed_at"]) - datetime.fromisoformat(r["submitted_at"])
            review_hours.append(waited.total_seconds() / 3600)

    return {
        "range": {"days": days, "start": start.isoformat(), "end": today.isoformat(),
                  "bucket": "week" if days > 31 else "day"},
        "users": {
            "total": len(live_users),
            "by_role": roles,
            "verified_students": sum(1 for u in live_users if u["role"] == "student" and u["verification_status"] == "approved"),
            "suspended": sum(1 for u in live_users if u["account_status"] == "suspended"),
            "deleted": len(users) - len(live_users),
            "new_in_range": len(new_users),
        },
        "orders": {
            "counts": order_counts,
            "total": sum(order_counts.values()),
            "completion_rate": round(order_counts["completed"] / finished, 3) if finished else None,
            "revenue": _money(revenue),
            "money_saved": _money(saved),
            "meals_rescued": order_counts["completed"],
        },
        "deals": {"counts": deal_counts, "total": len(deals)},
        "vendors": {"counts": vendor_counts, "total": len(vendors), "visible": sum(1 for v in vendors if v["is_active"])},
        "verifications": {
            "counts": verification_counts,
            "reviewed_in_range": len(review_hours),
            "average_review_hours": round(sum(review_hours) / len(review_hours), 1) if review_hours else None,
        },
        "series": {
            "signups": _series(buckets, [(_local_date(u["created_at"]), 1) for u in new_users]),
            "claims": _series(buckets, claim_dates),
            "completed_orders": _series(buckets, completed_dates),
        },
        "top_shops": [
            {"id": shop_id, "name": vendor_names.get(shop_id, "Removed shop"),
             "orders": s["orders"], "revenue": _money(s["revenue"])}
            for shop_id, s in top_shops
        ],
    }
