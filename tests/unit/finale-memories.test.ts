import { afterEach, describe, expect, it, vi } from "vitest";
import { loadMemories, photosOf, spread } from "@/app/finale/memories";
import type { AvailableDay } from "@/lib/contracts/api";

const day = (content: object) => ({ media: null, game: null, ...content }) as unknown as AvailableDay;

describe("the finale's photos", () => {
  it("takes a day's own photo and its picture games' photos", () => {
    expect(photosOf(day({ media: { photo: { file: "a.jpg", alt: "A" } } }))).toEqual([{ file: "a.jpg", alt: "A" }]);
    expect(photosOf(day({ game: { type: "jigsaw", photo: { file: "j.jpg", alt: "J" } } }))).toHaveLength(1);
    const pages = [{ items: [{ file: "1.jpg", alt: "" }, { text: "note" }] }, { items: [{ file: "2.jpg", alt: "" }] }];
    expect(photosOf(day({ game: { type: "flip-book", pages, music: "song.mp3" } })).map((p) => p.file)).toEqual(["1.jpg", "2.jpg"]);
  });
  it("leaves out faces to bop, songs, and days without pictures", () => {
    expect(photosOf(day({ game: { type: "whack-a-mole", photos: [{ file: "w.jpg" }] } }))).toEqual([]);
    expect(photosOf(day({ game: { type: "cassette", audio: { file: "s.mp3" } } }))).toEqual([]);
    expect(photosOf(day({}))).toEqual([]);
  });
  it("picks evenly when there are too many", () => {
    expect(spread([1, 2, 3], 5)).toEqual([1, 2, 3]);
    expect(spread([0, 1, 2, 3, 4, 5, 6, 7], 4)).toEqual([0, 2, 4, 6]);
  });
});

describe("loadMemories", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("skips photos and days that fail, and keeps the rest", async () => {
    vi.stubGlobal("createImageBitmap", async () => ({ close() {} }));
    vi.stubGlobal("fetch", async (url: string) => {
      if (url === "/api/days/1") return new Response("{}", { status: 500 });
      if (url.includes("/media?file=")) return url.includes("lost") ? new Response("{}", { status: 404 }) : Response.json({ url: "https://x/ok" });
      if (url === "https://x/ok") return new Response("bytes");
      const file = url.endsWith("2") ? "lost.jpg" : "kept.jpg";
      return Response.json(day({ state: "opened", media: { photo: { file, alt: file } } }));
    });
    const got: string[] = [];
    await loadMemories([1, 2, 3], 14, () => true, (m) => got.push(m.alt));
    expect(got).toEqual(["kept.jpg"]);
  });
});
