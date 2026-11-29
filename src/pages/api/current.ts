import type { APIRoute } from "astro";
import { getWeather } from "../../lib/weather";
import type { CurrentWeather } from "../../lib/types";

export const prerender = false;

const BROWSER_CACHE_CONTROL = "public, max-age=0, must-revalidate";
const FRESH_CDN_CACHE_CONTROL =
  "public, s-maxage=60, stale-while-revalidate=120";
const DEGRADED_CDN_CACHE_CONTROL = "public, s-maxage=30";

function json(data: CurrentWeather, cdnCacheControl: string): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": BROWSER_CACHE_CONTROL,
      "Vercel-CDN-Cache-Control": cdnCacheControl,
    },
  });
}

export const GET: APIRoute = async () => {
  const result = await getWeather();

  if (result) {
    return json(
      result.data,
      result.fresh ? FRESH_CDN_CACHE_CONTROL : DEGRADED_CDN_CACHE_CONTROL,
    );
  }

  return new Response(
    JSON.stringify({ error: "No se pudo obtener el clima" }),
    {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    },
  );
};
