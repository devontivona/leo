// Platinum chrome for the e-ink panel. At 227 PPI, 3 device px is one pixel of a
// 72-dpi Mac, so everything here sits on a 3px grid (P) and the panel behaves
// like a 624×468 Mac screen at true size. Grays are exact 16-level values.
import type { CSSProperties, ReactNode } from "react";
import { chicago } from "./fonts";

export const P = 3;
export const INK = "#000000";
export const PAPER = "#ffffff";
export const PLATINUM = "#cccccc";
export const SHADE = "#888888";

export const RAISED = `inset ${P}px ${P}px 0 ${PAPER}, inset ${-P}px ${-P}px 0 ${SHADE}`;
export const SUNKEN = `inset ${P}px ${P}px 0 ${SHADE}, inset ${-P}px ${-P}px 0 ${PAPER}`;

export const TITLE_BAR = 66; // 22 Mac pixels, as on the real thing
export const FRAME = 15; // platinum border around a window's content
export const CHROME = 84; // a window's frame and title bar, top and bottom
export const PAD = 18; // inside a dialog, on all four sides

/** Chicago text. Keep `size` a multiple of 12 so its pixels stay crisp. */
export function Chi({ size, children, style }: { size: number; children: ReactNode; style?: CSSProperties }) {
  return (
    <span className={chicago.className} style={{ fontSize: size, lineHeight: 1, whiteSpace: "nowrap", ...style }}>
      {children}
    </span>
  );
}

/**
 * Blank space Chicago leaves left of a word, in em: 1/12 for every glyph except "1",
 * which has 2/12. Pull text left by this much to line up what you can actually see.
 */
export const inkInset = (text: string) => (text.startsWith("1") ? 2 : 1) / 12;

function TitleBox({ kind }: { kind: "close" | "zoom" | "shade" }) {
  return (
    <span style={{ position: "relative", width: 39, height: 39, flex: "none", background: PLATINUM, border: `${P}px solid ${INK}`, boxShadow: RAISED }}>
      {kind === "zoom" && (
        <span style={{ position: "absolute", left: 0, top: 0, width: 21, height: 21, borderRight: `${P}px solid ${INK}`, borderBottom: `${P}px solid ${INK}` }} />
      )}
      {kind === "shade" && (
        <span style={{ position: "absolute", left: 0, right: 0, top: 12, height: 9, borderTop: `${P}px solid ${INK}`, borderBottom: `${P}px solid ${INK}` }} />
      )}
    </span>
  );
}

const STRIPES: CSSProperties = {
  flex: 1,
  height: 36,
  backgroundImage: `repeating-linear-gradient(to bottom, ${PAPER} 0, ${PAPER} ${P}px, ${SHADE} ${P}px, ${SHADE} ${2 * P}px)`,
};

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A window. `paper` gives it a sunken white content area; otherwise it's a dialog. */
export function Win({ title, box, paper, children }: { title: string; box: Box; paper?: boolean; children: ReactNode }) {
  return (
    <section
      style={{
        position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, boxSizing: "border-box",
        display: "flex", flexDirection: "column",
        background: PLATINUM, border: `${P}px solid ${INK}`, boxShadow: `${RAISED}, ${P}px ${P}px 0 ${INK}`,
      }}
    >
      <header style={{ height: TITLE_BAR, flex: "none", display: "flex", alignItems: "center", gap: 12, padding: "0 15px" }}>
        <TitleBox kind="close" />
        <span style={STRIPES} />
        <Chi size={36} style={{ padding: "0 6px" }}>{title}</Chi>
        <span style={STRIPES} />
        <TitleBox kind="zoom" />
        <TitleBox kind="shade" />
      </header>
      <div
        style={{
          position: "relative", flex: 1, minHeight: 0, margin: `0 ${FRAME - P}px ${FRAME - P}px`,
          ...(paper
            ? { background: PAPER, border: `${P}px solid ${INK}`, boxShadow: `${-P}px ${-P}px 0 ${SHADE}, ${P}px ${P}px 0 ${PAPER}` }
            : {}),
        }}
      >
        {children}
      </div>
    </section>
  );
}

