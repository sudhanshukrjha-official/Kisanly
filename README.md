# Kisanly

A marketplace for Indian smallholder farmers, built for Smart India Hackathon.

Kisanly ranks every mandi a farmer can reach by **Net Realization** — the published price, minus what the trip costs, minus what spoils on the way. The farmer chooses how the lot moves before anything else, because that choice changes all three numbers: a **dedicated** vehicle leaves today and is priced whole, while a **pooled** one is priced on the farmer's own weight over their own distance and waits a day or three for other lots going the same way.

Transporters do not haggle. They declare the lanes they run, see the requests going their way at the price already fixed, and accept or leave them.

The vocabulary is in [`CONTEXT.md`](./CONTEXT.md). The decisions are in [`docs/adr/`](./docs/adr) — the three that shaped the current design are [0006](./docs/adr/0006-the-platform-fixes-the-price.md) (the platform fixes the price), [0007](./docs/adr/0007-pool-is-priced-per-farmer-not-per-route.md) (pool is priced per farmer) and [0008](./docs/adr/0008-the-wait-is-part-of-the-loss.md) (the wait is part of the loss).

## Running it

```bash
cd "C:\Users\SUDHANSHU KUMAR JHA\dev\farmapp"
npm install
npm run dev
```

Then open the URL it prints — normally <http://localhost:5173>.

### The other commands

```bash
npm run check         # typecheck, render every screen, click through it, then walk the whole flow
npm run browser       # drive the real app in real Chrome and screenshot it (dev server must be up)
npm run flow          # the end-to-end flow: publish → declare a lane → accept → fill → depart → deliver
npm run scenarios     # every comparable crop: does the highest price also win on net?
npm run build         # production build
npm run preview       # serve the production build
npm run fetch:prices  # refresh the Agmarknet snapshot from data.gov.in
npm run fetch:tiles   # refresh the offline map tiles (only needed once)
```

`npm run check` is the one to run before showing anyone the app. `npm run browser` needs the dev server running and uses the Chrome already installed on the machine; it writes `browser-check.png`, `browser-check-map.png` and `browser-check-mobile.png` so you can see what it saw, including the phone layout.

### Google Maps (optional)

Copy `.env.example` to `.env.local` and put a key in `VITE_GOOGLE_MAPS_API_KEY`. With a key, the app uses Google basemaps and fills a cache of measured road distances. With no key it uses the MapLibre basemap on committed tiles and the geometric distance estimate — both work with the network unplugged, and the fallback is the original map rather than a degraded one.

Restrict the key by HTTP referrer in the Google console. A client-only build has no server to hide it behind, so it is visible to anyone who opens the bundle. `.env.local` is gitignored; do not commit a key.

## The app starts empty

No farmers, no lots, no trucks, no machines. That is deliberate — see [ADR 0005](./docs/adr/0005-the-app-starts-empty-and-pooling-is-asked-for.md). Everything in the app is put there by somebody using it. The only things pre-loaded are true whether or not anyone signs up: mandi locations, crop perishability constants, vehicle hire rates, the Pool Rate, and the real Agmarknet price snapshot.

## The demo, in order

Two accounts, both in the same browser sharing one world. Switch between them from the bottom-left of the sidebar, or open two tabs — they stay in step automatically.

**1. Register a farmer.** Ramesh, Niphad. Add a lot: 400 kg onion.

**2. Send to market.** Pick how long he will wait, then look at the two prices. Pimpalgaon Baswant is 20.5 km away:

| | Transport | Spoilage | **He keeps** |
|---|---|---|---|
| Dedicated, leaves today | ₹802 | 0.9% | ₹15,841 |
| Pooled, leaves within 2 days | **₹449** | 1.9% | **₹16,031** |

Onion barely notices two days, so pooling wins by ₹190. Both prices are shown either way — the app never hides the one it is not recommending.

A pooled price has two parts: **₹125** for the vehicle coming to your gate at all, plus **₹0.0395 per kg per km** for the distance. That is not decoration — see *Why the tariff has two parts* below.

