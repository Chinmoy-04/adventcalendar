"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { fillText } from "@/lib/calendar-view";
import { WHACK_SPEEDS } from "@/lib/contracts/extra-games-more";
import { ROUND_PACE, bopPoints, nextPopper, pickOne, scoreRank, type Popper } from "@/lib/games/extra-logic-new";
import { heartPath } from "../../scene/heart";
import { GameProgress } from "../games/GameHost";
import shared from "../games/games.module.css";
import type { ExtraGameProps } from "./ExtraGameHost";
import styles from "./whack-a-mole.module.css";

const HOLES = 9;
const COLS = 3;
const GAP_MS = 380;
const BOP_MS = 600;

/** `ducked`: it went unbopped and is sliding back down, still showing its picture. */
type Up = { hole: number; popper: Popper; bopped: boolean; ducked?: boolean };

const COAL = [
  "That was coal. Straight to the naughty list.",
  "You bopped the coal. The coal is unbothered. You lose a heart.",
  "Coal! Not a face! Look before you bop.",
];

/**
 * Whack-a-mole: your photos pop up from snowy burrows, round after round,
 * each round faster. Bop every photo once a round. Letting one escape, or
 * bopping a lump of coal, costs a heart. Streaks multiply the points; a
 * golden heart, once a round, is a bonus. Each bop floats its points up.
 */
