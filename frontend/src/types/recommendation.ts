import type {
  ItineraryOptionDetails,
  TravellerTripDetails,
} from './travellerOptions'
import type { TravellerPreferences } from './preferenceQuiz'

export interface CategoryMatchScore {
  category: string
  label: string
  score: number // 0 to 100
  feedback: string
  icon: string
}

export interface RecommendationResult {
  bestOption: ItineraryOptionDetails
  alternativeApprovedOptions: ItineraryOptionDetails[]
  overallScore: number // 0 to 100
  categoryScores: CategoryMatchScore[]
  matchingReasons: string[]
  travellerPreferences: TravellerPreferences
  isFromActualQuiz: boolean
}

export interface RecommendedTripData {
  trip: TravellerTripDetails
  approvedOptions: ItineraryOptionDetails[]
}
