import "server-only";

const base = () => process.env.LARAPAPER_URL ?? "http://127.0.0.1:4567";

/** Hand the finished PNG to LaraPaper; the X picks it up on its next wake. */
export async function pushImage(png: Buffer): Promise<void> {
  const uuid = process.env.LARAPAPER_PLUGIN_UUID;
  if (!uuid) throw new Error("LARAPAPER_PLUGIN_UUID is not set — run trmnl/setup.sh");
  const res = await fetch(`${base()}/api/plugins/${uuid}/webhook`, {
    method: "POST",
    headers: { "Content-Type": "image/png", Accept: "application/json" },
    body: new Uint8Array(png),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`LaraPaper refused the image: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
}

/** Tell every paired display how long to sleep after its next check-in. */
export async function setWakeInterval(seconds: number): Promise<void> {
  const token = process.env.LARAPAPER_API_TOKEN;
  if (!token) return;
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" };
  const list = await fetch(`${base()}/api/playlists`, { headers, signal: AbortSignal.timeout(10_000) });
  if (!list.ok) throw new Error(`LaraPaper playlists: HTTP ${list.status}`);
  const { data } = (await list.json()) as { data: { id: number; refresh_time: number | null }[] };
  for (const p of data) {
    if (p.refresh_time === seconds) continue;
    const res = await fetch(`${base()}/api/playlists/${p.id}`, {
      method: "PATCH", headers, body: JSON.stringify({ refresh_time: seconds }), signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`LaraPaper playlist ${p.id}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  }
}
