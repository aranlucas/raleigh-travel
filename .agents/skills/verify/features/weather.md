# Weather

Each day shows a forecast and what to wear. Without a forecast it shows general guidance, and the plan stays usable.

## Sub-features

- `/api/weather`, which asks Open-Meteo only for days that are still to come
- The forecast on the day page and in the packing notes
- An outage

## How to get to it (user POV)

Open a day on `/`: "Weather & what to wear" is above the plan. `/packing` has "What the forecast suggests".

## Driving it with Playwright

Preconditions: baseline. The trip is over, so the real route calls nobody and says `past` for all five days.

```sh
want 'weather route' '["2026-10-02 past","2026-10-03 past","2026-10-04 past","2026-10-05 past","2026-10-06 past"]' "$(web "$URL/api/weather" | jq -c '[.days[] | .isoDate + " " + .status]')"
```

The browser asks for weather only during the trip. Move its clock to October 5 and answer in place of the server: first a forecast for that day, then an outage.

```sh
panel='await page.goto("about:blank"); await page.goto(url + "/#monday"); await page.waitForLoadState("networkidle"); return (await page.getByRole("region", { name: "Weather & what to wear" }).innerText()).replace(/\s+/g, " ");'
drive 'await page.clock.setFixedTime("2026-10-05T16:00:00Z"); const days = ["02", "03", "04", "05", "06"].map((d, i) => ({ isoDate: "2026-10-" + d, leadDays: i - 3, status: i < 3 ? "past" : i === 3 ? "forecast" : "unavailable", liveForecastOpens: null, forecast: i === 3 ? { maxC: 30, minC: 20, feelsMaxC: 31, feelsMinC: 20, precipPct: 80, precipMm: 12, precipHours: 5, code: 63, windKph: 10, gustKph: 20, windDirectionDeg: 180, uvMax: 5, sunrise: "2026-10-05T07:15", sunset: "2026-10-05T18:55" } : null })); await page.route("**/api/weather", route => route.fulfill({ json: { refreshedAt: "2026-10-05T15:59:00Z", days } }));' > /dev/null
FORECAST=$(drive "$panel"); echo "$FORECAST"
has 'forecast shown' '86°F / 68°F' "$FORECAST"
drive 'await page.getByRole("region", { name: "Weather & what to wear" }).scrollIntoViewIfNeeded()' > /dev/null
shot forecast
NOTES=$(drive 'await page.goto(url + "/packing"); await page.waitForLoadState("networkidle"); return (await page.getByRole("heading", { name: "What the forecast suggests" }).locator("..").innerText()).replace(/\s+/g, " ")'); echo "$NOTES"
has 'packing notes' 'keep your hooded jacket and spare socks ready for rain' "$NOTES"
drive 'await page.unroute("**/api/weather"); await page.route("**/api/weather", route => route.fulfill({ status: 503, json: { error: "down" } }));' > /dev/null
OUTAGE=$(drive "$panel"); echo "$OUTAGE"
has 'outage shown' 'Latest weather is temporarily unavailable' "$OUTAGE"
lacks 'no old forecast' '86°' "$OUTAGE"
want 'plan still there' 'true' "$(drive 'return await page.getByRole("tabpanel").locator("details").count() > 5')"
drive 'await page.unroute("**/api/weather"); await page.clock.setSystemTime(new Date())' > /dev/null
```

## Gotchas

- 30 °C and 20 °C must show as 86° and 68°.
- The browser rejects an answer that lacks one of the five days, and then shows the outage text.
- A live forecast cannot be seen here: every trip day has passed on the server's clock. `pnpm test:run` covers that code.
