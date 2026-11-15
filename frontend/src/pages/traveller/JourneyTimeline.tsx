import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner, Badge, Card, Spinner, buttonStyles } from '../../components/ui'
import { cn } from '../../lib/cn'
import { recommendationService } from '../../services/recommendationService'
import { travellerOptionsService } from '../../services/travellerOptionsService'
import type { Activity } from '../../types'
import type { ItineraryOptionDetails, TravellerTripDetails } from '../../types/travellerOptions'

function parseMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null
  return h * 60 + m
}

function sortActivitiesChronologically(activities: Activity[]): Activity[] {
  return activities
    .map((act, index) => ({ act, index, mins: parseMinutes(act.start_time) }))
    .sort((a, b) => {
      if (a.mins !== null && b.mins !== null) {
        return a.mins !== b.mins ? a.mins - b.mins : a.index - b.index
      }
      return a.index - b.index
    })
    .map((entry) => entry.act)
}

function classifyActivity(act: Activity) {
  const lowerName = act.name.toLowerCase()
  const lowerDesc = (act.description || '').toLowerCase()
  const lowerCat = (act.category || '').toLowerCase()

  const isReunion =
    lowerName.includes('reunion') ||
    lowerName.includes('checkpoint') ||
    lowerDesc.includes('reunion')
  const isSubgroupSplit =
    lowerName.includes('subgroup') ||
    lowerName.includes('interest-based') ||
    lowerDesc.includes('subgroup')
  const isTransfer =
    lowerCat === 'transport' ||
    lowerCat === 'transfer' ||
    lowerName.includes('transfer') ||
    /\bto\b/.test(lowerName)

  return { isReunion, isSubgroupSplit, isTransfer }
}

