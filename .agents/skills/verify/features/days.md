# Days

The home page shows one day of the trip. The day is in the address (`/#monday`), so other pages and people can link to it.

## Sub-features

- Five day tabs, by mouse and by arrow keys
- Links to a day, with Saturday for an unknown one
- Today's day while the trip runs
- Study and Explore filters

## How to get to it (user POV)

Open `/`, or "Day by day" in the menu. Pick a day in the strip under the picture.

## Driving it with Playwright

Preconditions: baseline.

```sh
shown='await page.waitForLoadState("networkidle"); return await page.locator("[role=tab][aria-selected=true]").getAttribute("id") + " " + await page.getByRole("tabpanel").getByRole("heading").first().innerText();'
visit() { drive "await page.goto('about:blank'); await page.goto(url + '/$1'); $shown"; }
want 'link to a day' 'tab-monday Monday, October 5' "$(visit '#monday')"
want 'unknown day' 'tab-saturday Saturday, October 3' "$(visit '#nosuchday')"
visit '#monday' > /dev/null
want 'arrow key' 'tab-tuesday Tuesday, October 6' "$(drive "await page.locator('#tab-monday').press('ArrowRight'); $shown")"
want 'arrow key wraps' 'tab-friday Friday, October 2' "$(drive "await page.locator('#tab-tuesday').press('ArrowRight'); $shown")"
want 'exam card' 'tab-monday Monday, October 5' "$(drive "await page.getByRole('button', { name: /See Monday/ }).click(); $shown")"
```

Filter Saturday: 12 plans, of which 2 study and 5 explore. A new day clears the filter.

```sh
visit '#saturday' > /dev/null
plans='const plans = () => page.getByRole("tabpanel").locator("details").count(); const pick = name => page.getByRole("button", { name, exact: true }).click();'
want 'filters' '[12,2,5]' "$(drive "$plans const all = await plans(); await pick('Study'); const study = await plans(); await pick('Explore'); return [all, study, await plans()];")"
want 'new day clears the filter' 'true' "$(drive 'await page.locator("#tab-sunday").click(); return await page.getByRole("button", { name: "All plans", exact: true }).getAttribute("aria-pressed");')"
```

During the trip the page opens on today. Move the browser's clock to exam day, then put it back.

```sh
drive 'await page.clock.setFixedTime("2026-10-05T16:00:00Z")' > /dev/null
want 'today' 'tab-monday Monday, October 5' "$(visit '')"
drive 'await page.clock.setSystemTime(new Date())' > /dev/null
```

## Gotchas

- Going from `/#a` to `/#b` does not load the page again. `visit` goes through `about:blank` for that reason.
- The server sends Saturday first and the browser then picks the day, so wait for `networkidle`.
- After an itinerary edit the counts here change. Count them in `src/lib/itinerary.ts`.
- `setFixedTime` stops the clock, and map and scroll animations with it. `setSystemTime` starts it again.
