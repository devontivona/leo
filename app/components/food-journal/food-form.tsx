"use client";

import { useState } from "react";
import { createFoodLogAction } from "@/app/food-journal/actions";
import { Button } from "../ui/button";
import { Field, TextInput } from "../ui/field";
import { SegmentedControl } from "../ui/segmented-control";
import { FormPanel } from "../schedule/form-panel";
import { toLocalDateInputValue, dateOnlyInputToLocalNoonISO } from "../schedule/format";
import type { Reaction, Verdict } from "./types";

const LIKED_OPTIONS: { value: Verdict; label: string }[] = [
  { value: "liked", label: "Liked" },
  { value: "unsure", label: "Unsure" },
  { value: "disliked", label: "Disliked" },
];

const REACTION_OPTIONS: { value: Reaction; label: string }[] = [
  { value: "none", label: "None" },
  { value: "mild", label: "Mild" },
  { value: "severe", label: "Severe" },
];

/** Log what Leo ate: instantaneous, like a diaper or solid-food feed — a food
 *  name, a liked/disliked/unsure verdict, a reaction severity, and an
 *  optional note. */
export function FoodForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (fn: () => Promise<unknown>) => void;
  onCancel: () => void;
}) {
  const [food, setFood] = useState("");
  const [liked, setLiked] = useState<Verdict>("unsure");
  const [reaction, setReaction] = useState<Reaction>("none");
  // "When" is always pre-filled to today (Kate wants a date filled in every
  // time, never truly blank) — but still technically optional at the
  // data/zod layer as a safety net: if someone clears it anyway, it defaults
  // server-side to the current time at insert (see createFoodLog in
  // data/food-log.ts), rather than throwing a browser `required` validation
  // error on an edge case. Date-only (no time component): the list only ever
  // groups by day, never shows a time, so a datetime-local input's forced
  // time portion was pure friction. A chosen date is anchored to local noon
  // (see dateOnlyInputToLocalNoonISO) so it can't drift into the adjacent
  // day's group depending on timezone.
  const [dateLocal, setDateLocal] = useState(() => toLocalDateInputValue(new Date()));

  const canSave = food.trim().length > 0;

  const submit = () => {
    onSubmit(() =>
      createFoodLogAction({
        loggedAt: dateLocal ? dateOnlyInputToLocalNoonISO(dateLocal) : undefined,
        food: food.trim(),
        liked,
        reaction,
      }),
    );
  };

  return (
    <FormPanel>
      <Field label="Food">
        <TextInput
          type="text"
          value={food}
          onChange={(e) => setFood(e.target.value)}
          placeholder="Avocado"
        />
      </Field>

      <div className="flex flex-col gap-1">
        <span className="text-small text-platinumDark">Liked it?</span>
        <SegmentedControl options={LIKED_OPTIONS} value={liked} onChange={setLiked} />
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-small text-platinumDark">Reaction</span>
        <SegmentedControl options={REACTION_OPTIONS} value={reaction} onChange={setReaction} />
      </div>

      <Field label="Date">
        <TextInput type="date" value={dateLocal} onChange={(e) => setDateLocal(e.target.value)} />
      </Field>

      <div className="flex gap-2">
        <Button variant="default" disabled={!canSave} onClick={submit} className="flex-1">
          Save
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </FormPanel>
  );
}
