import { Link } from 'react-router-dom'
import { ArrowRight, Boxes, Brain, Sprout, Truck } from 'lucide-react'
import { Button, Card, Provenance } from '@/components/ui'
import { PRICE_SOURCE } from '@/data/prices'
import { MANDIS } from '@/data/geography'
import { priceAt } from '@/data/prices'
import { rupees } from '@/lib/utils'

/**
 * The claim on this page has to be one the product can actually keep, so the
 * price spread quoted in the hero is read from the same snapshot the
 * recommendation engine uses. If the data changes, the pitch changes with it.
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

export function Landing() {
  const spread = onionSpread()

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest">
            <Sprout size={16} className="text-white" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight">FarmApp</span>
        </div>
        <Link to="/signin">
          <Button size="sm" variant="secondary">
            Open the demo
          </Button>
        </Link>
      </header>

      <section className="mx-auto max-w-6xl px-5 pt-10 pb-14 sm:px-8 sm:pt-16">
        <p className="text-[12.5px] font-medium tracking-wide text-leaf uppercase">
          Nashik district · Kharip onion
        </p>
        <h1 className="mt-3 max-w-3xl text-[38px] leading-[1.08] font-semibold tracking-tight text-ink sm:text-[52px]">
          The board price is not what you keep.
        </h1>
        <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-ink-soft sm:text-[17px]">
          FarmApp ranks every mandi a farmer can reach by what they actually keep — the published
          price, minus what the trip costs, minus what spoils on the way. It pools loads with
          neighbours so a small lot travels at a big lot&rsquo;s rate, and it finds the machinery to
          get the crop out of the ground.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/signin">
            <Button size="lg">
              Start as a farmer
              <ArrowRight size={17} />
            </Button>
          </Link>
          <Link to="/signin">
            <Button size="lg" variant="secondary">
              See the other roles
            </Button>
          </Link>
        </div>

        {spread ? (
          <Card className="mt-12 overflow-hidden">
            <div className="grid gap-px bg-line sm:grid-cols-3">
              <div className="bg-surface px-6 py-6">
                <div className="text-[12px] font-medium tracking-wide text-ink-faint uppercase">
                  Highest today
                </div>
                <div className="tnum mt-2 text-[30px] leading-none font-semibold text-ink">
                  {rupees(spread.high.price.pricePerKg, { decimals: true })}
                  <span className="text-[15px] font-normal text-ink-soft">/kg</span>
                </div>
                <div className="mt-1.5 text-[13px] text-ink-soft">{spread.high.mandi.label}</div>
              </div>
              <div className="bg-surface px-6 py-6">
                <div className="text-[12px] font-medium tracking-wide text-ink-faint uppercase">
                  Lowest today
                </div>
                <div className="tnum mt-2 text-[30px] leading-none font-semibold text-ink">
                  {rupees(spread.low.price.pricePerKg, { decimals: true })}
                  <span className="text-[15px] font-normal text-ink-soft">/kg</span>
                </div>
                <div className="mt-1.5 text-[13px] text-ink-soft">{spread.low.mandi.label}</div>
              </div>
              <div className="bg-leaf-soft px-6 py-6">
                <div className="text-[12px] font-medium tracking-wide text-forest/70 uppercase">
                  Spread across one district
                </div>
                <div className="tnum mt-2 text-[30px] leading-none font-semibold text-forest">
                  {rupees(spread.high.price.pricePerKg - spread.low.price.pricePerKg, {
                    decimals: true,
                  })}
                  <span className="text-[15px] font-normal text-forest/70">/kg</span>
                </div>
                <div className="mt-1.5 text-[13px] text-forest/80">
                  On 650 kg, that is{' '}
                  {rupees((spread.high.price.pricePerKg - spread.low.price.pricePerKg) * 650)}
                </div>
              </div>
            </div>
            <div className="border-t border-line px-6 py-3">
              <Provenance>
                Live figures from {PRICE_SOURCE.label}, arrival date {PRICE_SOURCE.arrivalDate}.
                Published in ₹ per quintal and converted once, at ingestion.
              </Provenance>
            </div>
          </Card>
        ) : null}
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-px bg-line px-0 sm:grid-cols-3">
          <Pillar
            icon={Truck}
            title="Smart Transport"
            body="Pools your lot with nearby farmers heading out in the same window, orders the pickups, and prices the trip against every mandi that is trading your crop today."
          />
          <Pillar
            icon={Boxes}
            title="Equipment Sharing"
            body="Hyperlocal machinery matched on distance, availability, price, rating and condition — plus demand pooling, so four farmers who each need three hours book one machine for a day."
          />
          <Pillar
            icon={Brain}
            title="One decision, not five"
            body="Crop, spoilage, machinery, transport and market are one calculation. Change the harvest hour and the recommended mandi can change with it."
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <h2 className="text-[24px] font-semibold tracking-tight">How the recommendation is made</h2>
        <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">
          Transport cost depends on who you pool with and the route taken. The route depends on which
          mandi you are going to. Spoilage depends on how long the route takes. None of them can be
          worked out first — so FarmApp evaluates every candidate mandi end to end and ranks the
          finished results.
        </p>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Pool', 'Find farmers within 18 km whose pickup window overlaps yours and whose lots fit the vehicle.'],
            ['Route', 'Order the pickups, run to the mandi, and cost the distance and the diesel.'],
            ['Spoil', 'Apply the crop’s perishability to the hours and the temperature that route implies.'],
            ['Rank', 'Revenue minus transport minus loss. The winner is whatever survives that subtraction.'],
          ].map(([title, body], i) => (
            <li key={title} className="card px-5 py-5">
              <div className="tnum text-[12px] font-semibold text-leaf">0{i + 1}</div>
              <div className="mt-1.5 text-[15px] font-semibold text-ink">{title}</div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="border-t border-line px-5 py-8 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <Provenance>
            Prototype built for Smart India Hackathon. Mandi prices are real and sourced from
            data.gov.in; the farmer population, vehicles and equipment listings are generated demo
            data and are labelled as such throughout. Live tracking is simulated.
          </Provenance>
        </div>
      </footer>
    </div>
  )
}

function Pillar({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof Truck
  title: string
  body: string
}) {
  return (
    <div className="bg-surface px-6 py-8">
      <Icon size={20} className="text-leaf" />
      <h3 className="mt-3 text-[16px] font-semibold tracking-tight">{title}</h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">{body}</p>
    </div>
  )
}
