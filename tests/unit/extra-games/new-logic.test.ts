import { describe, expect, it } from "vitest";
import { CONSTELLATION_SHAPES } from "@/lib/contracts/extra-games-new";
import {
  E,
  N,
  S,
  SHAPES,
  SKY,
  W,
  bopPoints,
  buildMaze,
  buildWordSearch,
  canMove,
  cellsBetween,
  edgeKey,
  flipFrom,
  layoutSky,
  mazeRows,
  scrapLayout,
  youtubeId,
  matchWord,
  nextPopper,
  pathBetween,
  placeTraps,
  reshuffleFrom,
  scoreGuess,
  scramble,
  seededRand,
  skySpots,
  zoneRows,
  type Maze,
} from "@/lib/games/extra-logic-new";
import { PAIR_ENDINGS, TAROT_DECK, THEME_ENDINGS, drawSpread, readingFor, spreadEnding } from "@/lib/games/tarot-deck";

describe("guess my word", () => {
  it("marks right spots, letters elsewhere, and counts repeated letters once each", () => {
    expect(scoreGuess("HEART", "HEART")).toEqual(["right", "right", "right", "right", "right"]);
    expect(scoreGuess("EARTH", "HEART")).toEqual(["near", "near", "near", "near", "near"]);
    // Two Ls guessed, one L in the word, already in its right spot: the other L is out.
    expect(scoreGuess("LLAMA", "CLOVE")).toEqual(["out", "right", "out", "out", "out"]);
    // Two Es guessed, one E in the word elsewhere: only the first is marked.
    expect(scoreGuess("EVERY", "HEART")).toEqual(["near", "out", "out", "right", "out"]);
    expect(scoreGuess("HELLO", "LOVER")).toEqual(["out", "near", "near", "out", "near"]);
    expect(scoreGuess("kiss", "KISS")).toEqual(["right", "right", "right", "right"]);
  });
});

describe("word search", () => {
  const words = ["SNOW", "CANDLE", "GIFT", "STAR", "BELL", "HEART"];

  it("places every word in a straight line, readable from its cells", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const grid = buildWordSearch(words, { secret: "Hi there" }, seededRand(seed))!;
      expect(grid).not.toBeNull();
      for (const p of grid.placements) {
        expect(p.cells.map((c) => grid.letters[c]).join("")).toBe(p.word);
        expect(cellsBetween(p.cells[0]!, p.cells.at(-1)!, grid.size)).toEqual(p.cells);
        expect(matchWord(grid, [...p.cells].reverse())).toBe(grid.placements.indexOf(p));
      }
      // The secret is spread through the leftover cells, in reading order.
      const used = new Set(grid.placements.flatMap((p) => p.cells));
      expect(grid.secretCells.every((c) => !used.has(c))).toBe(true);
      expect([...grid.secretCells].sort((a, b) => a - b)).toEqual(grid.secretCells);
      expect(grid.secretCells.map((c) => grid.letters[c]).join("")).toBe("HITHERE");
    }
  });

  it("only accepts straight lines", () => {
    expect(cellsBetween(0, 3, 8)).toEqual([0, 1, 2, 3]);
    expect(cellsBetween(0, 27, 8)).toEqual([0, 9, 18, 27]);
    expect(cellsBetween(0, 10, 8)).toBeNull();
  });

  it("fails cleanly when the words can't fit", () => {
    expect(buildWordSearch(["ABCDEFGHIJ", "KLMNOPQRST"], { size: 8 }, seededRand(1))).toBeNull();
  });
});

describe("decode my thoughts", () => {
  it("scrambles a word into a different order of the same letters", () => {
    const rand = seededRand(3);
    for (const word of ["love", "snow", "darling", "you"]) {
      const s = scramble(word, rand);
      expect(s.join("")).not.toBe(word.toUpperCase());
      expect([...s].sort().join("")).toBe([...word.toUpperCase()].sort().join(""));
    }
  });
});

describe("make a wish", () => {
  it("spaces the stars far enough apart to tap on a phone", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const spots = skySpots(16, seededRand(seed));
      expect(spots).toHaveLength(16);
      for (const a of spots) for (const b of spots) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(54);
    }
  });
});

