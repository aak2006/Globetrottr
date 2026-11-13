
from .comfort_analyzer import analyse_route
from .comfort_advisor import generate_ai_suggestions


# Simulate a winding route.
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

# Force the offline path by temporarily removing the API key.
import os

original_key = os.environ.pop("GROQ_API_KEY", None)

try:
    result = generate_ai_suggestions(analysis)

    print("\nOFFLINE COMFORT RESULT")
    print("Risk:", result["comfort_risk"])
    print("Source:", result["source"])
    print("Explanation:", result["explanation"])

    for suggestion in result["suggestions"]:
        print("-", suggestion)

finally:
    if original_key is not None:
        os.environ["GROQ_API_KEY"] = original_key


assert result["source"] == "offline_fallback"
assert result["comfort_risk"] == analysis["comfort_risk"]
assert len(result["suggestions"]) >= 3

print("\nOFFLINE FALLBACK TEST PASSED!")
