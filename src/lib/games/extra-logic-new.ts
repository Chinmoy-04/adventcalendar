/**
 * Pure rules for the eight newest extra games and the reworked whack-a-mole,
 * kept apart from the components so they can be unit tested.
 */
import type { ConstellationShape, MazeEffect, MazeObject } from "@/lib/contracts/extra-games-new";
import { shuffle, type Rand } from "./logic";

/** A small seeded generator (mulberry32), for layouts that must be reproducible in validation and tests. */
export function seededRand(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One of the items, at random. */
export const pickOne = <T>(items: readonly T[], rand: Rand = Math.random): T => items[Math.floor(rand() * items.length)]!;
const pick = pickOne;

// ───────── Guess my word ─────────

export type LetterMark = "right" | "near" | "out";

/** Marks each letter of a guess: right spot, elsewhere in the word (counting repeats), or not in it. */
export function scoreGuess(guess: string, word: string): LetterMark[] {
  const g = guess.toUpperCase();
  const w = word.toUpperCase();
  const marks: LetterMark[] = [...g].map(() => "out");
  const left = new Map<string, number>();
  [...w].forEach((ch, i) => {
    if (g[i] === ch) marks[i] = "right";
    else left.set(ch, (left.get(ch) ?? 0) + 1);
  });
  [...g].forEach((ch, i) => {
    if (marks[i] === "right") return;
    const n = left.get(ch) ?? 0;
    if (n > 0) {
      marks[i] = "near";
      left.set(ch, n - 1);
    }
  });
  return marks;
}

// ───────── Word search ─────────

export type WordSearch = {
  size: number;
  letters: string[];
  /** Each word's cells, first letter to last. */
  placements: { word: string; cells: number[] }[];
  /** The leftover cells holding the secret, spread out, in reading order. */
  secretCells: number[];
};

const DIRS: [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [-1, 1],
  [0, -1],
  [-1, 0],
  [-1, -1],
  [1, -1],
];

export function wordSearchSize(words: readonly string[], size?: number): number {
  if (size) return size;
  const longest = Math.max(...words.map((w) => w.length));
  const letters = words.reduce((n, w) => n + w.length, 0);
  return Math.min(12, Math.max(8, longest + 1, Math.ceil(Math.sqrt(letters * 2.2))));
}

/** Places every word in a straight line (any of eight directions, sharing letters where they cross), then the secret, then filler. */
export function buildWordSearch(
  words: readonly string[],
  options: { size?: number; secret?: string } = {},
  rand: Rand = Math.random,
): WordSearch | null {
  const size = wordSearchSize(words, options.size);
  const upper = words.map((w) => w.toUpperCase());
  if (upper.some((w) => w.length > size)) return null;
  const secret = (options.secret ?? "").toUpperCase().replace(/[^A-Z]/g, "");
  // Longest first: they are the hardest to fit.
  const order = [...upper.keys()].sort((a, b) => upper[b]!.length - upper[a]!.length);

  for (let attempt = 0; attempt < 60; attempt++) {
    const grid: (string | null)[] = Array.from({ length: size * size }, () => null);
    const placements: { word: string; cells: number[] }[] = Array.from({ length: upper.length });
    let ok = true;
    for (const index of order) {
      const word = upper[index]!;
      let placed = false;
      for (let tries = 0; tries < 200 && !placed; tries++) {
        const [dr, dc] = pick(DIRS, rand);
        const r0 = Math.floor(rand() * size);
        const c0 = Math.floor(rand() * size);
        const cells: number[] = [];
        for (let k = 0; k < word.length; k++) {
          const r = r0 + dr * k;
          const c = c0 + dc * k;
          if (r < 0 || c < 0 || r >= size || c >= size) break;
          const there = grid[r * size + c];
          if (there && there !== word[k]) break;
          cells.push(r * size + c);
        }
        if (cells.length !== word.length) continue;
        // Never hide one word entirely inside another's cells.
        if (placements.some((p) => p && cells.every((c) => p.cells.includes(c)))) continue;
        cells.forEach((cell, k) => (grid[cell] = word[k]!));
        placements[index] = { word, cells };
        placed = true;
      }
      if (!placed) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const empty = grid.flatMap((ch, i) => (ch ? [] : [i]));
    if (empty.length < secret.length) continue;
    // Spread evenly through the leftover cells, still in reading order, so it doesn't jump out of the first row.
    const secretCells = Array.from({ length: secret.length }, (_, k) => empty[Math.floor((k * empty.length) / secret.length)]!);
    secretCells.forEach((cell, k) => (grid[cell] = secret[k]!));
    const letters = grid.map((ch) => ch ?? String.fromCharCode(65 + Math.floor(rand() * 26)));
    return { size, letters, placements, secretCells };
  }
  return null;
}

/** The cells on a straight line (row, column or diagonal) from `a` to `b`, or null if they aren't in line. */
export function cellsBetween(a: number, b: number, size: number): number[] | null {
  const [r0, c0] = [Math.floor(a / size), a % size];
  const [r1, c1] = [Math.floor(b / size), b % size];
  const dr = Math.sign(r1 - r0);
  const dc = Math.sign(c1 - c0);
  const steps = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0));
  if (r0 !== r1 && c0 !== c1 && Math.abs(r1 - r0) !== Math.abs(c1 - c0)) return null;
  return Array.from({ length: steps + 1 }, (_, k) => (r0 + dr * k) * size + (c0 + dc * k));
}

