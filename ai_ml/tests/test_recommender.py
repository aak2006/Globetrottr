import json
from pathlib import Path

from ai_ml.recommendation.recommender import recommend_itinerary

BASE_DIR = Path(__file__).resolve().parents[1]

GENERATED_FILE = BASE_DIR / "sample_data" / "generated_itineraries.json"
MASTER_FILE = BASE_DIR / "sample_data" / "master_munnar_itinerary.json"

# --------------------------------
# 1. LOAD GENERATED ITINERARIES
# --------------------------------

with open(GENERATED_FILE, "r", encoding="utf-8") as file:
    generated_data = json.load(file)

# Load master itinerary
with open(MASTER_FILE, "r", encoding="utf-8") as file:
    master_data = json.load(file)


# --------------------------------
# 2. GET TRAVELLER PREFERENCES
# --------------------------------

print("\nENTER TRAVELLER PREFERENCES")
print("---------------------------")

interests_input = input(
    "Enter interests separated by commas (nature, food, photography): "
)

activity_level = input("Activity level (low/medium/high): ").strip().lower()

pace = input("Preferred pace (relaxed/moderate/fast): ").strip().lower()

preferences = {
    "interests": [
        item.strip().lower() for item in interests_input.split(",") if item.strip()
    ],
    "activity_level": activity_level,
    "pace": pace,
}


# --------------------------------
# 3. GET RECOMMENDATION
# --------------------------------

result = recommend_itinerary(generated_data, preferences, master_data)


# --------------------------------
# 4. DISPLAY RESULTS
# --------------------------------

print("\nTRAVELLER RECOMMENDATION")
print("------------------------")

print("Recommended style:", result["recommended_style"])
print("Match score:", result["match_score"])
print("Explanation:", result["explanation"])

print("\nALL ITINERARY SCORES")

for item in result["all_scores"]:
    print(item)
