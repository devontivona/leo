"use client";

import { useSyncExternalStore } from "react";
import { getTodayAction } from "@/app/today/actions";
import type { ScreenData } from "@/lib/trmnl/types";

// One copy of today, shared by every window that shows it, so they always agree
// and only one of them has to ask. It polls only while such a window is open.

export interface Today {
  data: ScreenData | null;
  error: string | null;
  /** Something was logged and the AI hasn't caught up yet. */
  thinking: boolean;
}

const EMPTY: Today = { data: null, error: null, thinking: false };
const IDLE_MS = 60_000;
const THINKING_MS = 3_000;
const MAX_QUICK_TRIES = 20; // about a minute; after that the AI probably failed

let today = EMPTY;
let latest = 0; // so a slow, older answer never replaces a newer one
let quickTries = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

async function load() {
  clearTimeout(timer);
  const mine = ++latest;
  let next: Today;
  try {
    const data = await getTodayAction();
    // The display uses the house's time zone; here it's whoever is looking.
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const waiting = data.planStatus !== "fresh";
    quickTries = waiting ? quickTries + 1 : 0;
    next = { data: { ...data, timeZone }, error: null, thinking: waiting && quickTries < MAX_QUICK_TRIES };
  } catch {
    next = { ...today, error: "I can't reach my computer's brain. Trying again in a minute.", thinking: false };
  }
  if (mine !== latest) return;
  today = next;
  listeners.forEach((l) => l());
  clearTimeout(timer);
  if (listeners.size) timer = setTimeout(load, next.thinking ? THINKING_MS : IDLE_MS);
}

/** Call after logging something, so open windows catch up right away. */
export function refreshToday() {
  quickTries = 0;
  if (listeners.size) void load();
}

function onVisible() {
  if (document.visibilityState === "visible") refreshToday();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener("visibilitychange", onVisible);
    refreshToday();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      document.removeEventListener("visibilitychange", onVisible);
      clearTimeout(timer);
    }
  };
}

export function useToday(): Today {
  return useSyncExternalStore(subscribe, () => today, () => EMPTY);
}
