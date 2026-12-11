"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import {
  extraText,
  type ExtraConfigOf,
  type ExtraGameConfig,
  type ExtraGameType,
  type ExtraText,
  type ExtraTextKey,
} from "@/lib/contracts/extra-games";
import { fillText } from "@/lib/calendar-view";
import { heartPath } from "../../scene/heart";
import shared from "../games/games.module.css";
import styles from "./lives.module.css";

/**
 * What every extra-game engine receives. Mirrors the original GameProps so the
 * engines can later be registered with GameHost; no timers, lives, or failure.
 */
export type ExtraGameProps<T extends ExtraGameType> = {
  config: ExtraConfigOf<T>;
  text: ExtraText;
  reduced: boolean;
  /** A playable URL for a media file named in the config (null while loading). */
  media: (file: string) => string | null;
  /** Register the Hint action, or null when no hint applies right now. */
  setHint: (hint: (() => void) | null) => void;
  /** A mistake: shows a funny line (or a built-in one), and costs a heart in a game with hearts. */
  mistake: (line?: string) => void;
  onComplete: () => void;
};

type AnyEngine = ComponentType<ExtraGameProps<ExtraGameType>>;
const loading = () => <p className={shared.loadingGame} aria-hidden="true" data-testid="game-loading" />;

// Each engine is its own chunk, loaded only when it is shown.
const ENGINES: Record<ExtraGameType, AnyEngine> = {
  "loves-me": dynamic(() => import("./LovesMe").then((m) => m.LovesMe as AnyEngine), { loading }),
  "photo-memory": dynamic(() => import("./PhotoMemory").then((m) => m.PhotoMemory as AnyEngine), { loading }),
  jigsaw: dynamic(() => import("./Jigsaw").then((m) => m.Jigsaw as AnyEngine), { loading }),
  "love-calculator": dynamic(() => import("./LoveCalculator").then((m) => m.LoveCalculator as AnyEngine), { loading }),
  letter: dynamic(() => import("./Letter").then((m) => m.Letter as AnyEngine), { loading }),
  cassette: dynamic(() => import("./Cassette").then((m) => m.Cassette as AnyEngine), { loading }),
  "spin-wheel": dynamic(() => import("./SpinWheel").then((m) => m.SpinWheel as AnyEngine), { loading }),
  "love-quiz": dynamic(() => import("./LoveQuiz").then((m) => m.LoveQuiz as AnyEngine), { loading }),
  newspaper: dynamic(() => import("./Newspaper").then((m) => m.Newspaper as AnyEngine), { loading }),
  "escape-room": dynamic(() => import("./EscapeRoom").then((m) => m.EscapeRoom as AnyEngine), { loading }),
  tarot: dynamic(() => import("./Tarot").then((m) => m.Tarot as AnyEngine), { loading }),
  bouquet: dynamic(() => import("./Bouquet").then((m) => m.Bouquet as AnyEngine), { loading }),
  crossword: dynamic(() => import("./Crossword").then((m) => m.Crossword as AnyEngine), { loading }),
  "fortune-cookies": dynamic(() => import("./FortuneCookies").then((m) => m.FortuneCookies as AnyEngine), { loading }),
  "whack-a-mole": dynamic(() => import("./WhackAMole").then((m) => m.WhackAMole as AnyEngine), { loading }),
  "password-vault": dynamic(() => import("./PasswordVault").then((m) => m.PasswordVault as AnyEngine), { loading }),
  "guess-word": dynamic(() => import("./GuessWord").then((m) => m.GuessWord as AnyEngine), { loading }),
  "word-search": dynamic(() => import("./WordSearch").then((m) => m.WordSearch as AnyEngine), { loading }),
  "decode-thoughts": dynamic(() => import("./DecodeThoughts").then((m) => m.DecodeThoughts as AnyEngine), { loading }),
  "wish-stars": dynamic(() => import("./WishStars").then((m) => m.WishStars as AnyEngine), { loading }),
  constellations: dynamic(() => import("./Constellations").then((m) => m.Constellations as AnyEngine), { loading }),
  maze: dynamic(() => import("./Maze").then((m) => m.Maze as AnyEngine), { loading }),
  "flip-book": dynamic(() => import("./FlipBook").then((m) => m.FlipBook as AnyEngine), { loading }),
  "find-it": dynamic(() => import("./FindIt").then((m) => m.FindIt as AnyEngine), { loading }),
};

