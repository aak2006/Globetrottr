import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { AlertBanner, Card, Badge, Button, Input, Spinner } from '../../components/ui'
import { cn } from '../../lib/cn'
import { matchGpsToRoute, type RouteProgressMatch } from '../../lib/routeProgress'
import { defaultComfortSettings, preferenceQuizService } from '../../services/preferenceQuizService'
import { recommendationService } from '../../services/recommendationService'
import {
  routingService,
  type AnalyzedRouteAlternative,
  type RemainingRouteComfortResponse,
  type RouteComfortApiResponse,
  type RoutePointInput,
  type UpcomingRoadConditions,
} from '../../services/routingService'
import { travellerOptionsService } from '../../services/travellerOptionsService'
import type { ComfortSettings, SeatPreference } from '../../types/preferenceQuiz'

function FitRouteBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (positions.length >= 2) {
      map.fitBounds(L.latLngBounds(positions), { padding: [28, 28] })
    }
  }, [map, positions])
  return null
}

interface SuggestedStop {
  id: string
  name: string
  locationName: string
  dayNumber: number
  latitude: number | null
  longitude: number | null
}

type LocationStatus =
  | 'idle'
  | 'detecting'
  | 'detected'
  | 'permission_denied'
  | 'unavailable'
  | 'geocode_failed'

type LiveJourneyStatus =
  | 'idle'
  | 'tracking'
  | 'deviated'
  | 'signal_lost'
  | 'stopped'
  | 'disabled'

const SEATS: { id: SeatPreference; label: string }[] = [
  { id: 'front', label: 'Front (best)' },
  { id: 'middle', label: 'Middle' },
  { id: 'rear', label: 'Rear' },
]

