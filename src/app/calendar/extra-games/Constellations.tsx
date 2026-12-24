"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { fillText } from "@/lib/calendar-view";
import type { ConstellationShape } from "@/lib/contracts/extra-games-new";
import { BOX, SKY, edgeKey, layoutSky, pickOne, type Sky } from "@/lib/games/extra-logic-new";
import { GameProgress } from "../games/GameHost";
import shared from "../games/games.module.css";
import type { ExtraGameProps } from "./ExtraGameHost";
import styles from "./constellations.module.css";

const NAMES: Record<ConstellationShape, string> = {
  heart: "The Heart",
  ring: "The Ring",
  key: "The Key",
  dove: "The Dove",
  crown: "The Crown",
  cup: "The Two-Sugar Mug",
  house: "Our House",
  arrow: "Cupid's Arrow",
  duck: "Ducky Major",
};

const WRONG = [
  "Those two stars aren't speaking to each other.",
  "That line goes nowhere. Like my diet.",
  "Wrong pair. Those stars are just friends.",
  "Nope. The sky disapproves.",
  "Not a constellation. A scribble, maybe.",
];

const HIT = 25;

/** The rubber duck that lights up behind its finished stars, drawn in the shape's unit square (×100). */
function DuckArt({ turn }: { turn: number }) {
  return (
    <g
      transform={`translate(${SKY / 2} ${SKY / 2}) rotate(${(turn * 180) / Math.PI}) scale(${BOX / 100}) translate(-50 -50)`}
      aria-hidden="true"
      data-testid="stars-art"
    >
      <g className={styles.art}>
        <path
          d="M0 46 C3 72 14 94 30 94 L74 94 C90 94 99 80 95 66 C92 54 82 50 72 44 C80 37 82 28 76 20 C73 6 68 0 62 0 C50 -2 40 4 38 12 C34 22 36 32 40 40 C30 50 12 54 0 46 Z"
          fill="#f6c945"
        />
        <path d="M26 62 C36 55 54 58 62 66 C58 82 34 84 26 62 Z" fill="#e0a92c" />
        <path d="M76 20 Q90 20 100 28 Q90 42 72 44 Q80 32 76 20 Z" fill="#ec7a34" />
        <circle cx="62" cy="17" r="4" fill="#2a1c06" />
        <circle cx="63.4" cy="15.6" r="1.3" fill="#fff" />
      </g>
    </g>
  );
}

/**
 * Connect our stars: draw lines from star to star (tap two, or drag from one
 * to the other) to trace each built-in constellation, one at a time, among
 * loose filler stars. When every line is drawn, it glows and its message is
 * revealed. A line that doesn't belong gets a funny line.
 */
