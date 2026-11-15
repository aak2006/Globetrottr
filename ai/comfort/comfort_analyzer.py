
import math


# Demonstration thresholds, not clinical standards.
LOW_THRESHOLD = 30
MEDIUM_THRESHOLD = 90
SHARP_TURN_DEGREES = 45.0
WINDING_WINDOW_TURNS = 3
SENSITIVITY_MULTIPLIERS = {
    "low": 0.75,
    "medium": 1.0,
    "high": 1.35,
}


def haversine_distance(point1, point2):
    """Calculate distance between two GPS coordinates in kilometres."""

    earth_radius = 6371

    lat1 = math.radians(point1["lat"])
    lon1 = math.radians(point1["lng"])
    lat2 = math.radians(point2["lat"])
    lon2 = math.radians(point2["lng"])

    dlat = lat2 - lat1
    dlon = lon2 - lon1

    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(lat1) * math.cos(lat2)
        * math.sin(dlon / 2) ** 2
    )

    return 2 * earth_radius * math.asin(math.sqrt(a))


def calculate_bearing(point1, point2):
    """Calculate direction of travel between two GPS points."""

    lat1 = math.radians(point1["lat"])
    lat2 = math.radians(point2["lat"])
    dlon = math.radians(point2["lng"] - point1["lng"])

    x = math.sin(dlon) * math.cos(lat2)

    y = (
        math.cos(lat1) * math.sin(lat2)
        - math.sin(lat1) * math.cos(lat2) * math.cos(dlon)
    )

    bearing = math.degrees(math.atan2(x, y))

    return (bearing + 360) % 360


def heading_change(angle1, angle2):
    """Return the smallest angular difference between two bearings."""

    difference = abs(angle2 - angle1)

    return min(difference, 360 - difference)


