"use client";

import { useEffect, useRef, useState } from "react";
import { fillText } from "@/lib/calendar-view";
import { sliceAt, spinTarget, suspenseStops } from "@/lib/games/extra-logic-more";
import { heartPath } from "../../scene/heart";
import shared from "../games/games.module.css";
import type { ExtraGameProps } from "./ExtraGameHost";
import styles from "./spin-wheel.module.css";

const R = 140;
const SPIN_MS = 4600;
const SPIN_REDUCED_MS = 700;
/** A suspenseful spin: slowing to the brink, creeping to the edge, then tipping over. */
const SUSPENSE_MS = [5400, 1100, 1500] as const;
const SUSPENSE_TOTAL_MS = SUSPENSE_MS[0] + SUSPENSE_MS[1] + SUSPENSE_MS[2];
const FADE_MS = 520;
const FADE_AFTER_MS = 1300;
const STUDS = 24;

type Phase = "ready" | "spinning" | "landed" | "fading" | "done";

/**
 * Where each slice sits around the wheel. Real slices (0 … count − 1) go evens then odds, so the
 * landing order hops about; decoys (count onwards) are spread evenly between them.
 */
function wheelOrder(count: number, decoys: number): number[] {
  const all = [...Array(count).keys()];
  const real = [...all.filter((k) => k % 2 === 0), ...all.filter((k) => k % 2 === 1)];
  const placed = [
    ...real.map((id, i) => ({ id, at: (i + 0.5) / count })),
    ...Array.from({ length: decoys }, (_, k) => ({ id: count + k, at: (k + 1) / (decoys + 1) })),
  ];
  return placed.sort((a, b) => a.at - b.at).map((p) => p.id);
}

/** Three alternating colours; with one slice over a multiple of three, the last takes the middle colour so neighbours differ. */
const tone = (pos: number, count: number) => (count % 3 === 1 && pos === count - 1 && count > 1 ? 1 : pos % 3);

/** Where the last slice's middle stops under the pointer, so its label can be written upright there. */
const LAST_ANGLE = (360 - (spinTarget(0, 0, 1, 0) % 360)) % 360;

const point = (deg: number, r: number) => {
  const t = (deg * Math.PI) / 180;
  return `${(r * Math.sin(t)).toFixed(2)} ${(-r * Math.cos(t)).toFixed(2)}`;
};

function slicePath(a0: number, a1: number): string {
  if (a1 - a0 >= 359.99) return `M0 ${-R} A ${R} ${R} 0 1 1 0 ${R} A ${R} ${R} 0 1 1 0 ${-R} Z`;
  return `M0 0 L${point(a0, R)} A ${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${point(a1, R)} Z`;
}

/** A long label splits into two lines at the space nearest its middle. */
function labelLines(label: string): string[] {
  if (label.length <= 12) return [label];
  const spaces = [...label.matchAll(/ /g)].map((m) => m.index);
  if (!spaces.length) return [label];
  const mid = label.length / 2;
  const at = spaces.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
  return [label.slice(0, at), label.slice(at + 1)];
}

/**
 * Spin the wheel: it looks random, but lands on the slices in the order written; each is then removed.
 * Decoys fill the wheel but never win. With `suspense`, it nearly stops on the slice before.
 */
