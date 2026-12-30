// Made-up days for designing and testing the screen. Not Leo's real data.
import { zonedToUtc } from "./time";
import type { PlanItem, ScreenData, ScreenEvent, ScreenKind } from "./types";

const TZ = "America/Los_Angeles";
const DAY = "2026-12-29";
const PREV = "2026-12-28";
const at = (hhmm: string, day = DAY) => zonedToUtc(day, hhmm, TZ).toISOString();

let n = 0;
function ev(kind: ScreenKind, title: string, detail: string, start: string, end?: string | null, day = DAY): ScreenEvent {
  return {
    id: `e${n++}`, kind, title, detail, startAt: at(start, day),
    endAt: end ? at(end) : null, running: end === null,
  };
}
function pl(kind: PlanItem["kind"], title: string, detail: string, start: string, end?: string): PlanItem {
  return { id: `p${n++}`, kind, title, detail, startAt: at(start), endAt: end ? at(end) : null };
}

const night = ev("bedtime", "Bedtime", "11h 40m", "18:55", "06:35", PREV);
const morning = [
  night,
  ev("feed", "Fed", "Nursed • 15 min", "06:45", "07:00"),
  ev("diaper", "Diaper", "wet", "07:05"),
  ev("feed", "Fed", "Solids • 3 tbsp", "08:30", "08:30"),
];
const midday = [
  ...morning,
  ev("nap", "Nap", "1h 10m", "09:30", "10:40"),
  ev("feed", "Fed", "Bottle • 6 oz", "11:00", "11:00"),
  ev("diaper", "Diaper", "wet + dirty", "11:20"),
  ev("feed", "Fed", "Solids • 4 tbsp", "12:45", "12:45"),
];
const evening = [
  pl("feed", "Solids", "Dinner with everybody", "17:30"),
  pl("feed", "Nurse", "Before bed", "18:40"),
  pl("bedtime", "Bedtime", "Bath, book, bed", "19:00"),
];
const base = { timeZone: TZ, planStatus: "fresh" as const };

