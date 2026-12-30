// Keeps the TRMNL display moving when nobody is logging anything: "now" advances
// and overdue plans get redone. It calls the route over HTTP so hot reloads always
// run current code. New entries trigger their own refresh right away.
const TICK_MS = 5 * 60_000;

export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const g = globalThis as typeof globalThis & { __leoTrmnlTick?: NodeJS.Timeout };
  clearInterval(g.__leoTrmnlTick);
  g.__leoTrmnlTick = setInterval(() => {
    const token = process.env.LEO_DISPLAY_TOKEN;
    if (!token || !process.env.LARAPAPER_PLUGIN_UUID) return;
    fetch(`http://127.0.0.1:${process.env.PORT ?? 3000}/api/trmnl/refresh?timer=1`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30_000),
    }).catch((e) => console.error("[trmnl] tick failed:", e instanceof Error ? e.message : e));
  }, TICK_MS);
  g.__leoTrmnlTick.unref();
}
