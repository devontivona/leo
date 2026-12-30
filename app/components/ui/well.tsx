import type { ReactNode, Ref } from "react";
import { INK, PRESSED } from "./bevel";

/** A recessed white "paper" well for list/content areas (pressed bevel).
 *
 *  With `scroll`, the well takes the height that's left in the window and scrolls inside,
 *  so whatever is above it stays put. Its parent has to be a `PANE` (below). */
export function Well({ children, flush, scroll, scroller }: {
  children: ReactNode;
  /** Let the content cover the bevel, for pictures. */
  flush?: boolean;
  scroll?: boolean;
  /** The part that scrolls. */
  scroller?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      className={`bg-paper ${scroll ? "flex min-h-20 flex-auto flex-col" : ""}`}
      // Keeps anything with a background off the bevel's shadow, at the top and left. Its
      // other two sides are white on white, so there the content goes right to the edge.
      style={{ border: `1px solid ${INK}`, boxShadow: PRESSED, padding: flush ? 0 : "1px 0 0 1px" }}
    >
      {scroll ? (
        // Its headings stick to its own top, not the window's (see list-heading.tsx).
        <div ref={scroller} className="min-h-0 flex-auto overflow-auto overscroll-contain [--list-top:0px]">{children}</div>
      ) : (
        children
      )}
    </div>
  );
}

/** The root of an app whose list scrolls on its own: fills the window, no taller. */
export const PANE = "flex min-h-0 flex-auto flex-col gap-2";
