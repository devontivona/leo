#!/usr/bin/env node
// leo — Leo's own command-line tool for logging his schedule.
//
// Talks straight to Neon (the same Postgres the app uses) via the serverless
// driver, mirroring db/migrate.mjs. It does NOT import the server-only DAL
// (data/events.ts) — instead it re-runs the same small INSERTs. The DB CHECK
// constraints in db/*.sql are the shared source of truth, so the CLI and the
// web UI can't drift on what a valid event looks like.
//
// Design: instant by default. `leo feed` logs a feed happening now; `--ago`
// backdates it and `--for` gives it a duration. Diapers are instantaneous.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// Output helpers (stdout = results, stderr = diagnostics; exit 1 on error)
// ---------------------------------------------------------------------------

function fail(msg) {
  process.stderr.write(`error: ${msg}\n`);
  process.exit(1);
}

function ok(msg) {
  process.stdout.write(`${msg}\n`);
}

// ---------------------------------------------------------------------------
// DATABASE_URL resolution: env first, then ~/.config/leo/env, then a repo
// .env.local (so it just works when run from a checkout). No dotenv dep.
// ---------------------------------------------------------------------------

function readEnvVar(file, key) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return null;
  }
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    if (line.slice(0, eq).trim() !== key) continue;
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    return val;
  }
  return null;
}

const CONFIG_FILE = join(homedir(), ".config", "leo", "env");

function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const candidates = [
    CONFIG_FILE,
    join(__dirname, "..", ".env.local"), // repo root when run from a checkout
    join(process.cwd(), ".env.local"),
  ];
  for (const f of candidates) {
    const url = readEnvVar(f, "DATABASE_URL");
    if (url) return url;
  }
  fail(
    "DATABASE_URL is not set. Export it, or put it in ~/.config/leo/env\n" +
      "(KEY=VALUE form). The installer seeds it from the repo's .env.local.",
  );
}

function getSql() {
  return neon(databaseUrl());
}

// ---------------------------------------------------------------------------
// Timezone. Times are stored UTC but humans think in their local wall clock.
// The household runs on Pacific by default; --tz or LEO_TZ override per call /
// per machine. We set process.env.TZ so `--at` wall-clock strings parse in this
// zone, and pass it explicitly to every formatter so display matches the app.
// Explicit ISO offsets (…Z, +/-hh:mm) are always honored as absolute instants.
// ---------------------------------------------------------------------------

const DEFAULT_TZ = "America/Los_Angeles";
let activeTz = DEFAULT_TZ;

function resolveTimeZone(flags) {
  return (
    (typeof flags.tz === "string" && flags.tz) ||
    process.env.LEO_TZ ||
    readEnvVar(CONFIG_FILE, "LEO_TZ") ||
    DEFAULT_TZ
  );
}

function assertValidTz(tz) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
  } catch {
    fail(`unknown timezone "${tz}" — use an IANA name like America/Los_Angeles`);
  }
}

// ---------------------------------------------------------------------------
// Argument parsing — flat subcommands, a known set of value-taking flags.
// Supports `--flag value`, `--flag=value`, and bare boolean `--flag`.
// ---------------------------------------------------------------------------

const VALUE_FLAGS = new Set(["ml", "tsp", "tbsp", "ago", "at", "for", "note", "limit", "tz", "item", "reaction", "file", "text", "from", "to"]);

