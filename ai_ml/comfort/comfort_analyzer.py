import math


def calculate_turn_angle(point_a, point_b, point_c):
    """
    Calculate the direction change between three consecutive GPS points.
    Returns an angle between 0 and 180 degrees.
    """

    def bearing(start, end):
        lat1 = math.radians(start["lat"])
        lat2 = math.radians(end["lat"])
        lon_diff = math.radians(end["lon"] - start["lon"])

        y = math.sin(lon_diff) * math.cos(lat2)

        x = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(
            lat2
        ) * math.cos(lon_diff)

        return math.degrees(math.atan2(y, x))

    bearing1 = bearing(point_a, point_b)
    bearing2 = bearing(point_b, point_c)

    difference = abs(bearing2 - bearing1)

    return min(difference, 360 - difference)


def detect_winding_sections(turn_angles):
    """
    Detect continuous groups of repeated bends.
    At least 3 consecutive turns above 30 degrees
    count as one winding section.
    """

    winding_sections = 0
    consecutive_bends = 0

    for angle in turn_angles:
        if angle > 30:
            consecutive_bends += 1
        else:
            if consecutive_bends >= 3:
                winding_sections += 1

            consecutive_bends = 0

    if consecutive_bends >= 3:
        winding_sections += 1

    return winding_sections


def get_comfort_report(route_points, sensitivity="medium"):
    """
    Analyse route geometry and generate a travel comfort report.
    """

    if sensitivity not in ["low", "medium", "high"]:
        raise ValueError("Sensitivity must be low, medium or high.")

    if not isinstance(route_points, list) or len(route_points) < 3:
        raise ValueError("At least 3 route points are required.")

    for point in route_points:
        if not isinstance(point, dict) or "lat" not in point or "lon" not in point:
            raise ValueError("Each route point must contain lat and lon.")

        lat = point["lat"]
        lon = point["lon"]

        if (
            not isinstance(lat, (int, float))
            or isinstance(lat, bool)
            or not isinstance(lon, (int, float))
            or isinstance(lon, bool)
            or not math.isfinite(lat)
            or not math.isfinite(lon)
            or not -90 <= lat <= 90
            or not -180 <= lon <= 180
        ):
            raise ValueError("Invalid latitude or longitude.")

    # Detect sharp turns
    sharp_turns = 0
    turn_angles = []

    for i in range(len(route_points) - 2):
        angle = calculate_turn_angle(
            route_points[i], route_points[i + 1], route_points[i + 2]
        )

        turn_angles.append(angle)

        if angle > 60:
            sharp_turns += 1

    # Detect winding sections
    winding_sections = detect_winding_sections(turn_angles)

    # Calculate comfort score based on sensitivity
    penalties = {"low": 5, "medium": 10, "high": 15}

    comfort_score = max(0, 100 - (sharp_turns * penalties[sensitivity]))

    if comfort_score >= 80:
        comfort_level = "comfortable"
    elif comfort_score >= 50:
        comfort_level = "moderate"
    else:
        comfort_level = "challenging"

    # Fix singular and plural wording
    winding_text = "winding section" if winding_sections == 1 else "winding sections"

    return {
        "comfort_score": comfort_score,
        "comfort_level": comfort_level,
        "sharp_turns": sharp_turns,
        "turn_angles": turn_angles,
        "winding_sections": winding_sections,
        "sensitivity": sensitivity,
        "explanation": (
            f"Detected {sharp_turns} sharp turns and "
            f"{winding_sections} {winding_text}. "
            f"Comfort score adjusted for {sensitivity} sensitivity."
        ),
    }
