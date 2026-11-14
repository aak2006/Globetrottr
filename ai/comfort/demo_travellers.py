
from ai.comfort.comfort_analyzer import analyse_route
from ai.comfort.comfort_rules import generate_comfort_suggestions


# Same winding route for all three travellers.
winding_route = [
    {"lat": 17.0000, "lng": 78.0000},
    {"lat": 17.0100, "lng": 78.0000},
    {"lat": 17.0100, "lng": 78.0100},
    {"lat": 17.0200, "lng": 78.0100},
    {"lat": 17.0200, "lng": 78.0000},
    {"lat": 17.0300, "lng": 78.0000},
]


# Synthetic traveller profiles.
travellers = [
    {
        "name": "Traveller A",
        "sensitivity": "low"
    },
    {
        "name": "Traveller B",
        "sensitivity": "medium"
    },
    {
        "name": "Traveller C",
        "sensitivity": "high"
    }
]


print("\n========== GROUP COMFORT DEMO ==========")

for traveller in travellers:

    analysis = analyse_route(
        winding_route,
        sensitivity=traveller["sensitivity"]
    )

    recommendations = generate_comfort_suggestions(analysis)

    print(f"\n--- {traveller['name']} ---")
    print("Sensitivity:", traveller["sensitivity"])
    print("Route distance:", analysis["distance_km"], "km")
    print(
        "Curvature:",
        analysis["curvature_degrees_per_km"],
        "degrees/km"
    )
    print("Comfort risk:", analysis["comfort_risk"])

    print("Suggestions:")
    for suggestion in recommendations["suggestions"]:
        print("-", suggestion)

print("\n========== DEMO COMPLETE ==========")
