import copy
import hashlib
import os
import threading
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(PROJECT_ROOT / "backend" / ".env")

GOOGLE_TEXT_SEARCH_URL = "https://maps.googleapis.com/maps/api/place/textsearch/json"
NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search"
NOMINATIM_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse"

# Simple in-memory TTL cache: key -> (expires_at, results)
_PLACES_CACHE: Dict[Tuple[str, str, int], Tuple[float, List[Dict[str, Any]]]] = {}
_REVERSE_CACHE: Dict[Tuple[float, float], Tuple[float, Dict[str, Any]]] = {}
_NOMINATIM_RATE_LOCK = threading.Lock()
_LAST_NOMINATIM_REQUEST_TS = 0.0
_NOMINATIM_MIN_INTERVAL_SECONDS = 1.05


def _respect_nominatim_rate_limit() -> None:
    """Respect Nominatim's 1 request/second usage policy across threads."""
    global _LAST_NOMINATIM_REQUEST_TS
    with _NOMINATIM_RATE_LOCK:
        now = time.monotonic()
        elapsed = now - _LAST_NOMINATIM_REQUEST_TS
        if _LAST_NOMINATIM_REQUEST_TS > 0.0 and elapsed < _NOMINATIM_MIN_INTERVAL_SECONDS:
            time.sleep(_NOMINATIM_MIN_INTERVAL_SECONDS - elapsed)
        _LAST_NOMINATIM_REQUEST_TS = time.monotonic()


