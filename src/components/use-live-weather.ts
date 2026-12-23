"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  fallbackDays,
  localToday,
  TRIP_DATES,
  WEATHER_REFRESH_MS,
  type WeatherResponse,
} from "@/lib/weather";
import { weatherResponse } from "@/lib/weather-response";

function tripEnded(today: string) {
  return TRIP_DATES.every((date) => date < today);
}

const weatherError =
  "Latest weather is temporarily unavailable. Showing the last forecast or general packing guidance.";

// A retained forecast can span Raleigh midnight even when the next refresh fails.
function weatherForToday(weather: WeatherResponse | null): WeatherResponse | null {
  if (!weather) {
    return weather;
  }

  const days = fallbackDays().map((day, index) => {
    const saved = weather.days[index];

    return day.status === "unavailable" && saved.status === "forecast"
      ? { ...saved, leadDays: day.leadDays }
      : day;
  });

  return { ...weather, days };
}

export function useLiveWeather() {
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localDate, setLocalDate] = useState<string | null>(null);
  const archived = localDate !== null && tripEnded(localDate);
  const inFlight = useRef(false);
  const lastSuccess = useRef(0);
  const latestRefreshedAt = useRef(-Infinity);

  const refresh = useCallback(async () => {
    if (inFlight.current || tripEnded(localToday())) {
      return;
    }

    inFlight.current = true;
    setRefreshing(true);

    try {
      const response = await fetch("/api/weather", {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });

      if (!response.ok) {
        throw new Error(`Weather request failed with status ${response.status}`);
      }

      const parsed = weatherResponse.safeParse(await response.json());

      if (!parsed.success) {
        throw new Error("Invalid weather response");
      }

      const refreshedAt = Date.parse(parsed.data.refreshedAt);

      if (refreshedAt < latestRefreshedAt.current) {
        throw new Error("Older weather response");
      }

      latestRefreshedAt.current = refreshedAt;
      setWeather(parsed.data);
      setError(null);
      lastSuccess.current = Date.now();
    } catch {
      setError(weatherError);
    } finally {
      setLoading(false);
      setRefreshing(false);
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (archived) {
      return;
    }

    const onRefresh = () => {
      refresh().catch(() => {
        setError(weatherError);
      });
    };

    const tick = () => {
      const now = Date.now();
      const today = localToday(new Date(now));
      // Retire past days even when an in-flight request absorbs this refresh.
      setLocalDate(today);

      if (tripEnded(today)) {
        return;
      }

      const next = new Date(now + WEATHER_REFRESH_MS);

      // Raleigh midnight is on a UTC hour boundary in both EST and EDT.
      if (localToday(next) !== today) {
        next.setUTCMinutes(0, 0, 0);
      }

      timer = window.setTimeout(tick, next.getTime() - now);
      onRefresh();
    };

    let timer = window.setTimeout(tick, 0);

    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        (Date.now() - lastSuccess.current >= WEATHER_REFRESH_MS ||
          localToday(new Date(lastSuccess.current)) !== localToday())
      ) {
        // Replace the timer that may have been suspended across midnight.
        window.clearTimeout(timer);
        tick();
      }
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onRefresh);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onRefresh);
    };
  }, [archived, refresh]);

  if (archived) {
    return { archived, weather: null, loading: false, refreshing: false, error: null, refresh };
  }

  return { archived, weather: weatherForToday(weather), loading, refreshing, error, refresh };
}
