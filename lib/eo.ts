import "server-only";
import { EOClient, discoverEOs } from "eo-client";
import type { DiscoveredEO } from "eo-client";
import { readJSON, writeJSON } from "./photo-store";

// Leo talks to the EO frame (~/projects/eo, docs/eo-api.md) as an HTTP appliance on the
// LAN. Only the server does: the browser may be anywhere, and couldn't call a plain-HTTP
// device from an HTTPS page anyway.

const CHECK_EVERY_MS = 60_000; // how long to trust that the frame is still there
const GIVE_UP_MS = 30_000; // how long to wait before searching the network again

const memory = globalThis as { __eo?: { frame: DiscoveredEO | null; at: number; finding?: Promise<DiscoveredEO | null> } };

/** A cheap "are you there?" at an address. */
async function ask(baseUrl: string): Promise<DiscoveredEO | null> {
  try {
    const { id, name } = await new EOClient({ baseUrl, timeoutMs: 1500 }).getInfo();
    return { id, name, baseUrl };
  } catch {
    return null;
  }
}

/** Searching the network takes about 5 seconds, so try the last known address first. */
async function find(): Promise<DiscoveredEO | null> {
  const last = await readJSON<DiscoveredEO>("frame");
  const known = last && (await ask(last.baseUrl));
  if (known) return known;
  const hosts = process.env.EO_HOSTS?.split(",").map((h) => h.trim()).filter(Boolean);
  const [found = null] = await discoverEOs({ hosts });
  if (found) await writeJSON("frame", found);
  return found;
}

/** The frame, or null if it's off or not on the network. */
export async function findFrame(): Promise<DiscoveredEO | null> {
  const m = (memory.__eo ??= { frame: null, at: 0 });
  if (Date.now() - m.at < (m.frame ? CHECK_EVERY_MS : GIVE_UP_MS)) return m.frame;
  m.finding ??= find()
    .then((frame) => {
      m.frame = frame;
      m.at = Date.now();
      return frame;
    })
    .finally(() => (m.finding = undefined));
  return m.finding;
}

/** Check again next time, because a request to the frame just failed. */
export function forgetFrame(): void {
  if (memory.__eo) memory.__eo.at = 0;
}

export function eoClient(baseUrl: string, timeoutMs?: number): EOClient {
  return new EOClient({ baseUrl, timeoutMs });
}
