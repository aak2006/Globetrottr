// Matches the backend contract frozen with Aakanksha and Akshitha. Don't rename fields without telling the group.
export type WalkingLevel = 'easy' | 'moderate' | 'strenuous'

export interface Location {
  name: string | null
  latitude: number | null // nullable: never assume coordinates exist, never invent them
  longitude: number | null
}

export interface Activity {
  activity_id: string
  name: string
  description: string
  location: Location | null
  duration: number | null // minutes, null if not specified
  category: string // allowed values not confirmed yet, so a plain string
  interest_tags?: string[]
  is_fixed: boolean
  is_optional: boolean // a fixed and optional activity should not exist (to be confirmed)
  walking_level: WalkingLevel
  start_time: string | null // "HH:MM" assumed; rules for null not confirmed
  end_time: string | null
}

export interface Day {
  day_number: number
  activities: Activity[]
}

export interface Trip {
  trip_id: string
  title: string
  destination: string
  days: Day[]
  // UNCONFIRMED: mentioned by Aakanksha earlier but never agreed. Render only if present.
  start_date?: string // "YYYY-MM-DD"
  end_date?: string
  group_size?: number
}

export type ItineraryStyle = 'relaxed' | 'balanced' | 'adventure'
export type ApprovalStatus = 'pending_approval' | 'approved' | 'rejected'

export interface ItineraryOption {
  option_id: string // e.g. "TRIP001_relaxed"
  trip_id: string
  style: ItineraryStyle
  status: ApprovalStatus
  summary: string
  days: Day[]
}

// Frontend-only. Derived in the UI, not API fields.
export type ActivityKind = 'fixed' | 'optional' | 'flexible'
export type TripStatus = 'draft' | 'generated' | 'approved' | 'published'

// Frontend-only: a trip plus its options, for the dashboard.
// There is no GET /trips endpoint yet, so this is assembled in mocks/index.ts.
export interface TripSummary {
  trip: Trip
  options: ItineraryOption[]
}

// FastAPI 422 errors: `detail` is a string, or an array of { loc, msg, type }.
export interface ApiError {
  detail: string | { loc: (string | number)[]; msg: string; type: string }[]
}
// Frontend-only: what the company uploads. Matches master_itinerary.activities in Akshitha's sample_input.json.
export interface MasterActivity {
  activity_id: string
  name: string
  description?: string
  location?: { name?: string | null; latitude?: number | null; longitude?: number | null } | null
  duration_minutes: number | null
  category?: string
  interest_tags?: string[]
  intensity?: 'low' | 'medium' | 'high'
  is_fixed?: boolean // missing = false
  day_number?: number | null
  start_time?: string | null
  end_time?: string | null
}

export interface NewTripInput {
  title: string
  destination: string
  duration_days: number
  start_date?: string
  group_size?: number
  overview?: string
  notes?: string[]
  preferences?: string[]
  accommodation?: string[]
  transport?: string[]
  activities: MasterActivity[]
}