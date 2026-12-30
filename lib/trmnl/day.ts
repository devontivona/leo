// Turns the raw event log into "today so far". Pure, so it's easy to test.
import { rowDetail, rowTitle } from "@/app/components/schedule/format";
import type { EventDTO } from "@/app/components/schedule/types";
import { localDay } from "./time";
import type { ScreenData, ScreenEvent } from "./types";

export const TIME_ZONE = process.env.LEO_TZ || "America/Los_Angeles";

export function toScreenEvent(e: EventDTO): ScreenEvent {
  return {
    id: e.id,
    kind: e.type === "sleep" ? "nap" : e.type,
    startAt: e.startAt,
    endAt: e.endAt,
    running: e.type !== "diaper" && e.endAt === null,
    title: rowTitle(e),
    detail: rowDetail(e),
  };
}

/** Everything since local midnight, plus the night that led into it. Oldest first. */
export function eventsToday(events: EventDTO[], now: Date, tz: string): EventDTO[] {
  const today = localDay(now, tz);
  return events
    .filter((e) => {
      if (Date.parse(e.startAt) > now.getTime()) return false; // logged for later
      if (localDay(e.startAt, tz) === today) return true;
      return e.type === "bedtime" && (e.endAt === null || localDay(e.endAt, tz) === today);
    })
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
}

export function currentState(today: EventDTO[], now: Date): ScreenData["state"] {
  const open = (t: EventDTO["type"]) => today.findLast((e) => e.type === t && (e.endAt === null || Date.parse(e.endAt) > now.getTime()));
  const night = open("bedtime");
  if (night) return { kind: "asleep", since: night.startAt };
  const nap = open("sleep");
  if (nap) return { kind: "napping", since: nap.startAt };
  const ends = today
    .filter((e) => (e.type === "sleep" || e.type === "bedtime") && e.endAt)
    .map((e) => e.endAt!)
    .sort();
  return { kind: "awake", since: ends.at(-1) ?? null };
}
