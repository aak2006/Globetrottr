
from .comfort_analyzer import analyse_route
from .comfort_advisor import generate_ai_suggestions


def get_comfort_report(route_points, sensitivity="medium"):
    """
    Complete comfort-analysis interface.

    Inputs:
        route_points: List of GPS coordinate dictionaries
        sensitivity: low, medium, or high

    Returns:
        Route analysis and comfort recommendations.
    """

    analysis = analyse_route(
        route_points,
        sensitivity
    )

    recommendations = generate_ai_suggestions(analysis)

    return {
        "analysis": analysis,
        "recommendations": recommendations
    }