describe("connect our stars", () => {
  it("every built-in shape is connected and its points are well apart", () => {
    for (const shape of CONSTELLATION_SHAPES) {
      const { points, edges } = SHAPES[shape];
      for (const a of points) for (const b of points) if (a !== b) expect(Math.hypot(a[0] - b[0], a[1] - b[1]), shape).toBeGreaterThanOrEqual(0.24);
      // Every point is on a line, and all lines join up.
      const seen = new Set([0]);
      for (let changed = true; changed; ) {
        changed = false;
        for (const [a, b] of edges) {
          if (seen.has(a) !== seen.has(b)) {
            seen.add(a).add(b);
            changed = true;
          }
        }
      }
      expect(seen.size, shape).toBe(points.length);
    }
  });

  it("lays stars out with filler stars away from the shape and inside the sky", () => {
    for (const shape of CONSTELLATION_SHAPES) {
      for (let seed = 1; seed <= 10; seed++) {
        const sky = layoutSky(shape, 4, seededRand(seed));
        expect(sky.stars.length).toBeGreaterThanOrEqual(SHAPES[shape].points.length);
        for (const s of sky.stars) {
          expect(s.x).toBeGreaterThanOrEqual(10);
          expect(s.x).toBeLessThanOrEqual(SKY - 10);
          expect(s.y).toBeGreaterThanOrEqual(10);
          expect(s.y).toBeLessThanOrEqual(SKY - 10);
        }
        for (const a of sky.stars) for (const b of sky.stars) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(52);
        expect(new Set(sky.edges.map(([a, b]) => edgeKey(a, b))).size).toBe(SHAPES[shape].edges.length);
      }
    }
  });
});

