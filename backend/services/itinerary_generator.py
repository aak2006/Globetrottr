
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_ml.generate_itinerary import generate_itineraries


def generate_trip_options(trip):

    walking_to_intensity = {
        "easy": "low",
        "moderate": "medium",
        "strenuous": "high",
    }

    master_days = []

    for day in trip.days:

        activities = []

        for activity in day["activities"]:

            location = activity.get("location") or {}

            is_fixed = bool(activity.get("is_fixed", False))
            is_optional = False if is_fixed else bool(activity.get("is_optional", False))

            activities.append({
                "activity_id": activity["activity_id"],
                "name": activity["name"],
                "description": activity.get("description", ""),

                "location": {
                    "name": location.get("name", ""),
                    "latitude": location.get("latitude"),
                    "longitude": location.get("longitude"),
                },

                "duration_minutes": activity.get("duration", activity.get("duration_minutes")),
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

    master_data = {
        "trip_id": trip.trip_id,
        "trip_name": trip.title,
        "destination": trip.destination,
        "duration_days": len(master_days),

        "travel_dates": travel_dates,

        "days": master_days,

        "rules": {
            "allowed_activity_ids_only": True,
            "preserve_fixed_activities": True,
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

    return generate_itineraries(
        master_data=master_data,
        save_output=False
    )
