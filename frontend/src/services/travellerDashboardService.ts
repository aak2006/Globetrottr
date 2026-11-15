import { api } from '../lib/api'
import type { ItineraryStyle } from '../types'

export interface DashboardTravellerInfo {
  traveller_id: string
  name: string | null
  email: string | null
  has_profile: boolean
  has_preferences: boolean
  motion_sickness_sensitivity: string | null
}

export interface DashboardTripInfo {
  trip_id: string
  title: string
  destination: string
  start_date: string | null
  end_date: string | null
  total_days: number
  current_day: number | null
  status: 'upcoming' | 'active' | 'completed' | 'dates_unavailable'
  timezone: string
}

export interface DashboardRegroupingInfo {
  status: 'upcoming' | 'in_progress' | 'completed' | 'cancelled'
  activity_name: string | null
  scheduled_time_display: string
  scheduled_at_iso: string
  ends_at_iso: string | null
  meeting_point: string | null
  next_activity: string | null
  next_activity_time: string | null
  timezone: string
  cancellation_reason: string | null
}

export interface DashboardRecommendationInfo {
  has_preferences: boolean
  has_approved_options: boolean
  recommended_style: ItineraryStyle | null
  match_score: number | null
  recommended_option_id: string | null
  status_message: string | null
}

export interface DashboardToolsSummary {
  unread_notifications_count: number
  approved_options_count: number
  total_stops_count: number
}

export interface TravellerDashboardResponse {
  traveller: DashboardTravellerInfo
  active_trip: DashboardTripInfo | null
  regrouping: DashboardRegroupingInfo | null
  recommendation: DashboardRecommendationInfo
  tools_summary: DashboardToolsSummary
}

export const travellerDashboardService = {
  async getDashboard(travellerId: string, tripId?: string | null): Promise<TravellerDashboardResponse> {
    const query = tripId ? `?trip_id=${encodeURIComponent(tripId)}` : ''
    return api.get<TravellerDashboardResponse>(
      `/travellers/${encodeURIComponent(travellerId)}/dashboard${query}`,
      15_000,
    )
  },
}
