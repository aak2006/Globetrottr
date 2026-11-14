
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


def get_detailed_comfort_report(route_points, sensitivity="medium"):
    """
    Extended comfort report including comfort_score, sharp-turn detection,
    and winding-section metrics alongside the 7-field base contract.
    """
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
        normalized_points.append({"lat": point["lat"], "lng": longitude})

    analysis = analyse_route(normalized_points, sensitivity=sensitivity)
    recommendations = generate_ai_suggestions(analysis)
    source = recommendations.get("source")

    seven_field_report = {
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
        ),
    }

    return {
        "comfort_report": seven_field_report,
        "comfort_score": analysis["comfort_score"],
        "curvature_degrees_per_km": analysis["curvature_degrees_per_km"],
        "total_heading_change_degrees": analysis["total_heading_change_degrees"],
        "sharp_turn_count": analysis["sharp_turn_count"],
        "sharp_turns": analysis["sharp_turns"],
        "winding_sections_count": analysis["winding_sections_count"],
        "winding_sections": analysis["winding_sections"],
    }


SENSITIVITY_RANKING_WEIGHTS = {
    "high": {"comfort": 0.70, "duration": 0.20, "distance": 0.10},
    "medium": {"comfort": 0.45, "duration": 0.30, "distance": 0.25},
    "low": {"comfort": 0.20, "duration": 0.45, "distance": 0.35},
}


def rank_and_recommend_routes(routes, sensitivity="medium"):
    """
    Rank analysed route alternatives according to traveller motion sensitivity.

    Each item in `routes` must include:
      - route_id: str
      - distance_km: float
      - duration_minutes: float
      - comfort_report: dict (from get_comfort_report)
    """
    clean_sens = (sensitivity or "medium").strip().lower()
    if clean_sens not in SENSITIVITY_RANKING_WEIGHTS:
        raise ValueError("Sensitivity must be low, medium, or high.")

    if not routes:
        raise ValueError("At least one route is required for ranking.")

    if len(routes) == 1:
        only = dict(routes[0])
        only["rank"] = 1
        only["is_recommended"] = True
        only["ranking_score"] = round(
            float((only.get("comfort_report") or {}).get("comfort_score", 50.0)),
            1,
        )
        return {
            "ranked_routes": [only],
            "route_ranking": [only["route_id"]],
            "recommended_route_id": only["route_id"],
            "recommendation_reason": (
                "Only one route was returned by OSRM for this origin and destination, "
                "so no alternative routes were available to compare."
            ),
            "single_route_only": True,
        }

    weights = SENSITIVITY_RANKING_WEIGHTS[clean_sens]
    min_dist = min(max(float(r.get("distance_km") or 0.1), 0.1) for r in routes)
    min_dur = min(max(float(r.get("duration_minutes") or 0.1), 0.1) for r in routes)

    scored = []
    for r in routes:
        comfort_score = float(r.get("comfort_score") or 50.0)
        dist = max(float(r.get("distance_km") or min_dist), 0.1)
        dur = max(float(r.get("duration_minutes") or min_dur), 0.1)

        duration_efficiency = (min_dur / dur) * 100.0
        distance_efficiency = (min_dist / dist) * 100.0

        ranking_score = (
            weights["comfort"] * comfort_score
            + weights["duration"] * duration_efficiency
            + weights["distance"] * distance_efficiency
        )

        item = dict(r)
        item["ranking_score"] = round(ranking_score, 1)
        scored.append(item)

    scored.sort(
        key=lambda x: (
            -x["ranking_score"],
            -float(x.get("comfort_score") or 0.0),
            float(x.get("duration_minutes") or 0.0),
        )
    )

    best_id = scored[0]["route_id"]
    for idx, item in enumerate(scored, start=1):
        item["rank"] = idx
        item["is_recommended"] = item["route_id"] == best_id

    best = scored[0]
    runner_up = scored[1]

    if clean_sens == "high":
        reason = (
            f"Selected {best_id} for high motion sensitivity: comfort score "
            f"{best.get('comfort_score')}/100 with "
            f"{best.get('sharp_turn_count', 0)} sharp turn(s) and "
            f"{best.get('curvature_degrees_per_km', 0)}°/km curvature "
            f"({best['duration_minutes']} min, {best['distance_km']} km), "
            f"outscoring {runner_up['route_id']} ({runner_up.get('comfort_score')}/100)."
        )
    elif clean_sens == "medium":
        reason = (
            f"Selected {best_id} as the best balance of comfort and travel time for medium sensitivity: "
            f"comfort score {best.get('comfort_score')}/100, "
            f"{best['duration_minutes']} min, {best['distance_km']} km "
            f"vs. {runner_up['route_id']} ({runner_up.get('comfort_score')}/100, {runner_up['duration_minutes']} min)."
        )
    else:
        reason = (
            f"Selected {best_id} for low motion sensitivity, prioritising faster/shorter travel "
            f"({best['duration_minutes']} min, {best['distance_km']} km) with comfort score "
            f"{best.get('comfort_score')}/100."
        )

    return {
        "ranked_routes": scored,
        "route_ranking": [item["route_id"] for item in scored],
        "recommended_route_id": best_id,
        "recommendation_reason": reason,
        "single_route_only": False,
    }
