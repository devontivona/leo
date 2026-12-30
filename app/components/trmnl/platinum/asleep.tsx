// Asleep for the night: just the house under the moon, one light on.
import { clock } from "@/lib/trmnl/time";
import { SCREEN_HEIGHT as H, SCREEN_WIDTH as W, type ScreenData } from "@/lib/trmnl/types";
import { LEO_MAC_H, LeoMac, Night } from "./art";
import { Chi, CHROME, inkInset, PAD, Win } from "./chrome";
import { headlineOf, split, tally } from "./model";

const WIN_H = CHROME + LEO_MAC_H + 2 * PAD;

export function Asleep({ data }: { data: ScreenData }) {
  const at = data.state.since ? split(data.state.since, data.timeZone) : null;
  const sum = tally(data.recent);
  const text = headlineOf(data);
  return (
    <>
      <Night />
      <div style={{ position: "absolute", left: 96, top: 150, color: "#fff" }}>
        <Chi size={at ? 96 : 240} style={{ display: "block", marginLeft: `${-inkInset("A")}em` }}>{at ? "Asleep since" : "Asleep"}</Chi>
        {at && (
          <span style={{ display: "flex", alignItems: "baseline", gap: 24, marginTop: 24 }}>
            <Chi size={at.time.length > 4 ? 288 : 336} style={{ marginLeft: `${-inkInset(at.time)}em` }}>{at.time}</Chi><Chi size={84}>{at.half}</Chi>
          </span>
        )}
      </div>
      <Win title="Good Night" box={{ x: 96, y: H - 72 - WIN_H, w: W - 192, h: WIN_H }}>
        <div style={{ height: "100%", display: "flex", alignItems: "center", gap: 48, padding: `0 ${PAD}px` }}>
          <LeoMac mood="asleep" />
          <div style={{ flex: 1 }}>
            <Chi size={text.length > 45 ? 48 : 60} style={{ whiteSpace: "normal", lineHeight: 1.25, display: "block", marginLeft: `${-inkInset(text)}em` }}>{text}</Chi>
            <p style={{ margin: "18px 0 0", fontSize: 36, lineHeight: "45px", whiteSpace: "nowrap" }}>
              {sum && `Today: ${sum}. `}Last updated {clock(data.now, data.timeZone)}.
            </p>
          </div>
        </div>
      </Win>
    </>
  );
}
