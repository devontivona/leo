// What the screen says, worked out from the data. All copy is Leo talking.
import { clock } from "@/lib/trmnl/time";
import type { PlanItem, ScreenData, ScreenEvent } from "@/lib/trmnl/types";

const ms = (iso: string) => Date.parse(iso);

export interface Clock { time: string; half: string }
/** "1:45 PM" → { time: "1:45", half: "PM" } */
export function split(iso: string, timeZone: string): Clock {
  const [time, half = ""] = clock(iso, timeZone).split(/\s/);
  return { time, half };
}

/** Is it light outside, roughly? Picks the view from the window in the pictures. */
export function isDaytime(iso: string, timeZone: string): boolean {
  const h = Number(new Date(iso).toLocaleString("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }));
  return h >= 7 && h < 17;
}

export interface Hero {
  item: PlanItem;
  label: string;
  lead: string; // small words before the big time; "" when it speaks for itself
  at: Clock;
  note: string;
}

/** A nap the plan says has begun. Naps are logged once they end, so "awake" can lag. */
export function presumedNap(d: ScreenData): PlanItem | null {
  const p = d.plan[0];
  return d.state.kind === "awake" && p && p.kind === "nap" && ms(p.startAt) <= ms(d.now) ? p : null;
}

export function heroOf(d: ScreenData): Hero | null {
  const item = d.plan[0];
  if (!item) return null;
  const tz = d.timeZone;
  const asleep = presumedNap(d);
  if (asleep?.endAt) {
    const over = ms(asleep.endAt) <= ms(d.now);
    return { item, label: "On Now, Probably", lead: over ? "Should be up by now" : "Up around", at: split(asleep.endAt, tz), note: `Since about ${clock(item.startAt, tz)}` };
  }
  const due = ms(item.startAt) <= ms(d.now);
  const note = item.endAt ? `Then up around ${clock(item.endAt, tz)}` : "";
  return { item, label: due ? "Due Now" : "Up Next", lead: due ? "Any minute. Planned for" : "", at: split(item.startAt, tz), note: item.detail || note };
}

export interface Status { lead: string; since: Clock | null; caption: string; progress: number | null }

export function statusOf(d: ScreenData): Status {
  const tz = d.timeZone;
  const since = d.state.since ? split(d.state.since, tz) : null;
  const guess = presumedNap(d);
  if (guess) {
    const over = guess.endAt !== null && ms(guess.endAt) <= ms(d.now);
    return { lead: over ? "Probably just woke up" : "Probably asleep", since: null, caption: "I file my nap reports afterwards.", progress: null };
  }
  if (d.state.kind === "napping") return { lead: since ? "Napping since" : "Napping", since, caption: "Time remaining: that's up to me.", progress: null };
  if (d.state.kind === "asleep") return { lead: since ? "Asleep since" : "Asleep", since, caption: "Time remaining: that's up to me.", progress: null };
  const lead = since ? "Awake since" : "I'm awake";
  const sleep = d.plan.find((p) => p.kind !== "feed");
  if (!sleep || !d.state.since) return { lead, since, caption: "Time until my next nap: still calculating.", progress: null };
  const from = ms(d.state.since);
  const progress = Math.min(1, Math.max(0, (ms(d.now) - from) / Math.max(1, ms(sleep.startAt) - from)));
  return { lead, since, progress, caption: `Getting sleepy: ${Math.round(progress * 100)}% complete` };
}

export function headlineOf(d: ScreenData): string {
  if (d.headline.trim()) return d.headline.trim();
  if (d.state.kind === "asleep") return "It is now safe to put your feet up.";
  if (d.state.kind === "napping") return "I am napping. Please use your indoor feet.";
  return d.recent.length ? "I'm making this up as I go today." : "I just started up. Now accepting milk.";
}

const count = (n: number, one: string, many = `${one}s`) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
/** "2 naps, 4 feeds, 2 diapers" */
export function tally(events: ScreenEvent[]): string {
  const of = (k: ScreenEvent["kind"]) => events.filter((e) => e.kind === k).length;
  return [...count(of("nap"), "nap"), ...count(of("feed"), "feed"), ...count(of("diaper"), "diaper")].join(", ");
}
