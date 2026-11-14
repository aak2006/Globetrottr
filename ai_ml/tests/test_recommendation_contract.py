import json
from pathlib import Path
from jsonschema import validate

from ai_ml.recommendation.recommender import recommend_itinerary

project_root = Path(__file__).resolve().parents[2]
input_path = project_root / "ai_ml" / "api_contract" / "recommendation_input.json"
output_path = project_root / "ai_ml" / "api_contract" / "recommendation_output.json"
schema_path = project_root / "ai_ml" / "schemas" / "recommendation.schema.json"


def test_recommendation_contract_matches_schema():
    with open(input_path, "r", encoding="utf-8") as file:
        data = json.load(file)

    with open(schema_path, "r", encoding="utf-8") as file:
        schema = json.load(file)

    result = recommend_itinerary(
        data["generated_data"], data["preferences"], data["master_data"]
    )
    validate(instance=result, schema=schema)
    assert result["recommended_itinerary_id"] == "MUNNAR-RELAXED-001"
    assert result["recommended_style"] == "relaxed"


if __name__ == "__main__":
    with open(input_path, "r", encoding="utf-8") as file:
        data = json.load(file)

    result = recommend_itinerary(
        data["generated_data"], data["preferences"], data["master_data"]
    )

    print("\n========== RECOMMENDATION RESULT ==========")
    print(json.dumps(result, indent=4))

    with open(output_path, "w", encoding="utf-8") as file:
        json.dump(result, file, indent=4)

    print("\nRecommendation output saved successfully!")
