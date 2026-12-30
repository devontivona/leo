"use server";

// Thin Server Action wrappers for My Photos. Validation, authorization, and talking to
// the EO frame all live behind the server-only DAL (data/photos.ts). Failures come back
// as a message, because Next hides thrown ones in a production build.

import { addPhoto, listPhotos, removePhoto, showPhoto } from "@/data/photos";
import type { GalleryDTO } from "@/app/components/photos/types";

export async function listPhotosAction(): Promise<GalleryDTO> {
  return listPhotos();
}

async function attempt(fn: () => Promise<void>): Promise<{ error: string | null }> {
  try {
    await fn();
    return { error: null };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Something went wrong." };
  }
}

export async function addPhotoAction(form: FormData) {
  return attempt(async () => {
    const file = form.get("file");
    if (!(file instanceof File)) throw new Error("There was no picture in there.");
    await addPhoto({ name: file.name, bytes: Buffer.from(await file.arrayBuffer()) });
  });
}

export async function showPhotoAction(input: { id: string }) {
  return attempt(() => showPhoto(input));
}

export async function removePhotoAction(input: { id: string }) {
  return attempt(() => removePhoto(input));
}
