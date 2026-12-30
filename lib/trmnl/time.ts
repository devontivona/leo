// Timezone helpers for the TRMNL screen. The screen renders on the server, so
// everything takes an explicit IANA zone. Safe to import anywhere.

function parts(d: Date, timeZone: string) {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(d);
  const n = (t: string) => Number(p.find((x) => x.type === t)!.value);
  return { y: n("year"), mo: n("month"), d: n("day"), h: n("hour"), mi: n("minute"), s: n("second") };
}

/** "YYYY-MM-DD" in the zone. */
export function localDay(iso: string | Date, timeZone: string): string {
  const p = parts(new Date(iso), timeZone);
  return `${p.y}-${String(p.mo).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/** "HH:MM", 24-hour, in the zone. */
export function localHHMM(iso: string | Date, timeZone: string): string {
  const p = parts(new Date(iso), timeZone);
  return `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`;
}

/** Minutes since local midnight — handy for positioning things on an axis. */
export function minuteOfDay(iso: string | Date, timeZone: string): number {
  const p = parts(new Date(iso), timeZone);
  return p.h * 60 + p.mi;
}

/** Local wall clock ("YYYY-MM-DD", "HH:MM") → UTC Date. */
export function zonedToUtc(day: string, hhmm: string, timeZone: string): Date {
  const [y, mo, d] = day.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const wanted = Date.UTC(y, mo - 1, d, h, mi);
  let t = wanted;
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(t), timeZone);
    t += wanted - Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi);
  }
  return new Date(t);
}

/** "2:40 PM" */
export function clock(iso: string | Date, timeZone: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit" });
}

/** "Tuesday, December 29" */
export function longDate(iso: string | Date, timeZone: string): string {
  return new Date(iso).toLocaleDateString("en-US", { timeZone, weekday: "long", month: "long", day: "numeric" });
}

/** "18 min" / "1h 12m" */
export function duration(fromIso: string, toIso: string): string {
  const mins = Math.max(0, Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 60000));
  if (mins < 60) return `${mins} min`;
  return mins % 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins / 60}h`;
}
