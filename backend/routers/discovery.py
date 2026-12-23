from datetime import date
import math
import sys
from pathlib import Path
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query  # type: ignore[import-not-found]

BACKEND_DIR = str(Path(__file__).resolve().parent.parent)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from core.supabase_admin import get_supabase_admin  # noqa: E402
from dependencies.auth import CurrentUser, get_current_user  # noqa: E402

router = APIRouter()

EARTH_RADIUS_KM = 6371.0
VALID_SORT_OPTIONS = {
    "distance",
    "price_asc",
    "price_desc",
    "discount_desc",
    "expiry_asc",
    "newest",
}


def _sees_student_deals(user: CurrentUser) -> bool:
    """Same rule as the deals list: only verified students and admins."""
    return user.role == "admin" or user.is_verified_student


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


def _validate_bounds(
    min_lat: Optional[float],
    max_lat: Optional[float],
    min_lng: Optional[float],
    max_lng: Optional[float],
) -> Optional[tuple[float, float, float, float]]:
    """Validate interactive map viewport bounding-box parameters."""
    bounds = (min_lat, max_lat, min_lng, max_lng)
    if all(value is None for value in bounds):
        return None
    if any(value is None for value in bounds):
        raise HTTPException(
            status_code=400,
            detail="min_lat, max_lat, min_lng, and max_lng must all be provided together",
        )
    assert min_lat is not None and max_lat is not None
    assert min_lng is not None and max_lng is not None
    if min_lat > max_lat:
        raise HTTPException(status_code=400, detail="min_lat cannot be greater than max_lat")
    if min_lng > max_lng:
        raise HTTPException(status_code=400, detail="min_lng cannot be greater than max_lng")
    return (min_lat, max_lat, min_lng, max_lng)


def _in_bounds(
    vendor: dict[str, Any],
    bounds: Optional[tuple[float, float, float, float]],
) -> bool:
    """Return True if vendor coordinates fall inside the given map bounding box."""
    if bounds is None:
        return True
    v_lat = vendor.get("latitude")
    v_lng = vendor.get("longitude")
    if v_lat is None or v_lng is None:
        return False
    min_lat, max_lat, min_lng, max_lng = bounds
    return min_lat <= float(v_lat) <= max_lat and min_lng <= float(v_lng) <= max_lng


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


def _public_vendor(vendor: Optional[dict[str, Any]]) -> dict[str, Any]:
    """Return vendor fields safe for discovery responses without private owner_id."""
    if not vendor:
        return {}
    return {k: v for k, v in vendor.items() if k != "owner_id"}


