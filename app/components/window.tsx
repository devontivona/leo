"use client";

import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { HIGHLIGHT, INK, PLATINUM, PRESSED, RAISED } from "./ui/bevel";

type Pos = { x: number; y: number };
type Size = { w: number; h: number };

export interface WindowProps {
  title: string;
  initialPosition?: Pos;
  /** Active window draws pinstripes + ink text; inactive is plain, grayed. */
  active?: boolean;
  zIndex?: number;
  onFocus?: () => void;
  onClose?: () => void;
  /** Floating (non-maximized) width, in rem. */
  width?: number;
  /** Smallest height the grow box allows, in rem. */
  minHeight?: number;
  /** No margin around the content, so a picture can run to the frame. The app adds its own. */
  flush?: boolean;
  children: ReactNode;
}

export function Window({
  title,
  initialPosition = { x: 24, y: 24 },
  active = true,
  zIndex,
  onFocus,
  onClose,
  width = 22,
  minHeight = 8,
  flush,
  children,
}: WindowProps) {
  // Open all the way on screen, even on a phone.
  const [pos, setPos] = useState(() => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return { x: Math.max(8, Math.min(initialPosition.x, window.innerWidth - width * rem - 8)), y: initialPosition.y };
  });
  const [size, setSize] = useState<Size | null>(null); // null = fit the content
  const [collapsed, setCollapsed] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const grow = useRef<{ sx: number; sy: number; w: number; h: number; rem: number } | null>(null);
  // Drag origin, tracked in a ref so moves don't re-render until we setPos.
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  // This pointer-down: its start, and whether it has moved past the tap slop.
  const down = useRef<{ t: number; x: number; y: number; moved: boolean } | null>(null);
  // The previous tap, for double-tap detection (works for touch and mouse).
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);

  const TAP_SLOP = 8; // px of movement before a press counts as a drag, not a tap
  const DBL_MS = 350; // max gap between taps
  const DBL_DIST = 28; // px the two taps must stay within

  function startDrag(e: PointerEvent<HTMLDivElement>) {
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function moveDrag(e: PointerEvent<HTMLDivElement>) {
    const field = root.current?.parentElement;
    if (!drag.current || !field) return;
    const { sx, sy, ox, oy } = drag.current;
    // The title bar can't go under the menu bar, and a bit of the window always shows.
    const keep = 48;
    const between = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));
    setPos({
      x: between(ox + e.clientX - sx, keep - root.current!.offsetWidth, field.clientWidth - keep),
      y: between(oy + e.clientY - sy, 0, field.clientHeight - keep),
    });
  }
  function endDrag() {
    drag.current = null; // the browser releases the pointer by itself
  }

  function onTitleDown(e: PointerEvent<HTMLDivElement>) {
    onFocus?.();
    down.current = { t: e.timeStamp, x: e.clientX, y: e.clientY, moved: false };
    if (zoomed) return; // a maximized window isn't draggable, but still taps
    startDrag(e);
  }
  function onTitleMove(e: PointerEvent<HTMLDivElement>) {
    if (down.current && !down.current.moved) {
      if (Math.abs(e.clientX - down.current.x) > TAP_SLOP || Math.abs(e.clientY - down.current.y) > TAP_SLOP) {
        down.current.moved = true;
      }
    }
    moveDrag(e);
  }
  function onTitleUp(e: PointerEvent<HTMLDivElement>) {
    endDrag();
    // A press that moved was a drag, not a tap — reset the double-tap tracker.
    const d = down.current;
    down.current = null;
    if (!d || d.moved) {
      lastTap.current = null;
      return;
    }
    const prev = lastTap.current;
    const isDouble =
      prev &&
      e.timeStamp - prev.t < DBL_MS &&
      Math.abs(e.clientX - prev.x) < DBL_DIST &&
      Math.abs(e.clientY - prev.y) < DBL_DIST;
    if (isDouble) {
      setZoomed((z) => !z); // double-tap the header toggles full screen
      lastTap.current = null; // so a third tap starts fresh
    } else {
      lastTap.current = { t: e.timeStamp, x: e.clientX, y: e.clientY };
    }
  }

  function onGrowDown(e: PointerEvent<HTMLDivElement>) {
    const box = root.current!.getBoundingClientRect();
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    grow.current = { sx: e.clientX, sy: e.clientY, w: box.width, h: box.height, rem };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onGrowMove(e: PointerEvent<HTMLDivElement>) {
    const g = grow.current;
    const field = root.current?.parentElement;
    if (!g || !field) return;
    // Stay on the desktop: a grow box dragged off the edge couldn't be dragged back.
    const fit = (want: number, min: number, room: number) => Math.max(min, Math.min(want, room));
    setSize({
      w: fit(g.w + e.clientX - g.sx, 14 * g.rem, field.clientWidth - pos.x - 4),
      h: fit(g.h + e.clientY - g.sy, minHeight * g.rem, field.clientHeight - pos.y - 4),
    });
  }
  function onGrowUp() {
    grow.current = null;
  }

  return (
    <div
      ref={root}
      role="dialog"
      aria-label={title}
      onPointerDown={() => onFocus?.()}
      className="absolute flex flex-col text-ink"
      style={{
        // Maximized: fill the desktop field (inset 0). Otherwise float at pos
        // with a phone-friendly natural width.
        left: zoomed ? 0 : pos.x,        top: zoomed ? 0 : pos.y,
        zIndex,
        width: zoomed ? "100%" : size ? size.w : `min(${width}rem, calc(100vw - 1rem))`,
        height: collapsed ? undefined : zoomed ? "100%" : size?.h,
        maxWidth: zoomed ? undefined : "calc(100vw - 1rem)",
        // Floating windows are content-sized but must never run past the bottom of
        // the desktop (which clips overflow); cap to the space below the title and
        // let the body scroll. Floor at 8rem so a window dragged low stays usable.
        maxHeight: zoomed ? undefined : `max(8rem, calc(100% - ${pos.y}px - 0.5rem))`,
        border: `1px solid ${INK}`,
        background: PLATINUM,
        boxShadow: RAISED,
        padding: 1, // or the title bar would cover the bevel
      }}
    >
      {/* Title bar — pinstriped when active, draggable by its whole width. */}
      <div
        onPointerDown={onTitleDown}
        onPointerMove={onTitleMove}
        onPointerUp={onTitleUp}
        onPointerCancel={onTitleUp}
        className="flex cursor-default select-none items-center"
        style={{
          borderBottom: `1px solid ${INK}`,
          touchAction: "none",
          backgroundImage: active
            ? `repeating-linear-gradient(to bottom, ${HIGHLIGHT} 0, ${HIGHLIGHT} 1px, ${PLATINUM} 1px, ${PLATINUM} 2px)`
            : "none",
        }}
      >
        <TitleBox kind="close" active={active} onClick={() => onClose?.()} />
        {/* The title plaque takes the full bar height so the pinstripes stop cleanly
            at its edges instead of running above and below the text — as on real
            Platinum. */}
        <span
          className="mx-auto flex min-w-0 items-center self-stretch px-2 text-title font-bold leading-none"
          style={{ background: PLATINUM, color: active ? INK : "#999999" }}
        >
          <span className="truncate py-0.5">{title}</span>
        </span>
        <TitleBox kind="collapse" active={active} onClick={() => setCollapsed((c) => !c)} />
        <TitleBox kind="zoom" active={active} onClick={() => setZoomed((z) => !z)} />
      </div>

      {/* The frame: grab a side or the bottom to move the window, as in OS 9. Each strip
          reaches past the edge, so a finger can find it. */}
      {!zoomed &&
        FRAME.map((edge) => (
          <div
            key={edge.side}
            aria-hidden
            data-frame={edge.side}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="absolute"
            style={{ ...edge.style, touchAction: "none" }}
          />
        ))}

      {/* Body — hidden when collapsed (window-shade roll-up). Fills the window
          (capped by maxHeight above) and scrolls when the content overflows, in
          both floating and maximized modes. min-h-0 lets the flex child shrink. */}
      {!collapsed && (
        <div
          className={`flex min-h-0 flex-1 flex-col overflow-auto overscroll-contain ${flush ? "" : "mx-1 mb-1 px-1 pb-1 pt-2"}`}
          style={{ background: PLATINUM }}
        >
          {children}
        </div>
      )}

      {/* The grow box, in the corner of the frame. The touch area is bigger than the drawing. */}
      {!collapsed && !zoomed && (
        <div
          aria-hidden
          data-grow=""
          onPointerDown={onGrowDown}
          onPointerMove={onGrowMove}
          onPointerUp={onGrowUp}
          onPointerCancel={onGrowUp}
          className="absolute"
          style={{ right: "-0.8rem", bottom: "-0.8rem", width: "1.7rem", height: "1.7rem", zIndex: 11, touchAction: "none", cursor: "nwse-resize" }}
        >
          <svg viewBox="0 0 9 9" className="absolute" style={{ right: "calc(0.8rem + 1px)", bottom: "calc(0.8rem + 1px)", width: "0.5rem", height: "0.5rem" }}>
            <path d="M0 9L9 0M3 9L9 3M6 9L9 6" stroke={HIGHLIGHT} strokeWidth="1" transform="translate(-1 -1)" />
            <path d="M0 9L9 0M3 9L9 3M6 9L9 6" stroke={active ? "#555555" : "#999999"} strokeWidth="1" />
          </svg>
        </div>
      )}
    </div>
  );
}

