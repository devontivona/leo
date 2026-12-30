import "server-only";
import { createHash } from "node:crypto";
import { pushImage, setWakeInterval } from "./larapaper";
import { renderScreen } from "./render";
import { ensurePlan, getScreenData } from "./screen-data";
import { minuteOfDay } from "./time";
import type { ScreenData } from "./types";

export interface RefreshResult { planned: boolean; pushed: boolean; bytes: number; error?: string }

const DAY_SECONDS = Number(process.env.TRMNL_REFRESH_SECONDS) || 300;

/** How long the X should sleep: often by day, rarely overnight. */
export function wakeSeconds(data: Pick<ScreenData, "state" | "now" | "timeZone">): number {
  if (data.state.kind !== "asleep") return DAY_SECONDS;
  const m = minuteOfDay(data.now, data.timeZone);
  return m >= 5 * 60 && m < 12 * 60 ? DAY_SECONDS : 3600; // he could be up any minute after 5
}

/**
 * For the timer: skip it while the X is sleeping an hour at a time, so the database
 * can sleep too. Anything logged still redraws right away.
 */
export function isTimerIdle(): boolean {
  if (!state.last) return false;
  const now = new Date().toISOString();
  return wakeSeconds({ ...state.last, now }) > DAY_SECONDS && Date.parse(now) - Date.parse(state.last.now) < 50 * 60_000;
}

async function run(force: boolean): Promise<RefreshResult> {
  const { planned, error } = await ensurePlan({ force });
  const png = await renderScreen();
  const hash = createHash("sha256").update(png).digest("hex");
  const pushed = state.lastHash !== hash;
  if (pushed) {
    await pushImage(png);
    state.lastHash = hash; // unchanged screens aren't re-sent, so the X skips the redraw
  }
  const { state: leo, now, timeZone } = await getScreenData();
  await setWakeInterval(wakeSeconds({ state: leo, now, timeZone }));
  state.last = { state: leo, now, timeZone };
  return { planned, pushed, bytes: png.length, error };
}

// One refresh at a time; requests that arrive meanwhile share a single re-run,
// which sees everything logged before it starts. On globalThis to survive HMR.
interface State { running: Promise<RefreshResult> | null; queued: Promise<RefreshResult> | null; force: boolean; lastHash?: string; last?: Pick<ScreenData, "state" | "now" | "timeZone"> }
const g = globalThis as typeof globalThis & { __leoTrmnl?: State };
const state: State = (g.__leoTrmnl ??= { running: null, queued: null, force: false });

export function refreshDisplay(opts: { force?: boolean } = {}): Promise<RefreshResult> {
  const start = (force: boolean) => {
    const p = run(force).finally(() => { state.running = null; });
    state.running = p;
    return p;
  };
  if (!state.running) return start(Boolean(opts.force));
  state.force ||= Boolean(opts.force);
  state.queued ??= state.running.catch(() => {}).then(() => {
    const force = state.force;
    state.queued = null;
    state.force = false;
    return start(force);
  });
  return state.queued;
}

/** For after(): never throws, and does nothing until the display is set up. */
export async function refreshDisplayQuietly(): Promise<void> {
  if (!process.env.LARAPAPER_PLUGIN_UUID) return;
  try {
    await refreshDisplay();
  } catch (e) {
    console.error("[trmnl] refresh failed:", e instanceof Error ? e.message : e);
  }
}

