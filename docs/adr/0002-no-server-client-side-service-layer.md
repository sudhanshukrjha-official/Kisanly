# No server: a client-side service layer with API-shaped boundaries

Kisanly ships as a browser application with no backend process and no database. State lives in the browser; seeded data ships as source; every read and write goes through a `services/` layer whose functions are async and return the payload shapes a real HTTP API would return.

The alternative was the Express and MongoDB stack the original brief named. Rejected because nothing in the product needs a server: there is no cross-device state, no real authentication, and no data that outlives the machine. A half-built server with three routes and no auth is weaker than an honest client with a clean seam — and the seam is the point. Swapping `services/` for `fetch` calls is mechanical because the signatures already assume latency and failure.

## Consequences

Anything genuinely multi-device is out of reach without first building the server. The service layer's async signatures are not decoration and must not be "simplified" to synchronous calls, or the swap path is lost. This decision is reversible in about a day; simplifying the seam away makes it a rewrite.
