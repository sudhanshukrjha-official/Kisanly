import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The editorial kit: the pieces the marketing pages are composed from.
 *
 * Kept separate from `components/ui` because these are page-composition
 * elements rather than interface controls, and because nothing in the product
 * screens should ever need to import a hero.
 */

/* -------------------------------------------------------------- motion */

/**
 * Reveals its children once, when they first scroll into view.
 *
 * IntersectionObserver rather than a scroll handler, so nothing runs on the
 * main thread between reveals. The CSS class handles `prefers-reduced-motion`,
 * which means somebody who has asked for stillness gets content that is simply
 * already there rather than content that never arrives.
 */
export function Reveal({
  children,
  delay = 0,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode
  delay?: number
  className?: string
  as?: 'div' | 'section' | 'li' | 'article'
}) {
  const ref = useRef<HTMLElement | null>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true)
          observer.disconnect()
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.05 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <Tag
      ref={ref as never}
      className={cn('reveal', shown && 'is-visible', className)}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  )
}

/* --------------------------------------------------------------- type */

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('eyebrow text-ink-faint', className)}>{children}</p>
}

export function Ordinal({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('ordinal text-ink-faint', className)}>{children}</span>
}

/**
 * A section's opening. An eyebrow, a heading, and optionally a standfirst -
 * always left-aligned, because centred headings read as a brochure and this is
 * meant to read as a document.
 */