describe("find your way to me", () => {
  /** How many open passages join row `r` to row `r + 1`. */
  const linksBelow = (m: Maze, r: number) => Array.from({ length: m.cols }, (_, c) => m.open[r * m.cols + c]! & S).filter(Boolean).length;
  const reachable = (m: Maze, from: number) => {
    const seen = new Set([from]);
    const queue = [from];
    while (queue.length) {
      const cell = queue.shift()!;
      for (const d of [N, E, S, W]) {
        const next = canMove(m, cell, d);
        if (next !== null && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    return seen;
  };
  const consistent = (m: Maze) =>
    m.open.every((bits, cell) =>
      [N, E, S, W].every((d) => {
        if (!(bits & d)) return true;
        const next = canMove(m, cell, d);
        return next !== null && next >= 0 && next < m.open.length;
      }),
    );

  it("splits rows into zones of at least two", () => {
    expect(zoneRows(9, 3)).toEqual([
      [0, 2],
      [3, 5],
      [6, 8],
    ]);
    expect(zoneRows(10, 5).every(([a, b]) => b - a >= 1)).toBe(true);
  });

  it("builds a maze where every cell is reachable, zones meet only at their gate, and the way through passes every gate", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const m = buildMaze(9, 9, 2, seededRand(seed));
      expect(consistent(m)).toBe(true);
      expect(reachable(m, 0).size).toBe(81);
      for (const [, last] of m.zones.slice(0, -1)) expect(linksBelow(m, last)).toBe(1);
      const path = pathBetween(m, 0, 80)!;
      for (const gate of m.gates) expect(path).toContain(gate);
    }
  });

  it("reshuffles the rest of the maze but keeps the gate you're standing in", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rand = seededRand(seed);
      const m = buildMaze(9, 9, 2, rand);
      const r = reshuffleFrom(m, 1, rand);
      expect(r.gates[0]).toBe(m.gates[0]);
      // The first zone is untouched.
      expect(r.open.slice(0, 2 * 9)).toEqual(m.open.slice(0, 2 * 9));
      expect(consistent(r)).toBe(true);
      expect(reachable(r, 0).size).toBe(81);
      for (const [, last] of r.zones.slice(0, -1)) expect(linksBelow(r, last)).toBe(1);
    }
  });

  it("flips the rest of the maze, moving you, the goal and the gates with it", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const m = buildMaze(9, 9, 2, seededRand(seed));
      const standing = m.gates[0]!;
      const { maze: f, move } = flipFrom(m, 1);
      expect(consistent(f)).toBe(true);
      expect(reachable(f, 0).size).toBe(81);
      expect(f.gates[0]).toBe(move(standing));
      expect(pathBetween(f, move(standing), move(80))).not.toBeNull();
      for (const [, last] of f.zones.slice(0, -1)) expect(linksBelow(f, last)).toBe(1);
    }
  });

  /** Cells reachable from `from` without stepping into a blocked finale door. */
  const reachableAvoiding = (m: Maze, from: number) => {
    const blocked = new Set(m.finale!.doors.map((d) => d.cell).filter((c) => c !== m.finale!.pass));
    const seen = new Set([from]);
    const queue = [from];
    while (queue.length) {
      const cell = queue.shift()!;
      for (const d of [N, E, S, W]) {
        const next = canMove(m, cell, d);
        if (next !== null && !seen.has(next) && !blocked.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    return seen;
  };
  /** Passages between the chamber and the rest of the maze. */
  const chamberLinks = (m: Maze) => {
    const room = new Set(m.finale!.room);
    return m.finale!.room.flatMap((cell) =>
      [N, E, S, W].flatMap((d) => {
        const next = canMove(m, cell, d);
        return next !== null && !room.has(next) ? [cell] : [];
      }),
    );
  };
  const checkFinale = (m: Maze, blockers: number, goal = m.cols * m.rows - 1) => {
    const f = m.finale!;
    expect(consistent(m)).toBe(true);
    expect(reachable(m, 0).size).toBe(m.cols * m.rows);
    expect(f.doors).toHaveLength(blockers);
    expect(f.doors.filter((d) => d.cell === f.pass)).toHaveLength(1);
    expect(new Set(f.doors.map((d) => d.blocker)).size).toBe(blockers);
    // The chamber opens only at its doors, and only the passable one gets you to the goal.
    expect(chamberLinks(m).sort()).toEqual(f.doors.map((d) => d.cell).sort());
    expect(reachableAvoiding(m, 0).has(goal)).toBe(true);
    expect(reachableAvoiding({ ...m, finale: { ...f, pass: -1 } }, 0).has(goal)).toBe(false);
  };

  it("walls the goal in a chamber whose doors all look blocked, with exactly one way through", () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const [cols, gates] of [
        [7, 1],
        [9, 2],
        [11, 4],
        [13, 3],
        [21, 0],
      ] as const) {
        const blockers = 2 + (seed % 3);
        const m = buildMaze(cols, mazeRows(cols, gates, true), gates, seededRand(seed), { finale: blockers });
        checkFinale(m, blockers);
        for (const [, last] of m.zones.slice(0, -1)) expect(linksBelow(m, last)).toBe(1);
        expect(m.zones.at(-1)![1] - m.zones.at(-1)![0]).toBeGreaterThanOrEqual(3);
        if (gates) {
          checkFinale(reshuffleFrom(m, 1, seededRand(seed + 100)), blockers);
          const { maze: f, move } = flipFrom(m, gates);
          expect(f.finale!.room).toContain(move(m.cols * m.rows - 1));
          checkFinale(f, blockers, move(m.cols * m.rows - 1));
        }
      }
    }
  });

  it("winds: the way through covers a good share of the maze", () => {
    const share = (cols: number, gates: number) => {
      let total = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const rows = mazeRows(cols, gates, true);
        const m = buildMaze(cols, rows, gates, seededRand(seed), { finale: 4 });
        total += pathBetween(m, 0, m.finale!.room[0]! - cols)!.length / (cols * rows);
      }
      return total / 20;
    };
    expect(share(9, 2)).toBeGreaterThanOrEqual(0.3);
    expect(share(21, 0)).toBeGreaterThanOrEqual(0.3);
  });

  it("hides traps only in dead ends off the way through", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const m = buildMaze(9, 9, 2, seededRand(seed));
      const route = new Set(pathBetween(m, 0, 80));
      const traps = placeTraps(m, 0, 80, 2, seededRand(seed));
      expect(traps.length).toBeLessThanOrEqual(6);
      for (const t of traps) {
        expect(route.has(t)).toBe(false);
        expect([N, E, S, W].filter((d) => m.open[t]! & d)).toHaveLength(1);
      }
    }
  });
});

