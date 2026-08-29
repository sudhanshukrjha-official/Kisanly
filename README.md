# FarmApp

A decision platform for Indian smallholder farmers, built for Smart India Hackathon.

FarmApp ranks every mandi a farmer can reach by **Net Realization** — the published price, minus what the trip costs, minus what spoils on the way — and pools loads with neighbouring farmers so a small lot travels at a large lot's rate. Machinery sharing works the same way: real matching over a real pool, with demand pooling when several farmers need the same machine in the same week.

The domain vocabulary is in [`CONTEXT.md`](./CONTEXT.md). The decisions that shaped the build, and the things deliberately left out, are in [`docs/adr/`](./docs/adr).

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
npm run build         # production build
npm run preview       # serve the production build locally
npm run check         # typecheck, then render every screen and fail on a crash
npm run smoke         # run the recommendation chain in the terminal and print the ranking
npm run scenarios     # every comparable crop: does the highest price also win on net?
npm run fetch:prices  # refresh the Agmarknet snapshot from data.gov.in
npm run fetch:tiles   # refresh the offline map tiles (only needed once)
```

`npm run check` is the one to run before showing the app to anyone: it renders all twelve screens and fails on a crash or an empty page.

## The demo path

1. **Landing** — today's real onion spread across Nashik district, straight from the snapshot.
2. **Sign in** — pick Farmer. No password; there is no server to authenticate against.
3. **Dashboard** — the recommendation, with the arithmetic that produced it.
4. **Smart Transport** — the flagship screen. Change the **crop**, the **quantity** or the **dispatch hour** and watch the pooling partners, the route, the spoilage and the recommended mandi all move. Nothing here is staged.
5. **Confirm booking → Live Tracking** — advance the shipment to delivery and the profit report appears.
6. **Equipment Sharing** — matching with all six weighted factors shown, a demand alert clustered from open requests, and a group booking on the machine's detail page.
7. **Switch role** (bottom-left) to see the transporter's jobs board and the owner's utilisation, then the admin map.

### The moment to show a judge

On the Smart Transport screen, switch the crop from **Onion** to **Tomato**.

Bhusaval pays the highest tomato price today at ₹12.00/kg. Chh. Sambhajinagar pays ₹11.00/kg — and nets about **₹709 more** on a 650 kg lot, because Bhusaval is far enough away that the transport and roughly 10% spoilage eat the difference. That is the entire product argument, on government data, computed live.

Being straight about it: on eight of the nine comparable crops today, the highest price *also* wins on net. `npm run scenarios` prints the whole table. The tool earns its keep on the ninth — the perishable crop with a distant price leader — which is exactly where a farmer stands to lose the most.

## What is real and what is not

**Real**
- Mandi prices — Government of India Agmarknet feed via data.gov.in, committed as a dated snapshot (see [ADR 0003](./docs/adr/0003-mandi-prices-ship-as-a-dated-snapshot.md)). Published in ₹/quintal and converted once, at ingestion.
- Mandi and village coordinates, and the basemap (OpenStreetMap tiles committed to the repo, so the map works with the network unplugged).
- Every calculation: load aggregation, route optimisation, the spoilage model, mandi ranking, and both match scores.
- The perishability constants are anchored to published post-harvest loss studies, and the app marks which figures are published (tomato 11.6%, wheat 4.17% — NABCONS 2022) and which are placed inside the 5–15% band the Ministry reported to Parliament in August 2024.

**Generated demo data, labelled as such in the interface**
- The 240 farmers, their fields, and the ~190 open transport requests that pooling searches.
- Vehicles, transporters, equipment listings, owners, ratings and trust scores.

**Simulated, and the interface says so**
- Live tracking. There is no GPS feed; a button advances the shipment so the flow can be shown end to end.
- The two return-load examples on the transporter board.

## How it is built

React 18, TypeScript, Vite, Tailwind v4, MapLibre, Recharts. No backend and no database — state lives in the browser behind a `services/` layer whose functions are already async and already return API-shaped payloads, so swapping in a real server is mechanical ([ADR 0002](./docs/adr/0002-no-server-client-side-service-layer.md)).

```
src/
  types/domain.ts     the vocabulary from CONTEXT.md, in code
  data/               crops, geography, the price snapshot, the seeded world
  engine/             geo, aggregation, spoilage, recommend, equipment
  services/           the async seam a real API would slot into
  pages/              one file per screen
  components/         ui primitives, the lazy-loaded map
scripts/              snapshot fetch, tile fetch, and the three checks
```

The interesting file is [`src/engine/recommend.ts`](./src/engine/recommend.ts). Transport cost depends on the pool and the route; the route depends on the destination mandi; spoilage depends on the route. The loop has no entry point, so rather than approximate, every candidate mandi is evaluated end to end and the finished results are ranked — about 11 ms for six candidates. That is [ADR 0001](./docs/adr/0001-evaluate-each-candidate-mandi-end-to-end.md), and it is why every number in the comparison table was computed for the row it sits in.