export function Constellations({ config, text, reduced, setHint, mistake, onComplete }: ExtraGameProps<"constellations">) {
  const list = config.constellations;
  const [skies] = useState<Sky[]>(() => list.map((c) => layoutSky(c.shape, config.fillers)));
  const [index, setIndex] = useState(0);
  const [drawn, setDrawn] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; x: number; y: number } | null>(null);
  const [wrongLine, setWrongLine] = useState<{ a: number; b: number; n: number } | null>(null);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [peek, setPeek] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const sky = skies[index]!;
  const complete = sky.edges.every(([a, b]) => drawn.has(edgeKey(a, b)));
  const finished = revealed.length === list.length;

  useEffect(() => {
    setHint(complete ? null : () => setPeek(true));
  }, [complete, setHint]);
  useEffect(() => {
    if (!peek) return;
    const id = setTimeout(() => setPeek(false), 1600);
    return () => clearTimeout(id);
  }, [peek]);
  useEffect(() => {
    if (!finished) return;
    const id = setTimeout(onComplete, reduced ? 800 : 2200);
    return () => clearTimeout(id);
  }, [finished, reduced, onComplete]);
  useEffect(() => {
    if (!wrongLine) return;
    const id = setTimeout(() => setWrongLine(null), 700);
    return () => clearTimeout(id);
  }, [wrongLine]);

  /** Draws a line if it belongs; returns whether drawing may go on from `b`. */
  function connect(a: number, b: number): boolean {
    if (a === b || complete) return false;
    const key = edgeKey(a, b);
    if (drawn.has(key)) return true;
    if (sky.edges.some(([x, y]) => edgeKey(x, y) === key)) {
      const next = new Set(drawn).add(key);
      setDrawn(next);
      if (sky.edges.every(([x, y]) => next.has(edgeKey(x, y)))) {
        setRevealed((r) => [...r, index]);
        requestAnimationFrame(() => nextRef.current?.focus({ preventScroll: true }));
        return false;
      }
      return true;
    }
    setWrongLine((w) => ({ a, b, n: (w?.n ?? 0) + 1 }));
    mistake(pickOne(WRONG));
    return true;
  }

  function choose(star: number) {
    if (complete) return;
    if (selected === null) setSelected(star);
    else if (selected === star) setSelected(null);
    else {
      // Keep drawing from the star just reached.
      setSelected(connect(selected, star) ? star : null);
    }
  }

  const toSky = (e: PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * SKY, y: ((e.clientY - r.top) / r.height) * SKY };
  };
  const starAt = (x: number, y: number) => sky.stars.findIndex((s) => Math.hypot(s.x - x, s.y - y) <= HIT);

  function down(e: PointerEvent) {
    if (complete) return;
    const p = toSky(e);
    const star = starAt(p.x, p.y);
    if (star < 0) return;
    e.preventDefault();
    svgRef.current?.setPointerCapture?.(e.pointerId);
    setDrag({ from: star, ...p });
  }
  function move(e: PointerEvent) {
    if (drag) setDrag({ ...drag, ...toSky(e) });
  }
  function up(e: PointerEvent) {
    if (!drag) return;
    const p = toSky(e);
    const star = starAt(p.x, p.y);
    const from = drag.from;
    setDrag(null);
    if (star < 0) return;
    if (star === from) choose(star);
    else {
      setSelected(connect(from, star) ? star : null);
    }
  }

  function next() {
    setIndex((i) => i + 1);
    setDrawn(new Set());
    setSelected(null);
    requestAnimationFrame(() => svgRef.current?.querySelector<SVGGElement>("[data-star]")?.focus());
  }

  const current = list[index]!;
  const name = current.name ?? NAMES[current.shape];

  return (
    <div className={styles.stars}>
      <GameProgress template={text.starsProgress} values={{ n: index + 1, total: list.length }} />
      <svg
        ref={svgRef}
        viewBox={`0 0 ${SKY} ${SKY}`}
        className={styles.sky}
        data-complete={complete || undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => setDrag(null)}
        data-testid="stars-sky"
      >
        <rect width={SKY} height={SKY} rx="16" className={styles.night} />
        {Array.from({ length: 50 }, (_, i) => (
          <circle key={i} cx={(i * 61 + 7) % SKY} cy={(i * 97 + 31) % SKY} r={i % 4 ? 0.6 : 1} className={styles.dust} />
        ))}

        {complete && list[index]!.shape === "duck" && <DuckArt turn={sky.turn} />}
        {peek &&
          sky.edges.map(([a, b]) => (
            <line key={`p${a}-${b}`} x1={sky.stars[a]!.x} y1={sky.stars[a]!.y} x2={sky.stars[b]!.x} y2={sky.stars[b]!.y} className={styles.peek} data-peek />
          ))}
        {sky.edges
          .filter(([a, b]) => drawn.has(edgeKey(a, b)))
          .map(([a, b]) => (
            <line key={`${a}-${b}`} x1={sky.stars[a]!.x} y1={sky.stars[a]!.y} x2={sky.stars[b]!.x} y2={sky.stars[b]!.y} className={styles.line} data-testid="stars-line" />
          ))}
        {wrongLine && (
          <line
            key={wrongLine.n}
            x1={sky.stars[wrongLine.a]!.x}
            y1={sky.stars[wrongLine.a]!.y}
            x2={sky.stars[wrongLine.b]!.x}
            y2={sky.stars[wrongLine.b]!.y}
            className={styles.wrong}
          />
        )}
        {drag && (
          <line x1={sky.stars[drag.from]!.x} y1={sky.stars[drag.from]!.y} x2={drag.x} y2={drag.y} className={styles.rubber} />
        )}

        {sky.stars.map((s, i) => (
          <g
            key={i}
            role="button"
            tabIndex={complete ? -1 : 0}
            aria-label={`${fillText(text.starsStar, { n: i + 1 })}${selected === i ? `, ${text.starsSelected}` : ""}`}
            aria-pressed={selected === i}
            transform={`translate(${s.x} ${s.y})`}
            className={styles.star}
            data-star={i}
            data-selected={selected === i || undefined}
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              choose(i);
            }}
          >
            <circle r={HIT} className={styles.hit} />
            <circle r="7" className={styles.halo} />
            <circle r="3.2" className={styles.dot} />
          </g>
        ))}
      </svg>

      {revealed.includes(index) ? (
        <div className={styles.reveal} data-testid="stars-reveal">
          <p className={styles.name}>{fillText(text.starsDone, { name })}</p>
          <p className={styles.message}>{current.message}</p>
          {index + 1 < list.length && (
            <button ref={nextRef} type="button" className={shared.primary} onClick={next} data-testid="stars-next">
              {fillText(text.starsProgress, { n: index + 2, total: list.length })}
            </button>
          )}
        </div>
      ) : (
        <p className={styles.tip} data-testid="stars-count">
          {sky.edges.filter(([a, b]) => drawn.has(edgeKey(a, b))).length} / {sky.edges.length} ✦
        </p>
      )}
    </div>
  );
}
