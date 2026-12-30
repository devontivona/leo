import { BIRTH } from "../age-clock";
import { noonOf } from "../schedule/format";

/** How old Leo was on a day, the way parents say it: "5 days", "12 weeks", "7 months", "2 years". */
export function ageOn(day: string): string {
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  const born = new Date(BIRTH);
  const then = noonOf(day);
  const days = Math.max(0, Math.round((then.getTime() - new Date(born.getFullYear(), born.getMonth(), born.getDate(), 12).getTime()) / 86_400_000));
  if (days < 14) return say(days, "day");
  const months = (then.getFullYear() - born.getFullYear()) * 12 + then.getMonth() - born.getMonth() - (then.getDate() < born.getDate() ? 1 : 0);
  if (months < 4) return say(Math.floor(days / 7), "week");
  return months < 24 ? say(months, "month") : say(Math.floor(months / 12), "year");
}

/** Leo's age at a moment, in calendar years, months and days. */
export function ageAt(now: Date): { years: number; months: number; days: number } {
  const born = new Date(BIRTH);
  let months = (now.getFullYear() - born.getFullYear()) * 12 + now.getMonth() - born.getMonth();
  let days = now.getDate() - born.getDate();
  if (days < 0) {
    months -= 1;
    days += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); // the length of last month
  }
  return { years: Math.floor(months / 12), months: months % 12, days };
}
