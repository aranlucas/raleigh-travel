# Raleigh, together

An itinerary for a pediatric dental oral boards trip to Raleigh, October 2–6, 2026, with study breaks, maps, exam logistics, and a printable recap. The trip has passed.

![Watercolor illustration of Raleigh](public/raleigh-watercolor.png)

_The watercolor was made with an image generation tool. It is not a documentary photograph or live map._

## Run locally

Use the Node version in `.node-version` and pnpm version in `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by [Portless](https://github.com/vercel-labs/portless), normally `https://raleigh-travel.localhost`. Its first run may ask for `sudo` to bind port 443 and trust a local certificate.

`pnpm dev` checks [`.env.schema`](.env.schema) with [Varlock](https://varlock.dev) and gets the CARTO key from Infisical, using a login in the maintainer's macOS Keychain. Without that login, run `NO_INFISICAL=true pnpm dev`; no environment variables are required. Optional `NEXT_PUBLIC_CARTO_KEY` switches the map from OpenStreetMap to CARTO Voyager tiles. Weather needs the server's `/api/weather` route, so a static export cannot serve it.

## Check

```bash
pnpm exec e2e-web install chromium  # once; add --with-deps on Linux
pnpm check
pnpm ci:app  # production build and browser journeys, on port 3000
```

## Editorial limits

Outings, meals, transfers, and study blocks are suggestions, not bookings. Reconfirm date-specific information before reusing the plan; the latest ABPD candidate communication takes precedence over the itinerary.

Keep personal names, reservation and ticket identifiers, payment details, and private mailbox links out of public copies. Search-engine indexing is disabled; the site has no authentication.

Official ABPD, AAPD, and Vimeo material is linked rather than redistributed.
