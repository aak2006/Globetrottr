import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { AlertBanner, Card, Spinner, buttonStyles } from '../../components/ui'
import { recommendationService } from '../../services/recommendationService'
import { routingService, type TripOptionRoutingResponse } from '../../services/routingService'
import { travellerOptionsService } from '../../services/travellerOptionsService'
import type { ItineraryOptionDetails, TravellerTripDetails } from '../../types/travellerOptions'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function createPin(stopNumber: number, bg: string, label: string) {
  const safeLabel = escapeHtml(label)
  return L.divIcon({
    className: 'custom-map-pin',
    html: `
      <div style="display:flex; flex-direction:column; align-items:center; transform: translate(-50%, -100%);">
        <div style="background:${bg}; color:white; width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 6px rgba(0,0,0,0.3); border:2px solid white; font-size:12px; font-weight:700;">
          ${stopNumber}
        </div>
        <div style="background:white; color:#124076; font-weight:700; font-size:10px; padding:2px 6px; border-radius:4px; box-shadow:0 2px 4px rgba(0,0,0,0.15); margin-top:2px; white-space:nowrap; border:1px solid #e2e8f0;">
          ${safeLabel}
        </div>
      </div>
    `,
    iconSize: [30, 44],
    iconAnchor: [0, 0],
  })
}