**3. Watch the crossover.** Change the quantity and the answer changes with it, because dedicated buys the whole vehicle and pool buys space on one:

| Lot | Dedicated | Pooled |
|---|---|---|
| 300 kg | ₹802 | **₹368** |
| 600 kg | ₹802 | **₹611** |
| 900 kg | **₹802** | ₹855 |

Above 835 kg on this route, a farmer paying for pooled space may as well own the vehicle. Pool is not a discount; it is the option for a lot too small to fill a truck.

**4. Now try tomato.** 700 kg, three days. This is the case the whole model exists for:

| | Transport | Spoilage | **Keeps** |
|---|---|---|---|
| Pooled | ₹4,642 | 13.4% | ₹2,027 |
| Dedicated | ₹3,948 | 7.3% | **₹3,186** |

Dedicated wins by ₹1,159. Three days of waiting takes 13.4% of a tomato lot against 7.3% for a run that leaves today, and on a 700 kg lot heading a long way the pooled price is not even cheaper — pool is linear in distance while a hire rate is mostly fixed. Pool's per-kilometre pricing also pulls its recommended *mandi* toward nearer markets, so the two types do not always name the same one. A screen that ranked mandis once and then offered a transport type would have shown the wrong ranking for whichever the farmer picked.

`npm run scenarios` runs this across every crop trading today, at two lot sizes. At 250 kg every crop is better pooled; at 650 kg almost none are. That regime change is the model working, not a bug — and it is why the transport type is the first thing the farmer chooses.

**5. Publish it.** Pick a mandi, pick a type, send it. The price on the request is final.

**6. Switch to a transporter.** Register Vikram with a mini truck. Nothing reaches him yet — requests arrive through a **lane**, so declare one: base Niphad, destination Pimpalgaon Baswant, collects within 20 km.

**7. Requests.** Ramesh's lot is there, with the arithmetic Vikram actually decides on: what the trip earns, what the vehicle costs to run that route, how full it is, and where break-even sits on the bar. A single 400 kg lot does not clear the cost of turning a truck out, which is exactly why he waits.

**8. Fill it.** Register a second farmer nearby and publish another pooled lot. Vikram sees what accepting does to the margin — and, if her window is shorter than Ramesh's, a warning that taking her pulls his departure forward and costs him the days he would have spent filling the rest of the vehicle.

The thing to point at: **Ramesh's price does not move.** It did not fall when she joined and it would not have risen if nobody had. Each farmer pays their own weight over their own distance, and the gap between that and the route cost is the transporter's — along with the risk.

**9. Advance the demo clock** (bottom-left, and labelled as a demo control). At the departure deadline the trip leaves, loaded or not. Deliver it, and the farmer can record what they actually sold for — which is the only thing that ever checks a recommendation against reality.

## Why the tariff has two parts

The first version of this priced pooling on a single rupees-per-kilogram-per-kilometre rate, and it quietly did not work for transporters.

A vehicle costs a fixed sum to turn out plus a running cost per kilometre. Revenue on a pure per-kilometre rate scales with distance; cost does not, because the turnout is there whether the trip is 15 km or 80 km. Calibrated to break even at 55% full over 40 km, the same rate needed **75%** of the vehicle full on a 15 km run and only **49%** on an 80 km one — so short lanes, which is exactly where smallholder pooling matters most, were close to unservable.

Splitting the tariff fixes it. The **Pickup Charge** recovers the turnout, the **Pool Rate** recovers the running cost, and break-even fill comes out at **55% at every distance** — the distance term cancels. `npm run flow` asserts that directly, across 15 to 80 km.

Farmers are not paying for the fix. Small lots pay a little more, larger ones pay less, and the weight at which dedicated becomes the better buy moves *up*:

| 20.5 km run | Single rate | Two-part tariff |
|---|---|---|
| 200 kg | ₹208 | ₹287 |
| 600 kg | ₹625 | ₹611 |
| 900 kg | ₹938 | ₹855 |

