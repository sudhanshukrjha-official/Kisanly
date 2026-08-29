# Mandi prices ship as a dated snapshot, not a live API call

Real prices come from the Government of India's Agmarknet feed on data.gov.in (resource `9ef84268-d588-465a-a308-a864a43d0070`, daily, filterable by state, district, market and commodity). We fetch it, commit the result as a dated JSON snapshot, and read prices from that file. The interface states the source and the date on screen.

Calling the API at runtime would make the product's most attackable claim — that these are real government prices — depend on a network at the exact moment it is being demonstrated. A committed snapshot is equally real, equally citable, and cannot fail. The cost is staleness, which the date label makes honest rather than hidden.

## Consequences

Agmarknet publishes in rupees per quintal; every farmer-facing figure is rupees per kilogram. The conversion belongs at the ingestion boundary and nowhere else. Real prices are also far below the figures in the original brief — tomato traded at about ₹12/kg in Maharashtra on 29 August 2026, against the ₹22–25/kg assumed there — so every worked example, saving and net-realization figure must be derived from the snapshot rather than carried over.
