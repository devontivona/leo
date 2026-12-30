// Small list icons, 12×12 Mac pixels in a slightly larger tile. Solid black tile = it
// happened; dotted outline = the plan.
import type { ScreenKind } from "@/lib/trmnl/types";
import { Bitmap, INK, P, PAPER } from "./chrome";

export const GLYPHS = {
  bedtime: ["....###.....", "..####......", ".####.......", ".###........", "####........", "####........", "####.......#", "#####.....##", ".#####..###.", ".##########.", "..########..", "....####...."],
  nap: ["....########", "....########", ".........##.", "........##..", ".......##...", "......##....", ".....#######", "#####.......", "...##.......", "..##........", ".##.........", "#####......."],
  bottle: [".....##.....", "....####....", "....####....", "..########..", "............", "..########..", "..########..", "..#...####..", "..########..", "..#...####..", "..########..", "...######..."],
  solids: [".........##.", "........##..", ".......##...", "......##....", "############", "############", ".##########.", ".##########.", "..########..", "...######...", "............", "..########.."],
  nurse: [".....##.....", ".....##.....", "....####....", "....####....", "...######...", "..########..", "..########..", ".##.#######.", ".##.#######.", ".##..######.", "..########..", "....####...."],
  diaper: ["............", "############", "############", "..########..", "############", "############", ".##########.", "..########..", "...######...", "....####....", "............", "............"],
} as const;
export type Glyph = keyof typeof GLYPHS;

/** Which picture fits: feeds split into bottle, solids and nursing. */
export function glyphFor(e: { kind: ScreenKind; title: string; detail: string }): Glyph {
  if (e.kind !== "feed") return e.kind;
  const t = `${e.title} ${e.detail}`.toLowerCase();
  if (/nurs/.test(t)) return "nurse";
  if (/bottle|\boz\b/.test(t)) return "bottle";
  return /solid|tbsp|breakfast|lunch|dinner|snack/.test(t) ? "solids" : "bottle";
}

/** `glyph` can also be a 12×12 picture of your own. `cells` is the tile's size in Mac pixels: 16, or 14 when rows are tight. */
export function Tile({ glyph, planned, cells, px = P }: { glyph: Glyph | readonly string[]; planned?: boolean; cells: 14 | 16; px?: number }) {
  const last = cells - 1;
  // Dotted border: every other Mac pixel around the edge.
  const dots = Array.from({ length: cells }, (_, y) =>
    Array.from({ length: cells }, (_, x) => ((x === 0 || y === 0 || x === last || y === last) && (x + y) % 2 === 0 ? "#" : ".")).join(""));
  const inset = ((cells - 12) / 2) * px;
  return (
    <span style={{ position: "relative", display: "block", width: cells * px, height: cells * px, flex: "none", background: planned ? PAPER : INK }}>
      {planned && <Bitmap rows={dots} px={px} style={{ position: "absolute", left: 0, top: 0 }} />}
      <Bitmap rows={typeof glyph === "string" ? GLYPHS[glyph] : glyph} px={px} color={planned ? INK : PAPER} style={{ position: "absolute", left: inset, top: inset }} />
    </span>
  );
}
