import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Badge, Button, Checkbox } from '../../components/ui'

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

export default function MotionSicknessMode() {
  const [motionAlertsEnabled, setMotionAlertsEnabled] = useState(true)
  const [preferredSeat, setPreferredSeat] = useState('front')

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
        <Link to="/" className="hover:text-sage transition-colors">Home</Link>
        <span>/</span>
        <span>Traveller</span>
        <span>/</span>
        <span className="text-sage font-semibold">Motion Sickness Mode</span>
      </nav>

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage">
            Comfort-Aware Travel • Hill Incline & Winding Roads
          </p>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-navy">Motion Sickness Mode</h1>
          <p className="mt-1 text-sm text-ink/70">
            Advance warning for winding mountain roads, seat priority recommendations, and comfort safeguards.
          </p>
        </div>

        <Badge variant={motionAlertsEnabled ? 'success' : 'default'} className="self-start sm:self-center text-sm py-1.5 px-3">
          {motionAlertsEnabled ? '✓ Mode Active' : 'Mode Paused'}
        </Badge>
      </header>

      {/* Hero Awareness Banner */}
      <div className="rounded-xl border border-sage/40 bg-mint p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xl">🌿</span>
            <h2 className="text-xl font-bold text-navy">Proactive Comfort Protection</h2>
          </div>
          <p className="text-sm text-ink/80 max-w-xl">
            Munnar’s tea hills feature elevation changes and hairpin turns. Globetrottr alerts your group leaders in advance to schedule smooth stops.
          </p>
        </div>

        <Button
          variant={motionAlertsEnabled ? 'outline' : 'primary'}
          onClick={() => setMotionAlertsEnabled(!motionAlertsEnabled)}
        >
          {motionAlertsEnabled ? 'Disable Comfort Mode' : 'Enable Comfort Mode'}
        </Button>
      </div>

      {/* Preferences & Seating Settings */}
      <Card title="Vehicle Preferences & Alerts" className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-navy">Preferred Seating Position</label>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'front', label: 'Front Passenger (Recommended)' },
                { id: 'middle', label: 'Middle Row' },
                { id: 'rear', label: 'Rear Window' },
              ].map((seat) => (
                <button
                  key={seat.id}
                  type="button"
                  onClick={() => setPreferredSeat(seat.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium border transition-colors ${
                    preferredSeat === seat.id
                      ? 'bg-navy text-cream border-navy font-bold'
                      : 'bg-white text-ink border-navy/20 hover:border-navy/40'
                  }`}
                >
                  {seat.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-ink/60">
              Coordinators will reserve front-row seats in transit vans for sensitive travellers.
            </p>
          </div>

          <div className="space-y-2">
            <Checkbox
              label="Advance Curvature Push Notifications"
              description="Notify me 20 minutes before our vehicle enters high-hairpin sectors."
              checked={motionAlertsEnabled}
              onChange={(e) => setMotionAlertsEnabled(e.target.checked)}
            />
          </div>
        </div>
      </Card>

      {/* Upcoming Road Curvature Sectors */}
      <div className="space-y-4">
        <h3 className="text-2xl font-bold text-navy">Munnar High-Curvature Road Sectors</h3>
        <div className="grid gap-5 md:grid-cols-3">
          {WINDING_ROAD_SECTORS.map((sec) => (
            <Card key={sec.id} padding="md" className="flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <Badge variant="warning" className="text-[10px]">
                    {sec.curvature}
                  </Badge>
                  <span className="text-xs font-mono text-ink/60">{sec.estimated_transit}</span>
                </div>
                <h4 className="font-bold text-navy text-base leading-snug">{sec.name}</h4>
                <p className="mt-1 text-xs text-sage font-medium">{sec.comfort_level}</p>

                <div className="mt-4 pt-3 border-t border-navy/10 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink/50">
                    Recommended Checklist:
                  </p>
                  <ul className="text-xs text-ink/80 space-y-1">
                    {sec.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-sage font-bold">•</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
