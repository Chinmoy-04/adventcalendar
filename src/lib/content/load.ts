import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml, YAMLParseError } from "yaml";
import { z } from "zod";
import {
  calendarSettingsSchema,
  DAY_COUNT,
  dayFrontmatterSchema,
  type CalendarContent,
  type CalendarSettings,
  type DayDefinition,
  type DayFrontmatter,
} from "@/lib/contracts/calendar";

/** One problem found in a content folder, pointing at the file, day, and field. */
export type ValidationIssue = {
  file: string;
  day?: number;
  field?: string;
  message: string;
};

/**
 * `issues` are errors: any error means nothing may be published.
 * `warnings` never block: unfinished draft days, drafts that unlock soon, and
 * similar notes for the creator.
 */
export type ValidationResult =
  | { ok: true; issues: []; warnings: ValidationIssue[]; content: CalendarContent }
  | { ok: false; issues: ValidationIssue[]; warnings: ValidationIssue[]; content?: undefined };

export type ValidateOptions = {
  /** "Now" for the unlocks-soon warnings (defaults to the current time). Never affects access. */
  now?: Date;
};

const DAY_FILE = /^(\d{2})\.md$/;
const SOON_MS = 48 * 60 * 60 * 1000;

export const dayFileName = (day: number) => `${String(day).padStart(2, "0")}.md`;

/** Split a Markdown file into YAML front matter and body. Front matter is required. */
export function splitFrontmatter(source: string): { frontmatter: string; body: string } | null {
  const text = source.replace(/^﻿/, "").replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/.exec(text);
  if (!match) return null;
  return { frontmatter: match[1] ?? "", body: (match[2] ?? "").trim() };
}

function zodIssues(error: z.ZodError, file: string, day?: number, prefix?: string): ValidationIssue[] {
  return error.issues.map((issue) => {
    const parts = [prefix, ...issue.path.map(String)].filter(Boolean);
    return { file, day, field: parts.length ? parts.join(".") : undefined, message: issue.message };
  });
}

function parseYamlSafe(source: string, file: string, issues: ValidationIssue[], day?: number): unknown {
  try {
    return parseYaml(source);
  } catch (err) {
    const message = err instanceof YAMLParseError ? err.message.split("\n")[0] : "Could not read YAML";
    issues.push({ file, day, message: `Invalid YAML: ${message}` });
    return undefined;
  }
}

/** Every media file a day refers to, with the field it came from. */
export function mediaReferences(day: Pick<DayFrontmatter, "media" | "game">): { field: string; file: string }[] {
  const refs: { field: string; file: string }[] = [];
  if (day.media?.photo) refs.push({ field: "media.photo.file", file: day.media.photo.file });
  if (day.media?.audio) refs.push({ field: "media.audio.file", file: day.media.audio.file });
  const game = day.game;
  if (game?.type === "memory") {
    game.cards.forEach((card, i) => {
      if ("file" in card) refs.push({ field: `game.cards.${i}.file`, file: card.file });
    });
  }
  if (game?.type === "picture" && game.photo) refs.push({ field: "game.photo.file", file: game.photo.file });
  if (game?.type === "cassette") refs.push({ field: "game.audio.file", file: game.audio.file });
  if (game?.type === "jigsaw") refs.push({ field: "game.photo.file", file: game.photo.file });
  if (game?.type === "photo-memory") {
    game.pairs.forEach((pair, i) => refs.push({ field: `game.pairs.${i}.file`, file: pair.file }));
  }
  if (game?.type === "newspaper" && game.photo) refs.push({ field: "game.photo.file", file: game.photo.file });
  if (game?.type === "whack-a-mole") {
    game.photos.forEach((photo, i) => refs.push({ field: `game.photos.${i}.file`, file: photo.file }));
    if (game.decoy) refs.push({ field: "game.decoy.file", file: game.decoy.file });
  }
  if (game?.type === "decode-thoughts") {
    game.thoughts.forEach((t, i) =>
      t.picture?.forEach((p, k) => typeof p !== "string" && refs.push({ field: `game.thoughts.${i}.picture.${k}.file`, file: p.file })),
    );
  }
  if (game?.type === "maze") {
    if (game.start) refs.push({ field: "game.start.file", file: game.start.file });
    if (game.end) refs.push({ field: "game.end.file", file: game.end.file });
  }
  if (game?.type === "flip-book") {
    if (game.music) refs.push({ field: "game.music", file: game.music });
    game.pages.forEach((page, i) =>
      page.items.forEach(
        (item, k) => "file" in item && refs.push({ field: "single" in page ? `game.pages.${i}.file` : `game.pages.${i}.items.${k}.file`, file: item.file }),
      ),
    );
  }
  return refs;
}

