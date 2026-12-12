import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { TripWeather } from "@/components/trip-weather";
import { days } from "@/lib/itinerary";
import { fallbackDays } from "@/lib/weather";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("a failed refresh at Raleigh midnight retires yesterday's forecast opening notice", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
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
