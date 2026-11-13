import type {
  QuizStepConfig,
  TravellerPreferences,
} from '../../../types/preferenceQuiz'
import OptionSelectCard from './OptionSelectCard'
import { Textarea, Input } from '../../../components/ui'

interface QuizStepViewProps {
  step: QuizStepConfig
  preferences: TravellerPreferences
  onSingleSelect: (questionId: keyof TravellerPreferences, value: string) => void
  onMultiSelectToggle: (questionId: 'interests' | 'activities_to_avoid', value: string) => void
  onTextChange: (questionId: 'additional_notes' | 'avoid_custom_text', value: string) => void
  errors: Record<string, string>
}

export default function QuizStepView({
  step,
  preferences,
  onSingleSelect,
  onMultiSelectToggle,
  onTextChange,
  errors,
}: QuizStepViewProps) {
  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Step Header */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 border border-brand-100">
          <span>{step.icon}</span>
          <span>{step.title}</span>
        </div>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {step.heading}
        </h2>
        <p className="mt-1 text-sm text-slate-500">{step.description}</p>
      </div>

      {/* Questions */}
      <div className="space-y-8">
        {step.questions.map((q) => {
          const isError = Boolean(errors[q.id])

          return (
            <div
              key={q.id}
              className={`rounded-2xl border p-5 sm:p-6 transition-all ${
                isError
                  ? 'border-red-300 bg-red-50/20 shadow-xs'
                  : 'border-slate-200/90 bg-white shadow-2xs'
              }`}
            >
              {/* Question Header */}
              <div className="mb-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    {q.questionText}
                    {q.required && <span className="ml-1 text-red-500">*</span>}
                  </h3>
                  {q.type === 'multiple' && (
                    <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      Multi-select
                    </span>
                  )}
                </div>
                {q.helperText && (
                  <p className="mt-1 text-xs text-slate-500">{q.helperText}</p>
                )}
                {isError && (
                  <p className="mt-2 text-xs font-semibold text-red-600" role="alert">
                    ⚠️ {errors[q.id]}
                  </p>
                )}
              </div>

              {/* Render Question Types */}
              {q.type === 'text' ? (
                <Textarea
                  placeholder={q.placeholder}
                  value={preferences.additional_notes || ''}
                  onChange={(e) => onTextChange('additional_notes', e.target.value)}
                  rows={4}
                  className="bg-slate-50 focus:bg-white"
                />
              ) : q.options && q.options.length > 0 ? (
                <div
                  className={`grid grid-cols-1 gap-3 ${
                    q.options.length > 4 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'
                  }`}
                >
                  {q.options.map((opt) => {
                    const isMulti = q.type === 'multiple'
                    const isSelected = isMulti
                      ? q.id === 'interests'
                        ? preferences.interests.includes(opt.value)
                        : q.id === 'activities_to_avoid'
                        ? preferences.activities_to_avoid.includes(opt.value)
                        : false
                      : (preferences[q.id as keyof TravellerPreferences] as string) === opt.value

                    return (
                      <OptionSelectCard
                        key={opt.value}
                        option={opt}
                        isSelected={isSelected}
                        isMulti={isMulti}
                        onClick={() => {
                          if (isMulti) {
                            onMultiSelectToggle(
                              q.id as 'interests' | 'activities_to_avoid',
                              opt.value
                            )
                          } else {
                            onSingleSelect(q.id as keyof TravellerPreferences, opt.value)
                          }
                        }}
                      />
                    )
                  })}
                </div>
              ) : null}

              {/* Optional custom text field inside multiple choice questions (e.g. activities to avoid) */}
              {q.allowCustomText && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <Input
                    label="Other specific items to avoid (optional):"
                    placeholder={q.customTextPlaceholder}
                    value={preferences.avoid_custom_text || ''}
                    onChange={(e) => onTextChange('avoid_custom_text', e.target.value)}
                    helperText="Anything else we should keep off your itinerary."
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
