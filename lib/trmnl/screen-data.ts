import "server-only";
import { createHash } from "node:crypto";
import { listEvents } from "@/data/events";
import { getLatestPlan, savePlan, type DayPlanDTO } from "@/data/plans";
import { getRoutine } from "@/data/routine";
import type { EventDTO } from "@/app/components/schedule/types";
import { currentState, eventsToday, TIME_ZONE as TZ, toScreenEvent } from "./day";
import { PLANNER_MODEL, proposePlan } from "./planner";
import { localDay } from "./time";
import type { PlanItem, ScreenData } from "./types";

const GRACE_MS = 30 * 60_000;

/**
 * True once a plan item should have been logged by now. Naps get logged after they
 * end, so one stays on the plan until then (he's probably asleep).
 */
export function hasLapsed(p: PlanItem, now: Date): boolean {
  return Date.parse(p.endAt ?? p.startAt) + GRACE_MS < now.getTime();
}

function hashInputs(today: EventDTO[], routineId: number | null, day: string): string {
  return createHash("sha256").update(JSON.stringify([day, routineId, PLANNER_MODEL, today])).digest("hex");
}

function assemble(today: EventDTO[], plan: DayPlanDTO | null, fresh: boolean, now: Date): ScreenData {
  const state = currentState(today, now);
  const asleep = state.kind === "asleep";
  return {
    now: now.toISOString(),
    timeZone: TZ,
    state,
    recent: today.map(toScreenEvent),
    plan: asleep || !plan ? [] : plan.items.filter((p) => !hasLapsed(p, now)),
    headline: asleep ? "Shut down for the night. Please do not press any keys." : (plan?.headline ?? ""),
    planStatus: asleep ? "fresh" : !plan ? "none" : fresh ? "fresh" : "stale",
  };
}

/** What to show right now, from the database. Never calls the AI. */
export async function getScreenData(now = new Date()): Promise<ScreenData> {
  const day = localDay(now, TZ);
  const [events, routine, plan] = await Promise.all([listEvents({ limit: 150 }), getRoutine(), getLatestPlan(day)]);
  const today = eventsToday(events, now, TZ);
  return assemble(today, plan, plan?.inputHash === hashInputs(today, routine?.id ?? null, day), now);
}

/**
 * Make sure today's plan matches what has happened. Asks the AI only when events
 * or the routine changed, or when something planned is overdue. If the AI fails,
 * the last good plan stays in place (shown as stale).
 */
export async function ensurePlan(opts: { force?: boolean } = {}, now = new Date()): Promise<{ planned: boolean; error?: string }> {
  const day = localDay(now, TZ);
  const [events, routine, plan] = await Promise.all([listEvents({ limit: 150 }), getRoutine(), getLatestPlan(day)]);
  const today = eventsToday(events, now, TZ);
  if (currentState(today, now).kind === "asleep") return { planned: false };
  const inputHash = hashInputs(today, routine?.id ?? null, day);
  const overdue = plan?.items.some((p) => hasLapsed(p, now)) ?? false;
  if (!opts.force && plan?.inputHash === inputHash && !overdue) return { planned: false };
  try {
    const next = await proposePlan(events, routine?.body ?? null, now, TZ);
    await savePlan({ day, inputHash, model: PLANNER_MODEL, ...next });
    return { planned: true };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error("[trmnl] planning failed:", error);
    return { planned: false, error };
  }
}
