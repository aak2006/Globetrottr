import type { Trip } from './index'

export type RegistrationStatus = 'Confirmed' | 'Pending' | 'Cancelled'
export type ActivityLevel = 'Low' | 'Medium' | 'High'
export type PreferredPace = 'Relaxed' | 'Balanced' | 'Adventure'
export type GroupId = 'GRP_A' | 'GRP_B' | 'GRP_C'

export interface TripGroup {
  group_id: GroupId
  name: 'Group A' | 'Group B' | 'Group C'
  capacity: number
  description: string
}

export interface GroupTraveller {
  traveller_id: string
  trip_id: string
  name: string
  email: string
  phone: string
  interests: string[]
  activity_level: ActivityLevel
  preferred_pace: PreferredPace
  group_id: GroupId | null
  status: RegistrationStatus
  registered_at: string
  emergency_contact?: string
  dietary_notes?: string
  notes?: string
}

export interface GroupManagementData {
  trip: Trip
  groups: TripGroup[]
  travellers: GroupTraveller[]
}

export interface AddTravellerInput {
  name: string
  email: string
  phone: string
  interests: string[]
  activity_level: ActivityLevel
  preferred_pace: PreferredPace
  group_id: GroupId | null
  status?: RegistrationStatus
  emergency_contact?: string
  dietary_notes?: string
  notes?: string
}

export interface UpdateTravellerInput {
  name?: string
  email?: string
  phone?: string
  interests?: string[]
  activity_level?: ActivityLevel
  preferred_pace?: PreferredPace
  group_id?: GroupId | null
  status?: RegistrationStatus
  emergency_contact?: string
  dietary_notes?: string
  notes?: string
}