export default function JourneyTimeline() {
  const [trip, setTrip] = useState<TravellerTripDetails | null>(null)
  const [activeOption, setActiveOption] = useState<ItineraryOptionDetails | null>(null)
  const [approvedOptions, setApprovedOptions] = useState<ItineraryOptionDetails[]>([])
  const [optionSourceLabel, setOptionSourceLabel] = useState<string>('')
  const [selectedDay, setSelectedDay] = useState<number | 'all'>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function loadTimeline() {
      setLoading(true)
      setError(null)
      try {
        const [recData, existingSelection, options] = await Promise.all([
          recommendationService.computeRecommendation(),
          travellerOptionsService.getSelectedOption(),
          travellerOptionsService.getItineraryOptions(),
        ])
        if (!active) return

        setTrip(recData.trip)
        setApprovedOptions(options)

        const selectedFromApproved = existingSelection?.option_id
          ? options.find((o) => o.option_id === existingSelection.option_id)
          : undefined

        const chosen: ItineraryOptionDetails | undefined =
          selectedFromApproved ?? recData.result?.bestOption ?? options[0]

        if (!chosen) {
          setActiveOption(null)
          setError('No approved or recommended itinerary is available for this trip yet.')
          return
        }

        setActiveOption(chosen)
        if (selectedFromApproved) {
          setOptionSourceLabel(`${chosen.title} (Your Confirmed Plan)`)
        } else if (recData.result?.bestOption?.option_id === chosen.option_id) {
          setOptionSourceLabel(`${chosen.title} (Recommended Match)`)
        } else {
          setOptionSourceLabel(chosen.title)
        }
      } catch (err) {
        if (!active) return
        console.error('Failed to load journey timeline:', err)
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load your recommended itinerary timeline.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadTimeline()
    return () => {
      active = false
    }
  }, [])

  const sortedDays = useMemo(() => {
    const days = Array.isArray(activeOption?.days) ? activeOption.days : []
    return [...days]
      .sort((a, b) => a.day_number - b.day_number)
      .map((day) => ({
        day_number: day.day_number,
        activities: sortActivitiesChronologically(
          Array.isArray(day.activities) ? day.activities : [],
        ),
      }))
  }, [activeOption])

  const visibleDays = useMemo(() => {
    if (selectedDay === 'all') return sortedDays
    return sortedDays.filter((d) => d.day_number === selectedDay)
  }, [sortedDays, selectedDay])

  const handleSwitchOption = (optionId: string) => {
    const found = approvedOptions.find((o) => o.option_id === optionId)
    if (found) {
      setActiveOption(found)
      setOptionSourceLabel(`${found.title} (Preview)`)
      setSelectedDay('all')
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-sage">
            {trip?.title ?? 'Your trip'}
            {optionSourceLabel ? ` · ${optionSourceLabel}` : ''}
          </p>
          <h1 className="text-4xl">Journey timeline</h1>
          <p className="mt-1 text-sm text-ink/70">
            Chronological day-by-day schedule from your recommended itinerary.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/traveller/recommended" className={buttonStyles('outline', 'sm')}>
            Recommended Plan
          </Link>
          <Link to="/traveller/route-map" className={buttonStyles('outline', 'sm')}>
            Route map
          </Link>
          <Link to="/traveller/updates" className={buttonStyles('secondary', 'sm')}>
            Group updates
          </Link>
        </div>
      </header>

      {/* Option switcher when multiple approved options exist */}
      {approvedOptions.length > 1 && activeOption && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-navy/10 bg-white p-3">
          <span className="text-xs font-semibold text-ink/70 mr-1">Itinerary option:</span>
          {approvedOptions.map((opt) => {
            const isCurrent = opt.option_id === activeOption.option_id
            return (
              <button
                key={opt.option_id}
                type="button"
                onClick={() => handleSwitchOption(opt.option_id)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  isCurrent
                    ? 'bg-navy text-white'
                    : 'bg-cream text-navy hover:bg-navy/10',
                )}
              >
                {opt.title}
              </button>
            )
          })}
        </div>
      )}

      {/* Day filter pills */}
      {sortedDays.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a day">
          <button
            type="button"
            aria-pressed={selectedDay === 'all'}
            onClick={() => setSelectedDay('all')}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer',
              selectedDay === 'all'
                ? 'border-navy bg-navy text-cream'
                : 'border-navy/20 bg-white text-navy hover:border-navy/50',
            )}
          >
            All Days ({sortedDays.length})
          </button>
          {sortedDays.map((d) => (
            <button
              key={d.day_number}
              type="button"
              aria-pressed={selectedDay === d.day_number}
              onClick={() => setSelectedDay(d.day_number)}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer',
                selectedDay === d.day_number
                  ? 'border-navy bg-navy text-cream'
                  : 'border-navy/20 bg-white text-navy hover:border-navy/50',
              )}
            >
              Day {d.day_number}
            </button>
          ))}
        </div>
      )}

      {error && (
        <AlertBanner variant="warning" title="Timeline Notice">
          {error}
        </AlertBanner>
      )}

      {loading ? (
        <Card>
          <div className="flex items-center gap-3 py-8">
            <Spinner size="sm" />
            <span className="text-sm text-ink/70">Loading recommended journey timeline...</span>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {visibleDays.map((day) => (
            <Card key={day.day_number}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy/10 pb-3">
                <h2 className="text-2xl text-navy">Day {day.day_number}</h2>
                <span className="text-xs font-medium text-ink/60">
                  {day.activities.length}{' '}
                  {day.activities.length === 1 ? 'activity' : 'activities'}
                </span>
              </div>

              {day.activities.length === 0 ? (
                <p className="mt-4 text-sm text-ink/60">
                  No activities scheduled for Day {day.day_number}.
                </p>
              ) : (
                <ol className="relative mt-5 space-y-4 pl-6 before:absolute before:bottom-2 before:left-2 before:top-2 before:w-0.5 before:bg-navy/15">
                  {day.activities.map((act) => {
                    const { isReunion, isSubgroupSplit, isTransfer } = classifyActivity(act)
                    const timingLabel = act.start_time
                      ? act.end_time
                        ? `${act.start_time} – ${act.end_time}`
                        : act.start_time
                      : 'Timing not specified'
                    const durationLabel =
                      typeof act.duration === 'number' && act.duration > 0
                        ? `${act.duration} mins`
                        : 'Duration not specified'
                    const locationLabel = act.location?.name?.trim() || 'Location not specified'

                    return (
                      <li key={act.activity_id} className="relative">
                        <span
                          aria-hidden="true"
                          className={cn(
                            'absolute -left-[22px] top-3.5 h-3 w-3 rounded-full ring-2 ring-white',
                            isReunion
                              ? 'bg-flame'
                              : isSubgroupSplit
                                ? 'bg-sky'
                                : act.is_fixed
                                  ? 'bg-navy'
                                  : 'bg-sage',
                          )}
                        />
                        <div
                          className={cn(
                            'rounded-xl border p-4 bg-white',
                            isReunion
                              ? 'border-flame/40 bg-flame/5'
                              : isSubgroupSplit
                                ? 'border-sky/40 bg-sky/5'
                                : 'border-navy/10',
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-navy bg-cream px-2 py-0.5 rounded border border-navy/10">
                                {timingLabel}
                              </span>
                              <span className="text-xs text-ink/60">{durationLabel}</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {isReunion && <Badge variant="danger">Reunion Checkpoint</Badge>}
                              {isSubgroupSplit && <Badge variant="navy">Subgroup Split</Badge>}
                              {isTransfer && <Badge variant="outline">Transfer</Badge>}
                              {act.is_optional ? (
                                <Badge variant="outline">Optional</Badge>
                              ) : act.is_fixed ? (
                                <Badge variant="navy">Fixed</Badge>
                              ) : (
                                <Badge variant="success">Flexible</Badge>
                              )}
                            </div>
                          </div>

                          <h3 className="mt-2 text-base font-bold text-navy">{act.name}</h3>

                          {act.description && (
                            <p className="mt-1 text-sm text-ink/75 leading-relaxed">
                              {act.description}
                            </p>
                          )}

                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink/65">
                            <span>Location: {locationLabel}</span>
                            {act.category && (
                              <span className="capitalize">· {act.category}</span>
                            )}
                            {Array.isArray(act.interest_tags) && act.interest_tags.length > 0 && (
                              <span>· Subgroups/Tags: {act.interest_tags.join(', ')}</span>
                            )}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
