
import type { SelectHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  options: { label: string; value: string }[]
  placeholder?: string
}

export default function Select({
  label,
  error,
  options,
  placeholder = 'Select an option',
  id,
  className,
  ...props
}: SelectProps) {
  const selectId = id ?? props.name

  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="text-sm font-medium text-navy"
        >
          {label}
        </label>
      )}

      <select
        id={selectId}
        className={cn(
          'w-full rounded-lg border bg-white px-3 py-2 text-sm text-ink',
          'focus:outline-none focus:ring-2 focus:ring-sky',
          'disabled:cursor-not-allowed disabled:bg-cream disabled:opacity-60',
          error ? 'border-flame' : 'border-navy/20',
          className,
        )}
        aria-invalid={!!error}
        {...props}
      >
        <option value="">{placeholder}</option>

        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {error && (
        <p className="text-sm text-flame-dark" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
