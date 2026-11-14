import csv
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

PROJECT_ROOT = Path(__file__).resolve().parents[2]
ACTIVITY_METADATA_CSV = PROJECT_ROOT / "team_inputs" / "activity_metadata.csv"

INTENSITY_TO_WALKING_LEVEL = {
    "low": "easy",
    "medium": "moderate",
    "high": "strenuous",
}


def _parse_interest_tags(raw_tags: Optional[str]) -> List[str]:
    if not raw_tags:
        return []
    return [tag.strip() for tag in raw_tags.split("|") if tag.strip()]


def map_csv_row_to_master_activity(row: Dict[str, str]) -> Dict[str, Any]:
    """
    Map a row from team_inputs/activity_metadata.csv into the Globetrottr
    master activity format while preserving all desk-referenced metadata
    and PENDING_OWNER_DECISION flags.
    """
    activity_id = (row.get("activity_id") or "").strip()
    activity_name = (row.get("activity_name") or "").strip()
    destination = (row.get("destination") or "").strip()
    category = (row.get("category") or "sightseeing").strip()
    interest_tags = _parse_interest_tags(row.get("interest_tags"))
    intensity = (row.get("intensity") or "medium").strip().lower()
    if intensity not in INTENSITY_TO_WALKING_LEVEL:
        intensity = "medium"

    raw_duration = (row.get("estimated_duration_min") or "60").strip()
    try:
        estimated_duration_min = max(1, int(raw_duration))
    except ValueError:
        estimated_duration_min = 60

    mandatory_or_optional = (row.get("mandatory_or_optional") or "PENDING_OWNER_DECISION").strip()
    is_fixed_every_itinerary = (row.get("is_fixed_every_itinerary") or "PENDING_OWNER_DECISION").strip()
    restrictions = (row.get("restrictions_seasonal_booking") or "").strip()
    api_search_query = (row.get("api_search_query") or "").strip()
    source_reference = (row.get("source_reference") or "").strip()
    verification_status = (
        row.get("verification_status") or "desk_referenced_NOT_company_approved"
    ).strip()

    # Do not fabricate company decisions: only treat as fixed/mandatory if explicitly confirmed
    is_fixed = is_fixed_every_itinerary.lower() in {"true", "yes", "fixed"}
    is_mandatory = mandatory_or_optional.lower() == "mandatory"
    is_optional = False if (is_fixed or is_mandatory) else True

    return {
        # Standard master activity fields
        "activity_id": activity_id,
        "name": activity_name,
        "description": restrictions or f"{activity_name} in {destination}.",
        "location": {
            "name": api_search_query or f"{activity_name}, {destination}",
            "latitude": None,
            "longitude": None,
        },
        "duration": estimated_duration_min,
        "duration_minutes": estimated_duration_min,
        "category": category,
        "interest_tags": interest_tags,
        "intensity": intensity,
        "walking_level": INTENSITY_TO_WALKING_LEVEL[intensity],
        "is_fixed": is_fixed,
        "is_optional": is_optional,
        "start_time": None,
        "end_time": None,
        # Preserved data-team metadata fields
        "activity_name": activity_name,
        "destination": destination,
        "estimated_duration_min": estimated_duration_min,
        "mandatory_or_optional": mandatory_or_optional,
        "is_fixed_every_itinerary": is_fixed_every_itinerary,
        "restrictions_seasonal_booking": restrictions,
        "api_search_query": api_search_query,
        "source_reference": source_reference,
        "verification_status": verification_status,
        "company_approved": verification_status == "company_approved",
        "coordinate_confirmation_status": "not_resolved",
    }


@lru_cache(maxsize=1)
def load_activity_metadata(csv_path: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    Load and normalize all activity metadata records from team_inputs/activity_metadata.csv.
    """
    path = Path(csv_path) if csv_path else ACTIVITY_METADATA_CSV
    if not path.exists():
        raise FileNotFoundError(f"Activity metadata CSV not found: {path}")

    activities: List[Dict[str, Any]] = []
    with open(path, "r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            if not row.get("activity_id"):
                continue
            activities.append(map_csv_row_to_master_activity(row))

    return activities


def get_activity_metadata_list(
    destination: Optional[str] = None,
    category: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Return a copy of normalized metadata activities, optionally filtered."""
    items = [dict(item) for item in load_activity_metadata()]
    if destination:
        dest_lower = destination.strip().lower()
        items = [a for a in items if dest_lower in a.get("destination", "").lower()]
    if category:
        cat_lower = category.strip().lower()
        items = [a for a in items if a.get("category", "").lower() == cat_lower]
    return items


def get_activity_metadata_by_id(activity_id: str) -> Optional[Dict[str, Any]]:
    """Find a single activity metadata record by its activity_id."""
    clean_id = activity_id.strip()
    for item in load_activity_metadata():
        if item["activity_id"] == clean_id:
            return dict(item)
    return None
