"use server";

// Thin Server Action wrappers. All validation, authorization, and SQL live in the
// server-only DAL (data/events.ts); these just cross the client→server boundary.
// No revalidateTag here — the client tree holds events in useState and refetches
// after each mutation (revalidation wouldn't update client state).

import { after } from "next/server";
import { refreshDisplayQuietly } from "@/lib/trmnl/refresh";
import {
  createDiaper,
  createTimedEvent,
  deleteEvent,
  getActiveEvents,
  listDay,
  startTimedEvent,
  stopTimedEvent,
  type CreateDiaperInput,
  type CreateTimedInput,
  type StartTimedInput,
} from "@/data/events";

/** Once the change is saved, redraw the TRMNL display in the background. */
async function thenRefresh<T>(change: Promise<T>): Promise<T> {
  const result = await change;
  after(refreshDisplayQuietly);
  return result;
}

export async function listDayAction(range: { from: string; to: string }) {
  return listDay(range);
}

export async function getActiveEventsAction() {
  return getActiveEvents();
}

export async function startTimedAction(input: StartTimedInput) {
  return thenRefresh(startTimedEvent(input));
}

export async function stopTimedAction(input: { id: string }) {
  return thenRefresh(stopTimedEvent(input));
}

export async function createTimedAction(input: CreateTimedInput) {
  return thenRefresh(createTimedEvent(input));
}

export async function createDiaperAction(input: CreateDiaperInput) {
  return thenRefresh(createDiaper(input));
}

export async function deleteEventAction(input: { id: string }) {
  return thenRefresh(deleteEvent(input));
}