class PlacesProviderError(Exception):
    """Raised when a configured Places provider fails or is misconfigured."""

    def __init__(self, message: str, status_code: int = 502, provider: Optional[str] = None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.provider = provider


def get_places_config() -> Dict[str, Any]:
    """Read Places API configuration from environment variables."""
    api_key = (
        os.getenv("GOOGLE_PLACES_API_KEY")
        or os.getenv("GOOGLE_MAPS_API_KEY")
        or ""
    ).strip()
    if api_key.startswith("your_"):
        api_key = ""

    provider_pref = os.getenv("PLACES_PROVIDER", "auto").strip().lower()
    if provider_pref not in {"auto", "google", "osm"}:
        provider_pref = "auto"

    contact_email = os.getenv("OSM_CONTACT_EMAIL", "globetrottrofficial@gmail.com").strip()
    if not contact_email or "example.com" in contact_email:
        contact_email = "globetrottrofficial@gmail.com"

    try:
        timeout = float(os.getenv("PLACES_TIMEOUT_SECONDS", "15.0"))
    except ValueError:
        timeout = 15.0

    try:
        cache_ttl = int(os.getenv("PLACES_CACHE_TTL_SECONDS", "1800"))
    except ValueError:
        cache_ttl = 1800

    return {
        "google_api_key": api_key,
        "provider_preference": provider_pref,
        "contact_email": contact_email,
        "user_agent": f"globetrottr-backend/1.0 (contact: {contact_email})",
        "timeout": timeout,
        "cache_ttl": cache_ttl,
    }


def resolve_places_provider(requested_provider: Optional[str] = None) -> str:
    """
    Determine which Places provider to use:
    - Prefer Google Places when valid credentials are configured.
    - Fall back to OpenStreetMap (Nominatim) when Google credentials are unavailable.
    """
    config = get_places_config()
    pref = (requested_provider or config["provider_preference"]).strip().lower()

    if pref == "google":
        if not config["google_api_key"]:
            raise PlacesProviderError(
                "Google Places API requested, but GOOGLE_PLACES_API_KEY / GOOGLE_MAPS_API_KEY is not configured.",
                status_code=503,
                provider="google_places",
            )
        return "google"

    if pref == "osm":
        return "osm"

    # auto
    return "google" if config["google_api_key"] else "osm"


def _map_category_from_types(types: List[str]) -> str:
    lowered = {t.lower() for t in types if isinstance(t, str)}
    if lowered & {"park", "natural_feature", "national_park", "waterfall", "lake", "mountain"}:
        return "nature"
    if lowered & {"restaurant", "cafe", "food", "bakery"}:
        return "food"
    if lowered & {"spa", "wellness", "lodging"}:
        return "relaxation"
    if lowered & {"hiking_area", "campground", "amusement_park", "adventure"}:
        return "adventure"
    if lowered & {"museum", "hindu_temple", "church", "tourist_attraction", "point_of_interest"}:
        return "sightseeing"
    return "sightseeing"


def _deterministic_place_activity_id(provider: str, place_id: str, name: str) -> str:
    raw = f"{provider}:{place_id}:{name}".encode("utf-8")
    digest = hashlib.sha1(raw).hexdigest()[:8].upper()
    return f"PLC-{digest}"


def normalize_google_place(place: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize a Google Places Text Search result into the master activity format."""
    name = (place.get("name") or "").strip()
    if not name:
        raise ValueError("Google place result is missing name.")

    place_id = (place.get("place_id") or "").strip()
    loc_data = (place.get("geometry") or {}).get("location") or {}
    lat = loc_data.get("lat")
    lon = loc_data.get("lng")
    address = (place.get("formatted_address") or place.get("vicinity") or "").strip() or None
    types = place.get("types") or []
    category = _map_category_from_types(types)

    rating = place.get("rating")
    opening_hours_obj = place.get("opening_hours")
    opening_hours = None
    if isinstance(opening_hours_obj, dict):
        if "weekday_text" in opening_hours_obj:
            opening_hours = opening_hours_obj["weekday_text"]
        elif "open_now" in opening_hours_obj:
            opening_hours = {"open_now": opening_hours_obj["open_now"]}

    return {
        "activity_id": _deterministic_place_activity_id("google", place_id, name),
        "name": name,
        "description": address or f"{name} (discovered via Google Places)",
        "location": {
            "name": address or name,
            "latitude": float(lat) if lat is not None else None,
            "longitude": float(lon) if lon is not None else None,
        },
        "duration": 60,
        "duration_minutes": 60,
        "category": category,
        "interest_tags": [t.replace("_", " ") for t in types[:4]] if types else [category],
        "intensity": "medium",
        "walking_level": "moderate",
        "is_fixed": False,
        "is_optional": True,
        "start_time": None,
        "end_time": None,
        # Live Place fields
        "place_id": place_id or None,
        "address": address,
        "rating": float(rating) if rating is not None else None,
        "opening_hours": opening_hours,
        "provider": "google_places",
        "source": "google_places",
        "verification_status": "api_discovered_PENDING_CONFIRMATION",
        "company_approved": False,
        "human_confirmation_required": True,
        "coordinate_confirmation_status": "pending_human_confirmation",
        "mandatory_or_optional": "PENDING_OWNER_DECISION",
        "is_fixed_every_itinerary": "PENDING_OWNER_DECISION",
    }


def normalize_osm_place(place: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize an OpenStreetMap Nominatim result into the master activity format."""
    display_name = (place.get("display_name") or "").strip()
    raw_name = (place.get("name") or "").strip()
    name = raw_name or (display_name.split(",")[0].strip() if display_name else "")
    if not name:
        raise ValueError("OSM place result is missing name.")

    osm_type = (place.get("osm_type") or "node").strip()
    osm_id = str(place.get("osm_id") or place.get("place_id") or "").strip()
    place_id = f"osm:{osm_type}:{osm_id}" if osm_id else ""

    lat = place.get("lat")
    lon = place.get("lon")
    osm_class = (place.get("class") or "").strip()
    osm_type_tag = (place.get("type") or "").strip()
    category = _map_category_from_types([osm_class, osm_type_tag])

    extratags = place.get("extratags") or {}
    opening_hours = extratags.get("opening_hours") if isinstance(extratags, dict) else None

    return {
        "activity_id": _deterministic_place_activity_id("osm", place_id, name),
        "name": name,
        "description": display_name or f"{name} (discovered via OpenStreetMap)",
        "location": {
            "name": display_name or name,
            "latitude": float(lat) if lat is not None else None,
            "longitude": float(lon) if lon is not None else None,
        },
        "duration": 60,
        "duration_minutes": 60,
        "category": category,
        "interest_tags": [t for t in [osm_type_tag, osm_class] if t] or [category],
        "intensity": "medium",
        "walking_level": "moderate",
        "is_fixed": False,
        "is_optional": True,
        "start_time": None,
        "end_time": None,
        # Live Place fields
        "place_id": place_id or None,
        "address": display_name or None,
        "rating": None,
        "opening_hours": opening_hours,
        "provider": "openstreetmap",
        "source": "openstreetmap",
        "verification_status": "api_discovered_PENDING_CONFIRMATION",
        "company_approved": False,
        "human_confirmation_required": True,
        "coordinate_confirmation_status": "pending_human_confirmation",
        "mandatory_or_optional": "PENDING_OWNER_DECISION",
        "is_fixed_every_itinerary": "PENDING_OWNER_DECISION",
    }


def deduplicate_places(places: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Remove duplicate places by place_id or normalized (name, rounded coordinates).
    Preserves order of first appearance.
    """
    seen_place_ids = set()
    seen_name_coords = set()
    unique: List[Dict[str, Any]] = []

    for item in places:
        pid = item.get("place_id")
        if pid and pid in seen_place_ids:
            continue

        loc = item.get("location") or {}
        lat = loc.get("latitude")
        lon = loc.get("longitude")
        norm_name = (item.get("name") or "").strip().lower()
        coord_key = (
            norm_name,
            round(float(lat), 3) if lat is not None else None,
            round(float(lon), 3) if lon is not None else None,
        )

        if coord_key in seen_name_coords:
            continue

        if pid:
            seen_place_ids.add(pid)
        seen_name_coords.add(coord_key)
        unique.append(item)

    return unique


def _search_google_places(query: str, limit: int, config: Dict[str, Any]) -> List[Dict[str, Any]]:
    params = {
        "query": query,
        "key": config["google_api_key"],
    }
    try:
        resp = httpx.get(GOOGLE_TEXT_SEARCH_URL, params=params, timeout=config["timeout"])
        resp.raise_for_status()
        payload = resp.json()
    except Exception as error:
        raise PlacesProviderError(
            f"Google Places request failed: {str(error)}",
            status_code=502,
            provider="google_places",
        ) from error

    api_status = payload.get("status")
    if api_status not in {"OK", "ZERO_RESULTS"}:
        err_msg = payload.get("error_message") or api_status or "Unknown Google Places error"
        raise PlacesProviderError(
            f"Google Places API error: {err_msg}",
            status_code=502,
            provider="google_places",
        )

    results = payload.get("results") or []
    normalized = []
    for raw in results[:limit]:
        try:
            normalized.append(normalize_google_place(raw))
        except ValueError:
            continue
    return deduplicate_places(normalized)


def _search_osm_places(query: str, limit: int, config: Dict[str, Any]) -> List[Dict[str, Any]]:
    params = {
        "q": query,
        "format": "jsonv2",
        "addressdetails": 1,
        "extratags": 1,
        "limit": limit,
    }
    headers = {"User-Agent": config["user_agent"]}
    try:
        _respect_nominatim_rate_limit()
        resp = httpx.get(NOMINATIM_SEARCH_URL, params=params, headers=headers, timeout=config["timeout"])
        resp.raise_for_status()
        payload = resp.json()
    except (httpx.ConnectError, httpx.TimeoutException) as error:
        raise PlacesProviderError(
            f"OpenStreetMap Nominatim DNS/network request failed: {str(error)}",
            status_code=503,
            provider="openstreetmap",
        ) from error
    except Exception as error:
        raise PlacesProviderError(
            f"OpenStreetMap Nominatim request failed: {str(error)}",
            status_code=502,
            provider="openstreetmap",
        ) from error

    if not isinstance(payload, list):
        raise PlacesProviderError(
            "OpenStreetMap Nominatim returned an unexpected response format.",
            status_code=502,
            provider="openstreetmap",
        )

    normalized = []
    for raw in payload[:limit]:
        try:
            normalized.append(normalize_osm_place(raw))
        except ValueError:
            continue
    return deduplicate_places(normalized)


def search_places(
    query: str,
    destination: Optional[str] = None,
    limit: int = 10,
    provider: Optional[str] = None,
    use_cache: bool = True,
) -> Dict[str, Any]:
    """
    Search live attractions/places using Google Places (when configured) or
    OpenStreetMap Nominatim as a development fallback.
    """
    clean_query = query.strip()
    if not clean_query:
        raise ValueError("Search query must not be empty.")

    full_query = (
        f"{clean_query}, {destination.strip()}"
        if destination and destination.strip() and destination.strip().lower() not in clean_query.lower()
        else clean_query
    )
    resolved = resolve_places_provider(provider)
    config = get_places_config()
    bounded_limit = max(1, min(int(limit), 20))

    cache_key = (resolved, full_query.lower(), bounded_limit)
    now = time.time()
    if use_cache and cache_key in _PLACES_CACHE:
        expires_at, cached_items = _PLACES_CACHE[cache_key]
        if now < expires_at:
            return {
                "provider": "google_places" if resolved == "google" else "openstreetmap",
                "query": full_query,
                "cached": True,
                "count": len(cached_items),
                "activities": copy.deepcopy(cached_items),
            }

    if resolved == "google":
        items = _search_google_places(full_query, bounded_limit, config)
        provider_name = "google_places"
    else:
        items = _search_osm_places(full_query, bounded_limit, config)
        provider_name = "openstreetmap"

    if use_cache:
        _PLACES_CACHE[cache_key] = (now + config["cache_ttl"], copy.deepcopy(items))

    return {
        "provider": provider_name,
        "query": full_query,
        "cached": False,
        "count": len(items),
        "activities": items,
    }


def enrich_activity_with_place(
    existing_activity: Dict[str, Any],
    place_result: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Enrich an existing activity (e.g., from activity_metadata.csv or a Trip) with
    live Places API coordinates and details while strictly preserving:
    - activity_id
    - company decisions (is_fixed, is_optional, mandatory_or_optional, is_fixed_every_itinerary)
    - verification_status & company_approved
    - restrictions, source_reference, estimated_duration_min, intensity, interest_tags
    """
    enriched = copy.deepcopy(existing_activity)
    place_loc = place_result.get("location") or {}
    existing_loc = enriched.get("location") or {}

    enriched["location"] = {
        "name": existing_loc.get("name") or place_loc.get("name") or enriched.get("name", ""),
        "latitude": place_loc.get("latitude"),
        "longitude": place_loc.get("longitude"),
    }
    enriched["place_id"] = place_result.get("place_id")
    enriched["address"] = place_result.get("address")
    enriched["rating"] = place_result.get("rating")
    enriched["opening_hours"] = place_result.get("opening_hours")
    enriched["provider"] = place_result.get("provider")
    enriched["source"] = place_result.get("source")
    enriched["human_confirmation_required"] = True
    enriched["coordinate_confirmation_status"] = "pending_human_confirmation"

    return enriched


def reverse_geocode_coordinates(
    latitude: float,
    longitude: float,
    use_cache: bool = True,
) -> Dict[str, Any]:
    """
    Resolve GPS latitude/longitude into a readable location name using OpenStreetMap Nominatim.
    """
    if (
        isinstance(latitude, bool)
        or isinstance(longitude, bool)
        or not isinstance(latitude, (int, float))
        or not isinstance(longitude, (int, float))
        or not (-90.0 <= float(latitude) <= 90.0)
        or not (-180.0 <= float(longitude) <= 180.0)
    ):
        raise ValueError("Invalid latitude or longitude for reverse geocoding.")

    lat_f = float(latitude)
    lon_f = float(longitude)
    cache_key = (round(lat_f, 4), round(lon_f, 4))
    config = get_places_config()
    now = time.time()

    if use_cache and cache_key in _REVERSE_CACHE:
        expires_at, cached_val = _REVERSE_CACHE[cache_key]
        if now < expires_at:
            return {**copy.deepcopy(cached_val), "cached": True}

    params = {
        "lat": lat_f,
        "lon": lon_f,
        "format": "jsonv2",
        "addressdetails": 1,
        "zoom": 14,
    }
    headers = {"User-Agent": config["user_agent"]}
    try:
        _respect_nominatim_rate_limit()
        resp = httpx.get(NOMINATIM_REVERSE_URL, params=params, headers=headers, timeout=config["timeout"])
        resp.raise_for_status()
        payload = resp.json()
    except (httpx.ConnectError, httpx.TimeoutException) as error:
        raise PlacesProviderError(
            f"OpenStreetMap Nominatim reverse geocoding DNS/network failed: {str(error)}",
            status_code=503,
            provider="openstreetmap",
        ) from error
    except Exception as error:
        raise PlacesProviderError(
            f"OpenStreetMap Nominatim reverse geocoding failed: {str(error)}",
            status_code=502,
            provider="openstreetmap",
        ) from error

    if not isinstance(payload, dict) or payload.get("error"):
        raise PlacesProviderError(
            payload.get("error", "Could not reverse geocode coordinates.")
            if isinstance(payload, dict)
            else "Could not reverse geocode coordinates.",
            status_code=404,
            provider="openstreetmap",
        )

    addr = payload.get("address") or {}
    primary = (
        payload.get("name")
        or addr.get("tourism")
        or addr.get("amenity")
        or addr.get("village")
        or addr.get("town")
        or addr.get("suburb")
        or addr.get("city")
        or addr.get("county")
    )
    region = addr.get("state_district") or addr.get("state") or addr.get("country")
    if primary and region and primary.lower() != region.lower():
        readable_name = f"{primary}, {region}"
    else:
        readable_name = primary or payload.get("display_name") or f"{lat_f:.4f}, {lon_f:.4f}"

    result = {
        "latitude": lat_f,
        "longitude": lon_f,
        "name": readable_name,
        "display_name": payload.get("display_name") or readable_name,
        "provider": "openstreetmap",
        "cached": False,
    }
    if use_cache:
        _REVERSE_CACHE[cache_key] = (now + config["cache_ttl"], copy.deepcopy(result))
    return result


def clear_places_cache() -> None:
    _PLACES_CACHE.clear()
    _REVERSE_CACHE.clear()
