import { useState, useEffect, useTransition } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  Button,
  Spinner,
  AlertBanner,
  Badge,
  EmptyState,
} from '../../components/ui'
import type {
  ApprovalTrip,
  GeneratedItineraryOption,
  ItineraryOptionSummary,
  ApprovalActivity,
} from '../../types/approval'
import { itineraryApprovalService } from '../../services/itineraryApprovalService'
import OptionCard from './approval/OptionCard'
import DayItineraryCard from './approval/DayItineraryCard'
import ActivityEditModal from './approval/ActivityEditModal'
import ApprovalConfirmModal from './approval/ApprovalConfirmModal'
import RejectConfirmModal from './approval/RejectConfirmModal'
import DeleteConfirmModal from './approval/DeleteConfirmModal'
import TravellerPreviewModal from './approval/TravellerPreviewModal'

export default function ItineraryApproval() {
  const { tripId: routeTripId } = useParams<{ tripId: string }>()
  const tripId = routeTripId || 'TRIP001'

  const [, startTransition] = useTransition()

  // Data state
  const [trip, setTrip] = useState<ApprovalTrip | null>(null)
  const [optionsSummary, setOptionsSummary] = useState<ItineraryOptionSummary[]>([])
  const [selectedOptionId, setSelectedOptionId] = useState<string>('')
  const [currentOption, setCurrentOption] = useState<GeneratedItineraryOption | null>(null)
  const [originalOptionState, setOriginalOptionState] = useState<string>('')

  // Loading & Feedback states
  const [isLoadingTrip, setIsLoadingTrip] = useState<boolean>(true)
  const [isLoadingOption, setIsLoadingOption] = useState<boolean>(false)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [isApproving, setIsApproving] = useState<boolean>(false)
  const [isRejecting, setIsRejecting] = useState<boolean>(false)
  const [notification, setNotification] = useState<{
    variant: 'success' | 'info' | 'warning' | 'error'
    title?: string
    message: string
  } | null>(null)

  // Modals state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingActivity, setEditingActivity] = useState<ApprovalActivity | null>(null)
  const [editingTargetDay, setEditingTargetDay] = useState<number>(1)

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [deletingActivity, setDeletingActivity] = useState<ApprovalActivity | null>(null)
  const [deletingTargetDay, setDeletingTargetDay] = useState<number>(1)

  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false)
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false)
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false)

  // Track if current option has unsaved changes
  const hasUnsavedChanges = Boolean(
    currentOption &&
    originalOptionState &&
    JSON.stringify(currentOption) !== originalOptionState
  )

  // Auto-dismiss notifications after 6 seconds
  useEffect(() => {
    if (!notification) return
    const timer = setTimeout(() => {
      setNotification(null)
    }, 6000)
    return () => clearTimeout(timer)
  }, [notification])

  // Initial data load: trip metadata and option summaries
  useEffect(() => {
    let isMounted = true

    async function loadInitialData() {
      setIsLoadingTrip(true)
      try {
        const [tripData, summaries] = await Promise.all([
          itineraryApprovalService.getTripDetails(tripId),
          itineraryApprovalService.getItineraryOptions(tripId),
        ])

        if (!isMounted) return
        setTrip(tripData)
        setOptionsSummary(summaries)

        // Select the balanced option by default, or the first option
        const defaultOpt =
          summaries.find((s) => s.style === 'balanced') || summaries[0]
        if (defaultOpt) {
          setSelectedOptionId(defaultOpt.option_id)
        }
      } catch (err) {
        if (!isMounted) return
        setNotification({
          variant: 'error',
          title: 'Failed to load trip',
          message: err instanceof Error ? err.message : 'An unexpected error occurred.',
        })
      } finally {
        if (isMounted) setIsLoadingTrip(false)
      }
    }

    loadInitialData()

    return () => {
      isMounted = false
    }
  }, [tripId])

  // Load complete day-wise details whenever selectedOptionId changes
  useEffect(() => {
    if (!selectedOptionId) return

    let isMounted = true

    itineraryApprovalService
      .getOptionDetails(tripId, selectedOptionId)
      .then((details) => {
        if (!isMounted) return
        setCurrentOption(details)
        setOriginalOptionState(JSON.stringify(details))
        setIsLoadingOption(false)
      })
      .catch((err) => {
        if (!isMounted) return
        setNotification({
          variant: 'error',
          title: 'Failed to load itinerary option',
          message: err instanceof Error ? err.message : 'Could not fetch option details.',
        })
        setIsLoadingOption(false)
      })

    return () => {
      isMounted = false
    }
  }, [tripId, selectedOptionId])

  // Switch active option
  const handleSelectOption = (optionId: string) => {
    if (optionId === selectedOptionId) return

    if (hasUnsavedChanges) {
      const confirmSwitch = window.confirm(
        'You have unsaved edits in the current itinerary option. Switching options will discard unsaved local edits. Do you wish to proceed?'
      )
      if (!confirmSwitch) return
    }

    setIsLoadingOption(true)
    startTransition(() => {
      setSelectedOptionId(optionId)
    })
  }

  // Reload option summaries (to update badge statuses on cards)
  const refreshSummaries = async () => {
    try {
      const summaries = await itineraryApprovalService.getItineraryOptions(tripId)
      setOptionsSummary(summaries)
    } catch (e) {
      console.warn('Could not refresh option summaries', e)
    }
  }

  // --- ACTIVITY ACTIONS ---

  const handleOpenAddActivity = (dayNumber: number) => {
    setEditingActivity(null)
    setEditingTargetDay(dayNumber)
    setIsEditModalOpen(true)
  }

  const handleOpenEditActivity = (activity: ApprovalActivity, dayNumber: number) => {
    setEditingActivity(activity)
    setEditingTargetDay(dayNumber)
    setIsEditModalOpen(true)
  }

  const handleSaveActivityModal = (
    savedActivity: ApprovalActivity,
    targetDayNumber: number
  ) => {
    if (!currentOption) return

    const newOption: GeneratedItineraryOption = JSON.parse(JSON.stringify(currentOption))

    if (editingActivity) {
      // Editing existing activity
      // Remove from previous day
      newOption.days = newOption.days.map((day) => {
        if (day.day_number === editingTargetDay) {
          return {
            ...day,
            activities: day.activities.filter(
              (a) => a.activity_id !== savedActivity.activity_id
            ),
          }
        }
        return day
      })

      // Insert into target day
      const targetDay = newOption.days.find((d) => d.day_number === targetDayNumber)
      if (targetDay) {
        targetDay.activities.push(savedActivity)
        // Sort chronologically by start_time
        targetDay.activities.sort((a, b) => a.start_time.localeCompare(b.start_time))
      }
    } else {
      // Creating new activity
      // Collect all activities across days to ensure unique activity_id
      const allActivities = newOption.days.flatMap((d) => d.activities)
      const newId = itineraryApprovalService.generateNewActivityId(allActivities)
      const activityWithId: ApprovalActivity = {
        ...savedActivity,
        activity_id: newId,
      }

      const targetDay = newOption.days.find((d) => d.day_number === targetDayNumber)
      if (targetDay) {
        targetDay.activities.push(activityWithId)
        targetDay.activities.sort((a, b) => a.start_time.localeCompare(b.start_time))
      }
    }

    setCurrentOption(newOption)
    setNotification({
      variant: 'info',
      title: editingActivity ? 'Activity Updated' : 'Activity Added',
      message: `"${savedActivity.name}" was ${editingActivity ? 'updated' : 'added'} locally. Click "Save Changes" to persist.`,
    })
  }

  const handleOpenDeleteActivity = (activity: ApprovalActivity, dayNumber: number) => {
    setDeletingActivity(activity)
    setDeletingTargetDay(dayNumber)
    setIsDeleteModalOpen(true)
  }

  const handleConfirmDeleteActivity = () => {
    if (!currentOption || !deletingActivity) return

    const newOption: GeneratedItineraryOption = JSON.parse(JSON.stringify(currentOption))
    const day = newOption.days.find((d) => d.day_number === deletingTargetDay)
    if (day) {
      day.activities = day.activities.filter(
        (a) => a.activity_id !== deletingActivity.activity_id
      )
    }

    setCurrentOption(newOption)
    setIsDeleteModalOpen(false)
    setDeletingActivity(null)
    setNotification({
      variant: 'warning',
      title: 'Activity Removed',
      message: `"${deletingActivity.name}" was removed locally. Click "Save Changes" to persist.`,
    })
  }

  // --- SAVE LOCAL EDITS ---

  const handleSaveChanges = async () => {
    if (!currentOption) return
    setIsSaving(true)

    try {
      const result = await itineraryApprovalService.saveLocalOptionEdits(
        tripId,
        currentOption
      )
      setCurrentOption(result.option)
      setOriginalOptionState(JSON.stringify(result.option))
      await refreshSummaries()

      setNotification({
        variant: 'success',
        title: 'Changes Saved',
        message: result.message,
      })
    } catch (err) {
      setNotification({
        variant: 'error',
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Could not save local edits.',
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDiscardChanges = () => {
    if (!originalOptionState) return
    if (window.confirm('Discard all unsaved edits for this option?')) {
      setCurrentOption(JSON.parse(originalOptionState))
      setNotification({
        variant: 'info',
        message: 'Unsaved edits were discarded.',
      })
    }
  }

  // --- APPROVAL WORKFLOW ---

  const handleConfirmApproval = async () => {
    if (!currentOption) return
    setIsApproving(true)

    try {
      // First ensure any pending local edits are saved
      if (hasUnsavedChanges) {
        await itineraryApprovalService.saveLocalOptionEdits(tripId, currentOption)
      }

      const result = await itineraryApprovalService.approveOption(
        tripId,
        currentOption.option_id
      )

      setCurrentOption(result.updatedOption)
      setOriginalOptionState(JSON.stringify(result.updatedOption))
      await refreshSummaries()

      setIsApprovalModalOpen(false)
      setNotification({
        variant: 'success',
        title: 'Itinerary Approved!',
        message: `Option "${currentOption.option_id}" is now officially approved for this trip.`,
      })
    } catch (err) {
      setNotification({
        variant: 'error',
        title: 'Approval Failed',
        message: err instanceof Error ? err.message : 'Could not approve itinerary.',
      })
    } finally {
      setIsApproving(false)
    }
  }

  // --- REJECTION WORKFLOW ---

  const handleConfirmRejection = async (rejectionReason: string) => {
    if (!currentOption) return
    setIsRejecting(true)

    try {
      const result = await itineraryApprovalService.rejectOption(
        tripId,
        currentOption.option_id,
        rejectionReason
      )

      setCurrentOption(result.updatedOption)
      setOriginalOptionState(JSON.stringify(result.updatedOption))
      await refreshSummaries()

      setIsRejectModalOpen(false)
      setNotification({
        variant: 'warning',
        title: 'Itinerary Rejected',
        message: result.message,
      })
    } catch (err) {
      setNotification({
        variant: 'error',
        title: 'Rejection Failed',
        message: err instanceof Error ? err.message : 'Could not reject itinerary.',
      })
    } finally {
      setIsRejecting(false)
    }
  }

  // Reset demo data helper
  const handleResetDemoData = async () => {
    if (
      window.confirm(
        'Reset all itinerary options for this trip back to initial demo state?'
      )
    ) {
      await itineraryApprovalService.resetMockData(tripId)
      window.location.reload()
    }
  }

  const isCurrentApproved = currentOption?.status === 'approved'
  const isCurrentRejected = currentOption?.status === 'rejected'

  if (isLoadingTrip) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center space-y-4">
        <Spinner size="lg" />
        <p className="text-sm font-medium text-slate-600">
          Loading itinerary approval dashboard...
        </p>
      </div>
    )
  }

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
        <span className="font-mono text-slate-700">{trip?.trip_id || tripId}</span>
        <span>/</span>
        <span className="text-brand-600 font-semibold">Itinerary Approval</span>
      </nav>

      {/* Floating Notification Banner */}
      {notification && (
        <AlertBanner
          variant={notification.variant}
          title={notification.title}
          className="shadow-sm transition-all"
        >
          {notification.message}
        </AlertBanner>
      )}

      {/* SECTION A: Page Header */}
      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-brand-50 px-3 py-1 font-mono text-xs font-semibold text-brand-700 border border-brand-100">
                {trip?.trip_id || tripId}
              </span>
              <Badge variant={isCurrentApproved ? 'success' : 'warning'}>
                {trip?.status || 'In Review'}
              </Badge>
            </div>

            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              Itinerary Approval
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Review, customise and approve AI-generated travel itineraries.
            </p>
          </div>

          {/* Trip Meta Badges */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-100 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-slate-700">
              <span className="text-brand-600">📍</span>
              <span><strong>Trip:</strong> {trip?.title} ({trip?.destination})</span>
            </div>
            <span className="text-slate-300">|</span>
            <div className="flex items-center gap-1.5 font-medium text-slate-700">
              <span className="text-brand-600">👥</span>
              <span>{trip?.traveller_count || 18} Travellers</span>
            </div>
            {trip?.start_date && (
              <>
                <span className="text-slate-300">|</span>
                <div className="flex items-center gap-1.5 font-medium text-slate-700">
                  <span className="text-brand-600">📅</span>
                  <span>{trip.start_date} – {trip.end_date}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* SECTION B: Itinerary Options Overview (Relaxed, Balanced, Adventure) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Generated Itinerary Options</h2>
            <p className="text-xs text-slate-500">
              Compare the 3 AI-generated styles tailored to different pace and comfort profiles.
            </p>
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={handleResetDemoData}
            className="text-xs text-slate-400 hover:text-slate-600"
            title="Reset storage to original demo data"
          >
            ↺ Reset Demo Data
          </Button>
        </div>

        {optionsSummary.length === 0 ? (
          <EmptyState
            title="No Itinerary Options Available"
            description="The AI has not generated options for this trip yet or options could not be retrieved."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {optionsSummary.map((summary) => (
              <OptionCard
                key={summary.option_id}
                option={summary}
                isSelected={summary.option_id === selectedOptionId}
                onSelect={() => handleSelectOption(summary.option_id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* SECTION C & D: Detailed Itinerary View & Approval Workflow */}
      <section className="space-y-6">
        {/* Selected Option Sticky Actions Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Left title & summary */}
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-slate-400">
                  {currentOption?.option_id}
                </span>
                <h3 className="text-lg font-bold text-slate-900 capitalize">
                  {currentOption?.style} Itinerary Schedule
                </h3>
                {isCurrentApproved && (
                  <Badge variant="success">Approved</Badge>
                )}
                {isCurrentRejected && (
                  <Badge variant="danger">Rejected</Badge>
                )}
                {!isCurrentApproved && !isCurrentRejected && (
                  <Badge variant="warning">Pending Approval</Badge>
                )}

                {hasUnsavedChanges && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 animate-pulse">
                    ● Unsaved Changes
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 max-w-2xl">
                {currentOption?.summary}
              </p>
            </div>

            {/* Right Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Preview Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsPreviewModalOpen(true)}
                className="text-xs font-semibold"
              >
                👁️ Preview Itinerary
              </Button>

              {/* Save Changes Button */}
              {hasUnsavedChanges && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDiscardChanges}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    Discard
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={isSaving}
                    onClick={handleSaveChanges}
                    className="text-xs font-semibold shadow-xs"
                  >
                    💾 Save Changes
                  </Button>
                </>
              )}

              {/* Reject Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsRejectModalOpen(true)}
                disabled={isApproving || isRejecting}
                className="text-xs font-semibold text-red-600 border-red-300 hover:bg-red-50 hover:text-red-700"
              >
                ✕ Reject Itinerary
              </Button>

              {/* Approve Button */}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsApprovalModalOpen(true)}
                disabled={isCurrentApproved || isApproving || isRejecting}
                className={`text-xs font-semibold shadow-xs ${
                  isCurrentApproved
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed hover:bg-slate-200'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {isCurrentApproved ? '✓ Already Approved' : '✓ Approve Itinerary'}
              </Button>
            </div>
          </div>
        </div>

        {/* Detailed Days & Activities */}
        {isLoadingOption ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center space-y-3 rounded-2xl border border-slate-200 bg-white p-12">
            <Spinner size="md" />
            <p className="text-xs font-medium text-slate-500">
              Loading itinerary timeline...
            </p>
          </div>
        ) : !currentOption || currentOption.days.length === 0 ? (
          <EmptyState
            title="No Days Configured"
            description="This itinerary option does not have any scheduled days."
          />
        ) : (
          <div className="space-y-5">
            {currentOption.days.map((day) => (
              <DayItineraryCard
                key={day.day_number}
                day={day}
                onEditActivity={handleOpenEditActivity}
                onDeleteActivity={handleOpenDeleteActivity}
                onAddActivity={handleOpenAddActivity}
              />
            ))}
          </div>
        )}
      </section>

      {/* --- MODALS --- */}

      {/* 1. Activity Add / Edit Modal */}
      <ActivityEditModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveActivityModal}
        activity={editingActivity}
        dayNumber={editingTargetDay}
        availableDays={currentOption?.days.map((d) => d.day_number) || [1]}
      />

      {/* 2. Delete Activity Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false)
          setDeletingActivity(null)
        }}
        onConfirm={handleConfirmDeleteActivity}
        activity={deletingActivity}
        dayNumber={deletingTargetDay}
      />

      {/* 3. Approval Confirmation Modal */}
      <ApprovalConfirmModal
        isOpen={isApprovalModalOpen}
        onClose={() => setIsApprovalModalOpen(false)}
        onConfirm={handleConfirmApproval}
        option={currentOption}
        isLoading={isApproving}
      />

      {/* 4. Reject Confirmation Modal */}
      <RejectConfirmModal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        onConfirm={handleConfirmRejection}
        option={currentOption}
        isLoading={isRejecting}
      />

      {/* 5. Customer/Traveller Preview Modal */}
      <TravellerPreviewModal
        isOpen={isPreviewModalOpen}
        onClose={() => setIsPreviewModalOpen(false)}
        option={currentOption}
        trip={trip}
      />
    </div>
  )
}
