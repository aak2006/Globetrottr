import { api, ApiClientError } from '../lib/api'
import { getActiveTravellerId } from '../lib/travellerSession'
import type { ItineraryOption } from '../types'
import type { TravellerPreferences } from '../types/preferenceQuiz'
import type {
  CategoryMatchScore,
  ComfortReportSummary,
  RecommendationResult,
} from '../types/recommendation'
import type { TravellerTripDetails } from '../types/travellerOptions'
import { defaultPreferences, preferenceQuizService } from './preferenceQuizService'
import {
  resolveBackendTripId,
  toItineraryOptionDetails,
  travellerOptionsService,
} from './travellerOptionsService'

interface BackendRecommendationResponse {
  status: string
  traveller_id: string
  trip_id: string
  recommended_itinerary_id: string
  recommended_style: string
  match_score: number
  explanation: string | string[]
  all_scores?: Record<string, number>
  recommendation?: {
    matched_preferences?: string[]
    trade_offs?: string[]
    score_breakdown?: Record<string, number>
  }
  recommended_option: ItineraryOption
  comfort_report?: ComfortReportSummary | null
}

function buildCategoryScores(
  matchScore: number,
  prefs: TravellerPreferences,
  breakdown?: Record<string, number>,
): CategoryMatchScore[] {
  const pct = Math.round(matchScore <= 1 ? matchScore * 100 : matchScore)
  const interestsPct = breakdown?.interests !== undefined ? Math.round(breakdown.interests * 100) : pct
  const activityPct = breakdown?.activity_level !== undefined ? Math.round(breakdown.activity_level * 100) : pct
  const pacePct = breakdown?.preferred_pace !== undefined ? Math.round(breakdown.preferred_pace * 100) : pct

  return [
    {
      category: 'interests',
      label: 'Activity Interests (40%)',
      score: Math.min(100, Math.max(0, interestsPct)),
      feedback: prefs.interests.length
        ? `Matched against your interests: ${prefs.interests.slice(0, 3).join(', ')}.`
        : 'Aligned with the itinerary activity mix.',
      icon: '🎯',
    },
    {
      category: 'activity_level',
      label: 'Activity Level (30%)',
      score: Math.min(100, Math.max(0, activityPct)),
      feedback: `Aligned with your ${prefs.activity_intensity || 'moderate'} activity intensity.`,
      icon: '🥾',
    },
    {
      category: 'preferred_pace',
      label: 'Travel Pace (30%)',
      score: Math.min(100, Math.max(0, pacePct)),
      feedback: `Aligned with your ${prefs.travel_pace || 'moderate'} preferred pace.`,
      icon: '⏱️',
    },
  ]
}

type ComputeRecommendationResult = {
  trip: TravellerTripDetails
  result: RecommendationResult | null
  hasPreferences: boolean
  hasApprovedOptions: boolean
  blockedReason?: string
}

const inFlightRecommendations = new Map<string, Promise<ComputeRecommendationResult>>()

export const recommendationService = {
  async computeRecommendation(tripId?: string): Promise<ComputeRecommendationResult> {
    const travellerId = getActiveTravellerId()
    const dedupeKey = `${tripId || 'active'}::${travellerId}`
    const existing = inFlightRecommendations.get(dedupeKey)
    if (existing) return existing

    const promise = (async (): Promise<ComputeRecommendationResult> => {
      const resolvedTripId = await resolveBackendTripId(tripId)

    const [trip, allOptions, savedSubmission] = await Promise.all([
      travellerOptionsService.getTripDetails(resolvedTripId),
      travellerOptionsService.getItineraryOptions(resolvedTripId),
      preferenceQuizService.getSavedPreferences(),
    ])

    const approvedOptions = allOptions.filter((o) => o.status === 'approved')
    if (approvedOptions.length < 3) {
      return {
        trip,
        result: null,
        hasPreferences: !!savedSubmission,
        hasApprovedOptions: false,
        blockedReason: 'All three itinerary options must be approved by the company before recommendations are available.',
      }
    }

    if (!savedSubmission) {
      return {
        trip,
        result: null,
        hasPreferences: false,
        hasApprovedOptions: true,
      }
    }

    try {
      const response = await api.post<BackendRecommendationResponse>(
        `/trips/${encodeURIComponent(resolvedTripId)}/recommendation`,
        { traveller_id: travellerId },
        45_000,
      )

      const bestOption = toItineraryOptionDetails(response.recommended_option)
      const alternatives = approvedOptions.filter(
        (o) => o.option_id !== bestOption.option_id,
      )
      const rawScore = response.match_score ?? 0
      const overallScore = Math.min(100, Math.round(rawScore <= 1 ? rawScore * 100 : rawScore))

      const reasons: string[] = Array.isArray(response.explanation)
        ? response.explanation
        : response.explanation
          ? [response.explanation]
          : ['Matched to your saved preferences using Globetrottr 40/30/30 scoring.']

      return {
        trip,
        hasPreferences: true,
        hasApprovedOptions: true,
        result: {
          bestOption,
          alternativeApprovedOptions: alternatives,
          overallScore,
          categoryScores: buildCategoryScores(
            rawScore,
            savedSubmission.preferences,
            response.recommendation?.score_breakdown,
          ),
          matchingReasons: reasons,
          travellerPreferences: savedSubmission.preferences ?? defaultPreferences,
          isFromActualQuiz: true,
          comfortReport: response.comfort_report ?? null,
        },
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        return {
          trip,
          result: null,
          hasPreferences: true,
          hasApprovedOptions: false,
          blockedReason: err.message,
        }
      }
      if (err instanceof ApiClientError && err.status === 404) {
        return {
          trip,
          result: null,
          hasPreferences: false,
          hasApprovedOptions: true,
        }
      }
      throw err
    } finally {
      inFlightRecommendations.delete(dedupeKey)
    }
  })()

    inFlightRecommendations.set(dedupeKey, promise)
    return promise
  },
}