export function SectionHeader({
  eyebrow,
  title,
  lede,
  action,
  className,
  invert = false,
}: {
  eyebrow?: string
  title: ReactNode
  lede?: ReactNode
  action?: ReactNode
  className?: string
  invert?: boolean
}) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-10 gap-y-6', className)}>
      <div className="max-w-2xl">
        {eyebrow ? (
          <Eyebrow className={invert ? 'text-canvas/45' : undefined}>{eyebrow}</Eyebrow>
        ) : null}
        <h2
          className={cn(
            'display-sm mt-5 text-balance',
            invert ? 'text-canvas' : 'text-ink',
          )}
        >
          {title}
        </h2>
        {lede ? (
          <p
            className={cn(
              'lede mt-5 max-w-xl',
              invert ? 'text-canvas/60' : 'text-ink-soft',
            )}
          >
            {lede}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

/* -------------------------------------------------------------- layout */

/** The editorial measure. Every section on the marketing pages sits inside it. */
export function Measure({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('measure', className)}>{children}</div>
}

/** A full-bleed hairline, used to separate one movement of the page from the next. */
export function Rule({ className, invert = false }: { className?: string; invert?: boolean }) {
  return <div className={cn('h-px w-full', invert ? 'bg-line-invert' : 'bg-line', className)} />
}

/* -------------------------------------------------------------- visual */

export type VisualTone = 'fields' | 'dusk' | 'terrace' | 'road'

/**
 * A cinematic image slot.
 *
 * The repository ships no photography, and inventing external image URLs would
 * put the page's appearance at the mercy of somebody else's CDN. So this
 * renders a composed landscape in SVG - horizon, fields, furrows - and accepts
 * a `src` the moment a real photograph exists. Dropping one in is a single
 * prop, and every layout around it is already sized for it.
 *
 * The generated scenes are decorative and get `aria-hidden`; a supplied
 * photograph takes a real `alt`.
 */
export function Visual({
  src,
  alt,
  tone = 'fields',
  seed = 0,
  className,
  children,
}: {
  src?: string
  alt?: string
  tone?: VisualTone
  /** Varies the generated scene, so two slots on a page are not the same picture. */
  seed?: number
  className?: string
  children?: ReactNode
}) {
  return (
    <figure className={cn('relative overflow-hidden bg-mist', className)}>
      {src ? (
        <img src={src} alt={alt ?? ''} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <GeneratedLandscape tone={tone} seed={seed} />
      )}
      {children}
    </figure>
  )
}

const PALETTES: Record<VisualTone, { sky: [string, string]; hills: string[]; sun: string; haze: string }> = {
  fields: {
    sky: ['#eef2e8', '#e2ebe0'],
    hills: ['#cfdac6', '#bccdb3', '#a7bda0', '#90a98d', '#78957a'],
    sun: '#fbfaf1',
    haze: '#eef3e9',
  },
  dusk: {
    sky: ['#efe6cf', '#e6dcc2'],
    hills: ['#cbc4a6', '#b3ad8e', '#979378', '#7a7963', '#5d604f'],
    sun: '#fdf6e0',
    haze: '#efe7d2',
  },
  terrace: {
    sky: ['#f1f3ea', '#e6ede2'],
    hills: ['#d7dfcd', '#c3ceb8', '#adbca4', '#96a98f', '#7f957b'],
    sun: '#fbfaf3',
    haze: '#f0f4ec',
  },
  road: {
    sky: ['#eaeee9', '#dee6de'],
    hills: ['#c9d3c5', '#b4c1b1', '#9dad9b', '#869886', '#6f8372'],
    sun: '#f7f8f1',
    haze: '#e9efe9',
  },
}

/**
 * A hazy layered landscape.
 *
 * Deliberately atmospheric rather than illustrative: rolling silhouettes with a
 * band of mist at the foot of each ridge, which is what makes distance read.
 * The first version of this drew flat colour bands and looked like a chart.
 *
 * `seed` shifts the horizon, the light and the ridge profiles, so the half-dozen
 * of these on a page are not obviously the same picture repeated.
 */
function GeneratedLandscape({ tone, seed = 0 }: { tone: VisualTone; seed?: number }) {
  const p = PALETTES[tone]
  const uid = `${tone}-${seed}`

  // A tiny deterministic wobble, so a given slot always draws the same scene.
  const rnd = (n: number) => {
    const x = Math.sin((seed + 1) * 9973 + n * 131) * 43758.5453
    return x - Math.floor(x)
  }

  const horizon = 300 + rnd(0) * 90
  const sunX = 300 + rnd(1) * 1000
  const sunR = 54 + rnd(2) * 40

  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.sky[0]} />
          <stop offset="100%" stopColor={p.sky[1]} />
        </linearGradient>
        <radialGradient id={`glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={p.sun} stopOpacity="0.95" />
          <stop offset="100%" stopColor={p.sun} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`haze-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.haze} stopOpacity="0.85" />
          <stop offset="100%" stopColor={p.haze} stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="1600" height="900" fill={`url(#sky-${uid})`} />

      {/* Sun, and the glow it throws into the haze. */}
      <circle cx={sunX} cy={horizon - 130} r={sunR * 4} fill={`url(#glow-${uid})`} />
      <circle cx={sunX} cy={horizon - 130} r={sunR} fill={p.sun} />

      {p.hills.map((fill, i) => {
        const top = horizon + i * 108
        const a = 26 + rnd(10 + i) * 34
        const b = 18 + rnd(20 + i) * 40
        const c = 30 + rnd(30 + i) * 30

        return (
          <g key={fill}>
            <path
              d={`M0 ${top + a} C 260 ${top - b}, 520 ${top + c}, 800 ${top - a / 2} S 1340 ${top + b}, 1600 ${top - c / 2} L1600 900 L0 900 Z`}
              fill={fill}
            />
            {/* Mist collecting at the foot of each ridge. */}
            <rect x="0" y={top - 6} width="1600" height="120" fill={`url(#haze-${uid})`} />
          </g>
        )
      })}

      {/* Furrows, only on the nearest field, converging slightly. */}
      <g opacity="0.13">
        {Array.from({ length: 14 }).map((_, j) => {
          const x = (j + 0.5) * (1600 / 14)
          return (
            <line
              key={j}
              x1={x}
              y1={horizon + 470}
              x2={800 + (x - 800) * 2.6}
              y2={900}
              stroke="#17201c"
              strokeWidth="1.6"
            />
          )
        })}
      </g>

      {/* A treeline on the ridge, for scale. */}
      <g opacity="0.5">
        {Array.from({ length: 12 }).map((_, i) => {
          const x = 60 + i * 132 + rnd(40 + i) * 40
          const h = 20 + rnd(50 + i) * 26
          return (
            <ellipse
              key={i}
              cx={x}
              cy={horizon + 16 - h / 2}
              rx={11 + rnd(60 + i) * 9}
              ry={h / 2}
              fill={p.hills[1]}
            />
          )
        })}
      </g>
    </svg>
  )
}

