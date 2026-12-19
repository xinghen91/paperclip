import { tr as requireTranslation } from "@/i18n";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;

export function timeAgo(date: Date | string): string {
  const now = Date.now();
  // Interface-only helper: callers pass timestamps, never user-authored text.
  const format = (value: string): string => requireTranslation(value);
  const then = new Date(date).getTime();
  const seconds = Math.round((now - then) / 1000);

  if (seconds < MINUTE) return format("just now");
  if (seconds < HOUR) {
    const m = Math.floor(seconds / MINUTE);
    return format(`${m}m ago`);
  }
  if (seconds < DAY) {
    const h = Math.floor(seconds / HOUR);
    return format(`${h}h ago`);
  }
  if (seconds < WEEK) {
    const d = Math.floor(seconds / DAY);
    return format(`${d}d ago`);
  }
  if (seconds < MONTH) {
    const w = Math.floor(seconds / WEEK);
    return format(`${w}w ago`);
  }
  const mo = Math.floor(seconds / MONTH);
  return format(`${mo}mo ago`);
}
