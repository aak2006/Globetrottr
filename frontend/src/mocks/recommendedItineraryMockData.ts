import type { ItineraryOptionDetails } from '../types/travellerOptions'
import type { TravellerPreferences } from '../types/preferenceQuiz'
import { mockTravellerOptions } from './travellerOptionsMockData'

/**
 * Company-approved options for Munnar trip.
 * By default, these options are marked as 'approved' so travellers
 * can explore and receive recommendations.
 */
export const mockApprovedOptions: ItineraryOptionDetails[] = mockTravellerOptions.map(
  (opt) => ({
    ...opt,
    status: 'approved' as const,
  })
)

/**
 * Default sample quiz preferences used for immediate demonstration
 * when a user navigates directly to the page without taking the quiz first.
 */
export const sampleQuizPreferences: TravellerPreferences = {
  travel_personality: 'culture',
  holiday_style: 'balanced',
  interests: ['sightseeing', 'nature', 'food', 'photography'],
  travel_pace: 'moderate',
  preferred_start_time: 'morning_8_9',
  free_time_preference: 'some',
  walking_comfort: 'moderate',
  journey_comfort: 'moderate_distances',
  activity_intensity: 'moderate',
  group_preference: 'small_groups',
  preferred_group_activity: 'sightseeing_group',
  reunion_importance: 'very_important',
  top_priority: 'exploring_more',
  activities_to_avoid: ['high_altitude_treks'],
  avoid_custom_text: '',
  additional_notes: 'Love scenic tea gardens and artisan tastings.',
}
