import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

PROJECT_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = PROJECT_ROOT / "backend"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from database import Base, get_db
from main import app
from services.activity_metadata import (
    get_activity_metadata_by_id,
    get_activity_metadata_list,
)
from services.places import (
    clear_places_cache,
    deduplicate_places,
    enrich_activity_with_place,
    normalize_google_place,
    normalize_osm_place,
)
from services.route_comfort import (
    clear_route_comfort_cache,
    curvature_deg_per_km,
    elevation_stats,
    motion_sickness_heuristic,
    surface_summary,
)


@pytest.fixture
def client():
    clear_places_cache()
    clear_route_comfort_cache()

    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=test_engine,
    )
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)


# ==========================================
# 1. DATA-TEAM CSV METADATA TESTS
# ==========================================

def test_csv_metadata_loads_24_munnar_records_with_pending_decisions(client):
    items = get_activity_metadata_list()
    assert len(items) == 24
    assert all(item["destination"] == "Munnar" for item in items)
    assert all(item["mandatory_or_optional"] == "PENDING_OWNER_DECISION" for item in items)
    assert all(item["is_fixed_every_itinerary"] == "PENDING_OWNER_DECISION" for item in items)
    assert all(item["verification_status"] == "desk_referenced_NOT_company_approved" for item in items)
    assert all(item["company_approved"] is False for item in items)

    res = client.get("/activities/metadata?destination=Munnar")
    assert res.status_code == 200
    body = res.json()
    assert body["count"] == 24
    assert body["activities"][0]["activity_id"] == "M001"
    assert body["activities"][0]["interest_tags"] == ["culture", "tea", "photography"]


# ==========================================
# 2. PLACES API NORMALIZATION & DEDUPLICATION
# ==========================================

def test_normalize_google_place_with_and_without_optional_fields():
    full_place = {
        "name": "Tea Museum (KDHP)",
        "place_id": "ChIJ123456",
        "formatted_address": "Nallathanni Estate, Munnar, Kerala",
        "geometry": {"location": {"lat": 10.0955, "lng": 77.0507}},
        "types": ["museum", "tourist_attraction"],
        "rating": 4.4,
        "opening_hours": {"weekday_text": ["Monday: 9:00 AM - 4:00 PM"]},
    }
    norm = normalize_google_place(full_place)
    assert norm["name"] == "Tea Museum (KDHP)"
    assert norm["place_id"] == "ChIJ123456"
    assert norm["location"]["latitude"] == 10.0955
    assert norm["rating"] == 4.4
    assert norm["opening_hours"] == ["Monday: 9:00 AM - 4:00 PM"]
    assert norm["provider"] == "google_places"
    assert norm["company_approved"] is False
    assert norm["verification_status"] == "api_discovered_PENDING_CONFIRMATION"

    # Missing optional fields (rating, opening_hours, formatted_address)
    minimal_place = {
        "name": "Echo Point",
        "place_id": "ChIJ999",
        "geometry": {"location": {"lat": 10.1208, "lng": 77.1518}},
    }
    norm_min = normalize_google_place(minimal_place)
    assert norm_min["rating"] is None
    assert norm_min["opening_hours"] is None
    assert norm_min["address"] is None
    assert norm_min["company_approved"] is False


def test_normalize_osm_place_and_deduplication():
    osm_raw = {
        "osm_type": "node",
        "osm_id": 5463574823,
        "name": "Attukal Waterfalls",
        "display_name": "Attukal Waterfalls, Munnar, Idukki, Kerala, India",
        "lat": "10.0561",
        "lon": "77.0432",
        "class": "tourism",
        "type": "attraction",
        "extratags": {},
    }
    norm = normalize_osm_place(osm_raw)
    assert norm["place_id"] == "osm:node:5463574823"
    assert norm["provider"] == "openstreetmap"
    assert norm["rating"] is None
    assert norm["opening_hours"] is None
    assert norm["location"]["latitude"] == 10.0561

    # Deduplicate same place_id or same name + nearby coords
    dup_by_id = dict(norm)
    dup_by_coords = dict(norm)
    dup_by_coords["place_id"] = "different_id"
    unique = deduplicate_places([norm, dup_by_id, dup_by_coords])
    assert len(unique) == 1


