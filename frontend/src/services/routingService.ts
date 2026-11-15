import { api } from '../lib/api'
import type { ComfortReportSummary } from '../types/recommendation'

export interface RoutePointInput {
  name?: string
  query?: string
  latitude?: number | null
  longitude?: number | null
}

export interface LatLonPoint {
  lat: number
  lon: number
}

export interface UpcomingSharpTurnSection {
  id: string
  type: 'sharp_turn'
  label: string
  distance_km: number
  estimated_arrival_minutes: number
  angle_degrees: number
  lat: number
  lon: number
}

export interface UpcomingWindingSection {
  id: string
  type: 'winding_section'
  label: string
  distance_km: number
  end_distance_km: number
  section_length_km: number
  estimated_arrival_minutes: number
  turn_count: number
  avg_curvature_deg_per_km: number
  start_lat: number
  start_lon: number
  end_lat: number
  end_lon: number
}

export type UpcomingRoadConditionEvent = UpcomingSharpTurnSection | UpcomingWindingSection

export interface UpcomingRoadConditions {
  predictions_available: boolean
  unavailable_reason: string | null
  sharp_turn_sections_count: number
  winding_sections_count: number
  upcoming_curve_concentration: 'Low' | 'Medium' | 'High' | 'Unavailable' | string
  next_uncomfortable_section: UpcomingRoadConditionEvent | null
  sharp_turn_sections: UpcomingSharpTurnSection[]
  winding_sections: UpcomingWindingSection[]
  upcoming_events: UpcomingRoadConditionEvent[]
  eta_basis_note: string
}

export interface RemainingRouteComfortResponse {
  predictions_available: boolean
  unavailable_reason: string | null
  remaining_distance_km: number
  remaining_duration_minutes: number | null
  comfort_score: number | null
  risk_level: 'low' | 'medium' | 'high' | null
  sharp_turn_count: number
  winding_sections_count: number
  comfort_report: ComfortReportSummary | null
  upcoming_conditions: UpcomingRoadConditions
}

export interface ReverseGeocodeResponse {
  latitude: number
  longitude: number
  name: string
  display_name: string
  provider: string
  cached: boolean
}

export interface AnalyzedRouteAlternative {
  route_id: string
  provider: string
  rank: number
  is_recommended: boolean
  ranking_score?: number
  distance_km: number
  duration_minutes: number
  coordinates: [number, number][]
  geometry: LatLonPoint[]
  comfort_score: number | null
  risk_level: 'low' | 'medium' | 'high' | null
  risk_score: number | null
  curvature_degrees_per_km: number | null
  sharp_turn_count: number
  sharp_turns: { lat: number; lon: number; angle_degrees: number; distance_from_start_km?: number }[]
  winding_sections_count: number
  winding_sections: {
    start_lat: number
    start_lon: number
    end_lat: number
    end_lon: number
    start_distance_km?: number
    end_distance_km?: number
    distance_km: number
    turn_count: number
    avg_curvature_deg_per_km: number
  }[]
  upcoming_conditions?: UpcomingRoadConditions | null
  comfort_report: ComfortReportSummary | null
}

export interface RouteComfortApiResponse extends ComfortReportSummary {
  retrieved_at_utc: string
  cached: boolean
  origin: { name?: string; latitude: number; longitude: number }
  destination: { name?: string; latitude: number; longitude: number }
  route: {
    provider: string
    distance_km: number
    duration_min: number
  }
  geometry: {
    curvature_deg_per_km: number
    elevation?: {
      min_m: number
      max_m: number
      gain_m: number
      loss_m: number
    } | null
    elevation_provider?: string | null
  }
  comfort_score?: number | null
  comfort_report: ComfortReportSummary | null
  routes?: AnalyzedRouteAlternative[]
  route_count?: number
  route_ranking?: string[]
  recommended_route_id?: string
  recommendation_reason?: string
  single_route_only?: boolean
  upcoming_conditions?: UpcomingRoadConditions | null
  warnings: string[]
}

export interface TripOptionRoutingLeg {
  from_activity_id?: string
  from_activity_name?: string
  to_activity_id?: string
  to_activity_name?: string
  available: boolean
  distance_km?: number | null
  duration_minutes?: number | null
  geometry?: LatLonPoint[]
  origin?: RoutePointInput
  destination?: RoutePointInput
  comfort?: ComfortReportSummary | null
}

export interface TripOptionRoutingDay {
  day_number: number
  routing_available?: boolean
  total_distance_km?: number | null
  total_travel_duration_minutes?: number | null
  activities?: {
    activity_id?: string
    name: string
    category?: string
    is_fixed?: boolean
    location?: RoutePointInput | null
  }[]
  legs?: TripOptionRoutingLeg[]
}

export interface TripOptionRoutingResponse {
  trip_id: string
  option_id: string
  style: string
  routing_available: boolean
  days: TripOptionRoutingDay[]
  day_reports?: TripOptionRoutingDay[]
}

export const routingService = {
  async analyzeComfort(params: {
    origin: string | RoutePointInput
    destination: string | RoutePointInput
    sensitivity: 'low' | 'medium' | 'high'
    provider?: 'osrm' | 'google'
  }): Promise<RouteComfortApiResponse> {
    return api.post<RouteComfortApiResponse>(
      '/routing/comfort',
      {
        origin: params.origin,
        destination: params.destination,
        sensitivity: params.sensitivity,
        provider: params.provider ?? 'osrm',
        use_cache: true,
      },
      30_000,
    )
  },

  async getOptionRouting(
    tripId: string,
    optionId: string,
    sensitivity: 'low' | 'medium' | 'high' = 'medium',
  ): Promise<TripOptionRoutingResponse> {
    return api.get<TripOptionRoutingResponse>(
      `/trips/${encodeURIComponent(tripId)}/options/${encodeURIComponent(optionId)}/routing?sensitivity=${sensitivity}`,
      30_000,
    )
  },

  async reverseGeocode(lat: number, lon: number): Promise<ReverseGeocodeResponse> {
    return api.get<ReverseGeocodeResponse>(
      `/places/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
      15_000,
    )
  },

  async analyzeRemainingComfort(params: {
    points: LatLonPoint[]
    remaining_distance_km: number
    remaining_duration_minutes: number | null
    sensitivity: 'low' | 'medium' | 'high'
  }): Promise<RemainingRouteComfortResponse> {
    return api.post<RemainingRouteComfortResponse>(
      '/routing/comfort/remaining',
      params,
      20_000,
    )
  },
}
