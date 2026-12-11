import { ChevronDown } from 'lucide-react'
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { cn } from '@/utils/cn'

export function Label({
  children,
  htmlFor,
  hint,
  className,
}: {
  children: ReactNode
  htmlFor?: string
  hint?: ReactNode
  className?: string
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn('mb-1.5 flex items-baseline justify-between gap-2', className)}
    >
      <span className="text-[12.5px] font-medium text-text">{children}</span>
      {hint && <span className="text-[11.5px] text-text-subtle">{hint}</span>}
    </label>
  )
}

const fieldClass =
  'w-full rounded-md border border-border bg-surface px-3 text-[13px] text-text placeholder:text-text-subtle ' +
  'transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_25%,transparent)] ' +
  'disabled:cursor-not-allowed disabled:bg-surface-2 disabled:opacity-70'

export function Input({
  className,
  invalid,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      className={cn(
        fieldClass,
        'h-9',
        invalid && 'border-[var(--danger)] focus:border-[var(--danger)]',
        className,
      )}
      {...rest}
    />
  )
}

export function Textarea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClass, 'min-h-24 resize-y py-2', className)} {...rest} />
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className={cn(fieldClass, 'h-9 cursor-pointer appearance-none pr-8', className)}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        size={14}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-subtle"
      />
    </div>
  )
}

export function Field({
  label,
  hint,
  htmlFor,
  error,
  children,
  className,
}: {
  label: string
  hint?: ReactNode
  htmlFor?: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor} hint={hint}>
        {label}
      </Label>
      {children}
      {error && <p className="mt-1 text-[11.5px] text-[var(--danger)]">{error}</p>}
    </div>
  )
}
