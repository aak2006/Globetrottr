// Matches the MVP contract agreed with Aakanksha. Don't rename fields without telling the group.
export type ActivityType = 'fixed' | 'flexible' | 'optional'
export type ActivityCategory = 'sightseeing' | 'adventure' | 'relaxation'
export type WalkingLevel = 'low' | 'moderate' | 'high'

export interface Location {
  name: string
  lat: number
  lng: number
}

export interface Activity {
  id: string
  name: string
  type: ActivityType
  category: ActivityCategory
  start_time: string // "HH:MM"
  duration_minutes: number
  location: Location
  walking_level: WalkingLevel
  reunion_point: boolean
  reunion_deadline: string | null
}

export interface Day {
  day: number
  activities: Activity[]
}

export interface Trip {
  trip_id: string
  title: string
  destination: string
  start_date?: string // "YYYY-MM-DD", optional ("if available")
  end_date?: string
  group_size: number
  days: Day[]
}

export type ItineraryStyle = 'relaxed' | 'balanced' | 'adventure'

// ASSUMPTION: only 'pending_approval' is confirmed. The other values are my guess.
export type ApprovalStatus = 'pending_approval' | 'edited' | 'approved'

export interface ItineraryOption {
  id: string // e.g. "OPT001"
  trip_id: string
  style: ItineraryStyle
  status: ApprovalStatus
  summary: string
  days: Day[]
}

// Frontend-only, for the dashboard. Derived from the options' statuses, not an API field.
export type TripStatus = 'draft' | 'generated' | 'approved' | 'published'

// FastAPI 422 errors: `detail` is a string, or an array of { loc, msg, type }.
export interface ApiError {
  detail: string | { loc: (string | number)[]; msg: string; type: string }[]
}