function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (a.startsWith("--")) {
      let key = a.slice(2);
      let val;
      const eq = key.indexOf("=");
      if (eq >= 0) {
        val = key.slice(eq + 1);
        key = key.slice(0, eq);
      }
      if (VALUE_FLAGS.has(key)) {
        if (val === undefined) {
          val = argv[++i];
          if (val === undefined) fail(`--${key} needs a value`);
        }
        flags[key] = val;
      } else {
        flags[key] = val === undefined ? true : val;
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

// ---------------------------------------------------------------------------
// Time + duration parsing. Times are stored UTC; we accept relative (--ago)
// or absolute (--at) and emit ISO strings, exactly like the UI does.
// ---------------------------------------------------------------------------

function parseDuration(s) {
  const str = String(s).trim().toLowerCase();
  if (/^\d+$/.test(str)) return parseInt(str, 10); // bare number = minutes
  const m = str.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/);
  if (!m || (!m[1] && !m[2])) {
    fail(`bad duration "${s}" — use e.g. 30m, 1h, or 1h15m`);
  }
  return parseInt(m[1] || "0", 10) * 60 + parseInt(m[2] || "0", 10);
}

/** YYYY-MM-DD for "now" in the active timezone (for bare HH:MM --at values). */
function todayYMD(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: activeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Parse --at. Bare "HH:MM" means today at that time in the active timezone;
 *  full date-times parse in that zone; explicit ISO offsets stay absolute. */
function parseAt(s, day = todayYMD(), flag = "at") {
  const str = String(s).trim();
  const candidate = /^\d{1,2}:\d{2}$/.test(str) ? `${day} ${str}` : str;
  const d = new Date(candidate);
  if (Number.isNaN(d.getTime())) {
    fail(`bad --${flag} "${s}" — use "HH:MM", "YYYY-MM-DD HH:MM", or full ISO`);
  }
  return d;
}

/** When did the event happen? --at wins (absolute), else now minus --ago. */
function resolveStart(flags) {
  if (flags.at !== undefined) return parseAt(flags.at);
  const now = new Date();
  if (flags.ago !== undefined) {
    return new Date(now.getTime() - parseDuration(flags.ago) * 60000);
  }
  return now;
}

function intOption(flags, key) {
  if (flags[key] === undefined) return null;
  const n = Number(flags[key]);
  if (!Number.isInteger(n) || n < 0) fail(`--${key} must be a non-negative whole number`);
  return n;
}

/** --tbsp (preferred) or --tsp: an integer or decimal amount, must be > 0.
 *  Stored as teaspoons (1 tbsp = 3 tsp); the app displays tbsp. */
function tspOption(flags) {
  if (flags.tbsp !== undefined) {
    const t = Number(flags.tbsp);
    if (!Number.isFinite(t) || t <= 0) fail("--tbsp must be a positive number (e.g. 2 or 1.5)");
    return Math.round(t * 3 * 100) / 100;
  }
  if (flags.tsp === undefined) return null;
  const n = Number(flags.tsp);
  if (!Number.isFinite(n) || n <= 0) fail("--tsp must be a positive number (e.g. 2 or 1.5)");
  return n;
}

function noteOption(flags) {
  if (flags.note === undefined) return null;
  const n = String(flags.note).trim();
  if (n.length > 1000) fail("--note is too long (max 1000 chars)");
  return n || null;
}

// ---------------------------------------------------------------------------
// Row → DTO (camelCase, ISO timestamps) — matches data/events.ts EventDTO.
// ---------------------------------------------------------------------------

const iso = (v) => (v instanceof Date ? v : new Date(v)).toISOString();

function rowToDTO(r) {
  return {
    id: r.id,
    type: r.type,
    startAt: iso(r.start_at),
    endAt: r.end_at == null ? null : iso(r.end_at),
    fedLeft: r.fed_left,
    fedRight: r.fed_right,
    fedBottle: r.fed_bottle,
    bottleMl: r.bottle_ml,
    fedSolid: r.fed_solid,
    solidTsp: r.solid_tsp == null ? null : Number(r.solid_tsp),
    pee: r.pee,
    poo: r.poo,
    note: r.note,
  };
}

// ---------------------------------------------------------------------------
// Human formatting
// ---------------------------------------------------------------------------

function clockTime(isoStr) {
  return new Date(isoStr).toLocaleTimeString(undefined, {
    timeZone: activeTz,
    hour: "numeric",
    minute: "2-digit",
  });
}

function dayTime(isoStr) {
  return new Date(isoStr).toLocaleString(undefined, {
    timeZone: activeTz,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function durationMin(dto) {
  if (!dto.endAt) return null;
  return Math.round((new Date(dto.endAt) - new Date(dto.startAt)) / 60000);
}

function humanizeAgo(isoStr) {
  const mins = Math.round((Date.now() - new Date(isoStr).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m ago` : `${h}h ago`;
}

function describe(dto) {
  if (dto.type === "feed") {
    const src = [
      dto.fedLeft && "left",
      dto.fedRight && "right",
      dto.fedBottle && (dto.bottleMl != null ? `bottle ${dto.bottleMl}ml` : "bottle"),
      dto.fedSolid && (dto.solidTsp != null ? `solids ${Math.round((dto.solidTsp / 3) * 100) / 100}tbsp` : "solids"),
    ].filter(Boolean);
    return `feed (${src.join(", ")})`;
  }
  if (dto.type === "sleep") return "nap";
  if (dto.type === "bedtime") return "bedtime";
  if (dto.type === "diaper") {
    const what = [dto.pee && "pee", dto.poo && "poop"].filter(Boolean);
    return what.length ? `diaper (${what.join(" + ")})` : "diaper (dry)";
  }
  return dto.type;
}

function confirm(dto) {
  if (dto.type === "sleep" && dto.endAt === null) return ok(`✓ Nap started — ${clockTime(dto.startAt)}. \`leo wake\` ends it.`);
  const dur = durationMin(dto);
  const when = clockTime(dto.startAt);
  const tail = dur ? `, ${dur} min` : "";
  ok(`✓ Logged ${describe(dto)} — ${when}${tail}`);
}

// ---------------------------------------------------------------------------
// Write commands
// ---------------------------------------------------------------------------

async function createTimed(type, flags) {
  const start = resolveStart(flags);

  let fedLeft = null;
  let fedRight = null;
  let fedBottle = null;
  let ml = null;
  let fedSolid = null;
  let tsp = null;

  if (type === "feed") {
    fedLeft = Boolean(flags.left);
    fedRight = Boolean(flags.right);
    fedBottle = Boolean(flags.bottle);
    ml = intOption(flags, "ml");
    if (ml != null && !fedBottle) fedBottle = true; // --ml implies a bottle
    fedSolid = Boolean(flags.solid);
    tsp = tspOption(flags);
    if (tsp != null && !fedSolid) fedSolid = true; // --tsp implies solids
    if (!fedLeft && !fedRight && !fedBottle && !fedSolid) {
      fail("a feed needs a source: pass --left, --right, --bottle, and/or --solid");
    }
  }

  // Default duration: nursing (left/right, no bottle/solid) defaults to 15
  // min unless overridden; everything else (bottle, solid, naps, etc) is 0.
  const isNursing = type === "feed" && (fedLeft || fedRight) && !fedBottle && !fedSolid;
  const durMin = flags.for !== undefined ? parseDuration(flags.for) : (isNursing ? 15 : 0);
  const end = new Date(start.getTime() + durMin * 60000);

  const note = noteOption(flags);
  const sql = getSql();
  if (type === "sleep") {
    // Without a length this would be a nap that ended the moment it began.
    if (durMin <= 0) fail("how long was the nap? If he's still asleep, use `leo nap --start` (with --at or --ago if it began earlier). If it's over, add --for <length>.");
    // The same nap, started live and then logged again whole, would count twice.
    const nap = await openEvent("sleep");
    if (nap && end > new Date(nap.start_at)) {
      fail(`a nap is already running, since ${clockTime(iso(nap.start_at))}. End it with \`leo wake\`.`);
    }
  }
  const rows = await sql`
    insert into events (type, start_at, end_at, fed_left, fed_right, fed_bottle, bottle_ml, fed_solid, solid_tsp, note)
    values (
      ${type}, ${start.toISOString()}, ${end.toISOString()},
      ${fedLeft}, ${fedRight}, ${fedBottle}, ${ml}, ${fedSolid}, ${tsp}, ${note}
    )
    returning *
  `;
  return rowToDTO(rows[0]);
}

/** Open a running timer (end_at null) at the resolved start — for events whose
 *  end isn't known yet (bedtime: you know when he went down, not when he'll
 *  wake). Closed later with `closeOpen`. */
async function startOpen(type, flags) {
  const start = resolveStart(flags);
  const note = noteOption(flags);
  const sql = getSql();
  try {
    const rows = await sql`
      insert into events (type, start_at, note)
      values (${type}, ${start.toISOString()}, ${note})
      returning *
    `;
    return rowToDTO(rows[0]);
  } catch (e) {
    if (isUniqueViolation(e)) fail(`a ${type === "sleep" ? "nap" : type} is already running — close it first.`);
    throw e;
  }
}

async function openEvent(type) {
  const rows = await getSql()`
    select * from events where type = ${type} and end_at is null order by start_at desc limit 1
  `;
  return rows[0] ?? null;
}

/** Start a nap whose end isn't known yet. `leo wake` ends it. */
async function startNap(flags) {
  if (flags.for !== undefined) fail("--start is for a nap that isn't over yet, so it can't take --for");
  if (await openEvent("bedtime")) fail("bedtime is still running — end it with `leo wake` first.");
  return startOpen("sleep", flags);
}

/** End whichever sleep is running: the nap if there is one, else the night. */
async function wake(flags) {
  if (await openEvent("sleep")) return closeOpen("sleep", flags);
  if (await openEvent("bedtime")) return closeOpen("bedtime", flags);
  fail("no nap or bedtime is currently running.");
}

function isUniqueViolation(e) {
  return Boolean(e && (e.code === "23505" || /duplicate key/.test(e.message || "")));
}

/** Close the most recent open (end_at null) event of a type, at the resolved
 *  end time (default now). */
async function closeOpen(type, flags) {
  const sql = getSql();
  const open = await sql`
    select * from events where type = ${type} and end_at is null
    order by start_at desc limit 1
  `;
  if (!open.length) fail(`no ${type} is currently running.`);
  const end = resolveStart(flags);
  if (end < new Date(open[0].start_at)) {
    fail(`that end time is before the ${type === "sleep" ? "nap" : type} started — check --at/--ago.`);
  }
  const rows = await sql`
    update events set end_at = ${end.toISOString()} where id = ${open[0].id} returning *
  `;
  return rowToDTO(rows[0]);
}

// ---------------------------------------------------------------------------
// Fixing mistakes. Both take an id from `leo log`; the first 8 characters do.
// Unknown options are refused, so a typo can't quietly change the wrong thing.
// ---------------------------------------------------------------------------

const SHARED_FLAGS = ["tz", "json"];
const EDIT_FLAGS = {
  feed: ["at", "from", "to", "for", "running", "note", "left", "right", "bottle", "solid", "ml", "tbsp", "tsp", "no-left", "no-right", "no-bottle", "no-solid"],
  sleep: ["at", "from", "to", "for", "running", "note"],
  bedtime: ["at", "from", "to", "for", "running", "note"],
  diaper: ["at", "note", "pee", "poo", "no-pee", "no-poo"],
};

function onlyFlags(flags, allowed, what) {
  const bad = Object.keys(flags).find((k) => !allowed.includes(k) && !SHARED_FLAGS.includes(k));
  if (bad) fail(`${what} doesn't take --${bad}`);
}

async function findEvent(id, verb) {
  if (!id) fail(`which one? Get its id from \`leo log\`, then \`leo ${verb} <id>\``);
  if (!/^[0-9a-f-]{6,36}$/i.test(id)) fail(`"${id}" isn't an event id — see \`leo log\``);
  const rows = await getSql()`select * from events where id::text like ${`${id.toLowerCase()}%`} limit 2`;
  if (!rows.length) fail(`there is no event ${id} — see \`leo log\``);
  if (rows.length > 1) fail(`${id} matches more than one event — use more of the id`);
  return rowToDTO(rows[0]);
}

/** "Dec 29, 1:50 PM – 2:47 PM  nap (57m)", straight from the stored row. */
function summarize(dto) {
  const dur = durationMin(dto);
  const running = dto.type !== "diaper" && dto.endAt === null;
  const end = running ? " – still running" : dur ? ` – ${clockTime(dto.endAt)}` : "";
  return `${dayTime(dto.startAt)}${end}  ${describe(dto)}${dur ? ` (${dur}m)` : ""}${dto.note ? `  "${dto.note}"` : ""}`;
}

async function editEvent(id, flags) {
  const was = await findEvent(id, "edit");
  onlyFlags(flags, EDIT_FLAGS[was.type], `editing a ${describe(was).split(" ")[0]}`);
  if (!Object.keys(flags).some((k) => !SHARED_FLAGS.includes(k))) fail("nothing to change — see `leo edit --help`");
  const now = { ...was };

  // Times. A bare HH:MM means the event's own day, not today.
  const day = todayYMD(new Date(was.startAt));
  if (flags.at !== undefined && flags.from !== undefined) fail("use --at (move it) or --from (change only the start), not both");
  if ([flags.to, flags.for, flags.running].filter((v) => v !== undefined).length > 1) fail("use only one of --to, --for and --running");
  if (flags.at !== undefined) {
    const start = parseAt(flags.at, day);
    if (was.endAt) now.endAt = new Date(start.getTime() + (Date.parse(was.endAt) - Date.parse(was.startAt))).toISOString();
    now.startAt = start.toISOString();
  }
  if (flags.from !== undefined) now.startAt = parseAt(flags.from, day, "from").toISOString();
  if (flags.to !== undefined) {
    let end = parseAt(flags.to, todayYMD(new Date(now.startAt)), "to");
    // A night's bare wake time is the next morning.
    if (was.type === "bedtime" && /^\d{1,2}:\d{2}$/.test(String(flags.to).trim()) && end < new Date(now.startAt)) {
      end = parseAt(flags.to, todayYMD(new Date(Date.parse(now.startAt) + 24 * 3600_000)), "to");
    }
    now.endAt = end.toISOString();
  }
  if (flags.for !== undefined) now.endAt = new Date(Date.parse(now.startAt) + parseDuration(flags.for) * 60000).toISOString();
  if (flags.running) now.endAt = null;
  if (now.endAt && now.endAt < now.startAt) fail("that would end before it starts — check the times");

  if (flags.note !== undefined) now.note = noteOption(flags);
  if (was.type === "feed") {
    const on = (key, prev) => (flags[`no-${key}`] ? false : flags[key] ? true : Boolean(prev));
    now.fedLeft = on("left", was.fedLeft);
    now.fedRight = on("right", was.fedRight);
    now.fedBottle = on("bottle", was.fedBottle) || flags.ml !== undefined;
    now.fedSolid = on("solid", was.fedSolid) || tspOption(flags) !== null;
    now.bottleMl = !now.fedBottle ? null : flags.ml !== undefined ? intOption(flags, "ml") : was.bottleMl;
    now.solidTsp = !now.fedSolid ? null : tspOption(flags) ?? was.solidTsp;
    if (!now.fedLeft && !now.fedRight && !now.fedBottle && !now.fedSolid) fail("a feed needs a source — to remove it, use `leo delete`");
  }
  if (was.type === "diaper") {
    now.pee = flags["no-pee"] ? false : flags.pee ? true : was.pee;
    now.poo = flags["no-poo"] ? false : flags.poo ? true : was.poo;
  }

  try {
    const rows = await getSql()`
      update events set
        start_at = ${now.startAt}, end_at = ${now.endAt}, note = ${now.note},
        fed_left = ${now.fedLeft}, fed_right = ${now.fedRight}, fed_bottle = ${now.fedBottle}, bottle_ml = ${now.bottleMl},
        fed_solid = ${now.fedSolid}, solid_tsp = ${now.solidTsp}, pee = ${now.pee}, poo = ${now.poo}
      where id = ${was.id} returning *
    `;
    if (!rows.length) fail("it was deleted before I could change it");
    const saved = rowToDTO(rows[0]);
    if (flags.json) ok(JSON.stringify(saved, null, 2));
    else ok(`  was  ${summarize(was)}\n✓ now  ${summarize(saved)}`);
  } catch (e) {
    if (isUniqueViolation(e)) fail(`another ${was.type === "sleep" ? "nap" : was.type} is already running`);
    throw e;
  }
  await nudgeDisplay();
}

async function removeEvent(id, flags) {
  onlyFlags(flags, [], "delete");
  const dto = await findEvent(id, "delete");
  const rows = await getSql()`delete from events where id = ${dto.id} returning *`;
  if (!rows.length) fail("it was already deleted");
  if (flags.json) ok(JSON.stringify(rowToDTO(rows[0]), null, 2));
  else ok(`✓ Deleted  ${summarize(rowToDTO(rows[0]))}`);
  await nudgeDisplay();
}

async function createDiaper(flags, { pee, poo }) {
  const at = resolveStart(flags);
  const note = noteOption(flags);
  const sql = getSql();
  const rows = await sql`
    insert into events (type, start_at, pee, poo, note)
    values ('diaper', ${at.toISOString()}, ${pee}, ${poo}, ${note})
    returning *
  `;
  return rowToDTO(rows[0]);
}

// ---------------------------------------------------------------------------
// My Food Blog — a separate table (food_log), not `events` (see
// db/0006_food_journal.sql). Its own row→DTO/describe/create, mirroring the
// shape above but for a different record (food name + verdict + reaction).
// ---------------------------------------------------------------------------

function foodRowToDTO(r) {
  return {
    id: r.id,
    loggedAt: iso(r.logged_at),
    food: r.food,
    liked: r.liked,
    reaction: r.reaction,
    note: r.note,
  };
}

function describeFood(dto) {
  const bits = [dto.liked];
  if (dto.reaction !== "none") bits.push(`${dto.reaction} reaction`);
  return `food "${dto.food}" (${bits.join(", ")})`;
}

function confirmFood(dto) {
  ok(`✓ Logged ${describeFood(dto)} — ${clockTime(dto.loggedAt)}`);
}

const REACTIONS = new Set(["none", "mild", "severe"]);

/** --item is required; liked/disliked/unsure picks the verdict (default
 *  "unsure" if none given, matching the web form's default); --reaction
 *  defaults to "none". */
async function createFoodLog(flags) {
  const item = typeof flags.item === "string" ? flags.item.trim() : "";
  if (!item) fail("a food entry needs a name: pass --item \"banana\"");
  const verdictFlags = [flags.liked && "liked", flags.disliked && "disliked", flags.unsure && "unsure"].filter(
    Boolean,
  );
  if (verdictFlags.length > 1) fail("pick only one of --liked, --disliked, --unsure");
  const liked = verdictFlags[0] || "unsure";
  const reaction = flags.reaction !== undefined ? String(flags.reaction).trim().toLowerCase() : "none";
  if (!REACTIONS.has(reaction)) fail(`--reaction must be one of: none, mild, severe`);
  const loggedAt = resolveStart(flags);
  const note = noteOption(flags);
  const sql = getSql();
  const rows = await sql`
    insert into food_log (logged_at, food, liked, reaction, note)
    values (${loggedAt.toISOString()}, ${item}, ${liked}, ${reaction}, ${note})
    returning *
  `;
  return foodRowToDTO(rows[0]);
}

// ---------------------------------------------------------------------------
// Read commands
// ---------------------------------------------------------------------------

async function listEvents(limit) {
  const sql = getSql();
  const rows = await sql`
    select * from events order by start_at desc limit ${limit}
  `;
  return rows.map(rowToDTO);
}

function printLogTable(dtos) {
  if (!dtos.length) {
    ok("No events logged yet.");
    return;
  }
  for (const dto of dtos) {
    const dur = durationMin(dto);
    const tail = dur ? ` (${dur}m)` : "";
    ok(`${dayTime(dto.startAt).padEnd(18)}  ${dto.id.slice(0, 8)}  ${describe(dto)}${tail}`);
  }
}

function printStatus(dtos) {
  const last = (type) => dtos.find((d) => d.type === type);
  const line = (label, dto) =>
    dto ? `${label}: ${describe(dto)} — ${humanizeAgo(dto.startAt)}` : `${label}: none yet`;
  ok(line("Last feed", last("feed")));
  ok(line("Last nap", last("sleep")));
  ok(line("Last bedtime", last("bedtime")));
  ok(line("Last diaper", last("diaper")));
}

// ---------------------------------------------------------------------------
// The TRMNL display. The CLI writes to the database directly, so after a change
// it tells the running app to re-plan and redraw. Logging never depends on it.
// ---------------------------------------------------------------------------

function appSetting(key) {
  if (process.env[key]) return process.env[key];
  for (const f of [CONFIG_FILE, join(__dirname, "..", ".env.local")]) {
    const v = readEnvVar(f, key);
    if (v) return v;
  }
  return null;
}

async function callDisplay(query, timeoutMs) {
  const token = appSetting("LEO_DISPLAY_TOKEN");
  if (!token) throw new Error("the display isn't set up (no LEO_DISPLAY_TOKEN) — see trmnl/README.md");
  const base = appSetting("LEO_APP_URL") || "http://127.0.0.1:3000";
  const res = await fetch(`${base}/api/trmnl/refresh${query}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((e) => {
    throw new Error(e.name === "TimeoutError" ? "the app took too long to answer" : `can't reach Leo's app at ${base}`);
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `the app answered HTTP ${res.status}`);
  return body;
}

/** Best effort after a change: the entry is already saved, so never fail on this. */
async function nudgeDisplay() {
  if (!appSetting("LEO_DISPLAY_TOKEN")) return;
  try {
    await callDisplay("", 3000);
  } catch (e) {
    process.stderr.write(`note: saved, but couldn't refresh the display (${e.message})\n`);
  }
}

async function refreshNow(force, json) {
  const r = await callDisplay(`?wait=1${force ? "&force=1" : ""}`, 180_000);
  if (json) ok(JSON.stringify(r, null, 2));
  else ok(`✓ Display ${r.pushed ? "updated" : "already up to date"}${r.planned ? ", with a new plan" : ""}`);
  if (r.error) fail(`the AI plan failed, so the last good one is showing: ${r.error}`);
}

// ---------------------------------------------------------------------------
// Routine — plain-text notes that steer the AI's plan. Every save is a new
// version (routine_versions), so nothing is lost.
// ---------------------------------------------------------------------------

async function currentRoutine() {
  const rows = await getSql()`select id, body, created_at from routine_versions order by id desc limit 1`;
  return rows[0] ?? null;
}

async function saveRoutine(text) {
  const body = text.trim();
  if (!body) fail("the routine can't be empty");
  if (body.length > 20000) fail("the routine is too long (max 20000 chars)");
  if ((await currentRoutine())?.body === body) {
    ok("No changes.");
    return;
  }
  const rows = await getSql()`insert into routine_versions (body) values (${body}) returning id`;
  ok(`✓ Saved my routine (version ${rows[0].id})`);
  await nudgeDisplay();
}

async function routineCommand(sub, arg, flags) {
  switch (sub) {
    case undefined:
    case "show":
    case "list": {
      if (arg !== undefined && !/^\d+$/.test(arg)) fail("which version? See `leo routine history`");
      const r = arg === undefined ? await currentRoutine() : (await getSql()`select * from routine_versions where id = ${arg}`)[0];
      if (arg !== undefined && !r) fail(`there is no routine version ${arg}`);
      if (flags.json) ok(JSON.stringify(r && { version: Number(r.id), body: r.body, updatedAt: iso(r.created_at) }, null, 2));
      else ok(r ? r.body : "No routine yet. Write one with `leo routine edit`.");
      return;
    }
    case "set": {
      if (flags.text !== undefined) return saveRoutine(String(flags.text));
      if (flags.file === undefined && process.stdin.isTTY) fail("pass --text, --file <path>, or pipe the new routine in");
      return saveRoutine(readFileSync(flags.file === undefined || flags.file === "-" ? 0 : flags.file, "utf8"));
    }
    case "edit": {
      const dir = mkdtempSync(join(tmpdir(), "leo-routine-"));
      const file = join(dir, "routine.md");
      try {
        writeFileSync(file, `${(await currentRoutine())?.body ?? ""}\n`);
        const editor = process.env.VISUAL || process.env.EDITOR || "nano";
        const r = spawnSync("/bin/sh", ["-c", `${editor} "$1"`, "leo", file], { stdio: "inherit" });
        if (r.status !== 0) fail(`${editor} didn't exit cleanly; nothing was saved`);
        await saveRoutine(readFileSync(file, "utf8"));
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
      return;
    }
    case "history": {
      const rows = await getSql()`select id, body, created_at from routine_versions order by id desc limit 20`;
      if (flags.json) ok(JSON.stringify(rows.map((r) => ({ version: Number(r.id), body: r.body, updatedAt: iso(r.created_at) })), null, 2));
      else for (const r of rows) ok(`${String(r.id).padStart(4)}  ${dayTime(iso(r.created_at))}  ${r.body.split("\n")[0].slice(0, 60)}`);
      return;
    }
    case "restore": {
      if (!/^\d+$/.test(arg ?? "")) fail("which version? See `leo routine history`");
      const rows = await getSql()`select body from routine_versions where id = ${arg}`;
      if (!rows.length) fail(`there is no routine version ${arg}`);
      return saveRoutine(rows[0].body);
    }
    default:
      fail(`unknown: routine ${sub}. Try show, edit, set, history, or restore <version>.`);
  }
}

async function planCommand(flags) {
  if (flags.refresh) {
    await refreshNow(true, false);
  }
  const rows = await getSql()`
    select headline, items, model, created_at from day_plans where day = ${todayYMD()} order by id desc limit 1
  `;
  const p = rows[0];
  if (flags.json) return ok(JSON.stringify(p ? { ...p, created_at: iso(p.created_at) } : null, null, 2));
  if (!p) return ok("No plan for today yet. Make one with `leo plan --refresh`.");
  ok(`"${p.headline}"  (planned ${humanizeAgo(iso(p.created_at))})`);
  for (const i of p.items) {
    const when = i.endAt ? `${clockTime(i.startAt)}–${clockTime(i.endAt)}` : clockTime(i.startAt);
    ok(`${when.padEnd(20)}  ${i.title}${i.detail ? ` — ${i.detail}` : ""}`);
  }
}

async function displayCommand(sub, flags) {
  if (sub === "refresh") return refreshNow(Boolean(flags.force), Boolean(flags.json));
  fail("try `leo display refresh`");
}

// ---------------------------------------------------------------------------
// Help
// ---------------------------------------------------------------------------

const HELP = `leo — log Leo's schedule from the terminal

Usage: leo <command> [options]

Logging (happens "now" by default):
  feed     Log a feed.    --left  --right  --bottle  --ml <n>  --solid  --tbsp <n> (or --tsp)
  nap      Log a finished nap (daytime sleep).    --start  he just fell asleep; leo wake ends it
  bedtime  Mark bedtime (opens an overnight sleep, no end time yet).
  wake     End the running nap, or the night. --at/--ago = wake time.
  pee      Log a wet diaper.
  poop     Log a dirty diaper.    --wet  (also wet)
  diaper   Log a diaper.    --pee  --poo   (neither = a dry change)
  food     Log a food-blog entry.    --item <name>  --liked/--disliked/--unsure  --reaction <none|mild|severe>

Reading:
  log      Show recent events and their ids.    --limit <n>  (default 20)
  status   Time since the last feed, nap, and diaper.

Fixing mistakes (ids come from leo log):
  edit <id>     Change an event: its times, amounts, or note. See leo edit --help
  delete <id>   Remove an event, and show what it was.

My routine and plan (what the TRMNL display shows):
  routine            Show the routine notes the AI plans from.
  routine edit       Change them in $EDITOR.
  routine set        Replace them.    --text "..."  or  --file <path>  or  piped in
  routine history    Earlier versions.    routine restore <version> brings one back.
  plan               Today's proposed schedule.    --refresh  ask the AI again
  display refresh    Redraw the display now.    --force  with a new plan

Shared options:
  --ago <dur>    Backdate the event by a duration (e.g. 30m, 1h15m).
  --at <time>    Specific time instead: "HH:MM" (today), "YYYY-MM-DD HH:MM", or ISO.
                 Interpreted in the active timezone unless an ISO offset is given.
  --for <dur>    Duration of a feed or nap (e.g. 20m, 1h). A finished nap needs it.
  --note <text>  Attach a note.
  --tz <zone>    IANA timezone for this call (default Pacific, or $LEO_TZ).
  --json         Print the created row(s) as JSON instead of a confirmation.
  -h, --help     Show this help.

Times are entered and shown in your local zone (Pacific by default), and stored
UTC — matching the My Day app. Set LEO_TZ in ~/.config/leo/env to change it.

Examples:
  leo feed --bottle --ml 120
  leo feed --left --for 18m
  leo feed --solid --tbsp 2
  leo feed --left --solid --tbsp 1.5
  leo food --item "banana" --liked --reaction none --at "2pm" --tz Pacific/Auckland
  leo nap --ago 2h --for 50m
  leo nap --start
  leo wake
  leo pee
  leo poop --wet
  leo log --json
  leo status
  leo edit 3f9a12c4 --to 14:47
  leo delete 3f9a12c4
  leo routine edit
  leo routine set --file routine.md
  leo plan --refresh

More on one command: leo edit --help, leo routine --help, leo plan --help, leo display --help
`;

const EDIT_HELP = `leo edit <id> — fix something already logged. Ids come from leo log.

  --from <time>      Change only the start.
  --to <time>        Change only the end.
  --for <dur>        Change how long it lasted, from its start.
  --at <time>        Move the whole thing, keeping its length.
  --running          It isn't over after all: clear the end.
  --note <text>      Replace the note.    --note ""  removes it

  Feeds:     --left  --right  --bottle  --ml <n>  --solid  --tbsp <n>
             --no-left  --no-right  --no-bottle  --no-solid
  Diapers:   --pee  --poo  --no-pee  --no-poo

A bare HH:MM means the event's own day, not today. Options you don't pass stay
as they were. It prints the event before and after.

  leo edit 3f9a12c4 --from 13:50 --to 14:47
  leo edit 3f9a12c4 --ml 180

leo delete <id>      Remove it, and show what it was. There's no undo.
Food-blog entries can't be edited here; use My Food Blog.
`;

const TOPICS = {
  edit: EDIT_HELP,
  delete: EDIT_HELP,
  routine: `leo routine — the notes the AI plans my day from (nap count, target bedtime, …)

  leo routine                     Show the current notes.    --json
  leo routine edit                Change them in $EDITOR.
  leo routine set                 Replace all of them, from one of:
      --text "..."                  the new notes
      --file <path>                 a file
      (piped in)                    cat routine.md | leo routine set
  leo routine history             List earlier versions.
  leo routine show <version>      Show an earlier version.
  leo routine restore <version>   Bring an earlier version back.

Every change is kept as a new version, and makes a new plan.
`,
  plan: `leo plan — my proposed schedule for the rest of today

  leo plan             Show it.    --json
  leo plan --refresh   Ask the AI for a new one, and redraw the display.

Logging anything or changing the routine makes a new plan by itself.
`,
  display: `leo display — the TRMNL screen in the house

  leo display refresh           Redraw it now. It appears at the screen's next check-in.
  leo display refresh --force   Make a new plan first.

It redraws by itself when something is logged, and every 10 minutes.
`,
};

// ---------------------------------------------------------------------------
// Dispatch
// ---------------------------------------------------------------------------

async function main() {
  const argv = process.argv.slice(2);
  const { positional, flags } = parseArgs(argv);
  const cmd = positional[0];

  if (!cmd || flags.help || flags.h || cmd === "help") {
    ok(TOPICS[cmd === "help" ? positional[1] : cmd] ?? HELP);
    return;
  }

  // Resolve the timezone before any date is parsed or formatted.
  activeTz = resolveTimeZone(flags);
  assertValidTz(activeTz);
  process.env.TZ = activeTz; // so `new Date("<wall clock>")` parses in this zone

  const emit = async (dto) => {
    if (flags.json) ok(JSON.stringify(dto, null, 2));
    else confirm(dto);
    await nudgeDisplay();
  };

  switch (cmd) {
    case "feed":
      await emit(await createTimed("feed", flags));
      return;
    case "nap":
    case "sleep":
      await emit(await (flags.start ? startNap(flags) : createTimed("sleep", flags)));
      return;
    case "bedtime":
      if (await openEvent("sleep")) fail("a nap is still running — end it with `leo wake` first.");
      await emit(await startOpen("bedtime", flags));
      return;
    case "wake":
      await emit(await wake(flags));
      return;
    case "pee":
      await emit(await createDiaper(flags, { pee: true, poo: false }));
      return;
    case "poop":
    case "poo":
      await emit(await createDiaper(flags, { pee: Boolean(flags.wet), poo: true }));
      return;
    case "diaper":
      await emit(await createDiaper(flags, { pee: Boolean(flags.pee), poo: Boolean(flags.poo) }));
      return;
    case "food": {
      const dto = await createFoodLog(flags);
      if (flags.json) ok(JSON.stringify(dto, null, 2));
      else confirmFood(dto);
      return;
    }
    case "edit":
      return editEvent(positional[1], flags);
    case "delete":
      return removeEvent(positional[1], flags);
    case "routine":
      return routineCommand(positional[1], positional[2], flags);
    case "plan":
      return planCommand(flags);
    case "display":
      return displayCommand(positional[1], flags);
    case "log":
    case "list": {
      const limit = intOption(flags, "limit") ?? 20;
      const dtos = await listEvents(limit);
      if (flags.json) ok(JSON.stringify(dtos, null, 2));
      else printLogTable(dtos);
      return;
    }
    case "status": {
      const dtos = await listEvents(50);
      if (flags.json) {
        const last = (type) => dtos.find((d) => d.type === type) ?? null;
        ok(JSON.stringify({ feed: last("feed"), nap: last("sleep"), diaper: last("diaper") }, null, 2));
      } else {
        printStatus(dtos);
      }
      return;
    }
    default:
      fail(`unknown command "${cmd}". Run \`leo --help\`.`);
  }
}

main().catch((e) => {
  const msg = e && e.message ? e.message : String(e);
  if (msg.includes("duplicate key") || (e && e.code === "23505")) {
    fail("a timer of that type is already running.");
  }
  fail(msg);
});
