# Pool is priced per farmer, not per route

Each farmer on a pooled trip pays the published Pool Rate multiplied by their own weight and their own pickup-to-mandi distance. Nobody's price moves because somebody else joined, or failed to. The transporter accumulates requests on a Lane until the trip departs and carries the difference between what they collected and what the trip cost.

This replaces the route-derived split in ADR 0005, where a whole-vehicle Agreed Price was divided by weight and each farmer additionally paid for the Detour that collected them. That model priced a trip correctly but could only do it once the trip existed, so a farmer could not be told what pooling would cost them before committing to it. Since ADR 0006 requires the price to be on the request at publication, the price cannot depend on who else turns up. `Lead Farmer`, `Agreed Price`, `Detour` and `Join Request` are retired with it: with no shared bill there is nobody whose trip it is, and no permission to ask.

## Pool is not a discount

The rates make this concrete. On a 40 km route a tempo is a flat 350 + 22/km = 1230 whether it carries 150 kg or 850 kg. Pooled, the same lots pay a 125 pickup charge plus 0.0395 per kg per km: 150 kg pools for 362 and 600 kg for 1072, but 700 kg is the break-even and above it a farmer is paying for space they may as well own.

Pool exists because a smallholder's 200 kg cannot fill a vehicle, not because sharing is cheaper. Above roughly two-thirds of a vehicle, dedicated wins outright and the interface says so, showing both prices side by side with the cheaper one marked. Capping pool at the dedicated price was rejected: it would be the platform quietly absorbing the difference to protect a claim, and it would hide the one thing the screen usefully teaches.

## The tariff has two parts

A first version priced pooling on a single rupees-per-kilogram-per-kilometre rate. That cannot work, and the reason is worth recording because the rate looked perfectly reasonable at the distance it was calibrated for.

A vehicle costs a fixed sum to turn out plus a running cost per kilometre. Revenue on a pure per-kilometre rate scales with distance; cost does not, because the turnout charge is there whether the trip is 15 km or 80 km. Calibrated to break even at 55% full over 40 km, the same rate needed **75%** of the vehicle full on a 15 km run and only **49%** on an 80 km one. The transporter carries the fill risk, and under a single rate that risk swung with a distance they had not chosen — short lanes were close to unservable, which is exactly where smallholder pooling is most needed.

So a pooled price is a **Pickup Charge** plus the **Pool Rate** on weight and distance. The pickup charge recovers the turnout, divided across the number of lots a pooled trip is expected to carry; the rate recovers the running cost. Break-even fill then comes out at 55% at every distance — the distance term cancels — which is the difference between a risk a transporter can price into a decision and one they can only be unlucky with.

Farmers are not worse off for it. Small lots pay a little more (200 kg over 20 km goes from ₹208 to ₹287) and larger ones pay less (900 kg goes from ₹938 to ₹853), while the weight at which dedicated becomes the better buy moves *up*. Pooled prices land between ₹0.95 and ₹2.20 per kilogram, which is the band shared transport actually trades in.

## Consequences

The transporter carries the fill risk alone. Under ADR 0006 they cannot price around it, so the interface owes them the trip's running economics at the moment they accept — revenue committed, cost at the deadline, capacity left, and whether accepting tightens the departure date, since a trip departs by the earliest window end among its members. A transporter who cannot see that is guessing at a risk the platform handed them.

Both parts of the tariff ship as committed reference data alongside the Hire Rates, derived from vehicle-class economics at an assumed break-even fill and an assumed number of lots per pooled trip. That second assumption is the softer of the two: it is a judgement about how people use the thing rather than an arithmetic consequence, and it is the number to revisit first if pooled trips settle at a different size than expected. Rates observed from completed trips are displayed beside it and labelled, never blended into a quoted price: a figure that moves for reasons the farmer cannot see is worse than a stale one, and on the first few trips it would be noise.
