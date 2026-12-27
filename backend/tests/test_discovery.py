import sys
from pathlib import Path
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app  # noqa: E402
from routers.discovery import haversine_km  # noqa: E402
from dependencies.auth import CurrentUser, get_current_user  # noqa: E402


def _user(role, status="approved"):
    return CurrentUser(
        id="u1",
        email="a@b.c",
        email_confirmed=True,
        profile={"role": role, "verification_status": status},
    )

SAMPLE_VENDORS = [
    {
        "id": "v1",
        "name": "FamilyMart",
        "category": "coop_mart",
        "latitude": 5.3554,
        "longitude": 100.3016,
        "is_active": True,
    },
    {
        "id": "v2",
        "name": "Desasiswa Aman Damai Cafe",
        "category": "cafe",
        "latitude": 5.3542,
        "longitude": 100.2995,
        "is_active": True,
    },
    {
        "id": "v3",
        "name": "Far Off Stall",
        "category": "stall",
        "latitude": 5.4000,
        "longitude": 100.3500,
        "is_active": True,
    },
]

SAMPLE_DEALS = [
    {
        "id": "d1",
        "vendor_id": "v1",
        "title": "Onigiri Tuna Mayo",
        "category": "near_expiry_grocery",
        "original_price": 5.50,
        "discount_pct": 30.0,
        "current_price": 3.85,
        "stock_quantity": 4,
        "expiry_date": "2027-01-18",
        "student_only": True,
        "status": "active",
        "created_at": "2026-12-02T15:35:05+00:00",
    },
    {
        "id": "d2",
        "vendor_id": "v2",
        "title": "Nasi Ayam Geprek Surplus",
        "category": "surplus_meal",
        "original_price": 8.50,
        "discount_pct": 40.0,
        "current_price": 5.10,
        "stock_quantity": 6,
        "expiry_date": "2027-01-12",
        "student_only": True,
        "status": "active",
        "created_at": "2026-12-04T12:16:28+00:00",
    },
    {
        "id": "d3",
        "vendor_id": "v3",
        "title": "Roti John",
        "category": "surplus_meal",
        "original_price": 6.00,
        "discount_pct": 50.0,
        "current_price": 3.00,
        "stock_quantity": 2,
        "expiry_date": "2027-01-11",
        "student_only": False,
        "status": "active",
        "created_at": "2026-12-05T10:00:00+00:00",
    },
]


class _FakeResponse:
    def __init__(self, data):
        self.data = data


class _FakeQuery:
    """Minimal in-memory Supabase query builder mock for discovery tests."""

    def __init__(self, table_name: str):
        self.table_name = table_name
        self.join_vendors = False
        self.filters = []

    def select(self, columns: str):
        if "vendors(*)" in columns:
            self.join_vendors = True
        return self

    def eq(self, field: str, value):
        self.filters.append(("eq", field, value))
        return self

    def gt(self, field: str, value):
        self.filters.append(("gt", field, value))
        return self

    def gte(self, field: str, value):
        self.filters.append(("gte", field, value))
        return self

    def lte(self, field: str, value):
        self.filters.append(("lte", field, value))
        return self

    def or_(self, expr: str):
        self.filters.append(("or", "expiry_date", expr))
        return self

    def execute(self):
        source = SAMPLE_DEALS if self.table_name == "deals" else SAMPLE_VENDORS
        vendor_map = {v["id"]: v for v in SAMPLE_VENDORS}
        rows = []
        for item in source:
            match = True
            for op, field, value in self.filters:
                current = item.get(field)
                if op == "eq" and current != value:
                    match = False
                elif op == "gt" and not (current is not None and current > value):
                    match = False
                elif op == "gte" and not (current is not None and current >= value):
                    match = False
                elif op == "lte" and not (current is not None and current <= value):
                    match = False
                elif op == "or" and current is not None:
                    min_date = value.split("gte.")[-1]
                    if str(current) < min_date:
                        match = False
            if match:
                copy_item = dict(item)
                if self.join_vendors:
                    copy_item["vendors"] = vendor_map.get(copy_item.get("vendor_id"))
                rows.append(copy_item)
        return _FakeResponse(rows)


class _FakeSupabase:
    def table(self, table_name: str):
        return _FakeQuery(table_name)


class DiscoveryRouterTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self._login("student")
        self.addCleanup(app.dependency_overrides.clear)

    def _login(self, role, status="approved"):
        app.dependency_overrides[get_current_user] = lambda: _user(role, status)

    @patch("routers.discovery.get_supabase_admin", return_value=_FakeSupabase())
    def test_viewer_rules(self, _mock_supabase):
        def prices(query=""):
            deals = self.client.get(f"/discovery/deals{query}").json()["deals"]
            return {d["id"]: d["current_price"] for d in deals}

        self.assertEqual(prices()["d2"], 5.10)
        self._login("student", "unverified")
        self.assertEqual(prices()["d2"], 6.80)
        self.assertNotIn("d2", prices("?max_price=6"))
        self._login("vendor")
        self.assertEqual(set(prices()), {"d3"})

    def test_login_required(self):
        app.dependency_overrides.clear()
        self.assertEqual(self.client.get("/discovery/deals").status_code, 401)

    def test_haversine_known_distance(self):
        dist = haversine_km(5.3558, 100.3019, 5.3554, 100.3016)
        self.assertGreater(dist, 0)
        self.assertLess(dist, 0.2)

    def test_coordinate_validation_errors(self):
        resp_one_coord = self.client.get("/discovery/deals?lat=5.3558")
        self.assertEqual(resp_one_coord.status_code, 400)

        resp_dist_no_coords = self.client.get("/discovery/deals?max_distance_km=2")
        self.assertEqual(resp_dist_no_coords.status_code, 400)

    @patch("routers.discovery.get_supabase_admin", return_value=_FakeSupabase())
    def test_discover_deals_search_and_filters(self, _mock_supabase):
        resp = self.client.get(
            "/discovery/deals?lat=5.3558&lng=100.3019&max_distance_km=1&q=onigiri"
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["count"], 1)
        self.assertEqual(body["deals"][0]["id"], "d1")
        self.assertIsNotNone(body["deals"][0]["distance_km"])

        resp_cat = self.client.get(
            "/discovery/deals?category=surplus_meal&max_price=4&sort_by=price_asc"
        )
        self.assertEqual(resp_cat.status_code, 200)
        self.assertEqual([d["id"] for d in resp_cat.json()["deals"]], ["d3"])

    @patch("routers.discovery.get_supabase_admin", return_value=_FakeSupabase())
    def test_discover_vendors_bounds_and_vendor_deals(self, _mock_supabase):
        resp = self.client.get(
            "/discovery/vendors?min_lat=5.35&max_lat=5.36&min_lng=100.29&max_lng=100.31&only_with_deals=true"
        )
        self.assertEqual(resp.status_code, 200)
        vendors = resp.json()["vendors"]
        self.assertEqual({v["id"] for v in vendors}, {"v1", "v2"})
        self.assertEqual(vendors[0]["active_deals_count"], 1)

        resp_vendor_deals = self.client.get("/discovery/vendors/v1/deals?lat=5.3558&lng=100.3019")
        self.assertEqual(resp_vendor_deals.status_code, 200)
        self.assertEqual(resp_vendor_deals.json()["vendor"]["name"], "FamilyMart")
        self.assertEqual(resp_vendor_deals.json()["count"], 1)

        resp_missing = self.client.get("/discovery/vendors/unknown/deals")
        self.assertEqual(resp_missing.status_code, 404)

    @patch("routers.discovery.get_supabase_admin", return_value=_FakeSupabase())
    def test_zero_distance_sorts_first(self, _mock_supabase):
        resp = self.client.get("/discovery/deals?lat=5.3554&lng=100.3016&sort_by=distance")
        self.assertEqual(resp.status_code, 200)
        deals = resp.json()["deals"]
        self.assertEqual(deals[0]["id"], "d1")
        self.assertEqual(deals[0]["distance_km"], 0.0)

    @patch("routers.discovery.get_supabase_admin", return_value=_FakeSupabase())
    def test_categories_endpoint(self, _mock_supabase):
        resp = self.client.get("/discovery/categories")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("near_expiry_grocery", data["deal_categories"])
        self.assertIn("coop_mart", data["vendor_categories"])


if __name__ == "__main__":
    unittest.main()
