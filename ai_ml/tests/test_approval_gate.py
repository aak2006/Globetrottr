import copy
import json
from pathlib import Path

from ai_ml.recommendation.approval_gate import get_customer_recommendation

ROOT = Path(__file__).resolve().parents[2]

with open(ROOT / "ai_ml/sample_data/generated_itineraries.json", encoding="utf-8") as f:
    generated_data = json.load(f)

with open(
    ROOT / "ai_ml/sample_data/master_munnar_itinerary.json", encoding="utf-8"
) as f:
    master_data = json.load(f)

preferences = {
    "interests": ["nature", "sightseeing"],
    "activity_level": "low",
    "preferred_pace": "relaxed",
}


def create_test_data(statuses):
    data = copy.deepcopy(generated_data)

    for option, status in zip(data["options"], statuses):
        option["status"] = status

    return data


def test_all_approved_returns_recommendation():
    data = create_test_data(["approved", "approved", "approved"])

    result = get_customer_recommendation(data, preferences, master_data)

    assert result["status"] == "approved"
    assert "recommendation" in result


def test_one_pending_option_is_blocked():
    data = create_test_data(["approved", "pending", "approved"])

    result = get_customer_recommendation(data, preferences, master_data)

    assert result["status"] == "blocked"
    assert "recommendation" not in result


def test_one_rejected_option_is_blocked():
    data = create_test_data(["approved", "rejected", "approved"])

    result = get_customer_recommendation(data, preferences, master_data)

    assert result["status"] == "blocked"
    assert "recommendation" not in result


def test_all_pending_options_are_blocked():
    data = create_test_data(["pending", "pending", "pending"])

    result = get_customer_recommendation(data, preferences, master_data)

    assert result["status"] == "blocked"
    assert "recommendation" not in result