/* ------------------------------------------------------------ ui preview */

/**
 * A drawn preview of the product, for the dark sections.
 *
 * The showcase section asks for the interface, and a photograph of a field
 * there would be showing the wrong thing entirely. This draws the shape of a
 * real Kisanly screen - sidebar, page heading, the two transport options, then
 * markets ranked by what the farmer keeps - at wireframe fidelity, which is
 * honest about being a representation rather than a screenshot.
 */
export function UIPreview({ className }: { className?: string }) {
  const rows = [
    { w: 0.62, v: 0.9, mark: true },
    { w: 0.5, v: 0.72 },
    { w: 0.56, v: 0.58 },
    { w: 0.44, v: 0.41 },
    { w: 0.52, v: 0.3 },
  ]

  return (
    <div className={cn('w-full', className)}>
      <svg
        viewBox="0 0 1600 900"
        className="h-full w-full"
        role="img"
        aria-label="A preview of the Kisanly interface: markets ranked by what the farmer keeps"
      >
        <rect width="1600" height="900" fill="#f5f3ea" />

        {/* Sidebar */}
        <rect x="0" y="0" width="300" height="900" fill="#faf9f3" />
        <line x1="300" y1="0" x2="300" y2="900" stroke="#17201c" strokeOpacity="0.12" />
        <circle cx="52" cy="56" r="13" fill="#0f241e" />
        <rect x="76" y="49" width="86" height="13" rx="2" fill="#17201c" fillOpacity="0.75" />
        {Array.from({ length: 6 }).map((_, i) => (
          <g key={i}>
            {i === 1 ? <rect x="30" y={126 + i * 46} width="2" height="18" fill="#55734f" /> : null}
            <rect
              x="48"
              y={130 + i * 46}
              width={i === 1 ? 128 : 104 + ((i * 23) % 46)}
              height="10"
              rx="2"
              fill="#17201c"
              fillOpacity={i === 1 ? 0.62 : 0.24}
            />
          </g>
        ))}

        {/* Page heading */}
        <rect x="356" y="60" width="330" height="26" rx="3" fill="#17201c" fillOpacity="0.8" />
        <rect x="356" y="102" width="470" height="11" rx="2" fill="#17201c" fillOpacity="0.26" />
        <line x1="356" y1="146" x2="1540" y2="146" stroke="#17201c" strokeOpacity="0.12" />

        {/* The two transport options, one of them chosen */}
        {[0, 1].map((i) => (
          <g key={i}>
            <rect
              x={356 + i * 604}
              y="182"
              width="576"
              height="118"
              rx="4"
              fill={i === 1 ? '#eef3e9' : '#faf9f3'}
              stroke={i === 1 ? '#55734f' : '#17201c'}
              strokeOpacity={i === 1 ? 0.55 : 0.12}
            />
            <rect x={382 + i * 604} y="208" width="96" height="11" rx="2" fill="#17201c" fillOpacity="0.5" />
            <rect x={382 + i * 604} y="238" width="150" height="26" rx="3" fill="#17201c" fillOpacity="0.78" />
            <rect x={382 + i * 604} y="278" width="220" height="9" rx="2" fill="#17201c" fillOpacity="0.24" />
          </g>
        ))}

        {/* Ranked markets, with a bar carrying net realization */}
        {rows.map((r, i) => {
          const y = 348 + i * 104
          return (
            <g key={i}>
              <line x1="356" y1={y} x2="1540" y2={y} stroke="#17201c" strokeOpacity="0.12" />
              {r.mark ? <rect x="356" y={y + 22} width="3" height="46" fill="#55734f" /> : null}
              <rect x="378" y={y + 26} width={190 * r.w + 60} height="15" rx="2" fill="#17201c" fillOpacity="0.7" />
              <rect x="378" y={y + 52} width={150 * r.w + 40} height="10" rx="2" fill="#17201c" fillOpacity="0.24" />
              <rect x="820" y={y + 30} width="440" height="8" rx="4" fill="#17201c" fillOpacity="0.08" />
              <rect
                x="820"
                y={y + 30}
                width={440 * r.v}
                height="8"
                rx="4"
                fill={r.mark ? '#55734f' : '#17201c'}
                fillOpacity={r.mark ? 1 : 0.3}
              />
              <rect x="1330" y={y + 24} width="150" height="20" rx="2" fill="#17201c" fillOpacity="0.72" />
            </g>
          )
        })}
        <line x1="356" y1="868" x2="1540" y2="868" stroke="#17201c" strokeOpacity="0.12" />
      </svg>
    </div>
  )
}