/** UTC instant of local midnight on December <day> in a timezone. */
export function unlockInstant(year: number, day: number, timeZone: string): Date {
  return zonedInstant(timeZone, year, 12, day);
}

/** UTC instant of a wall-clock time in a timezone. */
export function zonedInstant(timeZone: string, year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const offset = (ms: number) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    }).formatToParts(new Date(ms));
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - ms;
  };
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  let utc = wall - offset(wall);
  utc = wall - offset(utc); // second pass settles daylight-saving edges
  return new Date(utc);
}

/** Marks text in the templates that the creator must replace. */
const PLACEHOLDER = "[[";

/** Paths of front-matter strings that still contain a template placeholder. */
function placeholderFields(value: unknown, at: string[] = []): string[] {
  if (typeof value === "string") return value.includes(PLACEHOLDER) ? [at.join(".")] : [];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => placeholderFields(v, [...at, k]));
  }
  return [];
}

const OPTIONAL_DAY_FIELDS =["title", "media", "game"] as const;
// Not strict: the other fields are checked one by one below.
const baseDaySchema = z.object({
  day: dayFrontmatterSchema.shape.day,
  id: dayFrontmatterSchema.shape.id,
  status: dayFrontmatterSchema.shape.status,
});

/**
 * Parse one day's front matter. Ready days must be fully valid. Draft days are
 * allowed to be unfinished: problems in their optional fields become warnings
 * and those fields are left out, so a half-written draft never blocks others.
 */
function parseDay(
  raw: unknown,
  file: string,
  fileDay: number,
  issues: ValidationIssue[],
  warnings: ValidationIssue[],
): DayFrontmatter | null {
  const full = dayFrontmatterSchema.safeParse(raw);
  if (full.success) return full.data;

  const base = baseDaySchema.safeParse(raw);
  if (!base.success || base.data.status === "ready") {
    issues.push(...zodIssues(full.error, file, fileDay));
    return null;
  }

  // An unfinished draft: keep the valid optional fields, warn about the rest.
  const record = (raw ?? {}) as Record<string, unknown>;
  const day: DayFrontmatter = { ...base.data };
  for (const key of Object.keys(record)) {
    if (key in baseDaySchema.shape) continue;
    if (!(OPTIONAL_DAY_FIELDS as readonly string[]).includes(key)) {
      warnings.push({ file, day: fileDay, field: key, message: "Unknown field (ignored while this day is a draft)" });
      continue;
    }
    const k = key as (typeof OPTIONAL_DAY_FIELDS)[number];
    const parsed = dayFrontmatterSchema.shape[k].safeParse(record[k]);
    if (parsed.success) {
      Object.assign(day, { [k]: parsed.data });
    } else {
      for (const w of zodIssues(parsed.error, file, fileDay, k)) {
        warnings.push({ ...w, message: `${w.message} (left out while this day is a draft)` });
      }
    }
  }
  return day;
}

/**
 * Validate a content folder:
 *   <dir>/calendar.yaml
 *   <dir>/days/01.md … 24.md
 *   <dir>/media/…            (optional; only files referenced by days)
 *
 * Draft days may be unfinished (warnings only). Ready days must be complete:
 * a message, a fully specified game if one is selected, and every media file.
 * Duplicate day numbers/ids and invalid settings fail the whole folder.
 */
