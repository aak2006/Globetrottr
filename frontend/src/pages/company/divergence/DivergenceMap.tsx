import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type {
  ControlledDivergenceTrip,
  DivergenceSubgroup,
} from '../../../types/divergence'

interface DivergenceMapProps {
  trip: ControlledDivergenceTrip
  subgroups: DivergenceSubgroup[]
  selectedSubgroupId: string | null
  onSelectSubgroup: (subgroupId: string) => void
}

function createHtmlIcon(emoji: string, bgClass: string, label: string) {
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="display:flex; flex-direction:column; align-items:center; transform: translate(-50%, -100%);">
        <div style="background:${bgClass}; color:white; width:34px; height:34px; border-radius:50%; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 8px rgba(0,0,0,0.3); border:2px solid white; font-size:16px;">
          ${emoji}
        </div>
        <div style="background:white; color:#0f172a; font-weight:700; font-size:10px; padding:2px 6px; border-radius:6px; box-shadow:0 2px 4px rgba(0,0,0,0.15); margin-top:2px; white-space:nowrap; border:1px solid #cbd5e1;">
          ${label}
        </div>
      </div>
    `,
    iconSize: [34, 48],
    iconAnchor: [0, 0],
  })
}

export default function DivergenceMap({
  trip,
  subgroups,
  selectedSubgroupId,
  onSelectSubgroup,
}: DivergenceMapProps) {
  const center: [number, number] = [10.0889, 77.062] // Central Munnar

  const startCoords: [number, number] = [
    trip.starting_point.lat,
    trip.starting_point.lng,
  ]
  const reunionCoords: [number, number] = [
    trip.reunion.lat,
    trip.reunion.lng,
  ]

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">🗺️</span>
            <h3 className="text-lg font-bold text-slate-900">
              Divergence & Reunion Geographic Overview
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            OpenStreetMap representation of planned subgroup routes and the common rendezvous hub in Munnar.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
            📍 Mock Coordinates • No GPS Claim
          </span>
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative h-[380px] w-full rounded-2xl overflow-hidden border border-slate-200 shadow-inner z-0">
        <MapContainer
          center={center}
          zoom={12}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Starting Point Marker */}
          <Marker
            position={startCoords}
            icon={createHtmlIcon('🏁', '#334155', 'Start Plaza')}
          >
            <Popup>
              <div className="p-1 text-xs">
                <h4 className="font-bold text-slate-900">{trip.starting_point.name}</h4>
                <p className="text-slate-500">{trip.starting_point.address}</p>
                <p className="mt-1 font-semibold text-slate-700">Divergence started here at 10:15 AM</p>
              </div>
            </Popup>
          </Marker>

          {/* Reunion Hub Marker */}
          <Marker
            position={reunionCoords}
            icon={createHtmlIcon('📍', '#e11d48', 'Reunion Lawn')}
          >
            <Popup>
              <div className="p-1 text-xs">
                <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                  MANDATORY REUNION
                </span>
                <h4 className="font-bold text-slate-900 mt-1">{trip.reunion.reunion_point}</h4>
                <p className="text-slate-500">{trip.reunion.address}</p>
                <p className="mt-1 font-bold text-rose-600">
                  Deadline: {trip.reunion.scheduled_time}
                </p>
                <p className="text-slate-600">Next: {trip.reunion.next_fixed_activity}</p>
              </div>
            </Popup>
          </Marker>

          {/* Subgroups Activity Markers & Route Lines */}
          {subgroups.map((group) => {
            const groupCoords: [number, number] = [
              group.location.lat,
              group.location.lng,
            ]
            const isSelected = selectedSubgroupId === group.subgroup_id

            return (
              <div key={group.subgroup_id}>
                {/* Route Polyline (Start -> Activity -> Reunion) */}
                <Polyline
                  positions={[startCoords, groupCoords, reunionCoords]}
                  pathOptions={{
                    color: group.color,
                    weight: isSelected ? 4 : 2,
                    dashArray: '6, 6',
                    opacity: isSelected ? 0.9 : 0.6,
                  }}
                />

                {/* Activity Location Marker */}
                <Marker
                  position={groupCoords}
                  icon={createHtmlIcon(group.icon, group.color, group.name)}
                  eventHandlers={{
                    click: () => onSelectSubgroup(group.subgroup_id),
                  }}
                >
                  <Popup>
                    <div className="p-1 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900">{group.name}</span>
                        <span
                          className="rounded px-1.5 py-0.2 text-[9px] font-bold text-white"
                          style={{ backgroundColor: group.color }}
                        >
                          {group.status}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-800 mt-1">{group.activity.name}</p>
                      <p className="text-slate-500">{group.location.address}</p>
                      <p className="mt-1 text-slate-600">
                        <strong>Leader:</strong> {group.leader.name} ({group.leader.phone})
                      </p>
                      <p className="text-slate-600">
                        <strong>Members:</strong> {group.traveller_ids.length} Travellers
                      </p>
                    </div>
                  </Popup>
                </Marker>
              </div>
            )
          })}
        </MapContainer>
      </div>

      {/* Map Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-slate-700" /> Start Assembly
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-rose-600" /> Common Reunion Hub (12:30 PM)
          </span>
          {subgroups.map((g) => (
            <button
              key={g.subgroup_id}
              type="button"
              onClick={() => onSelectSubgroup(g.subgroup_id)}
              className={`flex items-center gap-1.5 cursor-pointer hover:underline ${
                selectedSubgroupId === g.subgroup_id ? 'font-bold' : ''
              }`}
            >
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: g.color }}
              />
              <span>{g.name} ({g.status})</span>
            </button>
          ))}
        </div>
        <span className="text-[11px] text-slate-400">
          Dotted lines indicate planned transit corridors
        </span>
      </div>
    </div>
  )
}
