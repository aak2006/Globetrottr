import csv
import io
import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import pdfplumber
from docx import Document

SUPPORTED_EXTENSIONS = {".json", ".csv", ".pdf", ".docx"}

WALKING_TO_INTENSITY = {
    "easy": "low",
    "low": "low",
    "moderate": "medium",
    "medium": "medium",
    "strenuous": "high",
    "high": "high",
}

DAY_HEADER_RE = re.compile(r"^\s*day\s*(\d{1,2})\b[:\-\s]*(.*)$", re.IGNORECASE)
TIME_RANGE_RE = re.compile(
    r"(\d{1,2}[:.]\d{2}\s*(?:AM|PM)?)\s*(?:-|–|—|to)\s*(\d{1,2}[:.]\d{2}\s*(?:AM|PM)?)",
    re.IGNORECASE,
)
SINGLE_TIME_ONWARD_RE = re.compile(
    r"^\s*(\d{1,2}[:.]\d{2}\s*(?:AM|PM)?)\s*(?:onwards?|onward|\+|:\s*|\s*-\s*)?(?:\s+(.*))?$",
    re.IGNORECASE,
)
STANDALONE_TIME_RE = re.compile(
    r"^\s*\d{1,2}[:.]\d{2}\s*(?:AM|PM)?(?:\s*(?:-|–|—|to)\s*\d{1,2}[:.]\d{2}\s*(?:AM|PM)?)?\s*$",
    re.IGNORECASE,
)
NOT_SPECIFIED_RE = re.compile(r"^(?:not\s+specified|n/?a|none|null|tbd|-+|—)$", re.IGNORECASE)
DURATION_MIN_RE = re.compile(r"(\d+)\s*(?:min(?:ute)?s?|mins?)\b", re.IGNORECASE)
DURATION_HR_RE = re.compile(r"(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\b", re.IGNORECASE)
FIXED_CONTEXT_RE = re.compile(
    r"\b(?:fixed|must[\s-]?do|mandatory|reunion|headcount|check[\s-]?in|check[\s-]?out|"
    r"drive\s+from|transfer|departure|arrival|breakfast|lunch|dinner|overnight)\b",
    re.IGNORECASE,
)
OPTIONAL_CONTEXT_RE = re.compile(
    r"\b(?:optional|flexible|alternative|subgroup|sub[\s-]?group|viewpoint|sightseeing|"
    r"boating|leisure|explore|museum|national\s+park|dam|lake)\b",
    re.IGNORECASE,
)
SUBGROUP_RE = re.compile(
    r"\b(?:subgroup|sub[\s-]?group|interest[\s-]?based\s+split|parallel\s+options?|track\s+[abc]|option\s+[abc123])\b",
    re.IGNORECASE,
)
LOC_EXPLICIT_RE = re.compile(r"(?:@|\bLocation\s*:\s*|\bVenue\s*:\s*)([^|\[\]()\n]+)", re.IGNORECASE)
FROM_TO_LOC_RE = re.compile(r"\bfrom\s+([A-Z][A-Za-z\s]+?)\s+to\s+([A-Z][A-Za-z\s]+?)(?:\b|$)")
AT_LOC_RE = re.compile(r"\bat\s+([A-Z][A-Za-z0-9\s,'\-]+?)(?:[.,;]|$)")
PLACE_VERB_PREFIX_RE = re.compile(
    r"^(?:visit|explore|tour|trip\s+to|walk\s+at|boating\s+at|stop\s+at|sightseeing\s+at)\s+",
    re.IGNORECASE,
)
PLACE_SUFFIX_RE = re.compile(r"\s+(?:area|visit|tour|trip|excursion)$", re.IGNORECASE)

NOTES_SECTION_RE = re.compile(
    r"^\s*(?:notes?(?:\s*(?:&|and)\s*disclaimers?)?|planning\s+notes?|disclaimers?|important\s+notes?|important\s+information|"
    r"testing\s+instructions?|instructions?|subgroup\s+rules?)\b[:\-\s]*(.*)$",
    re.IGNORECASE,
)
PREFERENCES_SECTION_RE = re.compile(
    r"^\s*(?:traveller\s+preferences?|traveler\s+preferences?|preference\s+profiles?|sample\s+travellers?)\b[:\-\s]*(.*)$",
    re.IGNORECASE,
)
OVERVIEW_SECTION_RE = re.compile(
    r"^\s*(?:trip\s+overview|overview|summary)\b[:\-\s]*(.*)$",
    re.IGNORECASE,
)
ACCOMMODATION_SECTION_RE = re.compile(
    r"^\s*(?:accommodation|hotel\s+details?|stay\s+details?)\b[:\-\s]*(.*)$",
    re.IGNORECASE,
)
TRANSPORT_SECTION_RE = re.compile(
    r"^\s*(?:transport(?:ation)?|transfer\s+details?)\b[:\-\s]*(.*)$",
    re.IGNORECASE,
)
IGNORED_SECTION_RE = re.compile(
    r"^\s*(?:notes?|planning\s+notes?|disclaimers?|traveller\s+preferences?|traveler\s+preferences?|preference\s+profiles?|"
    r"testing\s+instructions?|important\s+(?:notes?|information)|trip\s+overview|overview|"
    r"subgroup\s+rules?|sample\s+travellers?)\b",
    re.IGNORECASE,
)
PAGE_FOOTER_RE = re.compile(
    r"^\s*(?:page\s+\d+(?:\s+of\s+\d+)?|\d+\s*/\s*\d+|.*?\bwebsite\s+test\s+document\b.*?|.*?\bsample\s+itinerary\b.*?\bpage\s+\d+)\s*$",
    re.IGNORECASE,
)
TABLE_HEADER_WORDS = {"time", "timing", "schedule", "activity", "activities", "location", "venue", "duration", "fixed", "notes", "details", "description", "type", "category"}
BULLET_OR_NUMBER_RE = re.compile(r"^\s*(?:[•●▪◦\-*]|\d{1,2}[.)])\s+(.+)$")


