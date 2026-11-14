
import type { TextareaHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  helperText?: string
}

export default function Textarea({
  label,
  error,
  helperText,
  id,
  className,
  ...props
}: TextareaProps) {
  const textareaId = id ?? props.name

  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label
          htmlFor={textareaId}
          className="text-sm font-medium text-navy"
        >
          {label}
        </label>
      )}

      <textarea
        id={textareaId}
        className={cn(
          'w-full min-h-24 resize-y rounded-lg border bg-white px-3 py-2',
          'text-sm text-ink placeholder:text-ink/40',
          'focus:outline-none focus:ring-2 focus:ring-sky',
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