/** The line under each game's title; the maze has none. */
const INTRO: Partial<Record<ExtraGameType, ExtraTextKey>> = {
  "loves-me": "lovesMeIntro",
  "photo-memory": "photoMemoryIntro",
  jigsaw: "jigsawIntro",
  "love-calculator": "loveCalculatorIntro",
  letter: "letterIntro",
  cassette: "cassetteIntro",
  "spin-wheel": "spinWheelIntro",
  "love-quiz": "loveQuizIntro",
  newspaper: "newspaperIntro",
  "escape-room": "escapeRoomIntro",
  tarot: "tarotIntro",
  bouquet: "bouquetIntro",
  crossword: "crosswordIntro",
  "fortune-cookies": "fortuneIntro",
  "whack-a-mole": "whackIntro",
  "password-vault": "vaultIntro",
  "guess-word": "guessWordIntro",
  "word-search": "wordSearchIntro",
  "decode-thoughts": "decodeIntro",
  "wish-stars": "wishIntro",
  constellations: "starsIntro",
  "flip-book": "flipIntro",
  "find-it": "findIntro",
};

/** Games where Skip to message appears only after three minutes of play. */
const SKIP_LATE: ReadonlySet<ExtraGameType> = new Set([
  "guess-word",
  "word-search",
  "decode-thoughts",
  "wish-stars",
  "constellations",
  "maze",
  "flip-book",
  "find-it",
  "tarot",
  "escape-room",
  "password-vault",
  "whack-a-mole",
]);
export const SKIP_AFTER_MS = 3 * 60 * 1000;

const MISTAKE_LINES = [
  "Ouch. That one stung.",
  "My heart! Well, one of them.",
  "Careful, I only have so many of these.",
  "That cost a heart. Worth it?",
  "Heart lost. They don't grow on trees, you know.",
  "Nope. My heart just did a little sad dance.",
];
const OUT_LINES = [
  "No hearts left. Luckily, I have an endless supply for you.",
  "That's all the hearts. Take a breath, then try again. I'll wait. I always do.",
  "Out of hearts! Don't worry, mine is still yours.",
];

/** Play time with the page visible, counted once a second until the threshold. */
function usePlayTime(active: boolean, limit: number) {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!active || ms >= limit) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") setMs((t) => t + 1000);
    }, 1000);
    return () => clearInterval(id);
  }, [active, ms, limit]);
  return ms;
}

