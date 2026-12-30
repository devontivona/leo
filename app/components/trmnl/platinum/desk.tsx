// Leo's desktop while he's up or napping: what's next, how he is, what he has
// to say, and the day as one list.
import type { ReactNode } from "react";
import { clock } from "@/lib/trmnl/time";
import { SCREEN_HEIGHT as H, SCREEN_WIDTH as W, type PlanItem, type ScreenData, type ScreenEvent } from "@/lib/trmnl/types";
import { LEO_MAC_H, LeoMac, Morning, Picture, PICTURE_H, RoomPicture } from "./art";
import { Chi, CHROME, INK, inkInset, MenuBar, P, PAD, PAPER, Progress, Win, type Box } from "./chrome";
import { glyphFor, Tile } from "./icons";
import { headlineOf, heroOf, isDaytime, presumedNap, presumedUp, split, statusOf, tally } from "./model";

const GAP = 24;
const TOP = 66 + GAP;
const LEFT_W = 876;
const HERO: Box = { x: GAP, y: TOP, w: LEFT_W, h: 609 };
const STATE: Box = { x: GAP, y: HERO.y + HERO.h + GAP, w: LEFT_W, h: 297 };
const SAYS: Box = { x: GAP, y: STATE.y + STATE.h + GAP, w: LEFT_W, h: CHROME + LEO_MAC_H + 2 * PAD };
const DAY: Box = { x: GAP + LEFT_W + GAP, y: TOP, w: W - LEFT_W - 3 * GAP, h: H - TOP - GAP };

/** Largest size that fits `width`, by a safe average of Chicago's letter width. */
const fit = (text: string, width: number, sizes: number[], per = 0.6) => sizes.find((s) => text.length * s * per <= width) ?? sizes[sizes.length - 1];
/** Room for Geneva's descenders in a box that clips. */
const TAILS = { paddingBottom: 5, marginBottom: -5 } as const;
const clip = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

function Desktop() {
  // A 50% stipple, one Mac pixel per dot.
  return (
    <svg width={W} height={H} shapeRendering="crispEdges" style={{ position: "absolute", left: 0, top: 0 }}>
      <pattern id="desk" width={2 * P} height={2 * P} patternUnits="userSpaceOnUse">
        <rect width={2 * P} height={2 * P} fill="#aaaaaa" /><path d={`M0 0h${P}v${P}h-${P}zM${P} ${P}h${P}v${P}h-${P}z`} fill="#777777" />
      </pattern>
      <rect width={W} height={H} fill="url(#desk)" />
    </svg>
  );
}

/**
 * Chicago placed by its ink, not its box: `left` is where the black
 * starts, `baseline` where it stands (see inkInset).
 */
function Ink({ size, left, baseline, maxWidth, children }: { size: number; left: number; baseline: number; maxWidth?: number; children: string }) {
  const pad = Math.round(size * inkInset(children));
  // With line-height 1.25 the baseline falls 1.019 em below the top of the box.
  return <Chi size={size} style={{ position: "absolute", left: left - pad, top: baseline - Math.round(size * 1.019), lineHeight: 1.25, ...(maxWidth && { ...clip, maxWidth: maxWidth + 2 * pad }) }}>{children}</Chi>;
}

function HeroWindow({ data }: { data: ScreenData }) {
  const hero = heroOf(data);
  if (!hero) {
    const mood = data.state.kind === "awake" ? "awake" : "asleep";
    const eyebrow = data.recent.length ? "But while you're here" : "It's a brand new day";
    return <HeroLayout label="Up Next" title="No plan" eyebrow={eyebrow} picture={<RoomPicture mood={mood} />} big="Hello." />;
  }
  const { item, label, eyebrow, at } = hero;
  return (
    <HeroLayout
      label={label} title={item.title} eyebrow={eyebrow} big={at.time} half={at.half}
      picture={<Picture glyph={glyphFor(item)} day={isDaytime(item.startAt, data.timeZone)} />}
    />
  );
}

/**
 * The picture fills the top, with the title set into its dark corner. Title,
 * eyebrow and the big line share one left edge.
 */
function HeroLayout({ label, title, eyebrow, picture, big, half }: {
  label: string; title: string; eyebrow: string; picture: ReactNode; big: string; half?: string;
}) {
  const M = 30;
  const textW = 420; // up to where the pictures get busy
  const titleSize = fit(title, textW, [72, 60, 48, 36], 0.68);
  const size = 168;
  // The half below the picture is just as tall: 36 + eyebrow 27 + 33 + time 126 + 36.
  const base = PICTURE_H + P + 36 + 27;
  return (
    <Win title={label} box={HERO} paper>
      <div style={{ height: PICTURE_H, borderBottom: `${P}px solid ${INK}` }}>{picture}</div>
      <div style={{ color: PAPER }}><Ink size={titleSize} left={M} baseline={M + Math.round(titleSize * 0.75)} maxWidth={textW}>{title}</Ink></div>
      <Ink size={36} left={M} baseline={base}>{eyebrow}</Ink>
      <div style={{ position: "absolute", left: M - size * inkInset(big), top: base + 33 + 126 - Math.round(size * 0.894), display: "flex", alignItems: "baseline", gap: 12 }}>
        <Chi size={size}>{big}</Chi>
        {half && <Chi size={60}>{half}</Chi>}
      </div>
    </Win>
  );
}

