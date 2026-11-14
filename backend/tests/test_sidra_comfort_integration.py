import json
import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_DIR.parent
for path in (str(PROJECT_ROOT), str(BACKEND_DIR)):
    if path not in sys.path:
        sys.path.insert(0, path)

from ai.comfort.service import get_comfort_report  # noqa: E402
from services.route_comfort import analyze_route_comfort, clear_route_comfort_cache  # noqa: E402
from services.routing import get_multi_stop_route, get_route_between_points  # noqa: E402

SEVEN_FIELDS = {
    "risk_level",
    "risk_score",
    "route_distance_km",
    "curvature_summary",
    "traveller_sensitivity",
    "comfort_suggestions",
    "analysis_source",
}


def _sample_osrm_response():
    mock_resp = MagicMock()
    mock_resp.raise_for_status.return_value = None
    mock_resp.json.return_value = {
        "code": "Ok",
        "routes": [
            {
                "distance": 12400.0,
                "duration": 1380.0,
                "geometry": {
                    "coordinates": [
                        [77.0595, 10.0889],
                        [77.0650, 10.0950],
                        [77.0720, 10.0910],
                        [77.0800, 10.1000],
                    ]
                },
            }
        ],
    }
    return mock_resp


def test_sidra_service_offline_fallback_returns_seven_fields(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    points = [
        {"lat": 10.0889, "lon": 77.0595},
        {"lat": 10.0950, "lon": 77.0650},
        {"lat": 10.0910, "lon": 77.0720},
    ]
    report = get_comfort_report(points, sensitivity="high")
    assert set(report.keys()) == SEVEN_FIELDS
    assert report["risk_level"] in {"low", "medium", "high"}
    assert report["risk_score"] is None
    assert report["traveller_sensitivity"] == "high"
    assert isinstance(report["comfort_suggestions"], list)
    assert len(report["comfort_suggestions"]) >= 1
    assert report["analysis_source"] == "rule_based_fallback"


def test_sidra_service_groq_success_returns_seven_fields(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    points = [
        {"lat": 10.0889, "lon": 77.0595},
        {"lat": 10.0950, "lon": 77.0650},
        {"lat": 10.0910, "lon": 77.0720},
    ]

    mock_completion = MagicMock()
    mock_completion.choices = [
        MagicMock(
            message=MagicMock(
                content=json.dumps(
                    {
                        "comfort_risk": "high",
                        "explanation": "Winding ghat section with sharp turns.",
                        "suggestions": [
                            "Sit in a front-facing seat.",
                            "Take a 10-minute fresh-air break halfway.",
                            "Keep hydration and ginger lozenges handy.",
                        ],
                    }
                )
            )
        )
    ]

    mock_client = MagicMock()
    mock_client.chat.completions.create.return_value = mock_completion

    with patch("ai.comfort.comfort_advisor.Groq", return_value=mock_client):
        report = get_comfort_report(points, sensitivity="high")

    assert set(report.keys()) == SEVEN_FIELDS
    assert report["analysis_source"] == "groq"
    assert report["traveller_sensitivity"] == "high"
    assert len(report["comfort_suggestions"]) == 3


def test_routing_pair_and_multistop_use_sidra_and_preserve_sensitivity(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    origin = {"name": "A", "latitude": 10.0889, "longitude": 77.0595}
    dest = {"name": "B", "latitude": 10.1000, "longitude": 77.0800}

    with patch("services.routing.httpx.get", return_value=_sample_osrm_response()):
        pair_res = get_route_between_points(origin, dest, sensitivity="low")
        assert pair_res["available"] is True
        assert pair_res["geometry"][0] == {"lat": 10.0889, "lon": 77.0595}
        assert set(pair_res["comfort"].keys()) == SEVEN_FIELDS
        assert pair_res["comfort"]["traveller_sensitivity"] == "low"
        assert pair_res["comfort"]["analysis_source"] == "rule_based_fallback"

        multi_res = get_multi_stop_route([origin, dest], sensitivity="high")
        assert multi_res["available"] is True
        assert set(multi_res["comfort"].keys()) == SEVEN_FIELDS
        assert multi_res["comfort"]["traveller_sensitivity"] == "high"


def test_analyze_route_comfort_returns_seven_fields_and_preserves_legacy(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    clear_route_comfort_cache()

    mock_osrm_res = {
        "available": True,
        "distance_km": 12.4,
        "duration_minutes": 23.0,
        "geometry": [
            {"lat": 10.0889, "lon": 77.0595},
            {"lat": 10.0950, "lon": 77.0650},
            {"lat": 10.0910, "lon": 77.0720},
            {"lat": 10.1000, "lon": 77.0800},
        ],
    }

    mock_topo = MagicMock()
    mock_topo.raise_for_status.return_value = None
    mock_topo.json.return_value = {
        "status": "OK",
        "results": [{"elevation": 1200.0 + i * 25.0} for i in range(4)],
    }

    mock_overpass = MagicMock()
    mock_overpass.raise_for_status.return_value = None
    mock_overpass.json.return_value = {"elements": []}

    with patch("services.route_comfort.get_route_between_points", return_value=mock_osrm_res), \
         patch("services.route_comfort.httpx.get", return_value=mock_topo), \
         patch("services.route_comfort.httpx.post", return_value=mock_overpass):
        result = analyze_route_comfort(
            origin={"latitude": 10.0889, "longitude": 77.0595},
            destination={"latitude": 10.1000, "longitude": 77.0800},
            sensitivity="medium",
            provider="osrm",
            use_cache=False,
        )

    for key in SEVEN_FIELDS:
        assert key in result
    assert set(result["comfort_report"].keys()) == SEVEN_FIELDS
    assert result["traveller_sensitivity"] == "medium"
    assert result["analysis_source"] == "rule_based_fallback"
    assert result["motion_sickness"]["method"] == "heuristic_UNCALIBRATED"
