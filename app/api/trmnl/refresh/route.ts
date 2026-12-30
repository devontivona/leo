import { after } from "next/server";
import { isTimerIdle, refreshDisplay, refreshDisplayQuietly } from "@/lib/trmnl/refresh";
import { hasDisplayToken } from "@/lib/trmnl/token";

// POST /api/trmnl/refresh → re-plan if needed, redraw, and push to the X.
//   ?wait=1   answer when it's done, with the result (otherwise 202 right away)
//   ?timer=1  only if it's worth it right now (see isTimerIdle)
//   ?force=1  ask the AI for a new plan even if nothing changed
// Called by the leo CLI after each entry and by the timer in instrumentation.ts.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!hasDisplayToken(req.headers)) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  if (q.get("timer") === "1" && isTimerIdle()) return Response.json({ queued: false });
  if (q.get("wait") !== "1") {
    after(refreshDisplayQuietly);
    return Response.json({ queued: true }, { status: 202 });
  }
  try {
    return Response.json(await refreshDisplay({ force: q.get("force") === "1" }));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
