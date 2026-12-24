import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { validateContentDir, type ValidationIssue } from "@/lib/content/load";
import { dayGameSchema, gameConfigSchema } from "@/lib/contracts/games";
import { mergeActivityStatus } from "@/lib/contracts/progress";

const FIXTURES = path.resolve("content/fixtures");
const TEMPLATES = path.resolve("content/templates");
const EXTRA_FIXTURES = path.resolve("content/extra-games/fixtures");

let tmp: string | undefined;
afterEach(() => {
  if (tmp) rmSync(tmp, { recursive: true, force: true });
  tmp = undefined;
});

/** Copy the fixture folder to a temp dir so a test can break one thing. */
function fixtureCopy(): string {
  tmp = mkdtempSync(path.join(tmpdir(), "advent-fixture-"));
  cpSync(FIXTURES, tmp, { recursive: true });
  return tmp;
}

function editFile(dir: string, rel: string, edit: (s: string) => string) {
  const p = path.join(dir, rel);
  writeFileSync(p, edit(readFileSync(p, "utf8")));
}

function issuesOf(dir: string): ValidationIssue[] {
  const r = validateContentDir(dir);
  expect(r.ok).toBe(false);
  return r.issues;
}

describe("valid content", () => {
  it("accepts the synthetic fixture set, including a draft slot", () => {
    const r = validateContentDir(FIXTURES);
    expect(r.issues).toEqual([]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.content.days).toHaveLength(24);
    expect(r.content.days.find((d) => d.day === 22)?.status).toBe("draft");
    const types = new Set(r.content.days.flatMap((d) => (d.game ? [d.game.type] : [])));
    expect([...types].sort()).toEqual(["hidden", "memory", "picture", "tree", "trivia", "word"]);
  });

  it("marks the fixtures as synthetic through their calendar id", () => {
    const r = validateContentDir(FIXTURES);
    if (!r.ok) throw new Error("fixtures invalid");
    expect(r.content.settings.calendarId).toMatch(/^fixture-/);
  });

  it("accepts the blank 24-slot draft template", () => {
    const r = validateContentDir(TEMPLATES);
    expect(r.issues).toEqual([]);
    if (r.ok) expect(r.content.days.every((d) => d.status === "draft" && d.message === "")).toBe(true);
  });
});

describe("malformed content is reported with file, day, and field", () => {
  it("unknown game type", () => {
    const dir = fixtureCopy();
    editFile(dir, "days/04.md", (s) => s.replace("type: memory", "type: karaoke"));
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ file: "days/04.md", day: 4, field: "game.type" }));
  });

  it("trivia answer outside the options", () => {
    const dir = fixtureCopy();
    editFile(dir, "days/08.md", (s) => s.replace("answer: 0", "answer: 5"));
    expect(issuesOf(dir)).toContainEqual(
      expect.objectContaining({ file: "days/08.md", day: 8, field: "game.questions.0.answer" }),
    );
  });

  it("memory game without exactly four cards", () => {
    const dir = fixtureCopy();
    editFile(dir, "days/04.md", (s) => s.replace("    - illustration: candle\n", ""));
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ day: 4, field: "game.cards" }));
  });

  it("unknown field in a game", () => {
    const dir = fixtureCopy();
    editFile(dir, "days/12.md", (s) => s.replace("  phrase:", "  lives: 3\n  phrase:"));
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ day: 12 }));
  });

  it("ready day with an empty message", () => {
    const dir = fixtureCopy();
    editFile(dir, "days/05.md", (s) => s.slice(0, s.lastIndexOf("---") + 4));
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ file: "days/05.md", day: 5, field: "message" }));
  });

  it("day number not matching the file name", () => {
    const dir = fixtureCopy();
    editFile(dir, "days/06.md", (s) => s.replace("day: 6", "day: 7"));
    const issues = issuesOf(dir);
    expect(issues).toContainEqual(expect.objectContaining({ file: "days/06.md", field: "day" }));
    expect(issues.some((i) => i.message.startsWith("Duplicate day number"))).toBe(true);
  });

  it("duplicate stable id", () => {
    const dir = fixtureCopy();
    editFile(dir, "days/07.md", (s) => s.replace("id: day-07", "id: day-06"));
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ file: "days/07.md", field: "id" }));
  });

  it("missing day file", () => {
    const dir = fixtureCopy();
    unlinkSync(path.join(dir, "days/10.md"));
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ file: "days/10.md", day: 10 }));
  });

  it("missing media file", () => {
    const dir = fixtureCopy();
    unlinkSync(path.join(dir, "media/fixture-photo-b.png"));
    const issues = issuesOf(dir);
    expect(issues).toContainEqual(expect.objectContaining({ day: 3, field: "media.photo.file" }));
    expect(issues).toContainEqual(expect.objectContaining({ day: 4, field: "game.cards.1.file" }));
  });

  it("media path escaping the media folder", () => {
    const dir = fixtureCopy();
    editFile(dir, "days/03.md", (s) => s.replace("file: fixture-photo-b.png", "file: ../calendar.png"));
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ day: 3, field: "media.photo.file" }));
  });

  it("invalid YAML front matter", () => {
    const dir = fixtureCopy();
    editFile(dir, "days/09.md", (s) => s.replace("status: ready", "status: [ready"));
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ file: "days/09.md", day: 9 }));
  });

  it("invalid timezone, theme, and unknown text key in settings", () => {
    const dir = fixtureCopy();
    editFile(dir, "calendar.yaml", (s) =>
      s
        .replace("Europe/Budapest", "Europe/Atlantis")
        .replace("theme: forest-gold", "theme: hot-pink")
        .replace("openToday:", "notARealKey:"),
    );
    const fields = issuesOf(dir).map((i) => i.field);
    expect(fields).toEqual(expect.arrayContaining(["timezone", "appearance.theme", "text.notARealKey"]));
  });
});

