"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { fillText } from "@/lib/calendar-view";
import { answerMatches, normalizeAnswer } from "@/lib/games/extra-logic-more";
import { scramble } from "@/lib/games/extra-logic-new";
import { heartPath } from "../../scene/heart";
import { GameProgress } from "../games/GameHost";
import shared from "../games/games.module.css";
import { AnswerForm } from "./AnswerForm";
import type { ExtraGameProps } from "./ExtraGameHost";
import { PictureIcon } from "./PictureIcon";
import styles from "./decode-thoughts.module.css";

const MISREAD = [
  "“I want to… eat you”? No. Well. No. Try again.",
  "That spells “potato”. I wasn't thinking about potatoes. (I was a little.)",
  "Close, but my brain says no. My heart says “aww, you tried”.",
  "That's not what I was thinking. Although now I am.",
  "Wrong. You've scrambled my thoughts even more.",
  "Nope. My head is a mess, but not THAT kind of mess.",
];

/** How long each word of the finished sentence waits for the one before it (also in the CSS). */
const WORD_MS = 170;

/** The cloud's puffs, behind the bubble: left %, top % and size in px. */
const CLOUD = [
  [15, 16, 74],
  [34, 9, 92],
  [58, 11, 84],
  [81, 17, 78],
  [10, 48, 58],
  [90, 50, 62],
  [16, 84, 72],
  [38, 92, 80],
  [62, 91, 88],
  [83, 83, 70],
] as const;

/**
 * Decode my thoughts: a thought bubble full of nonsense. Each scrambled word
 * is tapped back into order; each picture clue is read aloud and typed.
 * Decoded words drop into the sentence below. Wrong decodes get a funny line,
 * and at the end the whole sentence is thought out loud, last word loudest.
 */