function isValidCoord(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

interface DayStopItem {
  stopNumber: number
  activityId: string
  name: string
  category: string
  timing: string
  locationName: string
  coords: [number, number] | null
  color: string
  isStart: boolean
  isFinal: boolean
}

interface RouteSegment {
  points: [number, number][]
  isFallback: boolean
}

export default function RouteMap() {
  const [map, setMap] = useState<L.Map | null>(null)
  const [activeStopId, setActiveStopId] = useState<string | null>(null)
  const [trip, setTrip] = useState<TravellerTripDetails | null>(null)
  const [routingErrorReason, setRoutingErrorReason] = useState<string | null>(null)
  const [routingRetryCount, setRoutingRetryCount] = useState(0)
  const [activeOption, setActiveOption] = useState<ItineraryOptionDetails | null>(null)
  const [optionSourceLabel, setOptionSourceLabel] = useState<string>('')
  const [routingData, setRoutingData] = useState<TripOptionRoutingResponse | null>(null)
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [routingUnavailable, setRoutingUnavailable] = useState(false)

  useEffect(() => {
    let active = true
    async function loadRouteData() {
      setLoading(true)
      setLoadError(null)
      setRoutingUnavailable(false)
      try {
        const [recData, existingSelection, approvedOptions] = await Promise.all([
          recommendationService.computeRecommendation(),
          travellerOptionsService.getSelectedOption(),
          travellerOptionsService.getItineraryOptions(),
        ])
        if (!active) return

        setTrip(recData.trip)

        const selectedFromApproved = existingSelection?.option_id
          ? approvedOptions.find((o) => o.option_id === existingSelection.option_id)
          : undefined

        const chosenOption: ItineraryOptionDetails | undefined =
          selectedFromApproved ??
          recData.result?.bestOption ??
          approvedOptions[0]

        if (!chosenOption) {
          setActiveOption(null)
          setRoutingData(null)
          setLoadError('No approved or recommended itinerary is available for this trip yet.')
          return
        }

        setActiveOption(chosenOption)
        if (selectedFromApproved) {
          setOptionSourceLabel(`${chosenOption.title} (Your Confirmed Plan)`)
        } else if (recData.result?.bestOption?.option_id === chosenOption.option_id) {
          setOptionSourceLabel(`${chosenOption.title} (Recommended Match)`)
        } else {
          setOptionSourceLabel(chosenOption.title)
        }

        const firstDay = Array.isArray(chosenOption.days) && chosenOption.days.length > 0
          ? chosenOption.days[0].day_number
          : 1
        setSelectedDayNumber(firstDay)

        try {
          setRoutingUnavailable(false)
          setRoutingErrorReason(null)
          const routing = await routingService.getOptionRouting(
            recData.trip.trip_id,
            chosenOption.option_id,
          )
          if (!active) return
          setRoutingData(routing)
        } catch (err) {
          if (!active) return
          console.warn('Could not load backend road routing; using itinerary stops:', err)
          setRoutingData(null)
          setRoutingUnavailable(true)
          setRoutingErrorReason(err instanceof Error ? err.message : 'Routing request failed')
        }
      } catch (err) {
        if (!active) return
        console.error('Failed to load route map itinerary:', err)
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load your recommended itinerary from backend.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadRouteData()
    return () => {
      active = false
    }
  }, [routingRetryCount])

  const availableDays = useMemo(() => {
    const days = Array.isArray(activeOption?.days) ? activeOption.days : []
    return days.map((d) => d.day_number)
  }, [activeOption])

  const { dayStops, mappableStops, routeSegments, dayNotice } = useMemo(() => {
    if (!activeOption) {
      return {
        dayStops: [] as DayStopItem[],
        mappableStops: [] as (DayStopItem & { coords: [number, number] })[],
        routeSegments: [] as RouteSegment[],
        dayNotice: null as string | null,
      }
    }

    const optionDays = Array.isArray(activeOption.days) ? activeOption.days : []
    const optionDay = optionDays.find((d) => d.day_number === selectedDayNumber)

    const routingDays = Array.isArray(routingData?.days) ? routingData.days : []
    const routingDay = routingDays.find((d) => d.day_number === selectedDayNumber)

    const reportDays = Array.isArray(routingData?.day_reports) ? routingData.day_reports : []
    const reportDay = reportDays.find((d) => d.day_number === selectedDayNumber)

    if (routingData && !Array.isArray(routingData.days) && !Array.isArray(routingData.day_reports)) {
      console.warn('Unexpected routing payload shape:', routingData)
    }

    const rawActivities =
      Array.isArray(routingDay?.activities) && routingDay.activities.length > 0
        ? routingDay.activities
        : Array.isArray(optionDay?.activities)
          ? optionDay.activities
          : []

    const optionActivitiesById = new Map(
      (Array.isArray(optionDay?.activities) ? optionDay.activities : []).map((a) => [
        a.activity_id,
        a,
      ]),
    )

    const stopsList: DayStopItem[] = rawActivities.map((act, idx) => {
      const optAct = act.activity_id ? optionActivitiesById.get(act.activity_id) : undefined
      const lat = act.location?.latitude ?? optAct?.location?.latitude
      const lon = act.location?.longitude ?? optAct?.location?.longitude
      const hasValidCoords = isValidCoord(lat) && isValidCoord(lon)

      const startTime = optAct?.start_time ?? (act as { start_time?: string }).start_time
      const endTime = optAct?.end_time ?? (act as { end_time?: string }).end_time
      const timing = startTime
        ? `${startTime}${endTime ? ` – ${endTime}` : ''}`
        : 'Time TBC'

      return {
        stopNumber: idx + 1,
        activityId: act.activity_id ?? `stop-${selectedDayNumber}-${idx + 1}`,
        name: act.name,
        category: act.category ?? optAct?.category ?? 'activity',
        timing,
        locationName: act.location?.name ?? optAct?.location?.name ?? '',
        coords: hasValidCoords ? [lat, lon] : null,
        color: act.is_fixed ? '#FF4B0B' : '#124076',
        isStart: idx === 0,
        isFinal: rawActivities.length > 1 && idx === rawActivities.length - 1,
      }
    })

    const validStops = stopsList.filter(
      (s): s is DayStopItem & { coords: [number, number] } => s.coords !== null,
    )

    const skippedStops = stopsList
      .filter((s) => s.coords === null)
      .map((s) => ({
        name: s.name,
        location: s.locationName || '(none)',
        reason: s.locationName ? 'geocoding_unavailable' : 'missing_location',
      }))

    console.info('[RouteMap] Day summary:', {
      selectedDay: selectedDayNumber,
      totalActivities: rawActivities.length,
      activityNames: stopsList.map((s) => s.name),
      locationsExtracted: stopsList.map((s) => s.locationName),
      resolvedCoordinates: validStops.map((s) => ({
        name: s.name,
        coords: s.coords,
      })),
      markersRendered: validStops.length,
      skippedLocations: skippedStops,
    })

    const rawLegs =
      routingDay && 'legs' in routingDay && routingDay.legs !== undefined
        ? routingDay.legs
        : reportDay?.legs

    if (rawLegs !== undefined && !Array.isArray(rawLegs)) {
      console.warn('Unexpected day.legs shape; normalizing to empty array:', routingDay ?? reportDay)
    }
    const legs = Array.isArray(rawLegs) ? rawLegs : []

    const segments: RouteSegment[] = []
    let usedFallback = false

    if (legs.length > 0) {
      for (const leg of legs) {
        if (leg?.available && Array.isArray(leg.geometry) && leg.geometry.length >= 2) {
          const pts = leg.geometry
            .filter((pt) => isValidCoord(pt?.lat) && isValidCoord(pt?.lon))
            .map((pt): [number, number] => [pt.lat, pt.lon])
          if (pts.length >= 2) {
            segments.push({ points: pts, isFallback: false })
            continue
          }
        }

        const oLat = leg?.origin?.latitude
        const oLon = leg?.origin?.longitude
        const dLat = leg?.destination?.latitude
        const dLon = leg?.destination?.longitude
        if (
          isValidCoord(oLat) &&
          isValidCoord(oLon) &&
          isValidCoord(dLat) &&
          isValidCoord(dLon) &&
          (oLat !== dLat || oLon !== dLon)
        ) {
          segments.push({
            points: [
              [oLat, oLon],
              [dLat, dLon],
            ],
            isFallback: true,
          })
          usedFallback = true
        }
      }
    } else if (validStops.length > 1) {
      for (let i = 0; i < validStops.length - 1; i++) {
        const a = validStops[i].coords
        const b = validStops[i + 1].coords
        if (a[0] !== b[0] || a[1] !== b[1]) {
          segments.push({ points: [a, b], isFallback: true })
          usedFallback = true
        }
      }
    }

    let notice: string | null = null
    if (stopsList.length === 0) {
      notice = `Day ${selectedDayNumber} has no scheduled activities yet.`
    } else if (validStops.length === 0) {
      notice = `Day ${selectedDayNumber} stops do not have resolvable coordinates yet.`
    } else if (routingUnavailable) {
      notice = `Live OSRM road routing is currently unavailable${routingErrorReason ? ` (${routingErrorReason})` : ''}. Showing direct connections between stops.`
    } else if (usedFallback && segments.some((s) => !s.isFallback)) {
      notice = 'Partial OSRM road routing: some legs on this day are using direct fallback connections.'
    } else if (usedFallback && segments.every((s) => s.isFallback)) {
      notice = 'OSRM road geometry is unavailable for this day. Showing direct fallback connections.'
    }

    return {
      dayStops: stopsList,
      mappableStops: validStops,
      routeSegments: segments,
      dayNotice: notice,
    }
  }, [activeOption, routingData, selectedDayNumber, routingUnavailable, routingErrorReason])

  useEffect(() => {
    if (!map) return
    const allPoints: [number, number][] = [
      ...mappableStops.map((s) => s.coords),
      ...routeSegments.flatMap((seg) => seg.points),
    ]
    if (allPoints.length === 1) {
      map.setView(allPoints[0], 13)
    } else if (allPoints.length > 1) {
      map.fitBounds(L.latLngBounds(allPoints), { padding: [44, 44], maxZoom: 14 })
    }
  }, [map, mappableStops, routeSegments, selectedDayNumber])

  const defaultCenter: [number, number] = mappableStops[0]?.coords ?? [10.0889, 77.0595]

  const focusStop = (stop: DayStopItem) => {
    if (!stop.coords) return
    setActiveStopId(stop.activityId)
    map?.flyTo(stop.coords, 14, { duration: 0.8 })
    document.getElementById('route-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-sage">
            {trip?.destination ?? 'Trip Route'}
            {optionSourceLabel ? ` · ${optionSourceLabel}` : ''}
          </p>
          <h1 className="text-4xl">Route map</h1>
          <p className="mt-1 text-sm text-ink/70">
            Day-by-day stops and OSRM road routes from your recommended itinerary.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/traveller/recommended" className={buttonStyles('outline', 'sm')}>
            Recommended Plan
          </Link>
          <Link to="/traveller/timeline" className={buttonStyles('secondary', 'sm')}>
            Timeline
          </Link>
        </div>
      </header>

      {/* Day Selector */}
      {availableDays.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Select itinerary day">
          {availableDays.map((dayNum) => {
            const isSelected = dayNum === selectedDayNumber
            return (
              <button
                key={dayNum}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setSelectedDayNumber(dayNum)
                  setActiveStopId(null)
                }}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-navy text-white shadow-xs'
                    : 'border border-navy/15 bg-white text-navy hover:border-navy/40'
                }`}
              >
                Day {dayNum}
              </button>
            )
          })}
        </div>
      )}

      {(loadError || dayNotice) && (
        <AlertBanner variant="warning" title={loadError ? 'Itinerary Notice' : `Day ${selectedDayNumber} Route Notice`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{loadError ?? dayNotice}</span>
            {!loadError && (routingUnavailable || routeSegments.some((s) => s.isFallback)) && (
              <button
                type="button"
                onClick={() => setRoutingRetryCount((c) => c + 1)}
                className="rounded-md border border-navy/25 bg-white px-3 py-1 text-xs font-semibold text-navy hover:bg-navy/5 cursor-pointer"
              >
                Retry OSRM Routing
              </button>
            )}
          </div>
        </AlertBanner>
      )}

      {/* Map Card */}
      <Card id="route-map" padding="none" className="relative isolate z-0 overflow-hidden scroll-mt-24">
        {loading ? (
          <div className="flex h-[420px] flex-col items-center justify-center">
            <Spinner size="lg" />
            <p className="mt-3 text-sm text-ink/60">Loading recommended itinerary route map...</p>
          </div>
        ) : (
          <div className="h-[420px] w-full">
            <MapContainer
              ref={setMap}
              center={defaultCenter}
              zoom={12}
              scrollWheelZoom={false}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {routeSegments.map((seg, idx) => (
                <Polyline
                  key={`day-${selectedDayNumber}-seg-${idx}`}
                  positions={seg.points}
                  pathOptions={
                    seg.isFallback
                      ? { color: '#124076', weight: 3, opacity: 0.65, dashArray: '6 8' }
                      : { color: '#124076', weight: 4, opacity: 0.85 }
                  }
                />
              ))}
              {mappableStops.map((wp) => (
                <Marker
                  key={`day-${selectedDayNumber}-stop-${wp.stopNumber}-${wp.activityId}`}
                  position={wp.coords}
                  icon={createPin(wp.stopNumber, wp.color, wp.name)}
                >
                  <Popup>
                    <div className="p-1 text-xs space-y-0.5">
                      <p className="font-bold text-navy text-sm">
                        {wp.stopNumber}. {wp.name}
                      </p>
                      <p className="text-sage font-semibold">{wp.timing}</p>
                      {wp.locationName && <p className="text-ink/70">{wp.locationName}</p>}
                      {(wp.isStart || wp.isFinal) && (
                        <p className="text-[11px] font-bold text-navy uppercase pt-0.5">
                          {wp.isStart ? 'Starting point' : 'Final stop'}
                        </p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        )}
      </Card>

      {/* Selected Day Stops List */}
      <section aria-label={`Day ${selectedDayNumber} Stops`} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl">Day {selectedDayNumber} Stops</h2>
          <span className="text-xs font-medium text-ink/60">
            {mappableStops.length} of {dayStops.length} mapped
          </span>
        </div>

        {!loading && dayStops.length === 0 ? (
          <p className="rounded-xl border border-navy/10 bg-white p-5 text-sm text-ink/60">
            No scheduled activities found for Day {selectedDayNumber}.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {dayStops.map((wp) => {
              const isActive = activeStopId === wp.activityId
              const isMappable = wp.coords !== null
              return (
                <li key={`card-${selectedDayNumber}-${wp.stopNumber}-${wp.activityId}`}>
                  <button
                    type="button"
                    disabled={!isMappable}
                    onClick={() => focusStop(wp)}
                    aria-pressed={isActive}
                    className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky ${
                      !isMappable
                        ? 'cursor-not-allowed border-gray-200 bg-gray-50 opacity-80'
                        : isActive
                          ? 'border-navy bg-mint cursor-pointer'
                          : 'border-navy/10 bg-white hover:border-navy/30 cursor-pointer'
                    }`}
                  >
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                      style={{ backgroundColor: isMappable ? wp.color : '#6B7280' }}
                      aria-hidden="true"
                    >
                      {wp.stopNumber}
                    </span>
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-navy">{wp.name}</span>
                        {wp.isStart && (
                          <span className="rounded bg-mint px-1.5 py-0.5 text-[10px] font-bold text-sage-dark uppercase">
                            Start
                          </span>
                        )}
                        {wp.isFinal && (
                          <span className="rounded bg-sun/60 px-1.5 py-0.5 text-[10px] font-bold text-navy uppercase">
                            Final
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-ink/70">
                        {wp.timing} · <span className="capitalize">{wp.category}</span>
                      </span>
                      <span className="block truncate text-xs text-ink/60">
                        {isMappable
                          ? wp.locationName || 'Coordinates available'
                          : `${wp.locationName ? `${wp.locationName} · ` : ''}Location unavailable`}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