def test_places_provider_missing_key_and_failure_handling(client, monkeypatch):
    monkeypatch.delenv("GOOGLE_PLACES_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_MAPS_API_KEY", raising=False)

    # Explicitly requesting Google without key returns 503
    res = client.get("/places/search?query=Tea+Museum&provider=google")
    assert res.status_code == 503
    assert "not configured" in res.json()["detail"]

    # OSM provider failure returns 502 with useful error
    with patch("services.places.httpx.get", side_effect=Exception("DNS failure")):
        res_fail = client.get("/places/search?query=Tea+Museum&provider=osm")
        assert res_fail.status_code == 502
        assert "failed" in res_fail.json()["detail"].lower()


def test_enrich_metadata_activity_preserves_id_and_pending_decisions(client, monkeypatch):
    monkeypatch.delenv("GOOGLE_PLACES_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_MAPS_API_KEY", raising=False)

    mock_osm_resp = MagicMock()
    mock_osm_resp.raise_for_status.return_value = None
    mock_osm_resp.json.return_value = [
        {
            "osm_type": "way",
            "osm_id": 12345,
            "name": "KDHP Tea Museum",
            "display_name": "KDHP Tea Museum, Munnar, Kerala",
            "lat": "10.0955",
            "lon": "77.0507",
            "class": "tourism",
            "type": "museum",
            "extratags": {"opening_hours": "Tu-Su 09:00-16:00"},
        }
    ]

    with patch("services.places.httpx.get", return_value=mock_osm_resp):
        res = client.post("/activities/metadata/M001/enrich?provider=osm")
        assert res.status_code == 200
        act = res.json()["activity"]
        assert act["activity_id"] == "M001"
        assert act["mandatory_or_optional"] == "PENDING_OWNER_DECISION"
        assert act["is_fixed_every_itinerary"] == "PENDING_OWNER_DECISION"
        assert act["verification_status"] == "desk_referenced_NOT_company_approved"
        assert act["company_approved"] is False
        assert act["coordinate_confirmation_status"] == "pending_human_confirmation"
        assert act["location"]["latitude"] == 10.0955
        assert act["opening_hours"] == "Tu-Su 09:00-16:00"


def test_human_confirmation_of_trip_activity_coordinates(client):
    trip_payload = {
        "title": "Munnar Live Confirmation Test",
        "destination": "Munnar",
        "days": [
            {
                "day_number": 1,
                "activities": [
                    {
                        "activity_id": "M001",
                        "name": "Tea Museum (KDHP)",
                        "description": "Tea museum visit",
                        "location": {"name": "Tea Museum, Munnar", "latitude": None, "longitude": None},
                        "duration": 90,
                        "category": "sightseeing",
                        "is_fixed": True,
                        "is_optional": False,
                    }
                ],
            }
        ],
    }
    trip_id = client.post("/trips", json=trip_payload).json()["trip_id"]

    confirm_res = client.post(
        f"/trips/{trip_id}/activities/M001/confirm-place",
        json={
            "latitude": 10.095544,
            "longitude": 77.050717,
            "location_name": "KDHP Tea Museum, Munnar",
            "place_id": "osm:way:12345",
        },
    )
    assert confirm_res.status_code == 200
    act = confirm_res.json()["activity"]
    assert act["activity_id"] == "M001"
    assert act["is_fixed"] is True
    assert act["coordinate_confirmation_status"] == "human_confirmed"
    assert act["location"]["latitude"] == 10.095544


# ==========================================
# 3. MULTI-STOP OSRM & ROUTE-COMFORT TESTS
# ==========================================