export function DecodeThoughts({ config, text, reduced, media, setHint, mistake, onComplete }: ExtraGameProps<"decode-thoughts">) {
  const thoughts = config.thoughts;
  const puzzles = thoughts.flatMap((t, i) => (t.scramble || t.picture ? [i] : []));
  const [solved, setSolved] = useState<boolean[]>(() => thoughts.map((t) => !t.scramble && !t.picture));
  const [tiles] = useState(() => thoughts.map((t) => (t.scramble ? scramble(t.word) : [])));
  const [picked, setPicked] = useState<number[]>([]);
  const [hinted, setHinted] = useState<number | null>(null);
  const [wrongs, setWrongs] = useState(0);
  const [missed, setMissed] = useState(false);
  const [mood, setMood] = useState<"think" | "oops" | "yay">("think");
  const moodTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const current = thoughts.findIndex((_, i) => !solved[i]);
  const finished = current < 0;
  const thought = finished ? undefined : thoughts[current];
  const face = finished ? "yay" : mood;

  useEffect(() => {
    setHint(finished || hinted === current ? null : () => setHinted(current));
  }, [finished, hinted, current, setHint]);
  useEffect(() => {
    if (!finished) return;
    const id = setTimeout(onComplete, reduced ? 700 : 2400 + thoughts.length * WORD_MS);
    return () => clearTimeout(id);
  }, [finished, reduced, onComplete, thoughts.length]);
  useEffect(() => () => clearTimeout(moodTimer.current), []);

  function feel(m: "oops" | "yay") {
    setMood(m);
    clearTimeout(moodTimer.current);
    moodTimer.current = setTimeout(() => setMood("think"), 1300);
  }

  function solve() {
    setSolved((s) => s.map((x, i) => x || i === current));
    setPicked([]);
    feel("yay");
    if (wrongs > 0) mistake(""); // the last funny line was about the old thought
    requestAnimationFrame(() => bubbleRef.current?.querySelector<HTMLElement>("button:enabled, input")?.focus({ preventScroll: true }));
  }

  function wrong() {
    mistake(thought?.wrong ?? MISREAD[wrongs % MISREAD.length]);
    setWrongs((w) => w + 1);
    feel("oops");
  }

  function pick(tile: number) {
    if (!thought || missed || picked.includes(tile)) return;
    const next = [...picked, tile];
    setPicked(next);
    const letters = tiles[current]!;
    if (next.length < letters.length) return;
    const word = next.map((t) => letters[t]).join("");
    if (normalizeAnswer(word) === normalizeAnswer(thought.word)) solve();
    else {
      wrong();
      setMissed(true);
      setTimeout(() => {
        setPicked([]);
        setMissed(false);
      }, reduced ? 0 : 450);
    }
  }

  const sentence = (
    <p className={styles.sentence} data-whole={finished || undefined} aria-label={text.decodeSentence} data-testid="decode-sentence">
      {thoughts.map((t, i) => (
        <span
          key={i}
          className={styles.word}
          style={{ "--i": i } as CSSProperties}
          data-solved={solved[i] || undefined}
          data-current={i === current || undefined}
        >
          {solved[i] ? t.word : "?".repeat(Math.min(6, Math.max(2, t.word.length)))}
          {t.after}
        </span>
      ))}
    </p>
  );

  return (
    <div className={styles.decode}>
      <GameProgress
        template={text.decodeProgress}
        values={{ done: puzzles.filter((i) => solved[i]).length, total: puzzles.length }}
      />

      <div className={styles.thinker}>
        <div ref={bubbleRef} className={styles.bubble} data-testid="decode-bubble" data-done={finished || undefined}>
          <span className={styles.cloud} aria-hidden="true">
            {CLOUD.map(([left, top, size], i) => (
              <i key={i} style={{ left: `${left}%`, top: `${top}%`, width: size, height: size }} />
            ))}
          </span>
          {thought?.scramble && (
            <div key={current} className={styles.puzzle}>
              <p className={styles.ask}>{text.decodeScramble}</p>
              <div className={styles.built} aria-live="polite" data-missed={missed || undefined} data-testid="decode-built">
                {tiles[current]!.map((_, k) => {
                  const letter = picked[k] !== undefined ? tiles[current]![picked[k]!]! : "";
                  return (
                    <button
                      key={k}
                      type="button"
                      className={styles.slot}
                      disabled={!letter || missed}
                      onClick={() => setPicked((p) => p.filter((_, j) => j !== k))}
                      aria-label={letter ? fillText(text.decodeTakeBack, { letter }) : undefined}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
              <div
                className={styles.tiles}
                style={{ "--per-row": tiles[current]!.length > 5 ? Math.ceil(tiles[current]!.length / 2) : 5 } as CSSProperties}
                role="group"
                aria-label={text.decodeTiles}
              >
                {tiles[current]!.map((ch, t) => (
                  <button
                    key={t}
                    type="button"
                    className={styles.tile}
                    disabled={picked.includes(t)}
                    onClick={() => pick(t)}
                    data-testid="decode-tile"
                    data-letter={ch}
                  >
                    {ch}
                  </button>
                ))}
              </div>
              {/* Always there, so the bubble doesn't jump on the first letter. */}
              <button
                type="button"
                className={shared.secondary}
                style={{ visibility: picked.length > 0 ? undefined : "hidden" }}
                onClick={() => setPicked([])}
              >
                {text.decodeClear}
              </button>
            </div>
          )}
          {thought?.picture && (
            <div key={current} className={styles.puzzle}>
              <p className={styles.ask}>{text.decodePicture}</p>
              <p className={styles.pictures} aria-hidden="true">
                {thought.picture.map((pic, k) => {
                  const url = typeof pic === "string" ? null : media(pic.file);
                  return (
                    <Fragment key={k}>
                      {k > 0 && <span className={styles.plus}>+</span>}
                      {typeof pic === "string" ? (
                        <svg viewBox="-20 -20 40 40" className={styles.icon} data-icon={pic}>
                          <PictureIcon icon={pic} fill={styles.iconFill!} line={styles.iconLine!} />
                        </svg>
                      ) : url ? (
                        // eslint-disable-next-line @next/next/no-img-element -- a short-lived private media URL
                        <img src={url} alt="" className={`${styles.icon} ${styles.photo}`} data-testid="decode-photo" />
                      ) : (
                        <span className={`${styles.icon} ${styles.photo}`} />
                      )}
                    </Fragment>
                  );
                })}
              </p>
              <p className={styles.srOnly}>{thought.picture.map((pic) => (typeof pic === "string" ? pic : pic.alt)).join(" + ")}</p>
              <AnswerForm
                prompt=""
                label={text.decodeAnswer}
                submit={text.decodeCheck}
                notQuite=""
                onAnswer={(v) => {
                  const ok = answerMatches(v, [thought.word, ...thought.also]);
                  if (ok) solve();
                  else wrong();
                  return ok;
                }}
                testId="decode-answer"
              />
            </div>
          )}
          {finished && (
            <div className={styles.eureka}>
              {sentence}
              <p className={styles.reveal} style={{ "--i": thoughts.length } as CSSProperties} data-testid="decode-reveal">
                {config.reveal ?? "♥"}
              </p>
            </div>
          )}
          {hinted === current && thought && (
            <p className={shared.hintText} data-testid="decode-hint">
              {thought.word[0]!.toUpperCase()}…
            </p>
          )}
        </div>
        <span className={styles.puff} aria-hidden="true" />
        <span className={styles.puffSmall} aria-hidden="true" />
        <svg viewBox="0 0 120 90" className={styles.head} data-mood={face} aria-hidden="true">
          <path d="M20 90 C 22 66 40 58 60 58 C 80 58 98 66 100 90 Z" className={styles.shoulders} />
          <circle cx="60" cy="34" r="26" className={styles.face} />
          <path
            d="M33 34 C 28 12 44 3 60 4 C 79 3 92 14 87 34 C 85 28 82 25 78 24 C 72 27 64 26 60 22 C 54 27 45 28 40 25 C 36 27 34 30 33 34 Z"
            className={styles.hair}
          />
          {face === "yay" ? (
            <path d="M47 38 Q 51 32 55 38 M65 38 Q 69 32 73 38" className={styles.squint} />
          ) : (
            <g className={styles.eyes} data-thinking={face === "think" || undefined}>
              <circle cx="51" cy="37" r={face === "oops" ? 3.6 : 2.6} />
              <circle cx="69" cy="37" r={face === "oops" ? 3.6 : 2.6} />
            </g>
          )}
          <path
            d={{ think: "M53 48 Q 60 46 67 49", oops: "M56 50 a 4 3.4 0 1 0 8 0 a 4 3.4 0 1 0 -8 0", yay: "M50 46 Q 60 56 70 46" }[face]}
            className={styles.mouth}
          />
          <circle cx="44" cy="44" r="4" className={styles.blush} />
          <circle cx="76" cy="44" r="4" className={styles.blush} />
          {finished &&
            [8, 24, 96, 112].map((x, i) => (
              <path key={x} d={heartPath(x, 40 - (i % 2) * 14, 11)} className={styles.love} style={{ "--i": i } as CSSProperties} />
            ))}
        </svg>
      </div>

      {!finished && sentence}
    </div>
  );
}
