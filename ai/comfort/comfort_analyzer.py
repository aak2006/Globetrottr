
import math


# Demonstration thresholds, not clinical standards.
LOW_THRESHOLD = 30
MEDIUM_THRESHOLD = 90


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

    total_distance = 0
    total_heading_change = 0
    bearings = []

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

    if total_distance <= 0:
        raise ValueError("Route distance must be greater than zero.")

    for i in range(len(bearings) - 1):
        total_heading_change += heading_change(
            bearings[i], bearings[i + 1]
        )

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

    return {
        "distance_km": round(total_distance, 2),
        "total_heading_change_degrees": round(
            total_heading_change, 2
        ),
        "curvature_degrees_per_km": round(curvature, 2),
        "sensitivity": sensitivity,
        "comfort_risk": risk,
        "risk_method": (
            "Heading change per kilometre with a one-level "
            "adjustment for high traveller sensitivity."
        ),
    }
