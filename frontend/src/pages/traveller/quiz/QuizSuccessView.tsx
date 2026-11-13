import { Link } from 'react-router-dom'
import { Button, Badge } from '../../../components/ui'
import type { TravellerPreferenceSubmission } from '../../../types/preferenceQuiz'

interface QuizSuccessViewProps {
  submission: TravellerPreferenceSubmission
  onRetakeQuiz: () => void
  onReviewAnswers: () => void
}

const STYLE_DETAILS: Record<
  'relaxed' | 'balanced' | 'adventure',
  {
    title: string
    badgeClass: string
    tagline: string
    description: string
    icon: string
  }
> = {
  relaxed: {
    title: 'Relaxed Travel Style',
    badgeClass: 'bg-teal-100 text-teal-800 border-teal-200',
    tagline: 'Comfort-first & unhurried',
    description:
      'Your preferences favor leisurely pacing, generous breaks, serene scenic viewpoints, and plenty of free time to unwind without rushed schedules.',
    icon: '☕',
  },
  balanced: {
    title: 'Balanced Travel Style',
    badgeClass: 'bg-brand-100 text-brand-800 border-brand-200',
    tagline: 'The best of both worlds',
    description:
      'Your ideal trip blends must-see highlights and cultural exploration with comfortable resting intervals, good food, and moderate outdoor walks.',
    icon: '⚖️',
  },
  adventure: {
    title: 'Adventure Travel Style',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
    tagline: 'High momentum & outdoor thrills',
    description:
      'You are energized by active itineraries featuring ridge treks, off-road safaris, wildlife exploration, and making the most of every daylight hour.',
    icon: '🧗',
  },
}

export default function QuizSuccessView({
  submission,
  onRetakeQuiz,
  onReviewAnswers,
}: QuizSuccessViewProps) {
  const style = submission.recommended_style || 'balanced'
  const styleInfo = STYLE_DETAILS[style]

  return (
    <div className="mx-auto max-w-2xl text-center space-y-8 py-6 animate-fadeIn">
      {/* Celebration Icon */}
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-100 text-4xl shadow-xs ring-8 ring-emerald-50">
        🎉
      </div>

      {/* Main Success Headlines */}
      <div className="space-y-2">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Your travel preferences are saved!
        </h2>
        <p className="text-base text-slate-600 max-w-lg mx-auto">
          Your answers will help us find an itinerary that matches your travel style.
        </p>
      </div>

      {/* AI Recommendation Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm text-left">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-2xl border border-slate-100">
              {styleInfo.icon}
            </span>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                Recommended Style
              </span>
              <h3 className="text-lg font-bold text-slate-900">{styleInfo.title}</h3>
            </div>
          </div>

          <Badge variant="success" className="text-xs">
            Matched
          </Badge>
        </div>

        <p className="mt-4 text-sm text-slate-600 leading-relaxed">
          {styleInfo.description}
        </p>

        {/* Submission Details Bar */}
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-500 font-mono">
          <div>
            <span className="text-[10px] uppercase text-slate-400 block font-sans">Trip ID</span>
            <span className="font-semibold text-slate-800">{submission.trip_id}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase text-slate-400 block font-sans">Traveller ID</span>
            <span className="font-semibold text-slate-800">{submission.traveller_id}</span>
          </div>
        </div>
      </div>

      {/* Next Step Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link to="/traveller/options" className="w-full sm:w-auto">
          <Button variant="primary" size="lg" className="w-full font-bold shadow-sm">
            Explore Itinerary Options →
          </Button>
        </Link>
        <Button variant="outline" size="lg" onClick={onReviewAnswers} className="w-full sm:w-auto">
          Review My Answers
        </Button>
        <Button variant="ghost" size="lg" onClick={onRetakeQuiz} className="w-full sm:w-auto text-slate-500">
          ↺ Retake Quiz
        </Button>
      </div>
    </div>
  )
}
