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
      className={`group relative flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
        isSelected
          ? 'border-brand-500 bg-brand-50/50 shadow-xs ring-1 ring-brand-500'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70 shadow-2xs'
      }`}
    >
      {/* Icon or indicator */}
      {option.icon ? (
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl transition-transform group-hover:scale-105 ${
            isSelected ? 'bg-white shadow-xs border border-brand-200' : 'bg-slate-100 text-slate-700'
          }`}
        >
          {option.icon}
        </span>
      ) : null}

      {/* Label and description */}
      <div className="flex-1 pr-6">
        <h4
          className={`text-sm font-semibold transition-colors ${
            isSelected ? 'text-brand-900 font-bold' : 'text-slate-800 group-hover:text-slate-900'
          }`}
        >
          {option.label}
        </h4>
        {option.description && (
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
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
                ? 'border-brand-600 bg-brand-600 text-white font-bold'
                : 'border-slate-300 bg-white group-hover:border-slate-400'
            }`}
          >
            {isSelected && '✓'}
          </div>
        ) : (
          <div
            className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
              isSelected
                ? 'border-brand-600 bg-brand-600 ring-2 ring-brand-100'
                : 'border-slate-300 bg-white group-hover:border-slate-400'
            }`}
          >
            {isSelected && <div className="h-2 w-2 rounded-full bg-white" />}
          </div>
        )}
      </div>
    </button>
  )
}
