"use client";

import { ListHeading } from "../ui/list-heading";
import { Well } from "../ui/well";
import { photoUrl, type PhotoDTO } from "./types";

function monthOf(iso: string): string {
  return new Date(iso).toLocaleDateString([], { month: "long", year: "numeric" });
}

/** The gallery: thumbnails by the month they went on the frame. Tap one to open it. */
export function PhotoGrid({ photos, onOpen }: { photos: PhotoDTO[]; onOpen: (photo: PhotoDTO) => void }) {
  const months: { name: string; photos: PhotoDTO[] }[] = [];
  for (const p of photos) {
    const name = monthOf(p.addedAt);
    const last = months[months.length - 1];
    if (last?.name === name) last.photos.push(p);
    else months.push({ name, photos: [p] });
  }

  return (
    <Well scroll>
      {months.map((m, i) => (
        <section key={m.name}>
          <ListHeading first={i === 0} aside={m.photos.length}>{m.name}</ListHeading>
          <div className="grid gap-1.5 p-1.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(5rem, 1fr))" }}>
            {m.photos.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpen(p)}
                aria-label="Open this picture"
                className="block overflow-hidden border border-ink bg-platinumLight"
                style={{ aspectRatio: "2 / 3", touchAction: "manipulation" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(p.id, "thumb")} alt="" loading="lazy" draggable={false} className="block h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </section>
      ))}
    </Well>
  );
}
