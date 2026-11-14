import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { AlertBanner, Card, Badge, Button, Input, Spinner } from '../../components/ui'
import { cn } from '../../lib/cn'
import { defaultComfortSettings, preferenceQuizService } from '../../services/preferenceQuizService'
import {
  routingService,
  type AnalyzedRouteAlternative,
  type RouteComfortApiResponse,
} from '../../services/routingService'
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

const WINDING_ROAD_SECTORS = [
  {
    id: 'SEC_01',
    name: 'Mattupetty to Echo Point Ghat Section',
    curvature: 'High (42 hairpin bends)',
    estimated_transit: '35 minutes',
    comfort_level: 'Caution: Winding road',
    recommendations: [
      'Sit in front or middle rows of vehicle',
      'Focus eyesight on the horizon through front windshield',
      'Keep fresh air circulation open or AC on fresh intake',
      'Take anti-nausea mints or ginger lozenges 15 mins prior',
    ],
  },
  {
    id: 'SEC_02',
    name: 'Munnar Town to Top Station Cloud Ridge',
    curvature: 'Moderate (28 curves)',
    estimated_transit: '45 minutes',
    comfort_level: 'Moderate incline & gentle swerves',
    recommendations: [
      'Avoid reading on mobile screens or books during transit',
      'Hydrate with small sips of cool water',
      'Listen to steady audiobooks or calming group playlist',
    ],
  },
  {
    id: 'SEC_03',
    name: 'Devikulam Estate to Lockhart Gap Descent',
    curvature: 'Low-to-Moderate (18 curves)',
    estimated_transit: '25 minutes',
    comfort_level: 'Scenic valley gradient',
    recommendations: [
      'Scheduled scenic overlook stop at halfway point',
      'Light snacks only before vehicle departure',
    ],
  },
]

const SEATS: { id: SeatPreference; label: string }[] = [
  { id: 'front', label: 'Front (best)' },
  { id: 'middle', label: 'Middle' },
  { id: 'rear', label: 'Rear' },
]

export default function MotionSicknessMode() {
  const [settings, setSettings] = useState<ComfortSettings>(defaultComfortSettings)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [sensitivity, setSensitivity] = useState<'low' | 'medium' | 'high'>('medium')
  const [originQuery, setOriginQuery] = useState('Munnar, Kerala')
  const [destinationQuery, setDestinationQuery] = useState('Top Station, Munnar')
  const [comfortResult, setComfortResult] = useState<RouteComfortApiResponse | null>(null)
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null)
  const [comfortLoading, setComfortLoading] = useState(false)
  const [comfortError, setComfortError] = useState<string | null>(null)
  const motionAlertsEnabled = settings.motion_alerts_enabled
  const preferredSeat = settings.preferred_seat

  const runLiveComfortCheck = async (overrideSensitivity?: 'low' | 'medium' | 'high') => {
    const activeSensitivity = overrideSensitivity ?? sensitivity
    setComfortLoading(true)
    setComfortError(null)
    try {
      const res = await routingService.analyzeComfort({
        origin: originQuery.trim(),
        destination: destinationQuery.trim(),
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
  }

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
    if (comfortResult && originQuery.trim() && destinationQuery.trim()) {
      void runLiveComfortCheck(level)
    }
  }

  const displayedReport = selectedRoute?.comfort_report ?? comfortResult?.comfort_report ?? null
  const displayedRiskLevel = selectedRoute?.risk_level ?? comfortResult?.risk_level ?? 'unknown'
  const displayedComfortScore = selectedRoute?.comfort_score ?? comfortResult?.comfort_score ?? null
  const displayedDistanceKm = selectedRoute?.distance_km ?? comfortResult?.route_distance_km
  const displayedDurationMin = selectedRoute?.duration_minutes ?? comfortResult?.route.duration_min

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
          <Input
            label="Origin"
            value={originQuery}
            onChange={(e) => setOriginQuery(e.target.value)}
            placeholder="e.g. Munnar, Kerala"
          />
          <Input
            label="Destination"
            value={destinationQuery}
            onChange={(e) => setDestinationQuery(e.target.value)}
            placeholder="e.g. Top Station, Munnar"
          />
        </div>

        <div className="flex items-center gap-3">
          <Button
            onClick={() => runLiveComfortCheck()}
            disabled={comfortLoading || !originQuery.trim() || !destinationQuery.trim()}
          >
            {comfortLoading ? 'Analysing route…' : 'Analyse Route Comfort'}
          </Button>
          {comfortLoading && <Spinner size="sm" />}
        </div>

        {comfortError && (
          <AlertBanner variant="warning" title="Routing / Comfort Service Unavailable">
            {comfortError}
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
                </MapContainer>
              </div>
            )}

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

      {/* Winding sections: one row each, tips on demand */}
      <section className="space-y-4">
        <h2 className="text-2xl">Winding sections ahead</h2>
        <div className="space-y-3">
          {WINDING_ROAD_SECTORS.map((sec) => (
            <Card key={sec.id} padding="md">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg leading-snug">{sec.name}</h3>
                  <p className="mt-0.5 text-sm text-ink/60">
                    {sec.curvature} · {sec.estimated_transit}
                  </p>
                </div>
                <Badge variant="warning">{sec.comfort_level}</Badge>
              </div>

              <details className="group mt-3">
                <summary className="cursor-pointer list-none text-sm font-medium text-sage hover:text-sage-dark">
                  <span className="group-open:hidden">▸ Show {sec.recommendations.length} tips</span>
                  <span className="hidden group-open:inline">▾ Hide tips</span>
                </summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/80 marker:text-sage">
                  {sec.recommendations.map((rec) => (
                    <li key={rec}>{rec}</li>
                  ))}
                </ul>
              </details>
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}
