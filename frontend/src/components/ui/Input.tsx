
import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  helperText?: string
}

export default function Input({
  label,
  error,
  helperText,
  id,
  className,
  ...props
}: InputProps) {
  const inputId = id ?? props.name

  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-navy"
        >
          {label}
        </label>
      )}

      <input
        id={inputId}
        className={cn(
          'w-full rounded-lg border bg-white px-3 py-2 text-sm text-ink',
          'placeholder:text-ink/40',
          'focus:outline-none focus:ring-2 focus:ring-sky focus:border-sky',
          'disabled:cursor-not-allowed disabled:bg-cream disabled:opacity-60',
          error ? 'border-flame' : 'border-navy/20',
          className,
        )}
        aria-invalid={!!error}
        {...props}
      />

      {error && (
        <p className="text-sm text-flame-dark" role="alert">
          {error}
        </p>
      )}

      {!error && helperText && (
        <p className="text-xs text-ink/60">{helperText}</p>
      )}
    </div>
  )
}
