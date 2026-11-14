interface PersonalisedReasonsListProps {
  reasons: string[]
}

export default function PersonalisedReasonsList({
  reasons,
}: PersonalisedReasonsListProps) {
  return (
    <div className="rounded-xl border border-navy/10 bg-white p-6 sm:p-8 shadow-xs">
      <div className="flex items-center gap-2.5 mb-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-mint/50 text-sage-dark text-lg border border-sage/30">
          ✨
        </span>
        <h3 className="text-xl font-bold text-navy">
          Why this itinerary matches you
        </h3>
      </div>

      <p className="text-xs text-ink/70 mb-6">
        Derived directly from your quiz answers on travel pace, interests, walking stamina, and downtime needs.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {reasons.map((reason, index) => (
          <div
            key={index}
            className="flex items-start gap-3 rounded-xl border border-navy/10 bg-cream/40 p-4 transition-colors hover:border-navy/20 hover:bg-cream/70"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sage text-cream text-xs font-bold mt-0.5">
              ✓
            </span>
            <p className="text-xs sm:text-sm font-medium text-navy leading-relaxed">
              {reason}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
