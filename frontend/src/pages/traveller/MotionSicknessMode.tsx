import { useEffect, useState } from 'react'
import { Card, Badge, Button } from '../../components/ui'
import { cn } from '../../lib/cn'
import { defaultComfortSettings, preferenceQuizService } from '../../services/preferenceQuizService'
import type { ComfortSettings, SeatPreference } from '../../types/preferenceQuiz'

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
  const motionAlertsEnabled = settings.motion_alerts_enabled
  const preferredSeat = settings.preferred_seat

  // Load saved comfort settings from the traveller preferences
  useEffect(() => {
    let active = true
    preferenceQuizService.getComfortSettings().then((s) => {
      if (active) setSettings(s)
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