/* ----------------------------------------------------------- highlight */

/**
 * A phrase marked inside a headline. The reference uses a soft filled block
 * behind one word; here it is the accent doing the only loud thing it does on
 * the whole page, so it is used exactly once.
 */
export function Highlight({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-block">
      <span
        aria-hidden="true"
        className="absolute -inset-x-[0.14em] -inset-y-[0.06em] -z-10 rounded-[0.12em] bg-leaf-soft"
      />
      <span className="text-leaf">{children}</span>
    </span>
  )
}

/* ------------------------------------------------------------ artifact */

/**
 * A small captioned card, labelled the way a file is.
 *
 * These sit scattered on the grid rules and are what makes the section read as
 * a working document rather than a brochure: each one names a real artifact in
 * the repository, so the caption is a claim that can be checked.
 */
export function Artifact({
  caption,
  meta,
  tone = 'fields',
  seed = 0,
  className,
  aspect = 'aspect-[4/3]',
}: {
  caption: string
  meta?: string
  tone?: VisualTone
  seed?: number
  className?: string
  aspect?: string
}) {
  return (
    <figure className={cn('w-full', className)}>
      <Visual tone={tone} seed={seed} className={cn(aspect, 'w-full border border-line')} />
      <figcaption className="mt-2.5">
        <span className="block truncate text-[11px] leading-snug text-ink-faint">{caption}</span>
        {meta ? (
          <span className="mt-0.5 block text-[10.5px] leading-snug text-ink-faint/70">{meta}</span>
        ) : null}
      </figcaption>
    </figure>
  )
}

/* ----------------------------------------------------------- stat rows */

/**
 * A statistic as a row: enormous figure, then a label and a sentence in two
 * quiet columns beside it. Stacks on a phone without the figure shrinking,
 * because the figure is the point.
 */
export function StatRow({
  value,
  label,
  note,
  invert = false,
}: {
  value: string
  label: string
  note: string
  invert?: boolean
}) {
  return (
    <div
      className={cn(
        'grid items-baseline gap-x-10 gap-y-3 border-t py-8 sm:grid-cols-[minmax(0,1fr)_140px_minmax(0,1.1fr)] sm:py-10',
        invert ? 'border-line-invert' : 'border-line',
      )}
    >
      <div
        className={cn(
          'tnum text-[clamp(38px,5vw,64px)] leading-[0.9] font-medium tracking-[-0.045em]',
          invert ? 'text-canvas' : 'text-ink',
        )}
      >
        {value}
      </div>
      <div className={cn('text-[13px] leading-snug', invert ? 'text-canvas/55' : 'text-ink-soft')}>
        {label}
      </div>
      <div className={cn('text-[13px] leading-relaxed', invert ? 'text-canvas/40' : 'text-ink-faint')}>
        {note}
      </div>
    </div>
  )
}

/* -------------------------------------------------------- route diagram */

/**
 * The technical drawing.
 *
 * The reference centres a fine architectural plan; the equivalent here is the
 * thing this product is actually about - a vehicle leaving a base, collecting
 * from several farm gates and running to a market. Drawn in hairlines on the
 * cream, at a size where it reads as a plan rather than an illustration.
 */
