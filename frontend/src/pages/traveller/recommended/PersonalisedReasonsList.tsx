interface PersonalisedReasonsListProps {
  reasons: string[]
}

export default function PersonalisedReasonsList({
  reasons,
}: PersonalisedReasonsListProps) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
      <div className="flex items-center gap-2.5 mb-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 text-lg border border-emerald-200">
          ✨
        </span>
        <h3 className="text-xl font-bold text-slate-900">
          Why this itinerary matches you
        </h3>
      </div>

      <p className="text-xs text-slate-500 mb-6">
        Derived directly from your quiz answers on travel pace, interests, walking stamina, and downtime needs.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {reasons.map((reason, index) => (
          <div
            key={index}
            className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 transition-colors hover:border-slate-200 hover:bg-slate-50"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold mt-0.5">
              ✓
            </span>
            <p className="text-xs sm:text-sm font-medium text-slate-700 leading-relaxed">
              {reason}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
