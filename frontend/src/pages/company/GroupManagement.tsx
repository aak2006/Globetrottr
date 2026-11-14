import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertBanner, Button, EmptyState, Spinner, buttonStyles } from '../../components/ui'
import { formatDateRange } from '../../lib/trips'
import { groupManagementService } from '../../services/groupManagementService'
import type {
  AddTravellerInput,
  GroupId,
  GroupManagementData,
  GroupTraveller,
  RegistrationStatus,
} from '../../types/groupManagement'
import AddEditTravellerModal from './group/AddEditTravellerModal'
import GroupOrganisationSection from './group/GroupOrganisationSection'
import GroupOverviewCards from './group/GroupOverviewCards'
import RemoveTravellerModal from './group/RemoveTravellerModal'
import TravellerDetailModal from './group/TravellerDetailModal'
import TravellerTable from './group/TravellerTable'

interface FeedbackBanner {
  variant: 'success' | 'error'
  message: string
}

export default function GroupManagement() {
  const { tripId = 'TRIP001' } = useParams()
  const queryClient = useQueryClient()
  const queryKey = ['group-management', tripId]

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey,
    queryFn: () => groupManagementService.getGroupManagementData(tripId),
  })

  const [banner, setBanner] = useState<FeedbackBanner | null>(null)
  const [busyTravellerId, setBusyTravellerId] = useState<string | null>(null)

  // Modal state
  const [addEditState, setAddEditState] = useState<{
    isOpen: boolean
    mode: 'add' | 'edit'
    traveller: GroupTraveller | null
  }>({ isOpen: false, mode: 'add', traveller: null })
  const [modalSubmitting, setModalSubmitting] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  const [detailTravellerId, setDetailTravellerId] = useState<string | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)

  const [removeTarget, setRemoveTarget] = useState<GroupTraveller | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const syncCache = (next: { groups: GroupManagementData['groups']; travellers: GroupTraveller[] }) => {
    queryClient.setQueryData<GroupManagementData>(queryKey, (prev) =>
      prev ? { ...prev, groups: next.groups, travellers: next.travellers } : prev,
    )
  }

  const handleOpenAdd = () => {
    setModalError(null)
    setAddEditState({ isOpen: true, mode: 'add', traveller: null })
  }

  const handleOpenEdit = (traveller: GroupTraveller) => {
    setModalError(null)
    setDetailTravellerId(null)
    setAddEditState({ isOpen: true, mode: 'edit', traveller })
  }

  const handleAddOrEditSubmit = async (values: AddTravellerInput) => {
    setModalSubmitting(true)
    setModalError(null)
    try {
      if (addEditState.mode === 'add') {
        const updated = await groupManagementService.addTraveller(tripId, values)
        syncCache(updated)
        setBanner({ variant: 'success', message: `${values.name} has been added to the trip roster.` })
      } else if (addEditState.traveller) {
        const updated = await groupManagementService.updateTraveller(
          tripId,
          addEditState.traveller.traveller_id,
          values,
        )
        syncCache(updated)
        setBanner({ variant: 'success', message: `Updated details for ${values.name}.` })
      }
      setAddEditState({ isOpen: false, mode: 'add', traveller: null })
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save traveller.')
    } finally {
      setModalSubmitting(false)
    }
  }

  const handleMoveGroup = async (travellerId: string, targetGroupId: GroupId | null) => {
    setBusyTravellerId(travellerId)
    setDetailError(null)
    try {
      const updated = await groupManagementService.assignTravellerToGroup(tripId, travellerId, targetGroupId)
      syncCache(updated)
      const traveller = updated.travellers.find((t) => t.traveller_id === travellerId)
      const groupName =
        updated.groups.find((g) => g.group_id === targetGroupId)?.name ?? 'Unassigned'
      setBanner({
        variant: 'success',
        message: `${traveller?.name ?? travellerId} assigned to ${groupName}.`,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update group assignment.'
      setBanner({ variant: 'error', message: msg })
      setDetailError(msg)
    } finally {
      setBusyTravellerId(null)
    }
  }

  const handleStatusChange = async (travellerId: string, status: RegistrationStatus) => {
    setBusyTravellerId(travellerId)
    setDetailError(null)
    try {
      const updated = await groupManagementService.updateRegistrationStatus(tripId, travellerId, status)
      syncCache(updated)
      const traveller = updated.travellers.find((t) => t.traveller_id === travellerId)
      setBanner({
        variant: 'success',
        message: `${traveller?.name ?? travellerId} marked as ${status}.`,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update registration status.'
      setBanner({ variant: 'error', message: msg })
      setDetailError(msg)
    } finally {
      setBusyTravellerId(null)
    }
  }

  const handleConfirmRemove = async () => {
    if (!removeTarget) return
    setIsDeleting(true)
    try {
      const updated = await groupManagementService.removeTraveller(tripId, removeTarget.traveller_id)
      syncCache(updated)
      if (detailTravellerId === removeTarget.traveller_id) {
        setDetailTravellerId(null)
      }
      setBanner({
        variant: 'success',
        message: `${removeTarget.name} (${removeTarget.traveller_id}) was removed from the trip.`,
      })
      setRemoveTarget(null)
    } catch (err) {
      setBanner({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Failed to remove traveller.',
      })
    } finally {
      setIsDeleting(false)
    }
  }

  const handleResetDemo = async () => {
    const updated = await groupManagementService.resetMockData(tripId)
    syncCache(updated)
    setBanner({ variant: 'success', message: 'Group management mock data restored to initial state.' })
  }

  if (isPending) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Spinner size="lg" />
        <p className="mt-3 text-sm text-ink/60">Loading group management workspace...</p>
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="space-y-4">
        <Link to="/company/dashboard" className={buttonStyles('ghost', 'sm')}>
          ← Back to Dashboard
        </Link>
        <EmptyState
          title="Could not load group management"
          description={error instanceof Error ? error.message : 'The requested trip could not be loaded.'}
          action={<Button onClick={() => refetch()}>Try again</Button>}
        />
      </div>
    )
  }

  const { trip, groups, travellers } = data
  const dates = formatDateRange(trip.start_date, trip.end_date)
  const detailTraveller = detailTravellerId
    ? travellers.find((t) => t.traveller_id === detailTravellerId) ?? null
    : null

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-navy/10 pb-6">
        <div className="space-y-1.5">
          <Link
            to="/company/dashboard"
            className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-sage hover:text-navy"
          >
            ← Back to Dashboard
          </Link>
          <h1 className="font-display text-4xl font-bold text-navy">Group Management</h1>
          <p className="text-sm text-ink/70">Manage travellers and organise your trip groups.</p>
          <p className="pt-1 text-xs font-medium text-navy/80">
            {[trip.title, trip.destination, dates, `Trip ID: ${trip.trip_id}`].filter(Boolean).join(' · ')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/company/trips/${trip.trip_id}/divergence`}
            className={buttonStyles('outline', 'sm')}
          >
            Controlled Divergence
          </Link>
          <Button variant="ghost" size="sm" onClick={handleResetDemo}>
            Reset Mock Data
          </Button>
          <Button size="md" onClick={handleOpenAdd}>
            + Add Traveller
          </Button>
        </div>
      </header>

      {banner && (
        <AlertBanner variant={banner.variant} className="items-center justify-between">
          <div className="flex flex-1 items-center justify-between gap-3">
            <span className="text-sm font-medium">{banner.message}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-semibold underline opacity-80 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        </AlertBanner>
      )}

      <GroupOverviewCards travellers={travellers} groups={groups} />

      <GroupOrganisationSection
        groups={groups}
        travellers={travellers}
        busyTravellerId={busyTravellerId}
        onMoveTraveller={handleMoveGroup}
        onSelectTraveller={(t) => {
          setDetailError(null)
          setDetailTravellerId(t.traveller_id)
        }}
      />

      <TravellerTable
        travellers={travellers}
        groups={groups}
        onView={(t) => {
          setDetailError(null)
          setDetailTravellerId(t.traveller_id)
        }}
        onEdit={handleOpenEdit}
        onRemove={(t) => setRemoveTarget(t)}
        onAddTraveller={handleOpenAdd}
      />

      <AddEditTravellerModal
        isOpen={addEditState.isOpen}
        mode={addEditState.mode}
        traveller={addEditState.traveller}
        groups={groups}
        allTravellers={travellers}
        isSubmitting={modalSubmitting}
        submitError={modalError}
        onClose={() => setAddEditState({ isOpen: false, mode: 'add', traveller: null })}
        onSubmit={handleAddOrEditSubmit}
      />

      <TravellerDetailModal
        traveller={detailTraveller}
        groups={groups}
        allTravellers={travellers}
        isBusy={!!detailTraveller && busyTravellerId === detailTraveller.traveller_id}
        errorMessage={detailError}
        onClose={() => setDetailTravellerId(null)}
        onEdit={handleOpenEdit}
        onRemove={(t) => {
          setDetailTravellerId(null)
          setRemoveTarget(t)
        }}
        onChangeGroup={handleMoveGroup}
        onChangeStatus={handleStatusChange}
      />

      <RemoveTravellerModal
        traveller={removeTarget}
        isDeleting={isDeleting}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemove}
      />
    </div>
  )
}