function StateWindow({ data }: { data: ScreenData }) {
  const s = statusOf(data);
  const lead = s.since ? `${s.lead} ${s.since.time} ${s.since.half}` : s.lead;
  return (
    <Win title="About This Baby" box={STATE}>
      {/* Even gaps between the ink of each line, not between their boxes. */}
      <Ink size={60} left={PAD + P} baseline={PAD + 45}>{lead}</Ink>
      <div style={{ position: "absolute", left: PAD, top: PAD + 45 + 21 }}><Progress value={s.progress} width={LEFT_W - 30 - 2 * PAD} /></div>
      <span style={{ position: "absolute", left: PAD, bottom: PAD, fontSize: 36, lineHeight: "39px", whiteSpace: "nowrap" }}>{s.caption}</span>
    </Win>
  );
}

function SaysWindow({ data }: { data: ScreenData }) {
  const text = headlineOf(data);
  const awake = data.state.kind === "awake" && (!presumedNap(data) || presumedUp(data));
  const alone = data.plan.length > 0; // otherwise he's already in the window above
  return (
    <Win title="A Message From Leo" box={SAYS}>
      <div style={{ height: "100%", display: "flex", alignItems: "center", gap: 30, padding: `0 ${PAD}px` }}>
        {alone && <LeoMac mood={awake ? "awake" : "asleep"} />}
        <p style={{ margin: 0, flex: 1 }}>
          <Chi size={text.length > 52 ? 36 : 48} style={{ whiteSpace: "normal", lineHeight: 1.25, display: "block" }}>{text}</Chi>
        </p>
      </div>
    </Win>
  );
}

/**
 * One line of the day. Real things get a solid tile; planned things a dotted
 * tile and a "~". AM/PM is left out: the list is
 * in order, and last night's bedtime says when it ended.
 */
function Row({ item, h, planned, tz }: { item: ScreenEvent | PlanItem; h: number; planned?: boolean; tz: string }) {
  const night = item.kind === "bedtime" && !planned && item.endAt;
  const detail = night ? `${item.detail}, up at ${split(item.endAt!, tz).time}` : item.detail;
  const lines = h >= 75 ? 2 : 1;
  return (
    <li style={{ height: h, display: "flex", alignItems: "center", paddingLeft: 18, gap: 15 }}>
      <Tile glyph={glyphFor(item)} planned={planned} cells={h >= 54 ? 16 : 14} />
      <span style={{ width: 126, flex: "none", textAlign: "right", fontSize: 36, whiteSpace: "nowrap" }}>{planned ? "~" : ""}{split(item.startAt, tz).time}</span>
      <Chi size={36} style={{ width: 174, flex: "none", ...clip, lineHeight: 1.25 }}>{item.title}</Chi>
      <span style={{ flex: 1, minWidth: 0, marginRight: 12, fontSize: 36, lineHeight: "36px", ...TAILS, ...(lines === 1 ? clip : { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }) }}>{detail}</span>
    </li>
  );
}

function DayWindow({ data }: { data: ScreenData }) {
  const INFO = 51, HEAD = 57;
  const room = DAY.h - 66 - 12 - 4 * P - INFO - HEAD;
  const plan = data.plan.slice(0, 10);
  const maxRecent = Math.floor(room / 48) - Math.max(plan.length, 1);
  const recent = data.recent.slice(-maxRecent);
  const hidden = data.recent.length - recent.length;
  const n = recent.length + Math.max(plan.length, 1);
  const h = Math.min(78, Math.floor(room / n / P) * P);
  const sum = tally(data.recent);
  const spare = room - n * h;
  const picture = spare >= 330;
  return (
    <Win title="My Day" box={DAY} paper>
      <div style={{ height: INFO, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 18px", background: "#dddddd", borderBottom: `${P}px solid ${INK}`, fontSize: 36 }}>
        <span>{sum ? `So far: ${sum}` : data.recent.length ? "So far: one good night's work." : "So far: nothing. Give me a minute."}</span>
        {hidden > 0 && <span>{hidden} earlier</span>}
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{recent.map((e) => <Row key={e.id} item={e} h={h} tz={data.timeZone} />)}</ul>
      <div style={{ height: HEAD, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 18, padding: "0 18px", background: INK }}>
        <Chi size={36} style={{ color: PAPER }}>The plan, probably</Chi>
        <span style={{ flex: 1 }} />
        {data.planStatus === "stale" && <span style={{ color: PAPER, fontSize: 36 }}>From earlier</span>}
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{plan.map((p) => <Row key={p.id} item={p} h={h} planned tz={data.timeZone} />)}</ul>
      {plan.length === 0 && <p style={{ margin: 0, padding: "0 18px", height: h, lineHeight: `${h}px`, fontSize: 36 }}>Nothing yet. I like to keep my options open.</p>}
      {picture && (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, borderTop: `${P}px solid ${INK}` }}>
          <Morning h={spare - 18} />
        </div>
      )}
    </Win>
  );
}

export function Desk({ data }: { data: ScreenData }) {
  const date = new Date(data.now).toLocaleDateString("en-US", { timeZone: data.timeZone, weekday: "short", month: "short", day: "numeric" });
  return (
    <>
      <Desktop />
      <MenuBar right={<><Chi size={36}>{date}</Chi><Chi size={36}>As of {clock(data.now, data.timeZone)}</Chi></>} />
      <HeroWindow data={data} />
      <StateWindow data={data} />
      <SaysWindow data={data} />
      <DayWindow data={data} />
    </>
  );
}
