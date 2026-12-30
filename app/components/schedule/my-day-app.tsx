"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { deleteEventAction, getActiveEventsAction, listDayAction, stopTimedAction } from "@/app/schedule/actions";
import { toScreenEvent } from "@/lib/trmnl/day";
import { postToNative } from "@/lib/webview";
import { BIRTH } from "../age-clock";
import { refreshToday, useToday } from "../today/today-store";
import { split, tally } from "../trmnl/platinum/model";
import { Button } from "../ui/button";
import { Well } from "../ui/well";
import { BedtimeForm } from "./bedtime-form";
import { DayRow } from "./day-row";
import { DiaperForm } from "./diaper-form";
import { FeedForm } from "./feed-form";
import { dayHeading, rowTitle } from "./format";
import { NapForm } from "./nap-form";
import { QuickAddBar, type FormKind } from "./quick-add-bar";
import { RunningTimerBanner } from "./running-timer-banner";
import type { EventDTO } from "./types";

/** Local midnight, `back` days ago. */
function midnight(back: number): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
}

/** How many days ago something was, by the local calendar. */
function daysBack(iso: string): number {
  const d = new Date(iso);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((midnight(0).getTime() - start.getTime()) / 86_400_000));
}

function Arrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 10 10" aria-hidden style={{ width: "0.7rem", height: "0.7rem" }}>
      <path d={dir === "left" ? "M8 0 L2 5 L8 10z" : "M2 0 L8 5 L2 10z"} fill="currentColor" />
    </svg>
  );
}

/**
 * My Day: log things, see what happened, and see what's planned. The arrows page
 * through earlier days. Client-rooted: it loads through Server Actions on mount, and
 * since the window remounts on every launch, that also resumes any running timer.
 */
