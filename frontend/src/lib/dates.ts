import { addDays, format } from "date-fns";
import { isOpen } from "./stages";
import type { Activity, Deal } from "./types";

/** "Today", "late" and "overdue" use the computer's local date (R3). Dates are ISO strings. */

export function toIsoDate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

export function todayIso(now: Date = new Date()): string {
  return toIsoDate(now);
}

export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function parseLocalDateTime(iso: string): Date {
  const [datePart, timePart = "00:00:00"] = iso.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh = 0, mm = 0, ss = 0] = timePart
    .replace(/Z|[+-]\d\d:\d\d$/, "")
    .split(":")
    .map(Number);
  return new Date(y, m - 1, d, hh, mm, Math.floor(ss));
}

/** "2026-12-15T09:30" for a datetime-local input. */
export function toLocalInput(d: Date): string {
  return format(d, "yyyy-MM-dd'T'HH:mm");
}

/** "2026-12-15T09:30:45", the local time as the server keeps it. */
export function toLocalSeconds(d: Date): string {
  return format(d, "yyyy-MM-dd'T'HH:mm:ss");
}

/** A deal still open after its close date. A deal due today isn't late yet. */
export function isLate(
  deal: Pick<Deal, "stage" | "close_date">,
  today: string = todayIso(),
): boolean {
  return isOpen(deal.stage) && deal.close_date < today;
}

type FollowUp = Pick<Activity, "follow_up_date" | "done">;

export function isOverdue(a: FollowUp, today: string = todayIso()): boolean {
  return !!a.follow_up_date && !a.done && a.follow_up_date < today;
}

export function isDueToday(a: FollowUp, today: string = todayIso()): boolean {
  return !!a.follow_up_date && !a.done && a.follow_up_date === today;
}

/** Due after today and within the next 14 days. */
export function isComingUp(a: FollowUp, today: string = todayIso()): boolean {
  if (!a.follow_up_date || a.done) return false;
  const horizon = toIsoDate(addDays(parseLocalDate(today), 14));
  return a.follow_up_date > today && a.follow_up_date <= horizon;
}
