/**
 * Pure rules for the ten later extra games, kept apart from the components so
 * they can be unit tested. No timers, lives, or failure states.
 */
import type { Rand } from "./logic";

// ───────── Typed answers (escape room, vault) ─────────

/** Lower case, no accents, spaces or punctuation: "  Mistle-toe! " → "mistletoe". */
export function normalizeAnswer(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function answerMatches(input: string, accepted: readonly string[]): boolean {
  const given = normalizeAnswer(input);
  return given !== "" && accepted.some((a) => normalizeAnswer(a) === given);
}

// ───────── Spin the wheel ─────────

/**
 * The wheel's next rotation (degrees, clockwise) so slice `index` of `count`
 * stops under the pointer at the top. It always turns forward by at least
 * `turns` full turns, and lands inside the slice, away from its edges.
 * Slice i covers [i, i + 1] × 360 / count degrees clockwise from the top.
 */
export function spinTarget(current: number, index: number, count: number, turns = 5): number {
  const width = 360 / count;
  const nudge = (((index * 37) % 7) - 3) / 10; // −0.3 … 0.3 of a slice, so it doesn't look scripted
  const angle = (index + 0.5 + nudge) * width;
  const want = ((-angle % 360) + 360) % 360;
  const base = current + turns * 360;
  const now = ((base % 360) + 360) % 360;
  return base + ((want - now + 360) % 360);
}

/**
 * A suspenseful spin: the wheel almost stops at `brink`, still on the slice before the
 * winner, creeps to `edge`, then tips over to `target`, just inside slice `index`.
 */
export function suspenseStops(current: number, index: number, count: number): { brink: number; edge: number; target: number } {
  const width = 360 / count;
  // The wheel turns clockwise, so each slice is entered from its far edge.
  const want = -(index + 1) * width + 0.16 * width;
  const base = current + 5 * 360;
  const target = base + ((((want - base) % 360) + 360) % 360);
  return { brink: target - 0.24 * width, edge: target - 0.19 * width, target };
}

/** Which slice sits under the pointer at a given rotation. */
export function sliceAt(rotation: number, count: number): number {
  const width = 360 / count;
  const angle = ((-rotation % 360) + 360) % 360;
  return Math.floor(angle / width) % count;
}

// ───────── Love quiz ─────────

/** After pressing "No" `presses` times in plead mode: which plea it shows, and whether it has become a Yes. */
export function pleaState(presses: number, pleas: number): { plea: number | null; yes: boolean } {
  if (presses <= 0) return { plea: null, yes: false };
  if (presses >= pleas) return { plea: pleas - 1, yes: true };
  return { plea: presses - 1, yes: false };
}

/** Spots (left and top edge, in % of the answer area) where a fleeing "No" may jump; all clear of the centred Yes. */
export const DODGE_SPOTS: readonly { x: number; y: number }[] = [
  { x: 2, y: 2 },
  { x: 72, y: 4 },
  { x: 38, y: 74 },
  { x: 74, y: 72 },
  { x: 4, y: 74 },
  { x: 38, y: 0 },
];

/** A dodge spot different from the current one. */
export function dodge(current: number, rand: Rand = Math.random): number {
  const step = 1 + Math.floor(rand() * (DODGE_SPOTS.length - 1));
  return (current + step) % DODGE_SPOTS.length;
}

/** Yes grows and No shrinks each time No is pressed, within limits. */
export function shrinkScale(presses: number): { yes: number; no: number } {
  return {
    yes: Math.min(1.8, 1 + presses * 0.18),
    no: Math.max(0.45, 1 - presses * 0.14),
  };
}

// ───────── Crossword ─────────

export type Dir = "across" | "down";
export type Entry = {
  index: number;
  answer: string;
  row: number;
  col: number;
  dir: Dir;
  number: number;
};
export type Crossword = { rows: number; cols: number; entries: Entry[] };

type Placed = {
  index: number;
  answer: string;
  row: number;
  col: number;
  dir: Dir;
};

const step = (dir: Dir): [number, number] => (dir === "across" ? [0, 1] : [1, 0]);

function cellsOf(p: Placed): { r: number; c: number; ch: string }[] {
  const [dr, dc] = step(p.dir);
  return [...p.answer].map((ch, k) => ({
    r: p.row + dr * k,
    c: p.col + dc * k,
    ch,
  }));
}

/** Grid letters and, per cell, which directions already pass through it. */
function gridOf(placed: readonly Placed[]) {
  const letters = new Map<string, string>();
  const dirs = new Map<string, Set<Dir>>();
  for (const p of placed) {
    for (const { r, c, ch } of cellsOf(p)) {
      letters.set(`${r},${c}`, ch);
      const set = dirs.get(`${r},${c}`) ?? new Set<Dir>();
      set.add(p.dir);
      dirs.set(`${r},${c}`, set);
    }
  }
  return { letters, dirs };
}

/** Whether a word fits at a spot: crosses at least once, never runs alongside or into another word. */
function fits(word: Placed, grid: ReturnType<typeof gridOf>): number {
  const [dr, dc] = step(word.dir);
  const at = (r: number, c: number) => grid.letters.get(`${r},${c}`);
  if (at(word.row - dr, word.col - dc) || at(word.row + dr * word.answer.length, word.col + dc * word.answer.length)) return -1;
  let crossings = 0;
  for (const { r, c, ch } of cellsOf(word)) {
    const there = at(r, c);
    if (there) {
      if (there !== ch || grid.dirs.get(`${r},${c}`)?.has(word.dir)) return -1;
      crossings++;
    } else if (at(r + dc, c + dr) || at(r - dc, c - dr)) {
      return -1; // a neighbour on the side would form a stray word
    }
  }
  return crossings;
}

function bounds(placed: readonly Placed[]) {
  let r0 = Infinity,
    c0 = Infinity,
    r1 = -Infinity,
    c1 = -Infinity;
  for (const p of placed) {
    for (const { r, c } of cellsOf(p)) {
      r0 = Math.min(r0, r);
      c0 = Math.min(c0, c);
      r1 = Math.max(r1, r);
      c1 = Math.max(c1, c);
    }
  }
  return { r0, c0, rows: r1 - r0 + 1, cols: c1 - c0 + 1 };
}

/**
 * Arrange the answers into one connected crossword, at most `max` × `max`.
 * Longest words go first; each next word tries every crossing, most compact
 * first, backtracking when stuck. Deterministic: same words, same grid.
 * Returns null when no layout fits.
 */
export function layoutCrossword(answers: readonly string[], max = 12): Crossword | null {
  const words = answers.map((a, index) => ({ index, answer: a.toUpperCase() }));
  if (words.some((w) => w.answer.length > max)) return null;
  const order = [...words].sort((a, b) => b.answer.length - a.answer.length || a.index - b.index);
  let budget = 0;

  function place(placed: Placed[], rest: typeof order): Placed[] | null {
    if (!rest.length) return placed;
    if (--budget < 0) return null;
    const grid = gridOf(placed);
    // Every spot each remaining word could go now. A word with none yet waits for later words.
    const choices = rest.map((word) => {
      const options = new Map<string, { p: Placed; area: number; crossings: number }>();
      for (const other of placed) {
        const dir: Dir = other.dir === "across" ? "down" : "across";
        const [dr, dc] = step(dir);
        for (const cell of cellsOf(other)) {
          for (let k = 0; k < word.answer.length; k++) {
            if (word.answer[k] !== cell.ch) continue;
            const p: Placed = {
              ...word,
              dir,
              row: cell.r - dr * k,
              col: cell.c - dc * k,
            };
            const key = `${p.row},${p.col},${dir}`;
            if (options.has(key)) continue;
            const crossings = fits(p, grid);
            if (crossings < 1) continue;
            const b = bounds([...placed, p]);
            if (b.rows > max || b.cols > max) continue;
            options.set(key, {
              p,
              area: Math.max(b.rows, b.cols) * 100 + b.rows * b.cols,
              crossings,
            });
          }
        }
      }
      return [...options.values()].sort(
        (a, b) => b.crossings - a.crossings || a.area - b.area || a.p.row - b.p.row || a.p.col - b.p.col,
      );
    });
    // Most constrained word first (fewest spots), so dead ends show up early; if every spot
    // for it fails, try placing a different word first, since that may open new spots.
    const ranked = choices
      .map((options, i) => ({ options, i }))
      .filter((c) => c.options.length)
      .sort((a, b) => a.options.length - b.options.length || a.i - b.i);
    for (const { options, i: pick } of ranked) {
      for (const o of options) {
        const done = place(
          [...placed, o.p],
          rest.filter((_, i) => i !== pick),
        );
        if (done) return done;
        if (budget < 0) return null;
      }
    }
    return null;
  }

  // Start from each word in turn (longest first) until one leads to a full grid.
  let placed: Placed[] | null = null;
  for (const first of order) {
    budget = 20_000;
    placed = place(
      [{ ...first, row: 0, col: 0, dir: "across" }],
      order.filter((w) => w !== first),
    );
    if (placed) break;
  }
  if (!placed) return null;

  const b = bounds(placed);
  const shifted = placed.map((p) => ({
    ...p,
    row: p.row - b.r0,
    col: p.col - b.c0,
  }));
  // Number the start cells in reading order, as printed crosswords do.
  const starts = [...new Set(shifted.map((p) => p.row * 100 + p.col))].sort((a, b) => a - b);
  const entries = shifted
    .map((p) => ({ ...p, number: starts.indexOf(p.row * 100 + p.col) + 1 }))
    .sort((a, b) => a.index - b.index);
  return { rows: b.rows, cols: b.cols, entries };
}

/** The cells (row, col) an entry covers. */
export function entryCells(e: Pick<Entry, "row" | "col" | "dir" | "answer">): [number, number][] {
  const [dr, dc] = step(e.dir);
  return [...e.answer].map((_, k) => [e.row + dr * k, e.col + dc * k]);
}

/**
 * The sentence the answers make, in pieces: text, or word slots. A template
 * like "I {1} you {2}" places words; without one, the answers are joined by spaces.
 */
export function sentenceParts(template: string | undefined, count: number): ({ text: string } | { word: number })[] {
  if (!template) {
    return Array.from({ length: count }, (_, i) => (i ? [{ text: " " }, { word: i }] : [{ word: i }])).flat();
  }
  return template
    .split(/(\{\d+\})/)
    .filter(Boolean)
    .map((part) => {
      const m = /^\{(\d+)\}$/.exec(part);
      return m ? { word: Number(m[1]) - 1 } : { text: part };
    });
}
