import copy
import os
import sys
import math
import threading
import time
from datetime import datetime, timedelta
from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple

import httpx
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

load_dotenv(PROJECT_ROOT / ".env")

from ai.comfort.service import get_comfort_report


DEFAULT_OSRM_DEV_URL = "https://router.project-osrm.org"
_ROUTE_CACHE_LOCK = threading.Lock()
_ROUTE_CACHE: Dict[Tuple[Any, ...], Tuple[float, Dict[str, Any]]] = {}
_ROUTE_CACHE_TTL_SECONDS = 1800


def get_osrm_config() -> Dict[str, Any]:
    """
    Retrieve configurable OSRM settings from environment variables.
    Environment variable OSRM_BASE_URL always takes precedence; when unset,
    falls back to the public OSRM server for development/demo convenience.
    """
    raw_base_url = os.getenv("OSRM_BASE_URL")
    base_url = (
        raw_base_url.strip().rstrip("/")
        if raw_base_url is not None and raw_base_url.strip()
        else DEFAULT_OSRM_DEV_URL
    )
    profile = (os.getenv("OSRM_PROFILE") or "driving").strip()
    contact_email = (os.getenv("OSM_CONTACT_EMAIL") or "globetrottr.app@gmail.com").strip()
    try:
        timeout = float(os.getenv("OSRM_TIMEOUT_SECONDS", "15.0"))
    except ValueError:
        timeout = 15.0

    return {
        "base_url": base_url,
        "profile": profile,
        "timeout": timeout,
        "user_agent": f"globetrottr-backend/1.0 (contact: {contact_email})",
    }


def is_valid_coordinate(latitude: Any, longitude: Any) -> bool:
    """Validate that latitude and longitude are present, numeric, finite, and in range."""
    if latitude is None or longitude is None:
        return False
    if isinstance(latitude, bool) or isinstance(longitude, bool):
        return False
    if not isinstance(latitude, (int, float)) or not isinstance(longitude, (int, float)):
        return False
    if not math.isfinite(latitude) or not math.isfinite(longitude):
        return False
    return -90.0 <= float(latitude) <= 90.0 and -180.0 <= float(longitude) <= 180.0


