from ai_ml.recommendation.recommender import recommend_itinerary


def get_customer_recommendation(generated_data, preferences, master_data):

    options = generated_data.get("options", [])

    # Exactly three options must be available
    if len(options) != 3:
        return {
            "status": "blocked",
            "message": "All three itinerary options must be available.",
        }

    # Every option must be approved
    for option in options:
        status = option.get("status", "").lower()

        if status != "approved":
            return {
                "status": "blocked",
                "message": "All three itinerary options must be approved before recommendations are available.",
            }

    # All three options are approved
    result = recommend_itinerary(generated_data, preferences, master_data)

    return {
        "status": "approved",
        "message": "All three company-approved itineraries are available.",
        "recommendation": result,
    }
