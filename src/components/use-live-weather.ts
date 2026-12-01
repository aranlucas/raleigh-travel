"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { WEATHER_REFRESH_MS, type WeatherResponse } from "@/lib/weather";
import { weatherResponse } from "@/lib/weather-response";

const weatherError =
  "Latest weather is temporarily unavailable. Showing the last forecast or general packing guidance.";

export function useLiveWeather() {
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const lastSuccess = useRef(0);

  const refresh = useCallback(async () => {
    if (inFlight.current) {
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
    const onRefresh = () => {
      refresh().catch(() => {
        setError(weatherError);
      });
    };

    const initial = window.setTimeout(onRefresh, 0);
    const interval = window.setInterval(onRefresh, WEATHER_REFRESH_MS);

    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastSuccess.current >= WEATHER_REFRESH_MS
      ) {
        onRefresh();
      }
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onRefresh);

    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onRefresh);
    };
  }, [refresh]);

  return { weather, loading, refreshing, error, refresh };
}
