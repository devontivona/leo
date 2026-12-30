import type { ReactNode } from "react";
import { INK, PLATINUM, RAISED } from "./bevel";

/** The gray bar over each group in a list, like a column header in the OS 9 Finder.
 *  It stays at the top while its group scrolls by. */
export function ListHeading({ children, aside, first }: { children: ReactNode; aside?: ReactNode; first?: boolean }) {
  return (
    <div
      className="sticky top-[var(--list-top,-0.5rem)] z-[1] flex items-baseline justify-between gap-2 px-2 py-1"
      style={{ background: PLATINUM, boxShadow: RAISED, borderTop: first ? "none" : `1px solid ${INK}`, borderBottom: `1px solid ${INK}` }}
    >
      <h3 className="min-w-0 truncate font-bold leading-tight">{children}</h3>
      {aside && <span className="shrink-0 text-small">{aside}</span>}
    </div>
  );
}
