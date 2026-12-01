import { isRainWeatherCode } from "./weather-codes";
import type { ForecastEntry } from "./weather-response";

export function hasRainSignal(forecast: ForecastEntry): boolean {
  return (
    isRainWeatherCode(forecast.code) ||
    (forecast.precipPct ?? 0) >= 35 ||
    (forecast.precipMm ?? 0) >= 1
  );
}

export function hasHotDailyHigh(forecast: ForecastEntry): boolean {
  return forecast.maxC >= 27;
}

export function hasCoolDailyLow(forecast: ForecastEntry): boolean {
  return (forecast.feelsMinC ?? forecast.minC) <= 15;
}
