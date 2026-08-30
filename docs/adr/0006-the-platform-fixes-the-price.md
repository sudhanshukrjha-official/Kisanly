# The platform fixes the price; transporters accept or decline

Supersedes the negotiation model in ADR 0005.

A farmer publishes a Transport Request with the price already on it, computed from published reference data: the vehicle's Hire Rate for Dedicated Transport, the Pool Rate for Pool Transport. Transporters do not offer prices. They see requests matching one of their Lanes and either accept or leave them. The `Quote` record is retired.

ADR 0005 argued the opposite — that the quote was "the price verification step, and it is a negotiation, not a tariff" — and that was right for the design it described, where a farmer published a lot and waited for offers. It stops being right once a pool fills over two or three days. Negotiation costs a round trip per transporter, and a farmer weighing three counter-offers against a perishable lot spends the fill window haggling instead of loading. Fixed pricing is also what makes the farmer's transport-type choice meaningful at all: they cannot compare Dedicated against Pool, or one mandi against another, unless both numbers exist before anybody has been asked.

## Considered options

Letting the computed price stand as a default the transporter may counter keeps `Quote` alive and looks like a compromise, but it is the negotiation design with an extra step: any transporter who can counter will, and the farmer is back to waiting. Making the price binding for pool and negotiable for dedicated splits the codebase down the middle for a distinction farmers would experience as inconsistency.

## Consequences

If the published rates drift away from what transporters will actually work for, the correction is a better rate schedule, not a reopened negotiation — and the symptom will be requests going unaccepted rather than prices creeping up, so the platform has to watch acceptance rates to notice.

The transporter's remaining lever is which requests they accept, and under ADR 0007 that lever now carries real risk. It has to be enough, because it is all they have.
