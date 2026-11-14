
from .comfort_analyzer import analyse_route
from .comfort_advisor import generate_ai_suggestions


def get_comfort_report(route_points, sensitivity="medium"):
    """
    Input:
        route_points: Ordered GPS coordinates using lat/lon or lat/lng.
        sensitivity: low, medium, or high.

    Output:
        JSON-compatible comfort report matching the main pipeline.
    """

    # Convert Akshitha's longitude field (lon) into
    # the internal analyzer's expected field (lng).
    normalized_points = []

    for point in route_points:
        if not isinstance(point, dict):
            raise ValueError("Each route point must be an object.")

        if "lat" not in point:
            raise ValueError("Route point is missing latitude.")

        if "lon" in point:
            longitude = point["lon"]
        elif "lng" in point:
            longitude = point["lng"]
        else:
            raise ValueError("Route point is missing longitude.")

        normalized_points.append({
            "lat": point["lat"],
            "lng": longitude
        })

    # Deterministic route analysis.
    analysis = analyse_route(
        normalized_points,
        sensitivity=sensitivity
    )

    # AI suggestions, with offline fallback.
    recommendations = generate_ai_suggestions(analysis)

    # Map the internal result to the agreed backend contract.
    source = recommendations.get("source")

    return {
        "risk_level": analysis["comfort_risk"],
        "risk_score": None,
        "route_distance_km": analysis["distance_km"],
        "curvature_summary": (
            f"Total heading change: "
            f"{analysis['total_heading_change_degrees']} degrees; "
            f"curvature: "
            f"{analysis['curvature_degrees_per_km']} degrees/km."
        ),
        "traveller_sensitivity": analysis["sensitivity"],
        "comfort_suggestions": recommendations["suggestions"],
        "analysis_source": (
            "groq" if source == "groq_ai"
            else "rule_based_fallback"
        )
    }