def test_multi_stop_osrm_routing_parsing(client):
    mock_osrm = MagicMock()
    mock_osrm.raise_for_status.return_value = None
    mock_osrm.json.return_value = {
        "code": "Ok",
        "routes": [
            {
                "distance": 8400.0,
                "duration": 960.0,
                "geometry": {
                    "type": "LineString",
                    "coordinates": [
                        [77.0507, 10.0955],
                        [77.0800, 10.1000],
                        [77.1240, 10.1060],
                    ],
                },
            }
        ],
    }

    with patch("services.routing.httpx.get", return_value=mock_osrm):
        res = client.post(
            "/routing/route",
            json={
                "locations": [
                    {"name": "Tea Museum", "latitude": 10.0955, "longitude": 77.0507},
                    {"name": "Mattupetty Dam", "latitude": 10.1060, "longitude": 77.1240},
                    {"name": "Echo Point", "latitude": 10.1208, "longitude": 77.1518},
                ],
                "optimize": False,
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["available"] is True
        assert len(body["legs"]) == 2
        assert body["total_distance_km"] == 16.8
        assert body["total_duration_minutes"] == 32.0


def test_route_comfort_math_and_insufficient_surface_coverage():
    # Insufficient surface coverage (< 50%) -> bumpiness_estimate is None
    insufficient = surface_summary(
        [{"surface": None, "smoothness": None}] * 8
        + [{"surface": "asphalt", "smoothness": None}] * 2
    )
    assert insufficient["bumpiness_estimate"] is None
    assert insufficient["status"] == "insufficient_verified_surface_data"

    # Sufficient surface coverage (>= 50%)
    sufficient = surface_summary(
        [{"surface": "asphalt", "smoothness": None}] * 7
        + [{"surface": "gravel", "smoothness": None}] * 3
    )
    assert sufficient["bumpiness_estimate"] == "high"
    assert sufficient["status"] == "estimated_from_osm_tags"

    # Uncalibrated heuristic labeling
    ms = motion_sickness_heuristic(180.0, 25.0, 180.0, "high")
    assert ms["method"] == "heuristic_UNCALIBRATED"
    assert ms["is_medically_validated"] is False
    assert 0.0 <= ms["score_0_1"] <= 1.0


def test_route_comfort_endpoint_integration_and_caching(client, monkeypatch):
    monkeypatch.delenv("GOOGLE_MAPS_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_PLACES_API_KEY", raising=False)

    # Missing Google key when provider=google -> 503
    err_res = client.post(
        "/routing/comfort",
        json={
            "origin": {"latitude": 10.0, "longitude": 76.3},
            "destination": {"latitude": 10.0889, "longitude": 77.0595},
            "provider": "google",
        },
    )
    assert err_res.status_code == 503

    mock_osrm_res = {
        "available": True,
        "distance_km": 125.4,
        "duration_minutes": 210.0,
        "geometry": [
            {"lat": 10.0 + i * 0.005, "lon": 76.3 + (0.003 if i % 2 else 0.0)}
            for i in range(20)
        ],
    }

    mock_topo_resp = MagicMock()
    mock_topo_resp.raise_for_status.return_value = None
    mock_topo_resp.json.return_value = {
        "status": "OK",
        "results": [{"elevation": 100.0 + i * 15.0} for i in range(20)],
    }

    mock_overpass_resp = MagicMock()
    mock_overpass_resp.raise_for_status.return_value = None
    mock_overpass_resp.json.return_value = {"elements": []}

    with patch("services.route_comfort.get_route_between_points", return_value=mock_osrm_res), \
         patch("services.route_comfort.httpx.get", return_value=mock_topo_resp), \
         patch("services.route_comfort.httpx.post", return_value=mock_overpass_resp):

        res1 = client.post(
            "/routing/comfort",
            json={
                "origin": {"name": "Kochi", "latitude": 10.0, "longitude": 76.3},
                "destination": {"name": "Munnar", "latitude": 10.0889, "longitude": 77.0595},
                "sensitivity": "high",
                "provider": "osrm",
            },
        )
        assert res1.status_code == 200
        body1 = res1.json()
        assert body1["cached"] is False
        assert body1["route"]["provider"] == "osrm"
        assert body1["geometry"]["elevation"]["gain_m"] > 0
        assert body1["road_surface"]["bumpiness_estimate"] is None
        assert body1["road_surface"]["status"] == "insufficient_verified_surface_data"
        assert body1["motion_sickness"]["method"] == "heuristic_UNCALIBRATED"
        assert body1["motion_sickness"]["is_medically_validated"] is False

        # Second identical request hits cache
        res2 = client.post(
            "/routing/comfort",
            json={
                "origin": {"name": "Kochi", "latitude": 10.0, "longitude": 76.3},
                "destination": {"name": "Munnar", "latitude": 10.0889, "longitude": 77.0595},
                "sensitivity": "high",
                "provider": "osrm",
            },
        )
        assert res2.status_code == 200
        assert res2.json()["cached"] is True


def test_osrm_base_url_env_precedence(monkeypatch):
    from services.routing import DEFAULT_OSRM_DEV_URL, get_osrm_config

    monkeypatch.delenv("OSRM_BASE_URL", raising=False)
    assert get_osrm_config()["base_url"] == DEFAULT_OSRM_DEV_URL

    monkeypatch.setenv("OSRM_BASE_URL", "http://localhost:5000/")
    assert get_osrm_config()["base_url"] == "http://localhost:5000"


def test_resolve_endpoint_location_rajamalai_fallback(monkeypatch):
    from services.route_comfort import _resolve_endpoint_location

    seen_queries = []

    def fake_search_places(query: str, limit: int = 5):
        seen_queries.append(query)
        if "Rajamala," in query or query == "Rajamala":
            return {
                "activities": [
                    {
                        "name": "Rajamala Estate, Devikulam, Idukki, Kerala, India",
                        "location": {
                            "latitude": 10.1514605,
                            "longitude": 77.0256257,
                            "address": "Rajamala Estate, Devikulam, Idukki, Kerala, India",
                        },
                    }
                ]
            }
        return {"activities": []}

    monkeypatch.setattr("services.route_comfort.search_places", fake_search_places)

    resolved_a = _resolve_endpoint_location(
        "Rajamalai, Munnar",
        reference_coords=(10.0869959, 77.0600915),
    )
    assert resolved_a["latitude"] == 10.1514605
    assert resolved_a["longitude"] == 77.0256257
    assert "Rajamala" in resolved_a["name"]
    assert any("Rajamala" in q for q in seen_queries)

    resolved_b = _resolve_endpoint_location(
        "Rajamala, Munnar",
        reference_coords=(10.0869959, 77.0600915),
    )
    assert resolved_b["latitude"] == 10.1514605
    assert resolved_b["longitude"] == 77.0256257


def test_resolve_endpoint_location_rejects_implausible_fallback(monkeypatch):
    import pytest
    from services.route_comfort import RouteComfortError, _resolve_endpoint_location

    def fake_search_places(query: str, limit: int = 5):
        if query == "Rajamalai, Munnar":
            return {"activities": []}
        return {
            "activities": [
                {
                    "name": "Unrelated Faraway Place, Europe",
                    "location": {
                        "latitude": 48.8566,
                        "longitude": 2.3522,
                        "address": "Paris, France",
                    },
                }
            ]
        }

    monkeypatch.setattr("services.route_comfort.search_places", fake_search_places)

    with pytest.raises(RouteComfortError) as exc_info:
        _resolve_endpoint_location(
            "Rajamalai, Munnar",
            reference_coords=(10.0869959, 77.0600915),
        )
    assert exc_info.value.status_code == 404
    assert "Rajamalai, Munnar" in exc_info.value.message


def test_reverse_geocode_endpoint_and_errors(monkeypatch):
    from fastapi.testclient import TestClient
    from main import app
    from services.places import PlacesProviderError, clear_places_cache

    clear_places_cache()
    client = TestClient(app)

    class _FakeResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "name": "Munnar",
                "display_name": "Munnar, Devikulam, Idukki, Kerala, India",
                "address": {"town": "Munnar", "state_district": "Idukki", "state": "Kerala"},
            }

    monkeypatch.setattr("services.places.httpx.get", lambda *a, **kw: _FakeResp())
    resp = client.get("/places/reverse", params={"lat": 10.087, "lon": 77.060})
    assert resp.status_code == 200
    body = resp.json()
    assert body["name"] == "Munnar, Idukki"
    assert body["latitude"] == 10.087
    assert body["longitude"] == 77.060

    # Invalid coordinates rejected
    bad_resp = client.get("/places/reverse", params={"lat": 120.0, "lon": 77.0})
    assert bad_resp.status_code == 422

    # Upstream failure returns 502
    clear_places_cache()
    def _fail_get(*a, **kw):
        raise RuntimeError("network down")

    monkeypatch.setattr("services.places.httpx.get", _fail_get)
    err_resp = client.get("/places/reverse", params={"lat": 10.087, "lon": 77.060})
    assert err_resp.status_code == 502


def test_upcoming_conditions_and_remaining_route_analysis():
    from fastapi.testclient import TestClient
    from main import app

    client = TestClient(app)

    # Winding zig-zag points with sharp turns
    winding_points = [
        {"lat": 10.000, "lon": 77.000},
        {"lat": 10.005, "lon": 77.005},
        {"lat": 10.000, "lon": 77.010},
        {"lat": 10.005, "lon": 77.015},
        {"lat": 10.000, "lon": 77.020},
        {"lat": 10.005, "lon": 77.025},
    ]

    resp = client.post(
        "/routing/comfort/remaining",
        json={
            "points": winding_points,
            "remaining_distance_km": 4.0,
            "remaining_duration_minutes": 12.0,
            "sensitivity": "high",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["predictions_available"] is True
    assert data["comfort_report"] is not None
    for key in [
        "risk_level",
        "risk_score",
        "route_distance_km",
        "curvature_summary",
        "traveller_sensitivity",
        "comfort_suggestions",
        "analysis_source",
    ]:
        assert key in data["comfort_report"]

    upcoming = data["upcoming_conditions"]
    assert upcoming["predictions_available"] is True
    assert upcoming["sharp_turn_sections_count"] > 0
    assert upcoming["next_uncomfortable_section"] is not None
    assert upcoming["next_uncomfortable_section"]["estimated_arrival_minutes"] >= 0
    assert upcoming["upcoming_curve_concentration"] in {"Low", "Medium", "High"}

    # Straight line: no sharp turns or winding sections fabricated
    straight_points = [
        {"lat": 10.000, "lon": 77.000},
        {"lat": 10.010, "lon": 77.000},
        {"lat": 10.020, "lon": 77.000},
        {"lat": 10.030, "lon": 77.000},
    ]
    straight_resp = client.post(
        "/routing/comfort/remaining",
        json={
            "points": straight_points,
            "remaining_distance_km": 3.3,
            "remaining_duration_minutes": 6.0,
            "sensitivity": "medium",
        },
    )
    assert straight_resp.status_code == 200
    straight_data = straight_resp.json()
    assert straight_data["upcoming_conditions"]["sharp_turn_sections_count"] == 0
    assert straight_data["upcoming_conditions"]["winding_sections_count"] == 0
    assert straight_data["upcoming_conditions"]["next_uncomfortable_section"] is None

    # Insufficient geometry (< 3 points): reports unavailable instead of fabricating
    short_resp = client.post(
        "/routing/comfort/remaining",
        json={
            "points": [{"lat": 10.0, "lon": 77.0}, {"lat": 10.001, "lon": 77.001}],
            "remaining_distance_km": 0.15,
            "remaining_duration_minutes": 0.5,
            "sensitivity": "medium",
        },
    )
    assert short_resp.status_code == 200
    short_data = short_resp.json()
    assert short_data["predictions_available"] is False
    assert short_data["comfort_report"] is None