export function SpinWheel({ config, text, reduced, setHint, onComplete }: ExtraGameProps<"spin-wheel">) {
  const total = config.slices.length;
  const all = total + config.decoys.length;
  const labelOf = (id: number) => (id < total ? config.slices[id]!.label : (config.decoys[id - total] ?? ""));
  const [order] = useState(() => wheelOrder(total, config.decoys.length));
  const [left, setLeft] = useState<number[]>(order); // slices still on the wheel, in wheel order
  const [rotation, setRotation] = useState(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [landed, setLanded] = useState<number | null>(null); // the slice that last won
  const [fade, setFade] = useState(0); // 0 → 1 while the won slice shrinks away
  const realLeft = left.filter((id) => id < total).length;
  const wheelRef = useRef<SVGGElement>(null);
  const pointerRef = useRef<SVGGElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const frame = useRef(0);
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      cancelAnimationFrame(frame.current);
    },
    [],
  );

  useEffect(() => setHint(null), [setHint]);
  useEffect(() => {
    if (phase !== "done") return;
    const id = setTimeout(onComplete, 1600);
    return () => clearTimeout(id);
  }, [phase, onComplete]);

  // Slice angles: each slice left is one share, the shrinking one less.
  const weights = left.map((s) => (phase === "fading" && s === landed ? 1 - fade : 1));
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const arcs: { slice: number; a0: number; a1: number; weight: number }[] = [];
  let at = 0;
  left.forEach((slice, i) => {
    const span = ((weights[i] ?? 1) / sum) * 360;
    arcs.push({ slice, a0: at, a1: at + span, weight: weights[i] ?? 1 });
    at += span;
  });

  function spin() {
    if (phase !== "ready") return;
    const next = left.indexOf(total - realLeft); // real slices land in the order written
    const suspense = config.suspense && !reduced && left.length > 1;
    const stops = suspense ? suspenseStops(rotation, next, left.length) : null;
    const target = stops ? stops.target : spinTarget(rotation, next, left.length, reduced ? 0 : 5);
    if (stops) {
      const turn = (deg: number) => `rotate(${deg}deg)`;
      wheelRef.current?.animate(
        [
          { transform: turn(rotation), easing: "cubic-bezier(0.12, 0.62, 0.12, 1)" },
          { transform: turn(stops.brink), offset: SUSPENSE_MS[0] / SUSPENSE_TOTAL_MS, easing: "linear" },
          { transform: turn(stops.edge), offset: (SUSPENSE_MS[0] + SUSPENSE_MS[1]) / SUSPENSE_TOTAL_MS, easing: "ease-in-out" },
          { transform: turn(target) },
        ],
        { duration: SUSPENSE_TOTAL_MS },
      );
    }
    setRotation(target);
    setPhase("spinning");
    setLanded(null);
    if (!reduced) tick(left.length);
    timers.current.push(setTimeout(() => land(target, left[next]!), reduced ? SPIN_REDUCED_MS : stops ? SUSPENSE_TOTAL_MS : SPIN_MS));
  }

  /** Nudge the pointer each time a slice edge passes under it. */
  function tick(count: number) {
    let last = -1;
    const step = () => {
      const el = wheelRef.current;
      if (!el) return;
      const m = new DOMMatrix(getComputedStyle(el).transform);
      const now = sliceAt((Math.atan2(m.b, m.a) * 180) / Math.PI, count);
      if (last !== -1 && now !== last) {
        pointerRef.current?.animate([{ rotate: "-16deg" }, { rotate: "0deg" }], { duration: 140, easing: "ease-out" });
      }
      last = now;
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  function land(at: number, slice: number) {
    cancelAnimationFrame(frame.current);
    setLanded(slice);
    if (realLeft === 1) return setPhase("done");
    setPhase("landed");
    timers.current.push(setTimeout(() => shrink(at, slice), FADE_AFTER_MS));
  }

  /** The won slice narrows to nothing while the wheel turns to keep its middle under the pointer. */
  function shrink(start: number, slice: number) {
    const rest = left.filter((s) => s !== slice);
    const index = left.indexOf(slice);
    const middle = (w: number) => {
      const share = 360 / (left.length - 1 + w);
      return (index + w / 2) * share;
    };
    const c0 = middle(1);
    const finish = () => {
      setLeft(rest);
      setFade(0);
      setRotation(start + c0 - middle(0));
      setPhase("ready");
    };
    if (reduced) return finish();
    setPhase("fading");
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / FADE_MS);
      const eased = 1 - (1 - t) ** 3;
      setFade(eased);
      setRotation(start + c0 - middle(1 - eased));
      if (t < 1) frame.current = requestAnimationFrame(step);
      else finish();
    };
    frame.current = requestAnimationFrame(step);
  }

  const won = landed === null ? undefined : config.slices[landed];
  const finished = phase === "done";

  return (
    <div className={styles.spinWheel}>
      {total > 1 && <p className={styles.left}>{fillText(text.wheelLeft, { left: left.length })}</p>}

      <div className={styles.stage} data-finished={finished || undefined}>
        <svg viewBox="-160 -170 320 330" className={styles.wheel} aria-hidden="true">
          <circle r={R + 14} className={styles.rim} />
          {Array.from({ length: STUDS }, (_, i) => (
            <circle
              key={i}
              cx={(R + 7) * Math.sin((i * 2 * Math.PI) / STUDS)}
              cy={-(R + 7) * Math.cos((i * 2 * Math.PI) / STUDS)}
              r="2.6"
              className={styles.stud}
              style={{ animationDelay: `${(i % 4) * -0.4}s` }}
            />
          ))}
          <g
            ref={wheelRef}
            className={styles.turning}
            data-spinning={phase === "spinning" || undefined}
            style={{
              transform: `rotate(${rotation}deg)`,
              transitionDuration: phase === "spinning" && (reduced || !config.suspense) ? `${reduced ? SPIN_REDUCED_MS : SPIN_MS}ms` : "0ms",
            }}
          >
            {arcs.map(({ slice, a0, a1, weight }) => {
              const single = arcs.length === 1;
              const mid = (a0 + a1) / 2;
              const label = labelOf(slice);
              const lines = labelLines(label);
              const size = Math.min(14, 150 / Math.max(...lines.map((l) => l.length)));
              return (
                <g
                  key={slice}
                  data-slice={slice}
                  data-won={(slice === landed && phase !== "spinning") || undefined}
                  className={styles.slice}
                  data-tone={tone(order.indexOf(slice), all)}
                  data-decoy={slice >= total || undefined}
                >
                  <path d={slicePath(a0, a1)} className={styles.sliceShape} />
                  <text
                    transform={single ? `rotate(${LAST_ANGLE})` : `rotate(${mid - 90})`}
                    y={single ? -R * 0.55 : undefined}
                    className={styles.label}
                    style={{ fontSize: size, opacity: weight }}
                    textAnchor={single ? "middle" : "end"}
                  >
                    {lines.map((l, i) => (
                      <tspan
                        key={i}
                        x={single ? 0 : R - 14}
                        dy={i === 0 ? (lines.length === 1 ? size * 0.35 : -size * 0.15) : size * 1.05}
                      >
                        {l}
                      </tspan>
                    ))}
                  </text>
                </g>
              );
            })}
          </g>
          <circle r="26" className={styles.hub} />
          <path d={heartPath(0, 1, 28)} className={styles.hubHeart} />
          {/* The pointer: a gold heart at the top, tipped down onto the wheel. */}
          <g transform={`translate(0 ${-R - 6})`}>
            <g ref={pointerRef} className={styles.pointer}>
              <path d={heartPath(0, -6, 34)} />
            </g>
          </g>
        </svg>
        {finished && (
          <div className={styles.burst} aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => (
              <svg
                key={i}
                viewBox="0 0 20 20"
                style={{ ["--a" as string]: `${i * 36}deg`, ["--d" as string]: `${(i % 3) * 90}ms` }}
              >
                <path d={heartPath(10, 10, 18)} />
              </svg>
            ))}
          </div>
        )}
      </div>

      <div className={styles.result} aria-live="polite" data-testid="wheel-result">
        {won && phase !== "spinning" && (
          <div key={landed} className={styles.card} data-final={finished || undefined}>
            <p className={styles.cardLabel}>{fillText(text.wheelLanded, { label: won.label })}</p>
            <p className={styles.cardText}>{won.result}</p>
          </div>
        )}
      </div>

      {!finished && (
        <div className={shared.bar}>
          <button type="button" className={shared.primary} onClick={spin} disabled={phase !== "ready"} data-testid="wheel-spin">
            {phase === "spinning" ? text.wheelSpinning : text.wheelSpin}
          </button>
        </div>
      )}
    </div>
  );
}
