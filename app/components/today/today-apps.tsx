"use client";

// The windows from Leo's TRMNL display, as apps on his desktop. What they say comes
// from the same model as the display; only the layout is made for a phone. My Day is
// in ../schedule, because it is also where things get logged.
import type { ReactNode } from "react";
import type { ScreenData } from "@/lib/trmnl/types";
import { LeoMac, Picture, RoomPicture } from "../trmnl/platinum/art";
import { chicago } from "../trmnl/platinum/fonts";
import { glyphFor } from "../trmnl/platinum/icons";
import { headlineOf, heroOf, isDaytime, presumedNap, presumedUp, split, statusOf, type Clock } from "../trmnl/platinum/model";
import { INK } from "../ui/bevel";
import { Progress } from "../ui/progress";
import { Well } from "../ui/well";
import { useToday } from "./today-store";

/** Loading and error states, shared by all of them. */
function WithToday({ children }: { children: (data: ScreenData) => ReactNode }) {
  const { data, error } = useToday();
  return (
    <div className="flex flex-col gap-2">
      {error && <p className="text-small" style={{ color: "#a00000" }}>{error}</p>}
      {data ? children(data) : !error && <p className="px-2 py-3 text-small">Starting up…</p>}
    </div>
  );
}

/** Leo looks asleep when he's down, or when the plan says he probably is. */
function moodOf(data: ScreenData): "awake" | "asleep" {
  return data.state.kind === "awake" && (!presumedNap(data) || presumedUp(data)) ? "awake" : "asleep";
}

function BigTime({ at, size }: { at: Clock; size: string }) {
  return (
    <span className={`${chicago.className} flex items-baseline justify-between leading-none`}>
      <span style={{ fontSize: size }}>{at.time}</span>
      <span style={{ fontSize: "1.5rem" }}>{at.half}</span>
    </span>
  );
}

export function UpNextApp() {
  return (
    <WithToday>
      {(data) => {
        const hero = heroOf(data);
        const night = data.state.kind === "asleep" && data.state.since;
        const view = hero
          ? { title: hero.item.title, eyebrow: hero.eyebrow, at: hero.at, picture: <Picture glyph={glyphFor(hero.item)} day={isDaytime(hero.item.startAt, data.timeZone)} px={2} /> }
          : night
            ? { title: "Good night", eyebrow: "Asleep since", at: split(night, data.timeZone), picture: <RoomPicture mood="asleep" px={2} /> }
            : { title: "No plan", eyebrow: data.recent.length ? "But while you're here" : "It's a brand new day", at: null, picture: <RoomPicture mood={moodOf(data)} px={2} /> };
        return (
          <Well className="p-3">
            <div className="flex justify-between gap-3">
              <div className="flex min-w-0 flex-col justify-between">
                <h2 className={`${chicago.className} leading-tight`} style={{ fontSize: "1.6rem" }}>{view.title}</h2>
                <p>{view.eyebrow}</p>
              </div>
              <div className="shrink-0 self-start" style={{ border: `1px solid ${INK}` }}>{view.picture}</div>
            </div>
            <div className="mt-3">
              {view.at ? <BigTime at={view.at} size="4.75rem" /> : <span className={`${chicago.className} leading-none`} style={{ fontSize: "4.75rem" }}>Hello.</span>}
            </div>
          </Well>
        );
      }}
    </WithToday>
  );
}

export function MessageApp() {
  return (
    <WithToday>
      {(data) => (
        <div className="flex items-center gap-3 p-1">
          <LeoMac mood={moodOf(data)} px={2} />
          <p className={`${chicago.className} selectable min-w-0 flex-1 leading-snug`} style={{ fontSize: "1.1rem" }}>{headlineOf(data)}</p>
        </div>
      )}
    </WithToday>
  );
}

export function AboutBabyApp() {
  return (
    <WithToday>
      {(data) => {
        const s = statusOf(data);
        return (
          <div className="flex flex-col gap-3 p-1">
            <div className="flex items-center gap-3">
              <LeoMac mood={moodOf(data)} px={2} />
              <div className="min-w-0 flex-1">
                <p className={chicago.className} style={{ fontSize: "1.2rem" }}>{s.lead}</p>
                {s.since && <div className="mt-2"><BigTime at={s.since} size="2.75rem" /></div>}
              </div>
            </div>
            <Progress value={s.progress} label={s.caption} />
            <p>{s.caption}</p>
          </div>
        );
      }}
    </WithToday>
  );
}
