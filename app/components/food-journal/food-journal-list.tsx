"use client";

import { Well } from "../ui/well";
import { dayHeading, dayKey } from "../schedule/format";
import type { FoodLogDTO } from "./types";

const VERDICT_WORD: Record<FoodLogDTO["liked"], string> = {
  liked: "liked it",
  disliked: "disliked it",
  unsure: "unsure",
};

function detail(e: FoodLogDTO): string {
  const parts = [VERDICT_WORD[e.liked]];
  if (e.reaction !== "none") parts.push(`${e.reaction} reaction`);
  return parts.join(" · ");
}

/** The food-journal timeline: same grouped-by-day Well/list look as
 *  schedule/timeline-list.tsx. */
export function FoodJournalList({
  entries,
  onDelete,
}: {
  entries: FoodLogDTO[] | null;
  onDelete: (id: string) => void;
}) {
  if (entries === null) {
    return (
      <Well>
        <p className="px-2 py-3 text-small text-platinumDark">Loading…</p>
      </Well>
    );
  }
  if (entries.length === 0) {
    return (
      <Well>
        <p className="px-2 py-3 text-small text-platinumDark">Nothing logged yet.</p>
      </Well>
    );
  }

  // Group consecutive entries by local day (entries are already newest-first).
  const groups: { key: string; heading: string; items: FoodLogDTO[] }[] = [];
  for (const e of entries) {
    const key = dayKey(e.loggedAt);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(e);
    else groups.push({ key, heading: dayHeading(e.loggedAt), items: [e] });
  }

  const remove = (e: FoodLogDTO) => {
    if (confirm(`Delete this ${e.food} entry?`)) onDelete(e.id);
  };

  return (
    <Well>
      <div className="max-h-72 overflow-auto">
        {groups.map((g) => (
          <div key={g.key}>
            <p className="sticky top-0 bg-paper px-2 py-1 text-small font-bold text-platinumDark">{g.heading}</p>
            <ul>
              {g.items.map((e, i) => (
                <li
                  key={e.id}
                  className="flex flex-wrap items-start gap-x-1 gap-y-0 px-2 py-1 text-body"
                  style={{ borderTop: i === 0 ? "none" : "1px solid #e0e0e0" }}
                >
                  <span className="min-w-0 flex-1 break-words font-bold">{e.food}</span>
                  <span className="shrink-0 whitespace-nowrap text-small text-platinumDark">{detail(e)}</span>
                  <button
                    type="button"
                    aria-label="Delete entry"
                    onClick={() => remove(e)}
                    className="shrink-0 px-1 text-small text-platinumDark"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Well>
  );
}
