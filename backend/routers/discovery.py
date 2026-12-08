import math
from typing import Any, Optional
from fastapi import APIRouter, HTTPException, Query
from database import get_supabase

router = APIRouter()

EARTH_RADIUS_KM = 6371.0
VALID_SORT_OPTIONS = {"distance", "price_asc", "price_desc", "discount_desc", "newest"}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate the great-circle distance in kilometers between two GPS coordinates."""
    lat1_rad, lon1_rad, lat2_rad, lon2_rad = map(math.radians, (lat1, lon1, lat2, lon2))
    dlat = lat2_rad - lat1_rad
    dlon = lon2_rad - lon1_rad
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(dlon / 2) ** 2
    c = 2 * math.asin(math.sqrt(min(1.0, max(0.0, a))))
    return round(EARTH_RADIUS_KM * c, 3)


def _validate_coordinates(
    lat: Optional[float],
    lng: Optional[float],
    max_distance_km: Optional[float],
) -> bool:
    """Validate GPS query parameters and return whether user coordinates were provided."""
    if (lat is None) != (lng is None):
        raise HTTPException(status_code=400, detail="Both lat and lng must be provided together")
    if max_distance_km is not None and lat is None:
        raise HTTPException(
            status_code=400,
            detail="lat and lng are required when filtering by max_distance_km",
        )
    return lat is not None and lng is not None


def _compute_vendor_distance(
    vendor: Optional[dict[str, Any]],
    lat: Optional[float],
    lng: Optional[float],
) -> Optional[float]:
    """Compute distance from user coordinates to a vendor if both have valid coordinates."""
    if lat is None or lng is None or not vendor:
        return None
    v_lat = vendor.get("latitude")
    v_lng = vendor.get("longitude")
    if v_lat is None or v_lng is None:
        return None
    return haversine_km(lat, lng, float(v_lat), float(v_lng))


def _matches_search(deal: dict[str, Any], vendor: dict[str, Any], query_text: str) -> bool:
    """Return True if search text matches deal title, deal category, or vendor details."""
    needle = query_text.strip().lower()
    haystack = " ".join(
        str(value or "")
        for value in (
            deal.get("title"),
            deal.get("category"),
            vendor.get("name"),
            vendor.get("category"),
        )
    ).lower()
    return needle in haystack


def _sort_deals(
    deals: list[dict[str, Any]],
    sort_by: str,
    has_coordinates: bool,
) -> list[dict[str, Any]]:
    """Sort discovered deals according to the requested ordering."""
    if sort_by == "distance" and has_coordinates:
        return sorted(
            deals,
            key=lambda item: (item["distance_km"] is None, item["distance_km"] or float("inf")),
        )
    if sort_by == "price_asc":
        return sorted(deals, key=lambda item: float(item.get("current_price") or 0))
    if sort_by == "price_desc":
        return sorted(deals, key=lambda item: float(item.get("current_price") or 0), reverse=True)
    if sort_by == "discount_desc":
        return sorted(deals, key=lambda item: float(item.get("discount_pct") or 0), reverse=True)
    return sorted(deals, key=lambda item: str(item.get("created_at") or ""), reverse=True)


@router.get("/deals")
def discover_deals(
    lat: Optional[float] = Query(default=None, ge=-90, le=90, description="User latitude"),
    lng: Optional[float] = Query(default=None, ge=-180, le=180, description="User longitude"),
    max_distance_km: Optional[float] = Query(
        default=None,
        gt=0,
        description="Maximum distance from user in kilometers",
    ),
    q: Optional[str] = Query(
        default=None,
        description="Search keyword across deal title, deal category, and vendor name",
    ),
    category: Optional[str] = Query(default=None, description="Filter by deal category"),
    vendor_category: Optional[str] = Query(
        default=None,
        description="Filter by vendor category (e.g., coop_mart, cafe, stall)",
    ),
    student_only: Optional[bool] = Query(default=None, description="Filter student-only deals"),
    include_out_of_stock: bool = Query(
        default=False,
        description="Include deals with zero stock",
    ),
    sort_by: str = Query(
        default="distance",
        description="Sort order: distance, price_asc, price_desc, discount_desc, newest",
    ),
):
    """Discover nearby active food deals with GPS distance calculation, search, and filters."""
    if sort_by not in VALID_SORT_OPTIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid sort_by. Choose one of: {', '.join(sorted(VALID_SORT_OPTIONS))}",
        )

    has_coordinates = _validate_coordinates(lat, lng, max_distance_km)

    supabase = get_supabase()
    query = supabase.table("deals").select("*, vendors(*)").eq("status", "active")
    if student_only is not None:
        query = query.eq("student_only", student_only)
    if not include_out_of_stock:
        query = query.gt("stock_quantity", 0)

    response = query.execute()
    rows = response.data or []

    normalized_category = category.strip().lower() if category and category.strip() else None
    normalized_vendor_cat = (
        vendor_category.strip().lower() if vendor_category and vendor_category.strip() else None
    )
    search_text = q.strip() if q and q.strip() else None

    discovered: list[dict[str, Any]] = []
    for row in rows:
        vendor = row.get("vendors") or {}
        if vendor and vendor.get("is_active") is False:
            continue

        if normalized_category and str(row.get("category") or "").strip().lower() != normalized_category:
            continue

        if (
            normalized_vendor_cat
            and str(vendor.get("category") or "").strip().lower() != normalized_vendor_cat
        ):
            continue

        if search_text and not _matches_search(row, vendor, search_text):
            continue

        distance_km = _compute_vendor_distance(vendor, lat, lng)
        if max_distance_km is not None and (distance_km is None or distance_km > max_distance_km):
            continue

        deal_item = {k: v for k, v in row.items() if k != "vendors"}
        deal_item["vendor"] = vendor or None
        deal_item["distance_km"] = distance_km
        discovered.append(deal_item)

    sorted_deals = _sort_deals(discovered, sort_by, has_coordinates)
    return {"count": len(sorted_deals), "deals": sorted_deals}


@router.get("/vendors")
def discover_vendors(
    lat: Optional[float] = Query(default=None, ge=-90, le=90, description="User latitude"),
    lng: Optional[float] = Query(default=None, ge=-180, le=180, description="User longitude"),
    max_distance_km: Optional[float] = Query(
        default=None,
        gt=0,
        description="Maximum distance from user in kilometers",
    ),
    q: Optional[str] = Query(default=None, description="Search vendor name or category"),
    category: Optional[str] = Query(default=None, description="Filter by vendor category"),
):
    """Discover active nearby stores/vendors along with their active deal counts."""
    has_coordinates = _validate_coordinates(lat, lng, max_distance_km)

    supabase = get_supabase()
    vendors_resp = supabase.table("vendors").select("*").eq("is_active", True).execute()
    deals_resp = (
        supabase.table("deals")
        .select("vendor_id")
        .eq("status", "active")
        .gt("stock_quantity", 0)
        .execute()
    )

    deal_counts: dict[str, int] = {}
    for deal in deals_resp.data or []:
        vid = deal.get("vendor_id")
        if vid:
            deal_counts[vid] = deal_counts.get(vid, 0) + 1

    normalized_category = category.strip().lower() if category and category.strip() else None
    needle = q.strip().lower() if q and q.strip() else None

    results: list[dict[str, Any]] = []
    for vendor in vendors_resp.data or []:
        if normalized_category and str(vendor.get("category") or "").strip().lower() != normalized_category:
            continue

        if needle:
            haystack = f"{vendor.get('name') or ''} {vendor.get('category') or ''}".lower()
            if needle not in haystack:
                continue

        distance_km = _compute_vendor_distance(vendor, lat, lng)
        if max_distance_km is not None and (distance_km is None or distance_km > max_distance_km):
            continue

        vendor_item = dict(vendor)
        vendor_item["distance_km"] = distance_km
        vendor_item["active_deals_count"] = deal_counts.get(vendor.get("id", ""), 0)
        results.append(vendor_item)

    if has_coordinates:
        results.sort(
            key=lambda item: (item["distance_km"] is None, item["distance_km"] or float("inf"))
        )
    else:
        results.sort(key=lambda item: str(item.get("name") or "").lower())

    return {"count": len(results), "vendors": results}


@router.get("/categories")
def list_discovery_categories():
    """Return available deal and vendor categories from active listings."""
    supabase = get_supabase()
    deals_resp = (
        supabase.table("deals")
        .select("category")
        .eq("status", "active")
        .gt("stock_quantity", 0)
        .execute()
    )
    vendors_resp = supabase.table("vendors").select("category").eq("is_active", True).execute()

    deal_categories = sorted(
        {
            str(row["category"]).strip()
            for row in (deals_resp.data or [])
            if row.get("category") and str(row["category"]).strip()
        }
    )
    vendor_categories = sorted(
        {
            str(row["category"]).strip()
            for row in (vendors_resp.data or [])
            if row.get("category") and str(row["category"]).strip()
        }
    )
    return {
        "deal_categories": deal_categories,
        "vendor_categories": vendor_categories,
    }
