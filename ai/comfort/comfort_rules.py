
def generate_comfort_suggestions(analysis):
    """Generate deterministic, practical comfort suggestions."""

    risk = analysis["comfort_risk"]
    sensitivity = analysis["sensitivity"]

    suggestions = []

    if risk == "low":
        suggestions.extend([
            "The route appears relatively straight.",
            "Keep water accessible during the journey.",
        ])

    elif risk == "medium":
        suggestions.extend([
            "Look ahead towards the road or distant scenery.",
            "Keep your head supported where comfortable.",
            "Consider a short break when practical.",
        ])

    elif risk == "high":
        suggestions.extend([
            "Choose a seat where you can comfortably see ahead.",
            "Look towards the horizon rather than focusing on a screen.",
            "Plan breaks where practical.",
            "Avoid reading or prolonged screen use during winding sections.",
        ])

    if sensitivity == "high":
        suggestions.append(
            "Allow extra flexibility for rest stops."
        )

    return {
        "comfort_risk": risk,
        "suggestions": suggestions,
        "disclaimer": (
            "This is a route-based comfort estimate, not a "
            "medical assessment or prediction of symptoms."
        ),
    }
