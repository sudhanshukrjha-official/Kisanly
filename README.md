# FarmApp

A marketplace for Indian smallholder farmers, built for Smart India Hackathon.

FarmApp ranks every mandi a farmer can reach by **Net Realization** — the published price, minus what the trip costs, minus what spoils on the way. Then it does the thing a small farmer actually needs: when somebody nearby has already booked a truck with room on it, FarmApp shows them that truck and lets them ask to be added.

The vocabulary is in [`CONTEXT.md`](./CONTEXT.md). The decisions behind the build are in [`docs/adr/`](./docs/adr) — [ADR 0005](./docs/adr/0005-the-app-starts-empty-and-pooling-is-asked-for.md) is the one that explains why the app opens empty.

## Running it

Open a terminal in VS Code (**Ctrl + `**, or Terminal → New Terminal) and run:

```bash
cd "C:\Users\SUDHANSHU KUMAR JHA\dev\farmapp"
npm install
npm run dev
```

Then open the URL it prints — normally <http://localhost:5173>.

### The other commands

```bash
npm run check         # typecheck, render every screen, then walk the whole marketplace flow
npm run flow          # just the end-to-end flow: register → publish → quote → accept → join → deliver
npm run scenarios     # every comparable crop: does the highest price also win on net?
npm run build         # production build
npm run preview       # serve the production build
npm run fetch:prices  # refresh the Agmarknet snapshot from data.gov.in
npm run fetch:tiles   # refresh the offline map tiles (only needed once)
```

`npm run check` is the one to run before showing anyone the app.

## The app starts empty

No farmers, no lots, no trucks, no machines. That is deliberate — see ADR 0005. Everything in the app is put there by somebody using it. The only things pre-loaded are true whether or not anyone signs up: mandi locations, crop perishability constants, vehicle hire rates, and the real Agmarknet price snapshot.

## The demo, in order

You need three accounts. They all live in the same browser and share one world, so you can switch between them from the bottom-left of the sidebar — or open two tabs side by side, which stay in step automatically.

**1. Register a farmer.** Ramesh, Niphad. Add a lot: 600 kg onion.

**2. Compare mandis.** Six mandis trading onion today, each evaluated end to end — its own route, its own spoilage — ranked on what he keeps. Transport is marked as an estimate, because nobody has quoted yet.

**3. Ask for transport.** Pick Pimpalgaon Baswant, publish the lot.

**4. Switch to a transporter.** Register Raj with a mini truck. He sees Ramesh's lot on the Open Lots board with a hire-rate reference of about ₹800. He quotes ₹900.

**5. Back to Ramesh.** The quote is on the lot. He accepts. A trip now exists — and 1.4 t of it is empty.

**6. Register a second farmer.** Sunita, Kasbe Sukene, 300 kg of onion. Open **Trucks Near Me**.

This is the screen the product is for. Raj's truck is there: where it is going, that it passes 12 km from her, that 1.4 t is free, what her share would be, and what the farmers already on board would save if she joined. She asks to be added.

**7. Both sides agree.** Raj sees the request on the trip; so does Ramesh. Neither can add her alone — the transporter owns the capacity, the lead farmer owns the trip.

**8. Watch the money move.** The moment the second approval lands:

| | Before | After |
|---|---|---|
| Ramesh (600 kg) | ₹902 | **₹601** |
| Sunita (300 kg) | ₹686 alone | **₹672** |

Ramesh's bill fell by a third for doing nothing except saying yes. Sunita pays a ₹301 weight-share of the agreed price plus ₹371 for the detour to collect her — her detour, her bill, never spread onto Ramesh.

**9. Deliver.** Raj advances the trip. Both lots are marked delivered and both farmers see what sharing saved them.

### The other moment worth showing

On **Compare Mandis**, switch the crop to **Tomato**. Bhusaval pays the highest tomato price today at ₹12.00/kg. Chh. Sambhajinagar pays ₹11.00/kg and nets about **₹1,760 more** on a 650 kg lot, because Bhusaval is far enough that transport and ~7% spoilage eat the difference.

Being straight about it: on 16 of 18 scenarios today the highest price *also* wins on net. `npm run scenarios` prints the table. The tool earns its keep on the other two — the perishable crop with a distant price leader.

## What is real and what is not

**Real**
- Mandi prices — Government of India Agmarknet feed via data.gov.in, committed as a dated snapshot ([ADR 0003](./docs/adr/0003-mandi-prices-ship-as-a-dated-snapshot.md)). Published in ₹/quintal, converted once at ingestion.
- Mandi and village coordinates, and the basemap: OpenStreetMap tiles committed to the repo (z7–z12, 4.3 MB), so the map works with the network unplugged.
- Every calculation: route optimisation, the spoilage model, mandi ranking, detour costing, cost splitting, equipment matching.
- Perishability constants anchored to published post-harvest loss studies, with the app marking which figures are published (tomato 11.6%, wheat 4.17% — NABCONS 2022) and which sit inside the 5–15% band the Ministry reported to Parliament in August 2024.

**Not real, and the interface says so**
- Trip progress is advanced by the transporter pressing a button. There is no GPS feed and the app never implies one.

**Not pre-loaded at all**
- Farmers, lots, transporters, vehicles, machines. You create them.

## How it is built

React 18, TypeScript, Vite, Tailwind v4, MapLibre, Recharts. No backend and no database — state lives in the browser behind a `services/` layer whose functions are already async and already return API-shaped payloads, so swapping in a real server is mechanical ([ADR 0002](./docs/adr/0002-no-server-client-side-service-layer.md)).

```
src/
  types/domain.ts     the vocabulary from CONTEXT.md, in code
  data/               crops, geography, vehicle classes, the price snapshot
  engine/             geo, spoilage, recommend, trip, equipment
  services/           accounts, farm, transport, equipment — the async seam
  pages/              one file per screen
  components/         ui primitives, the lazy-loaded map
scripts/              snapshot fetch, tile fetch, and the three checks
```

Two files carry the ideas:

[`src/engine/recommend.ts`](./src/engine/recommend.ts) — transport cost depends on the route, the route depends on the destination mandi, spoilage depends on the route. The loop has no entry point, so every candidate is evaluated end to end rather than approximated ([ADR 0001](./docs/adr/0001-evaluate-each-candidate-mandi-end-to-end.md)).

[`src/engine/trip.ts`](./src/engine/trip.ts) — how a bill is split when a truck is shared, and why the detour is billed separately. Getting this wrong is easy and expensive: an early build spread the detour across everyone, which made the lead farmer's bill go *up* when somebody joined. `npm run flow` catches exactly that.
