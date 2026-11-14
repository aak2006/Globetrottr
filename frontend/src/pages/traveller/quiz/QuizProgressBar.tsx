interface QuizProgressBarProps {
  currentStep: number
  totalSteps: number
  stepTitles: { stepNumber: number; title: string; icon: string }[]
  onStepClick?: (stepNumber: number) => void
  maxReachedStep: number
}

export default function QuizProgressBar({
  currentStep,
  totalSteps,
  stepTitles,
  onStepClick,
  maxReachedStep,
}: QuizProgressBarProps) {
  const percentage = Math.min(100, Math.round(((currentStep - 1) / totalSteps) * 100))

  return (
    <div className="w-full space-y-3">
      {/* Header Info */}
      <div className="flex items-center justify-between text-xs font-semibold text-ink/70">
        <span className="uppercase tracking-wider text-navy font-bold">
          Step {currentStep} of {totalSteps}
        </span>
        <span className="text-ink/50 font-medium">
          {percentage}% Complete
        </span>
      </div>

      {/* Progress Track */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-cream border border-navy/10">
        <div
          className="h-full rounded-full bg-sage transition-all duration-300 ease-out"
          style={{ width: `${Math.max(5, percentage)}%` }}
        />
      </div>

      {/* Step Pills for quick navigation (visible on medium+ screens) */}
      <div className="hidden sm:flex items-center justify-between gap-1 pt-1">
        {stepTitles.map((s) => {
          const isCurrent = s.stepNumber === currentStep
          const isPassed = s.stepNumber < currentStep
          const isClickable = s.stepNumber <= maxReachedStep && onStepClick

          return (
            <button
              key={s.stepNumber}
              type="button"
              disabled={!isClickable}
              onClick={() => isClickable && onStepClick && onStepClick(s.stepNumber)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                isCurrent
                  ? 'bg-navy text-cream font-bold shadow-xs'
                  : isPassed
                  ? 'text-sage hover:bg-mint/40 cursor-pointer font-semibold'
                  : 'text-ink/40 cursor-not-allowed opacity-60'
              }`}
            >
              <span>{isPassed ? '✓' : s.icon}</span>
              <span className="hidden md:inline">{s.title}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
