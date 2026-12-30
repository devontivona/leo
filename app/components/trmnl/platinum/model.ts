// What the screen says, worked out from the data. All copy is Leo talking.
import { clock } from "@/lib/trmnl/time";
import type { PlanItem, ScreenData, ScreenEvent } from "@/lib/trmnl/types";
import { formatDurationWords } from "../../schedule/format";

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
  eyebrow: string; // what the big time means, ≤ 22 chars
  at: Clock;
}

/** A nap the plan says has begun. Naps are logged once they end, so "awake" can lag. */
export function presumedNap(d: ScreenData): PlanItem | null {
  const p = d.plan[0];
  return d.state.kind === "awake" && p && p.kind === "nap" && ms(p.startAt) <= ms(d.now) ? p : null;
}

/** The presumed nap's planned end has passed, so he's probably up again. */
export function presumedUp(d: ScreenData): boolean {
  const nap = presumedNap(d);
  return Boolean(nap?.endAt && ms(nap.endAt) <= ms(d.now));
}

export function heroOf(d: ScreenData): Hero | null {
  const item = d.plan[0];
  if (!item) return null;
  const tz = d.timeZone;
  const asleep = presumedNap(d);
  if (asleep?.endAt) {
    const over = presumedUp(d);
    return { item, label: over ? "All Done, Probably" : "On Now, Probably", eyebrow: over ? "Expected up at" : "Waking up around", at: split(asleep.endAt, tz) };
  }
  const due = ms(item.startAt) <= ms(d.now);
  // "6 oz, served around": how much to warm up is the useful part of a bottle.
  const oz = item.kind === "feed" ? item.detail.match(/\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*oz\b/i)?.[0] : undefined;
  const eyebrow = oz ? `${oz}, ${due ? "expected at" : "served around"}` : due ? "Was expected at" : { nap: "Falling asleep around", feed: /nurs/i.test(item.title) ? "Nursing around" : "Served around", bedtime: "Lights out around" }[item.kind];
  return { item, label: due ? "Due Now" : "Up Next", eyebrow, at: split(item.startAt, tz) };
}

export interface Status {
  lead: string;
  since: Clock | null;
  caption: string;
  progress: number | null;
  /** The website has room to say what the bar measures (above it) and what's left (below). */
  bar: { title: string; left: string };
}

const UP_TO_ME = "Time remaining: that's up to me.";

export function statusOf(d: ScreenData): Status {
  const tz = d.timeZone;
  const since = d.state.since ? split(d.state.since, tz) : null;
  const guess = presumedNap(d);
  if (guess) {
    const over = presumedUp(d);
    return { lead: over ? "Probably just woke up" : "Probably asleep", since: null, caption: "I file my nap reports afterwards.", progress: null, bar: { title: over ? "Waking up, probably" : "Nap in progress, probably", left: "I file my nap reports afterwards." } };
  }
  if (d.state.kind === "napping") return { lead: since ? "Napping since" : "Napping", since, caption: UP_TO_ME, progress: null, bar: { title: "Nap in progress", left: UP_TO_ME } };
  if (d.state.kind === "asleep") return { lead: since ? "Asleep since" : "Asleep", since, caption: UP_TO_ME, progress: null, bar: { title: "Night sleep in progress", left: UP_TO_ME } };
  const lead = since ? "Awake since" : "I'm awake";
  const sleep = d.plan.find((p) => p.kind !== "feed");
  if (!sleep || !d.state.since) return { lead, since, caption: "Time until my next nap: still calculating.", progress: null, bar: { title: "Time until my next nap", left: "Still calculating." } };
  const from = ms(d.state.since);
  const progress = Math.min(1, Math.max(0, (ms(d.now) - from) / Math.max(1, ms(sleep.startAt) - from)));
  const caption = `${Math.round(progress * 100)}% sleepy`;
  const left = ms(sleep.startAt) - ms(d.now);
  return {
    lead, since, progress, caption,
    bar: {
      title: sleep.kind === "bedtime" ? "Time until bedtime" : "Time until my next nap",
      left: `${left >= 60_000 ? `About ${formatDurationWords(left)} left` : "Any minute now"}, ${caption}`,
    },
  };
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
