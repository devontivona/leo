"use client";

// The windows from Leo's TRMNL display, as apps on his desktop. What they say comes
// from the same model as the display; only the layout is made for a phone. My Day is
// in ../schedule, because it is also where things get logged.
import { Fragment, type ReactNode } from "react";
import type { ScreenData } from "@/lib/trmnl/types";
import { ageAt } from "../milestones/age";
import { formatDurationWords } from "../schedule/format";
import { LeoMac, Picture, RoomPicture } from "../trmnl/platinum/art";
import { inkInset } from "../trmnl/platinum/chrome";
import { chicago } from "../trmnl/platinum/fonts";
import { glyphFor } from "../trmnl/platinum/icons";
import { headlineOf, heroOf, isDaytime, presumedNap, presumedUp, split, statusOf, tally, type Clock } from "../trmnl/platinum/model";
import { HIGHLIGHT, INK, SHADOW } from "../ui/bevel";
import { Progress } from "../ui/progress";
import { Scene } from "../ui/scene";
import { Well } from "../ui/well";
import { useToday } from "./today-store";

/** Loading and error states, shared by all of them. */
function WithToday({ flush, children }: { flush?: boolean; children: (data: ScreenData) => ReactNode }) {
  const { data, error } = useToday();
  return (
    <div className="flex flex-col gap-2">
      {error && <p className={`text-small ${flush ? "px-2 pt-2" : ""}`} style={{ color: "#a00000" }}>{error}</p>}
      {data ? children(data) : !error && <p className="px-2 py-3 text-small">Starting up…</p>}
    </div>
  );
}

/** Leo looks asleep when he's down, or when the plan says he probably is. */
function moodOf(data: ScreenData): "awake" | "asleep" {
  return data.state.kind === "awake" && (!presumedNap(data) || presumedUp(data)) ? "awake" : "asleep";
}

/** LeoMac without the blank columns at its left, so it lines up with text. */
function LeftMac(props: { mood: "awake" | "asleep"; px: number }) {
  return <div className="shrink-0" style={{ marginLeft: -3 * props.px }}><LeoMac {...props} /></div>;
}

/** Chicago is for the one thing a window is about; everything else is plain text. */
function Headline({ children }: { children: string }) {
  return (
    <span className={`${chicago.className} leading-none`} style={{ fontSize: "1.75rem", marginLeft: `${-inkInset(children)}em` }}>
      {children}
    </span>
  );
}

interface Next { picture: (px: number) => ReactNode; what: string; about: string; at?: Clock; when?: string }

/** What the window says: a thing and a few words about it, a time and how far off it is. */
function nextOf(data: ScreenData): Next {
  const now = Date.parse(data.now);
  const hero = heroOf(data);
  if (hero) {
    const { item } = hero;
    const nap = presumedNap(data);
    const until = Date.parse(nap?.endAt ?? item.startAt) - now;
    const away = formatDurationWords(Math.abs(until));
    const soon = Math.abs(until) < 60_000;
    return {
      picture: (px) => <Picture glyph={glyphFor(item)} day={isDaytime(item.startAt, data.timeZone)} px={px} />,
      what: item.title,
      about: item.detail || "Probably",
      at: hero.at,
      when: nap?.endAt
        ? presumedUp(data) ? "Should be up by now" : `Up in ${away}`
        : soon ? "Right about now" : until > 0 ? `In ${away}` : `${away} late`,
    };
  }
  if (data.state.kind === "asleep" && data.state.since) {
    return {
      picture: (px) => <RoomPicture mood="asleep" px={px} />,
      what: "Good night",
      about: "Do not disturb.",
      at: split(data.state.since, data.timeZone),
      when: `For ${formatDurationWords(now - Date.parse(data.state.since))}`,
    };
  }
  return {
    picture: (px) => <RoomPicture mood={moodOf(data)} px={px} />,
    what: data.recent.length ? "No plan" : "Hello",
    about: data.recent.length ? "I'm keeping my options open." : "It's a brand new day.",
  };
}

/** Like a line in a timetable: what on the left, when on the right. Then a word from Leo. */
export function UpNextView({ data }: { data: ScreenData }) {
  const next = nextOf(data);
  return (
    <div>
      <div style={{ borderBottom: `1px solid ${INK}` }}>
        <Scene>{next.picture}</Scene>
      </div>
      {/* Lined up with the text in the well below. */}
      <div className="flex justify-between gap-4 px-5 py-3">
        <div className="flex min-w-0 flex-col gap-2">
          <Headline>{next.what}</Headline>
          <p className="leading-tight">{next.about}</p>
        </div>
        {next.at && (
          <div className="flex shrink-0 flex-col items-end gap-2">
            <span className="flex items-baseline gap-1.5">
              <Headline>{next.at.time}</Headline>
              <span className={`${chicago.className} leading-none`}>{next.at.half}</span>
            </span>
            <p className="leading-tight">{next.when}</p>
          </div>
        )}
      </div>
      <div className="px-2 pb-2">
        <Well flush>
          <div className="flex items-center gap-3 p-3">
            <LeftMac mood={moodOf(data)} px={1} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-snug">
              <p className="font-bold">A message from Leo</p>
              <p className="selectable">{headlineOf(data)}</p>
            </div>
          </div>
        </Well>
      </div>
    </div>
  );
}

export function UpNextApp() {
  return <WithToday flush>{(data) => <UpNextView data={data} />}</WithToday>;
}

/** After OS 9's "About This Computer": who this is, the specs, and how it's running. */
export function AboutBabyView({ data }: { data: ScreenData }) {
  const s = statusOf(data);
  const { years, months, days } = ageAt(new Date(data.now));
  const age = [[years, "year"], [months, "month"], [days, "day"]] as const;
  const specs = [
    ["Age", age.filter(([n]) => n).map(([n, unit]) => `${n} ${unit}${n === 1 ? "" : "s"}`).join(", ") || "Brand new"],
    ["Status", s.since ? `${s.lead} ${s.since.time} ${s.since.half}` : s.lead],
    ["Today", tally(data.recent) || "Nothing yet"],
  ];
  return (
    <>
      <Well>
        <div className="flex items-center gap-4 p-3">
          <LeftMac mood={moodOf(data)} px={1.5} />
          <div className="flex flex-col gap-2">
            <Headline>Leo</Headline>
            {/* Years, months, days. */}
            <p className="leading-tight">Version {years}.{months}.{days}</p>
          </div>
        </div>
      </Well>
      <dl className="grid gap-x-4 gap-y-1.5 px-3 py-1.5 leading-tight" style={{ gridTemplateColumns: "auto 1fr" }}>
        {specs.map(([name, value]) => (
          <Fragment key={name}>
            <dt className="font-bold">{name}</dt>
            <dd>{value}</dd>
          </Fragment>
        ))}
      </dl>
      <div className="flex flex-col gap-2 px-3 pb-2 pt-3" style={{ borderTop: `1px solid ${SHADOW}`, boxShadow: `inset 0 1px 0 ${HIGHLIGHT}` }}>
        <p className="font-bold leading-tight">{s.bar.title}</p>
        <Progress value={s.progress} label={s.bar.title} />
        <p className="leading-tight">{s.bar.left}</p>
      </div>
    </>
  );
}

export function AboutBabyApp() {
  return <WithToday>{(data) => <AboutBabyView data={data} />}</WithToday>;
}
