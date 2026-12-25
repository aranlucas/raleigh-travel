# Map, print and page widths

`/raleigh` has a map with the hotel, the exam and 11 places. Printing gives the whole trip, one day per page.

## Sub-features

- Markers, and a popup that links to the place on the page
- Print view
- Phone and desktop width on all four pages
- The old study address, which goes to its own site

## How to get to it (user POV)

"Explore Raleigh" in the menu. The printer button is at the top right of every page.

## Driving it with Playwright

Preconditions: baseline.

```sh
want 'markers' '13' "$(drive 'await page.goto(url + "/raleigh"); await page.locator(".leaflet-tile-loaded").first().waitFor(); return page.locator(".leaflet-marker-icon").count()')"
want 'popup link' '["Shelley Lake loop",true]' "$(drive 'await page.locator(".leaflet-marker-icon[title=\"Shelley Lake loop\"]").click(); const popup = page.locator(".leaflet-popup"); await page.waitForFunction(() => document.querySelector(".leaflet-popup").getBoundingClientRect().top >= document.querySelector(".leaflet-container").getBoundingClientRect().top); const href = await popup.getByRole("link").getAttribute("href"); return [await popup.locator("strong").innerText(), await page.locator(href).getByText("Shelley Lake loop").first().isVisible()]')"
shot map
```

In print, only the five days show, and each has its plan.

```sh
want 'print view' '[["Friday, October 2","Saturday, October 3","Sunday, October 4","Monday, October 5","Tuesday, October 6"],0]' "$(drive 'await page.goto(url); await page.emulateMedia({ media: "print" }); const names = await page.locator("h1:visible").allInnerTexts(); return [names, await page.locator("nav:visible, [role=tablist]:visible").count()]')"
want 'printed plans' '[9,12,8,8,5]' "$(drive 'return page.locator("section:visible").filter({ has: page.locator("h1") }).evaluateAll(days => days.map(day => day.querySelectorAll("article").length))')"
shot print true
drive 'await page.emulateMedia({ media: null })' > /dev/null
want 'study address' '308 https://oral-boards.vercel.app/study/x' "$(web -o /dev/null -w '%{http_code} %{redirect_url}' "$URL/study/x")"
```

Each page at 390 and 1280 px: nothing may be wider than the window, and the page must log no error. Open the pictures.

```sh
drive 'page.removeAllListeners("console"); page.seen = []; page.on("console", m => m.type() === "error" && page.seen.push(m.text())); page.on("pageerror", e => page.seen.push(String(e)))' > /dev/null
page_at() { drive "page.seen.length = 0; await page.setViewportSize({ width: $2, height: 844 }); await page.goto(url + '/$1'); await page.waitForLoadState('networkidle'); return [await page.evaluate(() => Math.max(innerWidth, document.documentElement.scrollWidth)), await page.getByRole('heading', { level: 1 }).first().isVisible(), page.seen]"; }
for slug in '' raleigh details packing; do for width in 390 1280; do
  want "/$slug at $width" "[$width,true,[]]" "$(page_at "$slug" "$width")"
  shot "page-$slug-$width" true
done; done
```

## Gotchas

- Tiles are one drawn pixel, so the map has a plain background. Look at the markers.
- Two markers in North Hills lie under the hotel. Zoom in to click them.
