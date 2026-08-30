# The wait is part of the loss

A pooled lot ages before it moves. Spoilage is therefore assessed over the whole span from harvest to arrival — the days a lot waits for its trip to fill, then the hours it spends in transit — and the waiting hours are charged at their own rate, not the transit rate.

The distinction is not cosmetic. Tomato's published transit figure is 0.85% per hour, which carries vibration, compression and repeated handling. Applied to a three-day wait it produces 61% spoilage and the model clamps at its 60% ceiling, which would make pooling arithmetically impossible for anything perishable. Real farmers really do pool tomatoes, so the model would be wrong, not the practice: crates in shade on the farm degrade more slowly than crates on a truck.

The holding rate is attributed, not published. `spoilage.ts` already attributes `TRANSPORT_SHARE_OF_CHAIN_LOSS = 0.3` of a crop's published annual chain loss to the transport leg; the holding leg is attributed 0.2 of the same chain loss over a nominal 24-hour hold, against the transport leg's nominal 3 hours. A waiting hour therefore costs about a twelfth of a travelling hour. Both shares are flagged as attributed wherever they surface, which is the standard `crops.ts` sets: the difference between a published figure and a placed one is always marked.

## What this decides about the product

An earlier draft of this decision concluded that pool is for storable crops and dedicated is for perishables. That was based on an illustrative holding rate of a quarter of the transit rate. Deriving it properly gives a twelfth, and the conclusion does not survive the real number. What the arithmetic actually says, at ₹12/kg tomato over a 40 km run:

| Lot | Transport saved | Spoilage added (3 days) | Verdict |
|---|---|---|---|
| 200 kg tomato | ₹823 | ₹145 | pool, comfortably |
| 300 kg tomato | ₹620 | ₹217 | pool |
| 600 kg tomato | ₹10 | ₹435 | dedicated |
| 600 kg onion | ₹10 | ₹131 | dedicated |

**The first factor is the lot's distance from the crossover weight, not the crop.** Pool's saving collapses as a lot approaches the weight at which it would fill a vehicle anyway — at 600 kg on a tempo route the saving is ₹10, and at that point any wait at all decides the question, for onion as surely as for tomato. Perishability is the second factor: it sets how fast the wait consumes the saving, and tomato consumes it about three times faster than onion.

The product consequence is unchanged even though the reasoning is. No farmer can see any of this from a transport price, which is why the transport-type screen compares Net Realization and not cost. A screen ranking on transport price alone would recommend pool to a 600 kg tomato grower and cost them ₹424.

## Consequences

The pickup window acquires a price. A farmer setting a longer window is selling patience for cheaper transport, and the app shows what each extra day costs their crop in rupees rather than capping the window by perishability — a cap would override a farmer who has a reason we do not model, such as a buyer expecting them on Thursday.

Every Candidate Mandi must now be evaluated under a chosen transport type, because the ranking genuinely changes: the Pool Rate is linear in distance while a Hire Rate is mostly fixed, so pooling pulls the recommendation toward nearer mandis. This multiplies the end-to-end evaluation ADR 0001 already commits to, which is affordable only because the candidate set stays small.

Because the holding share is attributed rather than measured, the crossover it produces is a modelled figure and the interface should not present it as a measured one. If actual sale data ever accumulates from completed trips, it is the first thing that should be checked against reality.