def analyse_route(route_points, sensitivity="medium"):
    """
    Analyse route winding using total heading change per kilometre.

    sensitivity: low, medium, high

    Returns route curvature, distance and comfort risk.
    """

    if sensitivity not in {"low", "medium", "high"}:
        raise ValueError("Sensitivity must be low, medium, or high.")

    if not isinstance(route_points, list) or len(route_points) < 3:
        raise ValueError("At least three route points are required.")

    for point in route_points:
        if not isinstance(point, dict):
            raise ValueError("Each route point must be an object.")

        lat = point.get("lat")
        lng = point.get("lng")

        if not isinstance(lat, (int, float)) or isinstance(lat, bool):
            raise ValueError("Invalid latitude.")

        if not isinstance(lng, (int, float)) or isinstance(lng, bool):
            raise ValueError("Invalid longitude.")

        if not -90 <= lat <= 90 or not -180 <= lng <= 180:
            raise ValueError("GPS coordinates are out of range.")

    total_distance = 0.0
    total_heading_change = 0.0
    bearings = []
    segment_distances = []
    turn_points = []
    turn_cum_distances = []

    for i in range(len(route_points) - 1):
        distance = haversine_distance(
            route_points[i], route_points[i + 1]
        )

        total_distance += distance

        if distance > 0:
            bearings.append(
                calculate_bearing(
                    route_points[i], route_points[i + 1]
                )
            )
            segment_distances.append(distance)
            turn_points.append(route_points[i + 1])
            turn_cum_distances.append(total_distance)

    if total_distance <= 0:
        raise ValueError("Route distance must be greater than zero.")

    sharp_turns = []
    turn_angles = []
    for i in range(len(bearings) - 1):
        delta = heading_change(bearings[i], bearings[i + 1])
        total_heading_change += delta
        turn_angles.append(delta)
        if delta >= SHARP_TURN_DEGREES:
            pt = turn_points[i]
            sharp_turns.append({
                "lat": pt["lat"],
                "lon": pt["lng"],
                "angle_degrees": round(delta, 1),
                "distance_from_start_km": round(turn_cum_distances[i], 2),
            })

    # Detect contiguous winding sections using a sliding window over turns.
    winding_sections = []
    if len(turn_angles) >= WINDING_WINDOW_TURNS:
        in_winding = False
        sec_start_idx = 0
        sec_heading = 0.0
        sec_dist = 0.0
        sec_turns = 0

        for i in range(len(turn_angles) - WINDING_WINDOW_TURNS + 1):
            win_heading = sum(turn_angles[i:i + WINDING_WINDOW_TURNS])
            win_dist = sum(segment_distances[i:i + WINDING_WINDOW_TURNS + 1])
            win_curv = win_heading / max(win_dist, 0.05)
            win_sharp = sum(1 for a in turn_angles[i:i + WINDING_WINDOW_TURNS] if a >= SHARP_TURN_DEGREES)
            is_win_winding = win_curv >= MEDIUM_THRESHOLD or win_sharp >= 2

            if is_win_winding:
                if not in_winding:
                    in_winding = True
                    sec_start_idx = i
                    sec_heading = turn_angles[i]
                    sec_dist = segment_distances[i]
                    sec_turns = 1
                else:
                    sec_heading += turn_angles[i]
                    sec_dist += segment_distances[i]
                    sec_turns += 1
            elif in_winding:
                end_idx = min(i + WINDING_WINDOW_TURNS - 1, len(route_points) - 1)
                sec_dist = max(sec_dist, 0.01)
                start_km = turn_cum_distances[sec_start_idx] - segment_distances[sec_start_idx]
                end_km = min(total_distance, start_km + sec_dist)
                winding_sections.append({
                    "start_lat": route_points[sec_start_idx]["lat"],
                    "start_lon": route_points[sec_start_idx]["lng"],
                    "end_lat": route_points[end_idx]["lat"],
                    "end_lon": route_points[end_idx]["lng"],
                    "start_distance_km": round(max(0.0, start_km), 2),
                    "end_distance_km": round(max(0.0, end_km), 2),
                    "distance_km": round(sec_dist, 2),
                    "turn_count": sec_turns,
                    "avg_curvature_deg_per_km": round(sec_heading / sec_dist, 1),
                })
                in_winding = False

        if in_winding:
            end_idx = len(route_points) - 1
            sec_dist = max(sec_dist, 0.01)
            start_km = turn_cum_distances[sec_start_idx] - segment_distances[sec_start_idx]
            end_km = min(total_distance, start_km + sec_dist)
            winding_sections.append({
                "start_lat": route_points[sec_start_idx]["lat"],
                "start_lon": route_points[sec_start_idx]["lng"],
                "end_lat": route_points[end_idx]["lat"],
                "end_lon": route_points[end_idx]["lng"],
                "start_distance_km": round(max(0.0, start_km), 2),
                "end_distance_km": round(max(0.0, end_km), 2),
                "distance_km": round(sec_dist, 2),
                "turn_count": sec_turns,
                "avg_curvature_deg_per_km": round(sec_heading / sec_dist, 1),
            })

    curvature = total_heading_change / total_distance

    # Base risk from route curvature.
    if curvature < LOW_THRESHOLD:
        risk = "low"
    elif curvature < MEDIUM_THRESHOLD:
        risk = "medium"
    else:
        risk = "high"

    # Increase risk by one level for high sensitivity.
    if sensitivity == "high":
        if risk == "low":
            risk = "medium"
        elif risk == "medium":
            risk = "high"

    # Transparent sensitivity-adjusted comfort score (0-100, higher = smoother).
    sharp_density = len(sharp_turns) / max(total_distance, 0.5)
    raw_penalty = curvature * 0.45 + sharp_density * 8.0
    scaled_penalty = raw_penalty * SENSITIVITY_MULTIPLIERS[sensitivity]
    comfort_score = round(max(5.0, min(100.0, 100.0 - scaled_penalty)), 1)
    risk_score = round(100.0 - comfort_score, 1)

    return {
        "distance_km": round(total_distance, 2),
        "total_heading_change_degrees": round(
            total_heading_change, 2
        ),
        "curvature_degrees_per_km": round(curvature, 2),
        "sensitivity": sensitivity,
        "comfort_risk": risk,
        "comfort_score": comfort_score,
        "risk_score": risk_score,
        "sharp_turn_count": len(sharp_turns),
        "sharp_turns": sharp_turns[:25],
        "winding_sections_count": len(winding_sections),
        "winding_sections": winding_sections[:10],
        "risk_method": (
            "Heading change per kilometre and sharp-turn density with "
            "traveller-sensitivity adjustment (non-medical estimate)."
        ),
    }
