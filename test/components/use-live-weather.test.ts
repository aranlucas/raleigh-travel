import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { fallbackDays, WEATHER_REFRESH_MS } from "@/lib/weather";

import { useLiveWeather } from "@/components/use-live-weather";

const now = new Date("2026-10-02T12:00:00Z");

const validWeather = { days: fallbackDays(now), refreshedAt: now.toISOString() };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("initial and periodic refreshes load validated weather, then stop on unmount", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(() => Promise.resolve(Response.json(validWeather)));

  vi.stubGlobal("fetch", fetcher);
  const { result, unmount } = renderHook(useLiveWeather);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });

  expect(result.current.weather).toEqual(validWeather);
  expect(result.current.loading).toBe(false);
  expect(result.current.refreshing).toBe(false);
  expect(result.current.error).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(1);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(WEATHER_REFRESH_MS);
  });
  expect(fetcher).toHaveBeenCalledTimes(2);

  unmount();
  await vi.advanceTimersByTimeAsync(WEATHER_REFRESH_MS);
  window.dispatchEvent(new Event("online"));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test("an online event retries failed weather and clears the visible error", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce(Response.json(validWeather));

  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(useLiveWeather);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(result.current.error).toContain("temporarily unavailable");
  expect(result.current.loading).toBe(false);
  expect(result.current.refreshing).toBe(false);

  await act(async () => {
    window.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(result.current.weather).toEqual(validWeather);
  expect(result.current.error).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test("visibility changes refresh only stale weather in a visible document", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(() => Promise.resolve(Response.json(validWeather)));

  vi.stubGlobal("fetch", fetcher);
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  renderHook(useLiveWeather);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(fetcher).toHaveBeenCalledTimes(1);

  vi.setSystemTime(now.getTime() + WEATHER_REFRESH_MS);
  visibility.mockReturnValue("hidden");
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(fetcher).toHaveBeenCalledTimes(1);

  visibility.mockReturnValue("visible");
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test("concurrent triggers share the in-flight request", async () => {
  const request = Promise.withResolvers<Response>();
  const fetcher = vi.fn<typeof fetch>().mockReturnValue(request.promise);
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(useLiveWeather);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
    window.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(result.current.refreshing).toBe(true);

  await act(async () => {
    request.resolve(Response.json(validWeather));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(result.current.weather).toEqual(validWeather);
  expect(result.current.refreshing).toBe(false);
});

test("an invalid refresh retains the last valid forecast and reports the failure", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(validWeather))
    .mockResolvedValueOnce(Response.json({ days: [], refreshedAt: "invalid" }));

  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(useLiveWeather);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(result.current.weather).toEqual(validWeather);

  await act(async () => {
    await result.current.refresh();
  });
  expect(result.current.weather).toEqual(validWeather);
  expect(result.current.error).toContain("temporarily unavailable");
  expect(result.current.refreshing).toBe(false);
});

function currentWeatherResponse() {
  return Promise.resolve(
    Response.json({ days: fallbackDays(), refreshedAt: new Date().toISOString() }),
  );
}

test.each(["2026-10-03T04:00:00Z", "2025-12-03T05:00:00Z"])(
  "an idle page refreshes at Raleigh midnight (%s) and resumes its half-hour cadence",
  async (midnight) => {
    vi.setSystemTime(Date.parse(midnight) - 1000);

    const fetcher = vi.fn<typeof fetch>(currentWeatherResponse);

    vi.stubGlobal("fetch", fetcher);
    const { result } = renderHook(useLiveWeather);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(999);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(result.current.weather?.refreshedAt).toBe(new Date(midnight).toISOString());
    expect(fetcher).toHaveBeenCalledTimes(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(WEATHER_REFRESH_MS - 1);
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  },
);

test("resuming after Raleigh midnight refreshes once even when the last check was two minutes ago", async () => {
  vi.setSystemTime(new Date("2026-10-03T03:59:00Z"));
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const fetcher = vi.fn<typeof fetch>(currentWeatherResponse);

  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(useLiveWeather);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(result.current.weather?.days[0].leadDays).toBe(0);

  visibility.mockReturnValue("hidden");
  document.dispatchEvent(new Event("visibilitychange"));
  // A suspended tab's clock advances without running its midnight timer.
  vi.setSystemTime(new Date("2026-10-03T04:01:00Z"));
  visibility.mockReturnValue("visible");
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(result.current.weather?.days[0].status).toBe("past");
  expect(result.current.weather?.days[1].leadDays).toBe(0);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test("an archived trip needs no weather requests on mount, polling or reconnect", async () => {
  vi.setSystemTime(new Date("2026-10-07T04:00:00Z"));
  const fetcher = vi.fn<typeof fetch>(currentWeatherResponse);
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(useLiveWeather);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(3_600_000);
    window.dispatchEvent(new Event("online"));
  });

  expect(fetcher).not.toHaveBeenCalled();
  expect(result.current.loading).toBe(false);
  expect(result.current.error).toBeNull();
});

test("polling ends at Raleigh midnight after the final trip day", async () => {
  vi.setSystemTime(new Date("2026-10-07T03:59:59Z"));
  const fetcher = vi.fn<typeof fetch>(currentWeatherResponse);
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(useLiveWeather);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(result.current.weather?.days.at(-1)?.leadDays).toBe(0);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000 + WEATHER_REFRESH_MS);
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(result.current.weather).toBeNull();
});
