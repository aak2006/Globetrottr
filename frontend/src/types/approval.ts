/**
 * Data contracts for Company Itinerary Approval Interface
 * Strictly adhering to the current backend schema agreed with the FastAPI team.
 */

export type ItineraryStyle = 'relaxed' | 'balanced' | 'adventure'
export type ApprovalStatus = 'pending_approval' | 'approved' | 'rejected'

export type ActivityLocation = string | {
  name: string
  lat?: number
  lng?: number
  address?: string
}

export interface ApprovalActivity {
  activity_id: string
  name: string
  description: string
  location: ActivityLocation
  duration: number // Duration in minutes (using exact contract field name)
  category: string // e.g. "sightseeing", "nature", "culinary", "adventure", "culture"
  is_fixed: boolean // true = fixed activity, false = flexible activity
  start_time: string // "HH:MM" 24h format
  end_time: string // "HH:MM" 24h format
}

export interface ApprovalDay {
  day_number: number
  activities: ApprovalActivity[]
}

export interface ItineraryOptionSummary {
  option_id: string
  trip_id: string
  style: ItineraryStyle
  status: ApprovalStatus
  summary: string
  total_days: number
  total_activities: number
}

export interface GeneratedItineraryOption {
  option_id: string
  trip_id: string
  style: ItineraryStyle
  status: ApprovalStatus
  summary: string
  days: ApprovalDay[]
}

export interface ApprovalTrip {
  trip_id: string
  title: string
  destination: string
  days: ApprovalDay[]
  // Optional client metadata for display if present
  status?: string
  traveller_count?: number
  start_date?: string
  end_date?: string
}

/**
 * Utility helpers to isolate location handling from the UI
 */
export function getLocationName(location: ActivityLocation): string {
  if (!location) return ''
  if (typeof location === 'string') return location
  return location.name || ''
}

export function createLocationValue(input: string): ActivityLocation {
  return input.trim()
}
