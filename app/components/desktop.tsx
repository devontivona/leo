"use client";

import { useState } from "react";
import type { StaticImageData } from "next/image";
import { AgeClock } from "./age-clock";
import { AppleLogo } from "./apple-logo";
import foodIcon from "./icons/food.png";
import messagesIcon from "./icons/messages.png";
import milestonesIcon from "./icons/milestones.png";
import myDayIcon from "./icons/my-day.png";
import photosIcon from "./icons/photos.png";
import upNextIcon from "./icons/up-next.png";
import { Window } from "./window";
import { MyDayApp } from "./schedule/my-day-app";
import { PhotosApp } from "./photos/photos-app";
import { FoodJournalApp } from "./food-journal/food-journal-app";
import { MilestonesApp } from "./placeholder-apps";
import { AboutBabyApp, MessageApp, UpNextApp } from "./today/today-apps";
import { Menu } from "./ui/menu";

type AppId = "upNext" | "myDay" | "message" | "aboutBaby" | "photos" | "foodJournal" | "milestones";

// `title` is the window's, when it differs from the icon's name. An app without an
// icon opens from the Apple menu instead of the desktop.
const APPS: { id: AppId; name: string; title?: string; icon?: StaticImageData }[] = [
  { id: "upNext", name: "Up Next", icon: upNextIcon },
  { id: "myDay", name: "My Day", icon: myDayIcon },
  { id: "photos", name: "My Photos", icon: photosIcon },
  { id: "foodJournal", name: "My Food Blog", icon: foodIcon },
  { id: "milestones", name: "My Milestones", icon: milestonesIcon },
  { id: "message", name: "My Messages", title: "A Message From Leo", icon: messagesIcon },
  { id: "aboutBaby", name: "About This Baby" },
];

// Stagger windows so a fresh launch of them all doesn't stack exactly.
const INITIAL_POS: Record<AppId, { x: number; y: number }> = {
  // These start at the left edge so they fit a phone without being dragged.
  upNext: { x: 8, y: 8 },
  myDay: { x: 8, y: 44 },
  message: { x: 8, y: 116 },
  aboutBaby: { x: 8, y: 80 },
  photos: { x: 44, y: 52 },
  foodJournal: { x: 60, y: 24 },
  milestones: { x: 72, y: 88 },
};

const APP_BODY: Record<AppId, () => React.ReactNode> = {
  upNext: UpNextApp,
  myDay: MyDayApp,
  message: MessageApp,
  aboutBaby: AboutBabyApp,
  photos: PhotosApp,
  foodJournal: FoodJournalApp,
  milestones: MilestonesApp,
};

function bringToFront(order: AppId[], id: AppId): AppId[] {
  return [...order.filter((x) => x !== id), id];
}

export function Desktop() {
  // Open windows, ordered back-to-front; the last entry is the active window.
  const [open, setOpen] = useState<AppId[]>([]);
  const front = open[open.length - 1];

  function launch(id: AppId) {
    setOpen((cur) => (cur.includes(id) ? bringToFront(cur, id) : [...cur, id]));
  }

  return (
    // h-full (not min-h-full) gives the desktop field a definite height so a
    // floating window's maxHeight (calc(100% - y)) resolves and its body can scroll.
    <div className="flex h-full flex-col">
      {/* Menu bar */}
      <div className="flex items-center gap-3 border-b border-ink bg-paper px-2 py-1.5 text-title font-bold leading-none">
        <Menu
          label="Apple menu"
          // nudge the bottom-heavy apple up so its mass aligns with the text
          trigger={<AppleLogo className="h-[1.05em] w-[1.05em] -translate-y-[0.06em]" />}
          items={[{ label: "About This Baby", onSelect: () => launch("aboutBaby") }]}
        />
        <span>Leo</span>
        <span className="min-w-0 truncate py-0.5 text-platinumDark">{front ? APPS.find((a) => a.id === front)?.name : "Special"}</span>
        <AgeClock />
      </div>

      {/* Desktop field — relative so windows can position absolutely over the
          icons. Clip overflow so a window dragged (or staggered) past the edge
          doesn't scroll the whole page; this is a zoom-locked, native-feel app. */}
      <div className="relative flex-1 overflow-hidden">
        {/*
          App icons.
          - phone: 3-up grid, centered in cells
          - iPad (md): 5-up grid
          - desktop (lg): left-aligned flowing wrap at natural size
        */}
        <div
          className="grid grid-cols-3 content-start justify-items-center gap-x-2 gap-y-5 p-4
                     md:grid-cols-5
                     lg:flex lg:flex-wrap lg:justify-start lg:gap-4"
        >
          {APPS.filter((app) => app.icon).map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => launch(app.id)}
              className="flex w-20 flex-col items-center gap-1 p-0.5 text-center"
            >
              {/* next/image would resample it */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={app.icon!.src} alt="" draggable={false} className="pixel-icon" />
              <span className="whitespace-nowrap bg-paper px-0.5 text-xs text-ink">{app.name}</span>
            </button>
          ))}
        </div>

        {/* Open windows */}
        {open.map((id, i) => {
          const Body = APP_BODY[id];
          const app = APPS.find((a) => a.id === id)!;
          return (
            <Window
              key={id}
              title={app.title ?? app.name}
              initialPosition={INITIAL_POS[id]}
              active={id === front}
              zIndex={10 + i}
              onFocus={() => setOpen((cur) => bringToFront(cur, id))}
              onClose={() => setOpen((cur) => cur.filter((x) => x !== id))}
            >
              <Body />
            </Window>
          );
        })}
      </div>
    </div>
  );
}
