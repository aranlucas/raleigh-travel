# Features

| File | Covers | Run it for a change to |
| --- | --- | --- |
| [days.md](days.md) | Day tabs, links to a day, filters, "today" | `trip-planner`, `day-tabs`, `timeline`, `itinerary` |
| [packing.md](packing.md) | Packing list and its saved state | `trip-packing`, `packing-store`, `packing` |
| [weather.md](weather.md) | Forecast, outage, weather route | `weather*`, `use-live-weather`, `api/weather` |
| [map-and-print.md](map-and-print.md) | Raleigh map, print view, page widths | `raleigh-map`, `raleigh`, `print-itinerary`, styles |

Baseline for every file: Launch and Doctor passed in this shell, and Helpers are loaded. The files do not depend on each other.

Proof rules: a `want` or `has` line proves a step only when it says `ok`. Expected values are written out, not read from the app. A picture counts after you have opened it.
