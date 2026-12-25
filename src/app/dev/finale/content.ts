import { existsSync } from "node:fs";
import path from "node:path";
import { photosOf } from "@/app/finale/memories";
import { validateContentDir } from "@/lib/content/load";
import { calendarContentDir, EXTRA_SOURCES } from "@/server/extra-games";

/** The days for the finale preview: content/private when it has a calendar, otherwise the synthetic fixtures. */
export function previewDays(fixtures: boolean) {
  const source = EXTRA_SOURCES.find(
    (s) => !(fixtures && s === "private") && existsSync(path.join(calendarContentDir(s), "calendar.yaml")),
  )!;
  const dir = calendarContentDir(source);
  const days = (validateContentDir(dir).content?.days ?? []).map((d) => ({ day: d.day, game: d.game ?? null, media: d.media ?? null }));
  return { source, dir, days };
}

/** Files the preview may serve: only photos the days name. */
export const previewPhotos = (fixtures: boolean) => {
  const { dir, days } = previewDays(fixtures);
  return { dir, files: new Set(days.flatMap((d) => photosOf(d).map((p) => p.file))) };
};