def _format_deal_row(
    row: dict[str, Any],
    lat: Optional[float],
    lng: Optional[float],
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Normalize a deal row joined with vendor data and attach computed GPS distance."""
    vendor = _public_vendor(row.get("vendors"))
    distance_km = _compute_vendor_distance(vendor, lat, lng)
    deal_item = {k: v for k, v in row.items() if k != "vendors"}
    deal_item["vendor"] = vendor or None
    deal_item["distance_km"] = distance_km
    return deal_item, vendor


def _sort_deals(
    deals: list[dict[str, Any]],
    sort_by: str,
    has_coordinates: bool,
) -> list[dict[str, Any]]:
    """Sort discovered deals according to the requested ordering."""
    if sort_by == "distance" and has_coordinates:
        return sorted(
            deals,
            key=lambda item: (
                item["distance_km"] is None,
                item["distance_km"] if item["distance_km"] is not None else float("inf"),
            ),
        )
    if sort_by == "price_asc":
        return sorted(deals, key=lambda item: float(item.get("current_price") or 0))
    if sort_by == "price_desc":
        return sorted(deals, key=lambda item: float(item.get("current_price") or 0), reverse=True)
    if sort_by == "discount_desc":
        return sorted(deals, key=lambda item: float(item.get("discount_pct") or 0), reverse=True)
    if sort_by == "expiry_asc":
        return sorted(
            deals,
            key=lambda item: (item.get("expiry_date") is None, str(item.get("expiry_date") or "")),
        )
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
    vendor_id: Optional[str] = Query(default=None, description="Filter deals for a specific vendor"),
    student_only: Optional[bool] = Query(default=None, description="Filter student-only deals"),
    max_price: Optional[float] = Query(default=None, ge=0, description="Maximum current price"),
    min_discount_pct: Optional[float] = Query(
        default=None,
        ge=0,
        le=90,
        description="Minimum discount percentage",
    ),
    include_out_of_stock: bool = Query(
        default=False,
        description="Include deals with zero stock",
    ),
    sort_by: str = Query(
        default="distance",
        description="Sort order: distance, price_asc, price_desc, discount_desc, expiry_asc, newest",
    ),
    user: CurrentUser = Depends(get_current_user),
):
    """Discover nearby active food deals with GPS distance calculation, search, and filters."""
    if sort_by not in VALID_SORT_OPTIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid sort_by. Choose one of: {', '.join(sorted(VALID_SORT_OPTIONS))}",
        )

    has_coordinates = _validate_coordinates(lat, lng, max_distance_km)

    supabase = get_supabase_admin()
    today = date.today().isoformat()
    query = (
        supabase.table("deals")
        .select("*, vendors(*)")
        .eq("status", "active")
        .or_(f"expiry_date.is.null,expiry_date.gte.{today}")
    )
    if vendor_id:
        query = query.eq("vendor_id", vendor_id)
    if student_only is not None:
        query = query.eq("student_only", student_only)
    if not _sees_student_deals(user):
        query = query.eq("student_only", False)
    if not include_out_of_stock:
        query = query.gt("stock_quantity", 0)

    response = query.execute()
    rows = response.data or []
    if max_price is not None:
        rows = [r for r in rows if float(r["current_price"]) <= max_price]
    if min_discount_pct is not None:
        rows = [r for r in rows if float(r["discount_pct"]) >= min_discount_pct]

    normalized_category = category.strip().lower() if category and category.strip() else None
    normalized_vendor_cat = (
        vendor_category.strip().lower() if vendor_category and vendor_category.strip() else None
    )
    search_text = q.strip() if q and q.strip() else None

    discovered: list[dict[str, Any]] = []
    for row in rows:
        deal_item, vendor = _format_deal_row(row, lat, lng)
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

        distance_km = deal_item["distance_km"]
        if max_distance_km is not None and (distance_km is None or distance_km > max_distance_km):
            continue

        discovered.append(deal_item)

    sorted_deals = _sort_deals(discovered, sort_by, has_coordinates)
    return {
        "user_location": {"lat": lat, "lng": lng} if has_coordinates else None,
        "count": len(sorted_deals),
        "deals": sorted_deals,
    }


@router.get("/vendors")
def discover_vendors(
    lat: Optional[float] = Query(default=None, ge=-90, le=90, description="User latitude"),
    lng: Optional[float] = Query(default=None, ge=-180, le=180, description="User longitude"),
    max_distance_km: Optional[float] = Query(
        default=None,
        gt=0,
        description="Maximum distance from user in kilometers",
    ),
    min_lat: Optional[float] = Query(default=None, ge=-90, le=90, description="Map viewport min latitude"),
    max_lat: Optional[float] = Query(default=None, ge=-90, le=90, description="Map viewport max latitude"),
    min_lng: Optional[float] = Query(default=None, ge=-180, le=180, description="Map viewport min longitude"),
    max_lng: Optional[float] = Query(default=None, ge=-180, le=180, description="Map viewport max longitude"),
    q: Optional[str] = Query(default=None, description="Search vendor name or category"),
    category: Optional[str] = Query(default=None, description="Filter by vendor category"),
    only_with_deals: bool = Query(
        default=False,
        description="Return only vendors that currently have at least one active in-stock deal",
    ),
    user: CurrentUser = Depends(get_current_user),
):
    """Discover active nearby stores/vendors for map pins with active deal summaries."""
    has_coordinates = _validate_coordinates(lat, lng, max_distance_km)
    bounds = _validate_bounds(min_lat, max_lat, min_lng, max_lng)

    supabase = get_supabase_admin()
    today = date.today().isoformat()
    vendors_resp = supabase.table("vendors").select("*").eq("is_active", True).execute()
    deals_resp = (
        supabase.table("deals")
        .select("vendor_id, current_price, discount_pct")
        .eq("status", "active")
        .or_(f"expiry_date.is.null,expiry_date.gte.{today}")
        .gt("stock_quantity", 0)
    )
    if not _sees_student_deals(user):
        deals_resp = deals_resp.eq("student_only", False)
    deals_resp = deals_resp.execute()

    vendor_stats: dict[str, dict[str, Any]] = {}
    for deal in (deals_resp.data or []):
        vid = deal.get("vendor_id")
        if not vid:
            continue
        stats = vendor_stats.setdefault(
            vid,
            {"active_deals_count": 0, "min_price": None, "max_discount_pct": None},
        )
        stats["active_deals_count"] += 1

        price = deal.get("current_price")
        if price is not None:
            price_f = float(price)
            if stats["min_price"] is None or price_f < stats["min_price"]:
                stats["min_price"] = price_f

        discount = deal.get("discount_pct")
        if discount is not None:
            discount_f = float(discount)
            if stats["max_discount_pct"] is None or discount_f > stats["max_discount_pct"]:
                stats["max_discount_pct"] = discount_f

    normalized_category = category.strip().lower() if category and category.strip() else None
    needle = q.strip().lower() if q and q.strip() else None

    results: list[dict[str, Any]] = []
    for vendor in vendors_resp.data or []:
        if not _in_bounds(vendor, bounds):
            continue

        if normalized_category and str(vendor.get("category") or "").strip().lower() != normalized_category:
            continue

        if needle:
            haystack = f"{vendor.get('name') or ''} {vendor.get('category') or ''}".lower()
            if needle not in haystack:
                continue

        distance_km = _compute_vendor_distance(vendor, lat, lng)
        if max_distance_km is not None and (distance_km is None or distance_km > max_distance_km):
            continue

        stats = vendor_stats.get(
            vendor.get("id", ""),
            {"active_deals_count": 0, "min_price": None, "max_discount_pct": None},
        )
        if only_with_deals and stats["active_deals_count"] == 0:
            continue

        vendor_item = _public_vendor(vendor)
        vendor_item["distance_km"] = distance_km
        vendor_item.update(stats)
        results.append(vendor_item)

    if has_coordinates:
        results.sort(
            key=lambda item: (
                item["distance_km"] is None,
                item["distance_km"] if item["distance_km"] is not None else float("inf"),
            )
        )
    else:
        results.sort(key=lambda item: str(item.get("name") or "").lower())

    return {
        "user_location": {"lat": lat, "lng": lng} if has_coordinates else None,
        "count": len(results),
        "vendors": results,
    }


@router.get("/vendors/{vendor_id}/deals")
def get_vendor_deals(
    vendor_id: str,
    lat: Optional[float] = Query(default=None, ge=-90, le=90, description="User latitude"),
    lng: Optional[float] = Query(default=None, ge=-180, le=180, description="User longitude"),
    include_out_of_stock: bool = Query(
        default=False,
        description="Include deals with zero stock",
    ),
    sort_by: str = Query(
        default="price_asc",
        description="Sort order: price_asc, price_desc, discount_desc, expiry_asc, newest",
    ),
    user: CurrentUser = Depends(get_current_user),
):
    """Fetch a vendor's profile and active deals when a user selects a store on the map."""
    if sort_by not in VALID_SORT_OPTIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid sort_by. Choose one of: {', '.join(sorted(VALID_SORT_OPTIONS))}",
        )

    has_coordinates = _validate_coordinates(lat, lng, None)

    supabase = get_supabase_admin()
    today = date.today().isoformat()
    vendor_resp = (
        supabase.table("vendors").select("*").eq("id", vendor_id).eq("is_active", True).execute()
    )
    if not vendor_resp.data:
        raise HTTPException(status_code=404, detail="Active vendor not found")

    vendor = _public_vendor(vendor_resp.data[0])
    vendor["distance_km"] = _compute_vendor_distance(vendor, lat, lng)

    deals_query = (
        supabase.table("deals")
        .select("*")
        .eq("vendor_id", vendor_id)
        .eq("status", "active")
        .or_(f"expiry_date.is.null,expiry_date.gte.{today}")
    )
    if not include_out_of_stock:
        deals_query = deals_query.gt("stock_quantity", 0)

    if not _sees_student_deals(user):
        deals_query = deals_query.eq("student_only", False)
    deals_resp = deals_query.execute()
    deals = [
        {**deal, "distance_km": vendor["distance_km"]}
        for deal in (deals_resp.data or [])
    ]
    sorted_deals = _sort_deals(deals, sort_by, has_coordinates)

    return {
        "vendor": vendor,
        "count": len(sorted_deals),
        "deals": sorted_deals,
    }


@router.get("/categories")
def list_discovery_categories(user: CurrentUser = Depends(get_current_user)):
    """Return available deal and vendor categories from active listings."""
    supabase = get_supabase_admin()
    today = date.today().isoformat()
    deals_query = (
        supabase.table("deals")
        .select("category")
        .eq("status", "active")
        .or_(f"expiry_date.is.null,expiry_date.gte.{today}")
        .gt("stock_quantity", 0)
    )
    if not _sees_student_deals(user):
        deals_query = deals_query.eq("student_only", False)
    deals_resp = deals_query.execute()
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
