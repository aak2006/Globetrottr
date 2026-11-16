import os
import json
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
from groq import Groq
from jsonschema import Draft202012Validator

# --------------------------------
# 1. PROJECT PATHS
# --------------------------------

BASE_DIR = Path(__file__).resolve().parent

PROMPT_FILE = BASE_DIR / "prompts" / "generate_itinerary.txt"
MASTER_FILE = BASE_DIR / "sample_data" / "master_munnar_itinerary.json"
OUTPUT_FILE = BASE_DIR / "sample_data" / "generated_itineraries.json"
SCHEMA_FILE = BASE_DIR / "schemas" / "itinerary.schema.json"

MODEL_NAME = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")


# --------------------------------
# 2. LOAD GROQ CLIENT
# --------------------------------


def get_groq_client():

    load_dotenv(BASE_DIR.parent / ".env")

    api_key = (os.getenv("GROQ_API_KEY") or "").strip()

    if not api_key or api_key.startswith("your_") or "placeholder" in api_key.lower():
        raise ValueError("Groq API key not found or still set to a placeholder. Set a valid GROQ_API_KEY in .env.")

    return Groq(api_key=api_key)


# --------------------------------
# 3. GET WEATHER INFORMATION
# --------------------------------


def get_weather_context(master_itinerary):

    coordinates = []

    for day in master_itinerary.get("days", []):

        for activity in day.get("activities", []):

            location = activity.get("location") or {}

            latitude = location.get("latitude")
            longitude = location.get("longitude")

            if latitude is not None and longitude is not None:
                coordinates.append((float(latitude), float(longitude)))

    if not coordinates:
        return "Weather information unavailable. Do not assume weather conditions."

    latitude = sum(p[0] for p in coordinates) / len(coordinates)
    longitude = sum(p[1] for p in coordinates) / len(coordinates)

    try:

        from ai_ml.integrations.weather_api import get_weather

        weather = get_weather(latitude, longitude)

        current = weather["current"]
        daily = weather["daily"]

        weather_summary = {
            "location": {
                "latitude": weather["latitude"],
                "longitude": weather["longitude"],
            },
            "current_weather": {
                "time": current["time"],
                "temperature_celsius": current["temperature_2m"],
                "humidity_percent": current["relative_humidity_2m"],
                "precipitation_mm": current["precipitation"],
                "wind_speed_kmh": current["wind_speed_10m"],
            },
            "forecast": [],
        }

        for i in range(len(daily["time"])):

            weather_summary["forecast"].append(
                {
                    "date": daily["time"][i],
                    "maximum_temperature_celsius": daily["temperature_2m_max"][i],
                    "minimum_temperature_celsius": daily["temperature_2m_min"][i],
                    "rain_probability_percent": daily["precipitation_probability_max"][
                        i
                    ],
                    "weather_code": daily["weather_code"][i],
                }
            )

        return json.dumps(weather_summary, separators=(",", ":"))

    except Exception as error:

        print("WARNING: Weather data unavailable:", error)

        return (
            "Weather information is currently unavailable. "
            "Do not assume weather conditions."
        )


# --------------------------------
# 4. VALIDATE GENERATED ACTIVITIES
# --------------------------------


