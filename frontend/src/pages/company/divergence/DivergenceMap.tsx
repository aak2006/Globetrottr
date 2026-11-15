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
  const startCoords: [number, number] | null =
    trip.starting_point?.lat != null && trip.starting_point?.lng != null
      ? [trip.starting_point.lat, trip.starting_point.lng]
      : null
  const reunionCoords: [number, number] | null =
    trip.reunion?.lat != null && trip.reunion?.lng != null
      ? [trip.reunion.lat, trip.reunion.lng]
      : null

  const subgroupMarkers = subgroups.filter(
    (g) => typeof g.location.lat === 'number' && typeof g.location.lng === 'number',
  )

  const center: [number, number] | null =
    startCoords ??
    reunionCoords ??
    (subgroupMarkers[0]
      ? [subgroupMarkers[0].location.lat as number, subgroupMarkers[0].location.lng as number]
      : null)

  if (!center) {
    return (
      <div className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 border-b border-navy/10 pb-3 mb-3">
          <span className="text-xl">🗺️</span>
          <h3 className="text-lg font-bold text-navy">Map</h3>
        </div>
        <p className="text-sm text-ink/70">
          No map coordinates have been configured for this trip&apos;s subgroups or reunion point yet.
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-navy/10 pb-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">🗺️</span>
            <h3 className="text-lg font-bold text-navy">
              Map
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink/60 bg-cream border border-navy/10 px-2.5 py-1 rounded-full">
            Planned locations, not live GPS
          </span>
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative h-[380px] w-full rounded-lg overflow-hidden border border-navy/10 shadow-inner z-0">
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
          {startCoords && trip.starting_point && (
            <Marker
              position={startCoords}
              icon={createHtmlIcon('🏁', '#124076', 'Start')}
            >
              <Popup>
                <div className="p-1 text-xs">
                  <h4 className="font-bold text-navy">{trip.starting_point.name}</h4>
                  <p className="text-ink/60">{trip.starting_point.address}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Reunion Hub Marker */}
          {reunionCoords && trip.reunion && (
            <Marker
              position={reunionCoords}
              icon={createHtmlIcon('📍', '#FF4B0B', 'Reunion')}
            >
              <Popup>
                <div className="p-1 text-xs">
                  <h4 className="font-bold text-navy">
                    {trip.reunion.meeting_point ?? trip.reunion.reunion_point ?? 'Reunion'}
                  </h4>
                  {trip.reunion.address && <p className="text-ink/60">{trip.reunion.address}</p>}
                  <p className="mt-1 font-bold text-flame-dark">
                    Deadline: {trip.reunion.scheduled_time_display || trip.reunion.scheduled_time}
                  </p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Subgroups Activity Markers & Route Lines */}
          {subgroupMarkers.map((group) => {
            const groupCoords: [number, number] = [
              group.location.lat as number,
              group.location.lng as number,
            ]
            const isSelected = selectedSubgroupId === group.subgroup_id
            const linePositions = [startCoords, groupCoords, reunionCoords].filter(
              (p): p is [number, number] => p !== null,
            )

            return (
              <div key={group.subgroup_id}>
                {linePositions.length >= 2 && (
                  <Polyline
                    positions={linePositions}
                    pathOptions={{
                      color: group.color,
                      weight: isSelected ? 4 : 2,
                      dashArray: '6, 6',
                      opacity: isSelected ? 0.9 : 0.6,
                    }}
                  />
                )}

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
                        <span className="font-bold text-navy">{group.name}</span>
                        <span
                          className="rounded px-1.5 py-0.2 text-[9px] font-bold text-white"
                          style={{ backgroundColor: group.color }}
                        >
                          {group.status}
                        </span>
                      </div>
                      <p className="font-semibold text-navy mt-1">{group.activity.name}</p>
                      <p className="text-ink/60">{group.location.name}</p>
                      <p className="mt-1 text-ink/70">
                        {group.leader.name} {group.leader.phone ? `· ${group.leader.phone}` : ''}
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
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-ink/70">
        <div className="flex flex-wrap items-center gap-4">
          {startCoords && (
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-navy" /> Start
            </span>
          )}
          {trip.reunion && (
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-flame" /> Reunion (
              {trip.reunion.scheduled_time_display || trip.reunion.scheduled_time})
            </span>
          )}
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
              <span>{g.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
