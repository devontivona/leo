// The contract between the TRMNL wiring and the screen design. Plain data, no
// runtime imports. The design is a pure server component: (data: ScreenData) → JSX.

export const SCREEN_WIDTH = 1872;
export const SCREEN_HEIGHT = 1404;

export type ScreenKind = "feed" | "nap" | "bedtime" | "diaper";

/** Something that really happened (or is happening). Times are ISO UTC. */
export interface ScreenEvent {
  id: string;
  kind: ScreenKind;
  startAt: string;
  endAt: string | null; // null = still running (nap/bedtime/feed) or instant (diaper)
  running: boolean;
  title: string; // "Nap", "Fed", "Bedtime", "Diaper"
  detail: string; // "1h 8m", "Bottle • 6 oz", "Nursed • 15 min", "wet"
}

/** Something the AI expects later today. Times are ISO UTC. */
export interface PlanItem {
  id: string;
  kind: "feed" | "nap" | "bedtime";
  startAt: string;
  endAt: string | null; // naps have an end; feeds and bedtime don't
  title: string; // "Nap 3", "Bottle", "Solids", "Bedtime"
  detail: string; // short, ≤ 40 chars; may be ""
}

export interface ScreenData {
  now: string; // ISO UTC
  timeZone: string; // IANA; format every time with this, never the server's zone
  state: { kind: "awake" | "napping" | "asleep"; since: string | null };
  /** Today so far, oldest first. Starts with last night's bedtime when known. */
  recent: ScreenEvent[];
  /**
   * The rest of today, soonest first. Empty when asleep or there's no plan.
   * The first item can already have started: naps are usually logged only after
   * they end, so a nap whose time has come means "probably asleep right now".
   */
  plan: PlanItem[];
  /** One line in Leo's first-person voice, ≤ 90 chars. May be "". */
  headline: string;
  /** "stale" = the AI failed and this is the last good plan; "none" = no plan. */
  planStatus: "fresh" | "stale" | "none";
}
