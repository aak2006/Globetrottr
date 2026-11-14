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

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise ValueError("Groq API key not found. Check your .env file.")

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
            elif activity.get("is_optional") is False:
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

                if activity_id not in master_activities:
                    raise ValueError(f"Unknown activity generated: {activity_id}")

                if activity_id in seen_activity_ids:
                    raise ValueError(
                        f"Duplicate activity {activity_id} in {option.get('style')} itinerary."
                    )
                seen_activity_ids.add(activity_id)

                original_day = master_activities[activity_id]["day_number"]

                if day_number != original_day:
                    raise ValueError(
                        f"Activity {activity_id} was moved from its original day."
                    )

                start_str = activity.get("start_time")
                end_str = activity.get("end_time")
                if (start_str is None) != (end_str is None):
                    raise ValueError(
                        f"Both start_time and end_time must be provided or both null for {activity_id}."
                    )
                if start_str is not None and end_str is not None:
                    try:
                        start_dt = datetime.strptime(start_str, "%H:%M")
                        end_dt = datetime.strptime(end_str, "%H:%M")
                    except ValueError as err:
                        raise ValueError(
                            f"Invalid HH:MM time format for activity {activity_id}."
                        ) from err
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

    # Convert master data to compact JSON to reduce input tokens.

    master_json = json.dumps(master_itinerary, separators=(",", ":"))

    # Fetch weather.

    if weather_context is None:

        print("Fetching destination weather...")

        weather_context = get_weather_context(master_itinerary)

    # Prepare prompt.

    final_prompt = prompt.replace("{{MASTER_ITINERARY}}", master_json)

    final_prompt = final_prompt.replace("{{WEATHER_CONTEXT}}", weather_context)

    # Call Groq.

    print("Sending itinerary request to Groq...")

    client = get_groq_client()

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": final_prompt}],
        temperature=0.2,
        max_completion_tokens=8000,
    )

    result = response.choices[0].message.content.strip()

    # Remove Markdown code fences.

    if result.startswith("```"):

        result = result.split("\n", 1)[1]
        result = result.rsplit("```", 1)[0].strip()

    # Convert response to JSON.

    try:

        generated_data = json.loads(result)

    except json.JSONDecodeError as error:

        raise ValueError(f"Groq returned invalid JSON: {error}") from error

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
