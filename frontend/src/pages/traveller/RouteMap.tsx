import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Card, buttonStyles } from '../../components/ui'
import { mockTravellerTrip } from '../../mocks/travellerOptionsMockData'
import { initialDivergenceTrip } from '../../mocks/divergenceMockData'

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

const WAYPOINTS = [
  {
    name: 'KDHP Tea Museum',
    coords: [10.0905, 77.0628] as [number, number],
    type: 'Cultural Landmark',
    elevation: '1,530m',
    icon: '🍵',
    color: '#124076',
  },
  {
    name: 'Mattupetty Dam Reservoir',
    coords: [10.106, 77.123] as [number, number],
    type: 'Lake & Boating',
    elevation: '1,700m',
    icon: '⛵',
    color: '#52745B',
  },
  {
    name: 'Echo Point Ridge',
    coords: [10.1262, 77.1469] as [number, number],
    type: 'Nature & Trekking',
    elevation: '1,820m',
    icon: '🧗',
    color: '#0d315e',
  },
  {
    name: 'Top Station Ridge Overlook',
    coords: [10.0667, 77.2333] as [number, number],
    type: 'Highest Viewpoint',
    elevation: '2,200m',
    icon: '☁️',
    color: '#1689F8',
  },
  {
    // Same place, name and coordinates as the shared divergence data
    name: initialDivergenceTrip.reunion.reunion_point,
    coords: [initialDivergenceTrip.reunion.lat, initialDivergenceTrip.reunion.lng] as [number, number],
    type: 'Central Reunion Hub',
    elevation: '1,500m',
    icon: '📍',
    color: '#FF4B0B', // flame = the group meeting point, same as the reunion alert
  },
]

export default function RouteMap() {
  const center: [number, number] = [10.0905, 77.09]
  const [map, setMap] = useState<L.Map | null>(null)
  const [activeStop, setActiveStop] = useState<string | null>(null)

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
          <p className="text-sm font-medium text-sage">{mockTravellerTrip.destination}</p>
          <h1 className="text-4xl">Route map</h1>
          <p className="mt-1 text-sm text-ink/70">Stops, viewpoints and the group meeting point.</p>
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

      {/* Map Card */}
      {/* isolate + z-0: keeps Leaflet's high z-index layers inside the card, under the sticky navbar */}
      <Card id="route-map" padding="none" className="relative isolate z-0 overflow-hidden scroll-mt-24">
        <div className="h-[420px] w-full">
          <MapContainer ref={setMap} center={center} zoom={12} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {WAYPOINTS.map((wp, idx) => (
              <Marker key={idx} position={wp.coords} icon={createPin(wp.icon, wp.color, wp.name)}>
                <Popup>
                  <div className="p-1 text-xs">
                    <p className="font-bold text-navy text-sm">{wp.name}</p>
                    <p className="text-sage font-semibold">{wp.type}</p>
                    <p className="text-ink/60 mt-0.5">Elevation: {wp.elevation}</p>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </Card>

      {/* Stops: tap one to find it on the map */}
      <section aria-label="Stops" className="space-y-3">
        <h2 className="text-2xl">Stops</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {WAYPOINTS.map((wp) => {
            const isActive = activeStop === wp.name
            return (
              <li key={wp.name}>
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
