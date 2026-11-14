import { Link } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Card, Button } from '../../components/ui'
import { mockTravellerTrip } from '../../mocks/travellerOptionsMockData'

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
    color: '#FF4B0B',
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
    name: 'Hotel Silver Spoons Lawn',
    coords: [10.0872, 77.0608] as [number, number],
    type: 'Central Reunion Hub',
    elevation: '1,500m',
    icon: '📍',
    color: '#52745B',
  },
]

export default function RouteMap() {
  const center: [number, number] = [10.0905, 77.09]

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
        <Link to="/" className="hover:text-sage transition-colors">Home</Link>
        <span>/</span>
        <span>Traveller</span>
        <span>/</span>
        <span className="text-sage font-semibold">Route Map</span>
      </nav>

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage">
            Geographic Navigator • {mockTravellerTrip.destination}
          </p>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-navy">Interactive Route Map</h1>
          <p className="mt-1 text-sm text-ink/70">
            Waypoints, scenic lookouts, and scheduled meeting hubs across Munnar’s Kannan Devan hills.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link to="/traveller/timeline">
            <Button variant="outline" size="sm">Timeline Schedule</Button>
          </Link>
          <Link to="/traveller/options">
            <Button variant="secondary" size="sm">Explore Itineraries →</Button>
          </Link>
        </div>
      </header>

      {/* Map Card */}
      <Card padding="none" className="overflow-hidden">
        <div className="h-[460px] w-full">
          <MapContainer center={center} zoom={12} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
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

      {/* Waypoints List */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {WAYPOINTS.map((wp, i) => (
          <Card key={i} padding="md">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint text-xl">
                {wp.icon}
              </span>
              <div>
                <h4 className="font-bold text-navy text-sm">{wp.name}</h4>
                <p className="text-xs text-sage font-medium">{wp.type}</p>
                <span className="text-[11px] text-ink/60">Elevation: {wp.elevation}</span>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
