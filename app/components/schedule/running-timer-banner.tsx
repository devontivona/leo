"use client";

import { clock } from "@/lib/trmnl/time";
import { Button } from "../ui/button";
import { INK, PLATINUM, RAISED } from "../ui/bevel";
import { Timer } from "../ui/timer";
import { feedSources } from "./format";
import type { EventDTO } from "./types";

/** A raised banner for an in-progress timer, with a live elapsed clock + Stop. */
export function RunningTimerBanner({ event, onStop }: { event: EventDTO; onStop: () => void }) {
  const what = event.type === "feed" ? feedSources(event) || "Feeding" : event.type === "bedtime" ? "Asleep" : "Napping";
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <div
      className="flex items-center justify-between gap-3 px-3 py-2"
      style={{ border: `1px solid ${INK}`, background: PLATINUM, boxShadow: RAISED }}
    >
      {/* What it is, then how long, as in the other windows: a line of text over a big number. */}
      <div className="min-w-0">
        <p className="leading-tight">{what} since {clock(event.startAt, tz)}</p>
        <Timer startAt={event.startAt} className="block text-[1.7rem] font-bold leading-tight" />
      </div>
      <Button variant="default" onClick={onStop} className="shrink-0" style={{ minHeight: "2.7rem" }}>
        Stop
      </Button>
    </div>
  );
}
