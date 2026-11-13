import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Spinner,
  AlertBanner,
  Badge,
  EmptyState,
} from '../../components/ui'
import type {
  ItineraryOptionDetails,
  TravellerTripDetails,
  TravellerSelectionRecord,
} from '../../types/travellerOptions'
import type { ItineraryStyle } from '../../types/approval'
import { travellerOptionsService } from '../../services/travellerOptionsService'
import TravellerOptionCard from './options/TravellerOptionCard'
import OptionsCompareTable from './options/OptionsCompareTable'
import DayWiseItineraryTimeline from './options/DayWiseItineraryTimeline'
import SelectionConfirmModal from './options/SelectionConfirmModal'

export default function ItineraryOptions() {
  const tripId = 'TRIP001'

  // Data state
  const [trip, setTrip] = useState<TravellerTripDetails | null>(null)
  const [options, setOptions] = useState<ItineraryOptionDetails[]>([])
  const [selectedRecord, setSelectedRecord] = useState<TravellerSelectionRecord | null>(null)
  const [quizRecommendedStyle, setQuizRecommendedStyle] = useState<ItineraryStyle | null>(null)

  // Loading & error states
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isSavingSelection, setIsSavingSelection] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [notification, setNotification] = useState<{
    variant: 'success' | 'info' | 'warning' | 'error'
    title?: string
    message: string
  } | null>(null)

  // Navigation / Modal state
  // null = overview/comparison mode; non-null = viewing specific full itinerary
  const [inspectedOption, setInspectedOption] = useState<ItineraryOptionDetails | null>(null)
  const [confirmingOption, setConfirmingOption] = useState<ItineraryOptionDetails | null>(null)

  // Initial data loading
  useEffect(() => {
    let isMounted = true

    async function loadData() {
      setIsLoading(true)
      try {
        const [tripData, optionsData, existingSelection] = await Promise.all([
          travellerOptionsService.getTripDetails(tripId),
          travellerOptionsService.getItineraryOptions(tripId),
          travellerOptionsService.getSelectedOption(tripId),
        ])

        if (!isMounted) return
        setTrip(tripData)
        setOptions(optionsData)
        setSelectedRecord(existingSelection)
        setQuizRecommendedStyle(travellerOptionsService.getQuizRecommendation())
      } catch (err) {
        if (!isMounted) return
        setError(err instanceof Error ? err.message : 'Failed to load itinerary options.')
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    loadData()

    return () => {
      isMounted = false
    }
  }, [tripId])

  // Auto-dismiss notification after 6 seconds
  useEffect(() => {
    if (!notification) return
    const timer = setTimeout(() => {
      setNotification(null)
    }, 6000)
    return () => clearTimeout(timer)
  }, [notification])

  // --- SELECTION ACTIONS ---

  const handleOpenChooseModal = (option: ItineraryOptionDetails) => {
    setConfirmingOption(option)
  }

  const handleConfirmSelection = async () => {
    if (!confirmingOption) return
    setIsSavingSelection(true)

    try {
      const record = await travellerOptionsService.saveTravellerSelection(
        tripId,
        confirmingOption.option_id,
        confirmingOption.style
      )
      setSelectedRecord(record)
      setConfirmingOption(null)
      setNotification({
        variant: 'success',
        title: 'Option Selected!',
        message: `Your preference for the ${confirmingOption.title} has been recorded locally for this session.`,
      })
    } catch (e) {
      setNotification({
        variant: 'error',
        title: 'Selection Failed',
        message: e instanceof Error ? e.message : 'Could not record selection.',
      })
    } finally {
      setIsSavingSelection(false)
    }
  }

  const handleClearSelection = async () => {
    await travellerOptionsService.clearSelection(tripId)
    setSelectedRecord(null)
    setNotification({
      variant: 'info',
      message: 'Your selection was cleared. You can choose any of the options below.',
    })
  }

  // --- FULL ITINERARY VIEW ---

  const handleViewFullItinerary = (option: ItineraryOptionDetails) => {
    setInspectedOption(option)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBackToComparison = () => {
    setInspectedOption(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4">
        <Spinner size="lg" />
        <p className="text-sm font-medium text-slate-600">
          Loading itinerary options for Munnar...
        </p>
      </div>
    )
  }

  if (error || !trip) {
    return (
      <EmptyState
        title="Could Not Load Itineraries"
        description={error || 'An unexpected error occurred while loading itinerary options.'}
        action={
          <Button variant="primary" onClick={() => window.location.reload()}>
            Retry
          </Button>
        }
      />
    )
  }

  const selectedOptionDetails = options.find(
    (o) => o.option_id === selectedRecord?.option_id
  )

  return (
    <div className="space-y-8 pb-16">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Link to="/" className="hover:text-brand-600 transition-colors">
          Home
        </Link>
        <span>/</span>
        <span className="text-slate-400">Traveller</span>
        <span>/</span>
        <span className="text-brand-600 font-semibold">Itinerary Options</span>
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
      <header className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-brand-50 px-3 py-1 font-mono text-xs font-bold text-brand-700 border border-brand-100">
                {trip.trip_id}
              </span>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
                📍 {trip.destination}
              </span>
              {selectedRecord && (
                <Badge variant="success" className="text-xs">
                  ✓ Option Selected: {selectedOptionDetails?.title || selectedRecord.style}
                </Badge>
              )}
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {trip.title}
            </h1>

            <p className="text-base text-slate-600">
              {trip.intro_message}
            </p>
          </div>

          {/* Trip Meta Badges */}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-50 p-4 border border-slate-100 text-xs sm:self-start">
            <div className="font-semibold text-slate-700">
              📅 {trip.total_days} Days
            </div>
            <span className="text-slate-300">|</span>
            <div className="font-semibold text-slate-700">
              {trip.start_date} to {trip.end_date}
            </div>
            <span className="text-slate-300">|</span>
            <div className="font-semibold text-slate-700">
              👥 {trip.group_size} Travellers
            </div>
          </div>
        </div>

        {/* Quiz recommendation notice if completed */}
        {quizRecommendedStyle && (
          <div className="mt-5 flex items-center justify-between rounded-2xl bg-accent/30 p-3.5 border border-accent/60 text-xs text-brand-900">
            <div className="flex items-center gap-2">
              <span className="text-base">✨</span>
              <span>
                Based on your completed Preference Quiz, the{' '}
                <strong className="capitalize underline">{quizRecommendedStyle} Itinerary</strong> is
                your recommended match!
              </span>
            </div>
            <Link
              to="/traveller/quiz"
              className="font-bold underline hover:text-brand-700 shrink-0 hidden sm:inline"
            >
              Retake Quiz
            </Link>
          </div>
        )}

        {/* Selected Banner Reminder */}
        {selectedRecord && (
          <div className="mt-4 flex items-center justify-between rounded-2xl bg-emerald-50 p-3.5 border border-emerald-200 text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <span>✓</span>
              <span>
                You chose the <strong>{selectedOptionDetails?.title}</strong> as your preferred group itinerary.
              </span>
            </div>
            <button
              type="button"
              onClick={handleClearSelection}
              className="text-xs font-semibold text-emerald-800 underline hover:text-emerald-950 cursor-pointer"
            >
              Change Selection
            </button>
          </div>
        )}
      </header>

      {/* MAIN VIEW: FULL ITINERARY VIEW vs CARDS & COMPARISON */}
      {inspectedOption ? (
        /* SECTION D: Full Day-Wise Itinerary View */
        <DayWiseItineraryTimeline
          option={inspectedOption}
          isSelected={inspectedOption.option_id === selectedRecord?.option_id}
          onBackToComparison={handleBackToComparison}
          onChooseOption={() => handleOpenChooseModal(inspectedOption)}
        />
      ) : (
        /* SECTIONS B & C: Three Option Cards + Comparison Table */
        <div className="space-y-12">
          {/* SECTION B: Three Option Cards */}
          <section className="space-y-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Explore Three Itinerary Styles
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Select between a slower-paced relaxing retreat, a classic sightseeing balance, or an active adventure.
              </p>
            </div>

            {options.length === 0 ? (
              <EmptyState
                title="No Options Generated Yet"
                description="Itinerary options for this trip are being generated by the group planning team."
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {options.map((opt) => (
                  <TravellerOptionCard
                    key={opt.option_id}
                    option={opt}
                    isSelected={opt.option_id === selectedRecord?.option_id}
                    isRecommended={opt.style === quizRecommendedStyle}
                    onViewFullItinerary={() => handleViewFullItinerary(opt)}
                    onChooseOption={() => handleOpenChooseModal(opt)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* SECTION C: Side-by-Side Comparison Matrix */}
          <section className="space-y-4">
            <OptionsCompareTable
              options={options}
              selectedOptionId={selectedRecord?.option_id || null}
              onChooseOption={handleOpenChooseModal}
              onViewFullItinerary={handleViewFullItinerary}
            />
          </section>
        </div>
      )}

      {/* SECTION E: Selection Confirmation Dialog */}
      <SelectionConfirmModal
        isOpen={Boolean(confirmingOption)}
        onClose={() => setConfirmingOption(null)}
        onConfirm={handleConfirmSelection}
        option={confirmingOption}
        isLoading={isSavingSelection}
      />
    </div>
  )
}
