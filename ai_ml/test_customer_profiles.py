import json
from pathlib import Path

from ai_ml.recommendation.recommender import recommend_itinerary

ROOT = Path(__file__).resolve().parent

with open(ROOT / "sample_data/generated_itineraries.json", encoding="utf-8") as f:
    generated_data = json.load(f)

with open(ROOT / "sample_data/master_munnar_itinerary.json", encoding="utf-8") as f:
    master_data = json.load(f)

customers = {
    "Relaxed Traveller": {
        "interests": ["nature", "sightseeing", "food"],
        "activity_level": "low",
        "preferred_pace": "relaxed",
    },
    "Balanced Traveller": {
        "interests": ["nature", "food", "culture"],
        "activity_level": "medium",
        "preferred_pace": "moderate",
    },
    "Adventure Traveller": {
        "interests": ["nature", "photography", "wildlife"],
        "activity_level": "high",
        "preferred_pace": "fast",
    },
}

for name, preferences in customers.items():
    result = recommend_itinerary(generated_data, preferences, master_data)

    print(f"\n{name}")
    print("Recommended:", result["recommended_style"])
    print("Match score:", result["match_score"])
    print("All scores:", result["all_scores"])