class ItineraryParseError(Exception):
    """Raised when an uploaded itinerary document cannot be parsed."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _to_24h_minutes(time_str: str) -> Optional[int]:
    cleaned = time_str.strip().upper().replace(".", ":")
    is_pm = cleaned.endswith("PM")
    is_am = cleaned.endswith("AM")
    cleaned = re.sub(r"\s*(AM|PM)$", "", cleaned).strip()
    parts = cleaned.split(":")
    if len(parts) != 2:
        return None
    try:
        hour = int(parts[0])
        minute = int(parts[1])
    except ValueError:
        return None
    if not (0 <= hour <= 23 and 0 <= minute <= 59):
        return None
    if is_pm and hour < 12:
        hour += 12
    elif is_am and hour == 12:
        hour = 0
    return hour * 60 + minute


def _format_hhmm(minutes_since_midnight: int) -> str:
    h = (minutes_since_midnight // 60) % 24
    m = minutes_since_midnight % 60
    return f"{h:02d}:{m:02d}"


def _parse_bool(val: Any) -> bool:
    if isinstance(val, bool):
        return val
    if val is None:
        return False
    return str(val).strip().lower() in {"true", "1", "yes", "y", "fixed", "mandatory"}


def _parse_float(val: Any) -> Optional[float]:
    if val is None or str(val).strip() == "":
        return None
    try:
        return float(str(val).strip())
    except ValueError:
        return None


def _parse_int(val: Any) -> Optional[int]:
    if val is None or str(val).strip() == "":
        return None
    try:
        f = float(str(val).strip())
        return int(f) if f.is_integer() else None
    except ValueError:
        return None


def _extract_explicit_location(text: str) -> str:
    """Extract only an explicitly mentioned location; never copies the activity name."""
    if not text:
        return ""
    loc_match = LOC_EXPLICIT_RE.search(text)
    if loc_match:
        return loc_match.group(1).strip(" ,.-–—")
    from_to = FROM_TO_LOC_RE.search(text)
    if from_to:
        return f"{from_to.group(1).strip()} to {from_to.group(2).strip()}"
    at_match = AT_LOC_RE.search(text)
    if at_match:
        return at_match.group(1).strip(" ,.-–—")
    return ""


def _resolve_location_from_context(
    name: str,
    details: str,
    explicit_loc: str,
    doc_destination: str = "",
) -> str:
    """
    Extract location ONLY when explicitly present in the location cell, details,
    or named place/transfer inside the activity text. Never invent a location
    for generic entries like 'Dinner and overnight stay' or 'Refreshment break'.
    """
    cleaned_explicit = (explicit_loc or "").strip()
    if cleaned_explicit and not NOT_SPECIFIED_RE.match(cleaned_explicit):
        return cleaned_explicit

    from_details = _extract_explicit_location(details)
    if from_details and not NOT_SPECIFIED_RE.match(from_details):
        return from_details

    from_name = _extract_explicit_location(name)
    if from_name and not NOT_SPECIFIED_RE.match(from_name):
        return from_name

    # Extract named landmark/attraction only when the activity explicitly names one
    stripped = PLACE_VERB_PREFIX_RE.sub("", name).strip()
    stripped = PLACE_SUFFIX_RE.sub("", stripped).strip()
    stripped = re.sub(r"\s+or\s+", " / ", stripped, flags=re.IGNORECASE)

    landmark_match = re.search(
        r"\b([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){1,3}\s+(?:View\s*Point|Viewpoint|Park|Museum|Dam|Lake|Falls|Estate|Point|Fort|Palace|Beach|Temple))\b",
        f"{details} {stripped}".strip(),
    )
    if landmark_match:
        return landmark_match.group(1).strip()

    if stripped and stripped.lower() != name.lower() and not re.search(
        r"\b(?:breakfast|lunch|dinner|overnight|check[\s-]?in|check[\s-]?out|refreshment|break|reunion|headcount)\b",
        stripped,
        re.IGNORECASE,
    ):
        return stripped

    return ""


def _classify_is_fixed(name: str, details: str, fixed_text: str) -> bool:
    """
    Determine is_fixed from explicit column values and itinerary semantics:
    - Explicit fixed/optional column wins when clear.
    - Otherwise mandatory transfers, check-in/out, reunions, and confirmed group meals are fixed;
      viewpoints, optional sightseeing, boating, and subgroup activities are optional.
    """
    ft = (fixed_text or "").strip().lower()
    if ft in {"true", "1", "yes", "y", "fixed", "mandatory"}:
        return True
    if ft in {"false", "0", "no", "n", "optional", "flexible"}:
        return False

    combined = f"{name} {details}".strip()
    if re.search(r"\b(?:optional|flexible|alternative)\b", combined, re.IGNORECASE):
        return False
    if FIXED_CONTEXT_RE.search(combined):
        return True
    if re.search(r"\b(?:subgroup|sub[\s-]?group)\b", combined, re.IGNORECASE):
        return False
    if OPTIONAL_CONTEXT_RE.search(combined):
        return False
    return False


def validate_master_activities(activities: List[Dict[str, Any]]) -> List[str]:
    """
    Validate normalized activities against the flexible importer schema.
    Missing optional fields (location, duration_minutes, times) are allowed
    and never treated as validation errors.
    """
    errors: List[str] = []
    seen_ids = set()

    if not activities:
        return ["No activities were extracted from the uploaded file."]

    for idx, act in enumerate(activities, start=1):
        name = (act.get("name") or "").strip()
        label = f"Activity {idx}" + (f" ({name})" if name else "")

        act_id = (act.get("activity_id") or "").strip()
        if not act_id:
            errors.append(f"{label}: missing activity_id")
        elif act_id in seen_ids:
            errors.append(f"{label}: duplicate activity_id '{act_id}'")
        else:
            seen_ids.add(act_id)

        if not name:
            errors.append(f"{label}: missing name")

        dur = act.get("duration_minutes")
        if dur is not None and (not isinstance(dur, int) or isinstance(dur, bool) or dur < 1):
            errors.append(f"{label}: duration_minutes must be a positive integer when provided")

        loc = act.get("location")
        if isinstance(loc, dict):
            lat = loc.get("latitude")
            lon = loc.get("longitude")
            if lat is not None and (not isinstance(lat, (int, float)) or isinstance(lat, bool) or not -90 <= lat <= 90):
                errors.append(f"{label}: latitude must be between -90 and 90, or null")
            if lon is not None and (not isinstance(lon, (int, float)) or isinstance(lon, bool) or not -180 <= lon <= 180):
                errors.append(f"{label}: longitude must be between -180 and 180, or null")

    return errors


def _normalize_activity_dict(raw: Dict[str, Any], index: int) -> Dict[str, Any]:
    act_id = str(raw.get("activity_id") or f"ACT{index:03d}").strip()
    name = str(raw.get("name") or "").strip()
    description = str(raw.get("description") or "").strip()

    raw_dur = raw.get("duration_minutes")
    if raw_dur is None:
        raw_dur = raw.get("duration")
    duration_minutes = _parse_int(raw_dur)

    raw_loc = raw.get("location")
    if isinstance(raw_loc, dict):
        loc_obj = {
            "name": str(raw_loc.get("name") or "").strip(),
            "latitude": _parse_float(raw_loc.get("latitude")),
            "longitude": _parse_float(raw_loc.get("longitude")),
        }
    elif isinstance(raw_loc, str):
        loc_obj = {"name": raw_loc.strip(), "latitude": None, "longitude": None}
    else:
        loc_obj = {"name": "", "latitude": None, "longitude": None}

    raw_intensity = str(raw.get("intensity") or raw.get("walking_level") or "low").strip().lower()
    intensity = WALKING_TO_INTENSITY.get(raw_intensity, "low")
    day_num = _parse_int(raw.get("day_number"))

    return {
        "activity_id": act_id,
        "name": name,
        "description": description,
        "location": loc_obj,
        "duration_minutes": duration_minutes,
        "category": str(raw.get("category") or "sightseeing").strip() or "sightseeing",
        "interest_tags": raw.get("interest_tags") if isinstance(raw.get("interest_tags"), list) else [],
        "intensity": intensity,
        "is_fixed": _parse_bool(raw.get("is_fixed")),
        "day_number": day_num if day_num and day_num >= 1 else None,
        "start_time": raw.get("start_time") or None,
        "end_time": raw.get("end_time") or None,
    }


def _parse_json_bytes(raw_bytes: bytes) -> Tuple[List[Dict[str, Any]], List[str], List[str]]:
    try:
        data = json.loads(raw_bytes.decode("utf-8"))
    except UnicodeDecodeError as err:
        raise ItineraryParseError("JSON file must be UTF-8 encoded.", status_code=400) from err
    except json.JSONDecodeError as err:
        raise ItineraryParseError(f"Invalid JSON syntax: {err.msg} (line {err.lineno}).", status_code=400) from err

    raw_list: List[Tuple[Optional[int], Any]] = []
    if isinstance(data, list):
        raw_list = [(None, item) for item in data]
    elif isinstance(data, dict):
        if isinstance(data.get("master_itinerary"), dict) and isinstance(data["master_itinerary"].get("activities"), list):
            raw_list = [(None, item) for item in data["master_itinerary"]["activities"]]
        elif isinstance(data.get("activities"), list):
            raw_list = [(None, item) for item in data["activities"]]
        elif isinstance(data.get("days"), list):
            for day in data["days"]:
                if isinstance(day, dict) and isinstance(day.get("activities"), list):
                    d_num = _parse_int(day.get("day_number"))
                    for item in day["activities"]:
                        raw_list.append((d_num, item))

    if not raw_list:
        raise ItineraryParseError(
            'No activities found in JSON. Expected a list, { "activities": [...] }, or { "days": [...] }.',
            status_code=400,
        )

    activities: List[Dict[str, Any]] = []
    for idx, (day_num, item) in enumerate(raw_list, start=1):
        if not isinstance(item, dict):
            raise ItineraryParseError(f"Activity {idx} must be a JSON object.", status_code=400)
        normalized = _normalize_activity_dict(item, idx)
        if day_num and not normalized.get("day_number"):
            normalized["day_number"] = day_num
        if not item.get("activity_id"):
            normalized["activity_id"] = ""
        activities.append(normalized)

    errors = validate_master_activities(activities)
    return activities, errors, []


def _parse_tabular_rows(rows: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], List[str], List[str]]:
    if not rows:
        raise ItineraryParseError("No data rows found in the uploaded table.", status_code=400)

    def pick(row: Dict[str, Any], *keys: str) -> Any:
        lowered = {str(k).strip().lower().replace(" ", "_"): v for k, v in row.items() if k is not None}
        for k in keys:
            if k in lowered and str(lowered[k]).strip() != "":
                return lowered[k]
        return None

    activities: List[Dict[str, Any]] = []
    for row in rows:
        if not any(str(v or "").strip() for v in row.values()):
            continue

        act_id = str(pick(row, "activity_id", "id", "code") or f"ACT{len(activities) + 1:03d}").strip()
        name = str(pick(row, "name", "activity", "activity_name", "title") or "").strip()
        loc_name = str(pick(row, "location", "location_name", "place", "venue") or "").strip()
        lat = _parse_float(pick(row, "latitude", "lat"))
        lon = _parse_float(pick(row, "longitude", "lon", "lng"))
        dur = _parse_int(pick(row, "duration_minutes", "duration", "mins", "minutes"))
        start_time = pick(row, "start_time", "start", "from")
        end_time = pick(row, "end_time", "end", "to")

        if dur is None and start_time and end_time:
            s_min = _to_24h_minutes(str(start_time))
            e_min = _to_24h_minutes(str(end_time))
            if s_min is not None and e_min is not None and e_min > s_min:
                dur = e_min - s_min

        raw_intensity = str(pick(row, "intensity", "walking_level", "effort") or "low").strip().lower()
        intensity = WALKING_TO_INTENSITY.get(raw_intensity, "low")
        day_num = _parse_int(pick(row, "day_number", "day"))

        activities.append({
            "activity_id": act_id,
            "name": name,
            "description": str(pick(row, "description", "notes", "details") or "").strip(),
            "location": {
                "name": loc_name,
                "latitude": lat,
                "longitude": lon,
            },
            "duration_minutes": dur,
            "category": str(pick(row, "category", "type") or "sightseeing").strip() or "sightseeing",
            "interest_tags": [],
            "intensity": intensity,
            "is_fixed": _parse_bool(pick(row, "is_fixed", "fixed", "mandatory")),
            "day_number": day_num if day_num and day_num >= 1 else None,
            "start_time": str(start_time).strip() if start_time else None,
            "end_time": str(end_time).strip() if end_time else None,
        })

    errors = validate_master_activities(activities)
    return activities, errors, []


def _parse_csv_bytes(raw_bytes: bytes) -> Tuple[List[Dict[str, Any]], List[str], List[str]]:
    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw_bytes.decode("latin-1")

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise ItineraryParseError("CSV file is empty or missing a header row.", status_code=400)
    return _parse_tabular_rows(list(reader))


def _parse_schedule_row(
    time_text: str,
    activity_text: str,
    location_text: str = "",
    details_text: str = "",
    fixed_text: str = "",
    duration_text: str = "",
    day_number: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    """Build a single normalized schedule activity without inventing missing locations/durations."""
    combined = " ".join(p for p in [time_text, activity_text, details_text, duration_text] if p).strip()
    if not combined:
        return None

    clean_name = re.sub(r"\s+", " ", activity_text).strip(" :-–—|•*")
    if not clean_name or STANDALONE_TIME_RE.match(clean_name) or PAGE_FOOTER_RE.match(clean_name):
        return None

    # Ignore repeated table header words
    if clean_name.lower() in TABLE_HEADER_WORDS:
        return None

    start_time: Optional[str] = None
    end_time: Optional[str] = None
    duration_minutes: Optional[int] = _parse_int(duration_text)

    t_match = TIME_RANGE_RE.search(time_text or clean_name)
    if t_match:
        s_min = _to_24h_minutes(t_match.group(1))
        e_min = _to_24h_minutes(t_match.group(2))
        if s_min is not None and e_min is not None:
            start_time = _format_hhmm(s_min)
            end_time = _format_hhmm(e_min)
            if e_min > s_min and duration_minutes is None:
                duration_minutes = e_min - s_min
        if not time_text:
            clean_name = (clean_name[:t_match.start()] + clean_name[t_match.end():]).strip(" :-–—|")
    else:
        single_source = time_text or clean_name
        s_match = SINGLE_TIME_ONWARD_RE.match(single_source)
        if s_match:
            s_min = _to_24h_minutes(s_match.group(1))
            if s_min is not None:
                start_time = _format_hhmm(s_min)
                if not time_text:
                    clean_name = (s_match.group(2) or "").strip(" :-–—|")

    if duration_minutes is None:
        d_min = DURATION_MIN_RE.search(combined)
        if d_min:
            duration_minutes = int(d_min.group(1))
        else:
            d_hr = DURATION_HR_RE.search(combined)
            if d_hr:
                duration_minutes = max(1, round(float(d_hr.group(1)) * 60))

    # Location: explicit cell/marker only; never treat "Not specified" as a location
    loc_name = re.sub(r"\s+", " ", location_text).strip(" ,.-–—")
    if NOT_SPECIFIED_RE.match(loc_name):
        loc_name = ""
    if not loc_name:
        loc_name = _extract_explicit_location(details_text) or _extract_explicit_location(clean_name)
        if NOT_SPECIFIED_RE.match(loc_name):
            loc_name = ""

    # Strip inline @ Location or (Fixed) tags from display name
    clean_name = LOC_EXPLICIT_RE.sub("", clean_name)
    clean_name = re.sub(r"[\(\[]?\b(?:fixed|must[\s-]?do|mandatory)\b[\)\]]?", "", clean_name, flags=re.IGNORECASE)
    clean_name = re.sub(r"\s+", " ", clean_name).strip(" :-–—|")

    if not clean_name:
        return None

    is_fixed = _classify_is_fixed(clean_name, details_text, fixed_text)

    return {
        "name": clean_name,
        "description": re.sub(r"\s+", " ", details_text).strip(),
        "location": {"name": loc_name, "latitude": None, "longitude": None},
        "duration_minutes": duration_minutes,
        "category": "sightseeing",
        "interest_tags": [],
        "intensity": "low",
        "is_fixed": is_fixed,
        "day_number": day_number,
        "start_time": start_time,
        "end_time": end_time,
    }


def _merge_subgroup_activities(raw_items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Collapse parallel/interest-based subgroup options sharing the same day & time slot
    (or explicitly marked as subgroup alternatives) into a single grouped activity.
    """
    merged: List[Dict[str, Any]] = []
    for item in raw_items:
        text_for_sub = f"{item['name']} {item['description']}"
        is_reunion = bool(re.search(r"\b(?:reunion|headcount)\b", text_for_sub, re.IGNORECASE))
        is_subgroup = (not is_reunion) and bool(SUBGROUP_RE.search(text_for_sub))
        if (
            merged
            and is_subgroup
            and merged[-1].get("day_number") == item.get("day_number")
            and (
                merged[-1].get("start_time") == item.get("start_time")
                or item.get("start_time") is None
            )
            and SUBGROUP_RE.search(f"{merged[-1]['name']} {merged[-1]['description']}")
        ):
            prev = merged[-1]
            prev["name"] = "Interest-based subgroup activities"
            opt_line = item["name"] + (f" ({item['location']['name']})" if item["location"]["name"] else "")
            prev["description"] = f"{prev['description']} | {opt_line}".strip(" |")
            if not prev["location"]["name"] and item["location"]["name"]:
                prev["location"]["name"] = item["location"]["name"]
            continue

        if is_subgroup and "subgroup" not in item["name"].lower():
            item["description"] = f"{item['name']} {item['description']}".strip()
            item["name"] = "Interest-based subgroup activities"
        merged.append(item)
    return merged


