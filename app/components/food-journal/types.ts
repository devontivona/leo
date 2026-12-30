// Shared, plain-data types for My Food Journal. No runtime imports here, so
// this is safe to import from both the server-only DAL and client components
// (same split as app/components/schedule/types.ts).

export type Verdict = "liked" | "disliked" | "unsure";
export type Reaction = "none" | "mild" | "severe";

/**
 * A food-log entry as the client sees it: camelCase, timestamp as an ISO-UTC
 * string. The DAL maps DB rows to this and never leaks raw rows.
 */
export interface FoodLogDTO {
  id: string;
  loggedAt: string;
  food: string;
  liked: Verdict;
  reaction: Reaction;
  note: string | null;
}
