import json

from .comfort_analyzer import analyse_route
from .comfort_advisor import generate_ai_suggestions

winding_route = [
    {"lat": 17.0000, "lng": 78.0000},
    {"lat": 17.0100, "lng": 78.0000},
    {"lat": 17.0100, "lng": 78.0100},
    {"lat": 17.0200, "lng": 78.0100},
    {"lat": 17.0200, "lng": 78.0000},
    {"lat": 17.0300, "lng": 78.0000},
]


analysis = analyse_route(
    winding_route,
    sensitivity="high"
)

print("\nROUTE ANALYSIS")
print(json.dumps(analysis, indent=4))

print("\nGENERATING AI SUGGESTIONS...")

result = generate_ai_suggestions(analysis)

print("\nAI COMFORT RECOMMENDATIONS")
print("Risk:", result["comfort_risk"])
print("Explanation:", result["explanation"])

for suggestion in result["suggestions"]:
    print("-", suggestion)
