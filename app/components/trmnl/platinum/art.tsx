// The big pictures: pixel art, drawn by trmnl/art/scenes.py. One art pixel is one
// Mac pixel (P), and every gray is already one of the panel's 16, so nothing here
// needs data-dither.
import type { StaticImageData } from "next/image";
import bedtime from "./art/bedtime.png";
import bottle from "./art/bottle.png";
import bottleDay from "./art/bottle-day.png";
import macAsleep from "./art/mac-asleep.png";
import macAwake from "./art/mac-awake.png";
import morning from "./art/morning.png";
import nap from "./art/nap.png";
import night from "./art/night.png";
import nurse from "./art/nurse.png";
import nurseDay from "./art/nurse-day.png";
import roomAsleep from "./art/room-asleep.png";
import roomAwake from "./art/room-awake.png";
import solids from "./art/solids.png";
import solidsDay from "./art/solids-day.png";
import { P } from "./chrome";
import type { Glyph } from "./icons";

function Art({ src }: { src: StaticImageData }) {
  // next/image would resample it.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src.src} alt="" width={src.width * P} height={src.height * P} style={{ display: "block", flex: "none", maxWidth: "none", imageRendering: "pixelated" }} />;
}

/** Side of a square picture, in px. */
export const PICTURE = solids.width * P;

// Diapers are never planned, so they have no picture of their own.
const SCENES: Record<Exclude<Glyph, "diaper">, StaticImageData> = { bedtime, bottle, nap, nurse, solids };
const BY_DAY: Partial<typeof SCENES> = { bottle: bottleDay, nurse: nurseDay, solids: solidsDay };

export function Picture({ glyph, day }: { glyph: Glyph; day: boolean }) {
  const scene = glyph === "diaper" ? "nap" : glyph;
  return <Art src={(day && BY_DAY[scene]) || SCENES[scene]} />;
}

/** The same size, for when there's no plan: his computer in his room. */
export function RoomPicture({ mood }: { mood: "awake" | "asleep" }) {
  return <Art src={mood === "asleep" ? roomAsleep : roomAwake} />;
}

/** Leo, as his own computer. */
export function LeoMac({ mood }: { mood: "awake" | "asleep" }) {
  return <Art src={mood === "asleep" ? macAsleep : macAwake} />;
}

/** The whole screen: the house at night. */
export function Night() {
  return <div style={{ position: "absolute", left: 0, top: 0 }}><Art src={night} /></div>;
}

/** The same hills in the morning, for when the day is still mostly blank. Shows the bottom `h` px. */
export function Morning({ h }: { h: number }) {
  return <div style={{ height: h, overflow: "hidden", display: "flex", alignItems: "flex-end", background: "#888888" }}><Art src={morning} /></div>;
}
