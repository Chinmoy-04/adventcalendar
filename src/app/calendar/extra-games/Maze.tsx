"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { CLASSIC_MAZE_SIZES, MAZE_SIZES, type MazeObject } from "@/lib/contracts/extra-games-new";
import {
  DIRECTIONS,
  MAZE_BLOCKERS,
  MAZE_OBJECT_INFO,
  MAZE_TRAPS,
  buildMaze,
  canMove,
  flipFrom,
  mazeRows,
  placeTraps,
  reshuffleFrom,
} from "@/lib/games/extra-logic-new";
import { heartPath } from "../../scene/heart";
import shared from "../games/games.module.css";
import type { ExtraGameProps } from "./ExtraGameHost";
import styles from "./maze.module.css";

const CELL = 30;
/** Radius of a picture token for the start or end. */
const TOKEN = 13;

/** Your own picture for the start or end: a round photo with a gold rim. */
function Token({ url, clipId }: { url: string | null; clipId: string }) {
  return (
    <>
      <circle r={TOKEN + 1} className={styles.tokenRim} />
      {url && <image href={url} x={-TOKEN} y={-TOKEN} width={TOKEN * 2} height={TOKEN * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clipId})`} />}
    </>
  );
}

/** Your own picture for the end, shown whole (a drawing or a cut-out), a little bigger than a square. */
function EndPicture({ url }: { url: string | null }) {
  const size = CELL * 1.7;
  return url ? <image href={url} x={-size / 2} y={-size / 2} width={size} height={size} preserveAspectRatio="xMidYMid meet" className={styles.endPicture} /> : null;
}

/** Cells across the window that follows you round a big classic maze. */
const VIEW = 11;
type Dir = keyof typeof DIRECTIONS;

/**
 * What blocks the finale's doors, in MAZE_BLOCKERS order, on a 24 × 24 box
 * centred on 0,0. Each has a tiny mark at the same spot (2, -7): a dot on the
 * solid ones, a heart on the one that gives way. That is the only tell.
 */
function BlockerArt({ kind, tell }: { kind: number; tell: boolean }) {
  const mark = tell ? <path d={heartPath(6, -6, 3.4)} className={styles.tell} /> : <circle cx="6" cy="-6.6" r="1" className={styles.tell} />;
  const art = [
    <g key="gifts">
      <rect x="-11" y="-1" width="12" height="10" rx="1" className={styles.giftBox} />
      <rect x="0" y="-4" width="11" height="13" rx="1" className={styles.giftAlt} />
      <rect x="-7" y="-11" width="11" height="10" rx="1" className={styles.giftBox} />
      <path d="M-5 -1 V9 M5.5 -4 V9 M-1.5 -11 V-1 M-11 4 H1 M0 2 H11" className={styles.ribbon} />
    </g>,
    <g key="drift">
      <path d="M-12 10 C -12 0 -6 -4 -2 -2 C 0 -10 10 -9 11 -1 C 13 2 13 7 12 10 Z" className={styles.snow} />
      <path d="M-6 3 C -3 1 0 2 2 4 M3 -3 C 6 -4 8 -2 9 0" className={styles.drift} />
    </g>,
    <g key="cat">
      <path d="M-12 9 C -12 0 -4 -4 4 -3 C 10 -2 12 3 12 9 Z" className={styles.dark} />
      <path d="M4 -3 L6 -8 L8 -3 M8 -3 L11 -7 L11 -1" className={styles.dark} />
      <path d="M5 1 Q 6.5 2.2 8 1 M9 1 Q 10.2 2.2 11 1" className={styles.stroke} />
      <path d="M-12 7 C -15 4 -14 0 -11 1" className={styles.stroke} />
    </g>,
    <g key="bricks">
      <rect x="-12" y="-10" width="24" height="20" rx="1" className={styles.brick} />
      <path d="M-12 -3 H12 M-12 4 H12 M-2 -10 V-3 M6 -3 V4 M-6 -3 V4 M2 4 V10 M-8 4 V10" className={styles.mortar} />
      {tell && <path d="M3 -10 L1 -6 L4 -3 L2 1" className={styles.crack} />}
    </g>,
  ][kind];
  return (
    <g>
      {art}
      {mark}
    </g>
  );
}

/** Little original drawings of the gate objects, on a 24 × 24 box centred on 0,0. */
const OBJECT_ART: Record<MazeObject, ReactNode> = {
  cat: (
    <g>
      <path d="M-8 6 C -10 -4 -6 -8 -6 -8 L-3 -4 L3 -4 L6 -8 C 6 -8 10 -4 8 6 Z" className={styles.dark} />
      <circle cx="-3" cy="0" r="1.2" className={styles.eye} />
      <circle cx="3" cy="0" r="1.2" className={styles.eye} />
      <path d="M8 4 C 12 2 12 -4 10 -6" className={styles.stroke} />
    </g>
  ),
  snowman: (
    <g>
      <circle cy="4" r="6.5" className={styles.snow} />
      <circle cy="-5" r="4.5" className={styles.snow} />
      <path d="M-4 -9 L4 -9 L3 -13 L-3 -13 Z" className={styles.dark} />
      <path d="M0 -5 L4 -4" className={styles.carrot} />
    </g>
  ),
  laundry: (
    <g>
      <path d="M-10 8 C -10 -2 -4 -6 0 -6 C 4 -6 10 -2 10 8 Z" className={styles.cloth} />
      <path d="M-6 -2 C -2 0 2 -4 6 -1 M-8 3 C -3 5 3 1 8 4" className={styles.stroke} />
      <path d="M2 -6 L5 -10 L8 -7" className={styles.stroke} />
    </g>
  ),
  puppy: (
    <g>
      <circle r="7" className={styles.tan} />
      <path d="M-7 -3 C -11 -3 -11 5 -8 6 M7 -3 C 11 -3 11 5 8 6" className={styles.ear} />
      <circle cx="-2.5" cy="-1" r="1.1" className={styles.eye} />
      <circle cx="2.5" cy="-1" r="1.1" className={styles.eye} />
      <circle cy="2.5" r="1.6" className={styles.eye} />
    </g>
  ),
  reindeer: (
    <g>
      <path d="M-4 -5 L-8 -11 M-6 -8 L-10 -8 M4 -5 L8 -11 M6 -8 L10 -8" className={styles.stroke} />
      <path d="M-5 -5 C -5 -8 5 -8 5 -5 L3 6 C 2 9 -2 9 -3 6 Z" className={styles.tan} />
      <circle cy="6.5" r="2" fill="#d8323f" />
    </g>
  ),
  mistletoe: (
    <g>
      <path d="M0 -11 L0 -4" className={styles.stroke} />
      <path d="M0 -4 C -8 -8 -11 0 -3 1 Z M0 -4 C 8 -8 11 0 3 1 Z" className={styles.leaf} />
      <circle cx="-1.5" cy="2" r="2" className={styles.berry} />
      <circle cx="2" cy="3" r="2" className={styles.berry} />
    </g>
  ),
  cake: (
    <g>
      <rect x="-9" y="-2" width="18" height="10" rx="1.5" className={styles.tan} />
      <path d="M-9 1 C -6 4 -3 -1 0 2 C 3 5 6 0 9 2" className={styles.icing} />
      <path d="M0 -2 L0 -8" className={styles.stroke} />
      <path d="M0 -8 C -2 -10 0 -12 0 -13 C 1 -11 2 -10 0 -8 Z" fill="#f0a030" />
    </g>
  ),
  gift: (
    <g>
      <rect x="-8" y="-4" width="16" height="12" rx="1" className={styles.giftBox} />
      <path d="M0 -4 L0 8 M-8 1 L8 1" className={styles.ribbon} />
      <path d="M0 -4 C -5 -10 -8 -5 0 -4 C 8 -5 5 -10 0 -4" className={styles.ribbon} />
    </g>
  ),
};

/**
 * Find your way to me: a maze in zones joined by single gates. An object
 * stands in each gate, so it can't be avoided; it says something and changes
 * the rest of the maze (reshuffles, flips, or turns the lights off). Dead
 * ends hide traps with funny lines.
 */
export function Maze({ config, text, reduced, media, setHint, mistake, onComplete }: ExtraGameProps<"maze">) {
  const clipId = useId();
  const classic = config.style === "classic";
  const cols = (classic ? CLASSIC_MAZE_SIZES : MAZE_SIZES)[config.size];
  const rows = mazeRows(cols, config.gates.length, config.finale);
  const [state, setState] = useState(() => {
    const maze = buildMaze(cols, rows, config.gates.length, Math.random, { finale: config.finale ? config.finaleBlockers : 0 });
    const goal = cols * rows - 1;
    return { maze, pos: 0, goal, passed: 0, fogFrom: Infinity as number, traps: placeTraps(maze, 0, goal, config.traps), through: false };
  });
  const [follow, setFollow] = useState(cols > VIEW + 2);
  const [news, setNews] = useState<{ text: string; n: number } | null>(null);
  const [sprung, setSprung] = useState<number[]>([]);
  const [trail, setTrail] = useState<number[]>([0]);
  const boardRef = useRef<SVGSVGElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const { maze, pos, goal, passed, fogFrom, traps, through } = state;
  const finished = pos === goal;

  useEffect(() => setHint(null), [setHint]);
  useEffect(() => {
    if (!finished) return;
    const id = setTimeout(onComplete, reduced ? 800 : 2000);
    return () => clearTimeout(id);
  }, [finished, reduced, onComplete]);

  const say = (t: string) => setNews((n) => ({ text: t, n: (n?.n ?? 0) + 1 }));

  function go(dir: Dir) {
    if (finished) return;
    const next = canMove(maze, pos, DIRECTIONS[dir]);
    if (next === null) return;
    // The finale: every door is blocked but one.
    const door = maze.finale?.doors.find((d) => d.cell === next);
    if (door && next !== maze.finale!.pass) return mistake(MAZE_BLOCKERS[door.blocker]!.blocked);
    if (door && !through) {
      say(MAZE_BLOCKERS[door.blocker]!.pass);
      setState({ ...state, pos: next, through: true });
      setTrail((t) => [...t.slice(-40), next]);
      return;
    }
    let s = { ...state, pos: next };
    setTrail((t) => [...t.slice(-40), next]);

    // A gate: its object speaks, then changes the maze beyond it.
    const gate = maze.gates[passed];
    if (gate === next) {
      const g = config.gates[passed]!;
      const info = MAZE_OBJECT_INFO[g.object];
      const effect = g.effect ?? info.effect;
      const zone = passed + 1;
      say(g.line ?? info.line);
      if (effect === "shuffle") {
        const m = reshuffleFrom(maze, zone);
        s = { ...s, maze: m, traps: [...traps.filter((t) => t < m.zones[zone]![0] * cols), ...placeTraps(m, next, goal, config.traps, Math.random, zone)] };
      } else if (effect === "flip") {
        const { maze: m, move } = flipFrom(maze, zone);
        s = { ...s, maze: m, pos: move(next), goal: move(goal), traps: traps.map(move) };
        setTrail([move(next)]);
      } else {
        s = { ...s, fogFrom: Math.min(fogFrom, maze.zones[zone]![0]) };
      }
      s.passed = passed + 1;
    }

    // A trap, hidden in a dead end.
    if (s.traps.includes(s.pos)) {
      const trap = MAZE_TRAPS[sprung.length % MAZE_TRAPS.length]!;
      s.traps = s.traps.filter((t) => t !== s.pos);
      setSprung((x) => [...x, s.pos]);
      mistake(trap.line);
    }
    setState(s);
  }

  function onKey(e: KeyboardEvent) {
    const dir = ({ ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" } as const)[e.key as "ArrowUp"];
    if (!dir) return;
    e.preventDefault();
    go(dir);
  }

  function down(e: PointerEvent) {
    swipe.current = { x: e.clientX, y: e.clientY };
  }
  function up(e: PointerEvent) {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  }

  const at = (cell: number) => ({ x: (cell % cols) * CELL, y: Math.floor(cell / cols) * CELL });
  const [pr, pc] = [Math.floor(pos / cols), pos % cols];
  const fogged = (cell: number) => {
    const r = Math.floor(cell / cols);
    return r >= fogFrom && Math.max(Math.abs(r - pr), Math.abs((cell % cols) - pc)) > 1;
  };

  const walls: string[] = [];
  maze.open.forEach((bits, cell) => {
    const { x, y } = at(cell);
    if (!(bits & DIRECTIONS.up)) walls.push(`M${x} ${y}h${CELL}`);
    if (!(bits & DIRECTIONS.left)) walls.push(`M${x} ${y}v${CELL}`);
    if (cell % cols === cols - 1) walls.push(`M${x + CELL} ${y}v${CELL}`);
    if (Math.floor(cell / cols) === rows - 1) walls.push(`M${x} ${y + CELL}h${CELL}`);
  });

  const me = at(goal);
  const you = at(pos);
  const finale = maze.finale;
  const blocked = finale ? finale.doors.filter((d) => d.cell !== finale.pass).map((d) => d.cell) : [];
  // A big classic maze shows a window that follows you, unless you ask to see the whole of it.
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max - VIEW, v));
  const view =
    follow
      ? [clamp((pos % cols) - (VIEW >> 1), cols) * CELL - 4, clamp(Math.floor(pos / cols) - (VIEW >> 1), rows) * CELL - 4, VIEW * CELL + 8, VIEW * CELL + 8]
      : [-4, -4, cols * CELL + 8, rows * CELL + 8];

  return (
    <div className={styles.maze}>
      <svg
        ref={boardRef}
        viewBox={view.join(" ")}
        className={styles.board}
        data-classic={classic || undefined}
        role="application"
        aria-label={text.mazeBoard}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={down}
        onPointerUp={up}
        data-testid="maze-board"
        data-pos={pos}
        data-goal={goal}
        data-passed={passed}
        data-open={maze.open.join(",")}
        data-blocked={blocked.join(",")}
        data-room={finale?.room.join(",")}
        data-cols={cols}
      >
        <rect x="-4" y="-4" width={cols * CELL + 8} height={rows * CELL + 8} rx="10" className={styles.floor} />
        {finale && (
          <rect
            x={at(Math.min(...finale.room)).x}
            y={at(Math.min(...finale.room)).y}
            width={3 * CELL}
            height={3 * CELL}
            rx="6"
            className={styles.chamber}
          />
        )}
        {trail.map((cell, i) => {
          const p = at(cell);
          return <circle key={`${cell}-${i}`} cx={p.x + CELL / 2} cy={p.y + CELL / 2} r="2.4" className={styles.crumb} />;
        })}
        {sprung.map((cell) => {
          const p = at(cell);
          return <path key={cell} d={`M${p.x + 9} ${p.y + 9}l12 12m0 -12l-12 12`} className={styles.sprung} />;
        })}
        <path d={walls.join("")} className={styles.walls} />
        {maze.gates.slice(passed).map((cell, k) => {
          const p = at(cell);
          return (
            <g key={cell} transform={`translate(${p.x + CELL / 2} ${p.y + CELL / 2})`} className={styles.object} data-testid="maze-object">
              {OBJECT_ART[config.gates[passed + k]!.object]}
            </g>
          );
        })}
        {finale?.doors.map((d) => {
          const p = at(d.cell);
          const open = through && d.cell === finale.pass;
          return (
            <g
              key={`door-${d.cell}`}
              transform={`translate(${p.x + CELL / 2} ${p.y + CELL / 2})`}
              className={styles.blocker}
              data-open={open || undefined}
              data-testid="maze-blocker"
            >
              <BlockerArt kind={d.blocker} tell={d.cell === finale.pass} />
            </g>
          );
        })}
        {config.end ? (
          <g transform={`translate(${me.x + CELL / 2} ${me.y + CELL / 2})`} aria-label={config.end.alt}>
            <EndPicture url={media(config.end.file)} />
          </g>
        ) : (
          <g transform={`translate(${me.x + CELL / 2} ${me.y + CELL / 2})`} className={styles.me} aria-label={text.mazeMe}>
            <circle cy="-5" r="4.5" className={styles.meHead} />
            <path d="M-7 11 C -7 2 7 2 7 11 Z" className={styles.meBody} />
            <path d={heartPath(8, -9, 8)} className={styles.meHeart} />
          </g>
        )}
        {maze.open.map((_, cell) =>
          fogged(cell) ? <rect key={`f${cell}`} x={at(cell).x - 0.5} y={at(cell).y - 0.5} width={CELL + 1} height={CELL + 1} className={styles.fog} /> : null,
        )}
        <g transform={`translate(${you.x + CELL / 2} ${you.y + CELL / 2})`} className={styles.you} aria-label={config.start?.alt ?? text.mazeYou}>
          {config.start ? <Token url={media(config.start.file)} clipId={clipId} /> : <path d={heartPath(0, 1, 18)} className={styles.youHeart} />}
        </g>
        <defs>
          <clipPath id={clipId}>
            <circle r={TOKEN} />
          </clipPath>
        </defs>
      </svg>

      {cols > VIEW + 2 && (
        <div className={shared.bar}>
          <button type="button" className={shared.secondary} onClick={() => setFollow((f) => !f)} aria-pressed={!follow} data-testid="maze-whole">
            {follow ? text.mazeWhole : text.mazeFollow}
          </button>
        </div>
      )}

      <div className={styles.pad} role="group" aria-label={text.mazeBoard}>
        <button type="button" className={`${shared.secondary} ${styles.up}`} onClick={() => go("up")} aria-label={text.mazeUp} data-testid="maze-up">
          ▲
        </button>
        <button type="button" className={`${shared.secondary} ${styles.left}`} onClick={() => go("left")} aria-label={text.mazeLeft} data-testid="maze-left">
          ◀
        </button>
        <button type="button" className={`${shared.secondary} ${styles.right}`} onClick={() => go("right")} aria-label={text.mazeRight} data-testid="maze-right">
          ▶
        </button>
        <button type="button" className={`${shared.secondary} ${styles.down}`} onClick={() => go("down")} aria-label={text.mazeDown} data-testid="maze-down">
          ▼
        </button>
      </div>

      <p className={styles.news} aria-live="polite" data-testid="maze-news">
        <span key={news?.n}>{finished ? (config.ending ?? "You found me. You always do.") : news?.text}</span>
      </p>
    </div>
  );
}
