import type { CalendarStatus } from "./contracts/api";
import { DEFAULT_UI_TEXT, type UiTextKey } from "./contracts/ui-text";

/**
 * Pure helpers for the calendar view. Every time value here is derived from
 * server time (plus the offset measured when it arrived), never from the
 * device clock alone; access itself is always decided by the server.
 */

/**
 * Fixed shuffled drawer order (reading order, four columns), taken from the
 * reference cabinet's arrangement with 24 near the centre. Same on every
 * visit and device.
 */
export const DRAWER_ORDER = [
  21, 15, 20, 2,
  11, 7, 13, 9,
  4, 12, 24, 14,
  22, 17, 1, 19,
  16, 8, 23, 6,
  5, 3, 18, 10,
] as const;

const GRID_COLUMNS = 4;
const ARROW_STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -GRID_COLUMNS, ArrowDown: GRID_COLUMNS };

/**
 * The drawer an arrow key moves to from `day` in the four-column grid, or null
 * at an edge (no wrapping) or for other keys. `exists` skips empty slots.
 */
export function drawerInDirection(day: number, key: string, exists: (day: number) => boolean = () => true): number | null {
  const step = ARROW_STEP[key];
  const from = (DRAWER_ORDER as readonly number[]).indexOf(day);
  if (!step || from < 0) return null;
  const row = Math.floor(from / GRID_COLUMNS);
  for (let i = from + step; i >= 0 && i < DRAWER_ORDER.length; i += step) {
    if (Math.abs(step) === 1 && Math.floor(i / GRID_COLUMNS) !== row) return null;
    const next = DRAWER_ORDER[i]!; // i is within bounds (loop condition)
    if (exists(next)) return next;
  }
  return null;
}

export type UiText = Record<UiTextKey, string>;

export type Names = { recipient: string; creator: string };

/**
 * Interface text with the creator's overrides applied, and `{recipient}` /
 * `{creator}` replaced by the names from calendar.yaml. Other placeholders,
 * such as `{opened}`, are left for the interface to fill.
 */
export function uiText(overrides: Partial<Record<string, string>> | undefined, names?: Names): UiText {
  const text = { ...DEFAULT_UI_TEXT, ...(overrides ?? {}) } as UiText;
  if (!names) return text;
  return Object.fromEntries(Object.entries(text).map(([k, v]) => [k, personalize(v, names)])) as UiText;
}

/** Replace `{recipient}` and `{creator}` with the couple's names (other placeholders stay). */
export function personalize(template: string, names: Names | undefined): string {
  return names ? fillText(template, { recipient: names.recipient, creator: names.creator }) : template;
}

/** Fill `{placeholders}`; unknown placeholders stay as written. */
export function fillText(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

/** Remaining time as "3d 4h 12m", "4h 05m 09s", or "5m 09s". */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${pad(m)}m ${pad(s)}s`;
  return `${m}m ${pad(s)}s`;
}

/** The calendar date (in the calendar's timezone) of an instant. */
export function zonedDate(ms: number, timeZone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** Today's December day number (1–24) in the calendar's timezone, or null outside the season. */
export function todayDayNumber(nowMs: number, timeZone: string, year: number): number | null {
  const d = zonedDate(nowMs, timeZone);
  return d.year === year && d.month === 12 && d.day >= 1 && d.day <= 24 ? d.day : null;
}

/** Distinct opened days (not game completions). */
export function openedCount(days: CalendarStatus["days"]): number {
  return days.filter((d) => d.state === "opened").length;
}

/** True once all 24 drawers have been opened (as the server sees it): the finale may play. */
export function seasonFinished(days: CalendarStatus["days"]): boolean {
  return days.length === DRAWER_ORDER.length && openedCount(days) === DRAWER_ORDER.length;
}

/** The status line under the progress count: before the season, next unlock, or season complete. */
export function countdownLine(status: CalendarStatus, nowMs: number, text: UiText): string {
  if (!status.nextUnlockAt) return text.seasonComplete;
  const countdown = formatCountdown(Date.parse(status.nextUnlockAt) - nowMs);
  const beforeSeason = status.days.length > 0 && status.days.every((d) => d.state === "locked");
  return fillText(beforeSeason ? text.beforeSeason : text.nextUnlock, { countdown });
}

/** Today's drawer if it can be opened right now (never a locked or unpublished day). */
export function openableToday(status: CalendarStatus, nowMs: number): number | null {
  const today = todayDayNumber(nowMs, status.calendar.timezone, status.calendar.year);
  if (today === null) return null;
  const day = status.days.find((d) => d.day === today);
  return day && (day.state === "available" || day.state === "opened") ? today : null;
}
