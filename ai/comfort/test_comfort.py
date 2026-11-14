
from .comfort_analyzer import analyse_route
from .comfort_rules import generate_comfort_suggestions


# Synthetic straight route
straight_route = [
    {"lat": 17.0000, "lng": 78.0000},
    {"lat": 17.0100, "lng": 78.0000},
    {"lat": 17.0200, "lng": 78.0000},
    {"lat": 17.0300, "lng": 78.0000},
]


# Synthetic winding route
winding_route = [
    {"lat": 17.0000, "lng": 78.0000},
    {"lat": 17.0100, "lng": 78.0000},
    {"lat": 17.0100, "lng": 78.0100},
    {"lat": 17.0200, "lng": 78.0100},
    {"lat": 17.0200, "lng": 78.0000},
    {"lat": 17.0300, "lng": 78.0000},
]


for name, route in [
    ("Straight route", straight_route),
    ("Winding route", winding_route),
]:
    print(f"\n--- {name} ---")

    analysis = analyse_route(route, sensitivity="medium")
    suggestions = generate_comfort_suggestions(analysis)

    print("Analysis:", analysis)
    print("Suggestions:")

    for suggestion in suggestions["suggestions"]:
        print("-", suggestion)

    print("Disclaimer:", suggestions["disclaimer"])

print("\n--- Sensitivity comparison ---")

for sensitivity in ["low", "medium", "high"]:
    result = analyse_route(
        winding_route,
        sensitivity=sensitivity
    )

    print(
        f"{sensitivity.capitalize()} sensitivity: "
        f"{result['comfort_risk']} risk"
    )