Pooled prices land between ₹0.95 and ₹2.20 per kilogram, which is the band shared transport actually trades in. See [ADR 0007](./docs/adr/0007-pool-is-priced-per-farmer-not-per-route.md).

The transporter side has a second protection: a request whose fixed fare is below what *their* vehicle costs to run the route never reaches the accept button. A dedicated hire is priced for the smallest vehicle that fits the lot, so a mini truck offered a 500 kg dedicated load would be paid ₹802 to run a ₹1,136 route. Those are listed separately with the reason, rather than sitting in the feed looking like work.

## What is real and what is not

**Real**
- Mandi prices — Government of India Agmarknet feed via data.gov.in, committed as a dated snapshot ([ADR 0003](./docs/adr/0003-mandi-prices-ship-as-a-dated-snapshot.md)). Published in ₹/quintal, converted once at ingestion.
- Mandi and village coordinates, and the basemap: OpenStreetMap tiles committed to the repo at z7–z12, so the map works with the network unplugged. Google basemaps and measured road distances when a key is configured.
- Every calculation: route optimisation, the spoilage model, mandi ranking, pool and dedicated pricing, trip economics, equipment matching.
- Perishability constants anchored to published post-harvest loss studies, with the app marking which figures are published (tomato 11.6%, wheat 4.17% — NABCONS 2022) and which sit inside the 5–15% band the Ministry reported to Parliament in August 2024.

**Modelled, and the interface says so**
- The **Pool Rate** is derived from vehicle-class economics at an assumed break-even fill, not observed from a market. The derivation is executable, in `src/data/vehicles.ts`.
- The **holding rate** — what an hour of waiting costs a crop — is attributed from published whole-chain losses, not measured. It decides the pool-versus-dedicated crossover, so it is the first thing that should be checked against real sale data ([ADR 0008](./docs/adr/0008-the-wait-is-part-of-the-loss.md)).
- Trip progress is advanced by the transporter pressing a button. There is no GPS feed and the app never implies one.
- The demo clock moves time forward. It is visible and labelled; a hidden offset would make every date on screen a quiet lie.

**Not pre-loaded at all**
- Farmers, lots, transporters, lanes, vehicles, machines. You create them.

## How it is built

React 18, TypeScript, Vite, Tailwind v4, MapLibre, Recharts. Mobile-first: both users are standing in a field or sitting in a cab. No backend and no database — state lives in the browser behind a `services/` layer whose functions are already async and already return API-shaped payloads, so swapping in a real server is mechanical ([ADR 0002](./docs/adr/0002-no-server-client-side-service-layer.md)).

```
src/
  types/domain.ts     the vocabulary from CONTEXT.md, in code
  data/               crops, geography, vehicle classes, the Pool Rate, the price snapshot
  engine/             geo, distance-cache, pricing, spoilage, recommend, trip, equipment
  services/           accounts, farm, transport, equipment — the async seam
  pages/              one file per screen
  components/         ui primitives, the lazy-loaded maps
scripts/              snapshot fetch, tile fetch, and the four checks
```

Three files carry the ideas:

[`src/engine/pricing.ts`](./src/engine/pricing.ts) — both prices, computed before anybody has been asked. Dedicated is flat in weight because it buys the vehicle; pool is linear in weight because it buys space on one. They cross, and the crossover is reported rather than hidden.

[`src/engine/recommend.ts`](./src/engine/recommend.ts) — transport cost depends on the route, the route depends on the destination mandi, spoilage depends on the route *and* on how long the lot waits for its vehicle. The loop has no entry point, so every candidate is evaluated end to end rather than approximated ([ADR 0001](./docs/adr/0001-evaluate-each-candidate-mandi-end-to-end.md)).

[`src/engine/trip.ts`](./src/engine/trip.ts) — what a vehicle carries, what the route costs, and when it has to leave. There is no bill-splitting here and there never should be again: a member's price is fixed when they publish, so the only arithmetic left is the transporter's margin and their risk. `npm run flow` asserts that a farmer's price does not move when somebody else boards.
