"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { fillText } from "@/lib/calendar-view";
import { scoreGuess, type LetterMark } from "@/lib/games/extra-logic-new";
import shared from "../games/games.module.css";
import type { ExtraGameProps } from "./ExtraGameHost";
import styles from "./guess-word.module.css";

const WRONG = [
  "Not quite. My heart flinched a little.",
  "Close-ish. Like, across-the-room close.",
  "Nope. But you look cute guessing.",
  "Wrong, but I admire the confidence.",
  "Hmm. The word is disappointed in you. I'm not.",
  "So close I could kiss you. Not that close, actually.",
];

/**
 * Guess my word: type a guess of the right length; each letter is marked
 * gold (right spot), rose (in the word) or plain (not in it). Guesses are
 * unlimited: the board starts with six rows and grows as needed.
 */
export function GuessWord({ config, text, reduced, setHint, mistake, onComplete }: ExtraGameProps<"guess-word">) {
  const word = config.word.toUpperCase();
  const id = useId();
  const [guesses, setGuesses] = useState<string[]>([]);
  const [value, setValue] = useState("");
  const [shake, setShake] = useState(0);
  const [clueShown, setClueShown] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const solved = guesses.at(-1) === word;
  const rows = Math.max(6, guesses.length + (solved ? 0 : 1));

  useEffect(() => inputRef.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    setHint(config.clue && !clueShown && !solved ? () => setClueShown(true) : null);
  }, [config.clue, clueShown, solved, setHint]);
  useEffect(() => {
    if (!solved) return;
    const id = setTimeout(onComplete, reduced ? 600 : 1500);
    return () => clearTimeout(id);
  }, [solved, reduced, onComplete]);

  function send(e: FormEvent) {
    e.preventDefault();
    const guess = value.toUpperCase().replace(/[^A-Z]/g, "");
    if (guess.length !== word.length) {
      setShake((n) => n + 1);
      return;
    }
    setGuesses((g) => [...g, guess]);
    setValue("");
    if (guess !== word) mistake(WRONG[guesses.length % WRONG.length]);
  }

  const markLabel: Record<LetterMark, string> = { right: text.guessRight, near: text.guessNear, out: text.guessOut };

  return (
    <div className={styles.guess} style={{ ["--len" as string]: word.length }}>
      <p className={styles.length}>{fillText(text.guessLength, { n: word.length })}</p>

      <ol className={styles.board} data-testid="guess-board">
        {Array.from({ length: rows }, (_, r) => {
          const guess = guesses[r];
          const current = r === guesses.length && !solved;
          const letters = guess ?? (current ? value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, word.length) : "");
          const scored = guess ? scoreGuess(guess, word) : null;
          return (
            <li
              key={r}
              className={styles.row}
              data-current={current || undefined}
              data-shake={current && shake ? shake % 2 : undefined}
              aria-label={guess ? fillText(text.guessRow, { n: r + 1, word: guess }) : undefined}
              data-testid="guess-row"
            >
              {Array.from({ length: word.length }, (_, i) => (
                <span
                  key={i}
                  className={styles.tile}
                  data-mark={scored?.[i]}
                  style={{ ["--i" as string]: i }}
                  aria-label={scored ? `${guess![i]}: ${markLabel[scored[i]!]}` : undefined}
                >
                  {letters[i] ?? ""}
                </span>
              ))}
            </li>
          );
        })}
      </ol>

      {solved ? (
        <p className={styles.reveal} data-testid="guess-reveal">
          {config.reveal ?? word}
        </p>
      ) : (
        <form className={styles.form} onSubmit={send} data-testid="guess-form">
          <label htmlFor={id} className={styles.label}>
            {text.guessLabel}
          </label>
          <div className={styles.inputRow}>
            <input
              ref={inputRef}
              id={id}
              className={styles.input}
              value={value}
              maxLength={word.length}
              onChange={(e) => setValue(e.target.value.replace(/[^A-Za-z]/g, ""))}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              enterKeyHint="go"
              data-testid="guess-input"
            />
            <button type="submit" className={shared.primary} data-testid="guess-submit">
              {text.guessSubmit}
            </button>
          </div>
        </form>
      )}

      {clueShown && config.clue && <p className={shared.hintText}>{config.clue}</p>}
    </div>
  );
}
