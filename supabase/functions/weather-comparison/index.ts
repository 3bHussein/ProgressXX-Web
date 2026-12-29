const origin = "https://3bhussein.github.io";
const comparisonPoint = "31.20,29.92";
const cacheMs = 10 * 60 * 1000;
const cors = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Vary": "Origin",
};

type Hour = {
  time_epoch: number;
  temp_c: number;
  chance_of_rain: number;
  precip_mm: number;
  condition: { text: string };
};
type Forecast = {
  location: { tz_id: string };
  current: {
    last_updated_epoch: number;
    temp_c: number;
    precip_mm: number;
    condition: { text: string };
  };
  forecast: { forecastday: { hour: Hour[] }[] };
};

function response(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { ...cors, "Cache-Control": "no-store" },
  });
}

async function loadForecast(key: string) {
  const url = new URL("https://api.weatherapi.com/v1/forecast.json");
  url.search = new URLSearchParams({ key, q: comparisonPoint, days: "2", aqi: "no", alerts: "no" }).toString();
  const upstream = await fetch(url, { signal: AbortSignal.timeout(6000), redirect: "error" });
  if (!upstream.ok) throw new Error("Forecast request failed");
  const data = await upstream.json() as Forecast;
  const now = Math.floor(Date.now() / 3600000) * 3600;
  return {
    source: "WeatherAPI.com",
    point: { latitude: 31.20, longitude: 29.92 },
    timezone: data.location.tz_id,
    fetchedAt: Date.now(),
    current: {
      time: data.current.last_updated_epoch,
      temperature: data.current.temp_c,
      precipitationMm: data.current.precip_mm,
      condition: data.current.condition.text,
    },
    hourly: data.forecast.forecastday.flatMap(day => day.hour)
      .filter(hour => hour.time_epoch >= now && hour.time_epoch < now + 86400)
      .map(hour => ({
        time: hour.time_epoch,
        temperature: hour.temp_c,
        rainChance: hour.chance_of_rain,
        precipitationMm: hour.precip_mm,
        condition: hour.condition.text,
      })),
  };
}

let cache: Awaited<ReturnType<typeof loadForecast>> | undefined;
let pending: ReturnType<typeof loadForecast> | undefined;

Deno.serve(async request => {
  const callerOrigin = request.headers.get("origin");
  if (callerOrigin && callerOrigin !== origin) return response({ error: "Origin denied" }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "GET") return response({ error: "Method not allowed" }, 405);

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return response({ error: "Sign in required" }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return response({ error: "Comparison not configured" }, 503);
  try {
    const auth = await fetch(new URL("/auth/v1/user", supabaseUrl), {
      headers: { authorization, apikey: anonKey },
      signal: AbortSignal.timeout(4000),
      redirect: "error",
    });
    if (!auth.ok) return response({ error: "Sign in required" }, auth.status >= 500 ? 503 : 401);
    const user = await auth.json();
    if (user.role !== "authenticated" || user.is_anonymous) return response({ error: "Sign in required" }, 401);
  } catch {
    return response({ error: "Sign-in verification unavailable" }, 503);
  }

  const key = Deno.env.get("WEATHERAPI_KEY");
  if (!key) return response({ error: "Comparison not configured" }, 503);
  if (cache && Date.now() - cache.fetchedAt < cacheMs) return response(cache);

  try {
    pending ??= loadForecast(key).then(result => cache = result).finally(() => { pending = undefined; });
    return response(await pending);
  } catch {
    return response({ error: "Comparison forecast unavailable" }, 502);
  }
});
