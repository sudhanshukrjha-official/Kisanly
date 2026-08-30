import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui'
import { useT } from '@/i18n'
import { MarketingNav, Mark } from '@/components/MarketingNav'
import {
  Artifact,
  Eyebrow,
  Highlight,
  Measure,
  Ordinal,
  Reveal,
  RouteDiagram,
  Rule,
  SectionHeader,
  StatRow,
  UIPreview,
  Visual,
} from '@/components/editorial'
import { MANDIS, VILLAGES } from '@/data/geography'
import { PRICE_SOURCE, priceAt, tradableCommodities } from '@/data/prices'
import { POOL_BREAK_EVEN_FILL, POOL_PICKUP_CHARGE, POOL_RATE_PER_KG_KM } from '@/data/vehicles'
import { percent, rupees } from '@/lib/utils'

/**
 * The landing page.
 *
 * Every number on it is read from the same reference data the recommendation
 * engine uses. If the price snapshot changes, the pitch changes with it - a
 * marketing page quoting figures the product cannot reproduce is the fastest
 * way to lose an audience that checks.
 */

function onionSpread() {
  const priced = MANDIS.map((m) => ({ mandi: m, price: priceAt(m.id, 'Onion') })).filter(
    (x): x is { mandi: (typeof MANDIS)[number]; price: NonNullable<ReturnType<typeof priceAt>> } =>
      x.price !== null && x.mandi.district === 'Nashik',
  )
  if (priced.length < 2) return null
  const sorted = [...priced].sort((a, b) => b.price.pricePerKg - a.price.pricePerKg)
  return { high: sorted[0], low: sorted[sorted.length - 1] }
}

const DISTRICTS = [...new Set(MANDIS.map((m) => m.district))]

export function Landing() {
  const spread = onionSpread()
  const gap = spread ? spread.high.price.pricePerKg - spread.low.price.pricePerKg : 0

  return (
    <div className="min-h-dvh bg-canvas">
      <MarketingNav />
      <Hero spread={spread} gap={gap} />
      <Engine />
      <Blueprint />
      <Numbers gap={gap} />
      <SourceGrid />
      <ProductShowcase />
      <FeatureGrid />
      <EditorialBreak />
      <FinalCta />
      <Footer />
    </div>
  )
}

/* ---------------------------------------------------------------- hero */

