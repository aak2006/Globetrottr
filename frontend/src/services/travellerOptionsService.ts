import { api } from '../lib/api'
import { getActiveTripId, setActiveTripId } from '../lib/travellerSession'
import type { ItineraryOption, ItineraryStyle, Trip } from '../types'
import type {
  ItineraryOptionDetails,
  TravellerSelectionRecord,
  TravellerTripDetails,
} from '../types/travellerOptions'

const SELECTION_STORAGE_KEY_PREFIX = 'globetrottr_traveller_selection_'
const QUIZ_PREFERENCES_KEY = 'globetrottr_traveller_preferences'

const STYLE_META: Record<
  ItineraryStyle,
  {
    title: string
    tagline: string
    travel_pace_label: string
    free_time_label: string
    activity_intensity: string
    relaxation: string
  }
> = {
  relaxed: {
    title: 'Relaxed Escape',
    tagline: 'Unhurried mornings, scenic breaks, and gentle sightseeing.',
    travel_pace_label: 'Slow & Leisurely',
    free_time_label: 'High',
    activity_intensity: 'Low',
    relaxation: 'High',
  },
  balanced: {
    title: 'Balanced Explorer',
    tagline: 'A curated blend of key highlights and comfortable downtime.',
    travel_pace_label: 'Moderate',
    free_time_label: 'Moderate',
    activity_intensity: 'Moderate',
    relaxation: 'Moderate',
  },
  adventure: {
    title: 'Adventure Seeker',
    tagline: 'Action-packed days covering trails, viewpoints, and active excursions.',
    travel_pace_label: 'Fast & Active',
    free_time_label: 'Minimal',
    activity_intensity: 'High',
    relaxation: 'Low',
  },
}

export function toItineraryOptionDetails(option: ItineraryOption): ItineraryOptionDetails {
  const style: ItineraryStyle =
    option.style === 'relaxed' || option.style === 'adventure' ? option.style : 'balanced'
  const meta = STYLE_META[style]
  const days = Array.isArray(option.days) ? option.days : []
  const allActivities = days.flatMap((d) => (Array.isArray(d.activities) ? d.activities : []))
  const perDayCounts = days.map((d) => (Array.isArray(d.activities) ? d.activities.length : 0))
  const minPerDay = perDayCounts.length > 0 ? Math.min(...perDayCounts) : 0
  const maxPerDay = perDayCounts.length > 0 ? Math.max(...perDayCounts) : 0
  const dailyActivityCount =
    minPerDay === maxPerDay
      ? `${minPerDay} ${minPerDay === 1 ? 'activity' : 'activities'} / day`
      : `${minPerDay}–${maxPerDay} activities / day`

  const totalCount = Math.max(1, allActivities.length)
  const strenuousCount = allActivities.filter((a) => a.walking_level === 'strenuous').length
  const easyCount = allActivities.filter((a) => a.walking_level === 'easy').length
  const walkingIntensity: 'Low' | 'Moderate' | 'High' =
    strenuousCount > totalCount / 3
      ? 'High'
      : easyCount > totalCount / 2
        ? 'Low'
        : 'Moderate'

  const avgDurationMinsPerDay =
    days.length > 0
      ? allActivities.reduce((sum, a) => sum + (typeof a.duration === 'number' ? a.duration : 60), 0) /
        days.length
      : 0

  const freeTimeLabel =
    allActivities.length === 0
      ? meta.free_time_label
      : avgDurationMinsPerDay <= 210
        ? 'High'
        : avgDurationMinsPerDay <= 360
          ? 'Moderate'
          : 'Minimal'

  const travelPaceLabel =
    allActivities.length === 0
      ? meta.travel_pace_label
      : avgDurationMinsPerDay <= 210 && walkingIntensity !== 'High'
        ? 'Slow & Leisurely'
        : avgDurationMinsPerDay >= 360 || walkingIntensity === 'High'
          ? 'Fast & Active'
          : 'Moderate'

  const activityIntensity =
    allActivities.length === 0
      ? meta.activity_intensity
      : walkingIntensity === 'High' || avgDurationMinsPerDay >= 360
        ? 'High'
        : walkingIntensity === 'Low' && avgDurationMinsPerDay <= 210
          ? 'Low'
          : 'Moderate'

  const categories = new Set(allActivities.map((a) => (a.category || '').toLowerCase()))
  const sightseeingCount = allActivities.filter((a) =>
    ['sightseeing', 'culture'].includes((a.category || '').toLowerCase()),
  ).length
  const adventureCount = allActivities.filter((a) =>
    ['adventure', 'nature', 'trekking'].includes((a.category || '').toLowerCase()),
  ).length
  const relaxationCount = allActivities.filter((a) =>
    ['relaxation', 'culinary'].includes((a.category || '').toLowerCase()),
  ).length

  // Prioritize distinctive optional/non-fixed activities first for Signature Highlights,
  // then fill up to 4 items from the remaining itinerary activities in order.
  const distinctiveNames: string[] = []
  for (const act of allActivities) {
    if (!act.is_fixed && !distinctiveNames.includes(act.name)) {
      distinctiveNames.push(act.name)
    }
  }
  for (const act of allActivities) {
    if (distinctiveNames.length >= 4) break
    if (!distinctiveNames.includes(act.name)) {
      distinctiveNames.push(act.name)
    }
  }

  return {
    ...option,
    style,
    title: meta.title,
    tagline: option.summary || meta.tagline,
    walking_intensity: walkingIntensity,
    travel_pace_label: travelPaceLabel,
    free_time_label: freeTimeLabel,
    daily_activity_count: dailyActivityCount,
    highlights: distinctiveNames.slice(0, 4),
    comparison_metrics: {
      travel_pace: travelPaceLabel,
      activity_intensity: activityIntensity,
      walking_level: walkingIntensity,
      free_time: freeTimeLabel,
      sightseeing:
        sightseeingCount >= 2 || categories.has('sightseeing') || categories.has('culture')
          ? 'High'
          : 'Moderate',
      adventure:
        adventureCount >= 2 || categories.has('adventure') || categories.has('trekking')
          ? 'High'
          : adventureCount === 1 || categories.has('nature')
            ? 'Moderate'
            : 'Low',
      relaxation:
        relaxationCount >= 2 || freeTimeLabel === 'High'
          ? 'High'
          : freeTimeLabel === 'Moderate'
            ? 'Moderate'
            : 'Low',
    },
  }
}