/** Rows of "#" → crisp rects, one string character per Mac pixel. */
export function Bitmap({ rows, px = P, color = INK, style }: { rows: readonly string[]; px?: number; color?: string; style?: CSSProperties }) {
  const w = Math.max(...rows.map((r) => r.length));
  let d = "";
  rows.forEach((row, y) => {
    for (const m of row.matchAll(/#+/g)) d += `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`;
  });
  return (
    <svg viewBox={`0 0 ${w} ${rows.length}`} width={w * px} height={rows.length * px} shapeRendering="crispEdges" style={{ display: "block", flex: "none", ...style }}>
      <path d={d} fill={color} />
    </svg>
  );
}

/**
 * OS 9's progress bar. `value` 0–1 fills the shaded cylinder; null is the
 * "no idea how long" barber pole.
 */
export function Progress({ value, width }: { value: number | null; width: number }) {
  const inner = width - 4 * P;
  const fill = value === null ? inner : Math.round((inner * Math.min(1, Math.max(0, value))) / P) * P;
  return (
    <div style={{ width, height: 48, boxSizing: "border-box", padding: P, boxShadow: SUNKEN }}>
      <div style={{ position: "relative", height: 42, boxSizing: "border-box", border: `${P}px solid ${INK}`, background: "#eeeeee" }}>
        {value === null ? (
          <svg width={inner} height={36} style={{ display: "block" }} data-dither="">
            <defs>
              <linearGradient id="pole-dark" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#333" /><stop offset=".35" stopColor="#999" /><stop offset="1" stopColor="#222" />
              </linearGradient>
              <linearGradient id="pole-light" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#bbb" /><stop offset=".35" stopColor="#fff" /><stop offset="1" stopColor="#999" />
              </linearGradient>
            </defs>
            <rect width={inner} height={36} fill="url(#pole-light)" />
            {Array.from({ length: Math.ceil(inner / 72) + 1 }, (_, i) => (
              <path key={i} d={`M${i * 72} 0h36l-36 36h-36z`} fill="url(#pole-dark)" />
            ))}
          </svg>
        ) : (
          fill > 0 && (
            <div
              data-dither=""
              style={{ width: fill, height: 36, boxSizing: "border-box", borderRight: fill < inner ? `${P}px solid ${INK}` : undefined, background: "linear-gradient(to bottom, #444 0%, #aaa 32%, #666 60%, #111 100%)" }}
            />
          )
        )}
      </div>
    </div>
  );
}

const CORNER = ["#####", "###..", "##...", "#....", "#...."];

export function MenuBar({ right }: { right: ReactNode }) {
  return (
    <header
      style={{
        position: "absolute", left: 0, top: 0, width: "100%", height: 66, boxSizing: "border-box",
        display: "flex", alignItems: "center", gap: 42, padding: "0 42px",
        background: "#eeeeee", borderBottom: `${P}px solid ${INK}`, boxShadow: `inset 0 ${-P}px 0 #aaaaaa, inset 0 ${P}px 0 ${PAPER}`,
      }}
    >
      <Bitmap rows={CORNER} style={{ position: "absolute", left: 0, top: 0 }} />
      <Bitmap rows={CORNER.map((r) => [...r].reverse().join(""))} style={{ position: "absolute", right: 0, top: 0 }} />
      <Apple />
      {["Eat", "Sleep", "Cry", "Special"].map((m) => <Chi key={m} size={36}>{m}</Chi>)}
      <span style={{ flex: 1 }} />
      {right}
    </header>
  );
}

const APPLE = [
  "........##...",
  ".......##....",
  ".......#.....",
  "..###.####...",
  ".###########.",
  "###########..",
  "##########...",
  "##########...",
  "###########..",
  ".############",
  ".###########.",
  "..#########..",
  "...###.###...",
];
/** The striped Apple, its six colours as grays. */
function Apple() {
  const bands: [number, number, string][] = [[0, 4, "#666666"], [4, 6, "#aaaaaa"], [6, 8, "#888888"], [8, 10, "#444444"], [10, 11, "#222222"], [11, 13, "#666666"]];
  return (
    <span style={{ position: "relative", width: 39, height: 39, flex: "none", marginTop: -3 }}>
      {bands.map(([a, b, c]) => (
        <Bitmap key={a} rows={APPLE.slice(a, b).map((r) => r.padEnd(13, "."))} color={c} style={{ position: "absolute", left: 0, top: a * P }} />
      ))}
    </span>
  );
}
