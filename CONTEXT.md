# Kisanly

A marketplace for Indian smallholder farmers. Kisanly does not help farmers grow crops; it helps them decide what to do with a crop they already have — what it is worth, which market leaves them the most, and how to move it without paying for a whole vehicle they cannot fill.

This file is a glossary and nothing else. No implementation details.

## The spine

**HarvestLot**:
A specific quantity of one crop, belonging to one farmer, expected to be harvested on a given date at a given pickup location. Every other record in Kisanly references a lot.
_Avoid_: crop entry, load, consignment, batch, produce

**Crop**:
A commodity type — Tomato, Onion, Wheat. A kind of thing, not an instance of a planting.
_Avoid_: produce, commodity (except when naming the Agmarknet source field)

**Perishability**:
A crop's inherent rate of quality loss under elapsed time and temperature. A property of the Crop, never of a lot.

## Money

**Net Realization**:
What the farmer actually keeps: Gross Revenue − Transport Cost − Loss Value. The single number Kisanly optimises for, and the reason it can recommend a mandi that is not the highest-priced.
_Avoid_: profit, net profit, earnings, take-home, returns

**Gross Revenue**:
Sale weight multiplied by the mandi's price for that crop, before any deduction.

**Spoilage**:
The physical fraction of a lot expected to be unsellable on arrival, as a percentage of weight.
_Avoid_: loss, wastage, damage

**Loss Value**:
The rupee value of the spoiled fraction. Spoilage is a percentage; Loss Value is money. Never call either one "loss" alone.
_Avoid_: loss, estimated loss, wastage

**Modal Price**:
The most commonly transacted price for a crop at a mandi on a given day, as published by Agmarknet in rupees per quintal. Every farmer-facing price is rupees per kilogram; the conversion happens once, at the data boundary, and never again.
_Avoid_: price, market price, rate

**Hire Rate**:
The published fixed charge and per-kilometre charge for a class of vehicle. It is the price of Dedicated Transport, not an estimate of one: transporters do not quote, so the published figure is what the farmer pays.
_Avoid_: tariff, standard price, quote

**Pool Rate**:
The published rupees per kilogram per kilometre charged for carrying a pooled lot its own distance. Only ever half of a pooled price — the Pickup Charge is the other half — so a figure quoted as "the pool rate" alone is always incomplete.
_Avoid_: pool price, tariff, per-kg rate, share price

**Pickup Charge**:
The flat sum a pooled farmer pays for a vehicle coming to their gate at all, independent of weight and distance. It exists because a vehicle costs something to turn out before it has moved a metre, and a rate that is purely per-kilometre-per-kilogram cannot recover that. Without it, how full a vehicle must be before it pays would depend on how far it happens to be going.
_Avoid_: booking fee, stop charge, base fare

**Break-even Fill**:
How full a pooled vehicle must be before the trip covers what it costs to run. A property of the tariff rather than of any one trip, and the same at every distance by construction.

## Markets

**Mandi**:
A physical APMC market with a location and daily prices.
_Avoid_: market, marketplace

**Candidate Mandi**:
One of the small set of mandis evaluated end to end for a given lot. Losing candidates are shown with their real computed figures, not hidden.

## Transport

**Transport Type**:
The farmer's choice between Dedicated Transport and Pool Transport, made before a request is published. It changes the price, who else is aboard, and how long the lot waits for departure.
_Avoid_: mode, service level, shipping option

**Dedicated Transport**:
One vehicle carrying one farmer's lot, direct from pickup to mandi. Priced as the whole vehicle at its Hire Rate, so the farmer pays the same whether the lot fills it or not.
_Avoid_: private, exclusive, full load, FTL

**Pool Transport**:
One vehicle carrying several farmers' lots to the same mandi, collected over a departure window. Each farmer is priced independently at the Pool Rate on their own weight and their own pickup-to-mandi distance. Nobody's price moves because somebody else joined, or failed to.
_Avoid_: shared transport, carpool, ride share, LTL

**Transport Request**:
A farmer publishing one lot for transporters: the lot, the destination mandi, the transport type, the pickup window, and the price the platform has already fixed. Nothing about it is negotiable — a transporter accepts it or leaves it.
_Avoid_: booking, order, job, demand, bid

**Lane**:
A transporter's declared service: a base place, a destination mandi, a vehicle, and a Collection Radius. Requests reach a transporter through a lane, never through a general broadcast to everybody.
_Avoid_: route, corridor, coverage, region, territory

**Collection Radius**:
How far from a lane's base the transporter will travel to collect a lot. A lane's reach, not a trip's tolerance.
_Avoid_: corridor, range, service area

**Trip**:
A vehicle committed to one lane's destination for one departure, carrying every request the transporter has accepted onto it. It begins when the transporter accepts the first request and gains members until it departs.
_Avoid_: shipment, delivery, journey, booking

**Trip Member**:
One farmer's lot riding on a trip, at the price fixed when their request was published.

## Retired vocabulary

These terms named a design Kisanly no longer has. Old code and old commits still use them; they must not come back.

**Quote**: transporters no longer offer prices. The platform fixes the price and the transporter accepts or declines. Superseded by Hire Rate and Pool Rate.

**Agreed Price**: there is no whole-vehicle price split across members. Each member is priced independently.

**Lead Farmer**: a trip belongs to the transporter, not to whoever booked it first. Nobody's permission is needed for another lot to board.

**Detour**: the extra distance to collect one lot is the transporter's cost, absorbed into the Pool Rate. It is never charged to a farmer.

**Join Request**: farmers no longer ask to board somebody else's trip. They publish a Transport Request and a transporter accepts it.

**Corridor**: replaced by Collection Radius, which measures from a lane's base rather than from a trip's route.

## Equipment

**Equipment Listing**:
One machine an owner has listed, with a location, an hourly rate and a condition.
_Avoid_: equipment, machine, asset, product

**Equipment Booking**:
A farmer's reserved block of hours on one listing. Always qualified — a bare "booking" is ambiguous between equipment and transport.
_Avoid_: booking, rental, hire

**Equipment Request**:
A farmer's stated need for a machine that no current listing satisfies. Requests are what Demand Alerts form around.
_Avoid_: enquiry, wanted ad

**Demand Alert**:
A notification to owners that several Equipment Requests for the same machine have clustered in one area and date range.

## People

**Account**:
Somebody registered on this device: a name, a phone number, a role and a village. There is no password. Every account shares one world, which is what lets a farmer's lot reach a transporter.
_Avoid_: user, profile, login

**Farmer**:
Creates HarvestLots, publishes Transport Requests, accepts Quotes, and asks to join other people's trips.

**Transporter**:
Owns a vehicle, quotes on requests, and runs trips.
_Avoid_: driver, carrier

**Equipment Owner**:
Publishes Equipment Listings. An FPO or CHC is an Equipment Owner holding several listings, not a separate kind of user.
_Avoid_: lessor, vendor, supplier

**Completed Trips**:
How many trips an account has finished. Verification is earned from this, never granted at signup.
_Avoid_: trust score, reputation

## Recommendation

**Match Score**:
A 0–100 figure explaining why one option ranked above another, always shown with the factors that produced it. Always qualified by what is being matched; scores for different things are not comparable.
_Avoid_: AI score, confidence, relevance, rating
