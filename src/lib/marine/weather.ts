// Marine forecast from the free National Weather Service API (api.weather.gov). Cached 30 minutes; null on any failure.
type Period = { name: string; temperature: number; temperatureUnit: string; windSpeed: string; windDirection: string; shortForecast: string; isDaytime: boolean };
const cache = new Map<string, { at: number; periods: Period[] }>();
export const LAKE_ST_CLAIR = { lat: 42.47, lng: -82.76, name: "Lake St. Clair" };

export async function forecast(lat = LAKE_ST_CLAIR.lat, lng = LAKE_ST_CLAIR.lng): Promise<Period[] | null> {
  const k = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.periods;
  try {
    const h = { "User-Agent": "BigPivotMarine/1.0 (marine app)", Accept: "application/geo+json" };
    const pt = await fetch(`https://api.weather.gov/points/${k}`, { headers: h, signal: AbortSignal.timeout(5000) });
    if (!pt.ok) return hit?.periods ?? null;
    const url = (await pt.json())?.properties?.forecast as string | undefined;
    if (!url) return null;
    const fc = await fetch(url, { headers: h, signal: AbortSignal.timeout(5000) });
    if (!fc.ok) return hit?.periods ?? null;
    const periods = ((await fc.json())?.properties?.periods ?? []).slice(0, 6) as Period[];
    cache.set(k, { at: Date.now(), periods });
    return periods;
  } catch {
    return hit?.periods ?? null;
  }
}
export const roughWeather = (p: Period) => /storm|thunder|gale|small craft/i.test(p.shortForecast) || parseInt(p.windSpeed.split(" to ").pop() ?? "0") >= 20;
