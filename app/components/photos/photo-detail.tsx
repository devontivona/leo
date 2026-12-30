"use client";

import { Arrow } from "../ui/arrow";
import { Button } from "../ui/button";
import { Well } from "../ui/well";
import { photoUrl, type PhotoDTO } from "./types";

/** One picture, with arrows to page through the rest. */
export function PhotoDetail({ photo, position, online, busy, onNewer, onOlder, onShow, onRemove, onClose }: {
  photo: PhotoDTO;
  position: string;
  online: boolean;
  busy: boolean;
  onNewer?: () => void;
  onOlder?: () => void;
  onShow: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const added = new Date(photo.addedAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button aria-label="Newer picture" disabled={!onNewer} onClick={onNewer}><Arrow dir="left" /></Button>
        <div className="min-w-0 flex-1 text-center leading-tight">
          <p className="font-bold">{position}</p>
          <p className="text-small">On my frame since {added}</p>
        </div>
        <Button aria-label="Older picture" disabled={!onOlder} onClick={onOlder}><Arrow dir="right" /></Button>
      </div>

      <Well flush>
        {/* Black until it loads, and beside it when the window is wide. */}
        <div className="bg-ink" style={{ height: "min(58vh, 34rem)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={photo.id} src={photoUrl(photo.id, "full")} alt="" draggable={false} className="block h-full w-full object-contain" />
        </div>
      </Well>

      <div className="flex gap-2">
        <Button className="flex-1" onClick={onClose}>Back</Button>
        <Button className="flex-1" disabled={!online || busy} onClick={onShow}>Show now</Button>
        <Button disabled={!online || busy} onClick={onRemove}>Delete</Button>
      </div>
    </div>
  );
}
