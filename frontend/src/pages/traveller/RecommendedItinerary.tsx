import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Spinner,
  AlertBanner,
  EmptyState,
} from '../../components/ui'
import type {
  ItineraryOptionDetails,
  TravellerTripDetails,
  TravellerSelectionRecord,
} from '../../types/travellerOptions'
import type { RecommendationResult } from '../../types/recommendation'
import { recommendationService } from '../../services/recommendationService'
import { travellerOptionsService } from '../../services/travellerOptionsService'
import RecommendedHeroCard from './recommended/RecommendedHeroCard'
import PersonalisedReasonsList from './recommended/PersonalisedReasonsList'
import MatchBreakdownCard from './recommended/MatchBreakdownCard'
import RecommendedTimeline from './recommended/RecommendedTimeline'
import AlternativeOptionCards from './recommended/AlternativeOptionCards'
import ChooseConfirmModal from './recommended/ChooseConfirmModal'

export default function RecommendedItinerary() {
  const tripId = 'TRIP001'

  // Data & Recommendation state
  const [trip, setTrip] = useState<TravellerTripDetails | null>(null)
  const [recommendation, setRecommendation] = useState<RecommendationResult | null>(null)
  const [hasPreferences, setHasPreferences] = useState<boolean>(true)
  const [hasApprovedOptions, setHasApprovedOptions] = useState<boolean>(true)
  const [selectedRecord, setSelectedRecord] = useState<TravellerSelectionRecord | null>(null)

  // Timeline inspected option (defaults to best recommended option)
  const [inspectedOption, setInspectedOption] = useState<ItineraryOptionDetails | null>(null)

  // Modal & Loading states
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isSavingChoice, setIsSavingChoice] = useState<boolean>(false)
  const [confirmingOption, setConfirmingOption] = useState<ItineraryOptionDetails | null>(null)
  const [notification, setNotification] = useState<{
    variant: 'success' | 'info' | 'warning' | 'error'
    title?: string
    message: string
  } | null>(null)

  // Initial load
  useEffect(() => {
    let isMounted = true

    async function loadData() {
      setIsLoading(true)
      try {
        const [recData, existingSelection] = await Promise.all([
          recommendationService.computeRecommendation(tripId),
          travellerOptionsService.getSelectedOption(tripId),
        ])

        if (!isMounted) return

        setTrip(recData.trip)
        setHasPreferences(recData.hasPreferences)
        setHasApprovedOptions(recData.hasApprovedOptions)
        setRecommendation(recData.result)
        setSelectedRecord(existingSelection)

        if (recData.result?.bestOption) {
          setInspectedOption(recData.result.bestOption)
        }
      } catch (e) {
        console.error('Failed to compute recommendation:', e)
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

  // Helper to load sample preferences for quick testing if no quiz taken
  const handleLoadSamplePreferences = async () => {
    setIsLoading(true)
    const sample = recommendationService.getSamplePreferences()
    const recData = await recommendationService.computeRecommendation(tripId, sample)
    setTrip(recData.trip)
    setHasPreferences(true)
    setHasApprovedOptions(recData.hasApprovedOptions)
    setRecommendation(recData.result)
    if (recData.result?.bestOption) {
      setInspectedOption(recData.result.bestOption)
    }
    setIsLoading(false)
    setNotification({
      variant: 'info',
      title: 'Sample Profile Loaded',
      message: 'Demonstrating recommendation engine with a balanced cultural travel preference profile.',
    })
  }

  // --- SELECTION WORKFLOW ---

  const handleOpenConfirmModal = (option: ItineraryOptionDetails) => {
    setConfirmingOption(option)
  }

  const handleConfirmSelection = async () => {
    if (!confirmingOption) return
    setIsSavingChoice(true)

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
        title: 'Itinerary Selected!',
        message: `Your preference for the ${confirmingOption.title} has been confirmed locally for this session.`,
      })
    } catch (e) {
      setNotification({
        variant: 'error',
        title: 'Selection Failed',
        message: e instanceof Error ? e.message : 'Could not confirm selection.',
      })
    } finally {
      setIsSavingChoice(false)
    }
  }

  const handleScrollToSchedule = () => {
    const el = document.getElementById('day-schedule')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4">
        <Spinner size="lg" />
        <p className="text-sm font-medium text-slate-600">
          Calculating your personalised travel recommendation...
        </p>
      </div>
    )
  }

  // STATE 1: No approved options exist
  if (!hasApprovedOptions) {
    return (
      <div className="space-y-6">
        <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
          <Link to="/" className="hover:text-sage transition-colors">Home</Link>
          <span>/</span>
          <Link to="/traveller/dashboard" className="hover:text-sage transition-colors">Traveller</Link>
          <span>/</span>
          <span className="text-sage font-semibold">Recommended Itinerary</span>
        </nav>

        <EmptyState
          title="Itineraries Pending Company Approval"
          description="The travel company has generated itinerary options for Munnar but has not officially approved them yet. Check back soon or visit company review."
          action={
            <Link to="/company/trips/TRIP001/approval">
              <Button variant="outline">Go to Company Approval Dashboard</Button>
            </Link>
          }
        />
      </div>
    )
  }

  // STATE 2: Traveller hasn't taken the preference quiz yet
  if (!hasPreferences || !recommendation) {
    return (
      <div className="space-y-6">
        <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
          <Link to="/" className="hover:text-sage transition-colors">Home</Link>
          <span>/</span>
          <Link to="/traveller/dashboard" className="hover:text-sage transition-colors">Traveller</Link>
          <span>/</span>
          <span className="text-sage font-semibold">Recommended Itinerary</span>
        </nav>

        <div className="rounded-xl border border-navy/10 bg-white p-8 sm:p-12 text-center max-w-2xl mx-auto shadow-sm space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-xl bg-cream text-3xl border border-navy/10">
            🧭
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-navy">
            Tell Us What You Love First
          </h2>
          <p className="text-sm text-ink/70 leading-relaxed max-w-lg mx-auto">
            We haven't received your travel preferences yet. Complete our quick 2-minute quiz
            so our system can match you with the best approved itinerary for your Munnar trip.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
            <Link to="/traveller/quiz">
              <Button variant="primary" size="lg" className="font-bold shadow-xs">
                Take Preference Quiz →
              </Button>
            </Link>
            <Button
              variant="outline"
              size="lg"
              onClick={handleLoadSamplePreferences}
              className="text-xs text-ink/70"
            >
              Demo with Sample Preferences
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const { bestOption, alternativeApprovedOptions, overallScore, categoryScores, matchingReasons } =
    recommendation
  const isBestSelected = selectedRecord?.option_id === bestOption.option_id
  const currentlyDisplayedOption = inspectedOption || bestOption
  const isViewingBestOption = currentlyDisplayedOption.option_id === bestOption.option_id

  return (
    <div className="space-y-10 pb-16">
      {/* Top Breadcrumb Navigation */}
      <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
        <Link to="/" className="hover:text-sage transition-colors">Home</Link>
        <span>/</span>
        <Link to="/traveller/dashboard" className="hover:text-sage transition-colors">Traveller</Link>
        <span>/</span>
        <span className="text-sage font-semibold">Recommended Itinerary</span>
      </nav>

      {/* Floating Notification */}
      {notification && (
        <AlertBanner
          variant={notification.variant}
          title={notification.title}
          className="shadow-sm transition-all"
        >
          {notification.message}
        </AlertBanner>
      )}

      {/* SECTION 3: Page Header */}
      <header className="rounded-xl border border-navy/10 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-cream px-3 py-1 font-mono text-xs font-bold text-navy border border-navy/10">
                {trip?.trip_id || tripId}
              </span>
              <span className="rounded-md bg-mint/40 px-3 py-1 text-xs font-semibold text-sage-dark border border-sage/30">
                📍 {trip?.destination || 'Munnar'}
              </span>
              {selectedRecord && (
                <span className="rounded-md bg-mint/40 px-3 py-1 text-xs font-bold text-sage-dark border border-sage/30">
                  ✓ Chosen: {selectedRecord.style.toUpperCase()}
                </span>
              )}
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
              Your Personalised Travel Plan
            </h1>

            <p className="text-base text-ink/70">
              We've matched your preferences with the best available group itinerary.
            </p>
          </div>

          {/* Trip Meta Badges */}
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-cream p-4 border border-navy/10 text-xs sm:self-start">
            <div className="font-semibold text-navy">
              <strong>Trip:</strong> {trip?.title || 'Munnar Group Getaway'}
            </div>
            <span className="text-navy/20">|</span>
            <div className="font-semibold text-navy">
              📅 {trip?.total_days || 3} Days
            </div>
            <span className="text-navy/20">|</span>
            <div className="font-semibold text-navy">
              {trip?.start_date || 'Dec 4'} to {trip?.end_date || 'Dec 6, 2026'}
            </div>
          </div>
        </div>

        {/* Retake / Edit Quiz banner link */}
        <div className="mt-5 flex items-center justify-between rounded-lg bg-cream/70 p-3.5 border border-navy/10 text-xs text-ink/70">
          <div className="flex items-center gap-2">
            <span>💡</span>
            <span>
              Recommendation calculated for your profile ({recommendation.travellerPreferences.travel_pace} pace,{' '}
              {recommendation.travellerPreferences.walking_comfort} walking).
            </span>
          </div>
          <Link
            to="/traveller/quiz"
            className="font-bold text-sage underline hover:text-sage-dark shrink-0 hidden sm:inline"
          >
            Edit Quiz Responses
          </Link>
        </div>
      </header>

      {/* SECTION 4: Recommended Itinerary Hero Card */}
      <section className="space-y-4">
        <RecommendedHeroCard
          option={bestOption}
          overallScore={overallScore}
          isSelected={isBestSelected}
          onChoose={() => handleOpenConfirmModal(bestOption)}
          onScrollToSchedule={handleScrollToSchedule}
        />
      </section>

      {/* SECTION 4 (Cont.): Why This Itinerary Matches You */}
      <section>
        <PersonalisedReasonsList reasons={matchingReasons} />
      </section>

      {/* SECTION 5: Preference Match Breakdown */}
      <section>
        <MatchBreakdownCard
          overallScore={overallScore}
          categoryScores={categoryScores}
        />
      </section>

      {/* SECTION 6: Day-Wise Itinerary Timeline */}
      <section>
        <RecommendedTimeline
          option={currentlyDisplayedOption}
          isRecommended={isViewingBestOption}
          onResetToRecommended={() => setInspectedOption(bestOption)}
        />
      </section>

      {/* SECTION 7: Explore Other Approved Options */}
      {alternativeApprovedOptions.length > 0 && (
        <section>
          <AlternativeOptionCards
            alternatives={alternativeApprovedOptions}
            selectedOptionId={selectedRecord?.option_id || null}
            onChooseOption={handleOpenConfirmModal}
            onInspectOption={(opt) => {
              setInspectedOption(opt)
              handleScrollToSchedule()
            }}
            currentInspectedId={currentlyDisplayedOption.option_id}
          />
        </section>
      )}

      {/* SECTION 8: Confirm Preferred Itinerary Modal */}
      <ChooseConfirmModal
        isOpen={Boolean(confirmingOption)}
        onClose={() => setConfirmingOption(null)}
        onConfirm={handleConfirmSelection}
        option={confirmingOption}
        isRecommended={confirmingOption?.option_id === bestOption.option_id}
        isLoading={isSavingChoice}
      />
    </div>
  )
}
