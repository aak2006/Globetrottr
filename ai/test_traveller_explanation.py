
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from groq import Groq


ROOT = Path(__file__).resolve().parents[1]

load_dotenv(ROOT / ".env")

PROMPT_PATH = ROOT / "prompts" / "traveller-explanation-v1.md"

with open(PROMPT_PATH, "r", encoding="utf-8") as file:
    system_prompt = file.read()


# Synthetic test data
selected_itinerary = {
    "style": "relaxed",
    "activities": [
        {
            "name": "Tea Museum",
            "duration_minutes": 90
        },
        {
            "name": "Mattupetty Dam",
            "duration_minutes": 60
        },
        {
            "name": "Tea Garden Walk",
            "duration_minutes": 45
        }
    ]
}

traveller_preferences = {
    "interests": ["sightseeing", "nature"],
    "budget": "moderate",
    "pace": "relaxed",
    "walking_tolerance": "low",
    "rest_preference": "frequent"
}

compatibility_score = 85


client = Groq(api_key=os.getenv("GROQ_API_KEY"))

response = client.chat.completions.create(
    model="openai/gpt-oss-120b",
    messages=[
        {
            "role": "system",
            "content": system_prompt
        },
        {
            "role": "user",
            "content": json.dumps({
                "selected_itinerary": selected_itinerary,
                "traveller_preferences": traveller_preferences,
                "compatibility_score": compatibility_score
            })
        }
    ],
    temperature=0.2,
    max_completion_tokens=700,
    response_format={"type": "json_object"}
)

result = json.loads(response.choices[0].message.content)


# Basic output validation
assert isinstance(result.get("explanation"), str)
assert isinstance(result.get("matched_preferences"), list)
assert isinstance(result.get("trade_offs"), list)

print("\nTRAVELLER EXPLANATION")
print(json.dumps(result, indent=4))

print("\nPROMPT TEST PASSED!")
