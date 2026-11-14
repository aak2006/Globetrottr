import type {
  ItineraryOptionDetails,
  TravellerTripDetails,
} from '../types/travellerOptions'
import type { TravellerPreferences } from '../types/preferenceQuiz'
import type {
  CategoryMatchScore,
  RecommendationResult,
} from '../types/recommendation'
import {
  mockApprovedOptions,
  sampleQuizPreferences,
} from '../mocks/recommendedItineraryMockData'
import { mockTravellerTrip } from '../mocks/travellerOptionsMockData'
import { fetchTripOptions } from '../mocks'


const QUIZ_PREFERENCES_KEY = 'globetrottr_traveller_preferences'

const delay = (ms: number = 300) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Calculates match score and reasons for a given approved itinerary against traveller preferences.
 */
function scoreOption(
  option: ItineraryOptionDetails,
  prefs: TravellerPreferences
): {
  overallScore: number
  categoryScores: CategoryMatchScore[]
  matchingReasons: string[]
} {
  let paceScore = 70
  let interestsScore = 70
  let walkingScore = 70
  let freeTimeScore = 70
  let groupScore = 70
  const reasons: string[] = []

  // 1. Travel Pace Matching
  if (prefs.travel_pace) {
    if (
      (prefs.travel_pace === 'slow' && option.style === 'relaxed') ||
      (prefs.travel_pace === 'moderate' && option.style === 'balanced') ||
      (prefs.travel_pace === 'fast' && option.style === 'adventure')
    ) {
      paceScore = 95
      reasons.push(
        `Directly matches your preference for a ${option.travel_pace_label.toLowerCase()} travel pace.`
      )
    } else if (
      (prefs.travel_pace === 'moderate' && (option.style === 'relaxed' || option.style === 'adventure')) ||
      (prefs.travel_pace === 'slow' && option.style === 'balanced') ||
      (prefs.travel_pace === 'fast' && option.style === 'balanced')
    ) {
      paceScore = 78
    } else {
      paceScore = 55
    }
  }

  // 2. Activity Interests Matching
  const allActivities = option.days.flatMap((d) => d.activities)
  const optionCategories = new Set(allActivities.map((a) => a.category.toLowerCase()))

  if (prefs.interests && prefs.interests.length > 0) {
    let matchedCount = 0
    const matchedNames: string[] = []

    for (const interest of prefs.interests) {
      if (optionCategories.has(interest.toLowerCase())) {
        matchedCount++
        matchedNames.push(interest)
      }
    }

    const matchRatio = matchedCount / Math.max(1, prefs.interests.length)
    interestsScore = Math.min(100, Math.round(60 + matchRatio * 40))

    if (matchedNames.length > 0) {
      const displayInterests = matchedNames.slice(0, 3).join(', ')
      reasons.push(
        `Features scheduled activities centered around your top interests in ${displayInterests}.`
      )
    }
  }

  // 3. Walking Comfort & Intensity
  if (prefs.walking_comfort) {
    if (
      (prefs.walking_comfort === 'low' && option.walking_intensity === 'Low') ||
      (prefs.walking_comfort === 'moderate' && option.walking_intensity === 'Moderate') ||
      (prefs.walking_comfort === 'high' && option.walking_intensity === 'High')
    ) {
      walkingScore = 96
      reasons.push(
        `Aligns with your ${option.walking_intensity.toLowerCase()} walking comfort level with accessible trail durations.`
      )
    } else if (
      (prefs.walking_comfort === 'moderate' && option.walking_intensity !== 'High') ||
      (prefs.walking_comfort === 'high' && option.walking_intensity === 'Moderate')
    ) {
      walkingScore = 80
    } else {
      walkingScore = 52
    }
  }

  // 4. Free-Time Availability
  if (prefs.free_time_preference) {
    if (
      (prefs.free_time_preference === 'plenty' && option.style === 'relaxed') ||
      (prefs.free_time_preference === 'some' && option.style === 'balanced') ||
      (prefs.free_time_preference === 'very_little' && option.style === 'adventure')
    ) {
      freeTimeScore = 94
      reasons.push(
        `Provides ${option.free_time_label.toLowerCase()} to explore or rest at your own leisure.`
      )
    } else if (prefs.free_time_preference === 'some') {
      freeTimeScore = 82
    } else {
      freeTimeScore = 60
    }
  }

  // 5. Group Travel Dynamics & Avoidances
  if (prefs.preferred_group_activity) {
    if (
      (prefs.preferred_group_activity === 'relaxation_group' && option.style === 'relaxed') ||
      (prefs.preferred_group_activity === 'sightseeing_group' && option.style === 'balanced') ||
      (prefs.preferred_group_activity === 'adventure_group' && option.style === 'adventure') ||
      prefs.preferred_group_activity === 'no_preference'
    ) {
      groupScore = 92
      reasons.push(
        `Accommodates your preferred group sub-activity focus with seamless planned meeting points.`
      )
    } else {
      groupScore = 72
    }
  }

  // Check Avoidances (bonus points and extra reason if clear)
  if (prefs.activities_to_avoid && prefs.activities_to_avoid.length > 0) {
    if (
      prefs.activities_to_avoid.includes('high_altitude_treks') &&
      option.style !== 'adventure'
    ) {
      reasons.push('Avoids strenuous high-altitude treks based on your preference list.')
    }
    if (
      prefs.activities_to_avoid.includes('early_morning_wakeups') &&
      option.style === 'relaxed'
    ) {
      reasons.push('Avoids early morning wakeups with comfortable late-morning start times.')
    }
  }

  // Overall Weighted Score calculation
  const weightedOverall = Math.round(
    paceScore * 0.25 +
      interestsScore * 0.25 +
      walkingScore * 0.2 +
      freeTimeScore * 0.15 +
      groupScore * 0.15
  )

  const categoryScores: CategoryMatchScore[] = [
    {
      category: 'pace',
      label: 'Travel Pace',
      score: paceScore,
      feedback:
        paceScore >= 90
          ? 'Near-perfect pace alignment'
          : paceScore >= 75
          ? 'Comfortable match'
          : 'Slightly different pacing',
      icon: '⏳',
    },
    {
      category: 'interests',
      label: 'Activity Interests',
      score: interestsScore,
      feedback:
        interestsScore >= 90
          ? 'Strong overlap with chosen activities'
          : 'Good coverage of priority interests',
      icon: '🎯',
    },
    {
      category: 'walking',
      label: 'Walking Comfort',
      score: walkingScore,
      feedback:
        walkingScore >= 90
          ? 'Matches walking stamina preference'
          : 'Acceptable physical exertion level',
      icon: '👟',
    },
    {
      category: 'free_time',
      label: 'Free Time & Rest',
      score: freeTimeScore,
      feedback:
        freeTimeScore >= 90
          ? 'Ideal daily rest interval'
          : 'Moderate downtime between sites',
      icon: '🛋️',
    },
    {
      category: 'group',
      label: 'Group Dynamics',
      score: groupScore,
      feedback:
        groupScore >= 90
          ? 'Supports your divergence preference'
          : 'Compatible group milestones',
      icon: '👥',
    },
  ]

  // Fallback reason if fewer than 3 reasons generated
  if (reasons.length < 3) {
    reasons.push(
      `Carefully approved by company travel planners for ${option.daily_activity_count}.`
    )
  }

  return {
    overallScore: Math.min(99, Math.max(50, weightedOverall)),
    categoryScores,
    matchingReasons: reasons.slice(0, 5),
  }
}