function Hero({ spread, gap }: { spread: ReturnType<typeof onionSpread>; gap: number }) {
  const { t, lang } = useT()
  return (
    <section className="pt-28 sm:pt-36">
      <Measure>
        <div className="flex flex-col items-center text-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-leaf" />
              <span className="text-[11.5px] tracking-[0.02em] text-ink-soft">
                Agmarknet snapshot · {PRICE_SOURCE.arrivalDate}
              </span>
            </span>
          </Reveal>

          <Reveal delay={80}>
            <h1 className="display mt-8 max-w-4xl text-balance text-ink">
              {t('The board price is not')}{' '}
              <Highlight>{t('what you keep')}</Highlight>
              {lang === 'hi' ? '।' : '.'}
            </h1>
          </Reveal>

          <Reveal delay={160}>
            <p className="lede mt-8 max-w-2xl text-ink-soft">
              Kisanly ranks every market a farmer can reach by what actually lands in their hand —
              the published price, less the cost of getting there, less what spoils on the way. Then
              it moves the crop: a whole vehicle when the lot fills one, a shared vehicle when it
              does not.
            </p>
          </Reveal>

          <Reveal delay={240}>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <Link to="/accounts">
                <Button size="lg">
                  {t('Start as a farmer')}
                  <ArrowRight
                    size={16}
                    className="transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </Button>
              </Link>
              <a href="#how">
                <Button size="lg" variant="secondary">
                  {t('See how it works')}
                </Button>
              </a>
            </div>
          </Reveal>

          {/* Where a reference site puts client logos, this puts provenance. */}
          <Reveal delay={320} className="mt-16 w-full">
            <p className="eyebrow text-ink-faint">{t('Running on')}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-5 sm:gap-x-14">
              {[
                'Agmarknet · data.gov.in',
                `${MANDIS.length} APMC markets`,
                `${tradableCommodities().length} commodities today`,
                'NABCONS 2022 loss study',
                'OpenStreetMap',
              ].map((s) => (
                <span key={s} className="text-[13px] tracking-[-0.01em] text-ink-faint">
                  {s}
                </span>
              ))}
            </div>
          </Reveal>
        </div>
      </Measure>

      {/* The cinematic band. Full bleed, and the fold lands inside it. */}
      <Reveal delay={140} className="mt-16 sm:mt-24">
        <Visual
          tone="fields"
          seed={7}
          className="h-[48vh] min-h-[300px] w-full border-y border-line sm:h-[66vh]"
        />
      </Reveal>

      {spread ? (
        <Measure>
          <Reveal>
            <div className="grid gap-8 py-14 sm:grid-cols-3 sm:py-20">
              <SpreadCell
                label={spread.high.mandi.label}
                value={rupees(spread.high.price.pricePerKg, { decimals: true })}
                caption={t('Highest onion price today')}
              />
              <SpreadCell
                label={spread.low.mandi.label}
                value={rupees(spread.low.price.pricePerKg, { decimals: true })}
                caption={t('Lowest, same district')}
              />
              <div className="border-t border-line pt-5">
                <div className="tnum text-[28px] leading-none font-medium tracking-[-0.03em] text-ink">
                  {rupees(gap * 650)}
                </div>
                <div className="eyebrow mt-4 text-ink-faint">{t('On a 650 kg load')}</div>
                <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-ink-soft">
                  Two markets a morning apart. Whether the gap is worth chasing depends entirely on
                  what the trip costs — which is the question this product answers.
                </p>
              </div>
            </div>
          </Reveal>
        </Measure>
      ) : null}
    </section>
  )
}

function SpreadCell({ label, value, caption }: { label: string; value: string; caption: string }) {
  return (
    <div className="border-t border-line pt-5">
      <div className="tnum text-[28px] leading-none font-medium tracking-[-0.03em] text-ink">
        {value}
      </div>
      <div className="eyebrow mt-4 text-ink-faint">{caption}</div>
      <p className="mt-3 text-[13px] text-ink-soft">{label}</p>
    </div>
  )
}

/* -------------------------------------------------------------- engine */

const ENGINE_STEPS = [
  [
    'Every reachable market, evaluated end to end',
    'Its own route, its own transit time, its own spoilage. Nothing is shared between candidates, because a shortcut would rank one market on another market’s numbers.',
  ],
  [
    'Transport priced before you commit',
    'Dedicated and pooled, both computed for your exact lot. Neither is an estimate — they are the prices a transporter will be paid.',
  ],
  [
    'The wait counted as a cost',
    'A pooled lot ages before it moves. Those days are priced against published post-harvest loss constants and subtracted like any other expense.',
  ],
  [
    'Ranked on what remains',
    'Gross revenue, minus transport, minus spoilage. The market paying most per kilogram is often not the one that leaves you most.',
  ],
]

