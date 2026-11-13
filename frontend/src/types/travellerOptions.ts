import type {
  GeneratedItineraryOption,
  ItineraryStyle,
} from './approval'

export interface ItineraryOptionDetails extends GeneratedItineraryOption {
  title: string
  tagline: string
  walking_intensity: 'Low' | 'Moderate' | 'High'
  travel_pace_label: string
  free_time_label: string
  daily_activity_count: string
  highlights: string[]
  comparison_metrics: {
    travel_pace: string
    activity_intensity: string
    walking_level: string
    free_time: string
    sightseeing: string
    adventure: string
    relaxation: string
  }
}

export interface TravellerTripDetails {
  trip_id: string
  title: string
  destination: string
  total_days: number
  start_date: string
  end_date: string
  group_size: number
  intro_message: string
}

export interface TravellerSelectionRecord {
  trip_id: string
  option_id: string
  style: ItineraryStyle
  selected_at: string
}