def validate_activity_rules(generated_data, master_itinerary):

    trip_id = master_itinerary.get("trip_id")

    if generated_data.get("trip_id") != trip_id:
        raise ValueError("Generated root trip_id does not match master trip_id.")

    master_activities = {}
    candidate_lookup = {
        c.get("activity_id"): c
        for c in (master_itinerary.get("candidate_additions") or [])
        if isinstance(c, dict) and c.get("activity_id")
    }
    preserve_all = bool((master_itinerary.get("rules") or {}).get("preserve_all_master_activities"))
    fixed_activities = []
    mandatory_activities = []

    for day in master_itinerary.get("days", []):

        day_number = day.get("day_number")

        for activity in day.get("activities", []):

            activity_id = activity.get("activity_id")

            if not activity_id:
                raise ValueError("Master activity is missing activity_id.")

            master_activities[activity_id] = {
                "day_number": day_number,
                "activity": activity,
            }

            if activity.get("is_fixed") is True:
                fixed_activities.append((day_number, activity))
            elif preserve_all or activity.get("is_optional") is False:
                mandatory_activities.append((day_number, activity))

    options = generated_data.get("options", [])
    if len(options) != 3:
        raise ValueError("Output must contain exactly three itinerary options.")

    expected_styles = {"relaxed", "balanced", "adventure"}

    actual_styles = {
        option.get("style") for option in options
    }

    if actual_styles != expected_styles:
        raise ValueError("Output must contain Relaxed, Balanced and Adventure options.")

    for option in options:

        if option.get("trip_id") != trip_id:
            raise ValueError("Generated trip_id does not match master trip_id.")

        if option.get("status") != "pending_approval":
            raise ValueError("Generated option status must be pending_approval.")

        generated_by_day_and_id = {}
        seen_day_numbers = set()
        seen_activity_ids = set()

        for day in option.get("days", []):

            day_number = day.get("day_number")

            if day_number in seen_day_numbers:
                raise ValueError(
                    f"Duplicate day_number {day_number} in {option.get('style')} itinerary."
                )
            seen_day_numbers.add(day_number)

            scheduled_slots = []

            for activity in day.get("activities", []):

                activity_id = activity.get("activity_id")

                if activity_id not in master_activities and activity_id not in candidate_lookup:
                    raise ValueError(f"Unknown activity generated: {activity_id}")

                if activity_id in seen_activity_ids:
                    raise ValueError(
                        f"Duplicate activity {activity_id} in {option.get('style')} itinerary."
                    )
                seen_activity_ids.add(activity_id)

                if activity_id in master_activities:
                    original_day = master_activities[activity_id]["day_number"]

                    if day_number != original_day:
                        raise ValueError(
                            f"Activity {activity_id} was moved from its original day."
                        )

                start_str = activity.get("start_time")
                end_str = activity.get("end_time")
                start_dt = None
                end_dt = None
                if start_str is not None:
                    try:
                        start_dt = datetime.strptime(start_str, "%H:%M")
                    except ValueError as err:
                        raise ValueError(
                            f"Invalid HH:MM start_time format for activity {activity_id}."
                        ) from err
                if end_str is not None:
                    try:
                        end_dt = datetime.strptime(end_str, "%H:%M")
                    except ValueError as err:
                        raise ValueError(
                            f"Invalid HH:MM end_time format for activity {activity_id}."
                        ) from err
                if start_dt is not None and end_dt is not None:
                    if end_dt <= start_dt:
                        raise ValueError(
                            f"End time must be after start time for activity {activity_id}."
                        )
                    scheduled_slots.append((start_dt, end_dt, activity_id))

                generated_by_day_and_id[(day_number, activity_id)] = activity

            scheduled_slots.sort(key=lambda item: item[0])
            for idx in range(1, len(scheduled_slots)):
                prev_end = scheduled_slots[idx - 1][1]
                curr_start = scheduled_slots[idx][0]
                if curr_start < prev_end:
                    raise ValueError(
                        f"Overlapping activities on day {day_number} in {option.get('style')} itinerary."
                    )

        # Check that every fixed activity is preserved and unaltered.

        for original_day, fixed_activity in fixed_activities:

            activity_id = fixed_activity["activity_id"]

            generated_activity = generated_by_day_and_id.get(
                (original_day, activity_id)
            )

            if generated_activity is None:
                raise ValueError(
                    f"Fixed activity {activity_id} is missing "
                    f"from the {option.get('style')} itinerary."
                )

            source_location = fixed_activity.get("location") or {}

            # Convert master intensity to output walking level.

            walking_level = {
                "low": "easy",
                "medium": "moderate",
                "high": "strenuous",
            }.get(
                fixed_activity.get("intensity"),
                fixed_activity.get("walking_level"),
            )

            expected_activity = {
                "activity_id": activity_id,
                "name": fixed_activity.get("name"),
                "description": fixed_activity.get("description", ""),
                "location": {
                    "name": source_location.get("name", ""),
                    "latitude": source_location.get("latitude"),
                    "longitude": source_location.get("longitude"),
                },
                "duration": fixed_activity.get(
                    "duration_minutes", fixed_activity.get("duration")
                ),
                "category": fixed_activity.get("category"),
                "is_fixed": True,
                "is_optional": False,
                "walking_level": walking_level,
                "start_time": fixed_activity.get("start_time"),
                "end_time": fixed_activity.get("end_time"),
            }

            actual_activity = {
                "activity_id": generated_activity.get("activity_id"),
                "name": generated_activity.get("name"),
                "description": generated_activity.get("description"),
                "location": generated_activity.get("location"),
                "duration": generated_activity.get("duration"),
                "category": generated_activity.get("category"),
                "is_fixed": generated_activity.get("is_fixed"),
                "is_optional": generated_activity.get("is_optional"),
                "walking_level": generated_activity.get("walking_level"),
                "start_time": generated_activity.get("start_time"),
                "end_time": generated_activity.get("end_time"),
            }

            # Compare fixed activity details.

            fields_to_check = [
                "activity_id",
                "name",
                "description",
                "location",
                "duration",
                "category",
                "is_fixed",
                "is_optional",
                "walking_level",
            ]

            for field in fields_to_check:

                if actual_activity[field] != expected_activity[field]:
                    raise ValueError(
                        f"Fixed activity {activity_id}: "
                        f"{field} was modified in "
                        f"the {option.get('style')} itinerary."
                    )

            # Preserve original timings when provided.

            for field in ["start_time", "end_time"]:

                original_time = expected_activity[field]

                if original_time is not None:

                    if actual_activity[field] != original_time:
                        raise ValueError(
                            f"Fixed activity {activity_id}: " f"{field} was modified."
                        )

        # Check that every mandatory activity (is_optional = false) is preserved.

        for original_day, mandatory_activity in mandatory_activities:

            activity_id = mandatory_activity["activity_id"]

            generated_activity = generated_by_day_and_id.get(
                (original_day, activity_id)
            )

            if generated_activity is None:
                raise ValueError(
                    f"Mandatory activity {activity_id} (is_optional=false) is missing "
                    f"from the {option.get('style')} itinerary."
                )

            if generated_activity.get("is_optional") is not False:
                raise ValueError(
                    f"Mandatory activity {activity_id} cannot be marked optional "
                    f"in the {option.get('style')} itinerary."
                )


