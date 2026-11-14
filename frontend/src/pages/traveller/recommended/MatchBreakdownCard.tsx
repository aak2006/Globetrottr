import type { CategoryMatchScore } from '../../../types/recommendation'

interface MatchBreakdownCardProps {
  overallScore: number
  categoryScores: CategoryMatchScore[]
}

export default function MatchBreakdownCard({
  overallScore,
  categoryScores,
}: MatchBreakdownCardProps) {
  return (
    <div className="rounded-xl border border-navy/10 bg-white p-6 sm:p-8 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-navy/10 pb-5 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cream text-navy text-lg border border-navy/10">
              📊
            </span>
            <h3 className="text-xl font-bold text-navy">
              Preference Match Breakdown
            </h3>
          </div>
          <p className="mt-1 text-xs text-ink/70">
            How this itinerary aligns with each dimension of your travel style.
          </p>
        </div>

        {/* Overall Score Badge */}
        <div className="flex items-center gap-3 rounded-xl bg-cream px-4 py-2.5 border border-navy/10 self-start sm:self-center">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-sage block">
              Estimated Alignment
            </span>
            <span className="text-2xl font-black text-navy leading-none">
              {overallScore}%
            </span>
          </div>
          <span className="text-2xl">🎯</span>
        </div>
      </div>

      {/* Category Progress Bars */}
      <div className="space-y-5">
        {categoryScores.map((cat) => (
          <div key={cat.category} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span>{cat.icon}</span>
                <span className="font-bold text-navy">{cat.label}</span>
                <span className="text-ink/30 font-normal hidden sm:inline">•</span>
                <span className="text-ink/60 font-normal hidden sm:inline">{cat.feedback}</span>
              </div>
              <span className="font-mono font-bold text-navy">{cat.score}%</span>
            </div>

            {/* Progress Bar */}
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-cream border border-navy/10">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  cat.score >= 80
                    ? 'bg-sage'
                    : cat.score >= 60
                    ? 'bg-sun-dark'
                    : 'bg-flame'
                }`}
                style={{ width: `${cat.score}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Scientific Disclaimer Note */}
      <p className="mt-6 pt-4 border-t border-navy/10 text-[11px] text-ink/50 italic">
        * Note: Match scores represent an estimated preference calculation derived from your mock quiz responses.
        Scores are designed to assist group travel planning and are not scientifically validated clinical assessments.
      </p>
    </div>
  )
}
