import { tr } from "@/i18n";

const DAY = 86_400_000;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** The Artifacts page's form: "4:05 PM" · "Yesterday" · "Monday" · "Sep 12". */
export function updatedLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days <= 0) return date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
  if (days === 1) return tr("Yesterday");
  if (days < 7) return date.toLocaleDateString("zh-CN", { weekday: "long" });
  return date.toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
}

/** The panel row's form: "Today" · "Yesterday" · "2D ago" · "July 23". */
export function panelDateLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days <= 0) return tr("Today");
  if (days === 1) return tr("Yesterday");
  if (days < 7) return tr("{{count}}D ago", { count: days });
  return date.toLocaleDateString("zh-CN", { month: "long", day: "numeric" });
}

export const countLabel = (count: number) => tr(count === 1 ? "{{count}} Artifact" : "{{count}} Artifacts", { count });

export function sizeLabel(bytes: number | null | undefined): string | null {
  if (bytes == null) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
