/**
 * Data contracts and types for Traveller Preference Quiz
 */

export interface QuizOption {
  value: string
  label: string
  description?: string
  icon?: string
}

export type QuestionType = 'single' | 'multiple' | 'text'

export interface QuizQuestion {
  id: string
  questionText: string
  helperText?: string
  type: QuestionType
  options?: QuizOption[]
  required?: boolean
  placeholder?: string
  allowCustomText?: boolean
  customTextPlaceholder?: string
}

export interface QuizStepConfig {
  stepNumber: number
  title: string
  heading: string
  description: string
  icon: string
  questions: QuizQuestion[]
}

export interface TravellerPreferences {
  // Step 1: Travel Personality
  travel_personality: string
  holiday_style: string

  // Step 2: Activity Interests
  interests: string[]

  // Step 3: Travel Pace
  travel_pace: string
  preferred_start_time: string
  free_time_preference: string

  // Step 4: Comfort Preferences
  walking_comfort: string
  journey_comfort: string
  activity_intensity: string

  // Step 5: Group Travel Preferences
  group_preference: string
  preferred_group_activity: string
  reunion_importance: string

  // Step 6: Final Preferences
  top_priority: string
  additional_notes: string
  activities_to_avoid: string[]
  avoid_custom_text?: string

  // Comfort settings (Motion Sickness Mode). Optional, set outside the quiz.
  // Schema extension agreed with backend: same preferences endpoint, no separate settings API.
  motion_alerts_enabled?: boolean
  preferred_seat?: SeatPreference
  motion_sensitivity?: 'low' | 'medium' | 'high'
}

export type SeatPreference = 'front' | 'middle' | 'rear'

export interface ComfortSettings {
  motion_alerts_enabled: boolean
  preferred_seat: SeatPreference
  motion_sensitivity?: 'low' | 'medium' | 'high'
}

export interface TravellerPreferenceSubmission {
  trip_id: string
  traveller_id: string
  submitted_at: string
  preferences: TravellerPreferences
  recommended_style?: 'relaxed' | 'balanced' | 'adventure'
}