describe("contracts", () => {
  it("picture game defaults to an illustration when no photo is given", () => {
    const g = gameConfigSchema.parse({ type: "picture" });
    expect(g).toMatchObject({ type: "picture", illustration: "heart-tree" });
  });

  it("a day can open with a letter, optionally with a drawing", () => {
    expect(dayGameSchema.parse({ type: "letter", body: "Hello", drawing: "cow" })).toMatchObject({ type: "letter", drawing: "cow" });
    expect(dayGameSchema.safeParse({ type: "letter", body: "Hello", drawing: "unicorn" }).success).toBe(false);
    expect(dayGameSchema.safeParse({ type: "letter" }).success).toBe(false);
  });

  it("a day can open with loves me / loves me not", () => {
    expect(dayGameSchema.parse({ type: "loves-me" })).toMatchObject({ type: "loves-me", petals: 9, final: "Loves me!" });
    expect(dayGameSchema.safeParse({ type: "loves-me", petals: 3 }).success).toBe(false);
  });

  it("a day can open with a cassette, optionally with a drawing", () => {
    const audio = { file: "song.mp3", label: "A song" };
    expect(dayGameSchema.parse({ type: "cassette", audio, drawing: "sweater" })).toMatchObject({ type: "cassette", tapeLabel: "Mixtape", drawing: "sweater" });
    expect(dayGameSchema.parse({ type: "cassette", audio, seconds: 60 })).toMatchObject({ seconds: 60 });
    expect(dayGameSchema.parse({ type: "cassette", audio, intro: "", tapeLabel: "" })).toMatchObject({ intro: "", tapeLabel: "" });
    expect(dayGameSchema.safeParse({ type: "cassette", audio, seconds: 2 }).success).toBe(false);
    expect(dayGameSchema.safeParse({ type: "cassette" }).success).toBe(false);
    expect(dayGameSchema.safeParse({ type: "cassette", audio: { file: "song.exe", label: "x" } }).success).toBe(false);
  });

  it("a ready cassette day needs its recording in media/", () => {
    const dir = fixtureCopy();
    writeFileSync(
      path.join(dir, "days/02.md"),
      ["---", "day: 2", "id: day-02", "status: ready", "game:", "  type: cassette", "  audio: { file: gone.mp3, label: A song }", "---", "A note.", ""].join("\n"),
    );
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ day: 2, field: "game.audio.file" }));
  });

  it("a day can open with a jigsaw of a photo", () => {
    const photo = { file: "us.jpg", alt: "Us" };
    expect(dayGameSchema.parse({ type: "jigsaw", photo })).toMatchObject({ type: "jigsaw", cols: 4, rows: 4, rotate: true });
    expect(dayGameSchema.parse({ type: "jigsaw", photo, cols: 3, rows: 5, rotate: false })).toMatchObject({ cols: 3, rows: 5, rotate: false });
    expect(dayGameSchema.safeParse({ type: "jigsaw", photo, cols: 7 }).success).toBe(false);
    expect(dayGameSchema.safeParse({ type: "jigsaw" }).success).toBe(false);
    expect(dayGameSchema.safeParse({ type: "jigsaw", photo: { file: "us.gif", alt: "Us" } }).success).toBe(false);
  });

  it("a ready jigsaw day needs its photo in media/", () => {
    const dir = fixtureCopy();
    writeFileSync(
      path.join(dir, "days/02.md"),
      ["---", "day: 2", "id: day-02", "status: ready", "game:", "  type: jigsaw", "  photo: { file: gone.jpg, alt: Us }", "---", "A note.", ""].join("\n"),
    );
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ day: 2, field: "game.photo.file" }));
  });

  it("a day can open with photo memory of 4–8 photos", () => {
    const pairs = (n: number) => Array.from({ length: n }, (_, i) => ({ file: `p${i}.jpg`, alt: `Photo ${i}` }));
    expect(dayGameSchema.parse({ type: "photo-memory", pairs: pairs(6) })).toMatchObject({ type: "photo-memory" });
    expect(dayGameSchema.parse({ type: "photo-memory", pairs: [{ file: "a.jpg", alt: "A", caption: "Found!" }, ...pairs(3)] }).type).toBe("photo-memory");
    expect(dayGameSchema.safeParse({ type: "photo-memory", pairs: pairs(3) }).success).toBe(false);
    expect(dayGameSchema.safeParse({ type: "photo-memory", pairs: pairs(9) }).success).toBe(false);
    expect(dayGameSchema.safeParse({ type: "photo-memory", pairs: [...pairs(4), { file: "p0.jpg", alt: "Again" }] }).success).toBe(false);
    expect(dayGameSchema.safeParse({ type: "photo-memory", pairs: [{ file: "a.jpg" }, ...pairs(3)] }).success).toBe(false);
  });

  it("a ready photo memory day needs every photo in media/", () => {
    const dir = fixtureCopy();
    const pairs = ["gone-0.jpg", "gone-1.jpg", "gone-2.jpg", "gone-3.jpg"].map((f) => `    - { file: ${f}, alt: Us }`);
    writeFileSync(
      path.join(dir, "days/02.md"),
      ["---", "day: 2", "id: day-02", "status: ready", "game:", "  type: photo-memory", "  pairs:", ...pairs, "---", "A note.", ""].join("\n"),
    );
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ day: 2, field: "game.pairs.3.file" }));
  });

  // The preview cassette plays a .wav, which day recordings don't accept; day cassettes are tested above.
  const extraFixtures = readdirSync(EXTRA_FIXTURES).filter((f) => f.endsWith(".yaml") && f !== "06-cassette.yaml");
  it.each(extraFixtures)("the extra game %s can be a day's game", (name) => {
    // Day games take no `text:` overrides.
    const config = parse(readFileSync(path.join(EXTRA_FIXTURES, name), "utf8"));
    delete config.text;
    delete config.music; // the flip book's sample is a .wav too
    const result = dayGameSchema.safeParse(config);
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it("a ready newspaper or whack-a-mole day needs its photos in media/", () => {
    const dir = fixtureCopy();
    writeFileSync(
      path.join(dir, "days/02.md"),
      [
        "---", "day: 2", "id: day-02", "status: ready", "game:", "  type: newspaper", "  headline: Big news",
        "  articles: [{ headline: Snow, body: It snowed. }]", "  photo: { file: gone.jpg, alt: Us }",
        "  stopPress: { message: Hello }", "---", "A note.", "",
      ].join("\n"),
    );
    writeFileSync(
      path.join(dir, "days/03.md"),
      [
        "---", "day: 3", "id: day-03", "status: ready", "game:", "  type: whack-a-mole", "  photos:",
        ...["a", "b", "c"].map((f) => `    - { file: ${f}.jpg, alt: Us, message: Hi }`), "---", "A note.", "",
      ].join("\n"),
    );
    const issues = issuesOf(dir);
    expect(issues).toContainEqual(expect.objectContaining({ day: 2, field: "game.photo.file" }));
    expect(issues).toContainEqual(expect.objectContaining({ day: 3, field: "game.photos.2.file" }));
  });

  it("a ready day with a letter validates, and a leftover placeholder in it is rejected", () => {
    const dir = fixtureCopy();
    const letterDay = (body: string) =>
      ["---", "day: 2", "id: day-02", "status: ready", "game:", "  type: letter", `  body: "${body}"`, "  drawing: cow", "---", "A note.", ""].join("\n");
    writeFileSync(path.join(dir, "days/02.md"), letterDay("Wake up!"));
    expect(validateContentDir(dir).issues).toEqual([]);
    writeFileSync(path.join(dir, "days/02.md"), letterDay("[[Letter]]"));
    expect(issuesOf(dir)).toContainEqual(expect.objectContaining({ day: 2, field: "game.body" }));
  });

  it("activity status never downgrades a completion", () => {
    expect(mergeActivityStatus("completed", "skipped")).toBe("completed");
    expect(mergeActivityStatus("skipped", "completed")).toBe("completed");
    expect(mergeActivityStatus("none", "skipped")).toBe("skipped");
    expect(mergeActivityStatus("skipped", "none")).toBe("skipped");
  });
});
