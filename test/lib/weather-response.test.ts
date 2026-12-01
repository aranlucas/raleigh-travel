import { expect, test } from "vitest";

import { fallbackDays } from "@/lib/weather";
import { weatherResponse } from "@/lib/weather-response";

test("client payload validation checks dates, timestamp and forecast fields", () => {
  const days = fallbackDays(new Date("2026-10-02T12:00:00Z"));
  const valid = { days, refreshedAt: "2026-10-02T12:00:00Z" };

  expect(weatherResponse.safeParse(valid).success).toBe(true);
  expect(weatherResponse.safeParse({ ...valid, refreshedAt: "not-a-date" }).success).toBe(false);
  expect(weatherResponse.safeParse({ ...valid, days: days.toReversed() }).success).toBe(false);
  expect(
    weatherResponse.safeParse({
      ...valid,
      days: days.map((day) =>
        Object.assign({}, day, { status: "forecast", forecast: { maxC: 23, minC: 12 } }),
      ),
    }).success,
  ).toBe(false);
});
