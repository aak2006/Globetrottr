import type { DivergenceTimelineEvent } from '../../../types/divergence'

interface DivergenceTimelineViewProps {
  events: DivergenceTimelineEvent[]
}

export default function DivergenceTimelineView({
  events,
}: DivergenceTimelineViewProps) {
  const first = events[0]?.time
  const deadline = events.find((e) => e.is_deadline)?.time ?? events[events.length - 1]?.time

  return (
    <div className="rounded-xl border border-navy/10 bg-white p-6 sm:p-8 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-navy/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">⏳</span>
            <h3 className="text-xl font-bold text-navy">
              Timeline
            </h3>
          </div>
        </div>

        {first && deadline && (
          <span className="rounded-md bg-cream border border-navy/10 px-3 py-1 text-xs font-semibold text-navy self-start sm:self-center">
            {first} – {deadline}
          </span>
        )}
      </div>

      <div className="relative pl-6 before:absolute before:left-3 before:top-3 before:bottom-3 before:w-0.5 before:bg-navy/15 space-y-6">
        {events.map((evt) => {
          const isDeadline = evt.is_deadline
          const isCompleted = evt.status === 'completed'
          const isInProgress = evt.status === 'in_progress'

          return (
            <div key={evt.event_id} className="relative group">
              {/* Timeline Bullet Node */}
              <div
                className={`absolute -left-6 top-1.5 h-4 w-4 rounded-full border-2 border-white shadow-xs ${
                  isDeadline
                    ? 'bg-flame ring-4 ring-flame/20 animate-pulse'
                    : isCompleted
                    ? 'bg-sage'
                    : isInProgress
                    ? 'bg-navy ring-2 ring-navy/20'
                    : 'bg-navy/20'
                }`}
              />

              <div
                className={`rounded-xl border p-4.5 transition-all ${
                  isDeadline
                    ? 'border-flame/30 bg-flame/5 shadow-xs'
                    : isInProgress
                    ? 'border-navy/20 bg-cream/70 shadow-xs'
                    : 'border-navy/10 bg-cream/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-md border ${
                        isDeadline
                          ? 'bg-flame text-white border-flame'
                          : 'bg-white text-navy border-navy/10'
                      }`}
                    >
                      {evt.time}
                    </span>

                    <h4 className="text-sm sm:text-base font-bold text-navy">
                      {evt.title}
                    </h4>
                  </div>

                  <span
                    className={`rounded-md px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      isCompleted
                        ? 'bg-mint/50 text-sage-dark'
                        : isInProgress
                        ? 'bg-sun/40 text-navy'
                        : 'bg-cream border border-navy/10 text-ink/60'
                    }`}
                  >
                    {isCompleted ? '✓ Completed' : isInProgress ? '● In Progress' : 'Upcoming'}
                  </span>
                </div>

                {(isInProgress || isDeadline) && (
                  <p className="mt-2 text-xs sm:text-sm text-ink/70 leading-relaxed">
                    {evt.description}
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
