/**
 * Data contracts and types for Controlled Divergence Dashboard
 */

export type SubgroupStatus = 'Together' | 'Diverged' | 'Returning' | 'Reunited' | 'Delayed'

export type DivergenceCategory = 'adventure' | 'sightseeing' | 'relaxation'

export interface DivergenceLocation {
  name: string
  address: string
  lat: number | null
  lng: number | null
  description?: string
}

export interface DivergenceTraveller {
  traveller_id: string
  name: string
  email?: string | null
  avatar?: string
  phone: string
  emergency_contact: string
  subgroup_id: string // Mutually exclusive: belongs to at most one subgroup
}

export interface DivergenceSubgroup {
  subgroup_id: string
  name: string
  category: DivergenceCategory
  leader: {
    name: string
    role: string
    phone: string
  }
  has_leader?: boolean
  traveller_ids: string[]
  activity: {
    name: string
    description: string
    intensity: 'Low' | 'Moderate' | 'High' | string
  }
  location: DivergenceLocation
  start_time: string
  expected_completion_time: string
  planned_return_time: string
  status: SubgroupStatus
  color: string
  icon: string
}

export interface DivergenceTimelineEvent {
  event_id: string
  time: string
  title: string
  description: string
  subgroup_name?: string
  status: 'completed' | 'in_progress' | 'upcoming'
  is_deadline?: boolean
}

export interface DivergenceNotification {
  id: string
  timestamp: string
  title: string
  message: string
  priority: 'normal' | 'important' | 'warning'
  subgroup_id?: string | null
}

export interface ControlledDivergenceReunion {
  status?: 'upcoming' | 'in_progress' | 'completed' | 'cancelled'
  activity_name?: string | null
  scheduled_time_display?: string
  scheduled_at_iso?: string
  ends_at_iso?: string | null
  meeting_point?: string | null
  next_activity?: string | null
  next_activity_time?: string | null
  timezone?: string
  cancellation_reason?: string | null
  // Optional legacy fields
  reunion_point?: string
  address?: string
  scheduled_time?: string
  next_fixed_activity?: string
  lat?: number | null
  lng?: number | null
}

export interface ControlledDivergenceTrip {
  trip_id: string
  title: string
  destination: string
  start_date?: string | null
  end_date?: string | null
  total_days?: number
  current_day: number | null
  current_date?: string
  status?: 'upcoming' | 'active' | 'completed' | 'dates_unavailable'
  timezone?: string
  current_time_display?: string
  simulated_time?: string
  total_travellers: number
  reunion: ControlledDivergenceReunion | null
  starting_point?: DivergenceLocation
}

export interface DivergenceDashboardState {
  trip: ControlledDivergenceTrip
  reunion_progress: {
    reunited_count: number
    total_subgroups: number
    percentage: number
  }
  subgroups: DivergenceSubgroup[]
  travellers: DivergenceTraveller[]
  timeline_events: DivergenceTimelineEvent[]
  notifications: DivergenceNotification[]
}
