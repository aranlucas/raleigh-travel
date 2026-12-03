# Raleigh, together

An itinerary for a pediatric dental oral boards trip to Raleigh, October 2–6, 2026, with study breaks, maps, exam logistics, and a printable recap. The trip has passed; see the [roadmap](ROADMAP.md) for archive and reuse priorities.

![Watercolor illustration of Raleigh](public/raleigh-watercolor.png)

_The watercolor is an illustrative trip asset, not a documentary photograph or live map._

Study content lives in [Oral Boards](https://oral-boards.vercel.app/study); legacy `/study` URLs permanently redirect there.

## Run locally

Use the Node version in `.node-version` and pnpm version in `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by [Portless](https://github.com/vercel-labs/portless): `https://raleigh-travel.localhost` in the main checkout, with a branch subdomain in linked worktrees. Its first run may ask for `sudo` to bind port 443 and trust a local certificate.

No environment variables are required. The map uses OpenStreetMap tiles by default; optional `NEXT_PUBLIC_CARTO_KEY` selects CARTO Voyager tiles. Weather uses the server's `/api/weather` route and Open-Meteo, so a static export alone cannot serve it. Past trip dates have no live forecast.

## Checks and build

```bash
pnpm check
pnpm ci:app
```

`pnpm check` runs formatting, lint, types, and offline unit tests. `pnpm ci:app` adds the production build and browser journeys. To install Chromium and system libraries on a fresh Linux machine, run `pnpm exec e2e-web install chromium --with-deps`. On macOS, use `pnpm exec e2e-web install chromium`. The journeys start the production app on port 3000.

The historical packing proof also runs in CI. To reproduce it locally, run the `regression-baseline` test step from [the CI workflow](.github/workflows/ci.yml) in a disposable full-history checkout. That step replaces two files with historical versions before checking their expected test results.

`pnpm install` installs the Git hooks. Pre-commit fixes staged files using the existing lint and format commands. Pre-push runs `pnpm ci:app`.

Use `pnpm test:run` for a single unit test run or `pnpm test` to watch for changes.

## Editorial limits

The initial source review was September 23, 2026; some itinerary entries record later checks. Outings, meals, transfers, and study blocks are suggestions, not bookings. Reconfirm date-specific information before reusing the plan; the latest ABPD candidate communication takes precedence over the itinerary.

Keep personal names, reservation and ticket identifiers, payment details, and private mailbox links out of public copies. Search-engine indexing is disabled; the site has no authentication.

The watercolor asset in `public/raleigh-watercolor.png` was created with the built-in image generation tool. Official ABPD, AAPD, and Vimeo material is linked rather than redistributed.