export function WhackAMole({ config, text, reduced, media, setHint, mistake, onComplete }: ExtraGameProps<"whack-a-mole">) {
  const photos = config.photos;
  const rounds = config.rounds;
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [roundHit, setRoundHit] = useState<boolean[]>(() => photos.map(() => false));
  const [found, setFound] = useState<number[]>([]); // photos in the order first bopped
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [ups, setUps] = useState<Up[]>([]); // what the round waits on first, then any decoys beside it
  const [float, setFloat] = useState<{ hole: number; text: string; bad: boolean; n: number } | null>(null);
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const [finished, setFinished] = useState(false);
  const lastHole = useRef<number | null>(null);
  const goldenUsed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const startRef = useRef<HTMLButtonElement>(null);
  const stay = WHACK_SPEEDS[config.speed] * ROUND_PACE[round]! * (reduced ? 2 : 1);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Fetch every picture up front, so none pops up blank.
  const urls = [...photos.map((p) => p.file), ...(config.decoy ? [config.decoy.file] : [])].map(media).filter((url) => url !== null).join("\n");
  useEffect(() => {
    for (const url of urls.split("\n")) if (url) new Image().src = url;
  }, [urls]);

  useEffect(() => setHint(null), [setHint]);
  useEffect(() => {
    if (!finished) return;
    const id = setTimeout(onComplete, 1200);
    return () => clearTimeout(id);
  }, [finished, onComplete]);

  const say = (line: string) => setToast((t) => ({ text: line, n: (t?.n ?? 0) + 1 }));

  const floatUp = (hole: number, line: string, bad = false) => setFloat((f) => ({ hole, text: line, bad, n: (f?.n ?? 0) + 1 }));

  const duck = () => setUps((all) => all.map((u) => (u.bopped ? u : { ...u, ducked: true })));

  /** Pop the next thing after a short pause; if it isn't bopped in time it ducks back down. */
  function schedule(hits: readonly boolean[], pause: number) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const pop = nextPopper({ hit: hits, lastHole: lastHole.current, decoys: config.decoys, goldenUsed: goldenUsed.current, round }, HOLES);
      if (!pop) return setUps([]);
      lastHole.current = pop.hole;
      if (pop.popper.kind === "golden") goldenUsed.current = true;
      setUps([
        { hole: pop.hole, popper: pop.popper, bopped: false },
        ...pop.beside.map((hole): Up => ({ hole, popper: { kind: "coal" }, bopped: false })),
      ]);
      timer.current = setTimeout(() => {
        duck();
        if (pop.popper.kind === "photo") {
          setStreak(0);
          floatUp(pop.hole, text.whackMissed, true);
          mistake(""); // a heart, without a line
        }
        schedule(hits, GAP_MS);
      }, stay);
    }, pause);
  }

  function start() {
    const hits = photos.map(() => false);
    setRoundHit(hits);
    goldenUsed.current = false;
    setPlaying(true);
    schedule(hits, 400);
    requestAnimationFrame(() => refs.current[4]?.focus());
  }

  function bop(hole: number) {
    const up = ups.find((u) => u.hole === hole);
    if (!up || up.bopped || up.ducked) return; // a miss: nothing happens
    const popper = up.popper;
    setUps((all) => all.map((u) => (u.hole === hole ? { ...u, bopped: true } : u)));
    let hits = roundHit;
    const points = bopPoints(popper, streak);
    floatUp(hole, points < 0 ? `−${-points}` : `+${points}`, points < 0);
    if (popper.kind === "coal") {
      setStreak(0);
      setScore((s) => Math.max(0, s + points));
      mistake(pickOne(config.decoy?.lines ?? COAL));
    } else {
      setScore((s) => s + points);
      setStreak((n) => n + 1);
      if (popper.kind === "photo") {
        hits = roundHit.map((h, i) => h || i === popper.photo);
        setRoundHit(hits);
        const message = photos[popper.photo]!.message;
        if (message && !found.includes(popper.photo)) {
          setFound((f) => [...f, popper.photo]);
          say(message);
        }
      }
    }
    if (up !== ups[0]) return; // a decoy beside a photo: the photo is still up
    clearTimeout(timer.current);
    duck();
    timer.current = setTimeout(() => {
      setUps([]);
      if (hits.every(Boolean)) {
        setPlaying(false);
        if (round + 1 >= rounds) setFinished(true);
        else {
          setRound((r) => r + 1);
          requestAnimationFrame(() => startRef.current?.focus());
        }
        return;
      }
      schedule(hits, GAP_MS);
    }, BOP_MS);
  }

  function onKey(e: KeyboardEvent, hole: number) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    refs.current[Math.min(HOLES - 1, Math.max(0, hole + step))]?.focus();
  }

  const hitCount = roundHit.filter(Boolean).length;
  const between = !playing && !finished;

  return (
    <div className={styles.whack}>
      <div className={styles.scoreboard}>
        <span data-testid="whack-round">{fillText(text.whackRound, { n: round + 1, total: rounds })}</span>
        <span className={styles.score} data-testid="whack-score" aria-live="polite">
          {fillText(text.whackScore, { score })}
        </span>
        {streak >= 3 && (
          <span key={Math.floor(streak / 3)} className={styles.streak}>
            {fillText(text.whackStreak, { n: Math.min(3, 1 + Math.floor(streak / 3)) })}
          </span>
        )}
      </div>
      <GameProgress template={text.whackProgress} values={{ hit: hitCount, total: photos.length }} />

      <div className={styles.field} data-started={playing || undefined} data-round={round}>
        {Array.from({ length: HOLES }, (_, hole) => {
          const here = ups.find((u) => u.hole === hole);
          const popper = here?.popper;
          const live = here && !here.bopped && !here.ducked;
          const photo = popper?.kind === "photo" ? photos[popper.photo] : undefined;
          const url = photo ? media(photo.file) : null;
          const decoyUrl = popper?.kind === "coal" && config.decoy ? media(config.decoy.file) : null;
          const label = !live
            ? fillText(text.whackHole, { n: hole + 1 })
            : popper?.kind === "coal"
              ? (config.decoy?.alt ?? text.whackDecoy)
              : popper?.kind === "golden"
                ? text.whackGolden
                : fillText(text.whackPhoto, { alt: photo!.alt });
          return (
            <button
              key={hole}
              ref={(el) => {
                refs.current[hole] = el;
              }}
              type="button"
              className={styles.hole}
              onPointerDown={(e) => {
                if (e.pointerType !== "mouse" || e.button === 0) bop(hole);
              }}
              onClick={(e) => e.detail === 0 && bop(hole)} // keyboard presses
              onKeyDown={(e) => onKey(e, hole)}
              disabled={!playing}
              aria-label={label}
              data-hole={hole}
              data-kind={live ? popper!.kind : undefined}
              data-up={live || undefined}
              data-bopped={here?.bopped || undefined}
              data-testid="whack-hole"
            >
              <span className={styles.burrow} aria-hidden="true" />
              <span className={styles.pop} aria-hidden="true">
                <span className={styles.frame} data-kind={popper?.kind} data-custom={(popper?.kind === "coal" && !!config.decoy) || undefined}>
                  {popper?.kind === "coal" && config.decoy ? (
                    decoyUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- a short-lived private media URL
                      <img src={decoyUrl} alt="" />
                    ) : (
                      <span className={styles.blank} />
                    )
                  ) : popper?.kind === "coal" ? (
                    <svg viewBox="0 0 40 40" className={styles.coal}>
                      <path d="M8 26 C 4 18 12 9 20 10 C 28 6 37 15 33 24 C 35 32 24 36 17 33 C 10 35 6 31 8 26 Z" />
                      <circle cx="15" cy="20" r="2" className={styles.coalEye} />
                      <circle cx="25" cy="20" r="2" className={styles.coalEye} />
                      <path d="M14 28 Q 20 24 26 28" className={styles.coalMouth} />
                    </svg>
                  ) : popper?.kind === "golden" ? (
                    <svg viewBox="0 0 40 40" className={styles.golden}>
                      <path d={heartPath(20, 21, 30)} />
                    </svg>
                  ) : url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a short-lived private media URL
                    <img src={url} alt="" />
                  ) : (
                    <span className={styles.blank} />
                  )}
                </span>
              </span>
              <span className={styles.mound} aria-hidden="true" />
              {here?.bopped && popper?.kind !== "coal" && (
                <svg viewBox="0 0 60 40" className={styles.sparkle} aria-hidden="true">
                  <path d={heartPath(30, 18, 16)} />
                  <path d="M10 8 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" />
                  <path d="M50 6 l1.6 4 l4 1.6 l-4 1.6 l-1.6 4 l-1.6 -4 l-4 -1.6 l4 -1.6 Z" />
                </svg>
              )}
              {here?.bopped && (
                <svg viewBox="0 0 40 40" className={styles.mallet} aria-hidden="true">
                  <rect x="18" y="14" width="4" height="25" rx="2" className={styles.malletHandle} />
                  <rect x="6" y="3" width="28" height="14" rx="4" className={styles.malletHead} />
                  <path d={heartPath(20, 10.5, 8)} className={styles.malletHeart} />
                </svg>
              )}
              {float?.hole === hole && (
                <span key={float.n} className={styles.float} data-bad={float.bad || undefined} aria-hidden="true" data-testid="whack-float">
                  {float.text}
                </span>
              )}
            </button>
          );
        })}

        {between && (
          <div className={styles.startCover}>
            <button ref={startRef} type="button" className={shared.primary} onClick={start} data-testid="whack-start">
              {round === 0 ? text.whackStart : fillText(text.whackNextRound, { n: round + 1 })}
            </button>
          </div>
        )}
      </div>

      <div className={styles.toastArea} aria-live="polite">
        {finished ? (
          <p className={styles.toast} data-testid="whack-final">
            {fillText(text.whackFinal, { score })}. {scoreRank(score, photos.length, rounds)}
          </p>
        ) : (
          toast && (
            <p key={toast.n} className={styles.toast} data-testid="whack-toast">
              {toast.text}
            </p>
          )
        )}
      </div>

      {found.length > 0 && (
        <section className={styles.tray} aria-label={text.whackFound}>
          <p className={styles.trayTitle}>{text.whackFound}</p>
          <ol className={styles.trayList}>
            {found.map((p) => {
              const photo = photos[p]!;
              const url = media(photo.file);
              return (
                <li key={p} className={styles.trayItem}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived private media URL */}
                  {url ? <img src={url} alt={photo.alt} /> : <span className={styles.blank} />}
                  <span>{photo.message}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
