"use client";

import type { PlanItem, ScreenEvent } from "@/lib/trmnl/types";
import { glyphFor, Tile } from "../trmnl/platinum/icons";
import { split } from "../trmnl/platinum/model";
import { artPixel } from "../ui/art-pixel";

/**
 * One line of the day. A solid tile happened; a dotted tile and "~" are the plan.
 * Like the display, it leaves out AM/PM (the list is in order) and never wraps: a
 * detail too long for the window ends in "…", and a wider window shows more of it.
 */
export function DayRow({ item, detail, planned, first, tz, onDelete }: {
  item: ScreenEvent | PlanItem; detail: string; planned?: boolean; first: boolean; tz: string; onDelete?: () => void;
}) {
  return (
    <li className="flex items-center gap-1.5 p-1.5" style={{ borderTop: first ? "none" : "1px solid #e0e0e0" }}>
      <Tile glyph={glyphFor(item)} planned={planned} cells={16} px={artPixel()} />
      <span className="w-[2.9rem] shrink-0 whitespace-nowrap text-right text-small tabular-nums">{planned ? "~" : ""}{split(item.startAt, tz).time}</span>
      <span className={`min-w-0 flex-1 truncate leading-tight`}>
        <span className="font-bold">{item.title}</span>
        {detail && <span className="text-small"> {detail}</span>}
      </span>
      {onDelete && (
        <button type="button" aria-label="Delete entry" onClick={onDelete} className="-my-1.5 -mx-1.5 shrink-0 self-stretch px-1.5 text-small text-platinumDark">✕</button>
      )}
    </li>
  );
}
