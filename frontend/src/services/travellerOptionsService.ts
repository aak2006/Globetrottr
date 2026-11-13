import type {
  ItineraryOptionDetails,
  TravellerTripDetails,
  TravellerSelectionRecord,
} from '../types/travellerOptions'
import type { ItineraryStyle } from '../types/approval'
import {
  mockTravellerTrip,
  mockTravellerOptions,
} from '../mocks/travellerOptionsMockData'

const SELECTION_STORAGE_KEY_PREFIX = 'globetrottr_traveller_selection_'
const QUIZ_PREFERENCES_KEY = 'globetrottr_traveller_preferences'

const delay = (ms: number = 250) => new Promise((resolve) => setTimeout(resolve, ms))

export const travellerOptionsService = {
  /**
   * Simulates GET /trips/{trip_id} for traveller overview
   */
  async getTripDetails(tripId: string = 'TRIP001'): Promise<TravellerTripDetails> {
    await delay(200)
    return {
      ...mockTravellerTrip,
      trip_id: tripId,
    }
  },

  /**
   * Simulates GET /trips/{trip_id}/options
   */
  async getItineraryOptions(tripId: string = 'TRIP001'): Promise<ItineraryOptionDetails[]> {
    await delay(350)
    return mockTravellerOptions.map((opt) => ({
      ...opt,
      trip_id: tripId,
    }))
  },

  /**
   * Simulates GET /trips/{trip_id}/options/{option_id}
   */
  async getOptionDetails(
    tripId: string,
    optionId: string
  ): Promise<ItineraryOptionDetails> {
    await delay(250)
    const found = mockTravellerOptions.find((o) => o.option_id === optionId)
    if (!found) {
      throw new Error(`Option '${optionId}' not found for trip '${tripId}'.`)
    }
    return JSON.parse(JSON.stringify(found))
  },

  /**
   * Reads user's recommended style from the preference quiz if completed.
   */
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

  /**
   * Saves traveller's chosen itinerary option locally in sessionStorage.
   * Note: This is stored in local frontend state and does not call an unfinalized backend endpoint.
   */
  async saveTravellerSelection(
    tripId: string,
    optionId: string,
    style: ItineraryStyle
  ): Promise<TravellerSelectionRecord> {
    await delay(300)
    const record: TravellerSelectionRecord = {
      trip_id: tripId,
      option_id: optionId,
      style,
      selected_at: new Date().toISOString(),
    }
    try {
      sessionStorage.setItem(
        `${SELECTION_STORAGE_KEY_PREFIX}${tripId}`,
        JSON.stringify(record)
      )
    } catch (e) {
      console.warn('Could not save traveller selection:', e)
    }
    return record
  },

  /**
   * Retrieves traveller's selected option from local storage.
   */
  async getSelectedOption(tripId: string = 'TRIP001'): Promise<TravellerSelectionRecord | null> {
    await delay(100)
    try {
      const raw = sessionStorage.getItem(`${SELECTION_STORAGE_KEY_PREFIX}${tripId}`)
      if (raw) {
        return JSON.parse(raw)
      }
    } catch (e) {
      console.warn('Could not read traveller selection:', e)
    }
    return null
  },

  /**
   * Clears selection (for resetting selection state).
   */
  async clearSelection(tripId: string = 'TRIP001'): Promise<void> {
    try {
      sessionStorage.removeItem(`${SELECTION_STORAGE_KEY_PREFIX}${tripId}`)
    } catch (e) {
      console.warn(e)
    }
  },
}
