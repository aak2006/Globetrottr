import type { ComponentType } from 'react'
import Landing from './pages/Landing'
import Auth from './pages/Auth'
import About from './pages/About'
import Contact from './pages/Contact'
import Profile from './pages/Profile'
import CompanyDashboard from './pages/company/CompanyDashboard'
import CreateTrip from './pages/company/CreateTrip'
import ItineraryReview from './pages/company/ItineraryReview'
import ItineraryApproval from './pages/company/ItineraryApproval'
import DivergenceDashboard from './pages/company/DivergenceDashboard'
import GroupManagement from './pages/company/GroupManagement'
import TravellerDashboard from './pages/traveller/TravellerDashboard'
import PreferenceQuiz from './pages/traveller/PreferenceQuiz'
import ItineraryOptions from './pages/traveller/ItineraryOptions'
import RecommendedItinerary from './pages/traveller/RecommendedItinerary'
import JourneyTimeline from './pages/traveller/JourneyTimeline'
import MotionSicknessMode from './pages/traveller/MotionSicknessMode'
import RouteMap from './pages/traveller/RouteMap'
import OfflineTravel from './pages/traveller/OfflineTravel'
import GroupUpdates from './pages/traveller/GroupUpdates'
import ComponentsShowcase from './pages/dev/ComponentsShowcase'

export interface AppRoute {
  path: string
  label: string
  element: ComponentType
}

export const routes: AppRoute[] = [
  { path: '/', label: 'Landing Page', element: Landing },
  { path: '/about', label: 'About Us', element: About },
  { path: '/contact', label: 'Contact Us', element: Contact },
  { path: '/auth', label: 'Login / Registration', element: Auth },
  { path: '/profile', label: 'User Profile', element: Profile },
  { path: '/company/dashboard', label: 'Company Dashboard', element: CompanyDashboard },
  { path: '/company/trips/new', label: 'Create Trip / Upload Itinerary', element: CreateTrip },
  { path: '/company/trips/:tripId/review', label: 'AI Itinerary Review', element: ItineraryReview },
  { path: '/company/trips/:tripId/approval', label: 'Itinerary Approval', element: ItineraryApproval },
  { path: '/company/approval', label: 'Itinerary Approval (Direct)', element: ItineraryApproval },
  { path: '/company/trips/:tripId/divergence', label: 'Controlled Divergence Dashboard', element: DivergenceDashboard },
  { path: '/company/divergence', label: 'Controlled Divergence Dashboard (Direct)', element: DivergenceDashboard },
  { path: '/company/trips/:tripId/group', label: 'Group Management', element: GroupManagement },
  { path: '/traveller/dashboard', label: 'Traveller Dashboard', element: TravellerDashboard },
  { path: '/traveller/quiz', label: 'Preference Quiz', element: PreferenceQuiz },
  { path: '/traveller/options', label: 'Itinerary Options', element: ItineraryOptions },
  { path: '/traveller/recommended', label: 'Recommended Itinerary', element: RecommendedItinerary },
  { path: '/traveller/timeline', label: 'Group Journey Timeline', element: JourneyTimeline },
  { path: '/traveller/motion-sickness', label: 'Motion Sickness Mode', element: MotionSicknessMode },
  { path: '/traveller/route-map', label: 'Route Map', element: RouteMap },
  { path: '/traveller/offline', label: 'Offline Travel', element: OfflineTravel },
  { path: '/traveller/updates', label: 'Group Updates', element: GroupUpdates },
  { path: '/dev/components', label: 'Component Showcase', element: ComponentsShowcase },
]