"use client";

import { clock } from "@/lib/trmnl/time";
import type { PlanItem, ScreenEvent } from "@/lib/trmnl/types";
import { glyphFor, Tile } from "../trmnl/platinum/icons";

/** About 1.4px per art pixel, rounded so each one covers whole device pixels. */
function artPixel(): number {
  const dpr = window.devicePixelRatio || 1;
  return Math.max(1, Math.round(1.4 * dpr)) / dpr;
}

/** One line of the day. A solid tile happened; a dotted tile and "~" are the plan. */
export function DayRow({ item, detail, planned, first, tz, onDelete }: {
  item: ScreenEvent | PlanItem; detail: string; planned?: boolean; first: boolean; tz: string; onDelete?: () => void;
}) {
  return (
    <li className="flex items-center gap-2 py-1 pl-3.5" style={{ borderTop: first ? "none" : "1px solid #e0e0e0" }}>
      <Tile glyph={glyphFor(item)} planned={planned} cells={16} px={artPixel()} />
      <span className="w-[4.6rem] shrink-0 whitespace-nowrap text-right text-small tabular-nums">{planned ? "~" : ""}{clock(item.startAt, tz)}</span>
      <span className={`min-w-0 flex-1 leading-tight ${onDelete ? "" : "pr-2"}`}>
        <span className="font-bold">{item.title}</span>
        {detail && <span className="text-small"> {detail}</span>}
      </span>
      {onDelete && (
        <button type="button" aria-label="Delete entry" onClick={onDelete} className="shrink-0 px-2 py-0.5 text-small text-platinumDark">✕</button>
      )}
    </li>
  );
}
