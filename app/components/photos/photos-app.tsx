"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { addPhotoAction, listPhotosAction, removePhotoAction, showPhotoAction } from "@/app/photos/actions";
import { Button } from "../ui/button";
import { PANE, Well } from "../ui/well";
import { CropToFrame } from "./crop-to-frame";
import { PhotoDetail } from "./photo-detail";
import { PhotoGrid } from "./photo-grid";
import type { GalleryDTO } from "./types";

/**
 * My Photos: the pictures on the EO frame in the house. Browse them, put one up, add
 * more, or take one down. The frame is the only home they have, so what's here is
 * always what's there.
 */
export function PhotosApp() {
  const [gallery, setGallery] = useState<GalleryDTO | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<File[]>([]); // picked, waiting to be cropped
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      setGallery(await listPhotosAction());
    } catch {
      setError("I couldn't get my photos. Try opening this again.");
    }
  }, []);

  useEffect(() => {
    let alive = true;
    listPhotosAction().then(
      (g) => alive && setGallery(g),
      () => alive && setError("I couldn't get my photos. Try opening this again."),
    );
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 4000);
    return () => clearTimeout(t);
  }, [flash]);

  /** Do something to the frame; true if it worked. */
  async function run(fn: () => Promise<{ error: string | null }>, done: string): Promise<boolean> {
    setBusy(true);
    setError(null);
    setFlash(null);
    const res = await fn().catch(() => ({ error: "That didn't go through. Try again." }));
    setBusy(false);
    setError(res.error);
    if (!res.error) setFlash(done);
    return !res.error;
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    setAdding([...(e.target.files ?? [])]);
    e.target.value = ""; // so the same file can be picked again
  }

  async function add(framed: File) {
    const form = new FormData();
    form.set("file", framed);
    if (!(await run(() => addPhotoAction(form), "It's up on my frame."))) return;
    setAdding((files) => files.slice(1));
    await refresh();
  }

  async function remove(id: string) {
    if (!confirm("Delete this picture? My frame has the only copy.")) return;
    if (!(await run(() => removePhotoAction({ id }), "Gone."))) return;
    setOpenId(null);
    await refresh();
  }

  const photos = gallery?.photos ?? [];
  const at = photos.findIndex((p) => p.id === openId);
  const open = photos[at];
  const notes = (
    <>
      {error && <p className="text-small" style={{ color: "#a00000" }}>{error}</p>}
      {flash && <p className="text-small">{flash}</p>}
      {gallery && !gallery.online && <p className="text-small">My frame is off, so these are from memory.</p>}
    </>
  );

  if (adding.length > 0) {
    return (
      <div className="flex flex-col gap-2">
        {notes}
        <CropToFrame
          key={`${adding.length}-${adding[0].name}`}
          file={adding[0]}
          left={adding.length - 1}
          busy={busy}
          onSend={add}
          onCancel={() => setAdding((files) => files.slice(1))}
        />
      </div>
    );
  }

  if (open) {
    return (
      <div className="flex flex-col gap-2">
        {notes}
        <PhotoDetail
          photo={open}
          position={`${at + 1} of ${photos.length}`}
          online={gallery!.online}
          busy={busy}
          onNewer={at > 0 ? () => setOpenId(photos[at - 1].id) : undefined}
          onOlder={at < photos.length - 1 ? () => setOpenId(photos[at + 1].id) : undefined}
          onShow={() => void run(() => showPhotoAction({ id: open.id }), "Go look at my frame.")}
          onRemove={() => void remove(open.id)}
          onClose={() => setOpenId(null)}
        />
      </div>
    );
  }

  return (
    <div className={PANE}>
      <input ref={picker} type="file" accept="image/*" multiple onChange={onPick} className="hidden" />
      <Button className="shrink-0" disabled={!gallery?.online} onClick={() => picker.current?.click()}>Add a photo</Button>
      {notes}
      {photos.length > 0 ? (
        <PhotoGrid photos={photos} onOpen={(p) => setOpenId(p.id)} />
      ) : (
        <Well>
          <p className="px-2 py-3 text-small">{gallery ? "No pictures of me yet. Fix that." : error ? "Nothing to show." : "Finding my frame…"}</p>
        </Well>
      )}
    </div>
  );
}
