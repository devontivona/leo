"use server";

// Thin Server Action wrappers for My Food Journal. All validation,
// authorization, and SQL live in the server-only DAL (data/food-log.ts);
// these just cross the client→server boundary — same approach as
// app/schedule/actions.ts and app/photos/actions.ts.

import {
  createFoodLog,
  deleteFoodLog,
  listFoodLog,
  type CreateFoodLogInput,
} from "@/data/food-log";

export async function listFoodLogAction(opts?: { limit?: number }) {
  return listFoodLog(opts);
}

export async function createFoodLogAction(input: CreateFoodLogInput) {
  return createFoodLog(input);
}

export async function deleteFoodLogAction(input: { id: string }) {
  return deleteFoodLog(input);
}