def _unavailable_route_result(
    reason: str,
    message: str,
    origin: Optional[Dict[str, Any]] = None,
    destination: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Standard response when coordinates are missing/invalid or OSRM is unavailable.
    Never invents distances or travel times.
    """
    return {
        "status": "unavailable",
        "available": False,
        "reason": reason,
        "message": message,
        "origin": origin,
        "destination": destination,
        "distance_meters": None,
        "distance_km": None,
        "duration_seconds": None,
        "duration_minutes": None,
        "geometry": [],
        "comfort": None,
    }


def get_route_between_points(
    origin: Dict[str, Any],
    destination: Dict[str, Any],
    base_url: Optional[str] = None,
    profile: Optional[str] = None,
    sensitivity: str = "medium",
) -> Dict[str, Any]:
    """
    Calculate road distance, estimated road travel time, geometry, and comfort report
    between two locations using OSRM.
    """
    lat1 = origin.get("latitude")
    lon1 = origin.get("longitude")
    lat2 = destination.get("latitude")
    lon2 = destination.get("longitude")

    if lat1 is None or lon1 is None or lat2 is None or lon2 is None:
        return _unavailable_route_result(
            reason="missing_coordinates",
            message="Road routing is unavailable because one or more locations are missing coordinates.",
            origin=origin,
            destination=destination,
        )

    if not is_valid_coordinate(lat1, lon1) or not is_valid_coordinate(lat2, lon2):
        return _unavailable_route_result(
            reason="invalid_coordinates",
            message="Road routing is unavailable because one or more coordinates are out of range or invalid.",
            origin=origin,
            destination=destination,
        )

    config = get_osrm_config()
    resolved_base_url = (base_url if base_url is not None else config["base_url"]).rstrip("/")
    resolved_profile = profile or config["profile"]

    if not resolved_base_url:
        return _unavailable_route_result(
            reason="routing_not_configured",
            message="OSRM_BASE_URL is not configured.",
            origin=origin,
            destination=destination,
        )

    clean_sensitivity = (sensitivity or "medium").strip().lower()
    cache_enabled = not os.getenv("PYTEST_CURRENT_TEST")
    cache_key = (
        resolved_base_url,
        resolved_profile,
        round(float(lat1), 5),
        round(float(lon1), 5),
        round(float(lat2), 5),
        round(float(lon2), 5),
        clean_sensitivity,
    )
    if cache_enabled:
        now_ts = time.monotonic()
        with _ROUTE_CACHE_LOCK:
            cached = _ROUTE_CACHE.get(cache_key)
            if cached and now_ts < cached[0]:
                return copy.deepcopy(cached[1])

    url = (
        f"{resolved_base_url}/route/v1/{resolved_profile}/"
        f"{float(lon1)},{float(lat1)};{float(lon2)},{float(lat2)}"
    )
    params = {
        "overview": "full",
        "geometries": "geojson",
        "steps": "false",
        "alternatives": "true",
    }

    try:
        response = httpx.get(
            url,
            params=params,
            headers={"User-Agent": config["user_agent"]},
            timeout=config["timeout"],
        )
        response.raise_for_status()
        payload = response.json()
    except Exception as error:
        return _unavailable_route_result(
            reason="service_unavailable",
            message=f"Routing service is currently unavailable: {str(error)}",
            origin=origin,
            destination=destination,
        )

    if not isinstance(payload, dict) or payload.get("code") != "Ok" or not payload.get("routes"):
        return _unavailable_route_result(
            reason="no_route_found",
            message="OSRM could not find a valid road route between the provided coordinates.",
            origin=origin,
            destination=destination,
        )

    route = payload["routes"][0]
    distance_meters = route.get("distance")
    duration_seconds = route.get("duration")

    if distance_meters is None or duration_seconds is None:
        return _unavailable_route_result(
            reason="incomplete_routing_response",
            message="OSRM response did not contain distance or duration values.",
            origin=origin,
            destination=destination,
        )

    coords = (route.get("geometry") or {}).get("coordinates") or []
    geometry = [
        {"lat": float(pt[1]), "lon": float(pt[0])}
        for pt in coords
        if isinstance(pt, (list, tuple)) and len(pt) >= 2
    ]

    comfort = None
    if len(geometry) >= 3:
        try:
            comfort = get_comfort_report(geometry, sensitivity=clean_sensitivity)
        except ValueError:
            comfort = None

    parsed_routes: List[Dict[str, Any]] = []
    for idx, alt_route in enumerate(payload["routes"][:3], start=1):
        alt_dist = alt_route.get("distance")
        alt_dur = alt_route.get("duration")
        alt_coords = (alt_route.get("geometry") or {}).get("coordinates") or []
        alt_coord_pairs = [
            [float(pt[0]), float(pt[1])]
            for pt in alt_coords
            if isinstance(pt, (list, tuple)) and len(pt) >= 2
        ]
        alt_geom = [{"lat": pt[1], "lon": pt[0]} for pt in alt_coord_pairs]
        if alt_dist is None or alt_dur is None or len(alt_geom) < 2:
            continue
        parsed_routes.append({
            "route_id": f"route_{idx}",
            "distance_meters": round(float(alt_dist), 1),
            "distance_km": round(float(alt_dist) / 1000.0, 2),
            "duration_seconds": round(float(alt_dur), 1),
            "duration_minutes": round(float(alt_dur) / 60.0, 1),
            "coordinates": alt_coord_pairs,
            "geometry": alt_geom,
        })

    result = {
        "status": "ok",
        "available": True,
        "reason": None,
        "message": "Route calculated successfully.",
        "origin": origin,
        "destination": destination,
        "distance_meters": round(float(distance_meters), 1),
        "distance_km": round(float(distance_meters) / 1000.0, 2),
        "duration_seconds": round(float(duration_seconds), 1),
        "duration_minutes": round(float(duration_seconds) / 60.0, 1),
        "geometry": geometry,
        "comfort": comfort,
        "routes": parsed_routes,
    }
    if cache_enabled:
        with _ROUTE_CACHE_LOCK:
            _ROUTE_CACHE[cache_key] = (time.monotonic() + _ROUTE_CACHE_TTL_SECONDS, copy.deepcopy(result))
    return result


def get_route_alternatives_between_points(
    origin: Dict[str, Any],
    destination: Dict[str, Any],
    base_url: Optional[str] = None,
    profile: Optional[str] = None,
    max_alternatives: int = 3,
) -> Dict[str, Any]:
    """
    Retrieve all available road route alternatives from OSRM between two coordinates.
    Never fabricates alternatives: if OSRM returns 1 route, returns 1 route.
    """
    lat1 = origin.get("latitude")
    lon1 = origin.get("longitude")
    lat2 = destination.get("latitude")
    lon2 = destination.get("longitude")

    if lat1 is None or lon1 is None or lat2 is None or lon2 is None:
        return {
            "status": "unavailable",
            "available": False,
            "reason": "missing_coordinates",
            "message": "Road routing is unavailable because one or more locations are missing coordinates.",
            "routes": [],
        }

    if not is_valid_coordinate(lat1, lon1) or not is_valid_coordinate(lat2, lon2):
        return {
            "status": "unavailable",
            "available": False,
            "reason": "invalid_coordinates",
            "message": "Road routing is unavailable because one or more coordinates are out of range or invalid.",
            "routes": [],
        }

    config = get_osrm_config()
    resolved_base_url = (base_url if base_url is not None else config["base_url"]).rstrip("/")
    resolved_profile = profile or config["profile"]

    if not resolved_base_url:
        return {
            "status": "unavailable",
            "available": False,
            "reason": "routing_not_configured",
            "message": "OSRM_BASE_URL is not configured.",
            "routes": [],
        }

    url = (
        f"{resolved_base_url}/route/v1/{resolved_profile}/"
        f"{float(lon1)},{float(lat1)};{float(lon2)},{float(lat2)}"
    )
    params = {
        "overview": "full",
        "geometries": "geojson",
        "steps": "false",
        "alternatives": "true",
    }

    try:
        response = httpx.get(
            url,
            params=params,
            headers={"User-Agent": config["user_agent"]},
            timeout=config["timeout"],
        )
        response.raise_for_status()
        payload = response.json()
    except Exception as error:
        return {
            "status": "unavailable",
            "available": False,
            "reason": "service_unavailable",
            "message": f"Routing service is currently unavailable: {str(error)}",
            "routes": [],
        }

    if not isinstance(payload, dict) or payload.get("code") != "Ok" or not payload.get("routes"):
        return {
            "status": "unavailable",
            "available": False,
            "reason": "no_route_found",
            "message": "OSRM could not find a valid road route between the provided coordinates.",
            "routes": [],
        }

    parsed_routes: List[Dict[str, Any]] = []
    for idx, route in enumerate(payload["routes"][:max_alternatives], start=1):
        distance_meters = route.get("distance")
        duration_seconds = route.get("duration")
        raw_coords = (route.get("geometry") or {}).get("coordinates") or []
        coordinates = [
            [float(pt[0]), float(pt[1])]
            for pt in raw_coords
            if isinstance(pt, (list, tuple)) and len(pt) >= 2
        ]
        geometry = [
            {"lat": pt[1], "lon": pt[0]}
            for pt in coordinates
        ]
        if distance_meters is None or duration_seconds is None or len(geometry) < 2:
            continue

        parsed_routes.append({
            "route_id": f"route_{idx}",
            "distance_meters": round(float(distance_meters), 1),
            "distance_km": round(float(distance_meters) / 1000.0, 2),
            "duration_seconds": round(float(duration_seconds), 1),
            "duration_minutes": round(float(duration_seconds) / 60.0, 1),
            "coordinates": coordinates,
            "geometry": geometry,
        })

    if not parsed_routes:
        return {
            "status": "unavailable",
            "available": False,
            "reason": "invalid_route_geometry",
            "message": "OSRM returned route alternatives without valid distance, duration, or geometry.",
            "routes": [],
        }

    return {
        "status": "ok",
        "available": True,
        "reason": None,
        "message": "Routes calculated successfully.",
        "origin": origin,
        "destination": destination,
        "routes": parsed_routes,
    }


def get_multi_stop_route(
    locations: List[Dict[str, Any]],
    optimize: bool = False,
    base_url: Optional[str] = None,
    profile: Optional[str] = None,
    sensitivity: str = "medium",
) -> Dict[str, Any]:
    """
    Calculate routes across multiple stops (2 or more locations).
    Supports optional route ordering optimization when all coordinates are valid
    and the routing service is available.
    """
    if not isinstance(locations, list) or len(locations) < 2:
        raise ValueError("At least two locations are required to calculate a route.")

    working_locations = [dict(loc) for loc in locations]
    optimization_applied = False

    if optimize and len(working_locations) > 2:
        optimized = optimize_location_sequence(
            working_locations,
            base_url=base_url,
            profile=profile,
        )
        working_locations = optimized["locations"]
        optimization_applied = optimized["optimized"]

    legs = []
    all_available = True
    any_available = False
    total_distance_meters = 0.0
    total_duration_seconds = 0.0
    combined_geometry: List[Dict[str, float]] = []

    for i in range(len(working_locations) - 1):
        origin = working_locations[i]
        dest = working_locations[i + 1]
        leg = get_route_between_points(
            origin=origin,
            destination=dest,
            base_url=base_url,
            profile=profile,
            sensitivity=sensitivity,
        )
        leg_entry = {
            "leg_index": i + 1,
            "from": origin.get("name", f"Stop {i + 1}"),
            "to": dest.get("name", f"Stop {i + 2}"),
            **leg,
        }
        legs.append(leg_entry)

        if leg["available"]:
            any_available = True
            total_distance_meters += leg["distance_meters"]
            total_duration_seconds += leg["duration_seconds"]
            for pt in leg["geometry"]:
                if not combined_geometry or combined_geometry[-1] != pt:
                    combined_geometry.append(pt)
        else:
            all_available = False

    if all_available:
        overall_status = "ok"
    elif any_available:
        overall_status = "partial"
    else:
        overall_status = "unavailable"

    overall_comfort = None
    clean_sensitivity = (sensitivity or "medium").strip().lower()
    if len(combined_geometry) >= 3:
        try:
            overall_comfort = get_comfort_report(
                combined_geometry,
                sensitivity=clean_sensitivity,
            )
        except ValueError:
            overall_comfort = None

    return {
        "status": overall_status,
        "available": all_available,
        "optimized": optimization_applied,
        "locations": working_locations,
        "legs": legs,
        "total_distance_meters": round(total_distance_meters, 1) if all_available else None,
        "total_distance_km": round(total_distance_meters / 1000.0, 2) if all_available else None,
        "total_duration_seconds": round(total_duration_seconds, 1) if all_available else None,
        "total_duration_minutes": round(total_duration_seconds / 60.0, 1) if all_available else None,
        "comfort": overall_comfort,
    }


def optimize_location_sequence(
    locations: List[Dict[str, Any]],
    base_url: Optional[str] = None,
    profile: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Order locations to reduce total road travel time using OSRM's trip service
    (or nearest-neighbour road routing fallback), keeping the first stop fixed as origin.
    If any coordinate is missing or OSRM is unreachable, preserves the original order.
    """
    if len(locations) <= 2:
        return {"optimized": False, "locations": list(locations), "reason": "fewer_than_3_stops"}

    for loc in locations:
        if not is_valid_coordinate(loc.get("latitude"), loc.get("longitude")):
            return {
                "optimized": False,
                "locations": list(locations),
                "reason": "missing_or_invalid_coordinates",
            }

    config = get_osrm_config()
    resolved_base_url = (base_url if base_url is not None else config["base_url"]).rstrip("/")
    resolved_profile = profile or config["profile"]

    if not resolved_base_url:
        return {
            "optimized": False,
            "locations": list(locations),
            "reason": "routing_not_configured",
        }

    # Greedy nearest-neighbour using actual OSRM road travel times starting from locations[0]
    remaining = list(locations[1:])
    ordered = [locations[0]]

    while remaining:
        current = ordered[-1]
        best_idx = None
        best_duration = None

        for idx, candidate in enumerate(remaining):
            leg = get_route_between_points(
                current,
                candidate,
                base_url=resolved_base_url,
                profile=resolved_profile,
            )
            if not leg["available"]:
                return {
                    "optimized": False,
                    "locations": list(locations),
                    "reason": leg["reason"] or "service_unavailable",
                }
            if best_duration is None or leg["duration_seconds"] < best_duration:
                best_duration = leg["duration_seconds"]
                best_idx = idx

        ordered.append(remaining.pop(best_idx))

    return {
        "optimized": True,
        "locations": ordered,
        "reason": None,
    }


def optimize_day_activities(
    activities: List[Dict[str, Any]],
    base_url: Optional[str] = None,
    profile: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Optimize the order of flexible activities within a day while keeping fixed activities
    (is_fixed == True) anchored at their original indices.
    """
    if len(activities) <= 2:
        return {"optimized": False, "activities": list(activities)}

    fixed_indices = {
        idx for idx, act in enumerate(activities) if act.get("is_fixed") is True
    }

    # If all or all-but-one activities are fixed, order cannot change
    if len(activities) - len(fixed_indices) <= 1:
        return {"optimized": False, "activities": list(activities)}

    for act in activities:
        loc = act.get("location") or {}
        if not is_valid_coordinate(loc.get("latitude"), loc.get("longitude")):
            return {"optimized": False, "activities": list(activities)}

    flexible_pool = [
        act for idx, act in enumerate(activities) if idx not in fixed_indices
    ]
    result_activities: List[Optional[Dict[str, Any]]] = [None] * len(activities)
    for idx in fixed_indices:
        result_activities[idx] = activities[idx]

    for i in range(len(result_activities)):
        if result_activities[i] is not None:
            continue

        if i == 0:
            # Keep the first available flexible activity or pick closest to next fixed
            result_activities[i] = flexible_pool.pop(0)
            continue

        prev_loc = (result_activities[i - 1].get("location") or {})
        best_idx = 0
        best_duration = None

        for cand_idx, cand in enumerate(flexible_pool):
            cand_loc = cand.get("location") or {}
            leg = get_route_between_points(
                prev_loc,
                cand_loc,
                base_url=base_url,
                profile=profile,
            )
            if not leg["available"]:
                return {"optimized": False, "activities": list(activities)}
            if best_duration is None or leg["duration_seconds"] < best_duration:
                best_duration = leg["duration_seconds"]
                best_idx = cand_idx

        result_activities[i] = flexible_pool.pop(best_idx)

    return {
        "optimized": True,
        "activities": result_activities,
    }


def _parse_hhmm(time_str: Optional[str]) -> Optional[datetime]:
    if not time_str or not isinstance(time_str, str):
        return None
    try:
        return datetime.strptime(time_str, "%H:%M")
    except ValueError:
        return None


def _format_hhmm(dt: datetime) -> str:
    return dt.strftime("%H:%M")


def integrate_routing_into_schedule(
    days: List[Dict[str, Any]],
    day_start_time: str = "09:00",
    buffer_minutes: int = 15,
    optimize_order: bool = False,
    adjust_times: bool = False,
    base_url: Optional[str] = None,
    profile: Optional[str] = None,
    sensitivity: str = "medium",
) -> Dict[str, Any]:
    """
    Analyze (and optionally adjust) a multi-day itinerary schedule using OSRM road travel times:
    1. Calculates road distance and travel time between consecutive activities on each day.
    2. Detects overlapping activities and impossible transitions (where scheduled gap < road travel time).
    3. When adjust_times=True, updates start_time and end_time of flexible (non-fixed) activities
       to include road travel time + buffer and avoid overlaps, while preserving fixed activities.
    """
    import copy
    updated_days = copy.deepcopy(days)
    day_reports = []
    all_warnings = []
    routing_fully_available = True

    default_start_dt = _parse_hhmm(day_start_time) or datetime.strptime("09:00", "%H:%M")

    for day in updated_days:
        day_number = day.get("day_number", 1)
        activities = day.get("activities", [])

        if optimize_order and len(activities) > 2:
            opt_res = optimize_day_activities(
                activities,
                base_url=base_url,
                profile=profile,
            )
            if opt_res["optimized"]:
                activities = opt_res["activities"]
                day["activities"] = activities

        legs = []
        day_warnings = []
        day_distance_meters = 0.0
        day_duration_seconds = 0.0
        day_all_legs_available = True

        # Calculate legs between consecutive activities
        for i in range(len(activities) - 1):
            curr_act = activities[i]
            next_act = activities[i + 1]
            curr_loc = curr_act.get("location") or {}
            next_loc = next_act.get("location") or {}

            leg = get_route_between_points(
                origin={
                    "name": curr_loc.get("name", curr_act.get("name", "")),
                    "latitude": curr_loc.get("latitude"),
                    "longitude": curr_loc.get("longitude"),
                },
                destination={
                    "name": next_loc.get("name", next_act.get("name", "")),
                    "latitude": next_loc.get("latitude"),
                    "longitude": next_loc.get("longitude"),
                },
                base_url=base_url,
                profile=profile,
                sensitivity=sensitivity,
            )

            leg_info = {
                "from_activity_id": curr_act.get("activity_id"),
                "from_activity_name": curr_act.get("name"),
                "to_activity_id": next_act.get("activity_id"),
                "to_activity_name": next_act.get("name"),
                **leg,
            }
            legs.append(leg_info)

            if leg["available"]:
                day_distance_meters += leg["distance_meters"]
                day_duration_seconds += leg["duration_seconds"]
            else:
                day_all_legs_available = False
                routing_fully_available = False

        # Adjust or validate schedule timings
        current_cursor = default_start_dt

        for i, act in enumerate(activities):
            duration_mins = int(act.get("duration") or act.get("duration_minutes") or 60)
            is_fixed = bool(act.get("is_fixed", False))
            existing_start = _parse_hhmm(act.get("start_time"))
            existing_end = _parse_hhmm(act.get("end_time"))

            if i > 0:
                prev_act = activities[i - 1]
                prev_end = _parse_hhmm(prev_act.get("end_time"))
                leg = legs[i - 1]
                travel_mins = math.ceil(leg["duration_minutes"]) if leg["available"] else 0

                if prev_end is not None:
                    earliest_next_start = prev_end + timedelta(
                        minutes=travel_mins + (buffer_minutes if adjust_times else 0)
                    )
                    required_start_without_buffer = prev_end + timedelta(minutes=travel_mins)

                    if adjust_times and not is_fixed:
                        target_start = max(existing_start or earliest_next_start, earliest_next_start)
                        target_end = target_start + timedelta(minutes=duration_mins)
                        # Clamp to within the same day (23:59)
                        max_end = datetime.strptime("23:59", "%H:%M")
                        if target_end > max_end:
                            warning = {
                                "day_number": day_number,
                                "type": "day_overflow",
                                "activity_id": act.get("activity_id"),
                                "message": (
                                    f"Activity {act.get('activity_id')} on day {day_number} "
                                    f"would exceed 23:59 after accounting for travel time."
                                ),
                            }
                            day_warnings.append(warning)
                            all_warnings.append(warning)
                        else:
                            act["start_time"] = _format_hhmm(target_start)
                            act["end_time"] = _format_hhmm(target_end)
                            existing_start = target_start
                            existing_end = target_end

                    # Check for overlap or impossible travel time
                    if existing_start is not None:
                        if existing_start < prev_end:
                            warning = {
                                "day_number": day_number,
                                "type": "overlap",
                                "from_activity_id": prev_act.get("activity_id"),
                                "to_activity_id": act.get("activity_id"),
                                "message": (
                                    f"Activity {act.get('activity_id')} starts at "
                                    f"{act.get('start_time')} before {prev_act.get('activity_id')} "
                                    f"ends at {prev_act.get('end_time')}."
                                ),
                            }
                            day_warnings.append(warning)
                            all_warnings.append(warning)
                        elif leg["available"] and existing_start < required_start_without_buffer:
                            gap_mins = int((existing_start - prev_end).total_seconds() // 60)
                            warning = {
                                "day_number": day_number,
                                "type": "insufficient_travel_time",
                                "from_activity_id": prev_act.get("activity_id"),
                                "to_activity_id": act.get("activity_id"),
                                "scheduled_gap_minutes": gap_mins,
                                "required_travel_minutes": leg["duration_minutes"],
                                "message": (
                                    f"Scheduled gap between {prev_act.get('activity_id')} and "
                                    f"{act.get('activity_id')} is {gap_mins} min, but road travel "
                                    f"requires {leg['duration_minutes']} min."
                                ),
                            }
                            day_warnings.append(warning)
                            all_warnings.append(warning)
            else:
                # First activity of the day
                if adjust_times and not is_fixed and existing_start is None:
                    target_start = current_cursor
                    target_end = target_start + timedelta(minutes=duration_mins)
                    act["start_time"] = _format_hhmm(target_start)
                    act["end_time"] = _format_hhmm(target_end)

        day_reports.append({
            "day_number": day_number,
            "activity_count": len(activities),
            "routing_available": day_all_legs_available if len(activities) > 1 else True,
            "total_distance_km": (
                round(day_distance_meters / 1000.0, 2)
                if (day_all_legs_available and len(activities) > 1)
                else (0.0 if len(activities) <= 1 else None)
            ),
            "total_travel_duration_minutes": (
                round(day_duration_seconds / 60.0, 1)
                if (day_all_legs_available and len(activities) > 1)
                else (0.0 if len(activities) <= 1 else None)
            ),
            "legs": legs,
            "schedule_warnings": day_warnings,
        })

    return {
        "routing_available": routing_fully_available,
        "schedule_valid": len(all_warnings) == 0,
        "warnings": all_warnings,
        "day_reports": day_reports,
        "days": updated_days,
    }
