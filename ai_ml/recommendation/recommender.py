# --------------------------------
# 1. CALCULATE INDIVIDUAL SCORE
# --------------------------------


def calculate_score(itinerary, preferences, master_activities):

    weights = {"interests": 40, "activity_level": 30, "pace": 30}

    activities = []

    for day in itinerary.get("days", []):
        activities.extend(day.get("activities", []))

    if not activities:
        return 0

    # INTEREST MATCHING

    preferred_interests = [item.lower() for item in preferences.get("interests", [])]

    matched = 0

    for activity in activities:
        master = master_activities.get(activity.get("activity_id"), {})
        tags = [tag.lower() for tag in master.get("interest_tags", [])]
        category = activity.get("category", "").lower()

        if any(
            interest in tags or interest == category for interest in preferred_interests
        ):
            matched += 1

    interest_score = (matched / len(activities)) * 100

    # ACTIVITY LEVEL MATCHING

    intensity_map = {"low": 1, "medium": 2, "high": 3}

    activity_level = preferences.get("activity_level", "medium").lower()

    if activity_level not in intensity_map:
        raise ValueError("activity_level must be low, medium, or high")

    preferred_level = intensity_map[activity_level]

    levels = []

    for activity in activities:
        master = master_activities.get(activity.get("activity_id"), {})
        intensity = master.get("intensity", "medium").lower()
        levels.append(intensity_map.get(intensity, 2))

    average_level = sum(levels) / len(levels)
    difference = abs(preferred_level - average_level)

    activity_score = max(0, 100 - difference * 50)

    # PACE MATCHING

    pace_map = {"relaxed": "relaxed", "moderate": "balanced", "fast": "adventure"}

    preferred_pace_value = preferences.get("preferred_pace", "moderate").lower()

    if preferred_pace_value not in pace_map:
        raise ValueError("preferred_pace must be relaxed, moderate, or fast")

    preferred_pace = pace_map[preferred_pace_value]

    pace_score = 100 if itinerary.get("style", "").lower() == preferred_pace else 50

    # FINAL WEIGHTED SCORE

    final_score = (
        interest_score * weights["interests"]
        + activity_score * weights["activity_level"]
        + pace_score * weights["pace"]
    ) / 100

    return round(final_score, 2)


# --------------------------------
# 2. LOAD MASTER ACTIVITIES
# --------------------------------


def load_master_activities(master_data):

    master_activities = {}

    for activity in master_data.get("activities", []):
        master_activities[activity["activity_id"]] = activity

    for day in master_data.get("days", []):
        for activity in day.get("activities", []):
            master_activities[activity["activity_id"]] = activity

    return master_activities


# --------------------------------
# 3. VALIDATE ITINERARY OPTIONS
# --------------------------------


def validate_itineraries(generated_data):

    options = generated_data.get("options", [])

    if len(options) != 3:
        raise ValueError(
            f"Exactly 3 itinerary options are required. " f"Received: {len(options)}"
        )

    required_styles = {"relaxed", "balanced", "adventure"}

    actual_styles = {itinerary.get("style", "").lower() for itinerary in options}

    if actual_styles != required_styles:
        raise ValueError(
            "Itineraries must contain exactly relaxed, "
            "balanced and adventure styles."
        )

    return options


# --------------------------------
# 4. INDIVIDUAL RECOMMENDATION
# --------------------------------


def recommend_itinerary(generated_data, preferences, master_data):

    options = validate_itineraries(generated_data)

    master_activities = load_master_activities(master_data)

    results = []

    for itinerary in options:

        score = calculate_score(itinerary, preferences, master_activities)

        results.append(
            {
                "itinerary_id": itinerary.get("option_id"),
                "style": itinerary.get("style").lower(),
                "score": score,
            }
        )

    results.sort(key=lambda item: item["score"], reverse=True)

    best = results[0]

    all_scores = {item["style"]: item["score"] for item in results}

    return {
        "recommended_itinerary_id": best["itinerary_id"],
        "recommended_style": best["style"],
        "match_score": best["score"],
        "explanation": (
            f"The {best['style']} itinerary best matches "
            "the traveller's interests, activity level "
            "and preferred pace."
        ),
        "all_scores": all_scores,
    }


# --------------------------------
# 5. GROUP RECOMMENDATION
# --------------------------------


def recommend_group_itinerary(generated_data, travellers, master_data):

    if not isinstance(travellers, list) or not travellers:
        raise ValueError("At least one traveller is required.")

    options = validate_itineraries(generated_data)

    # Calculate scores for every traveller

    individual_scores = []

    for preferences in travellers:

        result = recommend_itinerary(generated_data, preferences, master_data)

        individual_scores.append(result["all_scores"])

    styles = ["relaxed", "balanced", "adventure"]

    group_scores = {}
    minimum_scores = {}

    # Calculate group average and minimum score

    for style in styles:

        scores = [traveller[style] for traveller in individual_scores]

        group_scores[style] = round(sum(scores) / len(scores), 2)

        minimum_scores[style] = min(scores)

    # Find highest group average

    highest_average = max(group_scores.values())

    tied_styles = [style for style in styles if group_scores[style] == highest_average]

    # TIE BREAKER 1:
    # Select the style with the highest minimum score

    if len(tied_styles) > 1:

        highest_minimum = max(minimum_scores[style] for style in tied_styles)

        tied_styles = [
            style for style in tied_styles if minimum_scores[style] == highest_minimum
        ]

    # TIE BREAKER 2:
    # Select Balanced if still tied

    if len(tied_styles) > 1:
        recommended_style = "balanced"
    else:
        recommended_style = tied_styles[0]

    # Get recommended itinerary ID

    recommended_id = next(
        option["option_id"]
        for option in options
        if option["style"].lower() == recommended_style
    )

    return {
        "recommended_itinerary_id": recommended_id,
        "recommended_style": recommended_style,
        "match_score": group_scores[recommended_style],
        "explanation": (
            f"The {recommended_style} itinerary has the highest "
            f"group average score among {len(travellers)} travellers."
        ),
        "all_scores": group_scores,
        "individual_scores": individual_scores,
    }
