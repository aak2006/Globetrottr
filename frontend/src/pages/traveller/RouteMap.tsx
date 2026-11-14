import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { AlertBanner, Card, Spinner, buttonStyles } from '../../components/ui'
import { routingService } from '../../services/routingService'
import { travellerOptionsService } from '../../services/travellerOptionsService'
import type { ItineraryOptionDetails, TravellerTripDetails } from '../../types/travellerOptions'

function createPin(emoji: string, bg: string, label: string) {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `
      <div style="display:flex; flex-direction:column; align-items:center; transform: translate(-50%, -100%);">
        <div style="background:${bg}; color:white; width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 6px rgba(0,0,0,0.3); border:2px solid white; font-size:15px;">
          ${emoji}
        </div>
        <div style="background:white; color:#124076; font-weight:700; font-size:10px; padding:2px 6px; border-radius:4px; box-shadow:0 2px 4px rgba(0,0,0,0.15); margin-top:2px; white-space:nowrap; border:1px solid #e2e8f0;">
          ${label}
        </div>
      </div>
    `,
    iconSize: [32, 46],
    iconAnchor: [0, 0],
  })
}

interface MapStop {
  name: string
  coords: [number, number]
  type: string
  elevation: string
  icon: string
  color: string
}

export default function RouteMap() {
  const [map, setMap] = useState<L.Map | null>(null)
  const [activeStop, setActiveStop] = useState<string | null>(null)
  const [trip, setTrip] = useState<TravellerTripDetails | null>(null)
  const [stops, setStops] = useState<MapStop[]>([])
  const [routeLine, setRouteLine] = useState<[number, number][]>([])
  const [loading, setLoading] = useState(true)
  const [routingError, setRoutingError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function loadRouteData() {
      setLoading(true)
      setRoutingError(null)
      try {
        const [tripDetails, options] = await Promise.all([
          travellerOptionsService.getTripDetails(),
          travellerOptionsService.getItineraryOptions(),
        ])
        if (!active) return
        setTrip(tripDetails)

        const selectedOption: ItineraryOptionDetails | undefined =
          options.find((o) => o.style === 'balanced') ?? options[0]

        if (!selectedOption) {
          setStops([])
          setRouteLine([])
          setRoutingError('No itinerary options have been generated for this trip yet.')
          return
        }

        const extractedStops: MapStop[] = []
        for (const day of selectedOption.days) {
          for (const act of day.activities) {
            const lat = act.location?.latitude
            const lon = act.location?.longitude
            if (typeof lat === 'number' && typeof lon === 'number') {
              extractedStops.push({
                name: act.name,
                coords: [lat, lon],
                type: `Day ${day.day_number} · ${act.category}`,
                elevation: act.location.name,
                icon: act.is_fixed ? '📍' : '🗺️',
                color: act.is_fixed ? '#FF4B0B' : '#124076',
              })
            }
          }
        }
        setStops(extractedStops)

        try {
          const routing = await routingService.getOptionRouting(
            tripDetails.trip_id,
            selectedOption.option_id,
          )
          if (!active) return
          const pts: [number, number][] = []
          for (const day of routing.days) {
            for (const leg of day.legs) {
              if (leg.available && Array.isArray(leg.geometry)) {
                for (const pt of leg.geometry) {
                  pts.push([pt.lat, pt.lon])
                }
              }
            }
          }
          setRouteLine(pts)
          if (!routing.routing_available && pts.length === 0) {
            setRoutingError('OSRM route geometry is unavailable for some legs; showing activity markers only.')
          }
        } catch (err) {
          if (!active) return
          setRouteLine([])
          setRoutingError(
            err instanceof Error
              ? err.message
              : 'Live route geometry could not be loaded from OSRM.',
          )
        }
      } catch (err) {
        if (!active) return
        setRoutingError(
          err instanceof Error ? err.message : 'Unable to load trip stops from backend.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadRouteData()
    return () => {
      active = false
    }
  }, [])

  const center: [number, number] = stops[0]?.coords ?? [10.0889, 77.0595]

  const focusStop = (name: string, coords: [number, number]) => {
    setActiveStop(name)
    map?.flyTo(coords, 14, { duration: 0.8 })
    document.getElementById('route-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="space-y-8">
      {/* Header: same pattern as the company dashboard */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-sage">{trip?.destination ?? 'Trip Route'}</p>
          <h1 className="text-4xl">Route map</h1>
          <p className="mt-1 text-sm text-ink/70">Stops, viewpoints and OSRM road paths.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/traveller/timeline" className={buttonStyles('outline', 'sm')}>
            Timeline
          </Link>
          <Link to="/traveller/options" className={buttonStyles('secondary', 'sm')}>
            Itineraries →
          </Link>
        </div>
      </header>

      {routingError && (
        <AlertBanner variant="warning" title="Route Geometry Notice">
          {routingError}
        </AlertBanner>
      )}

      {/* Map Card */}
      {/* isolate + z-0: keeps Leaflet's high z-index layers inside the card, under the sticky navbar */}
      <Card id="route-map" padding="none" className="relative isolate z-0 overflow-hidden scroll-mt-24">
        {loading ? (
          <div className="flex h-[420px] flex-col items-center justify-center">
            <Spinner size="lg" />
            <p className="mt-3 text-sm text-ink/60">Loading route map from backend...</p>
          </div>
        ) : (
          <div className="h-[420px] w-full">
            <MapContainer ref={setMap} center={center} zoom={12} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {routeLine.length > 1 && (
                <Polyline positions={routeLine} pathOptions={{ color: '#124076', weight: 4, opacity: 0.85 }} />
              )}
              {stops.map((wp, idx) => (
                <Marker key={`${wp.name}-${idx}`} position={wp.coords} icon={createPin(wp.icon, wp.color, wp.name)}>
                  <Popup>
                    <div className="p-1 text-xs">
                      <p className="font-bold text-navy text-sm">{wp.name}</p>
                      <p className="text-sage font-semibold">{wp.type}</p>
                      <p className="text-ink/60 mt-0.5">{wp.elevation}</p>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        )}
      </Card>

      {/* Stops: tap one to find it on the map */}
      <section aria-label="Stops" className="space-y-3">
        <h2 className="text-2xl">Stops</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stops.map((wp, idx) => {
            const isActive = activeStop === wp.name
            return (
              <li key={`${wp.name}-${idx}`}>
                <button
                  type="button"
                  onClick={() => focusStop(wp.name, wp.coords)}
                  aria-pressed={isActive}
                  className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky ${
                    isActive ? 'border-navy bg-mint' : 'border-navy/10 bg-white hover:border-navy/30'
                  }`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cream text-xl" aria-hidden="true">
                    {wp.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-navy">{wp.name}</span>
                    <span className="block text-xs text-ink/60">
                      {wp.type} · {wp.elevation}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
