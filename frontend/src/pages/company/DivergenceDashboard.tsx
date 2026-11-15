import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertBanner, Button, Input, Spinner } from '../../components/ui'
import { ApiClientError } from '../../lib/api'
import type {
  ControlledDivergenceTrip,
  DivergenceDashboardState,
  DivergenceNotification,
  DivergenceSubgroup,
  DivergenceTimelineEvent,
  DivergenceTraveller,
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
  const { tripId } = useParams<{ tripId: string }>()

  // Data State
  const [loadedTripId, setLoadedTripId] = useState<string | null>(null)
  const [trip, setTrip] = useState<ControlledDivergenceTrip | null>(null)
  const [subgroups, setSubgroups] = useState<DivergenceSubgroup[]>([])
  const [travellers, setTravellers] = useState<DivergenceTraveller[]>([])
  const [timelineEvents, setTimelineEvents] = useState<DivergenceTimelineEvent[]>([])
  const [notifications, setNotifications] = useState<DivergenceNotification[]>([])

  // UI State
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [loadError, setLoadError] = useState<{ message: string; isAuthError: boolean } | null>(null)
  const [isTravellerView, setIsTravellerView] = useState<boolean>(false)
  const [selectedSubgroupForMap, setSelectedSubgroupForMap] = useState<string | null>(null)
  const [reassigningTraveller, setReassigningTraveller] = useState<DivergenceTraveller | null>(null)
  const [isReassigning, setIsReassigning] = useState<boolean>(false)

  // Add Subgroup form state
  const [showCreateSubgroup, setShowCreateSubgroup] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupCategory, setNewGroupCategory] = useState('sightseeing')
  const [newLeaderName, setNewLeaderName] = useState('')
  const [newLeaderPhone, setNewLeaderPhone] = useState('')
  const [newActivityName, setNewActivityName] = useState('')
  const [newLocationName, setNewLocationName] = useState('')
  const [creatingSubgroup, setCreatingSubgroup] = useState(false)

  const [feedback, setFeedback] = useState<{
    variant: 'success' | 'info' | 'warning' | 'error'
    message: string
  } | null>(null)

  const applyDashboardState = useCallback((data: DivergenceDashboardState) => {
    setLoadedTripId(data.trip.trip_id)
    setTrip(data.trip)
    setSubgroups(data.subgroups)
    setTravellers(data.travellers)
    setTimelineEvents(data.timeline_events)
    setNotifications(data.notifications)
  }, [])

  const loadData = useCallback(
    async (silent = false) => {
      if (!tripId) {
        setLoadError({ message: 'No trip ID was specified in the URL.', isAuthError: false })
        setIsLoading(false)
        return
      }
      if (!silent) {
        setIsLoading(true)
        setLoadError(null)
      }
      try {
        const data = await divergenceService.getDashboardData(tripId)
        applyDashboardState(data)
        setLoadError(null)
      } catch (err) {
        if (!silent) {
          setTrip(null)
          setLoadedTripId(null)
          if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
            setLoadError({
              message: err.message || 'Company authorization required to view this divergence dashboard.',
              isAuthError: true,
            })
          } else {
            setLoadError({
              message:
                err instanceof Error
                  ? err.message
                  : 'Unable to load Controlled Divergence dashboard.',
              isAuthError: false,
            })
          }
        }
      } finally {
        if (!silent) setIsLoading(false)
      }
    },
    [tripId, applyDashboardState],
  )

  // Load when tripId changes + poll every 30s for live updates
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData(false)
    }, 0)
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadData(true)
      }
    }, 30_000)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(poll)
    }
  }, [loadData])

  // Auto-dismiss alert
  useEffect(() => {
    if (!feedback) return
    const t = setTimeout(() => setFeedback(null), 5000)
    return () => clearTimeout(t)
  }, [feedback])

  const handleUpdateStatus = async (subgroupId: string, newStatus: SubgroupStatus) => {
    if (!tripId) return
    try {
      const updated = await divergenceService.updateSubgroupStatus(tripId, subgroupId, newStatus)
      applyDashboardState(updated)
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
    if (!tripId) return
    setIsReassigning(true)
    try {
      const updated = await divergenceService.reassignTraveller(
        tripId,
        travellerId,
        targetSubgroupId,
      )
      applyDashboardState(updated)
      setFeedback({
        variant: 'info',
        message: 'Traveller was successfully moved to the selected subgroup.',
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
    if (!tripId) return
    try {
      const updated = await divergenceService.broadcastAlert(tripId, title, message, 'important')
      applyDashboardState(updated)
      setFeedback({
        variant: 'info',
        message: 'Advisory alert sent and persisted.',
      })
    } catch (e) {
      setFeedback({
        variant: 'error',
        message: e instanceof Error ? e.message : 'Could not send broadcast alert.',
      })
    }
  }

  const handleResetData = async () => {
    if (!tripId) return
    if (window.confirm('Reset live subgroup reunion statuses back to Diverged? Trip and subgroup records will be preserved.')) {
      try {
        const fresh = await divergenceService.resetData(tripId)
        applyDashboardState(fresh)
        setFeedback({
          variant: 'info',
          message: 'Subgroup reunion statuses reset to Diverged.',
        })
      } catch (e) {
        setFeedback({
          variant: 'error',
          message: e instanceof Error ? e.message : 'Could not reset subgroup statuses.',
        })
      }
    }
  }

  const handleCreateSubgroup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tripId || !newGroupName.trim()) return
    setCreatingSubgroup(true)
    try {
      const updated = await divergenceService.createSubgroup(tripId, {
        name: newGroupName.trim(),
        category: newGroupCategory,
        leader_name: newLeaderName.trim() || undefined,
        leader_phone: newLeaderPhone.trim() || undefined,
        activity_name: newActivityName.trim() || undefined,
        location_name: newLocationName.trim() || undefined,
      })
      applyDashboardState(updated)
      setNewGroupName('')
      setNewLeaderName('')
      setNewLeaderPhone('')
      setNewActivityName('')
      setNewLocationName('')
      setShowCreateSubgroup(false)
      setFeedback({
        variant: 'success',
        message: 'Subgroup configured and saved to database.',
      })
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Could not create subgroup.',
      })
    } finally {
      setCreatingSubgroup(false)
    }
  }

  const activeTrip = loadedTripId === tripId ? trip : null

  if (isLoading && !activeTrip) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4">
        <Spinner size="lg" />
        <p className="text-sm font-medium text-ink/60">
          Loading Controlled Divergence live dashboard...
        </p>
      </div>
    )
  }

  if (loadError || !activeTrip) {
    return (
      <div className="space-y-4 py-8">
        <AlertBanner
          variant={loadError?.isAuthError ? 'error' : 'warning'}
          title={loadError?.isAuthError ? 'Company Authorization Required' : 'Divergence Dashboard Unavailable'}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError?.message || 'Could not load trip divergence data.'}</span>
            {!loadError?.isAuthError && (
              <Button size="sm" variant="outline" onClick={() => void loadData(false)}>
                Retry
              </Button>
            )}
          </div>
        </AlertBanner>
      </div>
    )
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Floating Action Banner */}
      {feedback && (
        <AlertBanner variant={feedback.variant} className="shadow-sm transition-all">
          {feedback.message}
        </AlertBanner>
      )}

      {/* SECTION 1: Trip Overview & View Switcher */}
      <TripOverviewHeader
        trip={activeTrip}
        activeSubgroupsCount={subgroups.length}
        isTravellerView={isTravellerView}
        onToggleView={() => setIsTravellerView(!isTravellerView)}
        onResetData={handleResetData}
        onOpenCreateSubgroup={() => setShowCreateSubgroup((v) => !v)}
      />

      {showCreateSubgroup && !isTravellerView && (
        <form
          onSubmit={handleCreateSubgroup}
          className="rounded-xl border border-navy/15 bg-white p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy">Configure New Subgroup</h2>
            <Button type="button" size="sm" variant="ghost" onClick={() => setShowCreateSubgroup(false)}>
              Cancel
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Subgroup Name *"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="e.g. Tea Estate Walkers"
              required
            />
            <Input
              label="Coordinator Name"
              value={newLeaderName}
              onChange={(e) => setNewLeaderName(e.target.value)}
              placeholder="Optional coordinator"
            />
            <Input
              label="Coordinator Phone"
              value={newLeaderPhone}
              onChange={(e) => setNewLeaderPhone(e.target.value)}
              placeholder="Optional phone"
            />
            <Input
              label="Assigned Activity"
              value={newActivityName}
              onChange={(e) => setNewActivityName(e.target.value)}
              placeholder="e.g. Eravikulam Trek"
            />
            <Input
              label="Activity Location"
              value={newLocationName}
              onChange={(e) => setNewLocationName(e.target.value)}
              placeholder="e.g. Rajamala Gate"
            />
            <div className="space-y-1">
              <label className="block text-sm font-medium text-navy">Category</label>
              <select
                value={newGroupCategory}
                onChange={(e) => setNewGroupCategory(e.target.value)}
                className="w-full rounded-lg border border-navy/20 bg-white px-3 py-2 text-sm text-navy"
              >
                <option value="sightseeing">Sightseeing</option>
                <option value="adventure">Adventure</option>
                <option value="relaxation">Relaxation</option>
              </select>
            </div>
          </div>
          <Button type="submit" size="sm" disabled={creatingSubgroup || !newGroupName.trim()}>
            {creatingSubgroup ? 'Saving…' : 'Save Subgroup'}
          </Button>
        </form>
      )}

      {/* VIEW CONDITIONAL: TRAVELLER VIEW vs COORDINATOR DASHBOARD */}
      {isTravellerView ? (
        <TravellerDivergenceView
          trip={activeTrip}
          subgroups={subgroups}
          travellers={travellers}
          onBackToCoordinator={() => setIsTravellerView(false)}
        />
      ) : (
        <div className="space-y-8">
          <section>
            <ReunionStatusSection
              trip={activeTrip}
              subgroups={subgroups}
              onUpdateStatus={handleUpdateStatus}
              onInspectSubgroup={(id) => {
                setSelectedSubgroupForMap(id)
                document.getElementById('map-section')?.scrollIntoView({ behavior: 'smooth' })
              }}
            />
          </section>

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

          <section id="map-section">
            <DivergenceMap
              trip={activeTrip}
              subgroups={subgroups}
              selectedSubgroupId={selectedSubgroupForMap}
              onSelectSubgroup={(id) => setSelectedSubgroupForMap(id)}
            />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <section>
              <DivergenceTimelineView events={timelineEvents} />
            </section>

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
        traveller={reassigningTraveller}
        subgroups={subgroups}
        onClose={() => setReassigningTraveller(null)}
        onConfirmReassign={handleConfirmReassign}
        isLoading={isReassigning}
      />
    </div>
  )
}