/** Which placed word a marked line is, read either way, or -1. */
export function matchWord(search: WordSearch, cells: readonly number[]): number {
  const key = cells.join(",");
  const back = [...cells].reverse().join(",");
  return search.placements.findIndex((p) => {
    const k = p.cells.join(",");
    return k === key || k === back;
  });
}

// ───────── Decode my thoughts ─────────

/** The word's letters in an order that isn't the word itself (when that is possible). */
export function scramble(word: string, rand: Rand = Math.random): string[] {
  const letters = [...word.toUpperCase()];
  for (let tries = 0; tries < 30; tries++) {
    const out = shuffle(letters, rand);
    if (out.join("") !== letters.join("")) return out;
  }
  return [...letters.slice(1), letters[0]!];
}

// ───────── Make a wish ─────────

/** `count` spots in a `w` × `h` sky, at least `gap` apart and `margin` from the edges. */
export function skySpots(count: number, rand: Rand = Math.random, w = 320, h = 260, gap = 54, margin = 28): { x: number; y: number }[] {
  for (let attempt = 0; attempt < 50; attempt++) {
    const spots: { x: number; y: number }[] = [];
    for (let tries = 0; tries < 2000 && spots.length < count; tries++) {
      const s = { x: margin + rand() * (w - 2 * margin), y: margin + rand() * (h - 2 * margin) };
      if (spots.every((o) => Math.hypot(o.x - s.x, o.y - s.y) >= gap)) spots.push(s);
    }
    if (spots.length === count) return spots;
  }
  throw new Error(`Can't fit ${count} stars in the sky`);
}

// ───────── Connect our stars ─────────

type Shape = { points: [number, number][]; edges: [number, number][] };

