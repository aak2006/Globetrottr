import json
from pathlib import Path
from datetime import datetime
from jsonschema import Draft202012Validator

# Project paths
BASE_DIR = Path(__file__).resolve().parents[2]

SCHEMA_FILE = BASE_DIR / "ai_ml" / "schemas" / "itinerary.schema.json"
SAMPLE_FILE = BASE_DIR / "ai_ml" / "sample_data" / "sample_munnar_itinerary.json"
MASTER_FILE = BASE_DIR / "ai_ml" / "sample_data" / "master_munnar_itinerary.json"


def load_json(file_path):
    """Load JSON data from a file."""
    with open(file_path, "r", encoding="utf-8") as file:
        return json.load(file)


def validate_schema(data, schema):
    """Check whether the response follows the JSON schema."""
    validator = Draft202012Validator(schema)
    errors = sorted(validator.iter_errors(data), key=lambda e: list(e.path))

    if errors:
        for error in errors:
            location = ".".join(str(part) for part in error.path)
            print(f"Schema error at {location or 'root'}: {error.message}")
        raise ValueError("JSON schema validation failed.")

    print("PASS: JSON schema validation")


def validate_option_ids(options):
    """Check that every option has a unique ID."""
    ids = [option["id"] for option in options]

    if len(ids) != len(set(ids)):
        raise ValueError("Duplicate itinerary option IDs found.")

    print("PASS: Unique option IDs")


def validate_trip_ids(data):
    """Check that all options belong to the same trip."""
    trip_id = data["trip_id"]

    for option in data["options"]:
        if option["trip_id"] != trip_id:
            raise ValueError(f"Trip ID mismatch in option {option['id']}.")

    print("PASS: Trip IDs are consistent")


def validate_days_and_activities(options):
    """Check day numbers, activity IDs and durations."""

    for option in options:
        option_id = option["id"]
        day_numbers = set()
        activity_ids = set()

        for day in option["days"]:

            day_number = day["day_number"]

            if day_number in day_numbers:
                raise ValueError(f"Duplicate day {day_number} in {option_id}.")

            day_numbers.add(day_number)

            for activity in day["activities"]:

                activity_id = activity["activity_id"]

                if activity_id in activity_ids:
                    raise ValueError(
                        f"Duplicate activity ID {activity_id} " f"in {option_id}."
                    )

                activity_ids.add(activity_id)

                if activity["duration"] <= 0:
                    raise ValueError(f"Invalid duration for {activity_id}.")

    print("PASS: Day numbers and activity IDs")


def validate_schedule(options):
    """Check activity times and prevent overlapping schedules."""

    for option in options:
        for day in option["days"]:

            scheduled_activities = []

            for activity in day["activities"]:

                start = activity.get("start_time")
                end = activity.get("end_time")

                # Both times must be supplied, or both must be null.
                if (start is None) != (end is None):
                    raise ValueError(
                        f"Both start_time and end_time must be "
                        f"provided together for {activity['activity_id']}."
                    )

                if start is None:
                    continue

                try:
                    start_time = datetime.strptime(start, "%H:%M")
                    end_time = datetime.strptime(end, "%H:%M")
                except ValueError:
                    raise ValueError(
                        f"Invalid time format for {activity['activity_id']}."
                    )

                if end_time <= start_time:
                    raise ValueError(
                        f"End time must be after start time for "
                        f"{activity['activity_id']}."
                    )

                scheduled_activities.append(
                    (start_time, end_time, activity["activity_id"])
                )

            scheduled_activities.sort(key=lambda item: item[0])

            for i in range(1, len(scheduled_activities)):
                previous_end = scheduled_activities[i - 1][1]
                current_start = scheduled_activities[i][0]

                if current_start < previous_end:
                    raise ValueError(
                        f"Overlapping activities in option "
                        f"{option['id']}, day {day['day_number']}."
                    )

    print("PASS: Activity schedules do not overlap")


def validate_master_itinerary(options, master):
    """
    Check that generated activities exist in the master itinerary
    and that all fixed activities are preserved.
    """

    master_activities = {}
    fixed_activities = {}

    for day in master["days"]:
        day_number = day["day_number"]

        for activity in day["activities"]:
            activity_id = activity["activity_id"]

            master_activities[activity_id] = {
                "day_number": day_number,
                "activity": activity,
            }

            if activity.get("is_fixed", False):
                fixed_activities[activity_id] = {
                    "day_number": day_number,
                    "activity": activity,
                }

    for option in options:

        generated_activities = {}

        for day in option["days"]:
            for activity in day["activities"]:
                activity_id = activity["activity_id"]

                if activity_id not in master_activities:
                    raise ValueError(
                        f"Unknown activity {activity_id} " f"in option {option['id']}."
                    )

                generated_activities[activity_id] = {
                    "day_number": day["day_number"],
                    "activity": activity,
                }

        for activity_id, master_info in fixed_activities.items():

            if activity_id not in generated_activities:
                raise ValueError(
                    f"Fixed activity {activity_id} is missing "
                    f"from option {option['id']}."
                )

            generated_info = generated_activities[activity_id]

            if generated_info["day_number"] != master_info["day_number"]:
                raise ValueError(
                    f"Fixed activity {activity_id} was moved "
                    f"to another day in option {option['id']}."
                )

            for field in ["name", "description", "location", "duration", "category"]:
                if generated_info["activity"].get(field) != master_info["activity"].get(
                    field
                ):
                    raise ValueError(
                        f"Fixed activity {activity_id} has " f"modified field: {field}."
                    )

            if generated_info["activity"].get("start_time") != master_info[
                "activity"
            ].get("start_time") or generated_info["activity"].get(
                "end_time"
            ) != master_info[
                "activity"
            ].get(
                "end_time"
            ):
                raise ValueError(f"Fixed activity {activity_id} has changed times.")

    print("PASS: Master activity and fixed activity checks")


def main():

    print("\nStarting itinerary validation...\n")

    try:
        schema = load_json(SCHEMA_FILE)
        data = load_json(SAMPLE_FILE)

        validate_schema(data, schema)

        options = data["options"]

        validate_option_ids(options)
        validate_trip_ids(data)
        validate_days_and_activities(options)
        validate_schedule(options)

        if MASTER_FILE.exists():
            master = load_json(MASTER_FILE)
            validate_master_itinerary(options, master)
        else:
            print(
                "PENDING: Master itinerary checks skipped. "
                "Actual company master data has not been added yet."
            )

        print("\nSUCCESS: All available validation checks passed!")

    except (ValueError, KeyError, TypeError, json.JSONDecodeError) as error:
        print(f"\nVALIDATION FAILED: {error}")

    except FileNotFoundError as error:
        print(f"\nFILE NOT FOUND: {error}")

    except Exception as error:
        print(f"\nUNEXPECTED ERROR: {error}")


if __name__ == "__main__":
    main()
