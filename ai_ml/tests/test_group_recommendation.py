import json
from pathlib import Path

import pytest

from ai_ml.recommendation.recommender import recommend_group_itinerary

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


@pytest.fixture
def travellers():

    return [
        {
            "interests": ["nature", "food"],
            "activity_level": "low",
            "preferred_pace": "relaxed",
        },
        {
            "interests": ["photography", "nature"],
            "activity_level": "medium",
            "preferred_pace": "moderate",
        },
        {
            "interests": ["adventure", "nature"],
            "activity_level": "high",
            "preferred_pace": "fast",
        },
    ]


def test_group_recommendation_returns_valid_result(itinerary_data, travellers):

    generated_data, master_data = itinerary_data

    result = recommend_group_itinerary(generated_data, travellers, master_data)

    assert result["recommended_style"] in ["relaxed", "balanced", "adventure"]

    assert 0 <= result["match_score"] <= 100

    assert len(result["individual_scores"]) == len(travellers)

    assert set(result["all_scores"]) == {"relaxed", "balanced", "adventure"}


def test_single_traveller_group(itinerary_data):

    generated_data, master_data = itinerary_data

    travellers = [
        {
            "interests": ["nature", "food"],
            "activity_level": "low",
            "preferred_pace": "relaxed",
        }
    ]

    result = recommend_group_itinerary(generated_data, travellers, master_data)

    assert len(result["individual_scores"]) == 1


def test_empty_traveller_list_raises_error(itinerary_data):

    generated_data, master_data = itinerary_data

    with pytest.raises(ValueError):
        recommend_group_itinerary(generated_data, [], master_data)


def test_balanced_fallback(itinerary_data, travellers):

    from unittest.mock import patch

    generated_data, master_data = itinerary_data

    equal_scores = {"relaxed": 80.0, "balanced": 80.0, "adventure": 80.0}

    with patch(
        "ai_ml.recommendation.recommender.recommend_itinerary"
    ) as mock_recommend:

        mock_recommend.return_value = {"all_scores": equal_scores}

        result = recommend_group_itinerary(generated_data, travellers, master_data)

    assert result["recommended_style"] == "balanced"
