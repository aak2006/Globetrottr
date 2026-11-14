import json
from pathlib import Path

import pytest

from ai_ml.recommendation.recommender import recommend_itinerary

BASE_DIR = Path(__file__).resolve().parents[1]

GENERATED_FILE = BASE_DIR / "sample_data" / "generated_itineraries.json"
MASTER_FILE = BASE_DIR / "sample_data" / "master_munnar_itinerary.json"


@pytest.fixture
def itinerary_data():

    with open(GENERATED_FILE, "r", encoding="utf-8") as file:
        generated_data = json.load(file)

    with open(MASTER_FILE, "r", encoding="utf-8") as file:
        master_data = json.load(file)

    return generated_data, master_data


def test_individual_recommendation_returns_valid_result(itinerary_data):

    generated_data, master_data = itinerary_data

    preferences = {
        "interests": ["nature", "food", "photography"],
        "activity_level": "medium",
        "preferred_pace": "relaxed",
    }

    result = recommend_itinerary(generated_data, preferences, master_data)

    assert result["recommended_style"] in ["relaxed", "balanced", "adventure"]

    assert 0 <= result["match_score"] <= 100

    assert len(result["all_scores"]) == 3


def test_invalid_activity_level_raises_error(itinerary_data):

    generated_data, master_data = itinerary_data

    preferences = {
        "interests": ["nature"],
        "activity_level": "invalid",
        "preferred_pace": "relaxed",
    }

    with pytest.raises(ValueError):
        recommend_itinerary(generated_data, preferences, master_data)


def test_invalid_preferred_pace_raises_error(itinerary_data):

    generated_data, master_data = itinerary_data

    preferences = {
        "interests": ["nature"],
        "activity_level": "medium",
        "preferred_pace": "invalid",
    }

    with pytest.raises(ValueError):
        recommend_itinerary(generated_data, preferences, master_data)