def _parse_hhmm_mins(val):
    if not val or not isinstance(val, str):
        return None
    parts = val.strip().split(":")
    if len(parts) != 2:
        return None
    try:
        h, m = int(parts[0]), int(parts[1])
        if 0 <= h <= 23 and 0 <= m <= 59:
            return h * 60 + m
    except ValueError:
        return None
    return None


def _fmt_hhmm_mins(mins):
    return f"{mins // 60:02d}:{mins % 60:02d}"


_WALKING_LEVEL_MAP = {
    "easy": "easy",
    "low": "easy",
    "relaxed": "easy",
    "light": "easy",
    "moderate": "moderate",
    "medium": "moderate",
    "balanced": "moderate",
    "strenuous": "strenuous",
    "high": "strenuous",
    "hard": "strenuous",
    "adventure": "strenuous",
    "intense": "strenuous",
}


def _normalize_walking_level(raw_walking=None, raw_intensity=None, category=None):
    for candidate in (raw_walking, raw_intensity):
        if isinstance(candidate, str):
            mapped = _WALKING_LEVEL_MAP.get(candidate.strip().lower())
            if mapped:
                return mapped
    if isinstance(category, str):
        cat = category.strip().lower()
        if cat == "adventure":
            return "strenuous"
        if cat == "relaxation":
            return "easy"
    return "moderate"


def _normalize_hhmm(raw_time):
    if raw_time is None:
        return None
    if not isinstance(raw_time, str):
        return None
    text = raw_time.strip()
    if not text:
        return None
    mins = _parse_hhmm_mins(text)
    if mins is not None:
        return _fmt_hhmm_mins(mins)
    for fmt in ("%I:%M %p", "%I:%M%p"):
        try:
            dt = datetime.strptime(text.upper(), fmt)
            return f"{dt.hour:02d}:{dt.minute:02d}"
        except ValueError:
            continue
    return None


def _strip_json_fences(raw_text):
    text = (raw_text or "").strip()
    if text.startswith("```"):
        parts = text.split("\n", 1)
        text = parts[1] if len(parts) > 1 else ""
        text = text.rsplit("```", 1)[0].strip()
    return text


