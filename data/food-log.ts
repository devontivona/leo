import "server-only";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { assertAuthorized } from "@/lib/auth";
import type { FoodLogDTO } from "@/app/components/food-journal/types";

// Data Access Layer for My Food Journal. Same shape as data/events.ts /
// data/photos.ts: Zod validation at the client trust boundary,
// assertAuthorized() before every DB touch, raw rows mapped to DTOs.
// Lives in its own table (food_log), not `events` — see db/0006's comment for
// why: this is a food name + a liked/disliked verdict + a reaction severity,
// not a timeline timer/instant moment.

// ---------------------------------------------------------------------------
// Input types
// ---------------------------------------------------------------------------

export interface CreateFoodLogInput {
  loggedAt?: string; // ISO UTC, optional — defaults to now() at insert time
  food: string;
  liked: "liked" | "disliked" | "unsure";
  reaction?: "none" | "mild" | "severe"; // defaults to 'none'
  note?: string;
}

// ---------------------------------------------------------------------------
// Zod schemas — the validation choke point.
// ---------------------------------------------------------------------------

const note = z.string().trim().max(1000).optional();

const CreateFoodLog = z.object({
  // Not displayed anywhere in the list (see food-journal-list.tsx), so left
  // blank it defaults to now() at insert time — same convention as
  // diaper-form.tsx and the instant solids/bottle path in feed-form.tsx.
  loggedAt: z.coerce.date().optional(),
  food: z.string().trim().min(1).max(200),
  liked: z.enum(["liked", "disliked", "unsure"]),
  reaction: z.enum(["none", "mild", "severe"]).optional(),
  note,
});

const ById = z.object({ id: z.uuid() });
const ListOpts = z.object({ limit: z.number().int().positive().max(1000).optional() }).optional();

// ---------------------------------------------------------------------------
// Row → DTO
// ---------------------------------------------------------------------------

interface Row {
  id: string;
  logged_at: Date | string;
  food: string;
  liked: "liked" | "disliked" | "unsure";
  reaction: "none" | "mild" | "severe";
  note: string | null;
}

const iso = (v: Date | string) => (v instanceof Date ? v : new Date(v)).toISOString();

function rowToDTO(r: Row): FoodLogDTO {
  return {
    id: r.id,
    loggedAt: iso(r.logged_at),
    food: r.food,
    liked: r.liked,
    reaction: r.reaction,
    note: r.note,
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listFoodLog(opts?: { limit?: number }): Promise<FoodLogDTO[]> {
  const parsed = ListOpts.parse(opts);
  const limit = parsed?.limit ?? 200;
  await assertAuthorized();
  const sql = getSql();
  const rows = (await sql`
    select * from food_log order by logged_at desc limit ${limit}
  `) as Row[];
  return rows.map(rowToDTO);
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

/** Log a food entry: instantaneous, like a diaper or solid-food feed. */
export async function createFoodLog(input: CreateFoodLogInput): Promise<FoodLogDTO> {
  const v = CreateFoodLog.parse(input);
  await assertAuthorized();
  const sql = getSql();
  const loggedAt = v.loggedAt ?? new Date();
  const rows = (await sql`
    insert into food_log (logged_at, food, liked, reaction, note)
    values (${loggedAt}, ${v.food}, ${v.liked}, ${v.reaction ?? "none"}, ${v.note ?? null})
    returning *
  `) as Row[];
  return rowToDTO(rows[0]);
}

export async function deleteFoodLog(input: { id: string }): Promise<void> {
  const { id } = ById.parse(input);
  await assertAuthorized();
  const sql = getSql();
  await sql`delete from food_log where id = ${id}`;
}
