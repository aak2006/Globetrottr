
import sys
from pathlib import Path
from typing import List, Dict
from math import isclose, isfinite

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from models.recommendation import (
    GeneratedData,
    RecommendationResponse,
    ItineraryScores
)


STYLES = ["relaxed", "balanced", "adventure"]


def recommend_for_group(
    generated_data: GeneratedData,
    individual_scores: List[Dict]
) -> RecommendationResponse:

    if not individual_scores:
        raise ValueError("At least one traveller score is required.")

    # Match each style to its generated itinerary
    options_by_style = {
        option.style: option
        for option in generated_data.options
    }

    if set(options_by_style.keys()) != set(STYLES):
        raise ValueError("Exactly three itinerary styles are required.")

    # Validate individual scores
    for traveller in individual_scores:
        for style in STYLES:
            if style not in traveller:
                raise ValueError(
                    f"Missing {style} score for a traveller."
                )

            score = traveller[style]

            if (
                not isinstance(score, (int, float))
                or isinstance(score, bool)
                or not isfinite(score)
                or score < 0
                or score > 100
            ):
                raise ValueError(
                    f"Invalid {style} score. Scores must be between 0 and 100."
                )

    # Calculate group average for each itinerary
    averages = {}

    for style in STYLES:
        total = sum(
            traveller[style]
            for traveller in individual_scores
        )

        averages[style] = round(
            total / len(individual_scores), 2
        )

    # Find the highest group average
    highest_average = max(averages.values())

    tied_styles = [
        style
        for style in STYLES
        if isclose(
            averages[style],
            highest_average,
            abs_tol=0.001
        )
    ]

    # Tie-breaker 1: highest minimum individual score
    if len(tied_styles) > 1:
        minimum_scores = {
            style: min(
                traveller[style]
                for traveller in individual_scores
            )
            for style in tied_styles
        }

        highest_minimum = max(minimum_scores.values())

        tied_styles = [
            style
            for style in tied_styles
            if minimum_scores[style] == highest_minimum
        ]

    # Tie-breaker 2: Balanced
    if len(tied_styles) > 1:
        recommended_style = "balanced"
    else:
        recommended_style = tied_styles[0]

    recommended_option = options_by_style[recommended_style]

    explanation = (
        f"The {recommended_style} itinerary was selected "
        f"based on the highest group average match score of "
        f"{averages[recommended_style]}%."
    )

    return RecommendationResponse(
        recommended_itinerary_id=recommended_option.option_id,
        recommended_style=recommended_style,
        match_score=averages[recommended_style],
        explanation=explanation,
        all_scores=ItineraryScores(
            relaxed=averages["relaxed"],
            balanced=averages["balanced"],
            adventure=averages["adventure"]
        )
    )
