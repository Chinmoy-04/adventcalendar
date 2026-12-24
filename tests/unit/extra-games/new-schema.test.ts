import { describe, expect, it } from "vitest";
import { extraGameConfigSchema, extraMediaFiles } from "@/lib/contracts/extra-games";
import { DEFAULT_PENALTIES } from "@/lib/contracts/extra-games-more";
import { dayGameSchema } from "@/lib/contracts/games";

const fieldsOf = (input: unknown) => {
  const r = extraGameConfigSchema.safeParse(input);
  return r.success ? [] : [...new Set(r.error.issues.map((i) => i.path.join(".")))];
};
const page = (file: string) => ({ file, alt: "x" });

describe("newest extra-game schemas", () => {
  it("fill in hearts (whack-a-mole and the vault only) and other defaults", () => {
    expect(extraGameConfigSchema.parse({ type: "guess-word", word: "heart" })).not.toHaveProperty("lives");
    expect(
      extraGameConfigSchema.parse({ type: "wish-stars", wishes: ["a", "b", "c"] }),
    ).toMatchObject({ fakes: 3 });
    expect(
      extraGameConfigSchema.parse({ type: "maze", gates: [{ object: "cat" }] }),
    ).toMatchObject({ size: "medium", traps: 2 });
    expect(
      extraGameConfigSchema.parse({
        type: "password-vault",
        layers: [{ question: "q", answers: ["a"], clue: "c" }],
        password: { clue: "c", answers: ["p"] },
        message: { body: "b" },
      }),
    ).toMatchObject({ lives: 3, penalties: DEFAULT_PENALTIES });
    expect(
      extraGameConfigSchema.parse({ type: "whack-a-mole", photos: ["a.png", "b.png", "c.png"].map((f) => ({ file: f, alt: "x", message: "m" })) }),
    ).toMatchObject({ rounds: 3, decoys: true, lives: 5 });
    expect(extraGameConfigSchema.parse({ type: "tarot" })).toMatchObject({ positions: ["Past", "Present", "Future"] });
  });

  it("reject bad values with the field path", () => {
    expect(fieldsOf({ type: "guess-word", word: "hi" })).toEqual(["word"]);
    expect(fieldsOf({ type: "guess-word", word: "sweet heart" })).toEqual(["word"]);
    // Only whack-a-mole and the vault take hearts.
    expect(fieldsOf({ type: "guess-word", word: "heart", lives: 3 })).toEqual([""]);
    expect(fieldsOf({ type: "word-search", words: [{ word: "one" }, { word: "two" }, { word: "six" }] })).toEqual(["words"]);
    expect(fieldsOf({ type: "word-search", words: ["aa", "bbb", "ccc", "ddd"].map((word) => ({ word })) })).toEqual(["words.0.word"]);
    expect(fieldsOf({ type: "word-search", words: ["one", "one", "two", "six"].map((word) => ({ word })) })).toEqual(["words"]);
    expect(
      fieldsOf({
        type: "decode-thoughts",
        thoughts: [{ word: "I", picture: ["skull"] }, { word: "a" }, { word: "b" }],
      }),
    ).toEqual(["thoughts.0.picture.0"]);
    expect(fieldsOf({ type: "decode-thoughts", thoughts: [{ word: "a" }, { word: "b" }, { word: "c" }] })).toEqual(["thoughts"]);
    expect(
      fieldsOf({ type: "decode-thoughts", thoughts: [{ word: "I", picture: [{ file: "me.png" }] }, { word: "a" }, { word: "b" }] }),
    ).toEqual(["thoughts.0.picture.0"]);
    expect(
      extraMediaFiles(
        extraGameConfigSchema.parse({
          type: "decode-thoughts",
          thoughts: [{ word: "you", picture: ["eye", { file: "lamb.png", alt: "A lamb" }] }, { word: "a" }, { word: "b" }],
        }),
      ),
    ).toEqual([{ file: "lamb.png", field: "thoughts.0.picture.1.file" }]);
    expect(
      fieldsOf({ type: "decode-thoughts", thoughts: [{ word: "it's", scramble: true }, { word: "b" }, { word: "c" }] }),
    ).toEqual(["thoughts.0.word"]);
    expect(fieldsOf({ type: "constellations", constellations: [{ shape: "pizza", message: "m" }] })).toEqual(["constellations.0.shape"]);
    expect(fieldsOf({ type: "maze", gates: [{ object: "cat", effect: "explode" }] })).toEqual(["gates.0.effect"]);
    expect(fieldsOf({ type: "maze" })).toEqual(["gates"]);
    expect(fieldsOf({ type: "maze", style: "classic", gates: [{ object: "cat" }] })).toEqual(["gates"]);
    expect(extraGameConfigSchema.parse({ type: "maze", style: "classic", size: "large" })).toMatchObject({ gates: [], finale: true, finaleBlockers: 4 });
    expect(fieldsOf({ type: "flip-book", cover: { title: "t" }, pages: [page("a.png")], seal: { message: "m" } })).toEqual(["pages"]);
    expect(fieldsOf({ type: "flip-book", cover: { title: "t" }, pages: [page("a.png"), page("a.png")], seal: { message: "m" } })).toEqual(["pages"]);
    expect(
      fieldsOf({ type: "flip-book", cover: { title: "t" }, pages: [page("a.png"), { items: [page("b.png"), page("a.png")] }], seal: { message: "m" } }),
    ).toEqual(["pages"]);
    expect(
      fieldsOf({ type: "flip-book", cover: { title: "t" }, pages: [page("a.png"), { items: [{ song: "https://vimeo.com/123", title: "x" }] }], seal: { message: "m" } }),
    ).toEqual(["pages.1.items.0.song"]);
    const mixed = extraGameConfigSchema.parse({
      type: "flip-book",
      cover: { title: "t" },
      pages: [page("a.png"), { items: [page("b.png"), { text: "a note" }, { song: "https://youtu.be/M7lc1UVf-VE", title: "Song" }] }],
      seal: { message: "m" },
    });
    expect(mixed).toMatchObject({ pages: [{ items: [{ file: "a.png" }] }, { items: [{ file: "b.png" }, { text: "a note" }, { title: "Song" }] }] });
    expect(extraMediaFiles(mixed).map((m) => m.file)).toEqual(["a.png", "b.png"]);
    expect(fieldsOf({ type: "find-it", items: ["teddy", "teddy", "rose", "cat"].map((item) => ({ item })) })).toEqual(["items"]);
    expect(fieldsOf({ type: "find-it", items: ["teddy", "sofa", "rose", "cat"].map((item) => ({ item })) })).toEqual(["items.1.item"]);
  });

  it("check that the word search fits", () => {
    const words = ["ABCDEFGHIJ", "KLMNOPQRST", "UVWXYZABCD", "EFGHIJKLMN"].map((word) => ({ word }));
    expect(fieldsOf({ type: "word-search", words, size: 8 })).toEqual(["words"]);
    expect(fieldsOf({ type: "word-search", words: ["snowball", "stardust", "moonbeam", "sunshine"].map((word) => ({ word })), size: 8, secret: "x".repeat(40) })).toEqual(["secret"]);
  });

  it("check that the escape room can be finished", () => {
    const lock = (object: string, extra: object = {}) => ({ object, kind: "answer", prompt: "p", answers: ["a"], clue: "c", ...extra });
    const room = (locks: object[], door: object = {}) => ({ type: "escape-room", locks, door: { message: "m", ...door } });
    expect(fieldsOf(room([lock("diary", { gives: "key" }), lock("roses", { needs: "key" })], { needs: "key" }))).toEqual([]);
    expect(fieldsOf(room([lock("diary"), lock("roses", { needs: "key" })]))).toEqual(["locks.1.needs"]);
    expect(fieldsOf(room([lock("diary"), lock("roses")], { needs: "gem" }))).toEqual(["door.needs"]);
    expect(fieldsOf(room([lock("diary", { gives: "key" }), lock("roses", { gives: "key" })]))).toEqual(["locks.1.gives"]);
    // Two locks that need each other's items can never open.
    expect(
      fieldsOf(room([lock("diary", { gives: "key", needs: "gem" }), lock("roses", { gives: "gem", needs: "key" })])),
    ).toEqual(["locks.0.needs", "locks.1.needs"]);
    expect(fieldsOf(room([{ object: "diary", kind: "dial", prompt: "p", clue: "c", code: "12" }, lock("roses")]))).toEqual(["locks.0.code"]);
    expect(fieldsOf(room([{ object: "diary", kind: "choice", prompt: "p", clue: "c", options: ["a", "b"], correct: 2 }, lock("roses")]))).toEqual([
      "locks.0.correct",
    ]);
  });

  it("list the flip book's photos as media", () => {
    const book = extraGameConfigSchema.parse({ type: "flip-book", cover: { title: "t" }, pages: [page("a.png"), page("b.png")], seal: { message: "m" } });
    expect(extraMediaFiles(book).map((m) => m.field)).toEqual(["pages.0.file", "pages.1.file"]);
    expect(extraMediaFiles({ ...book, music: "song.mp3" } as typeof book).at(-1)).toEqual({ file: "song.mp3", field: "music" });
    const day = { type: "flip-book", cover: { title: "t" }, pages: [page("a.png"), page("b.png")], seal: { message: "m" } };
    expect(dayGameSchema.safeParse({ ...day, music: "song.mp3" }).success).toBe(true);
    expect(dayGameSchema.safeParse({ ...day, music: "song.png" }).success).toBe(false);
  });

  it("are all accepted as a day's game, without text overrides", () => {
    expect(dayGameSchema.parse({ type: "guess-word", word: "heart" }).type).toBe("guess-word");
    expect(dayGameSchema.safeParse({ type: "guess-word", word: "heart", text: { guessSubmit: "Go" } }).success).toBe(false);
    expect(dayGameSchema.parse({ type: "find-it", items: ["teddy", "rose", "cat", "key"].map((item) => ({ item })) }).type).toBe("find-it");
  });
});
