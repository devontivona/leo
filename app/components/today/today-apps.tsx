"use client";

// The windows from Leo's TRMNL display, as apps on his desktop. What they say comes
// from the same model as the display; only the layout is made for a phone. My Day is
// in ../schedule, because it is also where things get logged.
import type { ReactNode } from "react";
import type { ScreenData } from "@/lib/trmnl/types";
import { LeoMac, Picture, PICTURE_H, RoomPicture } from "../trmnl/platinum/art";
import { inkInset, P } from "../trmnl/platinum/chrome";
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
    <span className={`${chicago.className} flex items-baseline gap-1 leading-none`}>
      <span style={{ fontSize: size, marginLeft: `${-inkInset(at.time)}em` }}>{at.time}</span>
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
          ? { title: hero.item.title, eyebrow: hero.eyebrow, at: hero.at, picture: <Picture glyph={glyphFor(hero.item)} day={isDaytime(hero.item.startAt, data.timeZone)} px={1.5} grow /> }
          : night
            ? { title: "Good night", eyebrow: "Asleep since", at: split(night, data.timeZone), picture: <RoomPicture mood="asleep" px={1.5} grow /> }
            : { title: "No plan", eyebrow: data.recent.length ? "But while you're here" : "It's a brand new day", at: null, picture: <RoomPicture mood={moodOf(data)} px={1.5} grow /> };
        return (
          <div className="flex flex-col gap-2">
          <Well flush>
            {/* Trimmed to fit from the left, where the pictures are just wall. */}
            <div className="relative flex justify-end overflow-hidden" style={{ borderBottom: `1px solid ${INK}`, background: "#111" }}>
              {view.picture}
              <h2 className={`${chicago.className} absolute left-3 top-3 leading-none`} style={{ fontSize: "1.35rem", color: "#fff", marginLeft: `${-inkInset(view.title)}em` }}>{view.title}</h2>
            </div>
            {/* Just as tall as the picture. */}
            <div className="flex flex-col justify-center gap-2 px-3" style={{ minHeight: (PICTURE_H / P) * 1.5 }}>
              <p>{view.eyebrow}</p>
              {view.at ? <BigTime at={view.at} size="4rem" /> : <span className={`${chicago.className} block leading-none`} style={{ fontSize: "4rem", marginLeft: `${-inkInset("Hello.")}em` }}>Hello.</span>}
            </div>
          </Well>
          {/* A word from Leo. */}
          <div className="flex items-center gap-3 p-1">
            <LeoMac mood={moodOf(data)} px={1.5} />
            <p className={`${chicago.className} selectable min-w-0 flex-1 leading-snug`} style={{ fontSize: "1.1rem" }}>{headlineOf(data)}</p>
          </div>
          </div>
        );
      }}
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
                <p className={`${chicago.className} leading-snug`} style={{ fontSize: "1.2rem", marginLeft: `${-inkInset(s.lead)}em` }}>{s.lead}{s.since && ` ${s.since.time} ${s.since.half}`}</p>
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
