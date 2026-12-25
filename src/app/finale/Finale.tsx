"use client";

import localFont from "next/font/local";
import { createContext, Fragment, useContext, useEffect, useRef, useState, type RefObject } from "react";
import type { UiText } from "@/lib/calendar-view";
import { sceneAudio } from "../scene/audio";
import { Dove } from "../scene/Dove";
import { usePageHidden } from "../scene/hooks";
import { HeartTree } from "../scene/Props";
import type { Box, FinaleScene, Origins, Word } from "./scene";
import { loadMemories, type Memory } from "./memories";
import { finaleSound, startCarol } from "./score";
import { clamp01, DRAWERS, landTime, launchTime, T } from "./timeline";
import styles from "./finale.module.css";

// The true italic of the calendar's display face (the rest of the site loads only the upright).
const script = localFont({
  src: "../../../node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-wght-italic.woff2",
  weight: "400 900",
  style: "italic",
  preload: false,
});

/** What the cabinet behind the show is doing; styled in calendar.module.css. */
export type FinalePhase = "hush" | "tremble" | "gone";

/** Development page only: hold the show at one moment to inspect it. */
export const FinaleHoldContext = createContext<number | null>(null);

type Props = {
  text: UiText;
  reduced: boolean;
  /** The calendar's root element (for the cabinet and its panels). */
  rootRef: RefObject<HTMLElement | null>;
  drawerRefs: RefObject<Map<number, HTMLButtonElement>>;
  doveRef: RefObject<HTMLDivElement | null>;
  onPhase: (phase: FinalePhase) => void;
  /** The ending has been reached (watched or skipped to). */
  onSeen: () => void;
  onReplay: () => void;
  onClose: () => void;
};

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};

/** Sounds at their moments. Anything passed over (by Skip) stays silent. */
const CUES: [number, () => void][] = [
  ...T.beats.map((t): [number, () => void] => [t, finaleSound.heartbeat]),
  ...Array.from({ length: DRAWERS }, (_, i): [number, () => void][] => [
    [T.sealRun + (i / (DRAWERS - 1)) * (T.sealRunEnd - T.sealRun), () => finaleSound.seal(i + 1)],
    [launchTime(i + 1), () => finaleSound.drawer(i + 1)],
    [landTime(i + 1), () => finaleSound.land(i + 1)],
  ]).flat(),
  [T.launch, () => finaleSound.rise(T.shatter - T.launch)],
  [T.shatter, finaleSound.shatter],
  [T.shatter + 0.5, () => finaleSound.storm(T.weave + 1 - T.shatter)],
  ...Array.from({ length: 14 }, (_, i): [number, () => void] => [
    T.climb + (i / 13) * (T.climbEnd - T.climb),
    () => finaleSound.climb(i),
  ]),
  [T.ignite, finaleSound.ignite],
  ...Array.from({ length: DRAWERS }, (_, i): [number, () => void] => [T.doveHome + (i + 1) * 0.045, () => finaleSound.seal(i + 1)]),
];
CUES.sort((a, b) => a[0] - b[0]);

/**
 * The last surprise, once every drawer has been opened. The cabinet's heart
 * starts to beat, its 24 drawers fly out, the empty cabinet breaks into its
 * own lacquer and gold and rebuilds itself as a Christmas tree with the
 * drawers as 24 hearts. The dove, perched all December, finally flies: it
 * carries the last heart to the tip, the tree lights, and the message is
 * written underneath in sparks.
 */
