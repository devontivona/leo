// Shared DTOs for My Photos — imported by both the server-only DAL (data/photos.ts)
// and the client components. No server-only imports here so it's safe on both sides.

export interface PhotoDTO {
  /** SHA-256 of the picture, as the frame names it. */
  id: string;
  /** When it went on the frame (ISO UTC). The frame doesn't know when it was taken. */
  addedAt: string;
}

export interface GalleryDTO {
  /** Newest first. */
  photos: PhotoDTO[];
  /** False when the frame can't be reached and these are the pictures Leo remembers. */
  online: boolean;
}

export const photoUrl = (id: string, variant: "full" | "thumb") => `/api/photos/${id}/${variant}`;
