# Packing

A checklist of 18 things. Ticks stay in this browser only.

## Sub-features

- Tick and untick, with a running count
- Ticks survive a reload
- Damaged or old saved data does not break the page

## How to get to it (user POV)

"Packing" in the menu, or `/packing`.

## Driving it with Playwright

Preconditions: baseline. The first step clears the saved list.

```sh
count='await page.waitForLoadState("networkidle"); return await page.getByText(/^\d+ of \d+ packed$/).innerText();'
saved() { drive "await page.goto(url + '/packing'); await page.evaluate(v => localStorage.setItem('raleigh-packing-lucas-2026-10-02-v1', v), '$1'); await page.reload(); $count"; }
want 'empty list' '0 of 18 packed' "$(saved '[]')"
want 'tick two' '2 of 18 packed' "$(drive "await page.getByRole('checkbox', { name: '5 lightweight tops' }).check(); await page.getByRole('checkbox', { name: '2 lightweight pants' }).check(); $count")"
want 'after a reload' '2 of 18 packed' "$(drive "await page.reload(); $count")"
want 'the right ones' '["5 lightweight tops","2 lightweight pants"]' "$(drive 'return page.getByRole("checkbox", { checked: true }).evaluateAll(boxes => boxes.map(box => box.closest("label").ariaLabel))')"
want 'untick' '1 of 18 packed' "$(drive "await page.getByRole('checkbox', { name: '5 lightweight tops' }).uncheck(); await page.reload(); $count")"
```

Break it: text that is not JSON, and an item that no longer exists.

```sh
want 'damaged data' '0 of 18 packed' "$(saved '{bad')"
want 'unknown item' '0 of 18 packed' "$(saved '["gone"]')"
want 'still works' '1 of 18 packed' "$(drive "await page.getByRole('checkbox', { name: 'Sleepwear' }).check(); await page.reload(); $count")"
```

## Gotchas

- The key has the trip date in it. A new list needs a new key, and then these steps too.
