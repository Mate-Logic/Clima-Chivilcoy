import { getCurrentWeather } from "./source";
import { getIntaSnapshot } from "./inta";
import { getLw6eqgSnapshot } from "./lw6eqg";
import { getSmnAlerts, getSmnForecast } from "./smn";
import { combineStations } from "./ensemble";
import type { CurrentWeather } from "./types";

const TTL_MS = 60_000;
const INCOMPLETE_TTL_MS = 15_000;
const STATION_COUNT = 3;
const STALE_LIMIT_MS = 15 * 60_000;

export interface WeatherResult {
  data: CurrentWeather;
  fresh: boolean;
}

let cache: {
  data: CurrentWeather;
  fresh: boolean;
  storedAt: number;
  expires: number;
} | null = null;
let pending: Promise<CurrentWeather | null> | null = null;

async function fetchWeather(): Promise<CurrentWeather> {
  const [current, inta, lw6eqg, alerts, smnForecast] = await Promise.all([
    getCurrentWeather(),
    getIntaSnapshot().catch(() => null),
    getLw6eqgSnapshot().catch(() => null),
    getSmnAlerts().catch(() => ({ alerts: [], unavailable: true })),
    getSmnForecast().catch(() => []),
  ]);
  const combined = combineStations(current, [inta, lw6eqg]);
  return {
    ...combined,
    alerts: alerts.alerts,
    smnAlertsUnavailable: alerts.unavailable,
    smnForecast: smnForecast ?? [],
  };
}

function isComplete(data: CurrentWeather): boolean {
  const reporting = data.sources.filter(
    (station) => station.temperature !== null,
  );
  if (reporting.length === STATION_COUNT) return true;
  console.warn(
    `[fuentes] lectura incompleta, con datos: ${reporting.map((station) => station.key).join(", ") || "ninguna"}`,
  );
  return false;
}

function refreshWeather(): Promise<CurrentWeather | null> {
  pending ??= fetchWeather()
    .catch(() => null)
    .finally(() => {
      pending = null;
    });
  return pending;
}

function withElapsedAge(
  data: CurrentWeather,
  elapsedMs: number,
): CurrentWeather {
  if (data.sourceUpdatedSeconds === null) return data;
  return {
    ...data,
    sourceUpdatedSeconds:
      data.sourceUpdatedSeconds + Math.round(elapsedMs / 1000),
  };
}

export async function getWeather(): Promise<WeatherResult | null> {
  const now = Date.now();

  if (cache && cache.expires > now) {
    return { data: cache.data, fresh: cache.fresh };
  }

  const data = await refreshWeather();

  if (data && data.stationCount > 0) {
    const fresh = isComplete(data);
    const ttl = fresh ? TTL_MS : INCOMPLETE_TTL_MS;
    cache = { data, fresh, storedAt: now, expires: now + ttl };
    return { data, fresh };
  }

  if (cache && now - cache.storedAt < STALE_LIMIT_MS) {
    return {
      data: withElapsedAge(cache.data, now - cache.storedAt),
      fresh: false,
    };
  }

  if (data && (data.alerts.length > 0 || data.smnForecast.length > 0)) {
    return { data, fresh: false };
  }

  return null;
}