def _extract_pdf_table_activities(table_rows: List[List[Optional[str]]], day_number: Optional[int]) -> List[Dict[str, Any]]:
    if not table_rows:
        return []

    cleaned_rows = [
        [re.sub(r"\s+", " ", c or "").strip() for c in row]
        for row in table_rows
        if row and any((c or "").strip() for c in row)
    ]
    if not cleaned_rows:
        return []

    header = [c.lower() for c in cleaned_rows[0]]
    header_joined = " ".join(header)

    # Skip non-schedule tables (e.g. preference profiles, traveller lists, notes)
    if any(k in header_joined for k in ("traveller", "preference", "sensitivity", "profile")) and "activity" not in header_joined:
        return []

    has_header = any(any(w in cell for w in TABLE_HEADER_WORDS) for cell in header)
    col_map: Dict[str, int] = {}
    data_rows = cleaned_rows[1:] if has_header else cleaned_rows

    if has_header:
        for idx, cell in enumerate(header):
            if any(k in cell for k in ("time", "timing", "schedule")):
                col_map.setdefault("time", idx)
            elif any(k in cell for k in ("activity", "event", "item", "title")):
                col_map.setdefault("activity", idx)
            elif any(k in cell for k in ("location", "venue", "place")):
                col_map.setdefault("location", idx)
            elif any(k in cell for k in ("duration", "mins", "minutes")):
                col_map.setdefault("duration", idx)
            elif any(k in cell for k in ("fixed", "type", "mandatory")):
                col_map.setdefault("fixed", idx)
            elif any(k in cell for k in ("detail", "description", "notes")):
                col_map.setdefault("details", idx)

    items: List[Dict[str, Any]] = []
    for row in data_rows:
        if has_header and col_map:
            time_val = row[col_map["time"]] if "time" in col_map and col_map["time"] < len(row) else ""
            act_val = row[col_map["activity"]] if "activity" in col_map and col_map["activity"] < len(row) else ""
            loc_val = row[col_map["location"]] if "location" in col_map and col_map["location"] < len(row) else ""
            dur_val = row[col_map["duration"]] if "duration" in col_map and col_map["duration"] < len(row) else ""
            fix_val = row[col_map["fixed"]] if "fixed" in col_map and col_map["fixed"] < len(row) else ""
            det_val = row[col_map["details"]] if "details" in col_map and col_map["details"] < len(row) else ""
        else:
            # Heuristic column assignment when header row wasn't present on a continuation page
            time_val = row[0] if len(row) >= 2 and TIME_RANGE_RE.search(row[0]) else ""
            act_val = row[1] if time_val and len(row) >= 2 else row[0]
            loc_val = row[2] if time_val and len(row) >= 3 else (row[1] if not time_val and len(row) >= 2 else "")
            det_val = " ".join(row[3:]) if time_val and len(row) >= 4 else ""
            dur_val, fix_val = "", ""

        parsed = _parse_schedule_row(
            time_text=time_val,
            activity_text=act_val,
            location_text=loc_val,
            details_text=det_val,
            fixed_text=fix_val,
            duration_text=dur_val,
            day_number=day_number,
        )
        if parsed:
            items.append(parsed)
    return items


