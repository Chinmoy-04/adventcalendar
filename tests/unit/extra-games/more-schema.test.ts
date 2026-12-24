import { describe, expect, it } from "vitest";
import { extraGameConfigSchema, extraMediaFiles } from "@/lib/contracts/extra-games";

const fieldsOf = (input: unknown) => {
  const r = extraGameConfigSchema.safeParse(input);
  return r.success ? [] : [...new Set(r.error.issues.map((i) => i.path.join(".")))];
};

const slice = (label: string) => ({ label, result: `${label}!` });
const photo = (file: string) => ({ file, alt: "x", message: "hi" });

describe("later extra-game schemas", () => {
  it("fill in defaults", () => {
    const wheel = { type: "spin-wheel", slices: ["a", "b", "c"].map(slice) };
    expect(extraGameConfigSchema.parse(wheel)).toMatchObject({
      type: "spin-wheel",
      decoys: [],
    });
    const quiz = extraGameConfigSchema.parse({
      type: "love-quiz",
      questions: [
        { kind: "yes-no", question: "a?" },
        { kind: "yes-no", question: "b?" },
        { kind: "yes-no", question: "c?" },
      ],
      final: { title: "t", message: "m" },
    });
    expect(quiz).toMatchObject({
      questions: [{ no: "run" }, { no: "run" }, { no: "run" }],
    });
    expect(
      extraGameConfigSchema.parse({
        type: "newspaper",
        headline: "h",
        articles: [{ headline: "a", body: "b" }],
        stopPress: { message: "m" },
      }),
    ).toMatchObject({
      masthead: "The Daily Mistletoe",
      stopPress: { title: "Stop press" },
    });
    expect(
      extraGameConfigSchema.parse({
        type: "whack-a-mole",
        photos: ["a.png", "b.png", "c.png"].map(photo),
      }),
    ).toMatchObject({
      speed: "gentle",
    });
    // A photo's message is optional.
    expect(fieldsOf({ type: "whack-a-mole", photos: ["a.png", "b.png", "c.png"].map((file) => ({ file, alt: "x" })) })).toEqual([]);
    const custom = extraGameConfigSchema.parse({
      type: "whack-a-mole",
      photos: ["a.png", "b.png", "c.png"].map(photo),
      decoy: { file: "broccoli.png", alt: "Broccoli", lines: ["Not a face!"] },
    });
    expect(extraMediaFiles(custom)).toContainEqual({ file: "broccoli.png", field: "decoy.file" });
    expect(fieldsOf({ type: "whack-a-mole", photos: ["a.png", "b.png", "c.png"].map(photo), decoy: { file: "x.png" } })).toEqual(["decoy.alt"]);
  });

  it("reject bad values with the field path", () => {
    expect(fieldsOf({ type: "spin-wheel", slices: ["a", "b"].map(slice) })).toEqual(["slices"]);
    expect(fieldsOf({ type: "spin-wheel", slices: [slice("a")], decoys: ["b", "c"], suspense: true })).toEqual([]);
    expect(
      fieldsOf({
        type: "spin-wheel",
        slices: ["a", "b", "an extremely long slice label"].map(slice),
      }),
    ).toEqual(["slices.2.label"]);
    expect(
      fieldsOf({ type: "spin-wheel", slices: ["a", "b", "c"].map(slice), decoys: ["1", "2", "3", "4", "5", "6", "7"] }),
    ).toEqual(["decoys"]);
    expect(
      fieldsOf({ type: "spin-wheel", slices: ["a", "b", "c"].map(slice), decoys: ["an extremely long decoy label"] }),
    ).toEqual(["decoys.0"]);
    expect(
      fieldsOf({
        type: "love-quiz",
        questions: [
          {
            kind: "choice",
            question: "q",
            options: [{ label: "a" }, { label: "b" }],
            correct: 2,
          },
          { kind: "yes-no", question: "q", no: "maybe" },
          { kind: "essay", question: "q" },
        ],
        final: { title: "t", message: "m" },
      }),
    ).toEqual(["questions.0.correct", "questions.1.no", "questions.2.kind"]);
    const lock = (object: string, reward = "1") => ({
      object,
      kind: "answer",
      prompt: "p",
      answers: ["a"],
      clue: "c",
      reward,
    });
    expect(
      fieldsOf({
        type: "escape-room",
        locks: [lock("diary"), lock("sofa")],
        door: { message: "m" },
      }),
    ).toEqual(["locks.1.object"]);
    expect(
      fieldsOf({
        type: "escape-room",
        locks: [lock("diary"), lock("diary")],
        door: { message: "m" },
      }),
    ).toEqual(["locks"]);
    expect(
      fieldsOf({
        type: "escape-room",
        locks: [lock("diary", "12"), lock("roses")],
        door: { message: "m" },
      }),
    ).toEqual(["locks.0.reward"]);
    expect(
      fieldsOf({
        type: "tarot",
        deck: Array.from({ length: 6 }, (_, i) => ({ name: "n", symbol: i ? "heart" : "skull", theme: "passion", readings: ["r"] })),
      }),
    ).toEqual(["deck.0.symbol"]);
    expect(
      fieldsOf({
        type: "bouquet",
        flowers: [{ flower: "cactus", message: "m" }],
      }),
    ).toEqual(["flowers.0.flower", "flowers"]);
    expect(fieldsOf({ type: "fortune-cookies", fortunes: [{ text: "a" }] })).toEqual(["fortunes"]);
    expect(
      fieldsOf({
        type: "whack-a-mole",
        photos: ["a.png", "b.png", "a.png"].map(photo),
      }),
    ).toEqual(["photos"]);
    expect(
      fieldsOf({
        type: "whack-a-mole",
        photos: ["a.png", "b.png", "../c.png"].map(photo),
      }),
    ).toEqual(["photos.2.file"]);
    expect(
      fieldsOf({
        type: "password-vault",
        layers: [{ question: "q", answers: [], clue: "c" }],
        password: { clue: "c", answers: ["p"] },
        message: { body: "b" },
      }),
    ).toEqual(["layers.0.answers"]);
  });

  it("check that crossword words can be linked and the sentence names every word", () => {
    const words = (list: string[]) => list.map((answer) => ({ answer, clue: "c" }));
    const ok = {
      type: "crossword",
      words: words(["MERRY", "CHRISTMAS", "MY", "LOVE"]),
    };
    expect(fieldsOf(ok)).toEqual([]);
    expect(
      fieldsOf({
        type: "crossword",
        words: words(["AAAA", "BBBB", "CCCC", "DDDD"]),
      }),
    ).toEqual(["words"]);
    expect(
      fieldsOf({
        type: "crossword",
        words: words(["MERRY", "CHRIST MAS", "MY", "LOVE"]),
      }),
    ).toEqual(["words.1.answer"]);
    expect(fieldsOf({ ...ok, sentence: "{1} {2}, {3} {4}!" })).toEqual([]);
    expect(fieldsOf({ ...ok, sentence: "{1} {2}, {3}!" })).toEqual(["sentence"]);
    expect(fieldsOf({ ...ok, sentence: "{1} {2} {3} {4} {5}" })).toEqual(["sentence"]);
  });

  it("list the newspaper and whack-a-mole photos as media", () => {
    const paper = extraGameConfigSchema.parse({
      type: "newspaper",
      headline: "h",
      articles: [{ headline: "a", body: "b" }],
      photo: { file: "p.jpg", alt: "x" },
      stopPress: { message: "m" },
    });
    expect(extraMediaFiles(paper)).toEqual([{ file: "p.jpg", field: "photo.file" }]);
    const whack = extraGameConfigSchema.parse({
      type: "whack-a-mole",
      photos: ["a.png", "b.png", "c.png"].map(photo),
    });
    expect(extraMediaFiles(whack).map((m) => m.field)).toEqual(["photos.0.file", "photos.1.file", "photos.2.file"]);
  });
});