export function validateContentDir(dir: string, options: ValidateOptions = {}): ValidationResult {
  const issues: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  // Settings
  const settingsFile = "calendar.yaml";
  let settings: CalendarSettings | undefined;
  const settingsPath = path.join(dir, settingsFile);
  if (!existsSync(settingsPath)) {
    issues.push({ file: settingsFile, message: "Missing settings file" });
  } else {
    const raw = parseYamlSafe(readFileSync(settingsPath, "utf8"), settingsFile, issues);
    if (raw !== undefined) {
      const parsed = calendarSettingsSchema.safeParse(raw);
      if (parsed.success) settings = parsed.data;
      else issues.push(...zodIssues(parsed.error, settingsFile));
    }
  }

  // Days
  const daysDir = path.join(dir, "days");
  const days: DayDefinition[] = [];
  if (!existsSync(daysDir) || !statSync(daysDir).isDirectory()) {
    issues.push({ file: "days/", message: "Missing days folder" });
  } else {
    const files = readdirSync(daysDir).filter((f) => f.endsWith(".md"));
    for (const f of files) {
      if (!DAY_FILE.test(f)) {
        issues.push({ file: `days/${f}`, message: "Day files must be named 01.md … 24.md" });
      }
    }
    for (let n = 1; n <= DAY_COUNT; n++) {
      if (!files.includes(dayFileName(n))) {
        issues.push({ file: `days/${dayFileName(n)}`, day: n, message: "Missing day file" });
      }
    }

    const seenIds = new Map<string, string>();
    const seenDays = new Map<number, string>();
    for (const f of files.filter((name) => DAY_FILE.test(name)).sort()) {
      const file = `days/${f}`;
      const fileDay = Number(DAY_FILE.exec(f)?.[1]);
      const split = splitFrontmatter(readFileSync(path.join(daysDir, f), "utf8"));
      if (!split) {
        issues.push({ file, day: fileDay, message: "Missing front matter (the block between --- lines at the top)" });
        continue;
      }
      const raw = parseYamlSafe(split.frontmatter, file, issues, fileDay);
      if (raw === undefined) continue;
      const fm = parseDay(raw, file, fileDay, issues, warnings);
      if (!fm) continue;

      if (fm.day !== fileDay) {
        issues.push({ file, day: fileDay, field: "day", message: `day is ${fm.day} but the file is ${f}` });
      }
      const dupDay = seenDays.get(fm.day);
      if (dupDay) issues.push({ file, day: fm.day, field: "day", message: `Duplicate day number (also in ${dupDay})` });
      seenDays.set(fm.day, file);
      const dupId = seenIds.get(fm.id);
      if (dupId) issues.push({ file, day: fm.day, field: "id", message: `Duplicate id "${fm.id}" (also in ${dupId})` });
      seenIds.set(fm.id, file);

      const ready = fm.status === "ready";
      if (ready && split.body.length === 0) {
        issues.push({ file, day: fm.day, field: "message", message: "A ready day needs a message below the front matter" });
      }
      if (ready) {
        const leftovers = placeholderFields(fm);
        if (split.body.includes(PLACEHOLDER)) leftovers.push("message");
        for (const field of leftovers) {
          issues.push({ file, day: fm.day, field, message: "Template placeholder [[...]] still needs replacing" });
        }
      }
      if (/<\/?[a-zA-Z][^>]*>/.test(split.body)) {
        warnings.push({ file, day: fm.day, field: "message", message: "HTML tags are shown as plain text, not as formatting" });
      }

      const day: DayDefinition = { ...fm, message: split.body, fileName: file };
      for (const ref of mediaReferences(day)) {
        if (!existsSync(path.join(dir, "media", ref.file))) {
          const entry = { file, day: fm.day, field: ref.field, message: `Media file not found: media/${ref.file}` };
          if (ready) issues.push(entry);
          else warnings.push(entry);
        }
      }
      days.push(day);
    }
  }

  // Drafts that the recipient will soon reach (or already has) see only the waiting note.
  if (settings) {
    const now = (options.now ?? new Date()).getTime();
    for (const day of days) {
      if (day.status !== "draft") continue;
      const unlock = unlockInstant(settings.year, day.day, settings.timezone).getTime();
      if (unlock <= now) {
        warnings.push({ file: day.fileName, day: day.day, field: "status", message: "Already unlocked but still a draft: the recipient sees only the waiting note" });
      } else if (unlock - now <= SOON_MS) {
        warnings.push({ file: day.fileName, day: day.day, field: "status", message: "Unlocks within 48 hours and is still a draft" });
      }
    }
  }

  if (issues.length > 0 || !settings) {
    return { ok: false, issues, warnings };
  }
  days.sort((a, b) => a.day - b.day);
  return { ok: true, issues: [], warnings, content: { settings, days } };
}

export function formatIssue(issue: ValidationIssue): string {
  const where = [issue.file, issue.day !== undefined ? `day ${issue.day}` : null, issue.field]
    .filter(Boolean)
    .join(" › ");
  return `${where}: ${issue.message}`;
}