function Engine() {
  const { t } = useT()
  return (
    <section id="how" className="relative border-t border-line">
      {/* The technical grid the artifacts sit on. */}
      <div
        aria-hidden="true"
        className="grid-rules pointer-events-none absolute inset-0 hidden lg:block"
      />

      <Measure>
        <div className="relative grid gap-16 py-24 sm:py-32 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <Reveal>
              <Eyebrow>{t('What the engine does')}</Eyebrow>
              <h2 className="display-sm mt-6 text-balance text-ink">
                {t('Arithmetic you can open, not a score you have to trust.')}
              </h2>
            </Reveal>

            <ol className="mt-12">
              {ENGINE_STEPS.map(([title, body], i) => (
                <Reveal as="li" key={title} delay={i * 70}>
                  <div className="grid grid-cols-[auto_1fr] gap-x-5 border-t border-line py-6">
                    <Ordinal className="pt-1.5">{String(i + 1).padStart(2, '0')}</Ordinal>
                    <div>
                      <h3 className="text-[14.5px] leading-snug font-medium tracking-[-0.01em] text-ink">
                        {title}
                      </h3>
                      <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">{body}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
              <div className="border-t border-line" />
            </ol>
          </div>

          {/* Scattered artifacts, each naming something real in the repository. */}
          <div className="lg:col-span-7">
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:gap-x-8">
              <Reveal delay={60} className="col-span-1 sm:col-span-2 lg:pt-4">
                <Artifact
                  tone="fields"
                  aspect="aspect-[16/10]"
                  seed={2}
                  caption="mandi-prices.snapshot.json"
                  meta={`${PRICE_SOURCE.recordCount} records · ${PRICE_SOURCE.arrivalDate}`}
                />
              </Reveal>

              <Reveal delay={140} className="lg:pt-24">
                <Artifact
                  tone="terrace"
                  aspect="aspect-square"
                  seed={5}
                  caption="crops.ts"
                  meta="perishability constants"
                />
              </Reveal>

              <Reveal delay={200} className="lg:-mt-6">
                <Artifact
                  tone="road"
                  aspect="aspect-[3/4]"
                  seed={11}
                  caption="geography.ts"
                  meta={`${VILLAGES.length} villages · ${MANDIS.length} markets`}
                />
              </Reveal>

              <Reveal delay={260} className="col-span-1 sm:col-span-2 lg:pt-10">
                <Artifact
                  tone="dusk"
                  aspect="aspect-[16/9]"
                  seed={17}
                  caption="recommend.ts"
                  meta="net realization, per candidate"
                />
              </Reveal>
            </div>
          </div>
        </div>
      </Measure>
    </section>
  )
}

/* ----------------------------------------------------------- blueprint */

function Blueprint() {
  const { t } = useT()
  return (
    <section className="border-t border-line bg-mist py-24 sm:py-32">
      <Measure>
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="display-sm text-balance text-ink">
              {t('One vehicle, several farms, one market.')}
            </h2>
            <p className="lede mt-6 text-ink-soft">
              A pooled trip is a transporter declaring where they run, then filling the vehicle from
              farm gates inside their radius until the departure deadline arrives.
            </p>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="mt-14 overflow-x-auto border border-line bg-canvas p-4 sm:mt-20 sm:p-10">
            <RouteDiagram className="min-w-[680px]" />
          </div>
        </Reveal>

        <div className="mt-14 grid gap-x-10 gap-y-8 sm:grid-cols-3">
          {[
            ['Priced per farmer', 'Your weight over your distance. It does not move because somebody else joined.'],
            ['Fixed on publication', 'The transporter accepts the price or leaves it. There is nothing to haggle over.'],
            ['Leaves on its deadline', 'Full or not. The shortfall is the transporter’s, and that is what the tariff pays for.'],
          ].map(([title, body], i) => (
            <Reveal key={title} delay={i * 80}>
              <div className="border-t border-line pt-5">
                <h3 className="text-[14.5px] font-medium tracking-[-0.01em] text-ink">{title}</h3>
                <p className="mt-2.5 text-[13px] leading-relaxed text-ink-soft">{body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Measure>
    </section>
  )
}

/* ------------------------------------------------------------- numbers */

function Numbers({ gap }: { gap: number }) {
  const { t } = useT()
  return (
    <section id="numbers" className="border-t border-line py-24 sm:py-32">
      <Measure>
        <Reveal>
          <SectionHeader
            eyebrow={t('Built on real data')}
            title={t('Nothing here is a round number somebody liked.')}
            lede="Every figure is either read from the committed government snapshot or derived from vehicle economics in code you can open."
          />
        </Reveal>

        <div className="mt-16">
          {[
            {
              value: PRICE_SOURCE.recordCount.toLocaleString('en-IN'),
              label: 'Government price records',
              note: `Agmarknet, arrival date ${PRICE_SOURCE.arrivalDate}, committed as a dated snapshot.`,
            },
            {
              value: String(MANDIS.length),
              label: 'APMC markets mapped',
              note: `Across ${DISTRICTS.length} districts, with real coordinates joined to the price feed.`,
            },
            {
              value: rupees(gap, { decimals: true }),
              label: 'Onion spread, one district',
              note: 'Between the highest and lowest market in Nashik today — the gap the product exists to evaluate.',
            },
            {
              value: percent(POOL_BREAK_EVEN_FILL, 0),
              label: 'Break-even fill, any distance',
              note: 'A two-part tariff makes a transporter’s risk the same on a 15 km run as on an 80 km one.',
            },
          ].map((s, i) => (
            <Reveal key={s.label} delay={i * 60}>
              <StatRow {...s} />
            </Reveal>
          ))}
          <div className="border-t border-line" />
        </div>

        <Reveal delay={220}>
          <p className="mt-10 max-w-xl text-[12.5px] leading-relaxed text-ink-faint">
            Farmer and transporter counts are deliberately absent. The application starts empty and
            everything in it is created by the people using it, so there is no population to quote
            and no reason to invent one.
          </p>
        </Reveal>
      </Measure>
    </section>
  )
}

/* --------------------------------------------------------- source grid */

const SOURCES: [string, string][] = [
  ['Agmarknet', 'Ministry of Agriculture'],
  ['NABCONS 2022', 'Post-harvest loss study'],
  ['ICAR-CIPHET', 'Loss assessment'],
  ['OpenStreetMap', 'Basemap and geometry'],
]

const HEADLINE_FIGURES: [string, string][] = [
  [rupees(POOL_PICKUP_CHARGE), 'Pooled pickup charge, flat per lot'],
  [rupees(POOL_RATE_PER_KG_KM, { decimals: true }), 'Per kg per km, pooled carriage'],
]

function SourceGrid() {
  return (
    <section className="border-t border-line">
      <Measure className="!px-0">
        <div className="grid grid-cols-2 lg:grid-cols-3">
          {SOURCES.map(([name, sub], i) => (
            <Reveal
              key={name}
              delay={(i % 3) * 60}
              className="flex flex-col justify-center border-b border-line px-6 py-12 sm:px-8 sm:py-16 [&:nth-child(2n)]:border-r-0 lg:border-r lg:[&:nth-child(2n)]:border-r lg:[&:nth-child(3n)]:border-r-0 border-r"
            >
              <div className="text-[16px] font-medium tracking-[-0.02em] text-ink">{name}</div>
              <div className="mt-1.5 text-[12.5px] text-ink-faint">{sub}</div>
            </Reveal>
          ))}

          {HEADLINE_FIGURES.map(([value, label], i) => (
            <Reveal
              key={label}
              delay={i * 60}
              className="flex flex-col justify-center border-r border-b border-line bg-mist px-6 py-12 sm:px-8 sm:py-16 [&:nth-child(2n)]:border-r-0 lg:[&:nth-child(2n)]:border-r lg:[&:nth-child(3n)]:border-r-0"
            >
              <div className="tnum text-[clamp(30px,3.4vw,44px)] leading-none font-medium tracking-[-0.04em] text-ink">
                {value}
              </div>
              <div className="mt-4 max-w-[18ch] text-[12.5px] leading-snug text-ink-soft">{label}</div>
            </Reveal>
          ))}
        </div>
      </Measure>
    </section>
  )
}

/* ------------------------------------------------------------- product */

const SURFACES = [
  ['Send to market', 'Both transport prices, then every market ranked on what you keep.'],
  ['Requests', 'What a load earns, what the route costs, and how full the vehicle is.'],
  ['Trips', 'The vehicle, who is on it, and the deadline it leaves by.'],
]

function ProductShowcase() {
  const { t } = useT()
  return (
    <section id="product" className="border-t border-line bg-night py-24 sm:py-32">
      <Measure>
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow className="text-canvas/45">{t('The platform')}</Eyebrow>
            <h2 className="display-sm mt-6 text-balance text-canvas">
              {t('Two sides of the same trade, one product.')}
            </h2>
            <p className="lede mt-6 text-canvas/60">
              Farmers see a price before they commit. Transporters see the arithmetic behind every
              load they are offered. Neither is guessing at what the other is doing.
            </p>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="mt-16 border border-line-invert bg-forest-deep p-2.5 sm:p-4">
            <UIPreview className="aspect-[16/9] w-full" />
          </div>
        </Reveal>

        <div className="mt-14 grid gap-x-10 gap-y-10 sm:grid-cols-3">
          {SURFACES.map(([label, body], i) => (
            <Reveal key={label} delay={i * 80}>
              <div className="border-t border-line-invert pt-5">
                <h3 className="text-[15px] font-medium tracking-[-0.01em] text-canvas">{label}</h3>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-canvas/55">{body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Measure>
    </section>
  )
}

/* ---------------------------------------------------------- feature grid */

const GRID: [string, string][] = [
  ['Net Realization', 'Price less transport less spoilage — the one number the product optimises.'],
  ['Dedicated transport', 'A whole vehicle at its published hire rate, leaving as soon as it is taken.'],
  ['Pooled transport', 'A pickup charge plus your weight over your distance. Nobody else’s.'],
  ['Transporter lanes', 'A base, a destination and a collection radius. Requests arrive through it.'],
  ['Trip economics', 'Revenue, route cost, fill and break-even, shown before the accept button.'],
  ['Spoilage model', 'Published loss constants, applied to the wait and to the drive separately.'],
  ['Equipment sharing', 'Listings ranked on distance, price, availability and the owner’s record.'],
  ['Demand alerts', 'Clustered equipment requests, surfaced to the owners who could serve them.'],
]

function FeatureGrid() {
  const { t } = useT()
  return (
    <section className="border-t border-line">
      <Measure>
        <div className="py-20 sm:py-28">
          <Reveal>
            <SectionHeader eyebrow={t('Everything in the box')} title={t('The whole surface area.')} />
          </Reveal>
        </div>
      </Measure>

      <div className="border-t border-line">
        <Measure className="!px-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {GRID.map(([title, body], i) => (
              <Reveal
                key={title}
                delay={(i % 4) * 60}
                className="border-b border-line px-6 py-10 sm:border-r sm:px-8 sm:py-12 sm:[&:nth-child(2n)]:border-r-0 lg:[&:nth-child(2n)]:border-r lg:[&:nth-child(4n)]:border-r-0"
              >
                <Ordinal>{String(i + 1).padStart(2, '0')}</Ordinal>
                <h3 className="mt-6 text-[15.5px] leading-snug font-medium tracking-[-0.015em] text-ink">
                  {title}
                </h3>
                <p className="mt-2.5 text-[13px] leading-relaxed text-ink-soft">{body}</p>
              </Reveal>
            ))}
          </div>
        </Measure>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------- editorial */

function EditorialBreak() {
  const { t } = useT()
  return (
    <section className="border-t border-line py-24 sm:py-32">
      <Measure>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <Reveal className="lg:col-span-7">
            <Visual tone="terrace" seed={31} className="aspect-[4/3] w-full border border-line" />
          </Reveal>

          <div className="lg:col-span-5 lg:pt-16">
            <Reveal delay={100}>
              <Visual tone="road" seed={41} className="mb-12 aspect-[3/2] w-full border border-line lg:-ml-24" />
            </Reveal>
            <Reveal delay={160}>
              <Eyebrow>{t('Why it has to be honest')}</Eyebrow>
              <h2 className="display-sm mt-6 text-balance text-ink">
                {t('A recommendation you cannot check is only an opinion.')}
              </h2>
              <p className="mt-6 text-[15px] leading-[1.75] text-ink-soft">
                Prices come from the Government of India&rsquo;s Agmarknet feed, committed as a dated
                snapshot and labelled with that date wherever it appears. Spoilage constants trace to
                published post-harvest loss studies, and the figures that are attributed rather than
                measured say so on the screen that uses them. When the product recommends a market,
                every number behind it can be opened.
              </p>
              <div className="mt-9">
                <Link to="/accounts">
                  <Button>
                    {t('Open the platform')}
                    <ArrowUpRight
                      size={16}
                      className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    />
                  </Button>
                </Link>
              </div>
            </Reveal>
          </div>
        </div>
      </Measure>
    </section>
  )
}

/* ---------------------------------------------------------------- cta */

function FinalCta() {
  const { t } = useT()
  return (
    <section className="relative isolate overflow-hidden bg-night">
      <Visual tone="dusk" seed={23} className="absolute inset-0 -z-10 h-full w-full opacity-20" />
      <div className="absolute inset-0 -z-10 bg-night/60" />

      <Measure>
        <div className="flex flex-col items-center py-28 text-center sm:py-36">
          <Reveal>
            <h2 className="display max-w-3xl text-balance text-canvas">
              {t('Know what you keep before you load the truck.')}
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="lede mt-8 max-w-lg text-canvas/60">
              {t('Connect. Share the vehicle. Move the crop. Keep more of what it is worth.')}
            </p>
          </Reveal>
          <Reveal delay={180}>
            <div className="mt-11 flex flex-wrap justify-center gap-3">
              <Link to="/accounts">
                <Button size="lg" className="bg-canvas text-ink hover:bg-surface">
                  {t('Get started')}
                  <ArrowRight
                    size={16}
                    className="transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </Button>
              </Link>
              <Link to="/accounts">
                <Button
                  size="lg"
                  variant="secondary"
                  className="border-line-invert text-canvas hover:border-canvas hover:bg-canvas/10"
                >
                  {t('Sign in')}
                </Button>
              </Link>
            </div>
          </Reveal>
        </div>

        <Reveal delay={220}>
          <div className="border border-line-invert border-b-0 bg-forest-deep p-2.5 sm:p-4">
            <UIPreview className="aspect-[16/8] w-full" />
          </div>
        </Reveal>
      </Measure>
    </section>
  )
}

/* ------------------------------------------------------------- footer */

const FOOTER: { heading: string; links: [string, string][] }[] = [
  {
    heading: 'Platform',
    links: [
      ['Send to market', '/accounts'],
      ['Transport', '/accounts'],
      ['Equipment', '/accounts'],
      ['Trips', '/accounts'],
    ],
  },
  {
    heading: 'Transporters',
    links: [
      ['Lanes', '/accounts'],
      ['Requests', '/accounts'],
      ['Trip economics', '/accounts'],
    ],
  },
  {
    heading: 'Data',
    links: [
      ['Price snapshot', '/accounts'],
      ['Spoilage model', '/accounts'],
      ['Pricing tariff', '/accounts'],
    ],
  },
]

function Footer() {
  const { t } = useT()
  return (
    <footer className="border-t border-line-invert bg-night">
      <Measure>
        <div className="grid gap-12 py-20 sm:py-24 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <Mark />
              <span className="text-[17px] font-medium tracking-[-0.02em] text-canvas">Kisanly</span>
            </div>
            <p className="mt-6 max-w-xs text-[14px] leading-relaxed text-canvas/50">
              Market intelligence and shared transport for smallholder farms. Built on published
              government prices and constants you can check.
            </p>
          </div>

          {FOOTER.map((col) => (
            <div key={col.heading} className="lg:col-span-2">
              <h3 className="eyebrow text-canvas/40">{t(col.heading)}</h3>
              <ul className="mt-6 space-y-3.5">
                {col.links.map(([label, to]) => (
                  <li key={label}>
                    <Link
                      to={to}
                      className="text-[13.5px] text-canvas/65 transition-colors hover:text-canvas"
                    >
                      {t(label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <Rule invert />

        <div className="flex flex-col gap-3 py-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] text-canvas/40">
            Prices: {PRICE_SOURCE.label}, {PRICE_SOURCE.arrivalDate}. Districts: {DISTRICTS.join(', ')}.
          </p>
          <p className="text-[12px] text-canvas/40">Built for Smart India Hackathon.</p>
        </div>
      </Measure>
    </footer>
  )
}
