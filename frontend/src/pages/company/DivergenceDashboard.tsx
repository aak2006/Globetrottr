import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Spinner, AlertBanner } from '../../components/ui'
import type {
  ControlledDivergenceTrip,
  DivergenceSubgroup,
  DivergenceTraveller,
  DivergenceTimelineEvent,
  DivergenceNotification,
  SubgroupStatus,
} from '../../types/divergence'
import { divergenceService } from '../../services/divergenceService'
import TripOverviewHeader from './divergence/TripOverviewHeader'
import ReunionStatusSection from './divergence/ReunionStatusSection'
import SubgroupCards from './divergence/SubgroupCards'
import DivergenceTimelineView from './divergence/DivergenceTimelineView'
import DivergenceMap from './divergence/DivergenceMap'
import NotificationPanel from './divergence/NotificationPanel'
import TravellerDivergenceView from './divergence/TravellerDivergenceView'
import ReassignTravellerModal from './divergence/ReassignTravellerModal'

export default function DivergenceDashboard() {
  const { tripId: routeTripId } = useParams<{ tripId: string }>()
  const tripId = routeTripId || 'TRIP001'

  // Data State
  const [trip, setTrip] = useState<ControlledDivergenceTrip | null>(null)
  const [subgroups, setSubgroups] = useState<DivergenceSubgroup[]>([])
  const [travellers, setTravellers] = useState<DivergenceTraveller[]>([])
  const [timelineEvents, setTimelineEvents] = useState<DivergenceTimelineEvent[]>([])
  const [notifications, setNotifications] = useState<DivergenceNotification[]>([])

  // UI State
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isTravellerView, setIsTravellerView] = useState<boolean>(false)
  const [selectedSubgroupForMap, setSelectedSubgroupForMap] = useState<string | null>(null)
  const [reassigningTraveller, setReassigningTraveller] = useState<DivergenceTraveller | null>(null)
  const [isReassigning, setIsReassigning] = useState<boolean>(false)

  const [feedback, setFeedback] = useState<{
    variant: 'success' | 'info' | 'warning' | 'error'
    message: string
  } | null>(null)

  // Initial Data Load
  useEffect(() => {
    let isMounted = true

    async function loadData() {
      setIsLoading(true)
      try {
        const data = await divergenceService.getDashboardData()
        if (!isMounted) return
        setTrip({
          ...data.trip,
          trip_id: tripId,
        })
        setSubgroups(data.subgroups)
        setTravellers(data.travellers)
        setTimelineEvents(data.timelineEvents)
        setNotifications(data.notifications)
      } catch (e) {
        console.error('Failed to load divergence dashboard data:', e)
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    loadData()

    return () => {
      isMounted = false
    }
  }, [tripId])

  // Auto-dismiss alert
  useEffect(() => {
    if (!feedback) return
    const t = setTimeout(() => setFeedback(null), 5000)
    return () => clearTimeout(t)
  }, [feedback])

  // --- ACTIONS ---

  const handleUpdateStatus = async (subgroupId: string, newStatus: SubgroupStatus) => {
    try {
      const updatedState = await divergenceService.updateSubgroupStatus(subgroupId, newStatus)
      setSubgroups(updatedState.subgroups)
      setNotifications(updatedState.notifications)
      setFeedback({
        variant: newStatus === 'Delayed' ? 'warning' : 'success',
        message: `Subgroup status updated to "${newStatus}".`,
      })
    } catch (e) {
      setFeedback({
        variant: 'error',
        message: e instanceof Error ? e.message : 'Could not update status.',
      })
    }
  }

  const handleConfirmReassign = async (travellerId: string, targetSubgroupId: string) => {
    setIsReassigning(true)
    try {
      const updatedState = await divergenceService.reassignTraveller(travellerId, targetSubgroupId)
      setSubgroups(updatedState.subgroups)
      setTravellers(updatedState.travellers)
      setNotifications(updatedState.notifications)
      setFeedback({
        variant: 'info',
        message: 'Traveller was successfully moved to new subgroup.',
      })
    } catch (e) {
      setFeedback({
        variant: 'error',
        message: e instanceof Error ? e.message : 'Reassignment failed.',
      })
    } finally {
      setIsReassigning(false)
    }
  }

  const handleBroadcastAlert = async (title: string, message: string) => {
    try {
      const updatedState = await divergenceService.broadcastAlert(title, message, 'important')
      setNotifications(updatedState.notifications)
      setFeedback({
        variant: 'info',
        message: 'Advisory alert sent to all subgroup leaders.',
      })
    } catch (e) {
      console.error(e)
    }
  }

  const handleResetData = async () => {
    if (window.confirm('Reset divergence simulation back to initial mock state?')) {
      const fresh = await divergenceService.resetData()
      setTrip(fresh.trip)
      setSubgroups(fresh.subgroups)
      setTravellers(fresh.travellers)
      setTimelineEvents(fresh.timelineEvents)
      setNotifications(fresh.notifications)
      setFeedback({
        variant: 'info',
        message: 'Divergence dashboard reset to initial state.',
      })
    }
  }

  if (isLoading || !trip) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4">
        <Spinner size="lg" />
        <p className="text-sm font-medium text-slate-600">
          Loading Controlled Divergence live dashboard...
        </p>
      </div>
    )
  }

  const reunitedCount = subgroups.filter((g) => g.status === 'Reunited').length

  return (
    <div className="space-y-8 pb-16">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Link to="/company/dashboard" className="hover:text-brand-600 transition-colors">
          Company Dashboard
        </Link>
        <span>/</span>
        <span className="text-slate-400">Trips</span>
        <span>/</span>
        <span className="font-mono text-slate-700">{trip.trip_id}</span>
        <span>/</span>
        <span className="text-brand-600 font-semibold">Controlled Divergence</span>
      </nav>

      {/* Floating Action Banner */}
      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          className="shadow-sm transition-all"
        >
          {feedback.message}
        </AlertBanner>
      )}

      {/* SECTION 1: Trip Overview & View Switcher */}
      <TripOverviewHeader
        trip={trip}
        activeSubgroupsCount={subgroups.length}
        reunitedCount={reunitedCount}
        isTravellerView={isTravellerView}
        onToggleView={() => setIsTravellerView(!isTravellerView)}
        onResetData={handleResetData}
      />

      {/* VIEW CONDITIONAL: TRAVELLER VIEW vs COORDINATOR DASHBOARD */}
      {isTravellerView ? (
        /* SECTION 9: Traveller-Facing Companion View */
        <TravellerDivergenceView
          trip={trip}
          subgroups={subgroups}
          travellers={travellers}
          onBackToCoordinator={() => setIsTravellerView(false)}
        />
      ) : (
        /* COORDINATOR SECTIONS */
        <div className="space-y-8">
          {/* SECTION 6: Reunion Management (Most Prominent Section) */}
          <section>
            <ReunionStatusSection
              trip={trip}
              subgroups={subgroups}
              onUpdateStatus={handleUpdateStatus}
              onInspectSubgroup={(id) => {
                setSelectedSubgroupForMap(id)
                document.getElementById('map-section')?.scrollIntoView({ behavior: 'smooth' })
              }}
            />
          </section>

          {/* SECTION 4: Subgroup Management & Travellers */}
          <section>
            <SubgroupCards
              subgroups={subgroups}
              travellers={travellers}
              onOpenReassignModal={(t) => setReassigningTraveller(t)}
              onInspectSubgroup={(id) => {
                setSelectedSubgroupForMap(id)
                document.getElementById('map-section')?.scrollIntoView({ behavior: 'smooth' })
              }}
            />
          </section>

          {/* SECTION 7: Geographic Map Overview */}
          <section id="map-section">
            <DivergenceMap
              trip={trip}
              subgroups={subgroups}
              selectedSubgroupId={selectedSubgroupForMap}
              onSelectSubgroup={(id) => setSelectedSubgroupForMap(id)}
            />
          </section>

          {/* SECTION 5 & 8: Divergence Timeline & Notifications Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Section 5: Time-Bound Divergence Sequence */}
            <section>
              <DivergenceTimelineView events={timelineEvents} />
            </section>

            {/* Section 8: Live Activity Log & Broadcast Alert */}
            <section>
              <NotificationPanel
                notifications={notifications}
                onBroadcastAlert={handleBroadcastAlert}
              />
            </section>
          </div>
        </div>
      )}

      {/* REASSIGN TRAVELLER MODAL */}
      <ReassignTravellerModal
        isOpen={Boolean(reassigningTraveller)}
        onClose={() => setReassigningTraveller(null)}
        traveller={reassigningTraveller}
        subgroups={subgroups}
        onConfirmReassign={handleConfirmReassign}
        isLoading={isReassigning}
      />
    </div>
  )
}