export default function MotionSicknessMode() {
  const [settings, setSettings] = useState<ComfortSettings>(defaultComfortSettings)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [sensitivity, setSensitivity] = useState<'low' | 'medium' | 'high'>('medium')
  const [originQuery, setOriginQuery] = useState('')
  const [originCoords, setOriginCoords] = useState<RoutePointInput | null>(null)
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle')
  const [locationMessage, setLocationMessage] = useState<string | null>(null)
  const [locationTrackingDisabled, setLocationTrackingDisabled] = useState(false)

  const [destinationQuery, setDestinationQuery] = useState('')
  const [destinationCoords, setDestinationCoords] = useState<RoutePointInput | null>(null)
  const [suggestedStops, setSuggestedStops] = useState<SuggestedStop[]>([])
  const [itineraryCheckDone, setItineraryCheckDone] = useState(false)
  const [itineraryLabel, setItineraryLabel] = useState<string | null>(null)

  const [comfortResult, setComfortResult] = useState<RouteComfortApiResponse | null>(null)
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null)
  const [comfortLoading, setComfortLoading] = useState(false)
  const [comfortError, setComfortError] = useState<string | null>(null)

  const [liveStatus, setLiveStatus] = useState<LiveJourneyStatus>('idle')
  const [livePosition, setLivePosition] = useState<{ lat: number; lon: number; accuracy?: number } | null>(null)
  const [liveProgress, setLiveProgress] = useState<RouteProgressMatch | null>(null)
  const [liveRemaining, setLiveRemaining] = useState<RemainingRouteComfortResponse | null>(null)
  const [liveError, setLiveError] = useState<string | null>(null)

  const watchIdRef = useRef<number | null>(null)
  const lastRemainingCheckRef = useRef<{ traveledKm: number; timestamp: number }>({
    traveledKm: -1,
    timestamp: 0,
  })

  const motionAlertsEnabled = settings.motion_alerts_enabled
  const preferredSeat = settings.preferred_seat

  const runLiveComfortCheck = useCallback(
    async (opts?: {
      overrideSensitivity?: 'low' | 'medium' | 'high'
      overrideOrigin?: string | RoutePointInput
      overrideDestination?: string | RoutePointInput
    }) => {
      const activeSensitivity = opts?.overrideSensitivity ?? sensitivity
      const originPayload =
        opts?.overrideOrigin ??
        (originCoords?.latitude != null && originCoords?.longitude != null
          ? originCoords
          : originQuery.trim())
      const destPayload =
        opts?.overrideDestination ??
        (destinationCoords?.latitude != null && destinationCoords?.longitude != null
          ? destinationCoords
          : destinationQuery.trim())

      if (!originPayload || (typeof originPayload === 'string' && !originPayload.trim())) return
      if (!destPayload || (typeof destPayload === 'string' && !destPayload.trim())) return

      setComfortLoading(true)
      setComfortError(null)
      setLiveRemaining(null)
      setLiveProgress(null)
      try {
        const res = await routingService.analyzeComfort({
          origin: originPayload,
          destination: destPayload,
          sensitivity: activeSensitivity,
        })
        setComfortResult(res)
        const initialRouteId =
          res.recommended_route_id ?? res.routes?.[0]?.route_id ?? null
        setSelectedRouteId(initialRouteId)
      } catch (err) {
        setComfortResult(null)
        setSelectedRouteId(null)
        setComfortError(
          err instanceof Error
            ? err.message
            : 'Live route comfort analysis is currently unavailable.',
        )
      } finally {
        setComfortLoading(false)
      }
    },
    [sensitivity, originCoords, originQuery, destinationCoords, destinationQuery],
  )

  // Load saved comfort settings from the traveller preferences
  useEffect(() => {
    let active = true
    preferenceQuizService.getComfortSettings().then((s) => {
      if (!active) return
      setSettings(s)
      if (s.motion_sensitivity) {
        setSensitivity(s.motion_sensitivity)
      }
    })
    return () => {
      active = false
    }
  }, [])

  // Inspect active itinerary for reliable next destination suggestions (never guessed/hardcoded)
  useEffect(() => {
    let active = true
    async function loadSuggestedDestination() {
      try {
        const [recData, existingSelection, approvedOptions] = await Promise.all([
          recommendationService.computeRecommendation(),
          travellerOptionsService.getSelectedOption(),
          travellerOptionsService.getItineraryOptions(),
        ])
        if (!active) return

        const selectedFromApproved = existingSelection?.option_id
          ? approvedOptions.find((o) => o.option_id === existingSelection.option_id)
          : undefined
        const chosenOption =
          selectedFromApproved ?? recData.result?.bestOption ?? approvedOptions[0]

        if (!chosenOption || !Array.isArray(chosenOption.days)) {
          setSuggestedStops([])
          return
        }

        setItineraryLabel(chosenOption.title)
        const stops: SuggestedStop[] = []
        for (const day of chosenOption.days) {
          for (const act of day.activities ?? []) {
            const loc = act.location
            const lat = typeof loc?.latitude === 'number' && Number.isFinite(loc.latitude) ? loc.latitude : null
            const lon = typeof loc?.longitude === 'number' && Number.isFinite(loc.longitude) ? loc.longitude : null
            const locName = (loc?.name || act.name || '').trim()
            if ((lat != null && lon != null) || locName) {
              stops.push({
                id: act.activity_id || `${day.day_number}_${act.name}`,
                name: act.name,
                locationName: locName,
                dayNumber: day.day_number,
                latitude: lat,
                longitude: lon,
              })
            }
          }
        }
        setSuggestedStops(stops)
      } catch {
        if (active) setSuggestedStops([])
      } finally {
        if (active) setItineraryCheckDone(true)
      }
    }
    void loadSuggestedDestination()
    return () => {
      active = false
    }
  }, [])

  const stopWatchPosition = useCallback(() => {
    if (watchIdRef.current != null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      stopWatchPosition()
    }
  }, [stopWatchPosition])

  const handleDetectCurrentLocation = () => {
    if (locationTrackingDisabled) {
      setLocationTrackingDisabled(false)
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationStatus('unavailable')
      setLocationMessage('Unable to detect location. Geolocation is not supported in this browser; please enter Origin manually.')
      return
    }

    setLocationStatus('detecting')
    setLocationMessage('Detecting location...')

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          setLocationStatus('unavailable')
          setLocationMessage('Unable to detect location. Received invalid GPS coordinates.')
          return
        }
        if (accuracy && accuracy > 50000) {
          setLocationStatus('unavailable')
          setLocationMessage('Unable to detect location reliably (GPS accuracy too coarse). You can still enter Origin manually.')
          return
        }

        const coordPoint: RoutePointInput = {
          name: `GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
          latitude,
          longitude,
        }

        try {
          const rev = await routingService.reverseGeocode(latitude, longitude)
          const readable = rev.name || coordPoint.name!
          const resolvedPoint: RoutePointInput = {
            name: readable,
            latitude,
            longitude,
          }
          setOriginCoords(resolvedPoint)
          setOriginQuery(readable)
          setLocationStatus('detected')
          setLocationMessage('Location detected.')

          const currentDest =
            destinationCoords?.latitude != null && destinationCoords?.longitude != null
              ? destinationCoords
              : destinationQuery.trim()
          if (currentDest) {
            void runLiveComfortCheck({ overrideOrigin: resolvedPoint, overrideDestination: currentDest })
          }
        } catch {
          // Geocoding failed: retain valid coordinates so routing can still proceed
          setOriginCoords(coordPoint)
          setOriginQuery(coordPoint.name!)
          setLocationStatus('geocode_failed')
          setLocationMessage('Location detected, but address lookup failed. Valid GPS coordinates are preserved for routing.')
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setLocationStatus('permission_denied')
          setLocationMessage('Permission denied. Enter your Origin manually below.')
        } else if (err.code === err.TIMEOUT) {
          setLocationStatus('unavailable')
          setLocationMessage('Unable to detect location (GPS request timed out). Enter Origin manually.')
        } else {
          setLocationStatus('unavailable')
          setLocationMessage('Unable to detect location (GPS/location services unavailable). Enter Origin manually.')
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  }

  const handleSelectSuggestedStop = (stop: SuggestedStop) => {
    const label = stop.locationName || stop.name
    const coordsPayload: RoutePointInput | null =
      stop.latitude != null && stop.longitude != null
        ? { name: label, latitude: stop.latitude, longitude: stop.longitude }
        : null
    setDestinationQuery(label)
    setDestinationCoords(coordsPayload)

    const currentOrigin =
      originCoords?.latitude != null && originCoords?.longitude != null
        ? originCoords
        : originQuery.trim()
    if (currentOrigin) {
      void runLiveComfortCheck({
        overrideOrigin: currentOrigin,
        overrideDestination: coordsPayload ?? label,
      })
    }
  }

  // Optimistic update, then persist through the preferences API
  const save = async (changes: Partial<ComfortSettings>) => {
    setSettings((prev) => ({ ...prev, ...changes }))
    setSaveState('saving')
    try {
      setSettings(await preferenceQuizService.updateComfortSettings(changes))
      setSaveState('saved')
    } catch {
      setSaveState('error')
    }
  }

  const routes: AnalyzedRouteAlternative[] = useMemo(
    () => comfortResult?.routes ?? [],
    [comfortResult],
  )

  const selectedRoute: AnalyzedRouteAlternative | null = useMemo(() => {
    if (!routes.length) return null
    return (
      routes.find((r) => r.route_id === selectedRouteId) ??
      routes.find((r) => r.route_id === comfortResult?.recommended_route_id) ??
      routes[0]
    )
  }, [routes, selectedRouteId, comfortResult?.recommended_route_id])

  const selectedPositions: [number, number][] = useMemo(
    () => (selectedRoute?.geometry ?? []).map((pt) => [pt.lat, pt.lon]),
    [selectedRoute],
  )

  const handleSensitivityChange = (level: 'low' | 'medium' | 'high') => {
    setSensitivity(level)
    void save({ motion_sensitivity: level })
    if (comfortResult && (originCoords || originQuery.trim()) && (destinationCoords || destinationQuery.trim())) {
      void runLiveComfortCheck({ overrideSensitivity: level })
    }
  }

  const startLiveJourney = () => {
    if (!selectedRoute || !selectedRoute.geometry?.length) {
      setLiveError('Analyse a route first before starting live journey monitoring.')
      return
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLiveStatus('signal_lost')
      setLiveError('GPS is unavailable in this browser.')
      return
    }

    stopWatchPosition()
    setLocationTrackingDisabled(false)
    setLiveError(null)
    setLiveStatus('tracking')
    lastRemainingCheckRef.current = { traveledKm: -1, timestamp: 0 }

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return

        setLivePosition({ lat: latitude, lon: longitude, accuracy })
        setLiveError(null)

        const match = matchGpsToRoute(
          { lat: latitude, lon: longitude },
          selectedRoute.geometry,
          selectedRoute.distance_km,
          selectedRoute.duration_minutes,
        )
        if (!match) return

        setLiveProgress(match)
        setLiveStatus(match.deviated ? 'deviated' : 'tracking')

        const now = Date.now()
        const prev = lastRemainingCheckRef.current
        const progressedEnough =
          prev.traveledKm < 0 || Math.abs(match.traveledKm - prev.traveledKm) >= 0.25
        const elapsedEnough = now - prev.timestamp >= 20_000

        if ((progressedEnough || elapsedEnough) && match.remainingPoints.length >= 3) {
          lastRemainingCheckRef.current = { traveledKm: match.traveledKm, timestamp: now }
          try {
            const rem = await routingService.analyzeRemainingComfort({
              points: match.remainingPoints,
              remaining_distance_km: match.remainingDistanceKm,
              remaining_duration_minutes: match.remainingDurationMinutes,
              sensitivity,
            })
            setLiveRemaining(rem)
          } catch {
            // Keep last valid predictions if a periodic refresh fails
          }
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          stopWatchPosition()
          setLiveStatus('disabled')
          setLiveError('Location permission denied. Live journey tracking stopped.')
        } else {
          setLiveStatus('signal_lost')
          setLiveError('GPS signal temporarily lost or timed out. Waiting for signal...')
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
    )
  }

  const stopLiveJourney = () => {
    stopWatchPosition()
    setLiveStatus('stopped')
    setLiveError(null)
  }

  const disableLocationTracking = () => {
    stopWatchPosition()
    setLocationTrackingDisabled(true)
    setLiveStatus('disabled')
    setLivePosition(null)
    setLiveProgress(null)
    setLiveRemaining(null)
    setLiveError(null)
  }

  const handleRecalculateFromCurrentPos = () => {
    if (!livePosition) return
    const updatedOrigin: RoutePointInput = {
      name: `Current Position (${livePosition.lat.toFixed(4)}, ${livePosition.lon.toFixed(4)})`,
      latitude: livePosition.lat,
      longitude: livePosition.lon,
    }
    setOriginCoords(updatedOrigin)
    setOriginQuery(updatedOrigin.name!)
    void runLiveComfortCheck({ overrideOrigin: updatedOrigin })
  }

  const isLiveActive = liveStatus === 'tracking' || liveStatus === 'deviated' || liveStatus === 'signal_lost'
  const displayedReport =
    (isLiveActive && liveRemaining?.comfort_report) ||
    selectedRoute?.comfort_report ||
    comfortResult?.comfort_report ||
    null
  const displayedRiskLevel =
    (isLiveActive && liveRemaining?.risk_level) ||
    selectedRoute?.risk_level ||
    comfortResult?.risk_level ||
    'unknown'
  const displayedComfortScore =
    (isLiveActive && liveRemaining?.comfort_score) ??
    selectedRoute?.comfort_score ??
    comfortResult?.comfort_score ??
    null
  const displayedDistanceKm =
    (isLiveActive && liveProgress ? liveProgress.remainingDistanceKm : undefined) ??
    selectedRoute?.distance_km ??
    comfortResult?.route_distance_km
  const displayedDurationMin =
    (isLiveActive && liveProgress ? liveProgress.remainingDurationMinutes : undefined) ??
    selectedRoute?.duration_minutes ??
    comfortResult?.route.duration_min
  const displayedUpcoming: UpcomingRoadConditions | null =
    (isLiveActive && liveRemaining?.upcoming_conditions) ||
    selectedRoute?.upcoming_conditions ||
    comfortResult?.upcoming_conditions ||
    null

  return (
    <div className="space-y-8">
      {/* Header: same pattern as the company dashboard */}
      <header>
        <p className="text-sm font-medium text-sage">Comfort on winding roads</p>
        <h1 className="text-4xl">Motion sickness mode</h1>
        <p className="mt-1 text-sm text-ink/70">
          We warn you before hairpin stretches and save you a better seat.
        </p>
      </header>

      {/* One control for the whole feature */}
      <Card variant={motionAlertsEnabled ? 'highlighted' : 'default'} className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl">Comfort alerts</h2>
              <Badge variant={motionAlertsEnabled ? 'success' : 'default'}>
                {motionAlertsEnabled ? 'On' : 'Off'}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-ink/70">
              A heads-up 20 minutes before the vehicle reaches a winding section.
            </p>
          </div>
          <Button
            variant={motionAlertsEnabled ? 'outline' : 'primary'}
            onClick={() => save({ motion_alerts_enabled: !motionAlertsEnabled })}
            aria-pressed={motionAlertsEnabled}
          >
            {motionAlertsEnabled ? 'Turn off' : 'Turn on'}
          </Button>
        </div>

        <div className="border-t border-navy/10 pt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-navy">Preferred seat</p>
            <p className="text-xs text-ink/60" aria-live="polite">
              {saveState === 'saving' && 'Saving…'}
              {saveState === 'saved' && '✓ Saved to your preferences'}
              {saveState === 'error' && <span className="text-flame-dark">Couldn't save. Try again.</span>}
            </p>
          </div>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Preferred seat">
            {SEATS.map((seat) => (
              <button
                key={seat.id}
                type="button"
                aria-pressed={preferredSeat === seat.id}
                onClick={() => save({ preferred_seat: seat.id })}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                  preferredSeat === seat.id
                    ? 'border-navy bg-navy text-cream'
                    : 'border-navy/20 bg-white text-navy hover:border-navy/50',
                )}
              >
                {seat.label}
              </button>
            ))}
          </div>
        </div>
        <div className="border-t border-navy/10 pt-4">
          <p className="text-sm font-semibold text-navy">Motion sensitivity level</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Sensitivity level">
            {(['low', 'medium', 'high'] as const).map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={sensitivity === level}
                onClick={() => handleSensitivityChange(level)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-sm font-medium capitalize transition-colors',
                  sensitivity === level
                    ? 'border-navy bg-navy text-cream'
                    : 'border-navy/20 bg-white text-navy hover:border-navy/50',
                )}
              >
                {level}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Live Route Comfort Analysis via POST /routing/comfort */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-2xl">Live route comfort check</h2>
            <p className="mt-1 text-sm text-ink/70">
              Analyse real OSRM road curvature and get comfort suggestions for any stretch.
            </p>
          </div>
          <Badge variant="info">OSRM + Comfort AI</Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Input
              label="Origin"
              value={originQuery}
              onChange={(e) => {
                setOriginQuery(e.target.value)
                setOriginCoords(null)
              }}
              placeholder="e.g. Munnar, Kerala"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDetectCurrentLocation}
                disabled={locationStatus === 'detecting'}
              >
                {locationStatus === 'detecting'
                  ? 'Detecting location...'
                  : '📍 Use My Current Location'}
              </Button>
              {locationMessage && (
                <span
                  className={cn(
                    'text-xs font-medium',
                    locationStatus === 'detected'
                      ? 'text-sage-dark'
                      : locationStatus === 'permission_denied' || locationStatus === 'unavailable'
                        ? 'text-flame-dark'
                        : 'text-ink/70',
                  )}
                  aria-live="polite"
                >
                  {locationMessage}
                </span>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <Input
              label="Destination"
              value={destinationQuery}
              onChange={(e) => {
                setDestinationQuery(e.target.value)
                setDestinationCoords(null)
              }}
              placeholder="e.g. Top Station, Munnar"
            />
            {itineraryCheckDone && suggestedStops.length > 0 && (
              <div className="rounded-lg border border-navy/10 bg-cream/70 px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-ink/80">
                    Suggested from {itineraryLabel ?? 'active itinerary'}:{' '}
                    <strong className="text-navy">
                      {suggestedStops[0].locationName || suggestedStops[0].name}
                    </strong>{' '}
                    (Day {suggestedStops[0].dayNumber})
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => handleSelectSuggestedStop(suggestedStops[0])}
                  >
                    Use as Destination
                  </Button>
                </div>
                {suggestedStops.length > 1 && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-ink/60">Other itinerary stops:</span>
                    {suggestedStops.slice(1, 5).map((stop) => (
                      <button
                        key={stop.id}
                        type="button"
                        onClick={() => handleSelectSuggestedStop(stop)}
                        className="rounded-full border border-navy/15 bg-white px-2 py-0.5 text-[11px] font-medium text-navy hover:border-navy/40"
                      >
                        Day {stop.dayNumber}: {stop.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {itineraryCheckDone && suggestedStops.length === 0 && (
              <p className="text-xs text-ink/60">
                No reliable upcoming destination found in an active itinerary — enter a destination manually.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => runLiveComfortCheck()}
            disabled={comfortLoading || (!originCoords && !originQuery.trim()) || (!destinationCoords && !destinationQuery.trim())}
          >
            {comfortLoading ? 'Analysing route…' : 'Analyse Route Comfort'}
          </Button>
          {selectedRoute && !isLiveActive && (
            <Button
              type="button"
              variant="secondary"
              onClick={startLiveJourney}
            >
              Start Live Journey
            </Button>
          )}
          {isLiveActive && (
            <>
              <Button type="button" variant="outline" onClick={stopLiveJourney}>
                Stop Journey
              </Button>
              <Button type="button" variant="ghost" onClick={disableLocationTracking}>
                Disable Location Tracking
              </Button>
            </>
          )}
          {comfortLoading && <Spinner size="sm" />}
        </div>

        {liveError && (
          <AlertBanner variant="warning" title="Live Journey GPS Notice">
            {liveError}
          </AlertBanner>
        )}

        {liveStatus === 'deviated' && liveProgress && (
          <AlertBanner variant="warning" title="Route Deviation Detected">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                You appear to be {liveProgress.distanceToRouteKm} km off the planned route.
              </span>
              <Button type="button" size="sm" variant="primary" onClick={handleRecalculateFromCurrentPos}>
                Recalculate Route
              </Button>
            </div>
          </AlertBanner>
        )}

        {comfortError && (
          <AlertBanner
            variant="warning"
            title={
              /geocoding|nominatim|could not resolve location/i.test(comfortError)
                ? 'Location Lookup (Geocoding) Unavailable'
                : 'Routing / Comfort Service Unavailable'
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{comfortError}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => runLiveComfortCheck()}
                disabled={comfortLoading}
              >
                {comfortLoading ? 'Retrying…' : 'Retry'}
              </Button>
            </div>
          </AlertBanner>
        )}

        {comfortResult && (
          <div className="space-y-4">
            {/* Recommendation explanation */}
            {comfortResult.recommendation_reason && (
              <div className="rounded-xl border border-sage/30 bg-mint/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="success">
                      Recommended: {comfortResult.recommended_route_id ?? 'route_1'}
                    </Badge>
                    <Badge variant="outline">
                      Sensitivity: {comfortResult.traveller_sensitivity}
                    </Badge>
                    <Badge variant="outline">
                      Seat saved: {preferredSeat}
                    </Badge>
                    {comfortResult.single_route_only && (
                      <Badge variant="default">Single OSRM route available</Badge>
                    )}
                  </div>
                  <span className="text-xs font-medium text-ink/70">
                    {comfortResult.route_count ?? routes.length} route
                    {(comfortResult.route_count ?? routes.length) === 1 ? '' : 's'} evaluated
                  </span>
                </div>
                <p className="mt-2 text-sm text-navy font-medium">
                  {comfortResult.recommendation_reason}
                </p>
              </div>
            )}

            {/* Route alternatives comparison cards */}
            {routes.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-navy/80">
                  Available OSRM Route Alternatives (click to inspect &amp; highlight on map)
                </p>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {routes.map((route) => {
                    const isSelected = selectedRoute?.route_id === route.route_id
                    return (
                      <button
                        key={route.route_id}
                        type="button"
                        onClick={() => setSelectedRouteId(route.route_id)}
                        className={cn(
                          'rounded-xl border p-3.5 text-left transition-all',
                          isSelected
                            ? 'border-navy bg-cream shadow-sm ring-1 ring-navy/20'
                            : 'border-navy/15 bg-white hover:border-navy/40',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-navy">
                            #{route.rank} · {route.route_id}
                          </span>
                          {route.is_recommended && (
                            <Badge variant="success">Recommended</Badge>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink/75">
                          <span className="font-semibold text-navy">{route.distance_km} km</span>
                          <span>·</span>
                          <span>{route.duration_minutes} min</span>
                          {route.comfort_score != null && (
                            <>
                              <span>·</span>
                              <span className="font-semibold text-sage-dark">
                                Comfort {route.comfort_score}/100
                              </span>
                            </>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={
                              route.risk_level === 'high'
                                ? 'danger'
                                : route.risk_level === 'medium'
                                  ? 'warning'
                                  : 'success'
                            }
                          >
                            Risk: {route.risk_level ?? 'unknown'}
                          </Badge>
                          <Badge variant="outline">
                            {route.sharp_turn_count} sharp turn{route.sharp_turn_count === 1 ? '' : 's'}
                          </Badge>
                          <Badge variant="outline">
                            {route.winding_sections_count} winding section
                            {route.winding_sections_count === 1 ? '' : 's'}
                          </Badge>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Selected route map */}
            {selectedPositions.length >= 2 && (
              <div className="overflow-hidden rounded-xl border border-navy/15">
                <MapContainer
                  center={selectedPositions[0]}
                  zoom={12}
                  className="h-64 w-full z-0"
                  scrollWheelZoom={false}
                >
                  <TileLayer
                    attribution="&copy; OpenStreetMap contributors"
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <FitRouteBounds positions={selectedPositions} />
                  {routes.map((route) => {
                    if (route.route_id === selectedRoute?.route_id) return null
                    const pts: [number, number][] = route.geometry.map((p) => [p.lat, p.lon])
                    if (pts.length < 2) return null
                    return (
                      <Polyline
                        key={route.route_id}
                        positions={pts}
                        pathOptions={{ color: '#64748b', weight: 3, opacity: 0.45, dashArray: '6 6' }}
                      />
                    )
                  })}
                  <Polyline
                    positions={selectedPositions}
                    pathOptions={{ color: '#124076', weight: 5, opacity: 0.9 }}
                  />
                  <CircleMarker
                    center={selectedPositions[0]}
                    radius={7}
                    pathOptions={{ color: '#52745B', fillColor: '#52745B', fillOpacity: 1 }}
                  >
                    <Popup>Origin: {comfortResult.origin.name ?? originQuery}</Popup>
                  </CircleMarker>
                  <CircleMarker
                    center={selectedPositions[selectedPositions.length - 1]}
                    radius={7}
                    pathOptions={{ color: '#FF4B0B', fillColor: '#FF4B0B', fillOpacity: 1 }}
                  >
                    <Popup>Destination: {comfortResult.destination.name ?? destinationQuery}</Popup>
                  </CircleMarker>
                  {livePosition && (
                    <CircleMarker
                      center={[livePosition.lat, livePosition.lon]}
                      radius={8}
                      pathOptions={{ color: '#0f766e', fillColor: '#14b8a6', fillOpacity: 0.95 }}
                    >
                      <Popup>
                        Live GPS Position ({livePosition.lat.toFixed(4)}, {livePosition.lon.toFixed(4)})
                      </Popup>
                    </CircleMarker>
                  )}
                </MapContainer>
              </div>
            )}

            {/* Journey Details summary */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-navy/10 bg-white p-3.5 text-xs sm:grid-cols-5">
              <div>
                <p className="text-ink/60">Current location</p>
                <p className="mt-0.5 font-semibold text-navy">
                  {comfortResult.origin.name ?? (originQuery || 'Manual origin')}
                </p>
              </div>
              <div>
                <p className="text-ink/60">Selected destination</p>
                <p className="mt-0.5 font-semibold text-navy">
                  {comfortResult.destination.name ?? destinationQuery}
                </p>
              </div>
              <div>
                <p className="text-ink/60">Remaining distance</p>
                <p className="mt-0.5 font-semibold text-navy">
                  {displayedDistanceKm != null ? `${displayedDistanceKm} km` : '—'}
                </p>
              </div>
              <div>
                <p className="text-ink/60">Est. remaining time</p>
                <p className="mt-0.5 font-semibold text-navy">
                  {displayedDurationMin != null ? `~${displayedDurationMin} min` : '—'}
                </p>
              </div>
              <div>
                <p className="text-ink/60">GPS tracking status</p>
                <p className="mt-0.5 font-semibold text-navy capitalize">
                  {liveStatus === 'idle' ? 'Not started' : liveStatus.replace('_', ' ')}
                </p>
              </div>
            </div>

            {/* Selected route comfort report details */}
            <div className="space-y-3 rounded-xl border border-navy/10 bg-cream/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {selectedRoute && (
                    <Badge variant="navy">{selectedRoute.route_id}</Badge>
                  )}
                  <Badge
                    variant={
                      displayedRiskLevel === 'high'
                        ? 'danger'
                        : displayedRiskLevel === 'medium'
                          ? 'warning'
                          : 'success'
                    }
                  >
                    Risk: {displayedRiskLevel}
                  </Badge>
                  {displayedComfortScore != null && (
                    <Badge variant="success">
                      Comfort Score: {displayedComfortScore}/100
                    </Badge>
                  )}
                  <Badge variant="outline">
                    Sensitivity: {displayedReport?.traveller_sensitivity ?? comfortResult.traveller_sensitivity}
                  </Badge>
                  <Badge variant="navy">
                    Source: {displayedReport?.analysis_source ?? comfortResult.analysis_source}
                  </Badge>
                </div>
                <span className="text-xs font-medium text-ink/70">
                  {displayedDistanceKm} km · {displayedDurationMin} min
                </span>
              </div>

              {(displayedReport?.curvature_summary ?? comfortResult.curvature_summary) && (
                <p className="text-sm text-navy font-medium">
                  {displayedReport?.curvature_summary ?? comfortResult.curvature_summary}
                </p>
              )}

              {selectedRoute && (
                <p className="text-xs text-ink/70">
                  Detected {selectedRoute.sharp_turn_count} sharp turn
                  {selectedRoute.sharp_turn_count === 1 ? '' : 's'} and{' '}
                  {selectedRoute.winding_sections_count} winding section
                  {selectedRoute.winding_sections_count === 1 ? '' : 's'} along{' '}
                  {selectedRoute.route_id}.
                </p>
              )}

              {(displayedReport?.comfort_suggestions ?? comfortResult.comfort_suggestions).length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-sm text-ink/80 marker:text-sage">
                  {(displayedReport?.comfort_suggestions ?? comfortResult.comfort_suggestions).map(
                    (suggestion, idx) => (
                      <li key={idx}>{suggestion}</li>
                    ),
                  )}
                </ul>
              )}

              {comfortResult.warnings.length > 0 && (
                <p className="text-xs text-ink/60">
                  Note: {comfortResult.warnings.join(' ')}
                </p>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Upcoming Road Conditions: dynamic predictions from OSRM geometry & Comfort AI */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl">Upcoming road conditions</h2>
            <p className="mt-0.5 text-xs text-ink/65">
              Calculated from OSRM route geometry and Comfort AI curvature analysis. Arrival times are estimates (not live traffic).
            </p>
          </div>
          {displayedUpcoming?.predictions_available && (
            <Badge
              variant={
                displayedUpcoming.upcoming_curve_concentration === 'High'
                  ? 'danger'
                  : displayedUpcoming.upcoming_curve_concentration === 'Medium'
                    ? 'warning'
                    : 'success'
              }
            >
              Curve concentration: {displayedUpcoming.upcoming_curve_concentration}
            </Badge>
          )}
        </div>

        {!comfortResult ? (
          <Card padding="md">
            <p className="text-sm text-ink/70">
              Analyse a route above to detect upcoming sharp turns, winding road sections, and estimated arrival times.
            </p>
          </Card>
        ) : !displayedUpcoming?.predictions_available ? (
          <Card padding="md">
            <p className="text-sm text-ink/70">
              Upcoming road-condition predictions are unavailable for this segment
              {displayedUpcoming?.unavailable_reason ? `: ${displayedUpcoming.unavailable_reason}` : '.'}
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Card padding="md">
                <p className="text-xs text-ink/60">Upcoming sharp turn sections</p>
                <p className="mt-1 text-2xl font-bold text-navy">
                  {displayedUpcoming.sharp_turn_sections_count}
                </p>
              </Card>
              <Card padding="md">
                <p className="text-xs text-ink/60">Upcoming winding road sections</p>
                <p className="mt-1 text-2xl font-bold text-navy">
                  {displayedUpcoming.winding_sections_count}
                </p>
              </Card>
              <Card padding="md">
                <p className="text-xs text-ink/60">Next potentially uncomfortable section</p>
                {displayedUpcoming.next_uncomfortable_section ? (
                  <div className="mt-1">
                    <p className="text-sm font-semibold text-navy">
                      {displayedUpcoming.next_uncomfortable_section.label}
                    </p>
                    <p className="text-xs text-ink/70">
                      ~{displayedUpcoming.next_uncomfortable_section.estimated_arrival_minutes} min away ·{' '}
                      {displayedUpcoming.next_uncomfortable_section.distance_km} km ahead
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 text-sm font-medium text-sage-dark">
                    No sharp turns or winding sections detected ahead
                  </p>
                )}
              </Card>
            </div>

            {displayedUpcoming.upcoming_events.length > 0 && (
              <Card padding="md" className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-navy/10 text-xs uppercase text-ink/60">
                      <th className="py-2 pr-4">Road condition</th>
                      <th className="py-2 pr-4">Distance ahead</th>
                      <th className="py-2 pr-4">Estimated arrival</th>
                      <th className="py-2">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy/10">
                    {displayedUpcoming.upcoming_events.slice(0, 12).map((evt) => (
                      <tr key={evt.id}>
                        <td className="py-2 pr-4 font-medium text-navy">{evt.label}</td>
                        <td className="py-2 pr-4 text-ink/80">{evt.distance_km} km</td>
                        <td className="py-2 pr-4 text-ink/80">
                          In approximately {evt.estimated_arrival_minutes} min
                        </td>
                        <td className="py-2 text-xs text-ink/70">
                          {evt.type === 'winding_section'
                            ? `${evt.turn_count} turns · ${evt.section_length_km} km stretch · ${evt.avg_curvature_deg_per_km} deg/km`
                            : `${evt.angle_degrees}° heading change`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-ink/55">{displayedUpcoming.eta_basis_note}</p>
              </Card>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
