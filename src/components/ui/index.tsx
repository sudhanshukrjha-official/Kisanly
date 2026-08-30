import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { RiskLevel } from '@/types/domain'

/**
 * The primitives.
 *
 * Every prop signature here is unchanged from the previous design - only the
 * presentation moved. That is deliberate: the redesign is visual, and a screen
 * that worked before must not need editing to keep working.
 *
 * The language is flat surfaces, hairline borders, a squared-off radius and
 * typography doing the work that shadows and colour used to do.
 */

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
        <h2 className="text-[15px] leading-snug font-semibold tracking-[-0.01em] text-ink">
          {title}
        </h2>
        {subtitle ? <p className="mt-1 text-[13px] leading-snug text-ink-soft">{subtitle}</p> : null}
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

/**
 * Pill-shaped, compact, and quiet. Primary is deep forest on cream; secondary
 * is a hairline and nothing else. No large colourful call-to-action anywhere.
 */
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
    'group inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-[-0.005em] transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40'
  const variants = {
    primary: 'bg-forest text-canvas hover:bg-forest-deep',
    secondary: 'border border-line-strong text-ink hover:border-ink hover:bg-ink/[0.03]',
    ghost: 'text-ink-soft hover:text-ink hover:bg-ink/[0.04]',
    danger: 'bg-bad text-canvas hover:brightness-110',
  }
  const sizes = {
    sm: 'h-8 px-3.5 text-[12.5px]',
    md: 'h-10 px-5 text-[13.5px]',
    lg: 'h-12 px-7 text-[14.5px]',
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
    neutral: 'border-line text-ink-soft',
    good: 'border-good/35 text-good',
    warn: 'border-warn/35 text-warn',
    bad: 'border-bad/35 text-bad',
    forest: 'border-forest bg-forest text-canvas',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-[3px] text-[11px] font-medium tracking-[0.02em] whitespace-nowrap',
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

/**
 * A figure and its label. The number is large and the label is small - the
 * statistics section of the marketing page and the dashboards use the same
 * component so a rupee figure reads identically in both.
 */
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
    <div className={cn('card px-4 py-4', className)}>
      <div className="eyebrow text-ink-faint">{label}</div>
      <div
        className={cn(
          'tnum mt-2.5 text-[26px] leading-none font-medium tracking-[-0.03em]',
          tones[tone],
        )}
      >
        {value}
      </div>
      {hint ? <div className="mt-2 text-[12.5px] leading-snug text-ink-soft">{hint}</div> : null}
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
    <div className="py-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-ink">{label}</span>
        <span className="tnum text-[12px] text-ink-faint">{weightHint ?? `${Math.round(pct)}%`}</span>
      </div>
      <div className="mt-2 h-px w-full bg-line">
        <div
          className="h-px bg-leaf transition-[width] duration-700 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      {detail ? <p className="mt-1.5 text-[12px] leading-snug text-ink-soft">{detail}</p> : null}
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
      <span className="eyebrow text-ink-faint">{label}</span>
      <div className="mt-2">{children}</div>
      {hint ? <p className="mt-1.5 text-[12px] leading-snug text-ink-faint">{hint}</p> : null}
    </label>
  )
}

const inputClass =
  'w-full rounded-[3px] border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-leaf focus:bg-surface'

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputClass, 'appearance-none pr-8', props.className)} />
}

export function Empty({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start px-6 py-14 sm:px-8">
      <div className="h-px w-10 bg-line-strong" />
      <h3 className="mt-5 text-[19px] leading-tight font-medium tracking-[-0.02em] text-ink">
        {title}
      </h3>
      {detail ? (
        <p className="mt-2.5 max-w-md text-[13.5px] leading-relaxed text-ink-soft">{detail}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('shimmer rounded-[3px]', className)} />
}

/**
 * Used wherever a figure is modelled rather than published. The rule from
 * docs/adr/0003 is that a real source gets named and everything else says so.
 */
export function Provenance({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[11.5px] leading-relaxed text-ink-faint', className)}>{children}</p>
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-line', className)} />
}