export function RouteDiagram({ className }: { className?: string }) {
  const stops = [
    { x: 150, y: 470, label: 'BASE', sub: 'transporter' },
    { x: 330, y: 330, label: 'PICKUP 01', sub: '300 kg' },
    { x: 540, y: 520, label: 'PICKUP 02', sub: '400 kg' },
    { x: 730, y: 300, label: 'PICKUP 03', sub: '1,200 kg' },
    { x: 950, y: 430, label: 'MANDI', sub: 'destination' },
  ]

  return (
    <div className={cn('w-full overflow-hidden', className)}>
      <svg viewBox="0 0 1100 660" className="h-full w-full" role="img" aria-label="A pooled vehicle leaving its base, collecting three lots and running to a market">
        {/* Plan grid */}
        <g stroke="currentColor" className="text-ink" strokeOpacity="0.07">
          {Array.from({ length: 23 }).map((_, i) => (
            <line key={`v${i}`} x1={i * 50} y1="0" x2={i * 50} y2="660" strokeWidth="1" />
          ))}
          {Array.from({ length: 14 }).map((_, i) => (
            <line key={`h${i}`} x1="0" y1={i * 50} x2="1100" y2={i * 50} strokeWidth="1" />
          ))}
        </g>

        {/* Collection radius */}
        <circle
          cx={stops[0].x}
          cy={stops[0].y}
          r="215"
          fill="none"
          stroke="currentColor"
          className="text-leaf"
          strokeOpacity="0.35"
          strokeWidth="1"
          strokeDasharray="4 5"
        />
        <text x={stops[0].x + 224} y={stops[0].y - 6} className="fill-ink-faint" fontSize="10.5" letterSpacing="1.6">
          COLLECTION RADIUS
        </text>

        {/* The route */}
        <polyline
          points={stops.map((s) => `${s.x},${s.y}`).join(' ')}
          fill="none"
          stroke="currentColor"
          className="text-ink"
          strokeOpacity="0.55"
          strokeWidth="1.4"
        />

        {stops.map((s, i) => (
          <g key={s.label}>
            <circle
              cx={s.x}
              cy={s.y}
              r={i === 0 || i === stops.length - 1 ? 7 : 4.5}
              fill={i === stops.length - 1 ? 'currentColor' : 'none'}
              stroke="currentColor"
              className={i === stops.length - 1 ? 'text-leaf' : 'text-ink'}
              strokeOpacity={i === stops.length - 1 ? 1 : 0.6}
              strokeWidth="1.4"
            />
            <line
              x1={s.x}
              y1={s.y - 16}
              x2={s.x}
              y2={s.y - 44}
              stroke="currentColor"
              className="text-ink"
              strokeOpacity="0.22"
              strokeWidth="1"
            />
            <text x={s.x} y={s.y - 52} textAnchor="middle" className="fill-ink" fontSize="11" letterSpacing="1.4">
              {s.label}
            </text>
            <text x={s.x} y={s.y - 38} textAnchor="middle" className="fill-ink-faint" fontSize="10">
              {s.sub}
            </text>
          </g>
        ))}

        {/* Dimension line, the way a plan carries one */}
        <g className="text-ink" stroke="currentColor" strokeOpacity="0.25">
          <line x1={stops[0].x} y1="605" x2={stops[4].x} y2="605" strokeWidth="1" />
          <line x1={stops[0].x} y1="598" x2={stops[0].x} y2="612" strokeWidth="1" />
          <line x1={stops[4].x} y1="598" x2={stops[4].x} y2="612" strokeWidth="1" />
        </g>
        <text x={(stops[0].x + stops[4].x) / 2} y="596" textAnchor="middle" className="fill-ink-faint" fontSize="10.5" letterSpacing="1.4">
          ONE DEPARTURE · FOUR LOTS · ONE MARKET
        </text>
      </svg>
    </div>
  )
}