/** The built-in constellations, in a unit square; every pair of points is at least 0.24 apart. */
export const SHAPES: Record<ConstellationShape, Shape> = {
  heart: {
    points: [
      [0.27, 0.08],
      [0.05, 0.3],
      [0.2, 0.6],
      [0.5, 0.95],
      [0.8, 0.6],
      [0.95, 0.3],
      [0.73, 0.08],
      [0.5, 0.3],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 0],
    ],
  },
  ring: {
    points: [
      [0.5, 0.32],
      [0.785, 0.527],
      [0.676, 0.863],
      [0.324, 0.863],
      [0.215, 0.527],
      [0.36, 0.08],
      [0.64, 0.08],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 0],
      [0, 5],
      [5, 6],
      [6, 0],
    ],
  },
  key: {
    points: [
      [0.03, 0.5],
      [0.26, 0.26],
      [0.26, 0.74],
      [0.48, 0.5],
      [0.73, 0.5],
      [0.98, 0.5],
      [0.98, 0.78],
      [0.73, 0.78],
    ],
    edges: [
      [0, 1],
      [1, 3],
      [3, 2],
      [2, 0],
      [3, 4],
      [4, 5],
      [5, 6],
      [4, 7],
    ],
  },
  dove: {
    points: [
      [0.97, 0.28],
      [0.74, 0.2],
      [0.62, 0.45],
      [0.3, 0.05],
      [0.03, 0.5],
      [0.38, 0.72],
      [0.1, 0.8],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 6],
      [6, 5],
      [5, 2],
    ],
  },
  crown: {
    points: [
      [0.1, 0.88],
      [0.03, 0.22],
      [0.3, 0.55],
      [0.5, 0.08],
      [0.7, 0.55],
      [0.97, 0.22],
      [0.9, 0.88],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 0],
    ],
  },
  cup: {
    points: [
      [0.05, 0.12],
      [0.66, 0.12],
      [0.6, 0.92],
      [0.12, 0.92],
      [0.95, 0.32],
      [0.95, 0.68],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [1, 4],
      [4, 5],
      [5, 2],
    ],
  },
  house: {
    points: [
      [0.5, 0.03],
      [0.06, 0.42],
      [0.94, 0.42],
      [0.14, 0.96],
      [0.86, 0.96],
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
      [2, 4],
      [3, 4],
    ],
  },
  arrow: {
    points: [
      [0.05, 0.95],
      [0.05, 0.66],
      [0.34, 0.95],
      [0.5, 0.5],
      [0.95, 0.05],
      [0.66, 0.06],
      [0.94, 0.34],
    ],
    edges: [
      [0, 3],
      [3, 4],
      [4, 5],
      [4, 6],
      [0, 1],
      [0, 2],
    ],
  },
  /** A rubber duck, side on, facing right: beak, head, back, tail, tummy, and a wing. */
  duck: {
    points: [
      [0.38, 0.12],
      [0.62, 0],
      [0.76, 0.2],
      [1, 0.28],
      [0.72, 0.44],
      [0.95, 0.66],
      [0.74, 0.94],
      [0.3, 0.94],
      [0, 0.46],
      [0.4, 0.4],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [2, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 8],
      [8, 9],
      [9, 0],
    ],
  },
};

export const SKY = 300;
export const BOX = 220;

export type Sky = { stars: { x: number; y: number }[]; edges: [number, number][]; /** How far the shape is turned, in radians. */ turn: number };

function segmentDistance(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * One constellation's stars, turned a little and shuffled in among `fillers`
 * loose stars that are far from every star and every line. Star order is
 * shuffled so the numbering gives nothing away; `edges` use the new order.
 */
export function layoutSky(shape: ConstellationShape, fillers: number, rand: Rand = Math.random): Sky {
  const { points, edges } = SHAPES[shape];
  const turn = (rand() - 0.5) * 0.3;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const centre = SKY / 2;
  const placed = points.map(([px, py]) => {
    const x = (px - 0.5) * BOX;
    const y = (py - 0.5) * BOX;
    return { x: centre + x * cos - y * sin, y: centre + x * sin + y * cos };
  });
  const loose: { x: number; y: number }[] = [];
  for (let tries = 0; tries < 4000 && loose.length < fillers; tries++) {
    const s = { x: 22 + rand() * (SKY - 44), y: 22 + rand() * (SKY - 44) };
    const all = [...placed, ...loose];
    if (all.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < 56)) continue;
    if (edges.some(([a, b]) => segmentDistance(s, placed[a]!, placed[b]!) < 30)) continue;
    loose.push(s);
  }
  const stars = [...placed, ...loose];
  const order = shuffle([...stars.keys()], rand);
  const newIndex = new Map(order.map((old, i) => [old, i]));
  return {
    stars: order.map((old) => stars[old]!),
    edges: edges.map(([a, b]) => [newIndex.get(a)!, newIndex.get(b)!]),
    turn,
  };
}

