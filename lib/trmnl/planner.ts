import "server-only";
import { z } from "zod";
import type { EventDTO } from "@/app/components/schedule/types";
import { rowDetail, rowTitle, sentenceCase } from "@/app/components/schedule/format";
import { currentState, eventsToday } from "./day";
import { localDay, localHHMM, longDate, zonedToUtc } from "./time";
import type { PlanItem } from "./types";

// Asks a model (through OpenRouter) to propose the rest of Leo's day from what
// has happened so far plus the household's routine notes.

export const PLANNER_MODEL = process.env.TRMNL_PLANNER_MODEL || "anthropic/claude-sonnet-5.6";

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const Reply = z.object({
  headline: z.string().trim().min(1),
  items: z.array(z.object({
    kind: z.enum(["feed", "nap", "bedtime"]),
    start: HHMM,
    end: HHMM.nullable(),
    title: z.string().trim().min(1),
    detail: z.string().trim(),
  })).max(14),
});

const REPLY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["headline", "items"],
  properties: {
    headline: { type: "string", description: "One line in Leo's voice, at most 80 characters." },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "start", "end", "title", "detail"],
        properties: {
          kind: { type: "string", enum: ["feed", "nap", "bedtime"] },
          start: { type: "string", description: "Local 24-hour HH:MM" },
          end: { type: ["string", "null"], description: "Local 24-hour HH:MM for naps; null for feeds and bedtime" },
          title: { type: "string", description: "1-2 words, e.g. Nap 2, Bottle, Nurse, Solids, Bedtime" },
          detail: { type: "string", description: "At most 32 characters, or empty" },
        },
      },
    },
  },
};

const SYSTEM = `You plan the rest of the day for Leo, a baby, for a small display his parents glance at.

Work from the parents' routine notes first, then from what has actually happened today, then from the pattern of recent days. When today has drifted from the routine (a short nap, a late wake-up), adjust the remaining times the way a sensible parent would, and still aim for the target bedtime unless the notes say otherwise.

Rules for the plan:
- Only list things still to come, in time order, ending with bedtime. Never repeat something already logged.
- If a nap is in progress, don't list it; plan from its likely end.
- Naps are usually logged only after they end. If a nap seems due or overdue and nothing is logged, he may well be asleep already: propose it starting in the next few minutes rather than skipping it or pushing it far out.
- If a feed is overdue, propose it for a few minutes from now.
- All times are local 24-hour HH:MM, later than the current time and before midnight. Round to 5 minutes.
- Number naps by the day's count (if one nap has happened or is in progress, the next is "Nap 2").
- Plan only naps, feeds and bedtime. This is a schedule, not medical advice: no health claims.
- detail is short and useful ("About an hour", "Before bed"), not a sentence.
- A bottle's detail always starts with its amount in ounces, like "6 oz".

The headline is written as Leo, first person: he believes this is his own computer and that he runs his own life. Dry, playful, specific to today, at most 80 characters, no emoji. Don't state facts that aren't in the data.`;

// Free-text notes stay home: they can name people, and the plan doesn't need them.
function describe(e: EventDTO, tz: string): string {
  const end = e.endAt && e.endAt !== e.startAt ? `-${localHHMM(e.endAt, tz)}` : e.endAt === null && e.type !== "diaper" ? "- (in progress)" : "";
  return `${localHHMM(e.startAt, tz)}${end} ${rowTitle(e)}: ${rowDetail(e)}`;
}

export function buildPrompt(events: EventDTO[], routine: string | null, now: Date, tz: string): string {
  const todayEvents = eventsToday(events, now, tz);
  const today = localDay(now, tz);
  const state = currentState(todayEvents, now);
  const days = new Map<string, string[]>();
  for (const e of [...events].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))) {
    const d = localDay(e.startAt, tz);
    if (d === today || Date.parse(e.startAt) > now.getTime() || e.type === "diaper") continue;
    days.set(d, [...(days.get(d) ?? []), describe(e, tz)]);
  }
  return [
    `Now: ${longDate(now, tz)}, ${localHHMM(now, tz)}. Leo is ${state.kind}${state.since ? ` since ${localHHMM(state.since, tz)}` : ""}.`,
    `<routine_notes>\n${routine ?? "(none written yet; infer from recent days)"}\n</routine_notes>`,
    `<today_so_far>\n${todayEvents.map((e) => describe(e, tz)).join("\n") || "(nothing logged)"}\n</today_so_far>`,
    `<recent_days>\n${[...days].slice(-6).map(([d, l]) => `${d}\n${l.join("\n")}`).join("\n\n") || "(none)"}\n</recent_days>`,
  ].join("\n\n");
}

/** Check a model reply and turn it into plan items. Throws with a reason the model can act on. */
export function parseReply(text: string, now: Date, tz: string): { headline: string; items: PlanItem[] } {
  const reply = Reply.parse(JSON.parse(text));
  const day = localDay(now, tz);
  let last = now.getTime() - 60_000;
  const items = reply.items.map((it, i): PlanItem => {
    const start = zonedToUtc(day, it.start, tz);
    if (start.getTime() < last) throw new Error(`"${it.title}" at ${it.start} is in the past, out of order, or overlaps the item before it`);
    let end: Date | null = null;
    if (it.kind === "nap") {
      if (!it.end) throw new Error(`"${it.title}" needs an end time`);
      end = zonedToUtc(day, it.end, tz);
      const mins = (end.getTime() - start.getTime()) / 60000;
      if (mins < 5 || mins > 240) throw new Error(`"${it.title}" lasts ${mins} minutes`);
    }
    if (it.kind === "bedtime" && i !== reply.items.length - 1) throw new Error("bedtime must be the last item");
    last = (end ?? start).getTime();
    return {
      id: `plan-${i}`, kind: it.kind, startAt: start.toISOString(), endAt: end?.toISOString() ?? null,
      title: sentenceCase(clip(it.title, 18)), detail: sentenceCase(clip(it.detail, 40)),
    };
  });
  return { headline: clip(reply.headline, 90), items };
}

function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > max / 2 ? cut.lastIndexOf(" ") : undefined).trimEnd()}…`;
}

type Message = { role: "system" | "user" | "assistant"; content: string };

async function ask(messages: Message[]): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: PLANNER_MODEL,
      messages,
      max_tokens: 6000,
      response_format: { type: "json_schema", json_schema: { name: "day_plan", strict: true, schema: REPLY_SCHEMA } },
      provider: { require_parameters: true, data_collection: "deny" },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`OpenRouter returned HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = await res.json();
  if (body.usage) console.log(`[trmnl] plan: ${body.usage.prompt_tokens} in, ${body.usage.completion_tokens} out, $${body.usage.cost ?? "?"}`);
  const text = body.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text) throw new Error(`OpenRouter returned no text (${body.choices?.[0]?.finish_reason ?? body.error?.message ?? "unknown"})`);
  return text;
}

export async function proposePlan(events: EventDTO[], routine: string | null, now: Date, tz: string) {
  const messages: Message[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content: buildPrompt(events, routine, now, tz) },
  ];
  const first = await ask(messages);
  try {
    return parseReply(first, now, tz);
  } catch (e) {
    // One chance to fix an impossible schedule.
    const why = e instanceof Error ? e.message : String(e);
    messages.push({ role: "assistant", content: first }, { role: "user", content: `That plan doesn't work: ${why}. Send a corrected plan.` });
    return parseReply(await ask(messages), now, tz);
  }
}
