import "server-only";
import { z } from "zod";
import { assertAuthorized } from "@/lib/auth";
import { getSql } from "@/lib/db";

export interface RoutineDTO { id: number; body: string; updatedAt: string }

const Body = z.string().trim().min(1).max(20000);

/** Leo's current routine notes (the newest version), or null before the first one. */
export async function getRoutine(): Promise<RoutineDTO | null> {
  await assertAuthorized();
  const rows = await getSql()`select id, body, created_at from routine_versions order by id desc limit 1`;
  const r = rows[0];
  return r ? { id: Number(r.id), body: String(r.body), updatedAt: new Date(r.created_at).toISOString() } : null;
}

/** Save a new version. Older ones are kept. */
export async function saveRoutine(body: string): Promise<void> {
  const v = Body.parse(body);
  await assertAuthorized();
  await getSql()`insert into routine_versions (body) values (${v})`;
}