export async function resolveBackendTripId(preferredTripId?: string): Promise<string> {
  if (preferredTripId && preferredTripId !== 'TRIP001') {
    return preferredTripId
  }
  const stored = getActiveTripId()
  if (stored && stored !== 'TRIP001') {
    return stored
  }
  const trips = await api.get<{ trip_id: string }[]>('/trips')
  if (trips.length > 0) {
    setActiveTripId(trips[0].trip_id)
    return trips[0].trip_id
  }
  throw new Error('No trips found in backend database. Create a trip on the company dashboard first.')
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return isoDate
  d.setUTCDate(d.getUTCDate() + Math.max(0, days - 1))
  return d.toISOString().slice(0, 10)
}

export const travellerOptionsService = {
  async getTripDetails(tripId?: string): Promise<TravellerTripDetails> {
    const resolvedId = await resolveBackendTripId(tripId)
    const trip = await api.get<Trip>(`/trips/${encodeURIComponent(resolvedId)}`)
    const totalDays = Math.max(1, trip.days?.length ?? 1)
    const startDate = trip.start_date || ''
    const endDate = startDate ? addDaysIso(startDate, totalDays) : ''

    return {
      trip_id: trip.trip_id,
      title: trip.title,
      destination: trip.destination,
      total_days: totalDays,
      start_date: startDate,
      end_date: endDate,
      group_size: trip.group_size ?? 0,
      intro_message: 'Choose the travel experience that suits you best.',
    }
  },

  async getItineraryOptions(tripId?: string): Promise<ItineraryOptionDetails[]> {
    const resolvedId = await resolveBackendTripId(tripId)
    const options = await api.get<ItineraryOption[]>(
      `/trips/${encodeURIComponent(resolvedId)}/options`,
    )
    return options.map(toItineraryOptionDetails)
  },

  async getOptionDetails(tripId: string, optionId: string): Promise<ItineraryOptionDetails> {
    const resolvedId = await resolveBackendTripId(tripId)
    const option = await api.get<ItineraryOption>(
      `/trips/${encodeURIComponent(resolvedId)}/options/${encodeURIComponent(optionId)}`,
    )
    return toItineraryOptionDetails(option)
  },

  getQuizRecommendation(): ItineraryStyle | null {
    try {
      const raw = sessionStorage.getItem(QUIZ_PREFERENCES_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        return parsed.recommended_style || null
      }
    } catch (e) {
      console.warn('Could not read quiz recommendation:', e)
    }
    return null
  },

  async saveTravellerSelection(
    tripId: string,
    optionId: string,
    style: ItineraryStyle,
  ): Promise<TravellerSelectionRecord> {
    const record: TravellerSelectionRecord = {
      trip_id: tripId,
      option_id: optionId,
      style,
      selected_at: new Date().toISOString(),
    }
    try {
      sessionStorage.setItem(`${SELECTION_STORAGE_KEY_PREFIX}${tripId}`, JSON.stringify(record))
    } catch (e) {
      console.warn('Could not save traveller selection:', e)
    }
    return record
  },

  async getSelectedOption(tripId?: string): Promise<TravellerSelectionRecord | null> {
    const keyId = tripId || getActiveTripId() || 'TRIP001'
    try {
      const raw = sessionStorage.getItem(`${SELECTION_STORAGE_KEY_PREFIX}${keyId}`)
      if (raw) return JSON.parse(raw)
    } catch (e) {
      console.warn('Could not read traveller selection:', e)
    }
    return null
  },

  async clearSelection(tripId?: string): Promise<void> {
    const keyId = tripId || getActiveTripId() || 'TRIP001'
    try {
      sessionStorage.removeItem(`${SELECTION_STORAGE_KEY_PREFIX}${keyId}`)
    } catch (e) {
      console.warn(e)
    }
  },
}
