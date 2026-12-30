// Pure formatting helpers for the schedule. No React, no server imports — all
// display logic in the viewer's local timezone (we store UTC; see AGENTS.md).
import type { EventDTO } from "./types";

/** A Date → the value a native datetime-local input expects (local, no tz). */
export function toLocalInputValue(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** A Date → the value a native date (date-only, no time component) input
 *  expects (local, no tz) — e.g. "2026-11-24". */
export function toLocalDateInputValue(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** A date-only input value ("YYYY-MM-DD") → an ISO-UTC timestamp at local
 *  noon on that date. Food Journal doesn't display or care about
 *  time-of-day (see FoodJournalList), only which day an entry falls under —
 *  anchoring to local noon (not local/UTC midnight) keeps that day assignment
 *  stable across every timezone, since noon is as far as you can get from
 *  both the previous and next day's UTC boundary. Don't use
 *  `new Date("YYYY-MM-DD")` directly: that string form parses as UTC
 *  midnight, which shifts to the previous local day west of UTC. */
export function dateOnlyInputToLocalNoonISO(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}

/** ISO → local clock time, e.g. "2:40 PM". */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** A start→end range for the timeline's leading time column. Naps and bedtime
 *  care about both ends (wake-window tracking needs to see exactly when a nap
 *  ended, not just how long it was), so this collapses a shared AM/PM suffix
 *  ("2:42–3:06 PM") and keeps both suffixes when they differ ("11:50 AM–12:10
 *  PM"). A still-running event shows just its start, with an arrow. */
export function formatTimeRange(startIso: string, endIso: string | null): string {
  const start = formatTime(startIso);
  if (!endIso) return `${start} →`;
  const end = formatTime(endIso);
  const [, startSuffix] = start.split(" ");
  const [, endSuffix] = end.split(" ");
  if (startSuffix && startSuffix === endSuffix) {
    return `${start.split(" ")[0]}–${end}`;
  }
  return `${start}–${end}`;
}

/** A stable per-local-day key for grouping. */
export function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** "Today" / "Yesterday" / "Wed, Jun 4" heading for a day group. */
export function dayHeading(iso: string): string {
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return new Date(iso).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}

/** A finished duration in words: "18 min" / "1h 12m". */
export function formatDurationWords(ms: number): string {
  const mins = Math.max(0, Math.round(ms / 60000));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** ml stored, oz displayed (bottles are commonly measured/marked in oz in the
 *  US) — one decimal place, trimmed ("4 oz" not "4.0 oz", but "3.5 oz" kept). */
export function mlToOz(ml: number): string {
  const oz = ml / 29.5735;
  const rounded = Math.round(oz * 10) / 10;
  return (rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)) + " oz";
}

/** Solids are STORED in teaspoons (solid_tsp) but DISPLAYED in tablespoons
 *  (1 tbsp = 3 tsp), trimmed ("2 tbsp" not "2.0 tbsp"; 8 tsp -> "2.67 tbsp"). */
export function formatTsp(tsp: number): string {
  const tbsp = Math.round((tsp / 3) * 100) / 100;
  const str = tbsp % 1 === 0 ? tbsp.toFixed(0) : String(tbsp);
  return `${str} tbsp`;
}

/** Feed sources as a phrase: "Left + Right", "Bottle 3 oz", "Left + Solids 2 tbsp". */
export function feedSources(e: EventDTO): string {
  const parts: string[] = [];
  if (e.fedLeft) parts.push("Left");
  if (e.fedRight) parts.push("Right");
  if (e.fedBottle) parts.push(e.bottleMl != null ? `Bottle ${mlToOz(e.bottleMl)}` : "Bottle");
  if (e.fedSolid) parts.push(e.solidTsp != null ? `Solids ${formatTsp(e.solidTsp)}` : "Solids");
  return parts.join(" + ");
}

/** True for a feed whose only source is solids (no breast, no bottle) — logged
 *  as an instant amount (see FeedForm), not a timed nursing session. */
function isSolidOnlyFeed(e: EventDTO): boolean {
  return Boolean(e.fedSolid) && !e.fedLeft && !e.fedRight && !e.fedBottle;
}

/** True for a feed whose only source is a bottle (no breast, no solids) —
 *  logged as an instant amount (see FeedForm), not a timed nursing session. */
function isBottleOnlyFeed(e: EventDTO): boolean {
  return Boolean(e.fedBottle) && !e.fedLeft && !e.fedRight && !e.fedSolid;
}

/** True for a feed whose only source is the breast — left and/or right, no
 *  bottle, no solids. Unlike solids-only/bottle-only (instant amounts), this
 *  is a timed nursing session, so its detail carries a duration rather than
 *  an amount (see rowDetail). */
function isBreastOnlyFeed(e: EventDTO): boolean {
  return Boolean(e.fedLeft || e.fedRight) && !e.fedBottle && !e.fedSolid;
}

/** Diaper contents: "wet" / "dirty" / "wet + dirty" / "dry". */
export function diaperWord(e: EventDTO): string {
  if (e.pee && e.poo) return "wet + dirty";
  if (e.pee) return "wet";
  if (e.poo) return "dirty";
  return "dry";
}

/** Feed title: always "Fed", for every feed (breast alone, bottle-only,
 *  solids-only, or any combined sources) — the source (Solids/Bottle) is
 *  carried in the detail line instead (see rowDetail). */
export function rowTitle(e: EventDTO): string {
  if (e.type === "feed") return "Fed";
  if (e.type === "sleep") return "Nap";
  if (e.type === "bedtime") return "Bedtime";
  return "Diaper";
}

/** The detail line for a timeline row (handles in-progress timers). Naps and
 *  bedtime show their start/end in the leading time column (see
 *  formatTimeRange), so here they just need the duration. Feeds are kept
 *  minimal: a breast-only (nursing) session shows "Nursed • <duration>"
 *  (e.g. "Nursed • 15 min"), left/right unspecified; a bottle shows its
 *  volume, and solids their amount, in place of the plain duration — a feed
 *  can combine a nursing/bottle duration with a solids amount logged on the
 *  same entry (e.g. "left · 2 tbsp solids · 18 min"). A solids-only or
 *  bottle-only feed is logged as an instant amount (see FeedForm), not a
 *  timed session, so it skips the duration/"feeding…" language entirely and
 *  just shows "Solids • <amount>" / "Bottle • <amount>" (e.g. "Solids • 2
 *  tsp", "Bottle • 4 oz") next to the plain "Fed" title — terser than the
 *  multi-source phrasing below, which is unchanged. A breast-only feed still
 *  running shows "Nursing…". */
export function rowDetail(e: EventDTO): string {
  if (e.type === "diaper") return diaperWord(e);
  const running = e.endAt === null;
  if (e.type === "feed") {
    // Solids-only/bottle-only feeds are logged as instants (see FeedForm), so
    // `running` shouldn't normally happen here — but handle it defensively
    // rather than silently dropping the amount.
    if (isSolidOnlyFeed(e)) {
      const amount = e.solidTsp != null ? `Solids • ${formatTsp(e.solidTsp)}` : "Solids";
      return running ? `${amount} feeding…` : amount;
    }
    if (isBottleOnlyFeed(e)) {
      const amount = e.bottleMl != null ? `Bottle • ${mlToOz(e.bottleMl)}` : "Bottle";
      return running ? `${amount} feeding…` : amount;
    }
    if (isBreastOnlyFeed(e)) {
      if (running) return "Nursing…";
      const dur = formatDurationWords(Date.parse(e.endAt!) - Date.parse(e.startAt));
      return `Nursed • ${dur}`;
    }
    const amounts: string[] = [];
    if (e.fedBottle) amounts.push(e.bottleMl != null ? mlToOz(e.bottleMl) : "Bottle");
    if (e.fedSolid) amounts.push(e.solidTsp != null ? `${formatTsp(e.solidTsp)} solids` : "solids");
    if (amounts.length) {
      const label = amounts.join(" + ");
      if (running) return `${label} · feeding…`;
      const dur = formatDurationWords(Date.parse(e.endAt!) - Date.parse(e.startAt));
      return `${label} · ${dur}`;
    }
    if (running) return "feeding…";
    return formatDurationWords(Date.parse(e.endAt!) - Date.parse(e.startAt));
  }
  if (e.type === "bedtime") {
    if (running) return "asleep…";
    return formatDurationWords(Date.parse(e.endAt!) - Date.parse(e.startAt));
  }
  // sleep (nap)
  return running ? "napping…" : formatDurationWords(Date.parse(e.endAt!) - Date.parse(e.startAt));
}

/** The leading time column for a row: a start–end range for naps/bedtime
 *  (so wake-window tracking can see exactly when a nap ended), a bare start
 *  time for feeds/diapers (they're points, not spans people watch the end of). */
export function rowTime(e: EventDTO): string {
  if (e.type === "sleep" || e.type === "bedtime") return formatTimeRange(e.startAt, e.endAt);
  return formatTime(e.startAt);
}