export const recommendationService = {
  /**
   * Fetches approved options for the trip.
   * Reads the same trip records the company AI Itinerary Planner approves (AI/ML contract layer),
   * so approvals there show up here. Falls back to mock approved options for the demo.
   * Strictly filters for status === 'approved'.
   */
  async getApprovedOptions(tripId: string = 'TRIP001'): Promise<ItineraryOptionDetails[]> {
    try {
      const approvedOnly = (await fetchTripOptions(tripId)).filter((o) => o.status === 'approved')
      if (approvedOnly.length > 0) {
        // Company's approved days + the presentation fields (title, highlights...) for that style
        return approvedOnly.map((opt) => {
          const presentation = mockApprovedOptions.find((m) => m.style === opt.style) ?? mockApprovedOptions[0]
          return {
            ...presentation,
            option_id: opt.option_id,
            trip_id: opt.trip_id,
            style: opt.style,
            summary: opt.summary,
            days: opt.days,
            status: 'approved',
          }
        })
      }
    } catch (e) {
      console.warn('Could not read approved options:', e)
    }

    // Default mock approved options
    return mockApprovedOptions.filter((o) => o.status === 'approved')
  },

  /**
   * Reads saved traveller quiz preferences from sessionStorage.
   */
  getSavedPreferences(): TravellerPreferences | null {
    try {
      const raw = sessionStorage.getItem(QUIZ_PREFERENCES_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        return parsed.preferences || null
      }
    } catch (e) {
      console.warn('Could not read saved preferences:', e)
    }
    return null
  },

  /**
   * Core recommendation pipeline:
   * 1. Retrieves approved options only.
   * 2. Retrieves traveller preferences.
   * 3. Calculates match scores.
   * 4. Returns best approved option + secondary approved alternatives.
   */
  async computeRecommendation(
    tripId: string = 'TRIP001',
    preferencesOverride?: TravellerPreferences | null
  ): Promise<{
    trip: TravellerTripDetails
    result: RecommendationResult | null
    hasPreferences: boolean
    hasApprovedOptions: boolean
  }> {
    await delay(300)

    const approved = await this.getApprovedOptions(tripId)
    const trip = { ...mockTravellerTrip, trip_id: tripId }

    if (approved.length === 0) {
      return {
        trip,
        result: null,
        hasPreferences: false,
        hasApprovedOptions: false,
      }
    }

    const prefs = preferencesOverride !== undefined ? preferencesOverride : this.getSavedPreferences()

    if (!prefs) {
      return {
        trip,
        result: null,
        hasPreferences: false,
        hasApprovedOptions: true,
      }
    }

    // Score all approved options
    const scoredOptions = approved.map((opt) => {
      const { overallScore, categoryScores, matchingReasons } = scoreOption(opt, prefs)
      return {
        option: opt,
        overallScore,
        categoryScores,
        matchingReasons,
      }
    })

    // Sort descending by overall score
    scoredOptions.sort((a, b) => b.overallScore - a.overallScore)

    const best = scoredOptions[0]
    const alternatives = scoredOptions.slice(1).map((s) => s.option)

    return {
      trip,
      hasPreferences: true,
      hasApprovedOptions: true,
      result: {
        bestOption: best.option,
        alternativeApprovedOptions: alternatives,
        overallScore: best.overallScore,
        categoryScores: best.categoryScores,
        matchingReasons: best.matchingReasons,
        travellerPreferences: prefs,
        isFromActualQuiz: preferencesOverride === undefined && Boolean(this.getSavedPreferences()),
      },
    }
  },

  /**
   * Returns sample mock preferences for quick testing.
   */
  getSamplePreferences(): TravellerPreferences {
    return sampleQuizPreferences
  },
}