export const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

// ───────── Find your way to me ─────────

export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
const OPPOSITE: Record<number, number> = { [N]: S, [S]: N, [E]: W, [W]: E };
const STEP: Record<number, [number, number]> = { [N]: [-1, 0], [S]: [1, 0], [E]: [0, 1], [W]: [0, -1] };

export type Maze = {
  cols: number;
  rows: number;
  /** Open sides of each cell (N | E | S | W bits), row by row. */
  open: number[];
  /** Each zone's first and last row. Zones meet only through one gate. */
  zones: [number, number][];
  /** For each gate, the cell just inside the next zone; its object stands there. */
  gates: number[];
  finale?: Finale;
};

/** Rows split into `zones` bands, as evenly as possible, each at least two rows. */
export function zoneRows(rows: number, zones: number): [number, number][] {
  const out: [number, number][] = [];
  let start = 0;
  for (let z = 0; z < zones; z++) {
    const height = Math.floor((rows - start) / (zones - z));
    out.push([start, start + height - 1]);
    start += height;
  }
  return out;
}

/**
 * The finale: a 3 × 3 chamber walled round the goal. Each door into it is
 * blocked by something; only `pass` can actually be walked through.
 */
export type Finale = {
  room: number[];
  /** A door cell (just inside the chamber), the side it opens on, and which blocker stands in it. */
  doors: { cell: number; dir: number; blocker: number }[];
  pass: number;
};

/** How winding each zone's way through must be: a share of its cells, rising zone by zone. */
const minShare = (zone: number, zones: number) => (zones > 1 ? 0.3 + (0.18 * zone) / (zones - 1) : 0.4);
/** How often the carve turns a corner when it can, rather than going straight on. */
const TWIST = 0.7;

function link(maze: Maze, cell: number, dir: number) {
  const [dr, dc] = STEP[dir]!;
  maze.open[cell]! |= dir;
  maze.open[cell + dr * maze.cols + dc]! |= OPPOSITE[dir]!;
}

