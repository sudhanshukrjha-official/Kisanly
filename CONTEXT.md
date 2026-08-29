# FarmApp

A decision platform for Indian smallholder farmers. FarmApp does not help farmers grow crops; it helps them decide what to do with a crop they already have — what it is worth, what it costs to move, what will spoil on the way, and which combination of those leaves the most money in their hands.

This file is a glossary and nothing else. No implementation details.

## The spine

**HarvestLot**:
A specific quantity of one crop, from one field, expected to be harvested on a given date at a given pickup location. Every other record in FarmApp references a lot.
_Avoid_: crop entry, load, consignment, batch, produce

**Field**:
A named parcel of land belonging to one farmer, carrying one crop with a sowing date and a location.
_Avoid_: farm, plot, land

**Crop**:
A commodity type — Tomato, Onion, Wheat. A kind of thing, not an instance of a planting; the planting is a Field.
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

## Markets

**Mandi**:
A physical APMC market with a location and daily prices.
_Avoid_: market, marketplace — "marketplace" means the equipment marketplace

**Candidate Mandi**:
One of the small set of mandis evaluated end-to-end for a given lot. Losing candidates are shown with their real computed figures, not hidden.

## Transport

**Transport Request**:
One farmer's need to move one lot from a pickup location to a destination inside a time window. The pool of unmatched requests is what aggregation searches.
_Avoid_: booking, order, job, demand

**Pooling**:
Combining several parties' demand until it crosses an economic threshold none of them reaches alone. It takes two forms in FarmApp — Load Aggregation for transport, Group Booking for equipment. They share an idea, not a mechanism: one is bounded by vehicle capacity in kilograms, the other by machine-hours in a day.

**Load Aggregation**:
Pooling several Transport Requests into one vehicle trip, bounded by vehicle capacity, pickup radius and time window.
_Avoid_: load sharing, consolidation, grouping

**Collection Point**:
The place aggregated lots meet before the single onward leg to a mandi.

**Route**:
The ordered sequence of pickups ending at a mandi, with distance, duration and fuel estimate. Its duration is the input to Spoilage.

**Trip**:
A vehicle executing one Route. Carries the live status a farmer tracks.
_Avoid_: shipment, delivery, journey

**Return Load**:
Cargo matched to a vehicle's otherwise-empty return leg.
_Avoid_: backhaul, reverse logistics — the latter names the feature, not the cargo

## Equipment

**Equipment Listing**:
One machine an owner offers, with a location, an hourly price, a condition and an availability calendar.
_Avoid_: equipment, machine, asset, product

**Equipment Booking**:
A farmer's reserved block of hours on one listing. Always qualified — a bare "booking" is ambiguous between equipment and transport.
_Avoid_: booking, rental, hire

**Equipment Request**:
A farmer's stated need for a machine that no current listing satisfies. Requests are what Demand Alerts and Group Bookings form around.
_Avoid_: enquiry, wanted ad

**Demand Alert**:
A notification to owners that several Equipment Requests for the same machine have clustered in one area and date range.

**Group Booking**:
Pooling several Equipment Requests onto one listing within a single day, so the owner's travel and setup cost is shared.
_Avoid_: shared booking, joint booking

**Trust Score**:
A 0–100 figure derived from a party's completed bookings, average rating, cancellation rate, verification status and complaint history.

## People

**Farmer**:
Owns Fields, creates HarvestLots, receives every recommendation.

**Equipment Owner**:
Publishes Equipment Listings. An FPO or CHC is an Equipment Owner holding several listings, not a separate kind of user.
_Avoid_: lessor, vendor, supplier

**Transporter**:
Owns a vehicle and accepts Trips.
_Avoid_: driver, carrier

## Recommendation

**Match Score**:
A 0–100 figure explaining why one option ranked above another. Always qualified: an Equipment Match Score and a Vehicle Match Score weigh different factors and cannot be compared to each other.
_Avoid_: AI score, confidence, relevance, rating

**Farm Plan**:
The time-ordered sequence of actions FarmApp recommends for a lot — harvest, equipment, pickup, transit, sale.
_Avoid_: schedule, itinerary, action plan
