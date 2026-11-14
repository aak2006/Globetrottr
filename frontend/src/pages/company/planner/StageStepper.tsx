import { cn } from '../../../lib/cn'

export type PlannerStage = 'generate' | 'review' | 'approve'

const STAGES: { id: PlannerStage; label: string }[] = [
  { id: 'generate', label: 'Generate itineraries' },
  { id: 'review', label: 'Review and edit' },
  { id: 'approve', label: 'Approve and publish' },
]

interface StageStepperProps {
  current: PlannerStage
  /** Stages the company can open right now (later stages need options to exist) */
  available: Record<PlannerStage, boolean>
  /** Stages already finished, shown with a tick */
  done: Record<PlannerStage, boolean>
  onSelect: (stage: PlannerStage) => void
}

/** Three-step progress bar at the top of the AI itinerary planner. */
export default function StageStepper({ current, available, done, onSelect }: StageStepperProps) {
  return (
    <nav aria-label="Planner stages">
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {STAGES.map((stage, i) => {
          const isCurrent = stage.id === current
          const isDone = done[stage.id]
          const isAvailable = available[stage.id]
          return (
            <li key={stage.id}>
              <button
                type="button"
                onClick={() => onSelect(stage.id)}
                disabled={!isAvailable}
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky',
                  'disabled:cursor-not-allowed disabled:opacity-50',
                  isCurrent ? 'border-navy bg-navy text-cream' : 'border-navy/15 bg-white text-navy hover:border-navy/40',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                    isCurrent ? 'bg-sun text-navy' : isDone ? 'bg-sage text-cream' : 'bg-cream text-navy ring-1 ring-navy/20',
                  )}
                >
                  {isDone && !isCurrent ? '✓' : i + 1}
                </span>
                <span className="text-sm font-semibold">{stage.label}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
