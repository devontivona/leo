// Leo's desktop while he's up or napping: what's next, how he is, what he has
// to say, and the day as one list.
import type { ReactNode } from "react";
import { clock } from "@/lib/trmnl/time";
import { SCREEN_HEIGHT as H, SCREEN_WIDTH as W, type PlanItem, type ScreenData, type ScreenEvent } from "@/lib/trmnl/types";
import { LeoMac, Morning, Picture, PICTURE, RoomPicture } from "./art";
import { Chi, INK, MenuBar, P, PAPER, Progress, Win, type Box } from "./chrome";
import { glyphFor, Tile } from "./icons";
import { headlineOf, heroOf, isDaytime, presumedNap, presumedUp, split, statusOf, tally, type Clock } from "./model";

const GAP = 30;
const TOP = 66 + GAP;
const LEFT_W = 876;
const HERO: Box = { x: GAP, y: TOP, w: LEFT_W, h: 624 };
const STATE: Box = { x: GAP, y: TOP + 624 + GAP, w: LEFT_W, h: 285 };
const SAYS: Box = { x: GAP, y: STATE.y + 285 + GAP, w: LEFT_W, h: H - GAP - (STATE.y + 285 + GAP) };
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

function BigTime({ at, size, half = 36 }: { at: Clock; size: number; half?: number }) {
  return (
    <span style={{ display: "flex", alignItems: "baseline", gap: Math.round(size / 12) }}>
      <Chi size={size}>{at.time}</Chi>
      <Chi size={half}>{at.half}</Chi>
    </span>
  );
}

/**
 * Chicago placed by its ink, not its box: `left`/`right` is where the black
 * starts or ends, `baseline` where it stands. Every glyph has 1/12 em of space on
 * each side, except "1", which has 2/12 on its left.
 */
function Ink({ size, left, right, baseline, maxWidth, children }: { size: number; left?: number; right?: number; baseline: number; maxWidth?: number; children: string }) {
  const pad = Math.round((size / 12) * (children.startsWith("1") ? 2 : 1));
  const x = left !== undefined ? { left: left - pad } : { right: right! - Math.round(size / 12) };
  // With line-height 1.25 the baseline falls 1.019 em below the top of the box.
  return <Chi size={size} style={{ position: "absolute", ...x, top: baseline - Math.round(size * 1.019), lineHeight: 1.25, ...(maxWidth && { ...clip, maxWidth: maxWidth + 2 * pad }) }}>{children}</Chi>;
}

function HeroWindow({ data }: { data: ScreenData }) {
  const hero = heroOf(data);
  if (!hero) {
    const mood = data.state.kind === "awake" ? "awake" : "asleep";
    const eyebrow = data.recent.length ? "But while you're here" : "It's a brand new day";
    return <HeroLayout label="Up Next" title="No plan" eyebrow={eyebrow} picture={<RoomPicture mood={mood} />} big="Hello." size={264} />;
  }
  const { item, label, eyebrow, at } = hero;
  const long = at.time.length > 4;
  return (
    <HeroLayout
      label={label} title={item.title} eyebrow={eyebrow} big={at.time} size={long ? 240 : 264} corner={at.half} cornerSize={long ? 60 : 72}
      picture={<Picture glyph={glyphFor(item)} day={isDaytime(item.startAt, data.timeZone)} />}
    />
  );
}

/**
 * Title, eyebrow and the big line share one left edge. The picture sits opposite,
 * and the corner text (AM/PM) ends on the picture's right edge.
 */
function HeroLayout({ label, title, eyebrow, picture, big, size, corner, cornerSize = 72 }: {
  label: string; title: string; eyebrow: string; picture: ReactNode; big: string; size: number; corner?: string; cornerSize?: number;
}) {
  const M = 24;
  const bottom = HERO.h - 90 - M; // less the frame and title bar
  const side = PICTURE + 2 * P;
  const textW = LEFT_W - 36 - 2 * M - side - 30;
  const titleSize = fit(title, textW, [120, 96, 72, 60, 48, 36], 0.68);
  return (
    <Win title={label} box={HERO} paper>
      <Ink size={titleSize} left={M} baseline={M + Math.round(titleSize * 0.75)} maxWidth={textW}>{title}</Ink>
      <Ink size={36} left={M} baseline={M + side}>{eyebrow}</Ink>
      <div style={{ position: "absolute", right: M, top: M, padding: P, background: INK }}>{picture}</div>
      <Ink size={size} left={M} baseline={bottom}>{big}</Ink>
      {corner && <Ink size={cornerSize} right={M} baseline={bottom}>{corner}</Ink>}
    </Win>
  );
}

function StateWindow({ data }: { data: ScreenData }) {
  const s = statusOf(data);
  return (
    <Win title="About This Baby" box={STATE}>
      <div style={{ padding: "6px 15px 3px", boxSizing: "border-box", display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 24, height: 84 }}>
          <Chi size={60}>{s.lead}</Chi>
          {s.since && <BigTime at={s.since} size={84} />}
        </div>
        <Progress value={s.progress} width={LEFT_W - 60} />
        <span style={{ fontSize: 36, lineHeight: "39px", paddingBottom: 3 }}>{s.caption}</span>
      </div>
    </Win>
  );
}

function SaysWindow({ data }: { data: ScreenData }) {
  const text = headlineOf(data);
  const awake = data.state.kind === "awake" && (!presumedNap(data) || presumedUp(data));
  const alone = data.plan.length > 0; // otherwise he's already in the window above
  return (
    <Win title="A Message From Leo" box={SAYS}>
      <div style={{ height: "100%", display: "flex", alignItems: "center", gap: 36, padding: "0 18px" }}>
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
      <Chi size={36} style={{ width: 165, flex: "none", ...clip, lineHeight: 1.25 }}>{item.title}</Chi>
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
        {data.planStatus === "stale" && <span style={{ color: PAPER, fontSize: 36 }}>from earlier</span>}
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
      <MenuBar right={<><Chi size={36}>{date}</Chi><Chi size={36}>as of {clock(data.now, data.timeZone)}</Chi></>} />
      <HeroWindow data={data} />
      <StateWindow data={data} />
      <SaysWindow data={data} />
      <DayWindow data={data} />
    </>
  );
}