export const FIXTURES: Record<string, ScreenData> = {
  morning: {
    ...base, now: at("08:50"), state: { kind: "awake", since: at("06:35") }, recent: morning,
    plan: [
      pl("nap", "Nap 1", "About 75 min", "09:30", "10:45"),
      pl("feed", "Bottle", "6 oz", "11:00"),
      pl("feed", "Solids", "Lunch", "12:45"),
      pl("nap", "Nap 2", "About an hour", "13:45", "14:45"),
      pl("feed", "Bottle", "6 oz", "15:00"),
      ...evening,
    ],
    headline: "I have a nap at 9:30. Please hold my calls.",
  },
  afternoon: {
    ...base, now: at("13:20"), state: { kind: "awake", since: at("10:40") }, recent: midday,
    plan: [
      pl("nap", "Nap 2", "About an hour", "13:45", "14:45"),
      pl("feed", "Bottle", "6 oz", "15:00"),
      pl("nap", "Nap 3", "Short one", "16:30", "16:55"),
      ...evening,
    ],
    headline: "Nap 2 is next. I will be protesting it as usual.",
  },
  // The planned nap's time has come but nothing is logged yet: probably asleep.
  due: {
    ...base, now: at("14:05"), state: { kind: "awake", since: at("10:40") }, recent: midday,
    plan: [
      pl("nap", "Nap 2", "About an hour", "13:45", "14:45"),
      pl("feed", "Bottle", "6 oz", "15:00"),
      pl("nap", "Nap 3", "Short one", "16:30", "16:55"),
      ...evening,
    ],
    headline: "If anyone asks, I am resting my eyes.",
  },
  napping: {
    ...base, now: at("14:20"), state: { kind: "napping", since: at("13:50") },
    recent: [...midday, ev("nap", "Nap", "napping…", "13:50", null)],
    plan: [pl("feed", "Bottle", "6 oz", "15:05"), pl("nap", "Nap 3", "Short one", "16:35", "17:00"), ...evening],
    headline: "I am in a very important meeting with my eyelids.",
  },
  evening: {
    ...base, now: at("18:10"), state: { kind: "awake", since: at("16:58") },
    recent: [
      ...midday,
      ev("nap", "Nap", "57 min", "13:50", "14:47"),
      ev("feed", "Fed", "Bottle • 6.5 oz", "15:10", "15:10"),
      ev("nap", "Nap", "28 min", "16:30", "16:58"),
      ev("diaper", "Diaper", "wet", "17:05"),
      ev("feed", "Fed", "Solids • 4 tbsp", "17:35", "17:35"),
    ],
    plan: evening.slice(1),
    headline: "Winding down. My 7 o'clock is non-negotiable.",
  },
  asleep: {
    ...base, now: at("21:30"), state: { kind: "asleep", since: at("19:04") },
    recent: [...midday, ev("nap", "Nap", "57 min", "13:50", "14:47"), ev("bedtime", "Bedtime", "asleep…", "19:04", null)],
    plan: [], headline: "Shut down for the night. Do not press any keys.",
  },
  // Worst case for density: a long, chatty day.
  busy: {
    ...base, now: at("12:55"), state: { kind: "awake", since: at("12:20") },
    recent: [
      ...morning,
      ev("feed", "Fed", "Nursed • 15 min", "09:05", "09:20"),
      ev("nap", "Nap", "25 min", "09:40", "10:05"),
      ev("diaper", "Diaper", "dirty", "10:10"),
      ev("feed", "Fed", "4 oz + 2.67 tbsp solids · 20 min", "10:30", "10:50"),
      ev("diaper", "Diaper", "wet", "11:15"),
      ev("nap", "Nap", "35 min", "11:45", "12:20"),
      ev("feed", "Fed", "Nursed • 15 min", "12:25", "12:40"),
      ev("diaper", "Diaper", "wet + dirty", "12:45"),
    ],
    plan: [
      pl("feed", "Solids", "Avocado, probably on my face", "13:15"),
      pl("nap", "Nap 3", "Hoping for a long one", "14:15", "15:15"),
      pl("feed", "Bottle", "6 oz", "15:30"),
      pl("nap", "Nap 4", "Quick bridge nap to bedtime", "16:45", "17:10"),
      ...evening,
    ],
    headline: "Two short naps already. I am running on milk and pure determination today.",
  },
  // Feeds by daylight, each with its own picture.
  lunch: {
    ...base, now: at("12:20"), state: { kind: "awake", since: at("10:40") }, recent: midday.slice(0, -1),
    plan: [pl("feed", "Solids", "Lunch", "12:45"), pl("nap", "Nap 2", "About an hour", "13:45", "14:45"), pl("feed", "Bottle", "6 oz", "15:00"), ...evening],
    headline: "Lunch is soon. I will be wearing most of it.",
  },
  nursing: {
    ...base, now: at("09:05"), state: { kind: "awake", since: at("06:35") }, recent: morning,
    plan: [pl("feed", "Nurse", "Before nap", "09:15"), pl("nap", "Nap 1", "About 75 min", "09:30", "10:45"), pl("feed", "Bottle", "6 oz", "12:00"), ...evening],
    headline: "A quick drink, then I'm off the clock.",
  },
  // After dark.
  dinner: {
    ...base, now: at("17:15"), state: { kind: "awake", since: at("16:58") },
    recent: [...midday, ev("nap", "Nap", "57 min", "13:50", "14:47"), ev("feed", "Fed", "Bottle • 6.5 oz", "15:10", "15:10"), ev("nap", "Nap", "28 min", "16:30", "16:58")],
    plan: evening, headline: "Dinner with everybody. I'm bringing the mess.",
  },
  bedtime: {
    ...base, now: at("18:50"), state: { kind: "awake", since: at("16:58") },
    recent: [
      ...midday, ev("nap", "Nap", "57 min", "13:50", "14:47"), ev("feed", "Fed", "Bottle • 6.5 oz", "15:10", "15:10"),
      ev("nap", "Nap", "28 min", "16:30", "16:58"), ev("feed", "Fed", "Solids • 4 tbsp", "17:35", "17:35"), ev("feed", "Fed", "Nursed • 15 min", "18:30", "18:45"),
    ],
    plan: evening.slice(2), headline: "One book. Fine, two books. Then I'm clocking out.",
  },
  // A planned feed whose time has passed.
  "feed-due": {
    ...base, now: at("15:10"), state: { kind: "awake", since: at("14:47") }, recent: [...midday, ev("nap", "Nap", "57 min", "13:50", "14:47")],
    plan: [pl("feed", "Bottle", "6 oz", "15:00"), pl("nap", "Nap 3", "Short one", "16:30", "16:55"), ...evening],
    headline: "I was told there would be a bottle.",
  },
  // A planned nap that should be over, with nothing logged.
  overdue: {
    ...base, now: at("15:00"), state: { kind: "awake", since: at("10:40") }, recent: midday,
    plan: [pl("nap", "Nap 2", "About an hour", "13:45", "14:45"), pl("feed", "Bottle", "6 oz", "15:15"), pl("nap", "Nap 3", "Short one", "16:30", "16:55"), ...evening],
    headline: "Five more minutes.",
  },
  // The AI is unreachable: an old plan, and no plan at all.
  stale: {
    ...base, now: at("13:20"), state: { kind: "awake", since: at("10:40") }, recent: midday, planStatus: "stale",
    plan: [pl("nap", "Nap 2", "About an hour", "13:45", "14:45"), pl("feed", "Bottle", "6 oz", "15:00"), ...evening],
    headline: "Nap 2 is next. I will be protesting it as usual.",
  },
  "napping-no-plan": {
    ...base, now: at("14:20"), state: { kind: "napping", since: at("13:50") }, recent: [...midday, ev("nap", "Nap", "napping…", "13:50", null)],
    plan: [], headline: "", planStatus: "none",
  },
  "no-plan": { ...base, now: at("13:20"), state: { kind: "awake", since: at("10:40") }, recent: midday, plan: [], headline: "", planStatus: "none" },
  // The AI has never produced a plan, or nothing is logged yet.
  empty: { ...base, now: at("06:50"), state: { kind: "awake", since: null }, recent: [], plan: [], headline: "", planStatus: "none" },
};
