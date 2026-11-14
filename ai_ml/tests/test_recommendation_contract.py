import json
from pathlib import Path

from ai_ml.recommendation.recommender import recommend_itinerary

# Load recommendation input
project_root = Path(__file__).resolve().parents[2]

input_path = project_root / "ai_ml" / "api_contract" / "recommendation_input.json"

with open(input_path, "r", encoding="utf-8") as file:
    data = json.load(file)


# Run recommendation module
result = recommend_itinerary(
    data["generated_data"], data["preferences"], data["master_data"]
)


# Display result
print("\n========== RECOMMENDATION RESULT ==========")

print(json.dumps(result, indent=4))

# Save actual output
output_path = project_root / "ai_ml" / "api_contract" / "recommendation_output.json"

with open(output_path, "w", encoding="utf-8") as file:
    json.dump(result, file, indent=4)

print("\nRecommendation output saved successfully!")
