import type { TravellerPreferences } from '../../../types/preferenceQuiz'
import { QUIZ_STEPS } from '../../../data/quizQuestions'
import { Button, Badge } from '../../../components/ui'

interface QuizReviewViewProps {
  preferences: TravellerPreferences
  onEditStep: (stepNumber: number) => void
  onConfirmSubmit: () => void
  onBack: () => void
  isSubmitting: boolean
}

// Helper to look up human label from question ID & value
function getLabel(questionId: string, value: string): string {
  for (const step of QUIZ_STEPS) {
    const q = step.questions.find((quest) => quest.id === questionId)
    if (q && q.options) {
      const opt = q.options.find((o) => o.value === value)
      if (opt) return opt.label
    }
  }
  return value.replace(/_/g, ' ')
}

export default function QuizReviewView({
  preferences,
  onEditStep,
  onConfirmSubmit,
  onBack,
  isSubmitting,
}: QuizReviewViewProps) {
  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 font-mono text-xs font-semibold text-emerald-800 border border-emerald-200">
          Step 7 of 7 • Final Review
        </span>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Review Your Travel Preferences
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Take a quick look at your selections. You can edit any section before confirming your submission.
        </p>
      </div>

      {/* Grid of Section Summaries */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Step 1: Personality */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <span>🧭</span>
              <span>1. Travel Personality</span>
            </h3>
            <button
              type="button"
              onClick={() => onEditStep(1)}
              className="text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline cursor-pointer"
            >
              Edit
            </button>
          </div>
          <dl className="mt-3 space-y-2 text-xs">
            <div>
              <dt className="text-slate-400 font-medium">Exciting Experience:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('travel_personality', preferences.travel_personality) || 'Not selected'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 font-medium">Ideal Holiday Style:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('holiday_style', preferences.holiday_style) || 'Not selected'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Step 2: Interests */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <span>🎯</span>
              <span>2. Activity Interests</span>
            </h3>
            <button
              type="button"
              onClick={() => onEditStep(2)}
              className="text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline cursor-pointer"
            >
              Edit
            </button>
          </div>
          <div className="mt-3">
            <p className="text-xs text-slate-400 font-medium mb-2">Selected Priorities:</p>
            {preferences.interests.length === 0 ? (
              <span className="text-xs italic text-slate-400">None selected</span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {preferences.interests.map((item) => (
                  <Badge key={item} variant="info" className="capitalize text-xs">
                    {getLabel('interests', item)}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Step 3: Pace */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <span>⏳</span>
              <span>3. Travel Pace</span>
            </h3>
            <button
              type="button"
              onClick={() => onEditStep(3)}
              className="text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline cursor-pointer"
            >
              Edit
            </button>
          </div>
          <dl className="mt-3 space-y-2 text-xs">
            <div>
              <dt className="text-slate-400 font-medium">Preferred Pace:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('travel_pace', preferences.travel_pace) || 'Not selected'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 font-medium">Daily Start Time:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('preferred_start_time', preferences.preferred_start_time) || 'Not selected'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 font-medium">Free Time Allocation:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('free_time_preference', preferences.free_time_preference) || 'Not selected'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Step 4: Comfort */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <span>🛋️</span>
              <span>4. Comfort & Walking</span>
            </h3>
            <button
              type="button"
              onClick={() => onEditStep(4)}
              className="text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline cursor-pointer"
            >
              Edit
            </button>
          </div>
          <dl className="mt-3 space-y-2 text-xs">
            <div>
              <dt className="text-slate-400 font-medium">Walking Comfort:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('walking_comfort', preferences.walking_comfort) || 'Not selected'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 font-medium">Journey Distance Comfort:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('journey_comfort', preferences.journey_comfort) || 'Not selected'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 font-medium">Activity Intensity:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('activity_intensity', preferences.activity_intensity) || 'Not selected'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Step 5: Group Dynamics */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <span>👥</span>
              <span>5. Group & Divergence</span>
            </h3>
            <button
              type="button"
              onClick={() => onEditStep(5)}
              className="text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline cursor-pointer"
            >
              Edit
            </button>
          </div>
          <dl className="mt-3 space-y-2 text-xs">
            <div>
              <dt className="text-slate-400 font-medium">Group Style:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('group_preference', preferences.group_preference) || 'Not selected'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 font-medium">Split Activity Preference:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('preferred_group_activity', preferences.preferred_group_activity) || 'Not selected'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400 font-medium">Reunion Point Importance:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('reunion_importance', preferences.reunion_importance) || 'Not selected'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Step 6: Final Preferences */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <span>✨</span>
              <span>6. Priorities & Avoidances</span>
            </h3>
            <button
              type="button"
              onClick={() => onEditStep(6)}
              className="text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline cursor-pointer"
            >
              Edit
            </button>
          </div>
          <dl className="mt-3 space-y-2 text-xs">
            <div>
              <dt className="text-slate-400 font-medium">Top Priority:</dt>
              <dd className="font-semibold text-slate-800 mt-0.5">
                {getLabel('top_priority', preferences.top_priority) || 'Not selected'}
              </dd>
            </div>
            {preferences.activities_to_avoid.length > 0 && (
              <div>
                <dt className="text-slate-400 font-medium">Activities to Avoid:</dt>
                <dd className="font-medium text-slate-700 mt-1 flex flex-wrap gap-1">
                  {preferences.activities_to_avoid.map((a) => (
                    <span key={a} className="rounded bg-rose-50 px-2 py-0.5 text-[11px] text-rose-700 border border-rose-200">
                      ✕ {getLabel('activities_to_avoid', a)}
                    </span>
                  ))}
                </dd>
              </div>
            )}
            {preferences.avoid_custom_text && (
              <div>
                <dt className="text-slate-400 font-medium">Custom Avoidances:</dt>
                <dd className="text-slate-700 mt-0.5 italic">"{preferences.avoid_custom_text}"</dd>
              </div>
            )}
            {preferences.additional_notes && (
              <div>
                <dt className="text-slate-400 font-medium">Additional Notes:</dt>
                <dd className="text-slate-700 mt-0.5 italic">"{preferences.additional_notes}"</dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-6 border-t border-slate-200">
        <Button variant="ghost" onClick={onBack} disabled={isSubmitting}>
          ← Back to Step 6
        </Button>
        <Button
          variant="secondary"
          size="lg"
          loading={isSubmitting}
          onClick={onConfirmSubmit}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-8 shadow-sm"
        >
          Confirm & Submit Preferences ✓
        </Button>
      </div>
    </div>
  )
}
