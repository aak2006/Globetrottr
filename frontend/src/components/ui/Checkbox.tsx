
import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
  description?: string
}

export default function Checkbox({
  label,
  description,
  className,
  id,
  ...props
}: CheckboxProps) {
  const checkboxId = id ?? props.name

  return (
    <label
      htmlFor={checkboxId}
      className="flex cursor-pointer items-start gap-3"
    >
      <input
        id={checkboxId}
        type="checkbox"
        className={cn(
          'mt-0.5 h-4 w-4 shrink-0 rounded border-navy/20',
          'accent-sage focus-visible:ring-2 focus-visible:ring-sky',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      />

      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium text-navy">
          {label}
        </span>

        {description && (
          <span className="text-xs text-ink/60">
            {description}
          </span>
        )}
      </span>
    </label>
  )
}
