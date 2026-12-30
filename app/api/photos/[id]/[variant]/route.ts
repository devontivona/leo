import { getPhoto, PhotoId } from "@/data/photos";

// Serves the frame's pictures to the browser, which can't reach the frame itself.
//
//   GET /api/photos/<id>/full    → as stored on the frame
//   GET /api/photos/<id>/thumb   → small, for the gallery

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; variant: string }> }) {
  const { id, variant } = await params;
  const known = variant === "full" || variant === "thumb";
  const bytes = known && PhotoId.safeParse(id).success ? await getPhoto({ id, variant }) : null;
  if (!bytes) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.length),
      // The id is a hash of the bytes, so they never change. Private: keep it out of Cloudflare.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