const BOX_GAP = "round(0.25rem, 1px)"; // whole pixels, so the gaps really are equal
const REACH = "0.6rem"; // how far a frame strip sticks out past the window
const FRAME: { side: string; style: CSSProperties }[] = [
  { side: "left", style: { left: `-${REACH}`, top: 0, bottom: 0, width: `calc(${REACH} + 0.25rem)` } },
  { side: "right", style: { right: `-${REACH}`, top: 0, bottom: 0, width: `calc(${REACH} + 0.25rem)` } },
  { side: "bottom", style: { left: `-${REACH}`, right: `-${REACH}`, bottom: `-${REACH}`, height: `calc(${REACH} + 0.5rem)` } },
];

function TitleBox({
  kind,
  active,
  onClick,
}: {
  kind: "close" | "collapse" | "zoom";
  active: boolean;
  onClick: () => void;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <button
      type="button"
      aria-label={kind}
      onPointerDown={(e) => {
        e.stopPropagation(); // don't start a window drag
        setPressed(true);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        setPressed(false);
      }}
      onPointerLeave={() => setPressed(false)}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="relative grid shrink-0 place-items-center"
      style={{
        width: "round(1.4rem, 1px)",
        height: "round(1.4rem, 1px)",
        // The same gap to every line around it, and between two boxes. The window's
        // 1px bevel is already part of the gap at the top and the outer sides.
        margin: `calc(${BOX_GAP} - 1px) ${kind === "collapse" ? BOX_GAP : kind === "zoom" ? `calc(${BOX_GAP} - 1px)` : "0px"} ${BOX_GAP} ${kind === "close" ? `calc(${BOX_GAP} - 1px)` : "0px"}`,
        border: `1px solid ${active ? INK : "#999999"}`,
        background: PLATINUM,
        touchAction: "none",
        boxShadow: !active ? "none" : pressed ? PRESSED : RAISED,
      }}
    >
      {/* Faint ink marks distinguish the boxes, drawn (not font glyphs) so they
          stay crisp at any scale. */}
      {active && kind === "close" && (
        <svg viewBox="0 0 10 10" aria-hidden style={{ width: "0.6rem", height: "0.6rem" }}>
          <path
            d="M2 2 L8 8 M8 2 L2 8"
            stroke={INK}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      )}
      {active && kind === "zoom" && (
        <span style={{ width: "0.5rem", height: "0.5rem", border: `1px solid ${INK}` }} />
      )}
      {active && kind === "collapse" && (
        <span style={{ width: "0.6rem", height: 0, borderTop: `1px solid ${INK}` }} />
      )}
    </button>
  );
}
