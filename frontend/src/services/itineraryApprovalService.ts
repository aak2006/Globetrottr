/**
 * Itinerary Approval Service Layer
 * 
 * Provides mock service functions simulating the agreed FastAPI endpoints:
 * - GET /trips/{trip_id}/options
 * - GET /trips/{trip_id}/options/{option_id}
 * - PUT /trips/{trip_id}/options/{option_id}/approve
 * - PUT /trips/{trip_id}/options/{option_id}/reject
 * 
 * Includes local state persistence (in-memory + sessionStorage) to maintain
 * edits, additions, deletions, approvals, and rejections across interactions
 * without modifying nonexistent backend endpoints.
 */

import type {
  ApprovalTrip,
  GeneratedItineraryOption,
  ItineraryOptionSummary,
  ApprovalActivity,
} from '../types/approval'
import { initialMockOptions, mockTripData } from '../mocks/approvalMockData'

const STORAGE_KEY_PREFIX = 'globetrottr_approval_options_'

// Helper to simulate realistic network latency
const delay = (ms: number = 300) => new Promise((resolve) => setTimeout(resolve, ms))

function getStoredOptions(tripId: string): GeneratedItineraryOption[] {
  try {
    const raw = sessionStorage.getItem(`${STORAGE_KEY_PREFIX}${tripId}`)
    if (raw) {
      return JSON.parse(raw)
    }
  } catch (e) {
    console.warn('Session storage read error:', e)
  }
  return initialMockOptions
}

function saveStoredOptions(tripId: string, options: GeneratedItineraryOption[]): void {
  try {
    sessionStorage.setItem(`${STORAGE_KEY_PREFIX}${tripId}`, JSON.stringify(options))
  } catch (e) {
    console.warn('Session storage write error:', e)
  }
}

export const itineraryApprovalService = {
  /**
   * GET /trips/{trip_id}
   * Simulates fetching trip metadata for the header.
   */
  async getTripDetails(tripId: string): Promise<ApprovalTrip> {
    await delay(200)
    if (tripId !== 'TRIP001' && tripId !== 'default') {
      // Return realistic structure even if dynamic tripId is passed
      return {
        ...mockTripData,
        trip_id: tripId,
      }
    }
    return mockTripData
  },

  /**
   * GET /trips/{trip_id}/options
   * Fetches summary of the three generated itinerary options.
   */
  async getItineraryOptions(tripId: string): Promise<ItineraryOptionSummary[]> {
    await delay(350)
    const options = getStoredOptions(tripId)
    return options.map((opt) => ({
      option_id: opt.option_id,
      trip_id: opt.trip_id,
      style: opt.style,
      status: opt.status,
      summary: opt.summary,
      total_days: opt.days.length,
      total_activities: opt.days.reduce((acc, d) => acc + d.activities.length, 0),
    }))
  },

  /**
   * GET /trips/{trip_id}/options/{option_id}
   * Fetches the complete day-wise itinerary for a selected option.
   */
  async getOptionDetails(
    tripId: string,
    optionId: string
  ): Promise<GeneratedItineraryOption> {
    await delay(300)
    const options = getStoredOptions(tripId)
    const found = options.find((o) => o.option_id === optionId)
    if (!found) {
      throw new Error(`Itinerary option '${optionId}' not found for trip '${tripId}'.`)
    }
    // Return a deep clone so local components can manage modifications cleanly
    return JSON.parse(JSON.stringify(found))
  },

  /**
   * PUT /trips/{trip_id}/options/{option_id}/approve
   * Approves the selected option.
   */
  async approveOption(
    tripId: string,
    optionId: string
  ): Promise<{ success: boolean; message: string; updatedOption: GeneratedItineraryOption }> {
    await delay(400)
    const options = getStoredOptions(tripId)
    const index = options.findIndex((o) => o.option_id === optionId)
    if (index === -1) {
      throw new Error(`Option '${optionId}' not found.`)
    }

    // Update status to 'approved'
    // Per requirements: keep workflow configurable and avoid silently changing status of other options
    options[index].status = 'approved'
    saveStoredOptions(tripId, options)

    return {
      success: true,
      message: `Option '${optionId}' has been successfully approved!`,
      updatedOption: JSON.parse(JSON.stringify(options[index])),
    }
  },

  /**
   * PUT /trips/{trip_id}/options/{option_id}/reject
   * Rejects the selected option with an optional rejection reason.
   */
  async rejectOption(
    tripId: string,
    optionId: string,
    rejectionReason?: string
  ): Promise<{ success: boolean; message: string; updatedOption: GeneratedItineraryOption }> {
    await delay(400)
    const options = getStoredOptions(tripId)
    const index = options.findIndex((o) => o.option_id === optionId)
    if (index === -1) {
      throw new Error(`Option '${optionId}' not found.`)
    }

    options[index].status = 'rejected'
    saveStoredOptions(tripId, options)

    const reasonNote = rejectionReason?.trim() ? ` (Reason: ${rejectionReason.trim()})` : ''
    return {
      success: true,
      message: `Option '${optionId}' has been marked as rejected.${reasonNote}`,
      updatedOption: JSON.parse(JSON.stringify(options[index])),
    }
  },

  /**
   * Save Local Edits (Frontend Mock Service)
   * 
   * As specified in Section 4.D and Section 8:
   * The backend edit/update endpoint has not been implemented yet.
   * All editing works using local frontend state and mock services.
   * This persists day and activity changes locally in storage.
   */
  async saveLocalOptionEdits(
    tripId: string,
    updatedOption: GeneratedItineraryOption
  ): Promise<{ success: boolean; message: string; option: GeneratedItineraryOption }> {
    await delay(300)
    const options = getStoredOptions(tripId)
    const index = options.findIndex((o) => o.option_id === updatedOption.option_id)

    if (index === -1) {
      // Append if not found
      options.push(updatedOption)
    } else {
      options[index] = {
        ...options[index],
        days: updatedOption.days,
        summary: updatedOption.summary,
      }
    }

    saveStoredOptions(tripId, options)

    return {
      success: true,
      message: 'Itinerary changes successfully saved.',
      option: JSON.parse(JSON.stringify(options[index !== -1 ? index : options.length - 1])),
    }
  },

  /**
   * Reset trip options to original initial mock state (useful for testing/demo).
   */
  async resetMockData(tripId: string): Promise<void> {
    try {
      sessionStorage.removeItem(`${STORAGE_KEY_PREFIX}${tripId}`)
    } catch (e) {
      console.warn(e)
    }
  },

  /**
   * Helper to generate a unique activity ID for newly created activities
   * while preserving existing IDs.
   */
  generateNewActivityId(existingActivities: ApprovalActivity[]): string {
    const existingIds = new Set(existingActivities.map((a) => a.activity_id))
    let counter = existingActivities.length + 1
    let candidate = `ACT_NEW_${String(counter).padStart(3, '0')}`
    while (existingIds.has(candidate)) {
      counter++
      candidate = `ACT_NEW_${String(counter).padStart(3, '0')}`
    }
    return candidate
  },
}
