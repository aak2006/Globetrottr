import copy
import math
import os
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai.comfort.service import get_detailed_comfort_report, rank_and_recommend_routes
from services.places import PlacesProviderError, get_places_config, search_places
from services.routing import (
    get_route_alternatives_between_points,
    get_route_between_points,
    is_valid_coordinate,
)

load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(PROJECT_ROOT / "backend" / ".env")

# ---- Uncalibrated heuristic constants (from team_inputs/live_route_comfort.py) ----
CURV_HIGH_DEG_PER_KM = 250.0
CLIMB_HIGH_M_PER_KM = 40.0
DURATION_HIGH_H = 4.0
SENSITIVITY_MULT = {"low": 0.8, "medium": 1.0, "high": 1.25}
MIN_SURFACE_COVERAGE = 0.5
ROUGH_SURFACES = {
    "unpaved", "gravel", "dirt", "ground", "earth", "sand", "mud", "grass",
    "compacted", "fine_gravel", "pebblestone", "cobblestone", "sett", "unhewn_cobblestone",
}
ROUGH_SMOOTHNESS = {"bad", "very_bad", "horrible", "very_horrible", "impassable"}

GOOGLE_ROUTES_URL = "https://routes.googleapis.com/directions/v2:computeRoutes"
GOOGLE_ELEVATION_URL = "https://maps.googleapis.com/maps/api/elevation/json"
OPENTOPO_SRTM_URL = "https://api.opentopodata.org/v1/srtm90m"
OVERPASS_URL = "https://overpass-api.de/api/interpreter"

# In-memory TTL cache: key -> (expires_at, response_dict)
_ROUTE_COMFORT_CACHE: Dict[Tuple[Any, ...], Tuple[float, Dict[str, Any]]] = {}


