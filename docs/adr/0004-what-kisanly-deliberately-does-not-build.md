# What Kisanly deliberately does not build

The originating brief specified five modules, five roles, live tracking, offline sync and a full auth provider. We build two modules deeply — Smart Transport and Equipment Sharing, the two with worked-out roadmaps — plus the unified intelligence screen that chains them. These are recorded as deliberate omissions so nobody later reads them as unfinished work.

**Crop Health and Post-Harvest are inputs, not modules.** Perishability and spoilage feed the transport and mandi recommendations; they get a card and an explanation, not dashboards of their own. The brief's own priority list already ranked Crop Health last while leading with it, and building it shallowly in five places is what makes an integrated product look like five disconnected ones.

**No FPO or CHC role.** An FPO or CHC is an Equipment Owner with several listings. A separate role would have meant four more screens for a persona who never appears in the demonstration.

**No authentication provider.** With no server there is nothing to authenticate against. A login screen backed by a local user store, with one-click role entry, is the whole of it. Firebase and JWT are dead weight here — see ADR 0002.

## Revisit if

The plan holds across a wide range of schedules, but not all of them: with under about five days, cut to one module plus the intelligence screen; with more than about four weeks and four or more people, Crop Health becomes a real module rather than an input.
