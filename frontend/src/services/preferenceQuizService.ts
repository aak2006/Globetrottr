import { api, ApiClientError } from '../lib/api'
import { getActiveTravellerId, getActiveTripId } from '../lib/travellerSession'
import type {
  ComfortSettings,
  TravellerPreferences,
  TravellerPreferenceSubmission,
} from '../types/preferenceQuiz'

const STORAGE_KEY = 'globetrottr_traveller_preferences'
// Comfort settings chosen before the quiz exists. Merged into the preferences on submit,
// because a stored submission is what marks the quiz as "taken".
const PENDING_COMFORT_KEY = 'globetrottr_pending_comfort'

export const defaultComfortSettings: ComfortSettings = {
  motion_alerts_enabled: true,
  preferred_seat: 'front',
  motion_sensitivity: 'medium',
}

function readJson<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch (e) {
    console.warn(`Could not save ${key}:`, e)
  }
}

function pickComfort(p: Partial<TravellerPreferences> | null | undefined): Partial<ComfortSettings> {
  if (!p) return {}
  const out: Partial<ComfortSettings> = {}
  if (typeof p.motion_alerts_enabled === 'boolean') out.motion_alerts_enabled = p.motion_alerts_enabled
  if (p.preferred_seat) out.preferred_seat = p.preferred_seat
  if (p.motion_sensitivity) out.motion_sensitivity = p.motion_sensitivity
  return out
}

const delay = (ms: number = 350) => new Promise((resolve) => setTimeout(resolve, ms))

export function calculateRecommendedStyle(
  prefs: TravellerPreferences
): 'relaxed' | 'balanced' | 'adventure' {
  let relaxedScore = 0
  let adventureScore = 0
  let balancedScore = 0

  // Travel personality
  if (prefs.travel_personality === 'relaxation') relaxedScore += 3
  if (prefs.travel_personality === 'adventure') adventureScore += 3
  if (prefs.travel_personality === 'landmarks' || prefs.travel_personality === 'culture') balancedScore += 2

  // Holiday style
  if (prefs.holiday_style === 'slow_paced') relaxedScore += 3
  if (prefs.holiday_style === 'packed') adventureScore += 2
  if (prefs.holiday_style === 'balanced') balancedScore += 3

  // Travel pace
  if (prefs.travel_pace === 'slow') relaxedScore += 3
  if (prefs.travel_pace === 'fast') adventureScore += 3
  if (prefs.travel_pace === 'moderate') balancedScore += 2

  // Free time
  if (prefs.free_time_preference === 'plenty') relaxedScore += 2
  if (prefs.free_time_preference === 'very_little') adventureScore += 2
  if (prefs.free_time_preference === 'some') balancedScore += 2

  // Walking comfort & intensity
  if (prefs.walking_comfort === 'low' || prefs.activity_intensity === 'low') relaxedScore += 3
  if (prefs.walking_comfort === 'high' || prefs.activity_intensity === 'high') adventureScore += 3
  if (prefs.walking_comfort === 'moderate' || prefs.activity_intensity === 'moderate') balancedScore += 2

  // Group activity preference
  if (prefs.preferred_group_activity === 'relaxation_group') relaxedScore += 2
  if (prefs.preferred_group_activity === 'adventure_group') adventureScore += 2
  if (prefs.preferred_group_activity === 'sightseeing_group') balancedScore += 2

  // Interests
  const interests = prefs.interests || []
  if (interests.includes('adventure') || interests.includes('trekking')) adventureScore += 2
  if (interests.includes('relaxation')) relaxedScore += 2
  if (interests.includes('sightseeing') || interests.includes('nature') || interests.includes('food')) balancedScore += 2

  // Top priority
  if (prefs.top_priority === 'comfort') relaxedScore += 2
  if (prefs.top_priority === 'adventure') adventureScore += 2
  if (prefs.top_priority === 'exploring_more' || prefs.top_priority === 'flexibility') balancedScore += 1

  if (adventureScore > relaxedScore && adventureScore > balancedScore) {
    return 'adventure'
  }
  if (relaxedScore > adventureScore && relaxedScore > balancedScore) {
    return 'relaxed'
  }
  return 'balanced'
}

export const defaultPreferences: TravellerPreferences = {
  travel_personality: '',
  holiday_style: '',
  interests: [],
  travel_pace: '',
  preferred_start_time: '',
  free_time_preference: '',
  walking_comfort: '',
  journey_comfort: '',
  activity_intensity: '',
  group_preference: '',
  preferred_group_activity: '',
  reunion_importance: '',
  top_priority: '',
  activities_to_avoid: [],
  additional_notes: '',
  avoid_custom_text: '',
}

