import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { days as itineraryDays } from "@/lib/itinerary";
import { fallbackDays, WEATHER_REFRESH_MS } from "@/lib/weather";

import { PACKING_STORAGE_KEY } from "@/lib/packing-store";

import { TripPacking } from "@/components/trip-packing";
import { TripWeather } from "@/components/trip-weather";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("No network in packing test")));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function checkbox(label: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("checkbox", { name: label });
}

test("a failed save does not undo checkbox changes or the packed count", () => {
  window.localStorage.setItem(PACKING_STORAGE_KEY, '["tops"]');
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Storage full", "QuotaExceededError");
  });
  const { container } = render(<TripPacking />);

  expect(checkbox("5 lightweight tops").checked).toBe(true);
  fireEvent.click(checkbox("2 lightweight pants"));
  expect(checkbox("2 lightweight pants").checked).toBe(true);
  expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("2 of 18 packed");

  fireEvent.click(checkbox("5 lightweight tops"));
  expect(checkbox("5 lightweight tops").checked).toBe(false);
  expect(checkbox("2 lightweight pants").checked).toBe(true);
  expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("1 of 18 packed");

  act(() => {
    window.localStorage.removeItem(PACKING_STORAGE_KEY);
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: PACKING_STORAGE_KEY,
        newValue: null,
        storageArea: window.localStorage,
      }),
    );
  });
  expect(checkbox("2 lightweight pants").checked).toBe(false);
  expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("0 of 18 packed");
});

const checkedAt = new Date("2026-10-02T12:00:00Z");

const mildForecast = {
  maxC: 23,
  minC: 18,
  feelsMaxC: null,
  feelsMinC: null,
  precipPct: 0,
  precipMm: 0,
  precipHours: null,
  code: 0,
  windKph: null,
  gustKph: null,
  windDirectionDeg: null,
  uvMax: null,
  sunrise: null,
  sunset: null,
};

test.each([
  {
    condition: "drizzle with no precipitation measurements",
    fields: { code: 51, precipPct: null, precipMm: null },
    hints: ["rain"],
    outing: "Keep a rain-friendly plan",
  },
  {
    condition: "exactly 35% rain chance",
    fields: { precipPct: 35 },
    hints: ["rain"],
    outing: "Keep a rain-friendly plan",
  },
  {
    condition: "exactly 1 mm of rain",
    fields: { precipMm: 1 },
    hints: ["rain"],
    outing: "Keep a rain-friendly plan",
  },
  {
    condition: "just below clothing thresholds and a hot feels-like high",
    fields: {
      maxC: 26.9,
      feelsMaxC: 27,
      minC: 15,
      feelsMinC: 15.1,
      precipPct: 34.9,
      precipMm: 0.9,
    },
    hints: [],
    outing: "Choose a cool afternoon",
  },
  {
    condition: "a 27°C high and a 15°C feels-like low",
    fields: { maxC: 27, minC: 16, feelsMinC: 15 },
    hints: ["hot", "cool"],
    outing: "Choose a cool afternoon",
  },
  {
    condition: "an actual 15°C low with no feels-like reading and wind without gusts",
    fields: { minC: 15, windKph: 40 },
    hints: ["cool"],
    outing: "Skip exposed walks",
  },
])("keeps clothing and outing guidance for $condition", async ({ fields, hints, outing }) => {
  const [firstDay] = itineraryDays;
  const forecast = { ...mildForecast, ...fields };
  const expectedHints: readonly string[] = hints;

  const forecastDays = fallbackDays(checkedAt).map((day) =>
    day.isoDate === firstDay.isoDate ? { ...day, status: "forecast", forecast } : day,
  );

  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(Response.json({ days: forecastDays, refreshedAt: checkedAt.toISOString() })),
    ),
  );
  render(
    <>
      <TripPacking />
      <TripWeather day={firstDay} filter="all" onFilterChange={vi.fn()} />
    </>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });

  for (const [condition, text] of [
    ["rain", "Carry a rain jacket or umbrella."],
    ["rain", /keep your hooded jacket and spare socks ready for rain/],
    ["hot", "Wear a breathable layer and carry water."],
    ["hot", /breathable tops and shorts will be useful in the heat/],
    ["cool", "Bring a light layer for cool mornings and evenings."],
    ["cool", /keep the light layer handy for cooler mornings and evenings/],
  ] as const) {
    expect(screen.queryByText(text) !== null).toBe(expectedHints.includes(condition));
  }

  expect(screen.queryByText("Recheck wind before exposed outdoor walks.")).toBeNull();
  expect(screen.getByText(outing)).toBeDefined();
});

test("a successful response without forecasts states that guidance is general", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        days: fallbackDays(new Date("2026-11-06T12:00:00Z")),
        refreshedAt: checkedAt.toISOString(),
      }),
    ),
  );
  render(<TripPacking />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByText(/No trip forecast is available/)).toBeDefined();
  expect(screen.queryByText(/No extra heat, rain/)).toBeNull();
});

test("mild forecast notes disclose a subsequent failed refresh", async () => {
  const days = fallbackDays(checkedAt).map((day, index) =>
    index === 0 ? { ...day, status: "forecast", forecast: mildForecast } : day,
  );

  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ days, refreshedAt: checkedAt.toISOString() }))
      .mockRejectedValue(new Error("Offline")),
  );
  render(<TripPacking />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByText(/No extra heat, rain/)).toBeDefined();
  expect(screen.getByText(/Based on the latest loaded trip forecast/)).toBeDefined();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(WEATHER_REFRESH_MS);
  });
  expect(
    screen.getByText(/Based on the last loaded forecast; the latest update is unavailable/),
  ).toBeDefined();
  expect(screen.getByText(/No extra heat, rain/)).toBeDefined();
});
