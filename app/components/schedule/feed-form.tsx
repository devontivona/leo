"use client";

import { useState } from "react";
import { createTimedAction, startTimedAction } from "@/app/schedule/actions";
import type { CreateTimedInput, StartTimedInput } from "@/data/events";
import { Button } from "../ui/button";
import { Field, TextInput } from "../ui/field";
import { SegmentedControl } from "../ui/segmented-control";
import { FormPanel } from "./form-panel";
import { toLocalInputValue } from "./format";

type Source = "left" | "right" | "bottle" | "solid";
type Mode = "live" | "manual";

const SOURCE_OPTIONS = [
  { value: "left" as const, label: "Left" },
  { value: "right" as const, label: "Right" },
  { value: "bottle" as const, label: "Bottle" },
  { value: "solid" as const, label: "Solids" },
];
const MODE_OPTIONS = [
  { value: "live" as const, label: "Live timer" },
  { value: "manual" as const, label: "Enter manually" },
];

export function FeedForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (fn: () => Promise<unknown>) => void;
  onCancel: () => void;
}) {
  const [sources, setSources] = useState<Source[]>([]);
  // Entered in oz (US bottles are marked in oz) — converted to ml, what the
  // DB actually stores, only at submit time.
  const [bottleOz, setBottleOz] = useState("");
  // Entered in tbsp, stored as tsp (x3) — same pattern as bottle oz -> ml.
  const [solidTsp, setSolidTsp] = useState("");
  const [mode, setMode] = useState<Mode>("live");
  const [startLocal, setStartLocal] = useState(() => toLocalInputValue(new Date()));
  const [duration, setDuration] = useState("");
  // Solids-only / bottle-only feeds are a point-in-time amount, not a nursing
  // session with a duration to track — same shape as a diaper change. For
  // those, skip the Live/Manual timer entirely and use a single optional
  // "When" field (pre-filled to now, like DiaperForm's), instead of forcing a
  // Live timer start/stop or a Manual mode's required duration.
  const [whenLocal, setWhenLocal] = useState(() => toLocalInputValue(new Date()));

  const hasBottle = sources.includes("bottle");
  const hasSolid = sources.includes("solid");
  // A solids-only or bottle-only feed is a point-in-time amount, not a
  // nursing session — like a diaper change, there's no duration to clock, so
  // skip the Live/Manual timer entirely and use a single optional "When"
  // field instead (defaults to now, same as DiaperForm). Any other
  // combination (breast alone, or mixed with bottle/solids) keeps the timed
  // flow, since a nursing duration is still being tracked. Mirrors the
  // solids-only/bottle-only split used for the terse timeline label (see
  // feedSources/rowDetail in format.ts) — combined feeds are unaffected.
  const isInstant = sources.length === 1 && (hasBottle || hasSolid);
  const canSave = sources.length > 0 && (isInstant || mode === "live" || Number(duration) > 0);

  const flags = () => ({
    fedLeft: sources.includes("left"),
    fedRight: sources.includes("right"),
    fedBottle: hasBottle,
    bottleMl: hasBottle && bottleOz ? Math.round(Number(bottleOz) * 29.5735) : undefined,
    fedSolid: hasSolid,
    solidTsp: hasSolid && solidTsp ? Math.round(Number(solidTsp) * 3 * 100) / 100 : undefined,
  });

  const submit = () => {
    if (isInstant) {
      // Instant entry: start_at = end_at = the (optional, defaults-to-now)
      // "When" value — a zero-length feed, mirroring how a diaper is a single
      // instant rather than a timed span.
      const at = new Date(whenLocal).toISOString();
      const input: CreateTimedInput = { type: "feed", startAt: at, endAt: at, ...flags() };
      onSubmit(() => createTimedAction(input));
    } else if (mode === "live") {
      const input: StartTimedInput = { type: "feed", ...flags() };
      onSubmit(() => startTimedAction(input));
    } else {
      const start = new Date(startLocal);
      const end = new Date(start.getTime() + Number(duration) * 60000);
      const input: CreateTimedInput = {
        type: "feed",
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        ...flags(),
      };
      onSubmit(() => createTimedAction(input));
    }
  };

  return (
    <FormPanel>
      <div className="flex flex-col gap-1">
        <span className="text-small text-platinumDark">Source</span>
        <SegmentedControl multiple options={SOURCE_OPTIONS} value={sources} onChange={setSources} />
      </div>

      {hasBottle && (
        <Field label="Bottle (oz)">
          <TextInput
            type="number"
            inputMode="decimal"
            min={0}
            step={0.5}
            value={bottleOz}
            onChange={(e) => setBottleOz(e.target.value)}
            placeholder="Optional"
          />
        </Field>
      )}

      {hasSolid && (
        <Field label="Solids (tbsp)">
          <TextInput
            type="number"
            inputMode="decimal"
            min={0}
            step={0.5}
            value={solidTsp}
            onChange={(e) => setSolidTsp(e.target.value)}
            placeholder="Optional"
          />
        </Field>
      )}

      {isInstant ? (
        <Field label="When">
          <TextInput type="datetime-local" value={whenLocal} onChange={(e) => setWhenLocal(e.target.value)} />
        </Field>
      ) : (
        <>
          <SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} />

          {mode === "manual" && (
            <>
              <Field label="Started">
                <TextInput type="datetime-local" value={startLocal} onChange={(e) => setStartLocal(e.target.value)} />
              </Field>
              <Field label="Lasted (min)">
                <TextInput
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="20"
                />
              </Field>
            </>
          )}
        </>
      )}

      <div className="flex gap-2">
        <Button variant="default" disabled={!canSave} onClick={submit} className="flex-1">
          {isInstant || mode === "manual" ? "Save" : "Start"}
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </FormPanel>
  );
}