function Hearts({ left, total, label }: { left: number; total: number; label: string }) {
  return (
    <ol className={styles.hearts} aria-label={label} data-testid="lives" data-left={left}>
      {Array.from({ length: total }, (_, i) => (
        <li key={i} className={styles.heart} data-lost={i >= left || undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={heartPath(12, 12.5, 20)} />
            <path d="M12 6 L10.5 10 L13 12.5 L11 17" className={styles.crack} />
          </svg>
        </li>
      ))}
    </ol>
  );
}

/** Keepsakes stay usable once done: the letter can be folded back and re-read, the tape replayed, the paper, flowers and grid re-read. */
/** Games without hearts whose mistakes still get a funny line. */
const TALKS_BACK: ReadonlySet<ExtraGameType> = new Set([
  "escape-room",
  "guess-word",
  "word-search",
  "decode-thoughts",
  "wish-stars",
  "constellations",
  "maze",
  "find-it",
]);

const STAYS_USABLE: ReadonlySet<ExtraGameType> = new Set(["letter", "cassette", "newspaper", "bouquet", "crossword", "flip-book"]);

type Props = {
  config: ExtraGameConfig;
  reduced: boolean;
  media: (file: string) => string | null;
  onComplete: () => void;
  onSkip: () => void;
  onReadMessage: () => void;
};

/** The same frame as the original games: instructions, Hint, Skip to message, done note, Play again. */
export function ExtraGameHost({ config, reduced, media, onComplete, onSkip, onReadMessage }: Props) {
  const text = extraText(config.text);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  const [hint, setHintState] = useState<(() => void) | null>(null);
  const readRef = useRef<HTMLButtonElement>(null);
  const tryRef = useRef<HTMLButtonElement>(null);
  const totalLives = "lives" in config ? config.lives : null;
  const [left, setLeft] = useState(totalLives ?? 0);
  const [ouch, setOuch] = useState<{ line: string; n: number } | null>(null);
  const [outLine, setOutLine] = useState<string | null>(null);
  const late = SKIP_LATE.has(config.type);
  const played = usePlayTime(late && !done, SKIP_AFTER_MS);
  const canSkip = !late || played >= SKIP_AFTER_MS;

  // Stable across the parent's re-renders, and fired once per round.
  const onCompleteRef = useRef(onComplete);
  const doneRef = useRef(false);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });
  const setHint = useCallback((h: (() => void) | null) => setHintState(() => h), []);
  const complete = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setDone(true);
    setHintState(null);
    onCompleteRef.current();
  }, []);
  useEffect(() => {
    if (done) readRef.current?.focus({ preventScroll: true });
  }, [done]);
  useEffect(() => {
    if (outLine) tryRef.current?.focus({ preventScroll: true });
  }, [outLine]);

  const leftRef = useRef(left);
  const mistake = useCallback(
    (line?: string) => {
      if (doneRef.current) return;
      if (totalLives !== null) {
        if (leftRef.current <= 0) return;
        leftRef.current -= 1;
        setLeft(leftRef.current);
      }
      setOuch((o) => {
        const n = (o?.n ?? -1) + 1;
        return { line: line ?? MISTAKE_LINES[n % MISTAKE_LINES.length]!, n };
      });
      if (totalLives !== null && leftRef.current === 0) {
        setHintState(null);
        setOutLine(OUT_LINES[Math.floor(Math.random() * OUT_LINES.length)]!);
      }
    },
    [totalLives],
  );

  function restart() {
    leftRef.current = totalLives ?? 0;
    setLeft(leftRef.current);
    setOuch(null);
    setOutLine(null);
    doneRef.current = false;
    setDone(false);
    setRound((r) => r + 1);
  }

  const Engine = ENGINES[config.type];

  const introKey = INTRO[config.type];
  const intro = config.intro ?? (introKey && text[introKey]);
  return (
    <section
      className={shared.game}
      data-game={config.type}
      data-done={done || undefined}
      data-reduced={reduced || undefined}
      data-testid="extra-game"
    >
      {config.title && <h3 className={shared.gameTitle}>{config.title}</h3>}
      {intro && <p className={shared.gameIntro}>{intro}</p>}

      {(totalLives !== null || TALKS_BACK.has(config.type)) && (
        <div className={styles.status}>
          {totalLives !== null && (
            <Hearts left={left} total={totalLives} label={fillText(text.livesLeft, { left, total: totalLives })} />
          )}
          <p key={ouch?.n} className={styles.ouch} aria-live="polite" data-testid="ouch">
            {ouch && !outLine ? ouch.line : null}
          </p>
        </div>
      )}

      {outLine ? (
        <div className={styles.out} role="alert" data-testid="out-of-hearts">
          <svg viewBox="0 0 48 48" className={styles.broken} aria-hidden="true">
            <path d={heartPath(24, 25, 40)} />
            <path d="M24 12 L21 20 L26 25 L22 34" className={styles.brokenCrack} />
          </svg>
          <p className={styles.outTitle}>{text.outOfHearts}</p>
          <p className={styles.outLine}>{outLine}</p>
          <button ref={tryRef} type="button" className={shared.primary} onClick={restart} data-testid="try-again">
            {text.tryAgain}
          </button>
        </div>
      ) : (
        <div className={shared.board} inert={done && !STAYS_USABLE.has(config.type)}>
          <Engine
            key={round}
            config={config}
            text={text}
            reduced={reduced}
            media={media}
            setHint={setHint}
            mistake={mistake}
            onComplete={complete}
          />
        </div>
      )}

      {done ? (
        <div className={shared.done} role="status" data-testid="extra-game-done">
          <p className={shared.doneLine}>{text.gameDone}</p>
          <div className={shared.bar}>
            <button ref={readRef} type="button" className={shared.primary} onClick={onReadMessage}>
              {text.readMessage}
            </button>
            <button
              type="button"
              className={shared.secondary}
              onClick={restart}
            >
              {text.replay}
            </button>
          </div>
        </div>
      ) : (
        <div className={shared.bar}>
          {hint && (
            <button type="button" className={shared.secondary} onClick={hint}>
              <svg viewBox="0 0 24 24" className={shared.icon} aria-hidden="true">
                <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z" />
              </svg>
              {text.hint}
            </button>
          )}
          {canSkip && (
            <button type="button" className={shared.secondary} onClick={onSkip}>
              {text.skipToMessage}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
