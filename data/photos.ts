import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { EOClientError, type PlaylistItem } from "eo-client";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { assertAuthorized } from "@/lib/auth";
import { eoClient, findFrame, forgetFrame } from "@/lib/eo";
import { dropPicture, readJSON, readPicture, savePicture, writeJSON, type Variant } from "@/lib/photo-store";
import type { GalleryDTO } from "@/app/components/photos/types";

// Data Access Layer for My Photos. The pictures live on the EO frame in the house, not in
// Neon: this reads its playlist, keeps copies (lib/photo-store.ts), and passes changes on.

export const PhotoId = z.string().regex(/^[0-9a-f]{64}$/);
const ById = z.object({ id: PhotoId });
const AddPhoto = z.object({ name: z.string().trim().min(1).max(255), bytes: z.instanceof(Buffer) });

const OFF = "I can't find my frame. Is it on?";

/** Run something against the frame, in Leo's words if it isn't there. */
async function onFrame<T>(fn: (client: ReturnType<typeof eoClient>) => Promise<T>, timeoutMs?: number): Promise<T> {
  const frame = await findFrame();
  if (!frame) throw new Error(OFF);
  try {
    return await fn(eoClient(frame.baseUrl, timeoutMs));
  } catch (e) {
    if (e instanceof EOClientError) throw e; // it answered, just not with a yes
    forgetFrame();
    throw new Error(OFF);
  }
}

export async function listPhotos(): Promise<GalleryDTO> {
  await assertAuthorized();
  let items: PlaylistItem[];
  let online = true;
  try {
    items = await onFrame((c) => c.getPlaylist());
    await writeJSON("playlist", items);
  } catch {
    online = false;
    items = (await readJSON<PlaylistItem[]>("playlist")) ?? [];
  }
  const photos = items
    .filter((i) => i.type === "image")
    .map((i) => ({ id: i.id, addedAt: i.addedAt }))
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  return { photos, online };
}

/** A picture's JPEG bytes, or null if neither Leo nor the frame has it. */
export async function getPhoto(input: { id: string; variant: Variant }): Promise<Buffer | null> {
  const { id } = ById.parse(input);
  await assertAuthorized();
  const have = await readPicture(id, input.variant);
  if (have) return have;
  if (input.variant === "thumb") {
    const full = await getPhoto({ id, variant: "full" });
    if (!full) return null;
    const thumb = await sharp(full).resize(360, 540, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
    await savePicture(id, "thumb", thumb);
    return thumb;
  }
  try {
    const bytes = await onFrame(async (c) => {
      const res = await fetch(c.getMediaUrl(id), { signal: AbortSignal.timeout(15_000) });
      return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
    });
    // The id is the checksum, so a cut-off download can't be kept.
    if (!bytes || createHash("sha256").update(bytes).digest("hex") !== id) return null;
    await savePicture(id, "full", bytes);
    return bytes;
  } catch {
    return null;
  }
}

/** Put a picture on the frame, which shows it right away. */
export async function addPhoto(input: { name: string; bytes: Buffer }): Promise<void> {
  const { name, bytes } = AddPhoto.parse(input);
  await assertAuthorized();
  const meta = await sharp(bytes).metadata().catch(() => null);
  if (meta?.format !== "jpeg") throw new Error("That doesn't look like a picture.");
  try {
    await onFrame((c) => c.uploadMedia(new Uint8Array(bytes), { type: "image", name }), 30_000);
  } catch (e) {
    if (e instanceof EOClientError && e.status === 413) throw new Error("My frame is full. Take something down first.");
    throw e;
  }
}

export async function showPhoto(input: { id: string }): Promise<void> {
  const { id } = ById.parse(input);
  await assertAuthorized();
  await onFrame((c) => c.display(id));
}

export async function removePhoto(input: { id: string }): Promise<void> {
  const { id } = ById.parse(input);
  await assertAuthorized();
  await onFrame((c) => c.deleteMedia(id));
  // A milestone keeps its picture even after it comes off the frame.
  const used = await getSql()`select 1 from milestones where photo_id = ${id} limit 1`;
  if (!used.length) await dropPicture(id);
}
