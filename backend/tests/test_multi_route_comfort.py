import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from services.route_comfort import analyze_route_comfort, clear_route_comfort_cache  # noqa: E402


def _make_winding_geometry():
    # Zig-zag mountain road with sharp turns
    return [
        {"lat": 10.000, "lon": 77.000},
        {"lat": 10.008, "lon": 77.008},
        {"lat": 10.002, "lon": 77.016},
        {"lat": 10.010, "lon": 77.024},
        {"lat": 10.004, "lon": 77.032},
        {"lat": 10.012, "lon": 77.040},
    ]


def _make_smooth_geometry():
    # Straight, smooth highway alternative (slightly longer/slower)
    return [
        {"lat": 10.000, "lon": 77.000},
        {"lat": 10.010, "lon": 77.010},
        {"lat": 10.020, "lon": 77.020},
        {"lat": 10.030, "lon": 77.030},
        {"lat": 10.040, "lon": 77.040},
    ]


def test_multi_route_sensitivity_ranking(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    clear_route_comfort_cache()

    mock_osrm_multi = {
        "available": True,
        "distance_km": 10.0,
        "duration_minutes": 18.0,
        "geometry": _make_winding_geometry(),
        "routes": [
            {
                "route_id": "route_1",
                "distance_km": 10.0,
                "duration_minutes": 18.0,
                "coordinates": [[pt["lon"], pt["lat"]] for pt in _make_winding_geometry()],
                "geometry": _make_winding_geometry(),
            },
            {
                "route_id": "route_2",
                "distance_km": 18.0,
                "duration_minutes": 34.0,
                "coordinates": [[pt["lon"], pt["lat"]] for pt in _make_smooth_geometry()],
                "geometry": _make_smooth_geometry(),
            },
        ],
    }

    mock_topo = MagicMock()
    mock_topo.raise_for_status.return_value = None
    mock_topo.json.return_value = {"status": "OK", "results": [{"elevation": 1000.0}] * 6}

    mock_overpass = MagicMock()
    mock_overpass.raise_for_status.return_value = None
    mock_overpass.json.return_value = {"elements": []}

    with patch("services.route_comfort.get_route_between_points", return_value=mock_osrm_multi), \
         patch("services.route_comfort.httpx.get", return_value=mock_topo), \
         patch("services.route_comfort.httpx.post", return_value=mock_overpass):
        high_res = analyze_route_comfort(
            origin={"latitude": 10.0, "longitude": 77.0},
            destination={"latitude": 10.04, "longitude": 77.04},
            sensitivity="high",
            use_cache=False,
        )
        low_res = analyze_route_comfort(
            origin={"latitude": 10.0, "longitude": 77.0},
            destination={"latitude": 10.04, "longitude": 77.04},
            sensitivity="low",
            use_cache=False,
        )

    # High sensitivity should prefer the smooth route_2; low sensitivity prefers faster/shorter route_1
    assert high_res["route_count"] == 2
    assert high_res["single_route_only"] is False
    assert high_res["recommended_route_id"] == "route_2"
    assert high_res["route_ranking"] == ["route_2", "route_1"]

    assert low_res["route_count"] == 2
    assert low_res["recommended_route_id"] == "route_1"
    assert low_res["route_ranking"] == ["route_1", "route_2"]

    # Verify sharp-turn detection & comfort_score per route
    r1_high = next(r for r in high_res["routes"] if r["route_id"] == "route_1")
    r2_high = next(r for r in high_res["routes"] if r["route_id"] == "route_2")
    assert r1_high["sharp_turn_count"] > r2_high["sharp_turn_count"]
    assert r2_high["comfort_score"] > r1_high["comfort_score"]


def test_single_route_only_handling(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    clear_route_comfort_cache()

    mock_osrm_single = {
        "available": True,
        "distance_km": 10.0,
        "duration_minutes": 18.0,
        "geometry": _make_smooth_geometry(),
        "routes": [
            {
                "route_id": "route_1",
                "distance_km": 10.0,
                "duration_minutes": 18.0,
                "coordinates": [[pt["lon"], pt["lat"]] for pt in _make_smooth_geometry()],
                "geometry": _make_smooth_geometry(),
            }
        ],
    }

    mock_topo = MagicMock()
    mock_topo.raise_for_status.return_value = None
    mock_topo.json.return_value = {"status": "OK", "results": [{"elevation": 1000.0}] * 5}

    mock_overpass = MagicMock()
    mock_overpass.raise_for_status.return_value = None
    mock_overpass.json.return_value = {"elements": []}

    with patch("services.route_comfort.get_route_between_points", return_value=mock_osrm_single), \
         patch("services.route_comfort.httpx.get", return_value=mock_topo), \
         patch("services.route_comfort.httpx.post", return_value=mock_overpass):
        res = analyze_route_comfort(
            origin={"latitude": 10.0, "longitude": 77.0},
            destination={"latitude": 10.04, "longitude": 77.04},
            sensitivity="medium",
            use_cache=False,
        )

    assert res["route_count"] == 1
    assert res["single_route_only"] is True
    assert res["recommended_route_id"] == "route_1"
    assert "no alternative routes" in res["recommendation_reason"].lower()
