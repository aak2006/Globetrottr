def calculate_score(itinerary, preferences, master_activities):

    weights = {"interests": 40, "activity_level": 30, "pace": 30}

    activities = []

    for day in itinerary.get("days", []):
        activities.extend(day.get("activities", []))

    if not activities:
        return 0

    # 1. INTEREST MATCHING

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

    # 2. ACTIVITY LEVEL MATCHING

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

    # 3. PACE MATCHING

    pace_map = {"relaxed": "relaxed", "moderate": "balanced", "fast": "adventure"}

    preferred_pace_value = preferences.get("preferred_pace", "moderate").lower()

    if preferred_pace_value not in pace_map:
        raise ValueError("preferred_pace must be relaxed, moderate, or fast")

    preferred_pace = pace_map[preferred_pace_value]

    pace_score = 100 if itinerary.get("style", "").lower() == preferred_pace else 50

    # 4. FINAL WEIGHTED SCORE

    final_score = (
        interest_score * weights["interests"]
        + activity_score * weights["activity_level"]
        + pace_score * weights["pace"]
    ) / 100

    return round(final_score, 2)


# --------------------------------
# RECOMMEND BEST ITINERARY
# --------------------------------


def recommend_itinerary(generated_data, preferences, master_data):

    options = generated_data.get("options", [])

    if len(options) != 3:
        raise ValueError(
            f"Exactly 3 itinerary options are required. Received: {len(options)}"
        )

    required_styles = {"relaxed", "balanced", "adventure"}

    actual_styles = {itinerary.get("style", "").lower() for itinerary in options}

    if actual_styles != required_styles:
        raise ValueError(
            "Itineraries must contain exactly relaxed, balanced and adventure styles."
        )

    # LOAD MASTER ACTIVITIES

    master_activities = {}

    for activity in master_data.get("activities", []):
        master_activities[activity["activity_id"]] = activity

    # Also supports the earlier day-based master structure

    for day in master_data.get("days", []):
        for activity in day.get("activities", []):
            master_activities[activity["activity_id"]] = activity

    # SCORE ALL OPTIONS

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

    # RANK OPTIONS

    results.sort(key=lambda item: item["score"], reverse=True)

    best = results[0]

    # CONVERT SCORES INTO STYLE-BASED FORMAT

    all_scores = {item["style"]: item["score"] for item in results}

    # RETURN RECOMMENDATION

    return {
        "recommended_itinerary_id": best["itinerary_id"],
        "recommended_style": best["style"],
        "match_score": all_scores[best["style"]],
        "explanation": (
            f"The {best['style']} itinerary best matches "
            "the traveller's interests, activity level "
            "and preferred pace."
        ),
        "all_scores": all_scores,
    }
