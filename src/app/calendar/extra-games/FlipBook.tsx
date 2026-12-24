"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { fillText } from "@/lib/calendar-view";
import type { FlipItem } from "@/lib/contracts/extra-games-new";
import { paragraphs } from "@/lib/games/extra-logic";
import { scrapLayout, youtubeId } from "@/lib/games/extra-logic-new";
import { heartPath } from "../../scene/heart";
import { sceneAudio } from "../../scene/audio";
import shared from "../games/games.module.css";
import type { ExtraGameProps } from "./ExtraGameHost";
import styles from "./flip-book.module.css";

/** What sits on one side of a spread. */
type Slot = { kind: "cover" } | { kind: "empty" } | { kind: "blank" } | { kind: "page"; n: number } | { kind: "seal" };
type Song = Extract<FlipItem, { song: string }>;
type Photo = Extract<FlipItem, { file: string }>;

/** One photo, as large as the screen allows. A modal, so the page's edges don't clip it. */
function Closer({ photo, url, closeLabel, onClose }: { photo: Photo; url: string | null; closeLabel: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={styles.closer}
      aria-label={photo.alt}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived private media URL */}
      {url ? <img src={url} alt={photo.alt} /> : <span className={styles.blank} />}
      {photo.caption && <p>{photo.caption}</p>}
      <button type="button" className={shared.primary} onClick={onClose} autoFocus>
        {closeLabel}
      </button>
    </dialog>
  );
}

/**
 * Flip book: a scrapbook of us. The cover opens onto two-page spreads; each
 * page holds 1–4 photos, notes and songs, scattered and taped like a real
 * memory book. A song sticker plays its YouTube song in a little player.
 * The last right-hand page is sealed with wax; breaking it reveals the
 * message. With `music`, a recording plays over the whole book. Arrow keys, swipes or the buttons turn the pages.
 */
