import { describe, expect, it } from "vitest";
import { seeded } from "@/app/scene/heart";
import {
  answerMatches,
  dodge,
  DODGE_SPOTS,
  entryCells,
  layoutCrossword,
  normalizeAnswer,
  pleaState,
  sentenceParts,
  shrinkScale,
  sliceAt,
  spinTarget, suspenseStops,
} from "@/lib/games/extra-logic-more";

describe("typed answers", () => {
  it("ignore case, spaces, punctuation and accents", () => {
    expect(normalizeAnswer("  Mistle-Toe! ")).toBe("mistletoe");
    expect(normalizeAnswer("Café")).toBe("cafe");
    expect(answerMatches("the  moon", ["The Moon", "moon"])).toBe(true);
    expect(answerMatches("sun", ["The Moon"])).toBe(false);
    expect(answerMatches("   ", ["  "])).toBe(false);
  });
});

describe("spin the wheel", () => {
  it("always turns forward by at least five turns and lands inside the chosen slice", () => {
    let rotation = 0;
    for (let count = 10; count >= 3; count--) {
      for (let index = 0; index < count; index++) {
        const next = spinTarget(rotation, index, count);
        expect(next - rotation).toBeGreaterThanOrEqual(5 * 360);
        expect(next - rotation).toBeLessThan(6 * 360);
        expect(sliceAt(next, count)).toBe(index);
        // Away from the edges: a little either way still lands in the same slice.
        expect(sliceAt(next + 360 / count / 6, count)).toBe(index);
        expect(sliceAt(next - 360 / count / 6, count)).toBe(index);
        rotation = next;
      }
    }
  });

  it("with suspense, slows on the slice before and only just tips into the chosen one", () => {
    let rotation = 0;
    for (let count = 10; count >= 2; count--) {
      for (let index = 0; index < count; index++) {
        const { brink, edge, target } = suspenseStops(rotation, index, count);
        expect(brink - rotation).toBeGreaterThan(4 * 360);
        expect(edge).toBeGreaterThan(brink);
        expect(target).toBeGreaterThan(edge);
        expect(sliceAt(brink, count)).toBe((index + 1) % count);
        expect(sliceAt(edge, count)).toBe((index + 1) % count);
        expect(sliceAt(target, count)).toBe(index);
        rotation = target;
      }
    }
  });
});

describe("love quiz", () => {
  it("plead mode walks the pleas, then No becomes Yes", () => {
    expect(pleaState(0, 3)).toEqual({ plea: null, yes: false });
    expect(pleaState(1, 3)).toEqual({ plea: 0, yes: false });
    expect(pleaState(2, 3)).toEqual({ plea: 1, yes: false });
    expect(pleaState(3, 3)).toEqual({ plea: 2, yes: true });
    expect(pleaState(9, 3)).toEqual({ plea: 2, yes: true });
  });

  it("a fleeing No always moves somewhere new", () => {
    const rand = seeded(4);
    let spot = 0;
    for (let i = 0; i < 50; i++) {
      const next = dodge(spot, rand);
      expect(next).not.toBe(spot);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThan(DODGE_SPOTS.length);
      spot = next;
    }
  });

  it("Yes grows and No shrinks, within limits", () => {
    expect(shrinkScale(0)).toEqual({ yes: 1, no: 1 });
    expect(shrinkScale(2).yes).toBeGreaterThan(1);
    expect(shrinkScale(50)).toEqual({ yes: 1.8, no: 0.45 });
  });
});

describe("crossword layout", () => {
  const SENTENCE = "MERRY CHRISTMAS TO THE GIRL WHO STOLE MY HEART FOREVER".split(" ");

  function check(answers: string[]) {
    const grid = layoutCrossword(answers);
    expect(grid).not.toBeNull();
    if (!grid) return;
    expect(grid.rows).toBeLessThanOrEqual(12);
    expect(grid.cols).toBeLessThanOrEqual(12);
    expect(grid.entries.map((e) => e.index)).toEqual(answers.map((_, i) => i));

    // Letters agree wherever words cross; every cell is inside the grid.
    const letters = new Map<string, string>();
    for (const e of grid.entries) {
      entryCells(e).forEach(([r, c], k) => {
        expect(r).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThan(grid.cols);
        const key = `${r},${c}`;
        const ch = e.answer[k];
        if (letters.has(key)) expect(letters.get(key)).toBe(ch);
        letters.set(key, ch ?? "");
      });
    }

    // Connected: every word is reachable from the first through shared cells.
    const seen = new Set([0]);
    for (let grew = true; grew;) {
      grew = false;
      for (const e of grid.entries) {
        if (seen.has(e.index)) continue;
        const cells = new Set(entryCells(e).map(([r, c]) => `${r},${c}`));
        const linked = grid.entries.some((o) => seen.has(o.index) && entryCells(o).some(([r, c]) => cells.has(`${r},${c}`)));
        if (linked) {
          seen.add(e.index);
          grew = true;
        }
      }
    }
    expect(seen.size).toBe(answers.length);

    // Numbered in reading order, starting at 1.
    const starts = [...new Set(grid.entries.map((e) => e.row * 100 + e.col))].sort((a, b) => a - b);
    for (const e of grid.entries) expect(e.number).toBe(starts.indexOf(e.row * 100 + e.col) + 1);
    return grid;
  }

  it("links a ten-word sentence into one compact grid", () => {
    check(SENTENCE);
  });

  it("is deterministic", () => {
    expect(layoutCrossword(SENTENCE)).toEqual(layoutCrossword(SENTENCE));
  });

  it("handles other word sets", () => {
    check(["MERRY", "CHRISTMAS", "MY", "LOVE"]);
    check(["SNOW", "WINTER", "TREE", "STAR", "HEART", "KISS"]);
    check("WILL YOU SPEND EVERY CHRISTMAS WITH ME FROM NOW ON".split(" "));
    check("THANK YOU FOR EVERY LAUGH AND EVERY HUG THIS YEAR".split(" "));
  });

  it("returns null when the words cannot cross", () => {
    expect(layoutCrossword(["AAAA", "BBBB", "CCCC", "DDDD"])).toBeNull();
    expect(layoutCrossword(["ABCDEFGHIJKLM", "AB"])).toBeNull();
  });

  it("builds the sentence from a template or by joining the words", () => {
    expect(sentenceParts(undefined, 3)).toEqual([{ word: 0 }, { text: " " }, { word: 1 }, { text: " " }, { word: 2 }]);
    expect(sentenceParts("I {1} you {2}.", 2)).toEqual([
      { text: "I " },
      { word: 0 },
      { text: " you " },
      { word: 1 },
      { text: "." },
    ]);
  });
});

