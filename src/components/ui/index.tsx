import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { RiskLevel } from '@/types/domain'

export function Card({
  className,
  children,
  as: Tag = 'div',
}: {
  className?: string
  children: ReactNode
  as?: 'div' | 'section' | 'article'
}) {
  return <Tag className={cn('card', className)}>{children}</Tag>
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4 px-5 pt-5 pb-3', className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

type ButtonProps = {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  className?: string
  type?: 'button' | 'submit'
  title?: string
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled,
  className,
  type = 'button',
  title,
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf'
  const variants = {
    primary: 'bg-forest text-white hover:bg-forest-deep active:scale-[0.985] shadow-sm',
    secondary: 'bg-white text-ink border border-line hover:border-ink-faint active:scale-[0.985]',
    ghost: 'text-ink-soft hover:text-ink hover:bg-black/[0.035]',
    danger: 'bg-bad text-white hover:brightness-110 active:scale-[0.985]',
  }
  const sizes = {
    sm: 'h-8 px-3 text-[13px]',
    md: 'h-10 px-4 text-sm',
    lg: 'h-12 px-6 text-[15px]',
  }
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={cn(base, variants[variant], sizes[size], className)}
    >
      {children}
    </button>
  )
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'forest'
  className?: string
}) {
  const tones = {
    neutral: 'bg-black/[0.045] text-ink-soft',
    good: 'bg-good-soft text-good',
    warn: 'bg-warn-soft text-warn',
    bad: 'bg-bad-soft text-bad',
    forest: 'bg-forest text-white',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function RiskBadge({ level }: { level: RiskLevel }) {
  const map = { low: 'good', medium: 'warn', high: 'bad' } as const
  const label = { low: 'Low risk', medium: 'Medium risk', high: 'High risk' }
  return <Badge tone={map[level]}>{label[level]}</Badge>
}

export function Stat({
  label,
  value,
  hint,
  tone = 'default',
  className,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: 'default' | 'good' | 'warn' | 'bad'
  className?: string
}) {
  const tones = {
    default: 'text-ink',
    good: 'text-good',
    warn: 'text-warn',
    bad: 'text-bad',
  }
  return (
    <div className={cn('card px-4 py-3.5', className)}>
      <div className="text-[11.5px] font-medium tracking-wide text-ink-faint uppercase">{label}</div>
      <div className={cn('tnum mt-1.5 text-[22px] leading-none font-semibold tracking-tight', tones[tone])}>
        {value}
      </div>
      {hint ? <div className="mt-1.5 text-[12.5px] leading-snug text-ink-soft">{hint}</div> : null}
    </div>
  )
}

/** A labelled bar for one factor of a Match Score or a spoilage breakdown. */
export function FactorBar({
  label,
  detail,
  fraction,
  weightHint,
}: {
  label: string
  detail?: string
  fraction: number
  weightHint?: string
}) {
  const pct = Math.max(0, Math.min(1, fraction)) * 100
  return (
    <div className="py-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-ink">{label}</span>
        <span className="tnum text-[12px] text-ink-faint">{weightHint ?? `${Math.round(pct)}%`}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
        <div
          className="h-full rounded-full bg-leaf transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      {detail ? <p className="mt-1 text-[12px] leading-snug text-ink-soft">{detail}</p> : null}
    </div>
  )
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string
  children: ReactNode
  hint?: string
}) {
  return (
    <label className="block">
      <span className="text-[12.5px] font-medium text-ink-soft">{label}</span>
      <div className="mt-1.5">{children}</div>
      {hint ? <p className="mt-1 text-[12px] text-ink-faint">{hint}</p> : null}
    </label>
  )
}

const inputClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-leaf focus:ring-2 focus:ring-leaf/15'

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputClass, 'appearance-none pr-8', props.className)} />
}

export function Empty({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="h-11 w-11 rounded-full bg-leaf-soft" />
      <h3 className="mt-4 text-[15px] font-semibold text-ink">{title}</h3>
      {detail ? <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-ink-soft">{detail}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('shimmer rounded-lg', className)} />
}

/**
 * Used wherever a figure is modelled rather than published. The rule from
 * docs/adr/0003 is that a real source gets named and everything else says so.
 */
export function Provenance({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('text-[11.5px] leading-snug text-ink-faint', className)}>{children}</p>
  )
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-line', className)} />
}