export function MyDayApp() {
  const [back, setBack] = useState(0); // 0 = today
  const [loaded, setLoaded] = useState<{ back: number; events: EventDTO[] } | null>(null);
  const [active, setActive] = useState<EventDTO[]>([]);
  const [form, setForm] = useState<FormKind>("none");
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0); // bumped after every change
  const today = useToday();
  const isToday = back === 0;

  // Reload on a new day, after a change, and whenever today's data refreshes, so
  // things logged elsewhere (the CLI, another phone) show up too.
  const tick = today.data?.now;
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [events, act] = await Promise.all([
          listDayAction({ from: midnight(back).toISOString(), to: midnight(back - 1).toISOString() }),
          getActiveEventsAction(),
        ]);
        if (!alive) return;
        setLoaded({ back, events });
        setActive(act);
      } catch {
        if (alive) setError("I couldn't load my day. Try opening it again.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [back, version, tick]);
  const events = loaded?.back === back ? loaded.events : null;

  // Tell the native shell (if any) about the running feed so it can drive the
  // background chime + Live Activity. No-op in a normal browser.
  const feed = active.find((e) => e.type === "feed" && e.endAt === null) ?? null;
  const feedRunning = feed !== null;
  const feedStartAt = feed?.startAt ?? null;
  useEffect(() => {
    postToNative({ type: "feed", running: feedRunning, startAt: feedStartAt });
  }, [feedRunning, feedStartAt]);

  // Open today at "now", with the plan in view; what happened earlier is a scroll up.
  const root = useRef<HTMLDivElement>(null);
  const plan = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  const ready = isToday && events !== null && today.data !== null;
  useEffect(() => {
    const scroller = root.current?.parentElement;
    if (!ready || placed.current || !scroller || !plan.current) return;
    placed.current = true;
    const box = scroller.getBoundingClientRect();
    scroller.scrollTop += plan.current.getBoundingClientRect().top - box.top - box.height * 0.55;
  }, [ready]);

  const toTop = () => root.current?.parentElement?.scrollTo({ top: 0 });
  const go = (to: number) => {
    setBack(to);
    toTop();
  };
  const openForm = (kind: FormKind) => {
    setForm(kind);
    toTop();
  };

  const run = useCallback((fn: () => Promise<unknown>) => {
    setError(null);
    return fn().then(
      (result) => {
        setForm("none");
        setVersion((v) => v + 1);
        refreshToday();
        return result;
      },
      (e) => setError(e instanceof Error ? e.message : "Something went wrong."),
    );
  }, []);
  // After logging, show the day it landed on.
  const log = (fn: () => Promise<unknown>) => {
    void run(fn).then((saved) => {
      if (saved && typeof saved === "object" && "startAt" in saved) setBack(daysBack(String(saved.startAt)));
    });
  };
  const remove = (e: EventDTO) => {
    if (confirm(`Delete this ${rowTitle(e).toLowerCase()} entry?`)) void run(() => deleteEventAction({ id: e.id }));
  };

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const rows = events?.map((e) => ({ event: e, item: toScreenEvent(e) })) ?? [];
  const sum = tally(rows.map((r) => r.item));
  const planned = today.data?.plan ?? [];
  const summary = !events
    ? "Looking it up…"
    : isToday
      ? `So far: ${sum || (rows.length ? "one good night's work." : "nothing. Give me a minute.")}`
      : sum || (rows.length ? "One good night's work." : "Nothing on file.");
  const cancel = () => setForm("none");

  return (
    <div ref={root} className="flex flex-col gap-2">
      {/* Stays put while the day scrolls under it. The margins cover the window's padding. */}
      <div className="sticky -top-2 z-10 -mx-2 -mb-1 -mt-2 flex flex-col gap-2 bg-platinum p-2 pb-1">
        {active.map((ev) => (
          <RunningTimerBanner key={ev.id} event={ev} onStop={() => void run(() => stopTimedAction({ id: ev.id }))} />
        ))}
        <QuickAddBar open={form} onOpen={openForm} />
        <div className="flex items-center gap-2">
          <Button aria-label="Earlier day" disabled={midnight(back).getTime() <= BIRTH} onClick={() => go(back + 1)}><Arrow dir="left" /></Button>
          <div className="min-w-0 flex-1 text-center leading-tight">
            <p className="font-bold">{dayHeading(midnight(back).toISOString())}</p>
            <p className="text-small">{summary}</p>
          </div>
          {back > 1 && <Button onClick={() => go(0)}>Today</Button>}
          <Button aria-label="Later day" disabled={isToday} onClick={() => go(back - 1)}><Arrow dir="right" /></Button>
        </div>
      </div>

      {(error ?? today.error) && <p className="text-small" style={{ color: "#a00000" }}>{error ?? today.error}</p>}

      {form === "feed" && <FeedForm onSubmit={log} onCancel={cancel} />}
      {form === "nap" && <NapForm onSubmit={log} onCancel={cancel} />}
      {form === "bedtime" && <BedtimeForm onSubmit={log} onCancel={cancel} />}
      {form === "diaper" && <DiaperForm onSubmit={log} onCancel={cancel} />}

      {(isToday || rows.length > 0) && (
        <Well>
          <ul>
            {rows.map(({ event, item }, i) => {
              const ended = (item.kind === "nap" || item.kind === "bedtime") && item.endAt;
              const detail = ended ? `${item.detail}, up at ${split(ended, tz).time}` : item.detail;
              return <DayRow key={item.id} item={item} detail={detail} first={i === 0} tz={tz} onDelete={() => remove(event)} />;
            })}
          </ul>
          {isToday && (
            <>
              <div ref={plan} className="flex items-baseline justify-between bg-ink px-3.5 py-1.5 font-bold text-paper">
                <span>The plan, probably</span>
                {(today.thinking || today.data?.planStatus === "stale") && (
                  <span className="text-small font-normal">{today.thinking ? "thinking…" : "from earlier"}</span>
                )}
              </div>
              {planned.length > 0 ? (
                <ul>{planned.map((p, i) => <DayRow key={p.id} item={p} detail={p.detail} planned first={i === 0} tz={tz} />)}</ul>
              ) : (
                <p className="px-3.5 py-3 text-small">
                  {!today.data ? "Starting up…" : today.data.state.kind === "asleep" ? "Sleep. Then more sleep, if you're lucky." : "Nothing yet. I like to keep my options open."}
                </p>
              )}
            </>
          )}
        </Well>
      )}
    </div>
  );
}
