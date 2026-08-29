# FarmApp

A marketplace for Indian smallholder farmers. FarmApp does not help farmers grow crops; it helps them decide what to do with a crop they already have — what it is worth, which market leaves them the most, and how to move it without paying for a whole vehicle they cannot fill.

This file is a glossary and nothing else. No implementation details.

## The spine

**HarvestLot**:
A specific quantity of one crop, belonging to one farmer, expected to be harvested on a given date at a given pickup location. Every other record in FarmApp references a lot.
_Avoid_: crop entry, load, consignment, batch, produce

**Crop**:
A commodity type — Tomato, Onion, Wheat. A kind of thing, not an instance of a planting.
_Avoid_: produce, commodity (except when naming the Agmarknet source field)

**Perishability**:
A crop's inherent rate of quality loss under elapsed time and temperature. A property of the Crop, never of a lot.

## Money

**Net Realization**:
What the farmer actually keeps: Gross Revenue − Transport Cost − Loss Value. The single number FarmApp optimises for, and the reason it can recommend a mandi that is not the highest-priced.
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
The published per-kilometre and fixed charge for a class of vehicle. Used to estimate transport before any transporter has quoted, and labelled as an estimate wherever it appears.
_Avoid_: tariff, standard price

## Markets

**Mandi**:
A physical APMC market with a location and daily prices.
_Avoid_: market, marketplace

**Candidate Mandi**:
One of the small set of mandis evaluated end to end for a given lot. Losing candidates are shown with their real computed figures, not hidden.

## Transport

**Transport Request**:
A farmer publishing one lot for transporters to quote on: the lot, the destination mandi, and the pickup window.
_Avoid_: booking, order, job, demand

**Quote**:
A transporter's offer of a price against a request. An offer, not a rate — the farmer accepts or declines, and that exchange is where the price is settled.
_Avoid_: bid, estimate, fare

**Trip**:
A booked vehicle running from one or more pickups to a single mandi. It exists from the moment a quote is accepted, and its spare capacity is public from that moment.
_Avoid_: shipment, delivery, journey, booking

**Trip Member**:
One farmer's lot riding on a trip, with their share of the bill.

**Lead Farmer**:
The farmer who booked the trip by accepting a quote. Their agreement is needed before another lot joins, because the detour comes out of their day.
_Avoid_: owner, organiser, primary

**Agreed Price**:
The whole-vehicle price the lead farmer and the transporter settled on, for the route as it stood when they settled it. It is split across everyone on board by weight, and each member's share falls as others join.
_Avoid_: fare, total, cost

**Detour**:
The extra distance a trip runs solely to collect one member's lot. Charged at the vehicle's running rate to that member alone, never spread across the others.
_Avoid_: diversion, deviation

**Join Request**:
A farmer asking to put a lot on somebody else's booked trip. Needs both the transporter and the lead farmer to agree.
_Avoid_: pooling request, share request

**Corridor**:
How far off a trip's route a farmer can be and still be offered it.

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
