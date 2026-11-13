import type { DivergenceTimelineEvent } from '../../../types/divergence'

interface DivergenceTimelineViewProps {
  events: DivergenceTimelineEvent[]
}

export default function DivergenceTimelineView({
  events,
}: DivergenceTimelineViewProps) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">⏳</span>
            <h3 className="text-xl font-bold text-slate-900">
              Controlled Divergence Sequence & Window
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Time-bound schedule ensuring all subgroups complete activities and reassemble before the fixed group milestone.
          </p>
        </div>

        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 self-start sm:self-center">
          Window: 10:15 AM – 12:30 PM (2h 15m total)
        </span>
      </div>

      <div className="relative pl-6 before:absolute before:left-3 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 space-y-6">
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
                    ? 'bg-rose-600 ring-4 ring-rose-200 animate-pulse'
                    : isCompleted
                    ? 'bg-emerald-500'
                    : isInProgress
                    ? 'bg-brand-600 ring-2 ring-brand-200'
                    : 'bg-slate-300'
                }`}
              />

              <div
                className={`rounded-2xl border p-4.5 transition-all ${
                  isDeadline
                    ? 'border-rose-300 bg-rose-50/50 shadow-xs'
                    : isInProgress
                    ? 'border-brand-300 bg-brand-50/30 shadow-2xs'
                    : 'border-slate-100 bg-slate-50/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-md border ${
                        isDeadline
                          ? 'bg-rose-600 text-white border-rose-700'
                          : 'bg-white text-slate-800 border-slate-200'
                      }`}
                    >
                      {evt.time}
                    </span>

                    <h4 className="text-sm sm:text-base font-bold text-slate-900">
                      {evt.title}
                    </h4>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      isCompleted
                        ? 'bg-emerald-100 text-emerald-800'
                        : isInProgress
                        ? 'bg-brand-100 text-brand-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isCompleted ? '✓ Completed' : isInProgress ? '● In Progress' : 'Upcoming'}
                  </span>
                </div>

                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {evt.description}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
