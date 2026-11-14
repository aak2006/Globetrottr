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

def test_customer_profiles_recommendations():
    for name, preferences in customers.items():
        result = recommend_itinerary(generated_data, preferences, master_data)
        assert result["recommended_style"] in ["relaxed", "balanced", "adventure"]
        assert 0 <= result["match_score"] <= 100


if __name__ == "__main__":
    for name, preferences in customers.items():
        result = recommend_itinerary(generated_data, preferences, master_data)

        print(f"\n{name}")
        print("Recommended:", result["recommended_style"])
        print("Match score:", result["match_score"])
        print("All scores:", result["all_scores"])
