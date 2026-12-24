---
name: verify
description: Verify the Raleigh trip site by running the production build and driving the day planner, packing list, map and weather in a headless browser. Use before shipping a change to src/ or next.config.ts; skip for docs-only or test-only changes.
---

# Verify raleigh-travel

`pnpm ci:app` covers the suites. This drives the site a traveler uses. No secrets. Run everything from the repository root in one shell.

## Launch

```sh
OUT=$(mktemp -d)
pnpm install --frozen-lockfile && pnpm build
pnpm exec next start --hostname 127.0.0.1 --port 4402 > $OUT/app.log 2>&1 & APP=$!
curl -s -o /dev/null -w '%{http_code}\n' --retry 40 --retry-delay 1 --retry-connrefused http://127.0.0.1:4402/
pw() { (cd "$OUT" && npx -y @playwright/cli@latest -s=raleigh "$@"); }
packed() { pw --raw eval "document.body.innerText.match(/\d+ of \d+ packed/)[0]"; }
day() { pw --raw eval "document.querySelector('[role=tab][aria-selected=true]').id"; }
```

Ready at `200`. If port 4402 is taken, change it everywhere; `$OUT/app.log` must say `Ready`, or you are driving someone else's server.

## Drive

1. The server routes. Weather gives five days with `"status":"past"` (no Open-Meteo call is made after the trip). `/study/x` gives `308` to `oral-boards.vercel.app/study/x`.

   ```sh
   curl -s http://127.0.0.1:4402/api/weather | jq -c '[.days[] | .status]'
   curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' http://127.0.0.1:4402/study/x
   ```

2. Packing survives a reload, and damaged storage resets it instead of crashing. Expect `1 of 18`, `1 of 18`, then `0 of 18`.

   ```sh
   pw open http://127.0.0.1:4402/packing
   pw click "getByRole('checkbox', { name: '5 lightweight tops' })"; packed
   pw reload; packed
   pw localstorage-set raleigh-packing-lucas-2026-10-02-v1 '{bad'; pw reload; packed
   ```

3. Deep links and the calendar pick the day. Expect `tab-monday`, `tab-saturday` for an unknown hash, `tab-tuesday` after the arrow key, and `tab-monday` when the clock says exam day.

   ```sh
   visit() { pw goto about:blank; pw goto "http://127.0.0.1:4402/$1"; }
   visit "#monday"; day
   visit "#nosuchday"; day
   visit "#monday"; pw run-code "async page => page.locator('#tab-monday').press('ArrowRight')"; day
   pw run-code "async page => { await page.clock.setFixedTime('2026-10-05T16:00:00Z') }"
   visit; day
   ```

4. A weather outage leaves the plan usable. Expect the day's schedule plus `temporarily unavailable`, not an empty page.

   ```sh
   pw route "**/api/weather" --status=503 --body='{"error":"down"}'
   pw reload; pw find "temporarily unavailable"
   pw unroute
   ```

5. Map and print. Expect 13 markers and `0` console errors. Look at both pictures: tiles come from openstreetmap.org, so a grey map with markers means no network, not a broken map.

   ```sh
   pw goto http://127.0.0.1:4402/raleigh
   pw --raw run-code "async page => { await page.locator('.leaflet-tile-loaded').first().waitFor(); return page.locator('.leaflet-marker-icon').count() }"
   pw screenshot --filename=map.png
   pw goto http://127.0.0.1:4402/; pw set-media print; pw screenshot --full-page --filename=print.png
   pw console error
   ```

Live forecasts cannot be seen locally: every trip date has passed and the server uses the real clock. `pnpm test:run` covers that code.

## Clean up

```sh
pw close; kill $APP
```

Screenshots stay in `$OUT`.

## Report

List the journeys driven, the values printed, and the screenshot paths. If the build or start failed, quote the error from the terminal or `$OUT/app.log`.