describe("whack-a-mole", () => {
  it("pops only photos not yet bopped this round, never twice in one hole, and finishes", () => {
    const rand = seededRand(9);
    const hit = [false, false, false, false, false];
    let lastHole: number | null = null;
    let goldenUsed = false;
    for (let turn = 0; turn < 400; turn++) {
      const pop = nextPopper({ hit, lastHole, decoys: true, goldenUsed, round: 0 }, 9, rand);
      if (!pop) break;
      expect(pop.hole).not.toBe(lastHole);
      lastHole = pop.hole;
      if (pop.popper.kind === "golden") {
        expect(goldenUsed).toBe(false);
        goldenUsed = true;
      }
      if (pop.popper.kind === "photo") {
        expect(hit[pop.popper.photo]).toBe(false);
        if (turn % 2 === 0) hit[pop.popper.photo] = true;
      }
    }
    expect(hit.every(Boolean)).toBe(true);
    expect(nextPopper({ hit, lastHole, decoys: true, goldenUsed, round: 0 }, 9, rand)).toBeNull();
  });

  it("pops more decoys beside a photo each round, in other holes, and none when decoys are off", () => {
    const rand = seededRand(4);
    const beside = (round: number, decoys = true) => {
      let total = 0;
      for (let i = 0; i < 300; i++) {
        const pop = nextPopper({ hit: [false, false, false], lastHole: 4, decoys, goldenUsed: true, round }, 9, rand)!;
        expect(new Set([4, pop.hole, ...pop.beside]).size).toBe(2 + pop.beside.length);
        if (pop.popper.kind === "coal") expect(pop.beside).toEqual([]);
        total += pop.beside.length;
      }
      return total;
    };
    const counts = [0, 1, 2, 3, 4].map((round) => beside(round));
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(counts[0]).toBeGreaterThan(0);
    expect(beside(4, false)).toBe(0);
  });

  it("scores streaks higher, the golden heart as a bonus, and coal as a loss", () => {
    const photo = { kind: "photo", photo: 0 } as const;
    expect(bopPoints(photo, 0)).toBe(10);
    expect(bopPoints(photo, 3)).toBe(20);
    expect(bopPoints(photo, 12)).toBe(30);
    expect(bopPoints({ kind: "golden" }, 0)).toBe(50);
    expect(bopPoints({ kind: "coal" }, 5)).toBe(-20);
  });
});

describe("tarot", () => {
  it("has a full deck with three readings per card and every theme", () => {
    expect(TAROT_DECK.length).toBeGreaterThanOrEqual(22);
    expect(new Set(TAROT_DECK.map((c) => c.name)).size).toBe(TAROT_DECK.length);
    expect(TAROT_DECK.every((c) => c.readings.length === 3)).toBe(true);
    for (const p of PAIR_ENDINGS) for (const name of p.cards) expect(TAROT_DECK.some((c) => c.name === name), name).toBe(true);
  });

  it("draws different cards, one per position, and reuses the last reading for extra positions", () => {
    const spread = drawSpread(TAROT_DECK, 5, seededRand(2));
    expect(new Set(spread.map((s) => s.card.name)).size).toBe(5);
    expect(readingFor(TAROT_DECK[0]!, 4)).toBe(TAROT_DECK[0]!.readings[2]);
  });

  it("ends on a special pair first, then the leading theme, ties going to destiny", () => {
    const card = (name: string) => TAROT_DECK.find((c) => c.name === name)!;
    expect(spreadEnding([card("The Kiss"), card("The Dove"), card("The Ring")]).theme).toBeNull();
    expect(spreadEnding([card("The Kiss"), card("The Flame"), card("The Dove")])).toEqual({ ending: THEME_ENDINGS.passion, theme: "passion" });
    expect(spreadEnding([card("The Kiss"), card("The Dove"), card("The Key")]).theme).toBe("destiny");
    expect(spreadEnding([card("The Flame"), card("The Dove")], { ...THEME_ENDINGS, comfort: "Mine." }, []).ending).toBe(THEME_ENDINGS.passion);
  });
});

describe("flip book", () => {
  it("reads the video id from every kind of YouTube link, and nothing else", () => {
    const id = "M7lc1UVf-VE";
    for (const url of [
      `https://www.youtube.com/watch?v=${id}`,
      `https://youtube.com/watch?v=${id}&t=30s`,
      `https://m.youtube.com/watch?v=${id}`,
      `https://youtu.be/${id}?si=abc`,
      `https://www.youtube.com/shorts/${id}`,
      `https://music.youtube.com/watch?v=${id}&list=x`,
    ])
      expect(youtubeId(url), url).toBe(id);
    for (const url of ["https://vimeo.com/123", "https://evil.com/watch?v=M7lc1UVf-VE", "javascript:alert(1)", "not a url", "https://youtu.be/short"])
      expect(youtubeId(url), url).toBeNull();
  });

  it("scatters a page the same way every time, inside the page", () => {
    for (let page = 0; page < 24; page++) {
      for (let count = 1; count <= 4; count++) {
        const spots = scrapLayout(page, count);
        expect(spots).toEqual(scrapLayout(page, count));
        expect(spots).toHaveLength(count);
        expect(new Set(spots.map((s) => s.z)).size).toBe(count);
        for (const s of spots) {
          expect(s.x - s.w / 2).toBeGreaterThan(-2);
          expect(s.x + s.w / 2).toBeLessThan(102);
          expect(Math.abs(s.tilt)).toBeLessThanOrEqual(9);
        }
      }
    }
  });
});