class RouteComfortError(Exception):
    """Raised when route-comfort analysis cannot proceed due to configuration or provider error."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _get_comfort_config() -> Dict[str, Any]:
    places_cfg = get_places_config()
    google_key = (
        os.getenv("GOOGLE_MAPS_API_KEY")
        or os.getenv("GOOGLE_PLACES_API_KEY")
        or ""
    ).strip()
    if google_key.startswith("your_"):
        google_key = ""

    try:
        timeout = float(os.getenv("ROUTE_COMFORT_TIMEOUT_SECONDS", "30.0"))
    except ValueError:
        timeout = 30.0

    try:
        cache_ttl = int(os.getenv("ROUTE_COMFORT_CACHE_TTL_SECONDS", "3600"))
    except ValueError:
        cache_ttl = 3600

    return {
        "google_api_key": google_key,
        "user_agent": places_cfg["user_agent"],
        "timeout": timeout,
        "cache_ttl": cache_ttl,
    }


# ---------------- Geometry & Math ----------------

def haversine_km(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    (la1, lo1), (la2, lo2) = a, b
    p1, p2 = math.radians(la1), math.radians(la2)
    h = (
        math.sin((p2 - p1) / 2) ** 2
        + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lo2 - lo1) / 2) ** 2
    )
    return 6371.0088 * 2 * math.asin(math.sqrt(h))


def bearing_deg(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    (la1, lo1), (la2, lo2) = a, b
    p1, p2, dl = math.radians(la1), math.radians(la2), math.radians(lo2 - lo1)
    return (
        math.degrees(
            math.atan2(
                math.sin(dl) * math.cos(p2),
                math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl),
            )
        )
        % 360
    )


def decode_polyline(encoded: str, precision: int = 5) -> List[Tuple[float, float]]:
    """Decode Google encoded polyline into [(lat, lon), ...]."""
    pts: List[Tuple[float, float]] = []
    i = lat = lon = 0
    factor = 10 ** precision
    while i < len(encoded):
        for which in (0, 1):
            shift = result = 0
            while True:
                b = ord(encoded[i]) - 63
                i += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            d = ~(result >> 1) if (result & 1) else (result >> 1)
            if which == 0:
                lat += d
            else:
                lon += d
        pts.append((lat / factor, lon / factor))
    return pts


def path_length_km(pts: List[Tuple[float, float]]) -> float:
    return sum(haversine_km(pts[i], pts[i + 1]) for i in range(len(pts) - 1))


def curvature_deg_per_km(pts: List[Tuple[float, float]], min_step_km: float = 0.03) -> float:
    """Total absolute heading change per km, ignoring sub-30m GPS jitter."""
    if len(pts) < 3:
        return 0.0
    kept = [pts[0]]
    for p in pts[1:]:
        if haversine_km(kept[-1], p) >= min_step_km:
            kept.append(p)
    if len(kept) < 3:
        return 0.0
    total = 0.0
    for i in range(1, len(kept) - 1):
        d = (bearing_deg(kept[i], kept[i + 1]) - bearing_deg(kept[i - 1], kept[i]) + 180) % 360 - 180
        total += abs(d)
    return total / max(path_length_km(kept), 1e-6)


def sample_along(pts: List[Tuple[float, float]], n: int) -> List[Tuple[float, float]]:
    """Return n points evenly spaced by cumulative distance (including both ends)."""
    if len(pts) < 2 or n < 2:
        return list(pts)
    cum = [0.0]
    for i in range(1, len(pts)):
        cum.append(cum[-1] + haversine_km(pts[i - 1], pts[i]))
    total = cum[-1]
    out: List[Tuple[float, float]] = []
    j = 0
    for k in range(n):
        target = total * k / (n - 1)
        while j < len(cum) - 2 and cum[j + 1] < target:
            j += 1
        seg = cum[j + 1] - cum[j]
        t = 0.0 if seg == 0 else (target - cum[j]) / seg
        out.append((
            pts[j][0] + t * (pts[j + 1][0] - pts[j][0]),
            pts[j][1] + t * (pts[j + 1][1] - pts[j][1]),
        ))
    return out


def elevation_stats(
    elevs: List[float],
    length_km: float,
    hysteresis_m: float = 3.0,
) -> Optional[Dict[str, Any]]:
    """Calculate elevation gain/loss with hysteresis to suppress SRTM noise."""
    if len(elevs) < 2 or length_km <= 0:
        return None
    gain = 0.0
    loss = 0.0
    ref = elevs[0]
    for e in elevs[1:]:
        if e - ref >= hysteresis_m:
            gain += e - ref
            ref = e
        elif ref - e >= hysteresis_m:
            loss += ref - e
            ref = e
    step_m = length_km * 1000.0 / (len(elevs) - 1)
    max_grad = max(
        abs(elevs[i + 1] - elevs[i]) / max(step_m, 1e-6) * 100.0
        for i in range(len(elevs) - 1)
    )
    return {
        "gain_m": round(gain),
        "loss_m": round(loss),
        "min_m": round(min(elevs)),
        "max_m": round(max(elevs)),
        "max_gradient_pct": round(max_grad, 1),
        "sample_spacing_m": round(step_m),
    }


# ---------------- Scoring ----------------

def surface_summary(tagged: List[Dict[str, Optional[str]]]) -> Dict[str, Any]:
    n = len(tagged)
    known = [t for t in tagged if t.get("surface") or t.get("smoothness")]
    cov = len(known) / n if n else 0.0
    rough = [
        t for t in known
        if (t.get("surface") in ROUGH_SURFACES) or (t.get("smoothness") in ROUGH_SMOOTHNESS)
    ]
    rough_share = len(rough) / len(known) if known else None

    if cov < MIN_SURFACE_COVERAGE or rough_share is None:
        est = None
        status = "insufficient_verified_surface_data"
    else:
        est = "low" if rough_share < 0.1 else "moderate" if rough_share < 0.3 else "high"
        status = "estimated_from_osm_tags"

    return {
        "osm_tag_coverage_pct": round(cov * 100),
        "rough_share_of_tagged_pct": None if rough_share is None else round(rough_share * 100),
        "bumpiness_estimate": est,
        "status": status,
    }


def motion_sickness_heuristic(
    curv: float,
    climb_m_per_km: float,
    duration_min: float,
    sensitivity: str,
) -> Dict[str, Any]:
    """
    Transparent, UNCALIBRATED motion-comfort heuristic.
    Do not present as a medically validated prediction.
    """
    c = min(curv / CURV_HIGH_DEG_PER_KM, 1.0)
    e = min(climb_m_per_km / CLIMB_HIGH_M_PER_KM, 1.0)
    t = min(duration_min / 60.0 / DURATION_HIGH_H, 1.0)
    base = 0.5 * c + 0.3 * e + 0.2 * t
    score = min(base * SENSITIVITY_MULT[sensitivity], 1.0)
    level = "low" if score < 0.33 else "moderate" if score < 0.66 else "high"
    return {
        "score_0_1": round(score, 2),
        "level": level,
        "method": "heuristic_UNCALIBRATED",
        "is_medically_validated": False,
        "components": {
            "curvature": round(c, 2),
            "climb": round(e, 2),
            "duration": round(t, 2),
        },
    }


# ---------------- Live Providers ----------------

def _build_location_fallback_queries(text_val: str) -> List[str]:
    """
    Build controlled, non-destructive fallback queries when an exact place
    string (e.g. 'Rajamalai, Munnar') returns no geocoding matches.
    """
    normalized = " ".join(text_val.split())
    parts = [p.strip() for p in normalized.split(",") if p.strip()]
    primary = parts[0] if parts else normalized
    context_tokens = parts[1:]

    # Reasonable transliteration variants (e.g. Rajamalai <-> Rajamala)
    primary_variants = [primary]
    lower_primary = primary.lower()
    if lower_primary.endswith("malai"):
        primary_variants.append(primary[:-1])  # Rajamalai -> Rajamala
    elif lower_primary.endswith("mala"):
        primary_variants.append(primary + "i")  # Rajamala -> Rajamalai

    candidates: List[str] = []
    seen = {normalized.lower()}

    def _add(q: str):
        clean_q = " ".join(q.split()).strip(" ,")
        if clean_q and clean_q.lower() not in seen:
            seen.add(clean_q.lower())
            candidates.append(clean_q)

    # 1. Try primary spelling variants with existing context (e.g. "Rajamala, Munnar")
    for pv in primary_variants:
        if context_tokens:
            _add(f"{pv}, {', '.join(context_tokens)}")

    # 2. If Munnar is in context, try Kerala, India context (OSM indexes Devikulam/Idukki rather than Munnar)
    has_munnar = any("munnar" in t.lower() for t in parts)
    if has_munnar:
        for pv in primary_variants:
            _add(f"{pv}, Idukki, Kerala, India")
            _add(f"{pv}, Kerala, India")

    # 3. Try regional India context, then bare primary place variants
    if "india" not in normalized.lower():
        for pv in primary_variants:
            _add(f"{pv}, India")

    for pv in primary_variants:
        _add(pv)

    return candidates


def _is_geographically_plausible(
    candidate_act: Dict[str, Any],
    original_query: str,
    reference_coords: Optional[Tuple[float, float]] = None,
) -> bool:
    loc = candidate_act.get("location") or {}
    lat = loc.get("latitude")
    lon = loc.get("longitude")
    if not is_valid_coordinate(lat, lon):
        return False

    if reference_coords is not None:
        dist_km = haversine_km(reference_coords, (float(lat), float(lon)))
        if dist_km > 250.0:
            return False

    lower_orig = original_query.lower()
    display_name = str(loc.get("name") or candidate_act.get("name") or "").lower()
    if ("munnar" in lower_orig or "kerala" in lower_orig) and display_name:
        if "kerala" not in display_name and not (8.0 <= float(lat) <= 13.0 and 74.5 <= float(lon) <= 78.0):
            return False

    return True


def _resolve_endpoint_location(
    point_input: Any,
    reference_coords: Optional[Tuple[float, float]] = None,
) -> Dict[str, Any]:
    """
    Resolve an origin/destination input which can be:
    - dict with latitude/longitude (or query)
    - 'lat,lon' string
    - free-text place query string (resolved via Places/Nominatim with controlled fallbacks)
    """
    if isinstance(point_input, dict):
        lat = point_input.get("latitude")
        lon = point_input.get("longitude")
        query = (point_input.get("query") or point_input.get("name") or "").strip()
        if is_valid_coordinate(lat, lon):
            return {
                "query": query or f"{lat},{lon}",
                "name": query or f"{lat},{lon}",
                "latitude": float(lat),
                "longitude": float(lon),
            }
        if query:
            point_input = query
        else:
            raise RouteComfortError(
                "Location must include valid latitude/longitude or a place query.",
                status_code=400,
            )

    if isinstance(point_input, str):
        text_val = point_input.strip()
        if not text_val:
            raise RouteComfortError("Location query cannot be empty.", status_code=400)
        parts = text_val.split(",")
        if len(parts) == 2:
            try:
                lat_f = float(parts[0].strip())
                lon_f = float(parts[1].strip())
                if is_valid_coordinate(lat_f, lon_f):
                    return {
                        "query": text_val,
                        "name": text_val,
                        "latitude": lat_f,
                        "longitude": lon_f,
                    }
            except ValueError:
                pass

        try:
            res = search_places(query=text_val, limit=3)
        except PlacesProviderError as error:
            raise RouteComfortError(
                f"Geocoding unavailable: {error.message}",
                status_code=error.status_code,
            ) from error
        activities = res.get("activities") or []
        for cand in activities:
            if _is_geographically_plausible(cand, text_val, reference_coords):
                loc = cand["location"]
                return {
                    "query": text_val,
                    "name": cand["name"],
                    "latitude": loc["latitude"],
                    "longitude": loc["longitude"],
                }

        for fallback_query in _build_location_fallback_queries(text_val):
            try:
                fb_res = search_places(query=fallback_query, limit=3)
            except PlacesProviderError as error:
                raise RouteComfortError(
                    f"Geocoding unavailable: {error.message}",
                    status_code=error.status_code,
                ) from error
            for cand in fb_res.get("activities") or []:
                if _is_geographically_plausible(cand, text_val, reference_coords):
                    loc = cand["location"]
                    return {
                        "query": text_val,
                        "name": cand["name"],
                        "latitude": loc["latitude"],
                        "longitude": loc["longitude"],
                    }

        raise RouteComfortError(
            f"Could not resolve location: {text_val}",
            status_code=404,
        )

    raise RouteComfortError("Invalid location format.", status_code=400)


def _fetch_google_route(
    origin: Dict[str, Any],
    destination: Dict[str, Any],
    api_key: str,
    timeout: float,
) -> Dict[str, Any]:
    if not api_key:
        raise RouteComfortError(
            "Google Routes provider requested, but GOOGLE_MAPS_API_KEY is not configured.",
            status_code=503,
        )
    try:
        r = httpx.post(
            GOOGLE_ROUTES_URL,
            timeout=timeout,
            headers={
                "X-Goog-Api-Key": api_key,
                "Content-Type": "application/json",
                "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline",
            },
            json={
                "origin": {
                    "location": {
                        "latLng": {
                            "latitude": origin["latitude"],
                            "longitude": origin["longitude"],
                        }
                    }
                },
                "destination": {
                    "location": {
                        "latLng": {
                            "latitude": destination["latitude"],
                            "longitude": destination["longitude"],
                        }
                    }
                },
                "travelMode": "DRIVE",
                "routingPreference": "TRAFFIC_AWARE",
            },
        )
        r.raise_for_status()
        routes = r.json().get("routes") or []
    except Exception as error:
        raise RouteComfortError(
            f"Google Routes request failed: {str(error)}",
            status_code=502,
        ) from error

    if not routes:
        raise RouteComfortError("Google Routes returned no route.", status_code=404)

    rt = routes[0]
    encoded = (rt.get("polyline") or {}).get("encodedPolyline")
    if not encoded:
        raise RouteComfortError("Google Routes response missing encodedPolyline.", status_code=502)

    return {
        "provider": "google_routes",
        "distance_km": float(rt["distanceMeters"]) / 1000.0,
        "duration_min": float(str(rt["duration"]).rstrip("s")) / 60.0,
        "points": decode_polyline(encoded),
    }


def _fetch_osrm_route_reusing_service(
    origin: Dict[str, Any],
    destination: Dict[str, Any],
) -> Dict[str, Any]:
    """Reuse existing backend/services/routing.py OSRM integration."""
    osrm_res = get_route_between_points(origin=origin, destination=destination)
    if not osrm_res.get("available"):
        raise RouteComfortError(
            osrm_res.get("message") or "OSRM routing service is unavailable.",
            status_code=503 if osrm_res.get("reason") == "service_unavailable" else 404,
        )
    points = [(pt["lat"], pt["lon"]) for pt in osrm_res.get("geometry") or []]
    if len(points) < 2:
        raise RouteComfortError("OSRM route geometry contained fewer than 2 points.", status_code=502)

    return {
        "provider": "osrm",
        "distance_km": float(osrm_res["distance_km"]),
        "duration_min": float(osrm_res["duration_minutes"]),
        "points": points,
    }


def _fetch_osrm_routes_reusing_service(
    origin: Dict[str, Any],
    destination: Dict[str, Any],
) -> List[Dict[str, Any]]:
    """Retrieve all OSRM route alternatives using backend/services/routing.py."""
    osrm_res = get_route_between_points(origin=origin, destination=destination)
    if not osrm_res.get("available"):
        reason = osrm_res.get("reason")
        status_code = 503 if reason == "service_unavailable" else 502 if reason == "invalid_route_geometry" else 404
        raise RouteComfortError(
            osrm_res.get("message") or "OSRM routing service is unavailable.",
            status_code=status_code,
        )

    raw_list = osrm_res.get("routes")
    if not raw_list:
        raw_list = [{
            "route_id": "route_1",
            "distance_km": osrm_res["distance_km"],
            "duration_minutes": osrm_res["duration_minutes"],
            "geometry": osrm_res.get("geometry") or [],
        }]

    routes_out: List[Dict[str, Any]] = []
    for idx, route in enumerate(raw_list, start=1):
        points = [(pt["lat"], pt["lon"]) for pt in route.get("geometry") or []]
        if len(points) < 2:
            continue
        routes_out.append({
            "route_id": route.get("route_id") or f"route_{idx}",
            "provider": "osrm",
            "distance_km": float(route["distance_km"]),
            "duration_min": float(route["duration_minutes"]),
            "coordinates": route.get("coordinates") or [[lon, lat] for lat, lon in points],
            "geometry_points": route.get("geometry") or [{"lat": lat, "lon": lon} for lat, lon in points],
            "points": points,
        })

    if not routes_out:
        raise RouteComfortError("OSRM route geometry contained fewer than 2 valid points.", status_code=502)
    return routes_out


def fetch_elevation(
    pts: List[Tuple[float, float]],
    elevation_provider: str,
    config: Dict[str, Any],
) -> Tuple[Optional[List[float]], Optional[str]]:
    """
    Fetch elevation samples via Google Elevation or OpenTopoData SRTM.
    Returns (elevations, warning_message). Never fabricates elevations on failure.
    """
    if elevation_provider == "google":
        if not config["google_api_key"]:
            return None, "GOOGLE_MAPS_API_KEY is not configured for Google Elevation."
        out: List[float] = []
        try:
            for i in range(0, len(pts), 100):
                loc = "|".join(f"{a},{b}" for a, b in pts[i:i + 100])
                r = httpx.get(
                    GOOGLE_ELEVATION_URL,
                    params={"locations": loc, "key": config["google_api_key"]},
                    timeout=config["timeout"],
                )
                r.raise_for_status()
                j = r.json()
                if j.get("status") != "OK":
                    return None, f"Google Elevation error: {j.get('status')}"
                out.extend(float(x["elevation"]) for x in j.get("results", []))
            return out, None
        except Exception as error:
            return None, f"Google Elevation unavailable: {str(error)}"

    # opentopo
    out = []
    try:
        for i in range(0, len(pts), 100):
            loc = "|".join(f"{a},{b}" for a, b in pts[i:i + 100])
            r = httpx.get(
                OPENTOPO_SRTM_URL,
                headers={"User-Agent": config["user_agent"]},
                params={"locations": loc},
                timeout=config["timeout"],
            )
            r.raise_for_status()
            j = r.json()
            if j.get("status") != "OK":
                return None, f"OpenTopoData error: {j.get('status')}"
            batch = [x.get("elevation") for x in j.get("results", [])]
            if any(e is None for e in batch):
                return None, "OpenTopoData returned null elevation values."
            out.extend(float(e) for e in batch)
            if i + 100 < len(pts):
                time.sleep(1.1)
        return out, None
    except Exception as error:
        return None, f"OpenTopoData unavailable: {str(error)}"


def fetch_osm_surface_tags(
    sample_pts: List[Tuple[float, float]],
    config: Dict[str, Any],
    radius_m: int = 30,
    max_match_m: int = 40,
) -> Tuple[List[Dict[str, Optional[str]]], Optional[str]]:
    """
    Query OSM Overpass API for highway surface and smoothness tags along sample points.
    Returns (tagged_list, warning_message).
    """
    flat = ",".join(f"{a:.5f},{b:.5f}" for a, b in sample_pts)
    query = f'[out:json][timeout:60];way(around:{radius_m},{flat})["highway"];out tags geom;'
    try:
        r = httpx.post(
            OVERPASS_URL,
            data={"data": query},
            headers={"User-Agent": config["user_agent"]},
            timeout=max(config["timeout"], 30.0),
        )
        r.raise_for_status()
        ways = r.json().get("elements", [])
    except Exception as error:
        return (
            [{"surface": None, "smoothness": None} for _ in sample_pts],
            f"Overpass surface tag lookup unavailable: {str(error)}",
        )

    res: List[Dict[str, Optional[str]]] = []
    for p in sample_pts:
        best = None
        bd = 1e9
        for w in ways:
            for g in w.get("geometry", []):
                dd = haversine_km(p, (g["lat"], g["lon"])) * 1000.0
                if dd < bd:
                    bd = dd
                    best = w
        tags = best.get("tags", {}) if best and bd <= max_match_m else {}
        res.append({
            "surface": tags.get("surface"),
            "smoothness": tags.get("smoothness"),
        })
    return res, None


# ---------------- Public Entry Point ----------------

def _build_upcoming_road_conditions(
    *,
    sharp_turns: List[Dict[str, Any]],
    winding_sections: List[Dict[str, Any]],
    curvature_deg_per_km: Optional[float],
    risk_level: Optional[str],
    total_distance_km: Optional[float],
    total_duration_min: Optional[float],
) -> Dict[str, Any]:
    """
    Build upcoming sharp-turn and winding-section predictions with cumulative
    distance and estimated arrival time from OSRM route distance/duration.
    Never fabricates sections when geometry or distance/duration is unavailable.
    """
    if (
        total_distance_km is None
        or total_duration_min is None
        or total_distance_km <= 0
        or total_duration_min <= 0
    ):
        return {
            "predictions_available": False,
            "unavailable_reason": "Route distance or estimated duration is unavailable.",
            "sharp_turn_sections_count": 0,
            "winding_sections_count": 0,
            "upcoming_curve_concentration": "Unavailable",
            "next_uncomfortable_section": None,
            "sharp_turn_sections": [],
            "winding_sections": [],
            "upcoming_events": [],
            "eta_basis_note": "OSRM distance/duration unavailable.",
        }

    def _eta_min(dist_km: float) -> float:
        ratio = max(0.0, min(1.0, float(dist_km) / float(total_distance_km)))
        return round(ratio * float(total_duration_min), 1)

    formatted_sharp: List[Dict[str, Any]] = []
    for idx, turn in enumerate(sharp_turns, start=1):
        dist_km = turn.get("distance_from_start_km")
        if dist_km is None:
            continue
        angle = float(turn.get("angle_degrees") or 0.0)
        label = "Hairpin / sharp turn" if angle >= 90.0 else "Sharp turn"
        formatted_sharp.append({
            "id": f"sharp_{idx}",
            "type": "sharp_turn",
            "label": label,
            "distance_km": round(float(dist_km), 2),
            "estimated_arrival_minutes": _eta_min(float(dist_km)),
            "angle_degrees": round(angle, 1),
            "lat": turn.get("lat"),
            "lon": turn.get("lon"),
        })

    formatted_winding: List[Dict[str, Any]] = []
    for idx, sec in enumerate(winding_sections, start=1):
        start_km = sec.get("start_distance_km")
        if start_km is None:
            continue
        avg_curv = float(sec.get("avg_curvature_deg_per_km") or 0.0)
        label = (
            "High-curvature winding section"
            if avg_curv >= 180.0
            else "Winding road section"
        )
        formatted_winding.append({
            "id": f"winding_{idx}",
            "type": "winding_section",
            "label": label,
            "distance_km": round(float(start_km), 2),
            "end_distance_km": round(float(sec.get("end_distance_km") or start_km), 2),
            "section_length_km": round(float(sec.get("distance_km") or 0.0), 2),
            "estimated_arrival_minutes": _eta_min(float(start_km)),
            "turn_count": int(sec.get("turn_count") or 0),
            "avg_curvature_deg_per_km": round(avg_curv, 1),
            "start_lat": sec.get("start_lat"),
            "start_lon": sec.get("start_lon"),
            "end_lat": sec.get("end_lat"),
            "end_lon": sec.get("end_lon"),
        })

    upcoming_events = sorted(
        [*formatted_winding, *formatted_sharp],
        key=lambda item: (item["distance_km"], 0 if item["type"] == "winding_section" else 1),
    )

    if risk_level in {"low", "medium", "high"}:
        concentration = risk_level.capitalize()
    elif curvature_deg_per_km is not None:
        concentration = (
            "High" if curvature_deg_per_km >= 90 else "Medium" if curvature_deg_per_km >= 30 else "Low"
        )
    else:
        concentration = "Unavailable"

    return {
        "predictions_available": True,
        "unavailable_reason": None,
        "sharp_turn_sections_count": len(formatted_sharp),
        "winding_sections_count": len(formatted_winding),
        "upcoming_curve_concentration": concentration,
        "next_uncomfortable_section": upcoming_events[0] if upcoming_events else None,
        "sharp_turn_sections": formatted_sharp,
        "winding_sections": formatted_winding,
        "upcoming_events": upcoming_events,
        "eta_basis_note": "Estimated from OSRM route distance and duration (not live traffic).",
    }


def analyze_remaining_route_comfort(
    points: List[Dict[str, Any]],
    remaining_distance_km: Optional[float] = None,
    remaining_duration_minutes: Optional[float] = None,
    sensitivity: str = "medium",
) -> Dict[str, Any]:
    """
    Re-analyse only the remaining route geometry ahead during live journey monitoring
    using Sidra's existing Comfort AI implementation.
    """
    clean_sens = (sensitivity or "medium").strip().lower()
    if clean_sens not in {"low", "medium", "high"}:
        raise RouteComfortError("sensitivity must be 'low', 'medium', or 'high'.", status_code=400)

    valid_points: List[Dict[str, float]] = []
    for pt in points or []:
        lat = pt.get("lat") if isinstance(pt, dict) else None
        lon = (pt.get("lon") if "lon" in pt else pt.get("lng")) if isinstance(pt, dict) else None
        if is_valid_coordinate(lat, lon):
            valid_points.append({"lat": float(lat), "lon": float(lon)})

    if len(valid_points) < 3:
        return {
            "predictions_available": False,
            "unavailable_reason": "Remaining route geometry has fewer than 3 points.",
            "remaining_distance_km": round(float(remaining_distance_km or 0.0), 2),
            "remaining_duration_minutes": round(float(remaining_duration_minutes or 0.0), 1),
            "comfort_score": None,
            "risk_level": None,
            "sharp_turn_count": 0,
            "winding_sections_count": 0,
            "comfort_report": None,
            "upcoming_conditions": _build_upcoming_road_conditions(
                sharp_turns=[],
                winding_sections=[],
                curvature_deg_per_km=None,
                risk_level=None,
                total_distance_km=remaining_distance_km,
                total_duration_min=remaining_duration_minutes,
            ),
        }

    try:
        bundle = get_detailed_comfort_report(valid_points, sensitivity=clean_sens)
        report = bundle["comfort_report"]
    except Exception as err:
        raise RouteComfortError(
            f"Comfort AI could not analyse remaining route: {str(err)}",
            status_code=503,
        ) from err

    dist_km = float(remaining_distance_km) if remaining_distance_km and remaining_distance_km > 0 else float(report.get("route_distance_km") or 0.0)
    dur_min = float(remaining_duration_minutes) if remaining_duration_minutes and remaining_duration_minutes > 0 else None

    upcoming = _build_upcoming_road_conditions(
        sharp_turns=bundle.get("sharp_turns", []),
        winding_sections=bundle.get("winding_sections", []),
        curvature_deg_per_km=bundle.get("curvature_degrees_per_km"),
        risk_level=report.get("risk_level"),
        total_distance_km=dist_km,
        total_duration_min=dur_min,
    )

    return {
        "predictions_available": upcoming["predictions_available"],
        "unavailable_reason": upcoming["unavailable_reason"],
        "remaining_distance_km": round(dist_km, 2),
        "remaining_duration_minutes": round(dur_min, 1) if dur_min is not None else None,
        "comfort_score": bundle.get("comfort_score"),
        "risk_level": report.get("risk_level"),
        "sharp_turn_count": bundle.get("sharp_turn_count", 0),
        "winding_sections_count": bundle.get("winding_sections_count", 0),
        "comfort_report": report,
        "upcoming_conditions": upcoming,
    }


def analyze_route_comfort(
    origin: Any,
    destination: Any,
    sensitivity: str = "medium",
    provider: str = "osrm",
    elevation_provider: Optional[str] = None,
    n_elev: int = 100,
    n_surface: int = 60,
    use_cache: bool = True,
) -> Dict[str, Any]:
    """
    Perform live route-comfort analysis reusing the existing OSRM routing service
    (or Google Routes when configured), elevation data, OSM surface tags, curvature,
    and the uncalibrated motion-sickness heuristic.
    """
    clean_sens = (sensitivity or "medium").strip().lower()
    if clean_sens not in SENSITIVITY_MULT:
        raise RouteComfortError("sensitivity must be low, medium, or high.", status_code=400)

    clean_provider = (provider or "osrm").strip().lower()
    if clean_provider not in {"osrm", "google"}:
        raise RouteComfortError("provider must be 'osrm' or 'google'.", status_code=400)

    config = _get_comfort_config()
    if clean_provider == "google" and not config["google_api_key"]:
        raise RouteComfortError(
            "Google Routes provider requested, but GOOGLE_MAPS_API_KEY is not configured.",
            status_code=503,
        )

    o = _resolve_endpoint_location(origin)
    d = _resolve_endpoint_location(
        destination,
        reference_coords=(o["latitude"], o["longitude"]),
    )

    resolved_elev_provider = (
        elevation_provider.strip().lower()
        if elevation_provider
        else ("google" if clean_provider == "google" and config["google_api_key"] else "opentopo")
    )
    if resolved_elev_provider not in {"opentopo", "google"}:
        raise RouteComfortError("elevation_provider must be 'opentopo' or 'google'.", status_code=400)

    cache_key = (
        round(o["latitude"], 5),
        round(o["longitude"], 5),
        round(d["latitude"], 5),
        round(d["longitude"], 5),
        clean_sens,
        clean_provider,
        resolved_elev_provider,
    )

    now = time.time()
    if use_cache and cache_key in _ROUTE_COMFORT_CACHE:
        expires_at, cached_payload = _ROUTE_COMFORT_CACHE[cache_key]
        if now < expires_at:
            out = copy.deepcopy(cached_payload)
            out["cached"] = True
            return out

    if clean_provider == "google":
        single_rt = _fetch_google_route(o, d, config["google_api_key"], config["timeout"])
        raw_routes = [{
            "route_id": "route_1",
            "provider": "google",
            "distance_km": single_rt["distance_km"],
            "duration_min": single_rt["duration_min"],
            "coordinates": [[lon, lat] for lat, lon in single_rt["points"]],
            "geometry_points": [{"lat": lat, "lon": lon} for lat, lon in single_rt["points"]],
            "points": single_rt["points"],
        }]
    else:
        raw_routes = _fetch_osrm_routes_reusing_service(o, d)

    warnings: List[str] = []
    analyzed_routes: List[Dict[str, Any]] = []
    for item in raw_routes:
        route_pts = item["points"]
        if len(route_pts) < 3:
            raise RouteComfortError(
                f"Route {item['route_id']} geometry contained fewer than 3 points for comfort analysis.",
                status_code=502,
            )
        try:
            comfort_points = [{"lat": float(lat), "lon": float(lon)} for lat, lon in route_pts]
            bundle = get_detailed_comfort_report(comfort_points, sensitivity=clean_sens)
            report = bundle["comfort_report"]
        except Exception as err:
            raise RouteComfortError(
                f"Comfort analyzer failed for {item['route_id']}: {str(err)}",
                status_code=503,
            ) from err

        upcoming_conditions = _build_upcoming_road_conditions(
            sharp_turns=bundle.get("sharp_turns", []),
            winding_sections=bundle.get("winding_sections", []),
            curvature_deg_per_km=bundle.get("curvature_degrees_per_km"),
            risk_level=report.get("risk_level"),
            total_distance_km=round(item["distance_km"], 2),
            total_duration_min=round(item["duration_min"], 1),
        )

        analyzed_routes.append({
            "route_id": item["route_id"],
            "provider": item["provider"],
            "distance_km": round(item["distance_km"], 2),
            "duration_minutes": round(item["duration_min"], 1),
            "coordinates": item["coordinates"],
            "geometry": item["geometry_points"],
            "comfort_score": bundle.get("comfort_score"),
            "risk_level": report.get("risk_level"),
            "risk_score": report.get("risk_score"),
            "curvature_degrees_per_km": bundle.get("curvature_degrees_per_km"),
            "sharp_turn_count": bundle.get("sharp_turn_count", 0),
            "sharp_turns": bundle.get("sharp_turns", []),
            "winding_sections_count": bundle.get("winding_sections_count", 0),
            "winding_sections": bundle.get("winding_sections", []),
            "upcoming_conditions": upcoming_conditions,
            "comfort_report": report,
            "_points": route_pts,
        })

    ranking_result = rank_and_recommend_routes(analyzed_routes, sensitivity=clean_sens)
    ranked_routes = ranking_result["ranked_routes"]
    recommended_route_id = ranking_result["recommended_route_id"]
    recommended_item = next(
        (r for r in ranked_routes if r["route_id"] == recommended_route_id),
        ranked_routes[0],
    )

    # Strip internal _points helper from serialized route items
    public_routes: List[Dict[str, Any]] = []
    for r in ranked_routes:
        clean_r = {k: v for k, v in r.items() if k != "_points"}
        public_routes.append(clean_r)

    pts = recommended_item["_points"]
    rt = {
        "provider": recommended_item["provider"],
        "distance_km": recommended_item["distance_km"],
        "duration_min": recommended_item["duration_minutes"],
    }
    length_km = path_length_km(pts)

    elev_pts = sample_along(pts, n_elev)
    elevs, elev_warn = fetch_elevation(elev_pts, resolved_elev_provider, config)
    if elev_warn:
        warnings.append(elev_warn)
    elev_summary = elevation_stats(elevs, length_km) if elevs else None

    curv = curvature_deg_per_km(pts)
    climb_per_km = (
        (elev_summary["gain_m"] + elev_summary["loss_m"]) / max(length_km, 1e-6)
        if elev_summary
        else 0.0
    )

    tagged, surf_warn = fetch_osm_surface_tags(sample_along(pts, n_surface), config)
    if surf_warn:
        warnings.append(surf_warn)
    surf = surface_summary(tagged)

    motion_comfort = motion_sickness_heuristic(
        curv=curv,
        climb_m_per_km=climb_per_km,
        duration_min=rt["duration_min"],
        sensitivity=clean_sens,
    )

    comfort_report = recommended_item.get("comfort_report")

    report_fields = comfort_report or {
        "risk_level": None,
        "risk_score": None,
        "comfort_score": None,
        "route_distance_km": round(rt["distance_km"], 2),
        "curvature_summary": None,
        "traveller_sensitivity": clean_sens,
        "comfort_suggestions": [],
        "analysis_source": "rule_based_fallback",
    }

    result = {
        "retrieved_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "cached": False,
        "origin": o,
        "destination": d,
        "route": {
            "provider": rt["provider"],
            "distance_km": round(rt["distance_km"], 2),
            "duration_min": round(rt["duration_min"], 1),
        },
        "geometry": {
            "curvature_deg_per_km": round(curv, 1),
            "elevation": elev_summary,
            "elevation_provider": resolved_elev_provider if elev_summary else None,
        },
        "road_surface": surf,
        "motion_sickness": motion_comfort,
        "comfort_report": comfort_report,
        "comfort_score": (
            report_fields.get("comfort_score")
            if report_fields.get("comfort_score") is not None
            else recommended_item.get("comfort_score")
        ),
        "risk_level": report_fields.get("risk_level") or recommended_item.get("risk_level"),
        "risk_score": (
            report_fields.get("risk_score")
            if report_fields.get("risk_score") is not None
            else (
                round(100.0 - float(recommended_item["comfort_score"]), 1)
                if recommended_item.get("comfort_score") is not None
                else None
            )
        ),
        "route_distance_km": report_fields["route_distance_km"],
        "curvature_summary": report_fields["curvature_summary"],
        "traveller_sensitivity": report_fields["traveller_sensitivity"],
        "comfort_suggestions": report_fields["comfort_suggestions"],
        "analysis_source": report_fields["analysis_source"],
        "routes": public_routes,
        "route_count": len(public_routes),
        "route_ranking": ranking_result["route_ranking"],
        "recommended_route_id": recommended_route_id,
        "recommendation_reason": ranking_result["recommendation_reason"],
        "single_route_only": ranking_result["single_route_only"],
        "upcoming_conditions": recommended_item.get("upcoming_conditions"),
        "warnings": warnings,
        "notes": [
            "Bumpiness is never inferred from curvature or elevation.",
            "OSM surface tags are crowd-sourced; low coverage (< 50%) => bumpiness_estimate is null (unknown).",
            "Motion-sickness score is an UNCALIBRATED heuristic, not a medically validated prediction.",
        ],
        "attribution": (
            "Route/map data: "
            + ("Google" if clean_provider == "google" else "OSRM, © OpenStreetMap contributors (ODbL)")
            + "; surface tags © OpenStreetMap contributors (ODbL); elevation: "
            + resolved_elev_provider
        ),
    }

    if use_cache:
        _ROUTE_COMFORT_CACHE[cache_key] = (now + config["cache_ttl"], copy.deepcopy(result))

    return result


def clear_route_comfort_cache() -> None:
    _ROUTE_COMFORT_CACHE.clear()
