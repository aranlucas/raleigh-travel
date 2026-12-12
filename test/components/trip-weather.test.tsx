import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { TripWeather } from "@/components/trip-weather";
import { days } from "@/lib/itinerary";
import { fallbackDays } from "@/lib/weather";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("a failed refresh at Raleigh midnight retires yesterday's forecast opening notice", async () => {
  // October 2 enters the 16-day forecast on September 17 in Raleigh.
  vi.setSystemTime(new Date("2026-09-16T20:59:59-07:00"));
  const previous = { days: fallbackDays(), refreshedAt: new Date().toISOString() };
  vi.stubGlobal(
    "fetch",
    vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(previous))
      .mockRejectedValueOnce(new Error("Offline")),
  );

  render(<TripWeather day={days[0]} filter="all" onFilterChange={vi.fn()} />);
  expect(screen.getByText("Live forecast opens Thu, Sep 17.")).toBeDefined();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByText(/Checked Sep 16/)).toBeDefined();

  vi.setSystemTime(new Date("2026-09-16T21:00:00-07:00"));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Check for update" }));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByText(/Latest weather is temporarily unavailable/)).toBeDefined();
  expect(screen.queryByText(/Live forecast opens/)).toBeNull();
  expect(screen.getByText("Live forecast temporarily unavailable.")).toBeDefined();
});

function forecastResponse(refreshedAt: string, saturdayHigh: number) {
  const daysWithForecast = fallbackDays(new Date(refreshedAt)).map((day, index) => ({
    ...day,
    status: "forecast",
    forecast: {
      maxC: index === 1 ? saturdayHigh : 20,
      minC: 15,
      feelsMaxC: null,
      feelsMinC: null,
      precipPct: null,
      precipMm: null,
      precipHours: null,
      code: 0,
      windKph: null,
      gustKph: null,
      windDirectionDeg: null,
      uvMax: null,
      sunrise: null,
      sunset: null,
    },
  }));

  return Response.json({ days: daysWithForecast, refreshedAt });
}

test("a late older refresh cannot replace Saturday's forecast after switching days", async () => {
  vi.setSystemTime(new Date("2026-10-02T23:59:59-04:00"));
  const late = Promise.withResolvers<Response>();
  vi.stubGlobal(
    "fetch",
    vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(forecastResponse("2026-10-02T23:55:00-04:00", 25))
      .mockReturnValueOnce(late.promise)
      .mockResolvedValueOnce(forecastResponse("2026-10-03T04:00:00Z", 30)),
  );
  const props = { filter: "all", onFilterChange: vi.fn() } as const;
  const { rerender } = render(<TripWeather day={days[0]} {...props} />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  fireEvent.click(screen.getByRole("button", { name: "Check for update" }));
  rerender(<TripWeather day={days[1]} {...props} />);
  expect(screen.getByText(/77°F/)).toBeDefined();

  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
    late.resolve(forecastResponse("2026-10-03T03:30:00Z", 35));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.queryByText(/95°F/)).toBeNull();
  expect(screen.getByText(/77°F/)).toBeDefined();
  expect(screen.getByText(/· Today/)).toBeDefined();
  expect(screen.getByText(/Latest weather is temporarily unavailable/)).toBeDefined();

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Check for update" }));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByText(/86°F/)).toBeDefined();
  expect(screen.queryByText(/Latest weather is temporarily unavailable/)).toBeNull();
});

test("a timeout across Raleigh midnight retires Friday's forecast", async () => {
  vi.setSystemTime(new Date("2026-10-02T23:59:59-04:00"));
  const timeout = new DOMException("Timed out", "TimeoutError");
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(timeout), ms);

    return controller.signal;
  });
  vi.stubGlobal(
    "fetch",
    vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(forecastResponse("2026-10-02T23:55:00-04:00", 25))
      .mockImplementationOnce(
        (_input, init) =>
          new Promise((_resolve, reject) => {
            const signal = init?.signal;
            signal?.addEventListener("abort", () => reject(timeout));
          }),
      ),
  );
  render(<TripWeather day={days[0]} filter="all" onFilterChange={vi.fn()} />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByText(/68°F/)).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Check for update" }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(screen.queryByText(/68°F/)).toBeNull();
  expect(screen.getByText(/This trip day has passed/)).toBeDefined();
  expect(fetch).toHaveBeenCalledTimes(2);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(11000);
  });
  expect(screen.getByText(/Latest weather is temporarily unavailable/)).toBeDefined();
  expect(screen.queryByText(/68°F/)).toBeNull();
  expect(screen.getByText(/This trip day has passed/)).toBeDefined();
});
