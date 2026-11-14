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

export interface ComfortReportSummary {
  risk_level: string | null
  risk_score: number | null
  route_distance_km: number
  curvature_summary: string | null
  traveller_sensitivity: string
  comfort_suggestions: string[]
  analysis_source: string
}

export interface RecommendationResult {
  bestOption: ItineraryOptionDetails
  alternativeApprovedOptions: ItineraryOptionDetails[]
  overallScore: number // 0 to 100
  categoryScores: CategoryMatchScore[]
  matchingReasons: string[]
  travellerPreferences: TravellerPreferences
  isFromActualQuiz: boolean
  comfortReport?: ComfortReportSummary | null
}

export interface RecommendedTripData {
  trip: TravellerTripDetails
  approvedOptions: ItineraryOptionDetails[]
}
