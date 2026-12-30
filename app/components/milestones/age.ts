import { BIRTH } from "../age-clock";

/** Local noon on a calendar day, "YYYY-MM-DD". */
export function noonOf(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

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
