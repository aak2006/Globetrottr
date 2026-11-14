
import json
import os
import re
import time
from pathlib import Path
from statistics import mean

from dotenv import load_dotenv
from groq import Groq


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

ROOT_DIR = Path(__file__).resolve().parent.parent

DATA_FILE = ROOT_DIR / "data" / "master_itinerary.json"
RESULTS_FILE = ROOT_DIR / "docs" / "benchmark_results.json"

MODELS = [
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
]

RUNS_PER_MODEL = 5
TEMPERATURE = 0.2
MAX_COMPLETION_TOKENS = 6000

EXPECTED_STYLES = {"relaxed", "balanced", "adventure"}


# --------------------------------------------------
# PROMPT
# --------------------------------------------------

SYSTEM_PROMPT = """
You are an itinerary generation assistant for a group travel company.

Your task is to generate exactly THREE itinerary options:
1. relaxed
2. balanced
3. adventure

STRICT RULES:

- Use ONLY activities present in the supplied master itinerary.
- Never invent new activity IDs or activities.
- Every activity ID must belong to the same original day.
- Fixed activities MUST appear in every option.
- Fixed activities MUST retain their original day, start time,
  and duration.
- Flexible activities may be rescheduled within their original day.
- Optional activities may be included or omitted.
- Never change an activity's duration.
- Do not schedule two activities at overlapping times.
- Each option should have a meaningfully different schedule.
- Do not add explanations outside the JSON.

Return one valid JSON object in this exact structure:

{
  "options": [
    {
      "style": "relaxed",
      "days": [
        {
          "day_number": 1,
          "activities": [
            {
              "id": "M001",
              "start_time": "09:00",
              "duration_minutes": 90
            }
          ]
        }
      ]
    },
    {
      "style": "balanced",
      "days": []
    },
    {
      "style": "adventure",
      "days": []
    }
  ]
}

Return JSON only.
"""


# --------------------------------------------------
# LOAD AND CHECK MASTER ITINERARY
# --------------------------------------------------

def load_master_itinerary():
    if not DATA_FILE.exists():
        raise FileNotFoundError(
            f"Master itinerary not found: {DATA_FILE}"
        )

    if DATA_FILE.stat().st_size == 0:
        raise ValueError(
            "master_itinerary.json is empty."
        )

    with open(DATA_FILE, "r", encoding="utf-8") as file:
        master = json.load(file)

    if not isinstance(master, dict):
        raise ValueError("Master itinerary must be a JSON object.")

    if not isinstance(master.get("days"), list):
        raise ValueError("Master itinerary must contain a days list.")

    return master


# --------------------------------------------------
# TIME VALIDATION
# --------------------------------------------------

def time_to_minutes(value):
    """
    Accept only valid 24-hour HH:MM values.
    Returns the time as minutes after midnight.
    """

    if not isinstance(value, str):
        raise ValueError("Time must be a string.")

    if not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", value):
        raise ValueError(f"Invalid time format: {value}")

    hour, minute = map(int, value.split(":"))
    return hour * 60 + minute


# --------------------------------------------------
# BUILD SOURCE ACTIVITY LOOKUP
# --------------------------------------------------

def build_source_lookup(master):
    source = {}

    for day in master["days"]:
        day_number = day.get("day_number")

        for activity in day.get("activities", []):
            activity_id = activity.get("id")

            if not activity_id:
                raise ValueError(
                    "A master activity is missing its ID."
                )

            if activity_id in source:
                raise ValueError(
                    f"Duplicate activity ID in master: {activity_id}"
                )

            source[activity_id] = {
                "day_number": day_number,
                "activity": activity,
            }

    return source


# --------------------------------------------------
# VALIDATE ONE GENERATED OPTION
# --------------------------------------------------

