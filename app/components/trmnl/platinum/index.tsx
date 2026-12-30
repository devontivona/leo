import type { ScreenData } from "@/lib/trmnl/types";
import { Asleep } from "./asleep";
import { Desk } from "./desk";
import { leoTwelve } from "./fonts";

/**
 * The Mac OS 9 screen for the TRMNL X. Three device pixels make one Mac pixel,
 * so this is a 624×468 Mac desktop at its true size.
 */
export function PlatinumScreen({ data }: { data: ScreenData }) {
  return (
    <div className={leoTwelve.className} style={{ position: "absolute", inset: 0, overflow: "hidden", color: "#000", lineHeight: 1.2 }}>
      {data.state.kind === "asleep" ? <Asleep data={data} /> : <Desk data={data} />}
    </div>
  );
}
