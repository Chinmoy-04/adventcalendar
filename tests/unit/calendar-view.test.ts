import { describe, expect, it } from "vitest";
import {
  countdownLine,
  DRAWER_ORDER,
  drawerInDirection,
  fillText,
  formatCountdown,
  openableToday,
  openedCount,
  seasonFinished,
  todayDayNumber,
  uiText,
} from "@/lib/calendar-view";
import type { CalendarStatus } from "@/lib/contracts/api";
import type { DrawerState } from "@/lib/contracts/progress";

const TZ = "Europe/Budapest";

function status(states: DrawerState[], nextUnlockAt: string | null): CalendarStatus {
  return {
    serverNow: "2026-12-05T10:00:00Z",
    calendar: {
      id: "c",
      year: 2026,
      timezone: TZ,
      settings: { title: "t", names: { recipient: "r", creator: "c" }, language: "en", appearance: { theme: "forest-gold", panelLettering: {} }, text: {} },
    },
    firstOpeningDoneAt: null,
    introPending: false,
    nextUnlockAt,
    days: states.map((state, i) => ({
      day: i + 1,
      id: `day-${i + 1}`,
      unlockAt: new Date(Date.UTC(2026, 10, 30 + i, 23)).toISOString(),
      state,
      revealed: false,
    })),
  };
}

describe("DRAWER_ORDER", () => {
  it("contains each day 1–24 exactly once, not in plain order", () => {
    expect([...DRAWER_ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    expect(DRAWER_ORDER.some((n, i) => n !== i + 1)).toBe(true);
  });
});

describe("text", () => {
  it("applies overrides and fills placeholders", () => {
    const t = uiText({ openToday: "Open today's door" });
    expect(t.openToday).toBe("Open today's door");
    expect(t.retry).toBe("Try again");
    expect(fillText(t.openedProgress, { opened: 8, total: 24 })).toBe("8 of 24 opened");
    expect(fillText("{a} {b}", { a: 1 })).toBe("1 {b}");
  });
});

describe("formatCountdown", () => {
  it.each([
    [0, "0m 00s"],
    [-5000, "0m 00s"],
    [61_000, "1m 01s"],
    [3_600_000 + 5 * 60_000 + 9000, "1h 05m 09s"],
    [3 * 86_400_000 + 4 * 3_600_000 + 12 * 60_000, "3d 4h 12m"],
    [999, "0m 01s"],
  ])("%i ms → %s", (ms, expected) => expect(formatCountdown(ms)).toBe(expected));
});

describe("today in the calendar timezone", () => {
  it("switches at local midnight, not UTC midnight", () => {
    // 23:00 UTC on Nov 30 is midnight Dec 1 in Budapest.
    expect(todayDayNumber(Date.parse("2026-11-30T22:59:59Z"), TZ, 2026)).toBeNull();
    expect(todayDayNumber(Date.parse("2026-11-30T23:00:00Z"), TZ, 2026)).toBe(1);
    expect(todayDayNumber(Date.parse("2026-12-24T12:00:00Z"), TZ, 2026)).toBe(24);
    expect(todayDayNumber(Date.parse("2026-12-24T23:00:00Z"), TZ, 2026)).toBeNull();
    expect(todayDayNumber(Date.parse("2025-12-05T12:00:00Z"), TZ, 2026)).toBeNull();
  });

  it("offers Open today only for an available or opened day", () => {
    const now = Date.parse("2026-12-02T10:00:00Z"); // day 2
    const states: DrawerState[] = Array(24).fill("locked");
    expect(openableToday(status(states, null), now)).toBeNull();
    states[1] = "waiting";
    expect(openableToday(status(states, null), now)).toBeNull();
    states[1] = "available";
    expect(openableToday(status(states, null), now)).toBe(2);
    states[1] = "opened";
    expect(openableToday(status(states, null), now)).toBe(2);
  });
});

describe("progress and countdown lines", () => {
  const t = uiText({});
  it("counts opened days only", () => {
    expect(openedCount(status(["opened", "available", "opened", "waiting", "locked"], null).days)).toBe(2);
  });

  it("before the season, during it, and after the last unlock", () => {
    const now = Date.parse("2026-11-27T23:00:00Z");
    expect(countdownLine(status(Array(24).fill("locked"), "2026-11-30T23:00:00Z"), now, t)).toBe(
      "The calendar opens in 3d 0h 0m",
    );
    expect(countdownLine(status(["opened", "locked"], "2026-11-28T00:00:30Z"), now, t)).toBe(
      "Next door opens in 1h 00m 30s",
    );
    expect(countdownLine(status(["opened", "available"], null), now, t)).toBe(t.seasonComplete);
  });
});

describe("seasonFinished", () => {
  const all = (n: number, last: "opened" | "available" | "locked" = "opened") =>
    status([...Array(n - 1).fill("opened"), last], null).days;
  it("needs every one of the 24 drawers opened", () => {
    expect(seasonFinished(all(24))).toBe(true);
    expect(seasonFinished(all(24, "available"))).toBe(false);
    expect(seasonFinished(all(24, "locked"))).toBe(false);
  });
  it("stays off for a calendar that does not have all 24 days", () => {
    expect(seasonFinished(all(3))).toBe(false);
    expect(seasonFinished([])).toBe(false);
  });
});

describe("drawerInDirection", () => {
  it("moves along rows and columns of the four-column grid", () => {
    // Row 3 is 4, 12, 24, 14; 13 is above 24 and 1 below it.
    expect(drawerInDirection(24, "ArrowLeft")).toBe(12);
    expect(drawerInDirection(24, "ArrowRight")).toBe(14);
    expect(drawerInDirection(24, "ArrowUp")).toBe(13);
    expect(drawerInDirection(24, "ArrowDown")).toBe(1);
  });
  it("stops at the edges without wrapping", () => {
    expect(drawerInDirection(21, "ArrowLeft")).toBeNull();
    expect(drawerInDirection(21, "ArrowUp")).toBeNull();
    expect(drawerInDirection(2, "ArrowRight")).toBeNull();
    expect(drawerInDirection(10, "ArrowDown")).toBeNull();
  });
  it("skips empty slots and ignores other keys", () => {
    expect(drawerInDirection(4, "ArrowRight", (n) => n !== 12)).toBe(24);
    expect(drawerInDirection(4, "ArrowRight", (n) => n === 4)).toBeNull();
    expect(drawerInDirection(24, "Enter")).toBeNull();
  });
});
