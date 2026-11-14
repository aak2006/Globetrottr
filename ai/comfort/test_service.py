
from ai.comfort import get_comfort_report
import json


# Akshitha's proposed coordinate format.
# Three or more points are required for curvature analysis.
route_points = [
    {"lat": 17.0000, "lon": 78.0000},
    {"lat": 17.0100, "lon": 78.0000},
    {"lat": 17.0100, "lon": 78.0100},
    {"lat": 17.0200, "lon": 78.0100},
    {"lat": 17.0200, "lon": 78.0000},
    {"lat": 17.0300, "lon": 78.0000}
]

report = get_comfort_report(
    route_points,
    sensitivity="high"
)

print(json.dumps(report, indent=4))

# Check the agreed output contract.
expected_fields = {
    "risk_level",
    "risk_score",
    "route_distance_km",
    "curvature_summary",
    "traveller_sensitivity",
    "comfort_suggestions",
    "analysis_source"
}

assert set(report.keys()) == expected_fields
assert report["risk_level"] in {"low", "medium", "high"}
assert report["risk_score"] is None
assert report["analysis_source"] in {
    "groq",
    "rule_based_fallback"
}

print("\nBACKEND INTERFACE TEST PASSED!")
