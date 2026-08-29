# Evaluate each candidate mandi end to end

Net Realization is Gross Revenue minus Transport Cost minus Loss Value, but those terms are circular: transport cost depends on which farmers a lot is aggregated with and on the route taken, the route depends on which mandi is the destination, and Loss Value depends on transit duration, which depends on the route. There is no term that can be computed first.

We break the loop by refusing to break it: for each of a small set of Candidate Mandis (about five, by proximity and by whether they trade the crop), we run the whole chain — Load Aggregation, Route, Spoilage, Loss Value — and rank the completed results by Net Realization. Every figure shown for the winning mandi is the figure that was actually computed for it, and the losing candidates can be displayed with their real numbers rather than estimates.

## Considered options

Ranking mandis on a cheap straight-line transport estimate and optimising only the winner is roughly five times faster and materially worse: it can promote a mandi on a distance approximation and then discover its real route is poor, leaving the interface defending a recommendation its own numbers contradict. Fixing transport first and ranking mandis against a constant cost is simpler still, but it discards the platform's actual claim — that the right market depends on what it costs to reach it.

## Consequences

The candidate set must stay small, because the work is linear in it. Aggregation partners differ per destination, so a farmer pooling toward Mandi C may pool with different neighbours than one heading to Mandi A; this is correct, and the interface has to show it rather than implying a single fixed pool.