export const preferenceQuizService = {
  /**
   * Submit traveller preference answers to the FastAPI backend.
   * Uses PUT /trips/{trip_id}/travellers/{traveller_id}/preferences when a trip is active,
   * otherwise PUT /travellers/{traveller_id}/preferences.
   */
  async submitPreferences(
    preferences: TravellerPreferences,
    tripId?: string,
    travellerId?: string
  ): Promise<TravellerPreferenceSubmission> {
    const resolvedTravellerId = travellerId || getActiveTravellerId()
    const resolvedTripId = tripId || getActiveTripId() || 'TRIP001'
    const recommendedStyle = calculateRecommendedStyle(preferences)

    const pending = readJson<Partial<ComfortSettings>>(PENDING_COMFORT_KEY)
    const mergedPrefs: TravellerPreferences = {
      ...preferences,
      ...pickComfort(pending),
      ...pickComfort(preferences),
    }

    const pace = mergedPrefs.travel_pace || 'moderate'
    const activityLevel = mergedPrefs.activity_intensity || 'medium'
    const payload = {
      traveller_id: resolvedTravellerId,
      trip_id: resolvedTripId,
      interests: mergedPrefs.interests,
      preferred_pace: pace,
      activity_level: activityLevel,
      walking_preference: mergedPrefs.walking_comfort || undefined,
      rest_preference: mergedPrefs.free_time_preference || undefined,
      motion_sickness_sensitivity: mergedPrefs.motion_alerts_enabled ? 'high' : 'low',
    }

    const endpoint = resolvedTripId
      ? `/trips/${encodeURIComponent(resolvedTripId)}/travellers/${encodeURIComponent(resolvedTravellerId)}/preferences`
      : `/travellers/${encodeURIComponent(resolvedTravellerId)}/preferences`

    await api.put(endpoint, payload)

    const submission: TravellerPreferenceSubmission = {
      trip_id: resolvedTripId,
      traveller_id: resolvedTravellerId,
      submitted_at: new Date().toISOString(),
      preferences: mergedPrefs,
      recommended_style: recommendedStyle,
    }

    try {
      sessionStorage.setItem(`${STORAGE_KEY}_${resolvedTravellerId}`, JSON.stringify(submission))
      sessionStorage.removeItem(PENDING_COMFORT_KEY)
    } catch (e) {
      console.warn('Could not save preference submission to sessionStorage:', e)
    }

    return submission
  },

  /**
   * Retrieve previously submitted or saved preferences from the backend.
   */
  async getSavedPreferences(): Promise<TravellerPreferenceSubmission | null> {
    const resolvedTravellerId = getActiveTravellerId()
    const scopedKey = `${STORAGE_KEY}_${resolvedTravellerId}`
    const local = readJson<TravellerPreferenceSubmission>(scopedKey)

    try {
      const remote = await api.get<{
        traveller_id: string
        trip_id?: string | null
        interests?: string[]
        preferred_pace?: string
        activity_level?: string
        walking_preference?: string | null
        rest_preference?: string | null
      }>(`/travellers/${encodeURIComponent(resolvedTravellerId)}/preferences`)

      const mergedPrefs: TravellerPreferences = {
        ...defaultPreferences,
        ...(local?.preferences ?? {}),
        interests: remote.interests ?? local?.preferences.interests ?? [],
        travel_pace: remote.preferred_pace ?? local?.preferences.travel_pace ?? '',
        activity_intensity: remote.activity_level ?? local?.preferences.activity_intensity ?? '',
        walking_comfort: remote.walking_preference ?? local?.preferences.walking_comfort ?? '',
        free_time_preference: remote.rest_preference ?? local?.preferences.free_time_preference ?? '',
      }

      const submission: TravellerPreferenceSubmission = {
        trip_id: remote.trip_id || local?.trip_id || getActiveTripId() || 'TRIP001',
        traveller_id: remote.traveller_id || resolvedTravellerId,
        submitted_at: local?.submitted_at || new Date().toISOString(),
        preferences: mergedPrefs,
        recommended_style: local?.recommended_style || calculateRecommendedStyle(mergedPrefs),
      }
      writeJson(scopedKey, submission)
      return submission
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) {
        return null
      }
      return local
    }
  },

  /**
   * Clear saved preferences (for retaking the quiz).
   */
  async clearSavedPreferences(): Promise<void> {
    const resolvedTravellerId = getActiveTravellerId()
    const scopedKey = `${STORAGE_KEY}_${resolvedTravellerId}`
    // Retaking the quiz should not wipe comfort settings: park them until the next submit
    const comfort = pickComfort(readJson<TravellerPreferenceSubmission>(scopedKey)?.preferences)
    if (Object.keys(comfort).length) writeJson(PENDING_COMFORT_KEY, comfort)
    try {
      sessionStorage.removeItem(scopedKey)
      sessionStorage.removeItem(STORAGE_KEY)
    } catch (e) {
      console.warn(e)
    }
  },

  /**
   * Comfort settings for Motion Sickness Mode.
   * Simulates GET /travellers/{traveller_id}/preferences (comfort fields only).
   */
  async getComfortSettings(): Promise<ComfortSettings> {
    await delay(100)
    const resolvedTravellerId = getActiveTravellerId()
    const saved = readJson<TravellerPreferenceSubmission>(`${STORAGE_KEY}_${resolvedTravellerId}`)
    const pending = readJson<Partial<ComfortSettings>>(PENDING_COMFORT_KEY)
    return { ...defaultComfortSettings, ...pickComfort(pending), ...pickComfort(saved?.preferences) }
  },

  /**
   * Save comfort settings into the traveller's preferences.
   * Simulates PATCH /travellers/{traveller_id}/preferences.
   */
  async updateComfortSettings(changes: Partial<ComfortSettings>): Promise<ComfortSettings> {
    await delay(150)
    const resolvedTravellerId = getActiveTravellerId()
    const scopedKey = `${STORAGE_KEY}_${resolvedTravellerId}`
    const saved = readJson<TravellerPreferenceSubmission>(scopedKey)
    if (saved) {
      saved.preferences = { ...saved.preferences, ...changes }
      writeJson(scopedKey, saved)
    } else {
      const pending = readJson<Partial<ComfortSettings>>(PENDING_COMFORT_KEY) ?? {}
      writeJson(PENDING_COMFORT_KEY, { ...pending, ...changes })
    }
    return preferenceQuizService.getComfortSettings()
  },
}
