import { WEBCAM_URL } from "astro:env/server";
import type { CurrentWeather, Forecast } from "./types";
import { getConditionMaterialIcon } from "./translate";

const BASE_URL = "https://climachivilcoy.com.ar/";

const USER_AGENT =
  "ClimaChivilcoy/0.1 (+https://github.com/Bernard2806/Clima-Chivilcoy)";

export interface WebcamImage {
  body: Uint8Array;
  contentType: string;
  fetchedAt: number;
}

const DASHBOARD_URL = `${BASE_URL}?ajax=1`;
const TIMEOUT_MS = 8000;

const ENTITIES: Array<[string, string]> = [
  ["&deg;", "\u00b0"],
  ["&deg", "\u00b0"],
  ["&nbsp;", " "],
  ["&amp;", "&"],
  ["&minus;", "-"],
];

export function htmlToText(html: string): string {
  let text = html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  for (const [entity, value] of ENTITIES) {
    text = text.split(entity).join(value);
  }
  return text.replace(/\s+/g, " ").trim();
}

function toNumber(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = Number.parseFloat(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function pick(text: string, pattern: RegExp): string | null {
  return text.match(pattern)?.[1]?.trim() ?? null;
}

function pickNumber(text: string, pattern: RegExp): number | null {
  return toNumber(pick(text, pattern));
}

function cardText(html: string, name: string): string {
  const start = html.indexOf(`class="card-${name}"`);
  if (start === -1) return "";
  const end = html.indexOf('class="celda-tarjeta"', start);
  return htmlToText(`<div ${html.slice(start, end === -1 ? undefined : end)}`);
}

async function fetchDashboard(): Promise<string> {
  try {
    const response = await fetch(DASHBOARD_URL, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return "";
    return await response.text();
  } catch {
    return "";
  }
}

function parseUpdatedSeconds(html: string): number | null {
  const measured = pickNumber(html, /data-ts-datos="(\d+)"/);
  const served = pickNumber(html, /data-ts-server="(\d+)"/);
  if (!measured || !served) return null;
  return Math.max(0, served - measured);
}

function normalizeTrend(value: number | null): string | null {
  if (value === null) return null;
  if (value === 0) return "estable";
  return value > 0 ? `+${value}` : `${value}`;
}

function titleCase(value: string | null): string | null {
  if (!value) return null;
  const lower = value.toLocaleLowerCase("es-AR");
  return lower.charAt(0).toLocaleUpperCase("es-AR") + lower.slice(1);
}

function parseForecast(html: string): Forecast {
  const block =
    html.match(/<span class="cc-pronostico-hoy"[\s\S]*?<\/span>/)?.[0] ?? "";
  const text = htmlToText(block);
  const condition = pick(
    block,
    /<strong>\s*([^<(]+?)\s*(?:\([^)]*\))?\s*<\/strong>/,
  );
  const max = pickNumber(text, /Máx (-?[\d.]+)/);
  const min = pickNumber(text, /Mín (-?[\d.]+)/);
  const rainProbability = pickNumber(text, /Prob\. lluvia (\d+)%/);
  const iconPath = pick(block, /<img[^>]+src="([^"]+)"/);
  const materialIcon = getConditionMaterialIcon(condition);
  const details = [
    max === null ? null : `Máx ${max} °C`,
    min === null ? null : `Mín ${min} °C`,
    rainProbability === null ? null : `Prob. de lluvia ${rainProbability}%`,
  ].filter((detail): detail is string => detail !== null);

  return {
    temperature: max,
    summary: condition,
    icon: iconPath ? new URL(iconPath, BASE_URL).href : null,
    iconName: materialIcon.icon,
    iconTheme: materialIcon.theme,
    period: condition ? "Hoy" : null,
    periodOffsetDays: condition ? 0 : null,
    condition,
    details,
    stationName: "ClimaChivilcoy",
    stationLocation: "Barrio Alsina",
  };
}

export async function getCurrentWeather(): Promise<CurrentWeather> {
  const html = await fetchDashboard();

  const temperature = cardText(html, "temp");
  const humidity = cardText(html, "humedad");
  const rain = cardText(html, "lluvia");
  const wind = cardText(html, "viento");
  const pressure = cardText(html, "presion");
  const sky = cardText(html, "uv");

  return {
    source: "ClimaChivilcoy",
    fetchedAt: new Date().toISOString(),
    sourceUpdatedSeconds: parseUpdatedSeconds(html),
    temperature: pickNumber(temperature, /Temperatura (-?[\d.]+) ?°C/),
    temperatureMax: pickNumber(temperature, /Máx (-?[\d.]+)°/),
    temperatureMin: pickNumber(temperature, /Mín (-?[\d.]+)°/),
    feelsLike: pickNumber(temperature, /Sensación Térmica (-?[\d.]+)/),
    humidity: pickNumber(humidity, /Humedad (\d+) ?%/),
    humidityMax: pickNumber(humidity, /Máx (\d+)%/),
    humidityMin: pickNumber(humidity, /Mín (\d+)%/),
    dewpoint: pickNumber(humidity, /Punto de Rocío (-?[\d.]+) ?°C/),
    dewpointTrend: null,
    pressure: pickNumber(pressure, /Presión ([\d.]+) ?hPa/),
    pressureTrend: normalizeTrend(
      pickNumber(pressure, /([+-]?[\d.]+) hPa\/h/),
    ),
    windAvg: pickNumber(wind, /Viento ([\d.]+) ?km\/h/),
    windMax: pickNumber(wind, /MÁX ([\d.]+)/),
    windRun: null,
    rainToday: pickNumber(rain, /Lluvia Hoy ([\d.]+) ?mm/),
    rainMonth: pickNumber(rain, /\bMES ([\d.]+) ?mm/),
    rainRate: pickNumber(rain, /INTENSIDAD \(10m\) ([\d.]+) ?mm\/h/),
    sunrise: null,
    sunset: null,
    daylight: null,
    moonPhase: titleCase(
      pick(html, /<div class="cielo-sub-txt">([^<]+)<\/div>/),
    ),
    moonLuminance: null,
    moonrise: null,
    moonset: null,
    forecast: parseForecast(html),
    sources: [],
    stationCount: 1,
    alerts: [],
    smnForecast: [],
  };
}

export async function getWebcam(): Promise<WebcamImage | null> {
  if (!WEBCAM_URL) return null;
  try {
    const response = await fetch(WEBCAM_URL, {
      headers: { "User-Agent": USER_AGENT, Accept: "image/jpeg,image/*,*/*" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    if (!buffer.byteLength) return null;
    return {
      body: new Uint8Array(buffer),
      contentType: response.headers.get("Content-Type") ?? "image/jpeg",
      fetchedAt: Date.now(),
    };
  } catch {
    return null;
  }
}
