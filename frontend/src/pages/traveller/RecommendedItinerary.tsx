import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Button,
  Spinner,
  AlertBanner,
  EmptyState,
} from '../../components/ui'
import { useAuth } from '../../lib/authContext'
import type {
  ItineraryOptionDetails,
  TravellerTripDetails,
  TravellerSelectionRecord,
} from '../../types/travellerOptions'
import type { RecommendationResult } from '../../types/recommendation'
import { getActiveTripId } from '../../lib/travellerSession'
import { recommendationService } from '../../services/recommendationService'
import { travellerOptionsService } from '../../services/travellerOptionsService'
import RecommendedHeroCard from './recommended/RecommendedHeroCard'
import PersonalisedReasonsList from './recommended/PersonalisedReasonsList'
import MatchBreakdownCard from './recommended/MatchBreakdownCard'
import RecommendedTimeline from './recommended/RecommendedTimeline'
import AlternativeOptionCards from './recommended/AlternativeOptionCards'
import ChooseConfirmModal from './recommended/ChooseConfirmModal'

export default function RecommendedItinerary() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const tripId = getActiveTripId() ?? undefined
  const [companyAccessPrompt, setCompanyAccessPrompt] = useState(false)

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
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState<number>(0)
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
      setLoadError(null)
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
        if (!isMounted) return
        console.error('Failed to compute recommendation:', e)
        setLoadError(
          e instanceof Error
            ? e.message
            : 'Unable to load your recommended itinerary from the backend.',
        )
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    loadData()

    return () => {
      isMounted = false
    }
  }, [tripId, retryCount])

  // Auto-dismiss notification after 6 seconds
  useEffect(() => {
    if (!notification) return
    const timer = setTimeout(() => {
      setNotification(null)
    }, 6000)
    return () => clearTimeout(timer)
  }, [notification])

  const handleLoadSamplePreferences = async () => {
    setNotification({
      variant: 'info',
      title: 'Quiz Required',
      message: 'Please complete the Traveller Preference Quiz so the backend can score your preferences.',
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
      const targetTripId = trip?.trip_id || confirmingOption.trip_id
      const record = await travellerOptionsService.saveTravellerSelection(
        targetTripId,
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
        <p className="text-sm font-medium text-ink/60">
          Calculating your personalised travel recommendation...
        </p>
      </div>
    )
  }

  // STATE 1: No approved options exist
  if (!hasApprovedOptions) {
    const handleCompanyApprovalClick = () => {
      if (user?.role === 'company') {
        navigate(tripId ? `/company/trips/${encodeURIComponent(tripId)}/approval` : '/company/dashboard')
        return
      }
      setCompanyAccessPrompt(true)
    }

    const handleLogoutAndSwitch = () => {
      signOut()
      navigate('/auth?mode=login&role=company')
    }

    return (
      <div className="space-y-6">
        <EmptyState
          title="Itineraries Pending Company Approval"
          description="The travel company has generated itinerary options for Munnar but has not officially approved them yet. Check back soon or contact your travel company."
          action={
            <Button variant="outline" onClick={handleCompanyApprovalClick}>
              Go to Company Approval Dashboard
            </Button>
          }
        />

        {companyAccessPrompt && (
          <AlertBanner variant="warning" title="Company Account Required" className="mx-auto max-w-2xl">
            <p>
              You are logged in as a Traveller. Please log in with a Company account to access this dashboard.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={handleLogoutAndSwitch}>
                Log Out &amp; Log In with Company Account
              </Button>
              <Button size="sm" variant="outline" onClick={() => setCompanyAccessPrompt(false)}>
                Stay Logged In as Traveller
              </Button>
            </div>
          </AlertBanner>
        )}
      </div>
    )
  }

  // STATE 2: Load error (e.g. backend timeout or network failure) — preserve any prior data and offer retry
  if (loadError && !recommendation) {
    return (
      <div className="mx-auto max-w-3xl py-6">
        <AlertBanner variant="warning" title="Unable to Load Recommended Itinerary">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button size="sm" variant="primary" onClick={() => setRetryCount((c) => c + 1)}>
              Retry
            </Button>
          </div>
        </AlertBanner>
      </div>
    )
  }

  // STATE 3: Traveller hasn't taken the preference quiz yet
  if (!hasPreferences || !recommendation) {
    return (
      <div className="py-3 sm:py-6">
        {notification && (
          <AlertBanner
            variant={notification.variant}
            title={notification.title}
            className="mx-auto mb-5 max-w-4xl shadow-sm"
          >
            {notification.message}
          </AlertBanner>
        )}

        <div className="mx-auto max-w-5xl overflow-hidden rounded-2xl border border-navy/10 bg-white shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left section: Eyebrow, compass + heading, description, actions */}
            <div className="lg:col-span-8 flex flex-col justify-center p-6 sm:p-8 lg:p-9">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-sun-dark/40 bg-sun/35 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-navy">
                <span className="h-1.5 w-1.5 rounded-full bg-sage" aria-hidden="true" />
                <span>YOUR JOURNEY STARTS HERE</span>
              </div>

              <div className="mt-4 flex items-center gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-navy/10 bg-cream text-xl"
                  aria-hidden="true"
                >
                  🧭
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-navy">
                  Tell Us What You Love First
                </h2>
              </div>

              <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink/75">
                We haven&apos;t received your travel preferences yet. Complete our quick 2-minute
                quiz so our system can match you with the best approved itinerary for your Munnar
                trip.
              </p>

              <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
                <Link to="/traveller/quiz" className="w-full sm:w-auto shrink-0">
                  <Button
                    variant="primary"
                    size="md"
                    className="w-full sm:w-auto whitespace-nowrap px-5 py-2.5 text-sm font-semibold shadow-xs"
                  >
                    Take Preference Quiz →
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="md"
                  onClick={handleLoadSamplePreferences}
                  className="w-full sm:w-auto shrink-0 whitespace-nowrap border border-navy/35 bg-white px-4 py-2.5 text-sm font-medium text-navy hover:bg-navy hover:text-cream"
                >
                  Demo with Sample Preferences
                </Button>
              </div>
            </div>

            {/* Right section: Integrated Munnar tea-hills visual */}
            <div className="lg:col-span-4 p-3 sm:p-4 lg:p-4 lg:pl-0 flex">
              <div className="relative w-full min-h-[210px] sm:min-h-[240px] lg:min-h-full overflow-hidden rounded-xl border border-navy/10 bg-cream">
                <svg
                  viewBox="0 0 420 360"
                  preserveAspectRatio="xMidYMid slice"
                  className="h-full w-full"
                  role="img"
                  aria-label="Scenic illustration of Munnar rolling green tea hills and morning sun"
                >
                  <defs>
                    <linearGradient id="munnarSky" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F7F7EF" />
                      <stop offset="60%" stopColor="#E1F0C8" stopOpacity="0.65" />
                      <stop offset="100%" stopColor="#E1F0C8" />
                    </linearGradient>
                    <linearGradient id="munnarHillFar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#124076" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#124076" stopOpacity="0.38" />
                    </linearGradient>
                    <linearGradient id="munnarHillMid" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#52745B" stopOpacity="0.72" />
                      <stop offset="100%" stopColor="#405E49" stopOpacity="0.88" />
                    </linearGradient>
                    <linearGradient id="munnarHillFront" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#52745B" />
                      <stop offset="100%" stopColor="#35503D" />
                    </linearGradient>
                  </defs>

                  {/* Soft morning sky */}
                  <rect width="420" height="360" fill="url(#munnarSky)" />

                  {/* Warm sun & subtle halo */}
                  <circle cx="315" cy="84" r="46" fill="#F9E897" fillOpacity="0.45" />
                  <circle cx="315" cy="84" r="28" fill="#F9E897" />

                  {/* Distant misty Western Ghats ridge */}
                  <path
                    d="M0 190 Q75 135 160 165 T310 140 T420 175 L420 360 L0 360 Z"
                    fill="url(#munnarHillFar)"
                  />

                  {/* Mid-ground rolling tea hills */}
                  <path
                    d="M0 225 Q95 170 200 210 T420 195 L420 360 L0 360 Z"
                    fill="url(#munnarHillMid)"
                  />

                  {/* Subtle tea-plantation terrace contours */}
                  <path
                    d="M0 245 Q110 198 220 232 T420 218"
                    fill="none"
                    stroke="#E1F0C8"
                    strokeOpacity="0.4"
                    strokeWidth="2"
                  />
                  <path
                    d="M0 268 Q125 224 245 256 T420 244"
                    fill="none"
                    stroke="#E1F0C8"
                    strokeOpacity="0.32"
                    strokeWidth="2"
                  />

                  {/* Foreground lush tea slope */}
                  <path
                    d="M0 278 Q135 235 265 282 T420 265 L420 360 L0 360 Z"
                    fill="url(#munnarHillFront)"
                  />

                  {/* Winding scenic trail */}
                  <path
                    d="M175 360 Q200 315 245 292 T305 265"
                    fill="none"
                    stroke="#F7F7EF"
                    strokeOpacity="0.55"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="6 6"
                  />

                  {/* Small misty clouds */}
                  <rect x="44" y="66" width="74" height="14" rx="7" fill="#FFFFFF" fillOpacity="0.7" />
                  <rect x="76" y="58" width="46" height="12" rx="6" fill="#FFFFFF" fillOpacity="0.8" />
                </svg>

                {/* Subtle integrated destination pill */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 rounded-lg border border-white/40 bg-white/85 px-3 py-2 backdrop-blur-xs">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-navy">
                      Munnar, Kerala
                    </p>
                    <p className="truncate text-xs text-ink/75">
                      Tea plantations, misty hills &amp; curated routes
                    </p>
                  </div>
                  <span
                    className="shrink-0 rounded-md bg-sun/70 px-2 py-0.5 text-[11px] font-semibold text-navy"
                    aria-hidden="true"
                  >
                    2 min
                  </span>
                </div>
              </div>
            </div>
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
                {trip?.destination || 'Munnar'}
              </span>
              {selectedRecord && (
                <span className="rounded-md bg-mint/40 px-3 py-1 text-xs font-bold text-sage-dark border border-sage/30">
                  ✓ Chosen: {selectedRecord.style.toUpperCase()}
                </span>
              )}
            </div>

            <h1 className="text-4xl">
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
              {trip?.total_days || 3} Days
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

      {/* SECTION 5: Day-Wise Itinerary Timeline (immediately visible on load) */}
      <section>
        <RecommendedTimeline
          option={currentlyDisplayedOption}
          isRecommended={isViewingBestOption}
          onResetToRecommended={() => setInspectedOption(bestOption)}
        />
      </section>

      {/* SECTION 6: Why This Itinerary Matches You */}
      <section>
        <PersonalisedReasonsList reasons={matchingReasons} />
      </section>

      {recommendation.comfortReport && (
        <section className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-navy">Route Comfort Report</h2>
            <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold text-sage-dark uppercase">
              Risk: {recommendation.comfortReport.risk_level ?? 'unknown'} ·{' '}
              {recommendation.comfortReport.analysis_source}
            </span>
          </div>
          {recommendation.comfortReport.curvature_summary && (
            <p className="text-xs text-ink/70">{recommendation.comfortReport.curvature_summary}</p>
          )}
          {recommendation.comfortReport.comfort_suggestions.length > 0 && (
            <ul className="list-disc pl-5 text-sm text-ink/80 space-y-1">
              {recommendation.comfortReport.comfort_suggestions.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* SECTION 7: Preference Match Breakdown */}
      <section>
        <MatchBreakdownCard
          overallScore={overallScore}
          categoryScores={categoryScores}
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