/** Carves one zone as a perfect maze (one path between any two cells) by random depth-first search that prefers turning. */
function carveZoneOnce(maze: Maze, zone: number, rand: Rand) {
  const [r0, r1] = maze.zones[zone]!;
  const { cols } = maze;
  const room = new Set(maze.finale?.room ?? []);
  for (let r = r0; r <= r1; r++) for (let c = 0; c < cols; c++) if (!room.has(r * cols + c)) maze.open[r * cols + c] = 0;
  const seen = new Set<number>(room);
  const stack = [r0 * cols + Math.floor(rand() * cols)];
  const came = new Map<number, number>();
  seen.add(stack[0]!);
  while (stack.length) {
    const cell = stack[stack.length - 1]!;
    const [r, c] = [Math.floor(cell / cols), cell % cols];
    const options = [N, E, S, W].filter((d) => {
      const [dr, dc] = STEP[d]!;
      const [nr, nc] = [r + dr, c + dc];
      return nr >= r0 && nr <= r1 && nc >= 0 && nc < cols && !seen.has(nr * cols + nc);
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const last = came.get(cell);
    const turns = options.filter((d) => last !== undefined && d !== last);
    const d = turns.length && rand() < TWIST ? pick(turns, rand) : pick(options, rand);
    const [dr, dc] = STEP[d]!;
    const next = (r + dr) * cols + (c + dc);
    link(maze, cell, d);
    came.set(next, d);
    seen.add(next);
    stack.push(next);
  }
  for (const door of maze.finale?.doors ?? []) {
    const row = Math.floor(door.cell / cols);
    if (row >= r0 && row <= r1) link(maze, door.cell, door.dir);
  }
}

/** Carves a zone, a few times if need be, until the way from `entry` to `exit` winds through enough of it. */
function carveZone(maze: Maze, zone: number, rand: Rand, entry: number, exit: number) {
  const [r0, r1] = maze.zones[zone]!;
  const cells = (r1 - r0 + 1) * maze.cols;
  const want = minShare(zone, maze.zones.length) * cells;
  let best: { open: number[]; length: number } | null = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    carveZoneOnce(maze, zone, rand);
    const length = pathBetween(maze, entry, exit)?.length ?? 0;
    if (length >= want) return;
    if (!best || length > best.length) best = { open: [...maze.open], length };
  }
  maze.open = best!.open;
}

/** Opens the one passage from zone `z` into zone `z + 1`, at column `col`. */
function openGate(maze: Maze, z: number, col: number) {
  const above = maze.zones[z]![1] * maze.cols + col;
  link(maze, above, S);
  maze.gates[z] = above + maze.cols;
}

/** Carves zones `from` onwards, joined through gates at `cols[z]` (gate `from - 1` is already in place). */
function carveFrom(maze: Maze, from: number, gateCols: number[], rand: Rand) {
  const { cols } = maze;
  const goal = maze.cols * maze.rows - 1;
  for (let z = from; z < maze.zones.length; z++) {
    const entry = z === 0 ? 0 : maze.zones[z]![0] * cols + gateCols[z - 1]!;
    const exit = z === maze.zones.length - 1 ? (maze.finale ? maze.finale.room[0]! - cols : goal) : maze.zones[z]![1] * cols + gateCols[z]!;
    carveZone(maze, z, rand, entry, exit);
  }
  for (let z = Math.max(0, from - 1); z < maze.zones.length - 1; z++) openGate(maze, z, gateCols[z]!);
}

/** Rows for a maze `cols` wide with `gates` gates: zones of at least two rows, the last at least four with a finale. */
export function mazeRows(cols: number, gates: number, finale: boolean): number {
  return Math.max(cols, (gates + 1) * 2 + (finale ? 2 : 0));
}

/** The finale chamber in the bottom-right corner: open inside, walled outside, `blockers` doors of which one is passable. */
function buildFinale(maze: Maze, blockers: number, rand: Rand): Finale {
  const { cols, rows } = maze;
  const at = (r: number, c: number) => r * cols + c;
  const room: number[] = [];
  for (let r = rows - 3; r < rows; r++) for (let c = cols - 3; c < cols; c++) room.push(at(r, c));
  // The doors avoid the chamber's corner cell, so the way from any door to the goal never crosses another door.
  const spots = [
    { cell: at(rows - 3, cols - 2), dir: N },
    { cell: at(rows - 3, cols - 1), dir: N },
    { cell: at(rows - 2, cols - 3), dir: W },
    { cell: at(rows - 1, cols - 3), dir: W },
  ];
  const kinds = shuffle([...MAZE_BLOCKERS.keys()], rand);
  const doors = shuffle(spots, rand)
    .slice(0, blockers)
    .map((d, i) => ({ ...d, blocker: kinds[i]! }));
  return { room, doors, pass: pick(doors, rand).cell };
}

export function buildMaze(
  cols: number,
  rows: number,
  gates: number,
  rand: Rand = Math.random,
  options: { finale?: number } = {},
): Maze {
  const zones = options.finale ? zoneRows(rows - 2, gates + 1) : zoneRows(rows, gates + 1);
  if (options.finale) zones[zones.length - 1]![1] = rows - 1;
  const maze: Maze = { cols, rows, open: Array.from({ length: cols * rows }, () => 0), zones, gates: [] };
  if (options.finale) {
    maze.finale = buildFinale(maze, options.finale, rand);
    const room = new Set(maze.finale.room);
    for (const cell of room) {
      if (room.has(cell + 1) && (cell + 1) % cols) link(maze, cell, E);
      if (room.has(cell + cols)) link(maze, cell, S);
    }
  }
  carveFrom(maze, 0, Array.from({ length: gates }, () => Math.floor(rand() * cols)), rand);
  return maze;
}

/** Re-carves every zone from `from` on. The gate into `from` stays where it is (you are standing in it). */
export function reshuffleFrom(maze: Maze, from: number, rand: Rand = Math.random): Maze {
  const next: Maze = { ...maze, open: [...maze.open], gates: [...maze.gates] };
  const gateCols = maze.gates.map((g, z) => (z < from ? g % maze.cols : Math.floor(rand() * maze.cols)));
  carveFrom(next, from, gateCols, rand);
  return next;
}

/** Mirrors every zone from `from` on, left to right; returns where a cell in them ends up. */
export function flipFrom(maze: Maze, from: number): { maze: Maze; move: (cell: number) => number } {
  const { cols } = maze;
  const firstRow = maze.zones[from]![0];
  const mirror = (cell: number) => (Math.floor(cell / cols) >= firstRow ? cell - (cell % cols) + (cols - 1 - (cell % cols)) : cell);
  const open = [...maze.open];
  for (let cell = firstRow * cols; cell < maze.open.length; cell++) {
    let bits = maze.open[cell]!;
    const swapEW = (bits & E ? W : 0) | (bits & W ? E : 0);
    bits = (bits & (N | S)) | swapEW;
    open[mirror(cell)] = bits;
  }
  // The gate into `from` must still connect: it stays a straight N–S link, so re-open it above the mirrored cell.
  const gates = maze.gates.map((g, z) => (z >= from - 1 ? mirror(g) : g));
  const next: Maze = { ...maze, open, gates };
  if (maze.finale) {
    const f = maze.finale;
    next.finale = {
      room: f.room.map(mirror),
      doors: f.doors.map((d) => ({ ...d, cell: mirror(d.cell), dir: d.dir === N ? N : d.dir === W ? E : W })),
      pass: mirror(f.pass),
    };
  }
  if (from > 0) {
    const old = maze.gates[from - 1]!;
    next.open[old - cols]! &= ~S; // the old opening above the zone
    const moved = gates[from - 1]!;
    next.open[moved - cols]! |= S;
    next.open[moved]! |= N;
  }
  return { maze: next, move: mirror };
}

export function canMove(maze: Maze, cell: number, dir: number): number | null {
  if (!(maze.open[cell]! & dir)) return null;
  const [dr, dc] = STEP[dir]!;
  return cell + dr * maze.cols + dc;
}

/** The cells of the one path between two cells (breadth-first), or null. */
export function pathBetween(maze: Maze, from: number, to: number): number[] | null {
  const prev = new Map<number, number>([[from, -1]]);
  const queue = [from];
  while (queue.length) {
    const cell = queue.shift()!;
    if (cell === to) break;
    for (const d of [N, E, S, W]) {
      const next = canMove(maze, cell, d);
      if (next !== null && !prev.has(next)) {
        prev.set(next, cell);
        queue.push(next);
      }
    }
  }
  if (!prev.has(to)) return null;
  const path: number[] = [];
  for (let c = to; c !== -1; c = prev.get(c)!) path.unshift(c);
  return path;
}

/** Trap cells: dead ends off the way through, never on it, at most `perZone` in each zone from `from` on. */
export function placeTraps(maze: Maze, start: number, goal: number, perZone: number, rand: Rand = Math.random, from = 0): number[] {
  const route = new Set(pathBetween(maze, start, goal) ?? []);
  const traps: number[] = [];
  for (let z = from; z < maze.zones.length; z++) {
    const [r0, r1] = maze.zones[z]!;
    const ends: number[] = [];
    for (let cell = r0 * maze.cols; cell < (r1 + 1) * maze.cols; cell++) {
      const sides = [N, E, S, W].filter((d) => maze.open[cell]! & d).length;
      if (sides === 1 && !route.has(cell)) ends.push(cell);
    }
    traps.push(...shuffle(ends, rand).slice(0, perZone));
  }
  return traps;
}

export const DIRECTIONS = { up: N, down: S, left: W, right: E } as const;

/** What each gate object says, and what it does to the maze, unless the config says otherwise. */
export const MAZE_OBJECT_INFO: Record<MazeObject, { name: string; line: string; effect: MazeEffect }> = {
  cat: {
    name: "A cat",
    line: "A cat is lying across the path. It demands three pets. You pay. The maze rearranges itself out of spite.",
    effect: "shuffle",
  },
  snowman: {
    name: "A snowman",
    line: "A snowman asks for directions to me. You point. He turns the whole maze around to look.",
    effect: "flip",
  },
  laundry: {
    name: "A laundry pile",
    line: "A mountain of my laundry. You fold it (thank you). Somebody turned the lights off while you were busy.",
    effect: "fog",
  },
  puppy: {
    name: "A puppy",
    line: "A puppy! You are legally required to stop. While you were cooing, the walls moved.",
    effect: "shuffle",
  },
  reindeer: {
    name: "A reindeer",
    line: "A reindeer blocks the way and refuses to move until you compliment its nose. It's flattered. Everything flips.",
    effect: "flip",
  },
  mistletoe: {
    name: "Mistletoe",
    line: "Mistletoe! Nobody is here to kiss, so you kiss the air. It's dark now. The air was embarrassed.",
    effect: "fog",
  },
  cake: {
    name: "A cake",
    line: "A whole cake in your way. You eat a slice. Fine, two. The maze has changed while you were eating.",
    effect: "shuffle",
  },
  gift: {
    name: "A gift",
    line: "A gift with your name on it. Not yet! You put it down and the maze turns itself the other way round.",
    effect: "flip",
  },
};

/** The traps waiting in dead ends, each with a funny line. */
export const MAZE_TRAPS = [
  { name: "A plastic brick", line: "You stepped on a plastic brick. In socks. I heard that from here." },
  { name: "A wet sock", line: "A wet sock. Squelch. There goes your dignity." },
  { name: "An alarm clock", line: "An alarm clock goes off. It's 6 am. You lose the will to live." },
  { name: "A puddle", line: "A puddle, right where the floor should be. Soggy, but still coming." },
] as const;

/** What blocks each door into the finale chamber, what it says when bumped, and what the passable one says. */
export const MAZE_BLOCKERS = [
  { name: "A pile of gifts", blocked: "A wall of presents. You can't climb it, and you're not allowed to open them.", pass: "One gift was just an empty box. You squeeze through." },
  { name: "A snowdrift", blocked: "Solid snow. You punch it. Your hand is cold now. Well done.", pass: "This drift was only fluff. You burst through it like a snowplough." },
  { name: "A sleeping cat", blocked: "A sleeping cat. Nobody moves a sleeping cat. Those are the rules.", pass: "This cat stretches, yawns, and lets you step over. Rare." },
  { name: "A brick wall", blocked: "Bricks. Very solid, very rude.", pass: "A cracked brick gives way. You walk through the wall like it owes you money." },
] as const;

// ───────── Flip book ─────────

/** The 11-character video id in a YouTube link, or null for anything else. */
export function youtubeId(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^(www|m)\./, "");
  let id: string | null | undefined = null;
  if (host === "youtu.be") id = u.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "music.youtube.com") {
    id = u.pathname === "/watch" ? u.searchParams.get("v") : u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/** Where each thing sits on a scrapbook page, as a share of the page: centre, width, tilt and stacking. */
export type ScrapSpot = { x: number; y: number; w: number; tilt: number; z: number; fastener: number };

/** Rough homes for 1–4 things on a page (centre x, centre y, width, in %), shaken up per page. */
const SCRAP_HOMES: [number, number, number][][] = [
  [[50, 46, 70]],
  [
    [37, 31, 54],
    [63, 68, 54],
  ],
  [
    [32, 27, 48],
    [70, 41, 46],
    [40, 73, 48],
  ],
  [
    [30, 25, 44],
    [72, 27, 42],
    [29, 71, 42],
    [70, 73, 44],
  ],
];

/**
 * A messy but stable scrapbook layout for page `page` with `count` things:
 * each nudged off its home, tilted up to 9°, overlapping a little, in a
 * shuffled stacking order, with one of four fasteners. Seeded by the page, so
 * a page looks the same every time it is turned to.
 */
export function scrapLayout(page: number, count: number): ScrapSpot[] {
  const rand = seededRand(page * 7919 + count * 104729 + 17);
  const homes = SCRAP_HOMES[Math.max(0, Math.min(3, count - 1))]!;
  const order = shuffle([...homes.keys()], rand);
  return homes.map(([x, y, w], i) => ({
    x: x + (rand() - 0.5) * 10,
    y: y + (rand() - 0.5) * 8,
    w: w + (rand() - 0.5) * 8,
    tilt: (rand() - 0.5) * 18,
    z: order[i]! + 1,
    fastener: Math.floor(rand() * 4),
  }));
}

// ───────── Whack-a-mole ─────────

/** How long a photo stays up in a round, as a share of the first round's time. */
export const ROUND_PACE = [1, 0.78, 0.62, 0.52, 0.45] as const;

export type Popper = { kind: "photo"; photo: number } | { kind: "coal" } | { kind: "golden" };

/** How many decoys, on average, pop up beside a photo in each round: 1.4 is always one, and a second 40% of the time. */
const DECOYS_BESIDE = [0.4, 0.8, 1.4, 1.7, 2] as const;

/**
 * What pops up next, and where: a photo not yet bopped this round, sometimes a lump of coal, once a round a golden heart.
 * `beside` lists holes where decoys pop up at the same time, more of them each round.
 */
export function nextPopper(
  state: { hit: readonly boolean[]; lastHole: number | null; decoys: boolean; goldenUsed: boolean; round: number },
  holes: number,
  rand: Rand = Math.random,
): { hole: number; popper: Popper; beside: number[] } | null {
  const waiting = state.hit.flatMap((h, i) => (h ? [] : [i]));
  if (!waiting.length) return null;
  const spots = [...Array(holes).keys()].filter((h) => h !== state.lastHole);
  const hole = pick(spots, rand);
  const roll = rand();
  if (state.decoys && roll < 0.3) return { hole, popper: { kind: "coal" }, beside: [] };
  const want = state.decoys ? DECOYS_BESIDE[state.round]! : 0;
  const count = Math.floor(want) + (rand() < want % 1 ? 1 : 0);
  const beside = shuffle(spots.filter((h) => h !== hole), rand).slice(0, count);
  if (!state.goldenUsed && roll > 0.93) return { hole, popper: { kind: "golden" }, beside };
  return { hole, popper: { kind: "photo", photo: pick(waiting, rand) }, beside };
}

/** Points for a bop: photos are worth more on a streak; the golden heart is a bonus. */
export function bopPoints(popper: Popper, streak: number): number {
  if (popper.kind === "golden") return 50;
  if (popper.kind === "coal") return -20;
  return 10 * Math.min(3, 1 + Math.floor(streak / 3));
}

/** A rank for the final score, out of the best a perfect run could make. */
export function scoreRank(score: number, photos: number, rounds: number): string {
  const best = photos * rounds * 25;
  const share = score / best;
  if (share >= 0.85) return "Certified heart-bopper. Frame this.";
  if (share >= 0.6) return "Very good bopping. Suspiciously good.";
  if (share >= 0.35) return "Respectable. The burrows are scared of you.";
  return "You bopped with love, and that's what counts.";
}
