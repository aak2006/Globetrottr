import os
import json
from pathlib import Path

from dotenv import load_dotenv
from groq import Groq
from jsonschema import Draft202012Validator

from ai_ml.integrations.weather_api import get_weather

# --------------------------------
# 1. PROJECT PATHS
# --------------------------------

BASE_DIR = Path(__file__).resolve().parent

PROMPT_FILE = BASE_DIR / "prompts" / "generate_itinerary.txt"
MASTER_FILE = BASE_DIR / "sample_data" / "master_munnar_itinerary.json"
OUTPUT_FILE = BASE_DIR / "sample_data" / "generated_itineraries.json"
SCHEMA_FILE = BASE_DIR / "schemas" / "itinerary.schema.json"


# --------------------------------
# 2. LOAD GROQ API KEY
# --------------------------------

load_dotenv(BASE_DIR.parent / ".env")

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("Groq API key not found. Check your .env file.")

client = Groq(api_key=api_key)


# --------------------------------
# 3. GET WEATHER INFORMATION
# --------------------------------


def get_weather_context():

    # Temporary Munnar test coordinates.
    # Replace with verified destination coordinates
    # when dynamic destination geocoding is implemented.

    latitude = 10.0889
    longitude = 77.0595

    try:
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

        return json.dumps(weather_summary, indent=2)

    except Exception as error:
        print("WARNING: Weather data unavailable:", error)
        return "Weather information is currently unavailable. Do not assume weather conditions."


# --------------------------------
# 4. GENERATE ITINERARIES
# --------------------------------


def generate_itineraries():

    required_files = [MASTER_FILE, PROMPT_FILE, SCHEMA_FILE]

    for file_path in required_files:
        if not file_path.exists():
            raise FileNotFoundError(f"Required file not found: {file_path}")

    # Read master itinerary
    with open(MASTER_FILE, "r", encoding="utf-8") as file:
        master_itinerary = json.load(file)

    # Read generation prompt
    with open(PROMPT_FILE, "r", encoding="utf-8") as file:
        prompt = file.read()

    # Convert master itinerary to JSON
    master_json = json.dumps(master_itinerary, indent=2)

    # Fetch weather information
    print("Fetching destination weather...")
    weather_context = get_weather_context()

    # Insert information into prompt
    final_prompt = prompt.replace("{{MASTER_ITINERARY}}", master_json)

    final_prompt = final_prompt.replace("{{WEATHER_CONTEXT}}", weather_context)

    print("Sending itinerary request to Groq...")

    # --------------------------------
    # 5. CALL GROQ API
    # --------------------------------

    response = client.chat.completions.create(
        model="openai/gpt-oss-120b",
        messages=[{"role": "user", "content": final_prompt}],
        temperature=0.2,
        max_completion_tokens=8000,
    )

    result = response.choices[0].message.content.strip()

    # Remove Markdown code fences if present
    if result.startswith("```"):
        result = result.split("\n", 1)[1]
        result = result.rsplit("```", 1)[0].strip()

    # --------------------------------
    # 6. CONVERT RESPONSE TO JSON
    # --------------------------------

    try:
        generated_data = json.loads(result)

    except json.JSONDecodeError as error:
        raise ValueError(f"Groq returned invalid JSON: {error}")

    # --------------------------------
    # 7. LOAD AND VALIDATE JSON SCHEMA
    # --------------------------------

    with open(SCHEMA_FILE, "r", encoding="utf-8") as file:
        schema = json.load(file)

    validator = Draft202012Validator(schema)

    errors = sorted(
        validator.iter_errors(generated_data), key=lambda error: list(error.path)
    )

    if errors:
        print("\nGenerated itinerary failed validation:")

        for error in errors:
            print("-", error.message)

        raise ValueError("Invalid itinerary generated by Groq.")

    print("SUCCESS: Schema validation passed!")

    # --------------------------------
    # 8. SAVE VALIDATED OUTPUT
    # --------------------------------

    with open(OUTPUT_FILE, "w", encoding="utf-8") as file:
        json.dump(generated_data, file, indent=4)

    print("SUCCESS: Itineraries generated!")
    print(f"Output saved to: {OUTPUT_FILE}")


# --------------------------------
# 9. RUN PROGRAM
# --------------------------------

if __name__ == "__main__":
    generate_itineraries()
