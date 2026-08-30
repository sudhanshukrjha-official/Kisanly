# The app starts empty, and pooling is asked for rather than computed

> **Partly superseded.** The first half of this decision stands: the app still starts empty, and everything in it was put there by somebody. The pooling mechanism described below — quote, negotiate, accept, then ask to join somebody else's trip — was replaced by ADR 0006 (the platform fixes the price) and ADR 0007 (pool is priced per farmer). The text is kept unedited because it correctly records a design that was real, and the reasoning for starting empty is unchanged.

Kisanly ships with no farmers, no lots, no vehicles and no equipment. Anyone using it registers an account — a name, a phone number, a role and a village — and everything in the app after that was put there by somebody. The only pre-loaded data is reference data that is true whether or not anyone signs up: mandi locations, crop perishability constants, vehicle hire rates, and the Agmarknet price snapshot.

This replaces an earlier design in which the app opened with 240 generated farmers and ~190 synthetic transport requests, and an engine that pooled a lot with computed neighbours automatically. That version demonstrated well and described nothing real: the "neighbours" a farmer pooled with did not exist, so the saving shown to them was fiction dressed as arithmetic.

## What replaces it

Sharing a vehicle is now a thing people ask each other for, in the order it happens on the ground:

1. A farmer publishes a lot. Every transporter sees it.
2. A transporter quotes a price. The farmer accepts or declines — this is the price verification step, and it is a negotiation, not a tariff.
3. Accepting creates a **Trip**, and the trip's spare capacity becomes public.
4. Any farmer whose pickup is near that trip's route sees it: where it is going, how much room is left, how far off its line they are, and what a share would cost them.
5. They ask to join. Both the **transporter**, who owns the capacity, and the **lead farmer**, whose trip it is and whose day the detour comes out of, have to agree.

## Consequences

**A new user sees an empty app, and that is the honest state.** Every screen therefore needs an empty state that explains what to add, because the first run is now the common case rather than an edge case.

**Cost splitting has two parts that must stay separate.** The agreed price is split across everyone on board by weight, and falls as people join. The detour to collect a particular farmer is charged to that farmer alone, at the vehicle's running rate rather than the average implied by the quote — the average includes the fixed charge for turning the vehicle out, which has already been paid once. Splitting the detour across everybody would mean the farmer who booked the truck pays *more* because somebody else asked to be collected, which inverts the deal being offered. An early build did exactly that and it was caught by `npm run flow`.

**A share that costs more than hiring your own vehicle is never offered.** A detour long enough to wipe out the saving is not a deal, so those trips are filtered out rather than presented with a bad number attached.

**Demonstrating it needs two accounts.** One browser holds one shared world, so the farmer, the transporter and the second farmer are three accounts on the same device, switched between — or two tabs side by side, which stay in step through the storage event. Genuinely separate devices would need the server that ADR 0002 declined to build.