export function FlipBook({ config, text, reduced, media, setHint, onComplete }: ExtraGameProps<"flip-book">) {
  const pages = config.pages;
  // Pages in reading order, padded so the seal lands on a right-hand page.
  const slots: Slot[] = [{ kind: "empty" }, { kind: "cover" }, ...pages.map((_, n) => ({ kind: "page" as const, n }))];
  if (slots.length % 2 === 0) slots.push({ kind: "blank" });
  slots.push({ kind: "seal" });
  const last = slots.length / 2 - 1; // the spread with the seal; spread 0 is the closed cover
  const [spread, setSpread] = useState(0);
  const [turning, setTurning] = useState<{ from: number; dir: 1 | -1; n: number } | null>(null);
  const [broken, setBroken] = useState(false);
  const [playing, setPlaying] = useState<Song | null>(null);
  const [closer, setCloser] = useState<Photo | null>(null);
  /** Landscape photos, once loaded: their frames are wide too, so nobody at the edge is cropped out. */
  const [wide, setWide] = useState<ReadonlySet<string>>(() => new Set());
  const swipe = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const opened = useRef(false);
  const [musicOn, setMusicOn] = useState(false);
  const musicUrl = config.music ? media(config.music) : null;
  // The book's own music waits while a song sticker plays.
  const musicPlaying = musicOn && playing === null;

  useEffect(() => setHint(null), [setHint]);
  useEffect(() => {
    if (!turning) return;
    const id = setTimeout(() => setTurning(null), reduced ? 0 : 800);
    return () => clearTimeout(id);
  }, [turning, reduced]);
  // The piano steps aside while a song or the book's music plays.
  useEffect(() => sceneAudio.setYielded(playing !== null || musicOn), [playing, musicOn]);
  // Also starts music whose file arrived only after the cover was opened, and rests while the tab is hidden.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !musicUrl) return;
    const sync = () => {
      if (musicPlaying && document.visibilityState === "visible") startMusic();
      else audio.pause();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      audio.pause();
    };
  }, [musicPlaying, musicUrl]);
  useEffect(() => () => sceneAudio.setYielded(false), []);

  function startMusic() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0.7;
    audio.play().catch((e: unknown) => {
      // The browser refused: the button then offers to turn it on.
      if (e instanceof DOMException && e.name === "NotAllowedError") setMusicOn(false);
    });
  }

  function toggleMusic(on: boolean) {
    setMusicOn(on);
    if (on && musicUrl) startMusic(); // straight from the tap, which phones insist on
  }

  function turn(dir: 1 | -1) {
    const to = spread + dir;
    if (to < 0 || to > last) return;
    if (config.music && !opened.current) {
      opened.current = true;
      if (sceneAudio.musicAllowed) toggleMusic(true);
    }
    setPlaying(null);
    setCloser(null);
    setTurning((t) => ({ from: spread, dir, n: (t?.n ?? 0) + 1 }));
    setSpread(to);
  }

  function breakSeal() {
    if (broken) return;
    setBroken(true);
    onComplete();
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape" && playing) setPlaying(null);
    else if (e.key === "ArrowRight") turn(1);
    else if (e.key === "ArrowLeft") turn(-1);
    else return;
    e.preventDefault();
  }

  function item(it: FlipItem, k: number, spot: ReturnType<typeof scrapLayout>[number]): ReactNode {
    const place = {
      left: `${spot.x}%`,
      top: `${spot.y}%`,
      width: `${spot.w}%`,
      zIndex: spot.z,
      rotate: `${spot.tilt}deg`,
    };
    if ("song" in it) {
      return (
        <button
          key={k}
          type="button"
          className={styles.song}
          style={{ ...place, width: undefined }}
          onClick={() => setPlaying(it)}
          aria-label={fillText(text.flipPlay, { title: it.title })}
          data-testid="flip-song"
        >
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="19" className={styles.vinyl} />
            <circle cx="20" cy="20" r="13" className={styles.groove} />
            <circle cx="20" cy="20" r="7" className={styles.label} />
            <path d="M18 16.5 L24 20 L18 23.5 Z" className={styles.playMark} />
          </svg>
          <span>{it.title}</span>
        </button>
      );
    }
    if ("text" in it) {
      return (
        <p key={k} className={styles.note} style={place} data-fastener={spot.fastener}>
          {it.text}
        </p>
      );
    }
    const url = media(it.file);
    return (
      <figure key={k} className={styles.photo} style={place} data-fastener={spot.fastener} data-wide={wide.has(it.file) || undefined} data-testid="flip-photo">
        <button type="button" className={styles.photoButton} onClick={() => setCloser(it)} aria-label={fillText(text.flipEnlarge, { alt: it.alt })}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived private media URL */}
          {url ? <img src={url} alt={it.alt} /> : <span className={styles.blank} />}
        </button>
        {(it.caption || it.date) && (
          <figcaption className={styles.caption}>
            {it.date && <span className={styles.date}>{it.date}</span>}
            {it.caption && <span>{it.caption}</span>}
          </figcaption>
        )}
        <span className={styles.fastener} aria-hidden="true" />
      </figure>
    );
  }

  function face(slot: Slot, side: "left" | "right"): ReactNode {
    if (slot.kind === "empty") return null;
    if (slot.kind === "cover") {
      return (
        <div className={styles.cover}>
          <svg viewBox="0 0 40 40" className={styles.coverHeart} aria-hidden="true">
            <path d={heartPath(20, 21, 30)} />
          </svg>
          <p className={styles.coverTitle}>{config.cover.title}</p>
          {config.cover.subtitle && <p className={styles.coverSub}>{config.cover.subtitle}</p>}
        </div>
      );
    }
    if (slot.kind === "blank") return <div className={styles.paper} data-side={side} />;
    if (slot.kind === "seal") {
      return (
        <div className={`${styles.paper} ${styles.sealPage}`} data-side={side}>
          {broken ? (
            <div className={styles.letter} data-testid="flip-message">
              <p className={styles.sealTitle}>{config.seal.title}</p>
              {paragraphs(config.seal.message).map((t, i) => (
                <p key={i} className={styles.sealText}>
                  {t}
                </p>
              ))}
            </div>
          ) : (
            <>
              <p className={styles.sealTitle}>{config.seal.title}</p>
              <button type="button" className={styles.seal} onClick={breakSeal} aria-label={text.flipOpenSeal} data-testid="flip-seal">
                <svg viewBox="0 0 60 60" aria-hidden="true">
                  <path d="M30 4 C 40 2 46 8 52 12 C 58 20 58 28 56 34 C 58 44 50 52 42 54 C 34 58 24 58 18 54 C 8 52 2 44 4 34 C 2 26 4 16 10 12 C 16 6 22 4 30 4 Z" className={styles.wax} />
                  <path d={heartPath(30, 31, 26)} className={styles.waxHeart} />
                </svg>
                <span>{text.flipOpenSeal}</span>
              </button>
            </>
          )}
        </div>
      );
    }
    const items = pages[slot.n]!.items;
    const spots = scrapLayout(slot.n, items.length);
    return (
      <div className={styles.paper} data-side={side} data-testid="flip-page">
        {items.map((it, k) => item(it, k, spots[k]!))}
        <span className={styles.folio} aria-hidden="true">
          {slot.n + 1}
        </span>
      </div>
    );
  }

  const left = (s: number) => slots[2 * s]!;
  const right = (s: number) => slots[2 * s + 1]!;
  // While a page turns, the side it hasn't reached yet still shows the old spread.
  const shownLeft = turning?.dir === 1 ? left(turning.from) : left(spread);
  const shownRight = turning?.dir === -1 ? right(turning.from) : right(spread);

  const numbers = [left(spread), right(spread)].flatMap((s) => (s.kind === "page" ? [s.n + 1] : []));
  const pageNo =
    numbers.length === 2
      ? fillText(text.flipPages, { from: numbers[0]!, to: numbers[1]!, total: pages.length })
      : numbers.length === 1
        ? fillText(text.flipPage, { n: numbers[0]!, total: pages.length })
        : " ";
  const playId = playing ? youtubeId(playing.song) : null;

  return (
    <div className={styles.flip}>
      <div
        className={styles.book}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={(e: PointerEvent) => (swipe.current = e.clientX)}
        onPointerUp={(e: PointerEvent) => {
          const start = swipe.current;
          swipe.current = null;
          if (start === null || Math.abs(e.clientX - start) < 30) return;
          turn(e.clientX < start ? 1 : -1);
        }}
        data-spread={spread}
        data-closed={(spread === 0 && !turning) || undefined}
        data-testid="flip-book"
      >
        <div className={styles.spread}>
          <div className={styles.side} data-side="left">
            {face(shownLeft, "left")}
          </div>
          <div className={styles.side} data-side="right">
            {face(shownRight, "right")}
          </div>
          {turning && (
            <div key={`t${turning.n}`} className={styles.leaf} data-dir={turning.dir} aria-hidden="true">
              <div className={styles.front}>{face(turning.dir === 1 ? right(turning.from) : left(turning.from), turning.dir === 1 ? "right" : "left")}</div>
              <div className={styles.back}>{face(turning.dir === 1 ? left(spread) : right(spread), turning.dir === 1 ? "left" : "right")}</div>
            </div>
          )}
        </div>

        {config.music && spread > 0 && (
          <button
            type="button"
            className={styles.music}
            onClick={() => toggleMusic(!musicOn)}
            aria-label={musicOn ? text.flipMusicOff : text.flipMusicOn}
            data-testid="flip-music-toggle"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" className={styles.speaker} />
              <path d={musicOn ? "M15 9a4.2 4.2 0 0 1 0 6M17.6 6.6a7.6 7.6 0 0 1 0 10.8" : "M15.5 9.5l5 5M20.5 9.5l-5 5"} />
            </svg>
          </button>
        )}
      </div>

      {closer && <Closer photo={closer} url={media(closer.file)} closeLabel={text.flipClose} onClose={() => setCloser(null)} />}

      {/* Every photo loads up front, so no page turns to an empty frame. */}
      <div hidden>
        {pages.flatMap((p) =>
          p.items.map((it) => {
            const url = "file" in it ? media(it.file) : null;
            if (!("file" in it) || !url) return null;
            return (
              // eslint-disable-next-line @next/next/no-img-element -- a short-lived private media URL
              <img
                key={it.file}
                src={url}
                alt=""
                onLoad={({ currentTarget: img }) => {
                  if (img.naturalWidth > img.naturalHeight) setWide((w) => new Set(w).add(it.file));
                }}
              />
            );
          }),
        )}
      </div>

      {playing && playId && (
        <div className={styles.player} role="region" aria-label={fillText(text.flipPlayer, { title: playing.title })} data-testid="flip-player">
          <p className={styles.playerTitle}>{fillText(text.flipPlayer, { title: playing.title })}</p>
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${playId}?autoplay=1&playsinline=1&rel=0${playing.start ? `&start=${playing.start}` : ""}`}
            title={playing.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
          <button type="button" className={shared.secondary} onClick={() => setPlaying(null)} data-testid="flip-player-close">
            {text.flipClose}
          </button>
        </div>
      )}

      <p className={styles.pageNo} aria-live="polite" data-testid="flip-page-no">
        {pageNo}
      </p>

      {config.music && <audio ref={audioRef} src={musicUrl ?? undefined} loop preload="auto" data-testid="flip-music" />}

      <div className={shared.bar}>
        {spread > 0 && (
          <button type="button" className={shared.secondary} onClick={() => turn(-1)} data-testid="flip-prev">
            ◀ {text.flipPrev}
          </button>
        )}
        {spread < last && (
          <button type="button" className={shared.primary} onClick={() => turn(1)} data-testid="flip-next">
            {spread === 0 ? text.flipCover : `${text.flipNext} ▶`}
          </button>
        )}
      </div>
    </div>
  );
}