def _find_open_slot(day_activities, duration_mins):
    intervals = []
    for a in day_activities:
        s = _parse_hhmm_mins(a.get("start_time"))
        e = _parse_hhmm_mins(a.get("end_time"))
        if s is not None and e is not None and e > s:
            intervals.append((s, e))
        elif s is not None:
            dur = a.get("duration") if isinstance(a.get("duration"), int) and a.get("duration") > 0 else 60
            intervals.append((s, min(23 * 60 + 59, s + dur)))
    intervals.sort()

    candidate_start = 9 * 60 + 30  # 09:30 default
    for s, e in intervals:
        if candidate_start + duration_mins <= s:
            return _fmt_hhmm_mins(candidate_start), _fmt_hhmm_mins(candidate_start + duration_mins)
        candidate_start = max(candidate_start, e + 15)

    if candidate_start + duration_mins <= 21 * 60:
        return _fmt_hhmm_mins(candidate_start), _fmt_hhmm_mins(candidate_start + duration_mins)
    return None, None


def _ensure_distinct_style_options(generated_data, master_itinerary):
    """
    Guarantee that Relaxed, Balanced, and Adventure options preserve 100% of
    original master activities and differ by adding style-specific verified
    candidate_additions into non-overlapping slots.
    """
    options = generated_data.get("options") or []
    by_style = {opt.get("style"): opt for opt in options if isinstance(opt, dict)}
    if set(by_style.keys()) != {"relaxed", "balanced", "adventure"}:
        return

    candidates = [
        c for c in (master_itinerary.get("candidate_additions") or [])
        if isinstance(c, dict) and c.get("activity_id")
    ]
    if not candidates:
        return

    by_hint = {"relaxed": [], "balanced": [], "adventure": []}
    for c in candidates:
        hint = c.get("style_hint")
        if hint in by_hint:
            by_hint[hint].append(c)

    for style in ("relaxed", "balanced", "adventure"):
        opt = by_style[style]
        days = [d for d in (opt.get("days") or []) if isinstance(d, dict)]
        if not days:
            continue

        present_ids = {
            a.get("activity_id")
            for d in days
            for a in (d.get("activities") or [])
            if isinstance(a, dict)
        }
        style_candidates = by_hint.get(style) or []
        already_has_style_addition = any(
            c.get("activity_id") in present_ids for c in style_candidates
        )
        if already_has_style_addition:
            continue

        # Target additions count by pace: Relaxed=1-2 gentle stops, Balanced=2, Adventure=2-3
        max_to_add = 1 if style == "relaxed" else 2
        if len(style_candidates) >= 2 and style == "adventure":
            max_to_add = min(3, len(style_candidates))

        added = 0
        # Prefer days with fewer activities first so schedule stays realistic
        ordered_days = sorted(days, key=lambda d: len(d.get("activities") or []))
        for cand in style_candidates:
            if added >= max_to_add:
                break
            cid = cand.get("activity_id")
            if cid in present_ids:
                continue
            dur = cand.get("duration_minutes", 75) or 75
            placed = False
            for d in ordered_days:
                acts = d.setdefault("activities", [])
                start_str, end_str = _find_open_slot(acts, dur)
                if start_str and end_str:
                    c_loc = cand.get("location") or {}
                    acts.append({
                        "activity_id": cid,
                        "name": cand.get("name", ""),
                        "description": cand.get("description", ""),
                        "location": {
                            "name": c_loc.get("name", ""),
                            "latitude": c_loc.get("latitude"),
                            "longitude": c_loc.get("longitude"),
                        },
                        "duration": dur,
                        "category": cand.get("category", "sightseeing"),
                        "is_fixed": False,
                        "is_optional": True,
                        "walking_level": _normalize_walking_level(
                            cand.get("walking_level"),
                            cand.get("intensity"),
                            cand.get("category"),
                        ),
                        "start_time": start_str,
                        "end_time": end_str,
                    })
                    present_ids.add(cid)
                    added += 1
                    placed = True
                    break
            if not placed:
                # If no timed gap fit before 21:00, append untimed on the lightest day
                lightest = ordered_days[0]
                c_loc = cand.get("location") or {}
                lightest.setdefault("activities", []).append({
                    "activity_id": cid,
                    "name": cand.get("name", ""),
                    "description": cand.get("description", ""),
                    "location": {
                        "name": c_loc.get("name", ""),
                        "latitude": c_loc.get("latitude"),
                        "longitude": c_loc.get("longitude"),
                    },
                    "duration": dur,
                    "category": cand.get("category", "sightseeing"),
                    "is_fixed": False,
                    "is_optional": True,
                    "walking_level": cand.get("walking_level", "moderate"),
                    "start_time": None,
                    "end_time": None,
                })
                present_ids.add(cid)
                added += 1


# --------------------------------
# 5. GENERATE ITINERARIES
# --------------------------------


