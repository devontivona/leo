import { hasDisplayToken } from "@/lib/trmnl/token";
import { renderScreen } from "@/lib/trmnl/render";
import { FIXTURES } from "@/lib/trmnl/fixtures";

// GET /api/trmnl/preview[?scenario=afternoon] → the exact PNG the
// X would show. Never pushes to the device. See scripts/trmnl-preview.sh.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!hasDisplayToken(req.headers)) return new Response("Not found", { status: 404 });
  const scenario = new URL(req.url).searchParams.get("scenario") ?? undefined;
  if (scenario && !FIXTURES[scenario]) {
    return Response.json({ error: "bad scenario", scenarios: Object.keys(FIXTURES) }, { status: 400 });
  }
  try {
    const png = await renderScreen({ scenario });
    return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
