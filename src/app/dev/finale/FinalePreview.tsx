"use client";

import { useEffect, useState } from "react";
import { CalendarApp } from "@/app/calendar/CalendarApp";
import { FinaleHoldContext } from "@/app/finale/Finale";
import type { AvailableDay, CalendarStatus } from "@/lib/contracts/api";
import type { ThemeId } from "@/lib/contracts/theme";

const NOW = "2026-12-24T18:00:00.000Z";
const STATUS: CalendarStatus = {
  serverNow: NOW,
  calendar: {
    id: "finale-preview",
    year: 2026,
    timezone: "Europe/Budapest",
    settings: {
      title: "Finale preview",
      names: { recipient: "Recipient", creator: "Creator" },
      language: "en",
      appearance: { theme: "burgundy-gold", panelLettering: { left: "For you", right: "With love" } },
      text: {},
    },
  },
  firstOpeningDoneAt: NOW,
  introPending: false,
  nextUnlockAt: null,
  days: Array.from({ length: 24 }, (_, i) => ({
    day: i + 1,
    id: `preview-${i + 1}`,
    unlockAt: `2026-12-${String(i + 1).padStart(2, "0")}T00:00:00.000Z`,
    state: "opened" as const,
    revealed: true,
  })),
};

/** The same calendar with only drawer 24 left to open. */
const LAST_LEFT: CalendarStatus = {
  ...STATUS,
  days: STATUS.days.map((d) => (d.day === 24 ? { ...d, state: "available" as const, revealed: false } : d)),
};

type Content = Pick<AvailableDay, "day" | "game" | "media">[];

/** Stand-in answers for the calendar's own requests. */
function answer(path: string, start: CalendarStatus, opened: { current: boolean }, content: Content, mediaBase: string): unknown {
  if (path === "/api/calendar") return opened.current ? STATUS : start;
  if (path.endsWith("/progress")) {
    opened.current = true;
    return { day: 24, openedAt: NOW, revealedAt: NOW, activityStatus: "none" };
  }
  const media = /^\/api\/days\/\d+\/media\?file=(.+)$/.exec(path);
  if (media) return { url: mediaBase + decodeURIComponent(media[1]!) };
  const day = Number(/^\/api\/days\/(\d+)$/.exec(path)?.[1]);
  if (day) {
    return {
      ...start.days[day - 1],
      calendarId: "finale-preview",
      title: null,
      message: "The last drawer. Close it and wait a moment.",
      // Drawer 24 opens straight to its message until the show asks for its photos.
      ...(start === LAST_LEFT && day === 24 && !opened.current ? { game: null, media: null } : { game: null, media: null, ...content.find((c) => c.day === day) }),
      progress: { openedAt: null, revealedAt: null, activityStatus: "none" },
    };
  }
  return null;
}

type Props = { theme: ThemeId; at: number | null; last: boolean; content: Content; mediaBase: string };

export function FinalePreview({ theme, at, last, content, mediaBase }: Props) {
  const start = last ? LAST_LEFT : STATUS;
  const [ready, setReady] = useState(false);
  // Answer the calendar's requests here instead of asking the server.
  useEffect(() => {
    const real = window.fetch;
    const opened = { current: false };
    window.fetch = (input, init) => {
      const body = typeof input === "string" ? answer(input, start, opened, content, mediaBase) : null;
      return body ? Promise.resolve(Response.json(body)) : real(input, init);
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the calendar must mount only after the stand-in is in place
    setReady(true);
    return () => {
      window.fetch = real;
    };
  }, [start, content, mediaBase]);
  if (!ready) return null;
  return (
    <FinaleHoldContext value={at}>
      <CalendarApp initialStatus={start} initialTheme={theme} />
    </FinaleHoldContext>
  );
}
