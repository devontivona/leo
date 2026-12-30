"use client";

import { useEffect, useState } from "react";
import { listPhotosAction } from "@/app/photos/actions";
import { BIRTH } from "../age-clock";
import { photoUrl } from "../photos/types";
import { FormPanel } from "../schedule/form-panel";
import { toLocalDateInputValue } from "../schedule/format";
import { ACCENT, INK, PRESSED } from "../ui/bevel";
import { Button } from "../ui/button";
import { Field, TextArea, TextInput } from "../ui/field";
import type { MilestoneInput } from "./firsts";

/** Tell Leo's side of a first: what, when, the story, and a picture off his frame. */
export function MilestoneForm({ start, busy, onSave, onCancel }: {
  start: MilestoneInput;
  busy: boolean;
  onSave: (milestone: MilestoneInput) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(start.title);
  const [day, setDay] = useState(start.happenedOn ?? toLocalDateInputValue(new Date()));
  // Apart from `day`, so "Not sure" can be taken back without losing the date.
  const [dated, setDated] = useState(start.happenedOn !== null);
  const [story, setStory] = useState(start.story ?? "");
  const [photoId, setPhotoId] = useState(start.photoId);
  const [photos, setPhotos] = useState<string[] | null>(null);

  useEffect(() => {
    let alive = true;
    listPhotosAction().then(
      (g) => alive && setPhotos(g.photos.map((p) => p.id)),
      () => alive && setPhotos([]),
    );
    return () => {
      alive = false;
    };
  }, []);

  // One that's already picked may have come off the frame since.
  const shown = photos && start.photoId && !photos.includes(start.photoId)
    ? [start.photoId, ...photos]
    : photos;

  return (
    <FormPanel>
      <Field label="What I did">
        <TextInput value={title} maxLength={80} placeholder="Met a goat" onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="flex flex-col gap-1">
        <span className="text-small text-platinumDark">When (optional)</span>
        {dated ? (
          <div className="flex items-stretch gap-2">
            <div className="grid min-w-0 flex-1">
              <TextInput aria-label="When" type="date" value={day} min={toLocalDateInputValue(new Date(BIRTH))} max={toLocalDateInputValue(new Date())} onChange={(e) => setDay(e.target.value)} />
            </div>
            <Button className="shrink-0" onClick={() => setDated(false)}>Not sure</Button>
          </div>
        ) : (
          <Button onClick={() => setDated(true)}>Add a date</Button>
        )}
      </div>
      <Field label="The story (optional)">
        <TextArea rows={3} value={story} maxLength={2000} placeholder="Nobody saw it coming, least of all me." onChange={(e) => setStory(e.target.value)} />
      </Field>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-small text-platinumDark">A picture from my frame (optional)</span>
        <div className="flex gap-1.5 overflow-x-auto bg-paper p-1.5" style={{ border: `1px solid ${INK}`, boxShadow: PRESSED, minHeight: "6.2rem" }}>
          {shown?.map((id) => {
            const picked = id === photoId;
            return (
              <button
                key={id}
                type="button"
                aria-label="Use this picture"
                aria-pressed={picked}
                onClick={() => setPhotoId(picked ? null : id)}
                className="shrink-0 border border-ink bg-platinumLight"
                style={{ width: "3.4rem", height: "5.1rem", outline: picked ? `3px solid ${ACCENT}` : "none" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(id, "thumb")} alt="" loading="lazy" draggable={false} className="block h-full w-full object-cover" />
              </button>
            );
          })}
          {!shown?.length && <p className="self-center px-1 text-small">{shown ? "I couldn't find any." : "Finding my frame…"}</p>}
        </div>
      </div>
      <div className="flex gap-2">
        <Button
          variant="default"
          className="flex-1"
          disabled={busy || !title.trim()}
          onClick={() => onSave({ title: title.trim(), happenedOn: (dated && day) || null, story: story.trim() || null, photoId, first: start.first })}
        >
          Save
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </FormPanel>
  );
}