def generate_itineraries(master_data=None, weather_context=None, save_output=False):

    required_files = [PROMPT_FILE, SCHEMA_FILE]

    for file_path in required_files:

        if not file_path.exists():
            raise FileNotFoundError(f"Required file not found: {file_path}")

    # Load master itinerary.

    if master_data is None:

        if not MASTER_FILE.exists():
            raise FileNotFoundError(f"Required file not found: {MASTER_FILE}")

        with open(MASTER_FILE, "r", encoding="utf-8") as file:
            master_itinerary = json.load(file)

    else:

        if not isinstance(master_data, dict):
            raise TypeError("master_data must be a Python dictionary.")

        master_itinerary = master_data

    if not master_itinerary.get("trip_id"):
        raise ValueError("Master itinerary must contain trip_id.")

    if not isinstance(master_itinerary.get("days"), list):
        raise ValueError("Master itinerary must contain a days list.")

    # Load prompt.

    with open(PROMPT_FILE, "r", encoding="utf-8") as file:
        prompt = file.read()

    # Load schema.

    with open(SCHEMA_FILE, "r", encoding="utf-8") as file:
        schema = json.load(file)

    # Convert master data to slim compact JSON to fit within Groq TPM limits.
    slim_master = {
        "trip_id": master_itinerary.get("trip_id"),
        "destination": master_itinerary.get("destination"),
        "duration_days": master_itinerary.get("duration_days"),
        "days": [
            {
                "day_number": d.get("day_number"),
                "activities": [
                    {
                        k: v
                        for k, v in {
                            "activity_id": a.get("activity_id"),
                            "name": a.get("name"),
                            "duration_minutes": a.get("duration_minutes", a.get("duration")),
                            "category": a.get("category"),
                            "intensity": a.get("intensity"),
                            "is_fixed": a.get("is_fixed", False),
                            "start_time": a.get("start_time"),
                            "end_time": a.get("end_time"),
                        }.items()
                        if v is not None and v != ""
                    }
                    for a in d.get("activities", [])
                ],
            }
            for d in master_itinerary.get("days", [])
        ],
        "candidate_additions": [
            {
                "activity_id": c.get("activity_id"),
                "style_hint": c.get("style_hint"),
                "name": c.get("name"),
                "duration_minutes": c.get("duration_minutes", 75),
                "category": c.get("category", "sightseeing"),
                "walking_level": _normalize_walking_level(
                    c.get("walking_level"),
                    c.get("intensity"),
                    c.get("category"),
                ),
                "is_fixed": False,
                "is_optional": True,
            }
            for c in (master_itinerary.get("candidate_additions") or [])[:6]
        ],
    }
    master_json = json.dumps(slim_master, separators=(",", ":"))

    # Fetch weather.

    if weather_context is None:

        print("Fetching destination weather...")

        weather_context = get_weather_context(master_itinerary)

    # Prepare prompt.

    final_prompt = prompt.replace("{{MASTER_ITINERARY}}", master_json)

    final_prompt = final_prompt.replace("{{WEATHER_CONTEXT}}", weather_context)
    final_prompt += (
        "\n\nTOKEN-SAVING & SCHEMA RULE: To keep JSON compact, set each activity's \"description\" to \"\" "
        "and omit \"location\" coordinates (the backend hydrates exact descriptions and locations by activity_id). "
        "HOWEVER, EVERY activity in ALL 3 options (\"relaxed\", \"balanced\", \"adventure\") across ALL days MUST "
        "explicitly include ALL of these required fields: activity_id, name, description, duration, category, "
        "is_fixed (boolean), is_optional (boolean), walking_level (\"easy\"|\"moderate\"|\"strenuous\"), "
        "start_time (\"HH:MM\" or null), and end_time (\"HH:MM\" or null)."
    )

    # Call Groq (with a single controlled retry if Groq returns malformed/truncated JSON).

    print("Sending itinerary request to Groq...")

    client = get_groq_client()
    generated_data = None
    last_json_error = None

    for attempt in range(2):
        messages = [{"role": "user", "content": final_prompt}]
        if attempt == 1:
            messages.append({
                "role": "user",
                "content": (
                    "Your previous response failed JSON validation. Return ONLY a complete, valid JSON object "
                    "matching the schema for all three options (relaxed, balanced, adventure) with every "
                    "required activity field present."
                ),
            })
        create_kwargs = {
            "model": MODEL_NAME,
            "messages": messages,
            "temperature": 0.45 if attempt == 0 else 0.2,
            "max_completion_tokens": 5500 if attempt == 0 else 6500,
            "reasoning_effort": "low",
        }
        if attempt == 0:
            create_kwargs["response_format"] = {"type": "json_object"}
        try:
            response = client.chat.completions.create(**create_kwargs)
        except Exception as err:
            # Retry once without strict json_object mode if Groq returned 400 json_validate_failed
            if attempt == 0 and "json_validate_failed" in str(err).lower():
                last_json_error = err
                continue
            raise
        result = _strip_json_fences(response.choices[0].message.content)
        try:
            generated_data = json.loads(result)
            break
        except json.JSONDecodeError as error:
            last_json_error = error

    if generated_data is None:
        raise ValueError(f"Groq returned invalid JSON: {last_json_error}") from last_json_error

    # Hydrate exact master & candidate fields by activity_id
    master_lookup = {}
    master_day_by_id = {}
    for m_day in master_itinerary.get("days", []):
        dn = m_day.get("day_number")
        for m_act in m_day.get("activities", []):
            if m_act.get("activity_id"):
                master_lookup[m_act["activity_id"]] = m_act
                master_day_by_id[m_act["activity_id"]] = dn

    candidate_lookup = {
        c.get("activity_id"): c
        for c in (master_itinerary.get("candidate_additions") or [])
        if isinstance(c, dict) and c.get("activity_id")
    }
    preserve_all_master = bool(
        (master_itinerary.get("rules") or {}).get("preserve_all_master_activities")
    )

    for opt in generated_data.get("options") or []:
        if not isinstance(opt, dict):
            continue
        seen_in_option = set()
        for g_day in opt.get("days") or []:
            if not isinstance(g_day, dict):
                continue
            deduped_activities = []
            for g_act in g_day.get("activities") or []:
                if not isinstance(g_act, dict):
                    continue
                aid = g_act.get("activity_id")
                if aid:
                    # Drop duplicates within the same option or master activities placed on wrong day
                    if aid in seen_in_option:
                        continue
                    if aid in master_day_by_id and g_day.get("day_number") != master_day_by_id[aid]:
                        continue
                    seen_in_option.add(aid)
                deduped_activities.append(g_act)
            g_day["activities"] = deduped_activities
            for g_act in g_day["activities"]:
                if not isinstance(g_act, dict):
                    continue
                aid = g_act.get("activity_id")
                m_act = master_lookup.get(aid) or candidate_lookup.get(aid)
                if m_act:
                    m_loc = m_act.get("location") or {}
                    g_act["name"] = m_act.get("name", g_act.get("name", ""))
                    if not g_act.get("description"):
                        g_act["description"] = m_act.get("description", "")
                    g_act["location"] = {
                        "name": m_loc.get("name", ""),
                        "latitude": m_loc.get("latitude"),
                        "longitude": m_loc.get("longitude"),
                    }
                    g_act["category"] = m_act.get("category", g_act.get("category", "sightseeing"))

                    is_fixed = bool(m_act.get("is_fixed", False)) if aid in master_lookup else False
                    g_act["is_fixed"] = is_fixed
                    if is_fixed:
                        g_act["is_optional"] = False
                        g_act["duration"] = m_act.get(
                            "duration_minutes",
                            m_act.get("duration", g_act.get("duration", 60)),
                        ) or 60
                        g_act["start_time"] = _normalize_hhmm(
                            m_act.get("start_time", g_act.get("start_time"))
                        )
                        g_act["end_time"] = _normalize_hhmm(
                            m_act.get("end_time", g_act.get("end_time"))
                        )
                    else:
                        if aid in master_lookup and (preserve_all_master or not m_act.get("is_optional", False)):
                            g_act["is_optional"] = False
                        elif "is_optional" not in g_act or not isinstance(g_act.get("is_optional"), bool):
                            g_act["is_optional"] = bool(m_act.get("is_optional", aid in candidate_lookup))

                        if not isinstance(g_act.get("duration"), int) or g_act.get("duration", 0) < 1:
                            g_act["duration"] = m_act.get("duration_minutes", m_act.get("duration")) or 60

                        start_norm = _normalize_hhmm(g_act.get("start_time")) or _normalize_hhmm(m_act.get("start_time"))
                        end_norm = _normalize_hhmm(g_act.get("end_time")) or _normalize_hhmm(m_act.get("end_time"))
                        if start_norm and not end_norm:
                            start_mins = _parse_hhmm_mins(start_norm)
                            if start_mins is not None:
                                end_norm = _fmt_hhmm_mins(min(23 * 60 + 59, start_mins + g_act["duration"]))
                        g_act["start_time"] = start_norm
                        g_act["end_time"] = end_norm

                    g_act["walking_level"] = (
                        _normalize_walking_level(
                            m_act.get("walking_level"),
                            m_act.get("intensity"),
                            g_act.get("category"),
                        )
                        if is_fixed
                        else _normalize_walking_level(
                            g_act.get("walking_level") or m_act.get("walking_level"),
                            m_act.get("intensity"),
                            g_act.get("category"),
                        )
                    )
                else:
                    # Unknown activity will still be caught by validate_activity_rules,
                    # but ensure required shape keys exist if schema validation runs first.
                    g_act.setdefault("description", "")
                    g_act["is_fixed"] = bool(g_act.get("is_fixed", False))
                    g_act["is_optional"] = False if g_act["is_fixed"] else bool(g_act.get("is_optional", True))
                    g_act["walking_level"] = _normalize_walking_level(
                        g_act.get("walking_level"),
                        None,
                        g_act.get("category"),
                    )
                    g_act["start_time"] = _normalize_hhmm(g_act.get("start_time"))
                    g_act["end_time"] = _normalize_hhmm(g_act.get("end_time"))

        # Ensure every fixed, mandatory, or (when preserve_all_master) original master activity
        # is present on its original day.
        present_ids = {
            a.get("activity_id")
            for d in (opt.get("days") or [])
            for a in (d.get("activities") or [])
            if isinstance(a, dict)
        }
        days_by_num = {d.get("day_number"): d for d in (opt.get("days") or []) if isinstance(d, dict)}
        for m_day in master_itinerary.get("days", []):
            dn = m_day.get("day_number")
            for m_act in m_day.get("activities", []):
                aid = m_act.get("activity_id")
                must_keep = preserve_all_master or m_act.get("is_fixed") or not m_act.get("is_optional", False)
                if must_keep and aid and aid not in present_ids:
                    if dn not in days_by_num:
                        new_day = {"day_number": dn, "activities": []}
                        opt.setdefault("days", []).append(new_day)
                        days_by_num[dn] = new_day
                    m_loc = m_act.get("location") or {}
                    days_by_num[dn].setdefault("activities", []).append({
                        "activity_id": aid,
                        "name": m_act.get("name", ""),
                        "description": m_act.get("description", ""),
                        "location": {
                            "name": m_loc.get("name", ""),
                            "latitude": m_loc.get("latitude"),
                            "longitude": m_loc.get("longitude"),
                        },
                        "duration": m_act.get("duration_minutes", m_act.get("duration")) or 60,
                        "category": m_act.get("category", "sightseeing"),
                        "is_fixed": bool(m_act.get("is_fixed", False)),
                        "is_optional": False,
                        "walking_level": {
                            "low": "easy",
                            "medium": "moderate",
                            "high": "strenuous",
                        }.get(m_act.get("intensity"), "moderate"),
                        "start_time": m_act.get("start_time"),
                        "end_time": m_act.get("end_time"),
                    })

    _ensure_distinct_style_options(generated_data, master_itinerary)

    # Validate JSON schema.

    validator = Draft202012Validator(schema)

    errors = sorted(
        validator.iter_errors(generated_data), key=lambda error: list(error.path)
    )

    if errors:

        error_messages = [f"{list(error.path)}: {error.message}" for error in errors]

        raise ValueError(
            "Generated itinerary failed validation:\n" + "\n".join(error_messages)
        )

    # Validate master activity rules.

    validate_activity_rules(generated_data, master_itinerary)

    print("SUCCESS: Schema and master-activity validation passed!")

    # Save output only when requested.

    if save_output:

        OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)

        with open(OUTPUT_FILE, "w", encoding="utf-8") as file:

            json.dump(generated_data, file, indent=4)

        print("SUCCESS: Itineraries generated!")
        print(f"Output saved to: {OUTPUT_FILE}")

    return generated_data


# --------------------------------
# 6. RUN AS A STANDALONE SCRIPT
# --------------------------------

if __name__ == "__main__":

    generate_itineraries(save_output=True)
