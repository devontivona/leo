import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PlatinumScreen } from "@/app/components/trmnl/platinum";
import { hasDisplayToken } from "@/lib/trmnl/token";
import { FIXTURES } from "@/lib/trmnl/fixtures";
import { getScreenData } from "@/lib/trmnl/screen-data";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "@/lib/trmnl/types";

// What headless Chrome screenshots for the TRMNL X. Exactly one panel, 1:1.
// ?scenario=<fixture> renders a made-up day instead of the real one.
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { scenario } = await searchParams;
  if (!hasDisplayToken(await headers())) notFound();
  const data = scenario ? FIXTURES[scenario] : await getScreenData();
  if (!data) notFound();
  return (
    <main id="trmnl-screen" style={{ position: "relative", width: SCREEN_WIDTH, height: SCREEN_HEIGHT, overflow: "hidden", background: "#fff" }}>
      <PlatinumScreen data={data} />
    </main>
  );
}