def _extract_with_groq_structured(full_text: str, explicit_destination: str = "") -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Use Groq to interpret unstructured or varied-format itinerary documents.
    Strictly preserves only what is present in the document without inventing
    locations, durations, or timings.
    """
    api_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if not api_key or api_key.startswith("your_"):
        return [], {}
    try:
        from groq import Groq  # noqa: WPS433

        client = Groq(api_key=api_key, timeout=25.0)
        model = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
        prompt = (
            "You are a precise itinerary document importer. Read the following travel itinerary document "
            "and extract ONLY what is actually present. NEVER invent or guess missing locations, durations, or times.\n"
            "Do NOT turn document titles, page numbers, table headers, overview paragraphs, notes, disclaimers, "
            "or traveller preference profiles into activities.\n"
            "Return JSON object:\n"
            "{\n"
            '  "trip_metadata": {\n'
            '    "title": str, "destination": str, "duration_days": int|null, "start_date": "YYYY-MM-DD"|null,\n'
            '    "overview": str, "notes": [str], "preferences": [str], "accommodation": [str], "transport": [str]\n'
            "  },\n"
            '  "activities": [\n'
            '    {"day_number": int|null, "start_time": "HH:MM"|null, "end_time": "HH:MM"|null, '
            '"duration_minutes": int|null, "name": str, "description": str, "location_name": str, "is_fixed": bool}\n'
            "  ]\n"
            "}\n"
            "Preserve full original descriptions on activities. If location, duration, or times are not stated, "
            "use empty string or null.\n"
            f"Hinted destination (if any): {explicit_destination}\n\n"
            f"{full_text[:12000]}"
        )
        resp = client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.0,
            response_format={"type": "json_object"},
        )
        content = resp.choices[0].message.content or "{}"
        parsed = json.loads(content)
        out: List[Dict[str, Any]] = []
        for idx, item in enumerate(parsed.get("activities") or [], start=1):
            if not isinstance(item, dict) or not (item.get("name") or "").strip():
                continue
            loc_str = str(item.get("location_name") or "").strip()
            if NOT_SPECIFIED_RE.match(loc_str):
                loc_str = ""
            out.append({
                "activity_id": f"ACT{idx:03d}",
                "name": str(item["name"]).strip(),
                "description": str(item.get("description") or "").strip(),
                "location": {"name": loc_str, "latitude": None, "longitude": None},
                "duration_minutes": _parse_int(item.get("duration_minutes")),
                "category": "sightseeing",
                "interest_tags": [],
                "intensity": "low",
                "is_fixed": _parse_bool(item.get("is_fixed")),
                "day_number": _parse_int(item.get("day_number")),
                "start_time": item.get("start_time") or None,
                "end_time": item.get("end_time") or None,
            })
        meta = parsed.get("trip_metadata") if isinstance(parsed.get("trip_metadata"), dict) else {}
        return out, meta
    except Exception:
        return [], {}


def _infer_doc_destination(header_lines: List[str], explicit_destination: str = "") -> str:
    """Infer trip destination from form input or document title/header lines."""
    if explicit_destination and explicit_destination.strip():
        return explicit_destination.strip().split(",")[0].strip()
    for line in header_lines[:10]:
        dest_match = re.match(r"^\s*destination\s*[:\-]\s*(.+)$", line, re.IGNORECASE)
        if dest_match:
            return dest_match.group(1).strip().split(",")[0].strip()
    for line in header_lines[:10]:
        cleaned = re.sub(r"[^A-Za-z\s]", "", line).strip()
        if cleaned and 1 <= len(cleaned.split()) <= 2 and cleaned.isupper() and cleaned.lower() not in {"itinerary", "schedule"}:
            return cleaned.title()
    return ""


def _parse_pdf_bytes(
    raw_bytes: bytes, destination: str = ""
) -> Tuple[List[Dict[str, Any]], List[str], List[str], str, Dict[str, Any]]:
    try:
        pdf = pdfplumber.open(io.BytesIO(raw_bytes))
    except Exception as err:
        raise ItineraryParseError(f"Could not read PDF file: {str(err)}", status_code=400) from err

    raw_items: List[Dict[str, Any]] = []
    header_lines: List[str] = []
    overview_lines: List[str] = []
    notes_lines: List[str] = []
    preference_lines: List[str] = []
    accommodation_lines: List[str] = []
    transport_lines: List[str] = []
    all_text_lines: List[str] = []
    schedule_text_lines: List[str] = []

    current_day: Optional[int] = None
    active_section: str = "header"  # header | schedule | overview | notes | preferences | accommodation | transport
    total_chars = 0

    with pdf:
        for page in pdf.pages:
            page_text = page.extract_text() or ""
            total_chars += len(page_text.strip())

            tables = page.find_tables()
            table_bboxes = [t.bbox for t in tables]

            def _in_any_table(word: Dict[str, Any]) -> bool:
                cx = (word["x0"] + word["x1"]) / 2.0
                cy = (word["top"] + word["bottom"]) / 2.0
                return any(x0 <= cx <= x1 and top <= cy <= bottom for (x0, top, x1, bottom) in table_bboxes)

            non_table_words = [w for w in (page.extract_words() or []) if not _in_any_table(w)]
            lines_by_y: List[Tuple[float, str]] = []
            if non_table_words:
                non_table_words.sort(key=lambda w: (round(w["top"] / 4.0), w["x0"]))
                cur_y = non_table_words[0]["top"]
                cur_tokens: List[str] = []
                for w in non_table_words:
                    if abs(w["top"] - cur_y) > 5.0:
                        lines_by_y.append((cur_y, " ".join(cur_tokens)))
                        cur_y = w["top"]
                        cur_tokens = [w["text"]]
                    else:
                        cur_tokens.append(w["text"])
                if cur_tokens:
                    lines_by_y.append((cur_y, " ".join(cur_tokens)))

            events: List[Tuple[float, str, Any]] = [(y, "line", text) for y, text in lines_by_y]
            for tbl in tables:
                events.append((tbl.bbox[1], "table", tbl.extract()))
            events.sort(key=lambda e: e[0])

            for _, kind, payload in events:
                if kind == "line":
                    line = re.sub(r"\s+", " ", payload).strip()
                    if not line or PAGE_FOOTER_RE.match(line):
                        continue
                    all_text_lines.append(line)

                    day_match = DAY_HEADER_RE.match(line)
                    if day_match:
                        current_day = int(day_match.group(1))
                        active_section = "schedule"
                        schedule_text_lines.append(line)
                        continue

                    if PREFERENCES_SECTION_RE.match(line):
                        active_section = "preferences"
                        rest = PREFERENCES_SECTION_RE.match(line).group(1).strip()
                        if rest:
                            preference_lines.append(rest)
                        continue
                    if OVERVIEW_SECTION_RE.match(line):
                        active_section = "overview"
                        rest = OVERVIEW_SECTION_RE.match(line).group(1).strip()
                        if rest:
                            overview_lines.append(rest)
                        continue
                    if ACCOMMODATION_SECTION_RE.match(line):
                        active_section = "accommodation"
                        rest = ACCOMMODATION_SECTION_RE.match(line).group(1).strip()
                        if rest:
                            accommodation_lines.append(rest)
                        continue
                    if TRANSPORT_SECTION_RE.match(line):
                        active_section = "transport"
                        rest = TRANSPORT_SECTION_RE.match(line).group(1).strip()
                        if rest:
                            transport_lines.append(rest)
                        continue
                    if NOTES_SECTION_RE.match(line):
                        active_section = "notes"
                        rest = NOTES_SECTION_RE.match(line).group(1).strip()
                        if rest:
                            notes_lines.append(rest)
                        continue

                    if active_section == "overview":
                        overview_lines.append(line)
                        continue
                    if active_section == "preferences":
                        preference_lines.append(line)
                        continue
                    if active_section == "accommodation":
                        accommodation_lines.append(line)
                        continue
                    if active_section == "transport":
                        transport_lines.append(line)
                        continue
                    if active_section == "notes":
                        notes_lines.append(line)
                        continue
                    if current_day is None:
                        header_lines.append(line)
                        continue

                    schedule_text_lines.append(line)
                    if STANDALONE_TIME_RE.match(line):
                        continue

                    # 1) Timed line (range or single onward time)
                    if TIME_RANGE_RE.search(line) or SINGLE_TIME_ONWARD_RE.match(line):
                        parsed = _parse_schedule_row(
                            time_text="",
                            activity_text=line,
                            day_number=current_day,
                        )
                        if parsed:
                            raw_items.append(parsed)
                        continue

                    # 2) Bulleted or numbered activity line without explicit time
                    bullet_match = BULLET_OR_NUMBER_RE.match(line)
                    if bullet_match:
                        parsed = _parse_schedule_row(
                            time_text="",
                            activity_text=bullet_match.group(1),
                            day_number=current_day,
                        )
                        if parsed:
                            raw_items.append(parsed)
                        continue

                    # 3) Continuation description line for the previous activity on the same day
                    if raw_items and raw_items[-1].get("day_number") == current_day:
                        prev = raw_items[-1]
                        prev["description"] = f"{prev['description']} {line}".strip()
                        continue

                    # 4) Paragraph-based activity when no timed/bulleted item preceded it on this day
                    if len(line.split()) >= 2:
                        # Split on first colon or period if it reads like "Title: description"
                        colon_split = re.match(r"^([^:]{3,60}):\s+(.+)$", line)
                        if colon_split:
                            parsed = _parse_schedule_row(
                                time_text="",
                                activity_text=colon_split.group(1),
                                details_text=colon_split.group(2),
                                day_number=current_day,
                            )
                        else:
                            parsed = _parse_schedule_row(
                                time_text="",
                                activity_text=line,
                                details_text=line,
                                day_number=current_day,
                            )
                        if parsed:
                            raw_items.append(parsed)

                elif kind == "table":
                    if active_section in {"notes", "preferences"}:
                        continue
                    extracted = _extract_pdf_table_activities(payload, day_number=current_day)
                    raw_items.extend(extracted)

    if total_chars == 0:
        raise ItineraryParseError(
            "No extractable text was found in this PDF. It appears to be a scanned/image-only PDF and requires OCR.",
            status_code=400,
        )

    merged_items = _merge_subgroup_activities(raw_items)
    doc_destination = _infer_doc_destination(header_lines, destination)

    deduped: List[Dict[str, Any]] = []
    seen_keys = set()
    for item in merged_items:
        resolved_loc = _resolve_location_from_context(
            name=item["name"],
            details=item.get("description") or "",
            explicit_loc=item["location"]["name"],
            doc_destination=doc_destination,
        )
        item["location"] = {
            "name": resolved_loc,
            "latitude": item["location"].get("latitude"),
            "longitude": item["location"].get("longitude"),
        }

        key = (item.get("day_number"), item["name"].lower(), item.get("start_time"))
        if key in seen_keys:
            continue
        seen_keys.add(key)
        item["activity_id"] = f"ACT{len(deduped) + 1:03d}"
        deduped.append(item)

    groq_meta: Dict[str, Any] = {}
    if not deduped and all_text_lines:
        deduped, groq_meta = _extract_with_groq_structured("\n".join(all_text_lines), doc_destination)

    if not deduped:
        raise ItineraryParseError(
            "Could not identify scheduled itinerary activities in this PDF.",
            status_code=400,
        )

    # Build trip_metadata from extracted sections
    duration_days_match = re.search(r"(\d+)\s*[-\s]?\s*day", " ".join(header_lines[:6]), re.IGNORECASE)
    distinct_days = sorted({a["day_number"] for a in deduped if a.get("day_number")})
    duration_days = (
        int(duration_days_match.group(1))
        if duration_days_match
        else (len(distinct_days) if distinct_days else groq_meta.get("duration_days"))
    )
    date_match = re.search(r"\b(\d{4}-\d{2}-\d{2})\b", " ".join(header_lines[:10]))
    title_candidate = ""
    for hl in header_lines[:4]:
        if not re.match(r"^\s*destination\s*[:\-]", hl, re.IGNORECASE):
            title_candidate = hl
            if len(title_candidate.split()) >= 2:
                break

    trip_metadata = {
        "title": groq_meta.get("title") or title_candidate or "",
        "destination": groq_meta.get("destination") or doc_destination or "",
        "duration_days": duration_days,
        "start_date": groq_meta.get("start_date") or (date_match.group(1) if date_match else None),
        "overview": groq_meta.get("overview") or " ".join(overview_lines).strip(),
        "notes": groq_meta.get("notes") or notes_lines,
        "preferences": groq_meta.get("preferences") or preference_lines,
        "accommodation": groq_meta.get("accommodation") or accommodation_lines,
        "transport": groq_meta.get("transport") or transport_lines,
    }

    errors = validate_master_activities(deduped)
    warnings: List[str] = []
    preview = "\n".join(schedule_text_lines or all_text_lines)[:1000]
    return deduped, errors, warnings, preview, trip_metadata


def _parse_docx_bytes(raw_bytes: bytes) -> Tuple[List[Dict[str, Any]], List[str], List[str], str]:
    try:
        doc = Document(io.BytesIO(raw_bytes))
    except Exception as err:
        raise ItineraryParseError(f"Could not read Word (.docx) file: {str(err)}", status_code=400) from err

    table_rows: List[Dict[str, Any]] = []
    for table in doc.tables:
        if len(table.rows) < 2:
            continue
        headers = [cell.text.strip() for cell in table.rows[0].cells]
        if not any(headers):
            continue
        for row in table.rows[1:]:
            values = [cell.text.strip() for cell in row.cells]
            table_rows.append(dict(zip(headers, values)))

    para_lines = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
    preview = "\n".join(para_lines)[:1000]

    if table_rows:
        activities, errors, warnings = _parse_tabular_rows(table_rows)
        return activities, errors, warnings, preview or "[Extracted from Word table]"

    if not para_lines:
        raise ItineraryParseError("No text or tables found in the Word (.docx) document.", status_code=400)

    raw_items: List[Dict[str, Any]] = []
    current_day: Optional[int] = None
    for line in para_lines:
        day_match = DAY_HEADER_RE.match(line)
        if day_match:
            current_day = int(day_match.group(1))
            continue
        if IGNORED_SECTION_RE.match(line) or current_day is None:
            continue
        if TIME_RANGE_RE.search(line):
            parsed = _parse_schedule_row("", line, day_number=current_day)
            if parsed:
                raw_items.append(parsed)

    for idx, item in enumerate(raw_items, start=1):
        item["activity_id"] = f"ACT{idx:03d}"

    errors = validate_master_activities(raw_items)
    return raw_items, errors, [], preview


def parse_itinerary_document(filename: str, raw_bytes: bytes, destination: str = "") -> Dict[str, Any]:
    """
    Parse an uploaded itinerary file (.json, .csv, .pdf, .docx) into the
    standardized MasterActivity list with explicit validation errors & warnings.
    """
    ext = Path(filename or "").suffix.lower()

    if ext == ".doc":
        raise ItineraryParseError(
            "Legacy .doc binary format is not supported. Please save or export the document as .docx, .pdf, .csv, or .json.",
            status_code=415,
        )

    if ext not in SUPPORTED_EXTENSIONS:
        raise ItineraryParseError(
            f"Unsupported file format '{ext or 'unknown'}'. Supported formats: .pdf, .json, .csv, .docx.",
            status_code=415,
        )

    if not raw_bytes:
        raise ItineraryParseError("The uploaded file is empty.", status_code=400)

    preview = ""
    trip_metadata: Dict[str, Any] = {}
    if ext == ".json":
        activities, errors, warnings = _parse_json_bytes(raw_bytes)
    elif ext == ".csv":
        activities, errors, warnings = _parse_csv_bytes(raw_bytes)
    elif ext == ".pdf":
        activities, errors, warnings, preview, trip_metadata = _parse_pdf_bytes(raw_bytes, destination=destination)
    else:
        activities, errors, warnings, preview = _parse_docx_bytes(raw_bytes)

    distinct_days = sorted({a["day_number"] for a in activities if a.get("day_number")})
    day_count = len(distinct_days)
    summary = (
        f"{len(activities)} activities extracted across {day_count} day{'s' if day_count == 1 else 's'}"
        if day_count > 0
        else f"{len(activities)} activities extracted"
    )

    return {
        "filename": filename,
        "file_type": ext.lstrip("."),
        "valid": len(errors) == 0,
        "activity_count": len(activities),
        "day_count": day_count,
        "summary": summary,
        "trip_metadata": trip_metadata,
        "activities": activities,
        "validation_errors": errors,
        "warnings": warnings,
        "unparsed_lines": [],
        "extracted_text_preview": preview,
    }
