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
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700 text-lg border border-brand-100">
              📊
            </span>
            <h3 className="text-xl font-bold text-slate-900">
              Preference Match Breakdown
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            How this itinerary aligns with each dimension of your travel style.
          </p>
        </div>

        {/* Overall Score Badge */}
        <div className="flex items-center gap-3 rounded-2xl bg-brand-50 px-4 py-2.5 border border-brand-100 self-start sm:self-center">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 block">
              Estimated Alignment
            </span>
            <span className="text-2xl font-black text-brand-900 leading-none">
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
                <span className="font-bold text-slate-800">{cat.label}</span>
                <span className="text-slate-400 font-normal hidden sm:inline">•</span>
                <span className="text-slate-500 font-normal hidden sm:inline">{cat.feedback}</span>
              </div>
              <span className="font-mono font-bold text-brand-700">{cat.score}%</span>
            </div>

            {/* Progress Bar */}
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  cat.score >= 90
                    ? 'bg-emerald-500'
                    : cat.score >= 75
                    ? 'bg-brand-500'
                    : 'bg-amber-500'
                }`}
                style={{ width: `${cat.score}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Scientific Disclaimer Note */}
      <p className="mt-6 pt-4 border-t border-slate-100 text-[11px] text-slate-400 italic">
        * Note: Match scores represent an estimated preference calculation derived from your mock quiz responses.
        Scores are designed to assist group travel planning and are not scientifically validated clinical assessments.
      </p>
    </div>
  )
}
