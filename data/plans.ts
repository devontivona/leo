import "server-only";
import { z } from "zod";
import { assertAuthorized } from "@/lib/auth";
import { getSql } from "@/lib/db";
import type { PlanItem } from "@/lib/trmnl/types";

const Item = z.object({
  id: z.string(),
  kind: z.enum(["feed", "nap", "bedtime"]),
  startAt: z.iso.datetime(),
  endAt: z.iso.datetime().nullable(),
  title: z.string(),
  detail: z.string(),
});

const Plan = z.object({
  day: z.iso.date(),
  inputHash: z.string().min(1),
  model: z.string().min(1),
  headline: z.string().max(200),
  items: z.array(Item).max(20),
});

export interface DayPlanDTO {
  day: string;
  inputHash: string;
  model: string;
  headline: string;
  items: PlanItem[];
  createdAt: string;
}

/** The newest plan for a local day ("YYYY-MM-DD"), or null. */
export async function getLatestPlan(day: string): Promise<DayPlanDTO | null> {
  const d = z.iso.date().parse(day);
  await assertAuthorized();
  const rows = await getSql()`
    select day::text as day, input_hash, model, headline, items, created_at
    from day_plans where day = ${d} order by id desc limit 1
  `;
  const r = rows[0];
  if (!r) return null;
  return {
    ...Plan.parse({ day: r.day, inputHash: r.input_hash, model: r.model, headline: r.headline, items: r.items }),
    createdAt: new Date(r.created_at).toISOString(),
  };
}

export async function savePlan(plan: Omit<DayPlanDTO, "createdAt">): Promise<void> {
  const v = Plan.parse(plan);
  await assertAuthorized();
  await getSql()`
    insert into day_plans (day, input_hash, model, headline, items)
    values (${v.day}, ${v.inputHash}, ${v.model}, ${v.headline}, ${JSON.stringify(v.items)}::jsonb)
  `;
}
