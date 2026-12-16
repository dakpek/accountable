import { differenceInCalendarDays, differenceInMinutes, format } from "date-fns";
import { parseLocalDate, parseLocalDateTime } from "./dates";

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** "$48,500 USD" */
export function money(value: number): string {
  return `$${whole.format(Math.round(value))} USD`;
}

/** "$48,500" for places where USD sits beside it in smaller type. */
export function moneyBare(value: number): string {
  return `$${whole.format(Math.round(value))}`;
}

function trim(n: number, digits: number): string {
  const fixed = n.toFixed(digits);
  return fixed.includes(".") ? fixed.replace(/\.?0+$/, "") : fixed;
}

/** "$1.2M", "$950K", "$96.4K", "$500": the short form, without the currency. */
export function moneyShortBare(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  // From 999,500, thousands would round up to "1000K".
  if (abs >= 999_500) return `${sign}$${trim(abs / 1_000_000, abs >= 10_000_000 ? 1 : 2)}M`;
  if (abs >= 1_000) return `${sign}$${trim(abs / 1_000, abs >= 100_000 ? 0 : 1)}K`;
  return `${sign}$${whole.format(abs)}`;
}

/** "$1.2M USD" on the dashboard. */
export function moneyShort(value: number): string {
  return `${moneyShortBare(value)} USD`;
}

/** Axis labels: "$250K", "$0". */
export function axisMoney(value: number): string {
  return moneyShortBare(value);
}

/** "12 Dec 2026" */
export function formatDate(value: string | Date): string {
  const d = typeof value === "string" ? parseLocalDate(value) : value;
  return format(d, "d MMM yyyy");
}

/** "12 Dec", or "12 Dec 2025" outside the current year. */
export function formatShortDate(value: string | Date, now: Date = new Date()): string {
  const d = typeof value === "string" ? parseLocalDate(value) : value;
  return d.getFullYear() === now.getFullYear() ? format(d, "d MMM") : format(d, "d MMM yyyy");
}

/** "Monday 14 December 2026" */
export function formatLongDate(d: Date): string {
  return format(d, "EEEE d MMMM yyyy");
}

/** "12 Dec 2026, 14:30" */
export function formatDateTime(value: string): string {
  return format(parseLocalDateTime(value), "d MMM yyyy, HH:mm");
}

/** "75%" */
export function percent(value: number): string {
  return `${Math.round(value)}%`;
}

/** "+18%" or "-4%" */
export function signedPercent(value: number): string {
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
}

/** "just now", "5 minutes ago", "4 hours ago", "yesterday", "12 Dec" */
export function relativeTime(value: string, now: Date = new Date()): string {
  const then = parseLocalDateTime(value);
  const days = differenceInCalendarDays(now, then);
  if (days === 0) {
    const minutes = Math.max(0, differenceInMinutes(now, then));
    if (minutes < 1) return "just now";
    if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
    const hours = Math.floor(minutes / 60);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }
  if (days === 1) return "yesterday";
  if (days < 0) return formatShortDate(then, now);
  return formatShortDate(then, now);
}

/** "3 deals", "1 deal", "no deals" */
export function plural(count: number, one: string, many: string = `${one}s`): string {
  if (count === 0) return `no ${many}`;
  return `${count} ${count === 1 ? one : many}`;
}

/** A website as a link. People often type it without the "https://". */
export function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

export function initials(name: string | null | undefined): string {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")
  ).toUpperCase();
}
