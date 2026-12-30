import "server-only";
import { timingSafeEqual } from "node:crypto";

/** The shared secret for the display routes (Leo's site is on the internet). */
function isDisplayToken(given: string | null | undefined): boolean {
  const want = process.env.LEO_DISPLAY_TOKEN;
  if (!want || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function hasDisplayToken(headers: Pick<Headers, "get">): boolean {
  return isDisplayToken(headers.get("authorization")?.replace(/^Bearer /, ""));
}