def validate_option(option, expected_style, source):
    errors = []

    if not isinstance(option, dict):
        return [f"{expected_style}: option is not an object."]

    if option.get("style") != expected_style:
        errors.append(
            f"Expected style '{expected_style}', "
            f"got '{option.get('style')}'."
        )

    days = option.get("days")

    if not isinstance(days, list):
        return errors + ["'days' must be a list."]

    seen_ids = set()
    scheduled_intervals = []
    fixed_ids_found = set()
    option_signature = []

    for day in days:
        if not isinstance(day, dict):
            errors.append("A day entry is not an object.")
            continue

        day_number = day.get("day_number")
        activities = day.get("activities")

        if not isinstance(activities, list):
            errors.append(
                f"Day {day_number}: activities must be a list."
            )
            continue

        for activity in activities:
            if not isinstance(activity, dict):
                errors.append("An activity entry is not an object.")
                continue

            activity_id = activity.get("id")

            if activity_id not in source:
                errors.append(
                    f"Unknown activity ID: {activity_id}"
                )
                continue

            if activity_id in seen_ids:
                errors.append(
                    f"Duplicate activity ID: {activity_id}"
                )
                continue

            seen_ids.add(activity_id)

            original = source[activity_id]["activity"]
            original_day = source[activity_id]["day_number"]

            # Activity must stay on its original day.
            if day_number != original_day:
                errors.append(
                    f"{activity_id}: moved from original day "
                    f"{original_day} to day {day_number}."
                )

            # Duration must remain unchanged.
            duration = activity.get("duration_minutes")

            if duration != original.get("duration_minutes"):
                errors.append(
                    f"{activity_id}: duration changed."
                )

            # Validate start time.
            try:
                start = time_to_minutes(activity.get("start_time"))
            except (ValueError, TypeError) as error:
                errors.append(
                    f"{activity_id}: {error}"
                )
                continue

            if not isinstance(duration, int) or isinstance(duration, bool) or duration <= 0:
                errors.append(
                    f"{activity_id}: invalid duration."
                )
                continue

            end = start + duration

            scheduled_intervals.append(
                (day_number, start, end, activity_id)
            )

            option_signature.append(
                (day_number, activity_id, start, duration)
            )

            # Fixed activities must retain their original schedule.
            if original.get("type") == "fixed":
                fixed_ids_found.add(activity_id)

                if activity.get("start_time") != original.get("start_time"):
                    errors.append(
                        f"{activity_id}: fixed activity start time changed."
                    )

                if duration != original.get("duration_minutes"):
                    errors.append(
                        f"{activity_id}: fixed activity duration changed."
                    )

    # Every fixed activity must be present.
    for activity_id, details in source.items():
        if details["activity"].get("type") == "fixed":
            if activity_id not in fixed_ids_found:
                errors.append(
                    f"Missing fixed activity: {activity_id}"
                )

    # Check for overlapping activities.
    scheduled_intervals.sort(key=lambda item: (item[0], item[1]))

    for index in range(1, len(scheduled_intervals)):
        previous = scheduled_intervals[index - 1]
        current = scheduled_intervals[index]

        if previous[0] == current[0] and current[1] < previous[2]:
            errors.append(
                f"Overlap between {previous[3]} and {current[3]}."
            )

    return errors, tuple(sorted(option_signature))


# --------------------------------------------------
# VALIDATE COMPLETE MODEL RESPONSE
# --------------------------------------------------

def validate_response(data, source):
    errors = []

    if not isinstance(data, dict):
        return ["Response must be a JSON object."]

    options = data.get("options")

    if not isinstance(options, list):
        return ["Response must contain an options list."]

    if len(options) != 3:
        errors.append(
            f"Expected exactly 3 options, received {len(options)}."
        )
        return errors

    styles = [option.get("style") if isinstance(option, dict) else None
              for option in options]

    if set(styles) != EXPECTED_STYLES or len(set(styles)) != 3:
        errors.append(
            "Options must contain exactly relaxed, balanced, and adventure."
        )

    signatures = []

    for expected_style in ("relaxed", "balanced", "adventure"):
        matching = [
            option for option in options
            if isinstance(option, dict)
            and option.get("style") == expected_style
        ]

        if not matching:
            continue

        option_errors, signature = validate_option(
            matching[0], expected_style, source
        )

        errors.extend(
            [f"{expected_style}: {error}" for error in option_errors]
        )

        signatures.append(signature)

    if len(signatures) == 3 and len(set(signatures)) != 3:
        errors.append(
            "The three itinerary options are not meaningfully different."
        )

    return errors


# --------------------------------------------------
# CLASSIFY API ERRORS
# --------------------------------------------------

def classify_api_error(error):
    message = str(error)

    if "json_validate_failed" in message or "Failed to generate JSON" in message:
        return "PROVIDER JSON REJECTION"

    if "rate_limit" in message.lower() or "429" in message:
        return "RATE LIMIT"

    if "authentication" in message.lower() or "401" in message:
        return "AUTHENTICATION ERROR"

    return "API ERROR"


# --------------------------------------------------
# RUN BENCHMARK
# --------------------------------------------------

