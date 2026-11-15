
import sys
import time
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_ml.generate_itinerary import generate_itineraries
from backend.services.places import search_places


def _fetch_verified_candidate_additions(destination: str, existing_names: set[str]):
    """
    Discover real, verified destination places per travel style using the existing
    Places/Nominatim integration, excluding places already in the master itinerary.
    Never invents places or coordinates.
    """
    clean_dest = (destination or "").strip()
    if not clean_dest:
        return []

    style_queries = {
        "relaxed": [
            ("garden", "relaxation", "easy", 90),
            ("cafe", "relaxation", "easy", 60),
        ],
        "balanced": [
            ("park", "sightseeing", "moderate", 75),
            ("dam", "sightseeing", "moderate", 75),
        ],
        "adventure": [
            ("peak", "adventure", "strenuous", 120),
            ("waterfall", "nature", "strenuous", 120),
            ("trail", "adventure", "strenuous", 120),
        ],
    }

    seen_names = {n.strip().lower() for n in existing_names if n}
    candidates = []
    style_counters = {"relaxed": 0, "balanced": 0, "adventure": 0}
    live_calls = 0

    for style, queries in style_queries.items():
        for query_text, category, walking_level, duration_mins in queries:
            if style_counters[style] >= 3:
                break
            if live_calls > 0:
                time.sleep(0.35)
            live_calls += 1
            try:
                res = search_places(query=query_text, destination=clean_dest, limit=3, use_cache=True)
                items = res.get("activities") or []
            except Exception as exc:
                print(f"[itinerary_generator] Places lookup skipped for '{query_text}': {exc}")
                items = []

            for item in items:
                name = str(item.get("name") or "").strip()
                loc = item.get("location") or {}
                loc_name = str(loc.get("name") or name).strip()
                lat = loc.get("latitude")
                lon = loc.get("longitude")
                norm = name.lower()
                if not name or norm in seen_names:
                    continue
                if any(norm in ex or ex in norm for ex in seen_names if len(ex) >= 4):
                    continue
                seen_names.add(norm)
                style_counters[style] += 1
                prefix = style[:3].upper()
                candidates.append({
                    "activity_id": f"ADD_{prefix}_{style_counters[style]}",
                    "style_hint": style,
                    "name": name,
                    "description": f"Verified {style} destination stop in {clean_dest}: {loc_name}.",
                    "location": {
                        "name": loc_name,
                        "latitude": lat,
                        "longitude": lon,
                    },
                    "duration_minutes": duration_mins,
                    "category": category,
                    "intensity": {"easy": "low", "moderate": "medium", "strenuous": "high"}[walking_level],
                    "walking_level": walking_level,
                    "is_fixed": False,
                    "is_optional": True,
                })
                if style_counters[style] >= 3:
                    break

    return candidates


def generate_trip_options(trip):

    walking_to_intensity = {
        "easy": "low",
        "moderate": "medium",
        "strenuous": "high",
    }

    master_days = []
    existing_names: set[str] = set()

    for day in trip.days:

        activities = []

        for activity in day["activities"]:

            location = activity.get("location") or {}

            is_fixed = bool(activity.get("is_fixed", False))
            # Preserve all original master activities across all options;
            # never delete original destinations to fake style differences.
            is_optional = False if is_fixed else bool(activity.get("is_optional", False))

            raw_dur = activity.get("duration", activity.get("duration_minutes"))
            safe_dur = raw_dur if isinstance(raw_dur, int) and raw_dur > 0 else 60
            loc_name = (location.get("name") or "").strip() or trip.destination
            act_name = str(activity.get("name") or "").strip()
            if act_name:
                existing_names.add(act_name)
            if loc_name and loc_name.lower() != (trip.destination or "").strip().lower():
                existing_names.add(loc_name.split(",")[0].strip())

            activities.append({
                "activity_id": activity["activity_id"],
                "name": activity["name"],
                "description": activity.get("description", ""),

                "location": {
                    "name": loc_name,
                    "latitude": location.get("latitude"),
                    "longitude": location.get("longitude"),
                },

                "duration_minutes": safe_dur,
                "category": activity["category"],

                "interest_tags": activity.get("interest_tags", []),

                "intensity": walking_to_intensity.get(
                    activity.get("walking_level", "moderate"),
                    "medium"
                ),

                "is_fixed": is_fixed,
                "is_optional": is_optional,

                "start_time": activity.get("start_time"),
                "end_time": activity.get("end_time"),
            })

        master_days.append({
            "day_number": day["day_number"],
            "activities": activities,
        })

    travel_dates = None
    if trip.start_date:
        travel_dates = (
            trip.start_date.isoformat()
            if hasattr(trip.start_date, "isoformat")
            else str(trip.start_date)
        )

    candidate_additions = _fetch_verified_candidate_additions(
        destination=trip.destination,
        existing_names=existing_names,
    )

    master_data = {
        "trip_id": trip.trip_id,
        "trip_name": trip.title,
        "destination": trip.destination,
        "duration_days": len(master_days),

        "travel_dates": travel_dates,

        "days": master_days,
        "candidate_additions": candidate_additions,

        "rules": {
            "allowed_activity_ids_only": True,
            "preserve_fixed_activities": True,
            "preserve_all_master_activities": True,
            "do_not_invent_activities": True,
            "exactly_three_options": [
                "relaxed",
                "balanced",
                "adventure"
            ],
        },

        "meal_rest_windows": {
            "breakfast": None,
            "lunch": None,
            "dinner": None,
            "rest_breaks": None,
        },

        "company_constraints": {
            "transport": "NOT_PROVIDED",
            "hotel": "NOT_PROVIDED",
            "budget_limit_inr": None,
        },
    }

    generated = generate_itineraries(
        master_data=master_data,
        save_output=False
    )
    if isinstance(generated, dict):
        generated["_candidate_additions"] = candidate_additions
    return generated
