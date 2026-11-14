import type { QuizOption } from '../../../types/preferenceQuiz'

interface OptionSelectCardProps {
  option: QuizOption
  isSelected: boolean
  isMulti?: boolean
  onClick: () => void
}

export default function OptionSelectCard({
  option,
  isSelected,
  isMulti = false,
  onClick,
}: OptionSelectCardProps) {
  return (
    <button
      type="button"
      role={isMulti ? 'checkbox' : 'radio'}
      aria-checked={isSelected}
      onClick={onClick}
      className={`group relative flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky ${
        isSelected
          ? 'border-sage bg-mint/30 shadow-xs ring-1 ring-sage'
          : 'border-navy/10 bg-white hover:border-navy/30 hover:bg-cream shadow-xs'
      }`}
    >
      {/* Icon or indicator */}
      {option.icon ? (
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl transition-transform group-hover:scale-105 ${
            isSelected ? 'bg-white shadow-xs border border-sage/30' : 'bg-cream text-navy border border-navy/10'
          }`}
        >
          {option.icon}
        </span>
      ) : null}

      {/* Label and description */}
      <div className="flex-1 pr-6">
        <h4
          className={`text-sm font-semibold transition-colors ${
            isSelected ? 'text-navy font-bold' : 'text-ink group-hover:text-navy'
          }`}
        >
          {option.label}
        </h4>
        {option.description && (
          <p className="mt-1 text-xs text-ink/70 leading-relaxed">
            {option.description}
          </p>
        )}
      </div>

      {/* Selection Indicator (Radio or Checkbox checkmark) */}
      <div className="absolute right-4 top-4 flex items-center justify-center">
        {isMulti ? (
          <div
            className={`flex h-5 w-5 items-center justify-center rounded-md border text-xs transition-colors ${
              isSelected
                ? 'border-sage bg-sage text-cream font-bold'
                : 'border-navy/20 bg-white group-hover:border-navy/40'
            }`}
          >
            {isSelected && '✓'}
          </div>
        ) : (
          <div
            className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
              isSelected
                ? 'border-sage bg-sage ring-2 ring-mint'
                : 'border-navy/20 bg-white group-hover:border-navy/40'
            }`}
          >
            {isSelected && <div className="h-2 w-2 rounded-full bg-white" />}
          </div>
        )}
      </div>
    </button>
  )
}