def main():
    load_dotenv(ROOT_DIR / ".env")

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise ValueError(
            "GROQ_API_KEY not found. Check your .env file."
        )

    master = load_master_itinerary()
    source = build_source_lookup(master)

    client = Groq(api_key=api_key)

    all_results = {}

    for model in MODELS:
        print(f"\nTesting {model}...")

        model_results = []
        successful_latencies = []

        for run_number in range(1, RUNS_PER_MODEL + 1):
            start_time = time.perf_counter()

            result = {
                "run": run_number,
                "status": None,
                "latency_seconds": None,
                "errors": [],
            }

            try:
                response = client.chat.completions.create(
                    model=model,
                    messages=[
                        {
                            "role": "system",
                            "content": SYSTEM_PROMPT,
                        },
                        {
                            "role": "user",
                            "content": (
                                "Generate the three itinerary options "
                                "using this master itinerary:\n"
                                + json.dumps(master, ensure_ascii=False)
                            ),
                        },
                    ],
                    temperature=TEMPERATURE,
                    max_completion_tokens=MAX_COMPLETION_TOKENS,
                    response_format={"type": "json_object"},
                )

                latency = time.perf_counter() - start_time
                result["latency_seconds"] = round(latency, 2)

                content = response.choices[0].message.content

                try:
                    generated_data = json.loads(content)
                except (json.JSONDecodeError, TypeError) as error:
                    result["status"] = "INVALID JSON"
                    result["errors"] = [str(error)]
                    print(
                        f" Run {run_number}: INVALID JSON "
                        f"({latency:.2f}s)"
                    )
                    model_results.append(result)
                    continue

                validation_errors = validate_response(
                    generated_data, source
                )

                if validation_errors:
                    result["status"] = "RULE FAILURE"
                    result["errors"] = validation_errors

                    print(
                        f" Run {run_number}: RULE FAILURE "
                        f"({latency:.2f}s)"
                    )

                else:
                    result["status"] = "PASS"
                    successful_latencies.append(latency)

                    print(
                        f" Run {run_number}: PASS "
                        f"({latency:.2f}s)"
                    )

            except Exception as error:
                latency = time.perf_counter() - start_time

                category = classify_api_error(error)

                result["status"] = category
                result["latency_seconds"] = round(latency, 2)
                result["errors"] = [str(error)]

                print(
                    f" Run {run_number}: {category} "
                    f"({latency:.2f}s)"
                )

            model_results.append(result)

        passed = sum(
            1 for result in model_results
            if result["status"] == "PASS"
        )

        json_rejections = sum(
            1 for result in model_results
            if result["status"] == "PROVIDER JSON REJECTION"
        )

        invalid_json = sum(
            1 for result in model_results
            if result["status"] == "INVALID JSON"
        )

        rule_failures = sum(
            1 for result in model_results
            if result["status"] == "RULE FAILURE"
        )

        average_latency = (
            round(mean(successful_latencies), 2)
            if successful_latencies else None
        )

        all_results[model] = {
            "runs": model_results,
            "summary": {
                "total_runs": RUNS_PER_MODEL,
                "passed": passed,
                "pass_rate": f"{passed}/{RUNS_PER_MODEL}",
                "provider_json_rejections": json_rejections,
                "invalid_json": invalid_json,
                "rule_failures": rule_failures,
                "average_successful_latency_seconds": average_latency,
            },
        }

    # --------------------------------------------------
    # SAVE RESULTS
    # --------------------------------------------------

    RESULTS_FILE.parent.mkdir(parents=True, exist_ok=True)

    with open(RESULTS_FILE, "w", encoding="utf-8") as file:
        json.dump(all_results, file, indent=4)

    # --------------------------------------------------
    # PRINT SUMMARY
    # --------------------------------------------------

    print("\n========== BENCHMARK RESULTS ==========")

    for model, data in all_results.items():
        summary = data["summary"]

        latency = summary["average_successful_latency_seconds"]

        latency_text = (
            f"{latency}s" if latency is not None else "N/A"
        )

        print(
            f"{model} | "
            f"Pass: {summary['pass_rate']} | "
            f"Avg successful latency: {latency_text} | "
            f"Provider JSON rejections: "
            f"{summary['provider_json_rejections']} | "
            f"Rule failures: {summary['rule_failures']}"
        )

    print(f"\nDetailed results saved to: {RESULTS_FILE}")


if __name__ == "__main__":
    main()