export function Finale({ text, reduced, rootRef, drawerRefs, doveRef, onPhase, onSeen, onReplay, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wordsRef = useRef<HTMLHeadingElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);
  const clock = useRef({ t: 0, skip: false, hidden: false });
  const sceneRef = useRef<FinaleScene | null>(null);
  const [ended, setEnded] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** No WebGL: a drawn tree stands in for the 3D one. */
  const [drawn, setDrawn] = useState(false);
  const [perch, setPerch] = useState<{ x: number; y: number } | null>(null);
  /** Description of the photo in front, for screen readers. */
  const [shown, setShown] = useState("");
  /** The hint goes once anything has been touched. */
  const [touched, setTouched] = useState(false);
  const hidden = usePageHidden();
  const hold = useContext(FinaleHoldContext);

  const handlers = useRef({ onPhase, onSeen });
  useEffect(() => {
    handlers.current = { onPhase, onSeen };
  }, [onPhase, onSeen]);
  useEffect(() => {
    clock.current.hidden = hidden;
  }, [hidden]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    const heading = wordsRef.current;
    if (!canvas || !root || !heading) return;
    const drawers = drawerRefs.current;
    const perched = doveRef.current;
    const state = clock.current;
    state.t = hold ?? (reduced ? T.end : 0);
    state.skip = false;

    let live = true;
    let failed = false;
    let frame = 0;
    let scene: FinaleScene | null = null;
    const memories: [Memory, number][] = [];
    let phase: FinalePhase | null = null;
    let cue = CUES.findIndex(([t]) => t >= state.t);
    if (cue < 0) cue = CUES.length;
    let finished = false;
    let landed = false;
    let stopCarol: (() => void) | null = null;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    const css = getComputedStyle(root);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const box = root.querySelector('[data-part="box"]');
    const origins: Origins = {
      cabinet: box ? boxOf(box) : { left: innerWidth * 0.3, top: innerHeight * 0.2, width: innerWidth * 0.4, height: innerHeight * 0.6 },
      panels: [...root.querySelectorAll('[data-part="panel"]')].map(boxOf),
      drawers: new Map([...drawers].map(([day, el]) => [day, boxOf(el)])),
      dove: perched ? boxOf(perched) : null,
    };

    async function build() {
      const [{ createFinaleScene }] = await Promise.all([import("./scene"), document.fonts.load(`italic 500 60px ${script.style.fontFamily}`)]);
      if (!live || !canvas || !heading) return;
      const style = getComputedStyle(heading);
      const font = `italic ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const pen = document.createElement("canvas").getContext("2d")!;
      pen.font = font;
      const ascent = pen.measureText("M").fontBoundingBoxAscent;
      const words = [...heading.querySelectorAll("span")].map((el): Word => ({ text: el.textContent ?? "", box: boxOf(el), font, ascent }));
      scene?.dispose();
      scene = createFinaleScene({
        canvas,
        origins,
        words,
        palette: {
          surface: token("--cabinet-surface"),
          raised: token("--cabinet-raised"),
          deep: token("--cabinet-deep"),
          trim: token("--trim"),
          high: token("--trim-highlight"),
          numeral: token("--numeral"),
        },
        onFirework: finaleSound.firework,
      });
      sceneRef.current = scene;
      for (const [m, i] of memories) scene.addPhoto(m.image, m.alt, i, 0);
      setPerch(scene.perch());
      if (reduced) scene.render(state.t);
    }
    const rebuild = () =>
      build().catch(() => {
        if (!live) return;
        failed = true;
        setDrawn(true);
      });

    /** The page's own part of the show: seals lighting, drawers leaving, the words sharpening. */
    function follow(t: number) {
      const next: FinalePhase = t < T.launch ? "hush" : t < T.shatter ? "tremble" : "gone";
      if (next !== phase) {
        phase = next;
        handlers.current.onPhase(next);
      }
      if (t < T.shatter + 0.5 || cue === 0) {
        for (const [day, el] of drawers) {
          const lit = t > T.sealRun + ((day - 1) / (DRAWERS - 1)) * (T.sealRunEnd - T.sealRun);
          el.toggleAttribute("data-lit", lit);
          el.toggleAttribute("data-flown", t >= launchTime(day));
        }
        perched?.toggleAttribute("data-flown", t >= T.takeOff);
      }
      const sweep = clamp01((t - T.words - 1.2) / 2);
      heading!.style.setProperty("--sweep", sweep.toFixed(3));
      if (!landed && t >= T.doveHome - 0.12) {
        landed = true;
        stageRef.current?.setAttribute("data-landed", "");
      }
      if (!stopCarol && t >= T.words - 0.1 && hold === null) stopCarol = startCarol();
      if (!finished && t >= T.end) {
        finished = true;
        setEnded(true);
        handlers.current.onSeen();
      }
    }

    let last = performance.now();
    let slow = 0;
    let counted = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const gap = now - last;
      last = now;
      if (state.hidden) return;
      if (hold === null && !reduced) {
        state.t += Math.min(0.05, gap / 1000);
        // The 3D scene is needed from here on; wait for it if the network is slow.
        if (!scene && !failed) state.t = Math.min(state.t, T.launch - 0.1);
        if (state.skip) {
          state.skip = false;
          if (state.t < T.end && (scene || failed)) {
            state.t = T.end;
            cue = CUES.length;
          }
        }
        while (cue < CUES.length && CUES[cue]![0] <= state.t) CUES[cue++]![1]();
        // Keep the show smooth on slower phones.
        if (scene) {
          slow += gap;
          if (++counted === 50) {
            if (slow / counted > 25) scene.soften();
            slow = counted = 0;
          }
        }
      }
      follow(state.t);
      if (!reduced) scene?.render(state.t);
    };

    sceneAudio.setYielded(true);
    void rebuild();
    void loadMemories([...drawers.keys()].sort((a, b) => a - b), innerWidth < 700 ? 9 : 14, () => live, (m, i) => {
      memories.push([m, i]);
      // With the clock standing still, a photo is simply there.
      scene?.addPhoto(m.image, m.alt, i, reduced || hold !== null ? 0 : state.t);
      if (reduced) scene?.render(state.t);
    });
    frame = requestAnimationFrame(tick);

    const size = { w: innerWidth, h: innerHeight };
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (size.w === innerWidth && size.h === innerHeight) return;
        size.w = innerWidth;
        size.h = innerHeight;
        void rebuild();
      }, 200);
    };
    window.addEventListener("resize", onResize);

    return () => {
      live = false;
      cancelAnimationFrame(frame);
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      stopCarol?.();
      sceneAudio.setYielded(false);
      scene?.dispose();
      memories.forEach(([m]) => m.image.close());
      sceneRef.current = null;
      for (const el of drawers.values()) {
        el.removeAttribute("data-lit");
        el.removeAttribute("data-flown");
      }
      perched?.removeAttribute("data-flown");
    };
  }, [rootRef, drawerRefs, doveRef, reduced, hold]);

  // Focus belongs to the show while it plays, then to its two choices.
  useEffect(() => {
    (ended ? againRef.current : stageRef.current)?.focus({ preventScroll: true });
  }, [ended]);

  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(onClose, reduced ? 0 : 650);
  };

  // Drag turns the tree; a tap rings a heart or sends up a firework.
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  return (
    <>
      <div className={styles.veil} data-leaving={leaving || undefined} aria-hidden="true" />
      <div
        ref={stageRef}
        className={styles.show}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-label={ended ? text.finaleMessage : text.finaleOpen}
        data-testid="finale"
        data-ended={ended || undefined}
        data-leaving={leaving || undefined}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            if (ended) leave();
            else clock.current.skip = true;
          } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            sceneRef.current?.turn(e.key === "ArrowLeft" ? -0.25 : 0.25);
          } else if (e.key === "Tab" && ended) {
            // Two buttons: keep Tab between them while the page behind is inert.
            const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
            const edge = e.shiftKey ? buttons[0] : buttons.at(-1);
            if (document.activeElement === edge) {
              e.preventDefault();
              (e.shiftKey ? buttons.at(-1) : buttons[0])?.focus();
            }
          }
        }}
      >
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          aria-hidden="true"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY, moved: false };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse") sceneRef.current?.look(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
            const d = drag.current;
            if (ended && !d) e.currentTarget.toggleAttribute("data-over", sceneRef.current?.over(e.clientX, e.clientY) ?? false);
            if (!d) return;
            if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
            d.moved = true;
            sceneRef.current?.turn((e.clientX - d.x) * 0.008);
            d.x = e.clientX;
            d.y = e.clientY;
          }}
          onPointerUp={(e) => {
            const d = drag.current;
            drag.current = null;
            if (!d || d.moved || !ended || reduced) return;
            const touch = sceneRef.current?.tap(e.clientX, e.clientY, clock.current.t);
            if (!touch) return;
            setTouched(true);
            setShown(touch.kind === "photo" ? touch.alt : "");
            if (touch.kind === "heart") finaleSound.ring(touch.day);
            else if (touch.kind === "sky") finaleSound.firework();
            else sceneAudio.play(touch.kind === "photo" ? "chime" : "close");
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        />

        {drawn && <HeartTree className={styles.drawnTree} />}

        {perch && !drawn && (
          <div className={styles.dove} style={{ left: perch.x, top: perch.y }}>
            <Dove look={null} />
          </div>
        )}

        <div className={styles.foot}>
          <h2 ref={wordsRef} className={`${styles.words} ${script.className}`} aria-hidden={!ended}>
            {text.finaleMessage.split(/\s+/).map((w, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                <span>{w}</span>
              </Fragment>
            ))}
          </h2>
          <div className={styles.choices}>
            {ended && (
              <>
                <button ref={againRef} type="button" className={styles.choice} onClick={onReplay}>
                  {text.finaleReplay}
                </button>
                <button type="button" className={styles.choice} onClick={leave}>
                  {text.backToCalendar}
                </button>
              </>
            )}
          </div>
        </div>

        {ended && !drawn && !reduced && (
          <p className={styles.hint} data-gone={touched || undefined}>
            {text.finaleHint}
          </p>
        )}
        <p className={styles.spoken} role="status">
          {shown}
        </p>

        {!ended && (
          <button type="button" className={styles.skip} onClick={() => (clock.current.skip = true)}>
            {text.finaleSkip}
          </button>
        )}
      </div>
    </>
  );
}
