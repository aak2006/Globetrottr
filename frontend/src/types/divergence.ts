/**
 * Data contracts and types for Controlled Divergence Dashboard
 */

export type SubgroupStatus = 'Together' | 'Diverged' | 'Returning' | 'Reunited' | 'Delayed'

export type DivergenceCategory = 'adventure' | 'sightseeing' | 'relaxation'

export interface DivergenceLocation {
  name: string
  address: string
  lat: number
  lng: number
  description?: string
}

export interface DivergenceTraveller {
  traveller_id: string
  name: string
  avatar?: string
  phone: string
  emergency_contact: string
  subgroup_id: string // Mutually exclusive: belongs to exactly one subgroup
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
  traveller_ids: string[]
  activity: {
    name: string
    description: string
    intensity: 'Low' | 'Moderate' | 'High'
  }
  location: DivergenceLocation
  start_time: string // "10:30 AM"
  expected_completion_time: string // "12:00 PM"
  planned_return_time: string // "12:15 PM"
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
  subgroup_id?: string
}

export interface ControlledDivergenceTrip {
  trip_id: string
  title: string
  destination: string
  current_day: number
  current_date: string
  simulated_time: string // e.g. "11:45 AM"
  total_travellers: number
  reunion: {
    reunion_point: string
    address: string
    scheduled_time: string // "12:30 PM"
    next_fixed_activity: string
    next_activity_time: string // "01:00 PM"
    lat: number
    lng: number
  }
  starting_point: DivergenceLocation
}
