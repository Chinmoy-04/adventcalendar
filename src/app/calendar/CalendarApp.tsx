"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  countdownLine,
  DRAWER_ORDER,
  drawerInDirection,
  fillText,
  personalize,
  openableToday,
  openedCount,
  seasonFinished,
  uiText,
  type UiText,
} from "@/lib/calendar-view";
import { isAvailableDay, type CalendarStatus, type ProgressAction, type ProgressResponse } from "@/lib/contracts/api";
import type { TreeDecoration } from "@/lib/contracts/games";
import type { DrawerState } from "@/lib/contracts/progress";
import { THEME_COOKIE, type ThemeId } from "@/lib/contracts/theme";
import { sceneAudio } from "../scene/audio";
import { Cabinet } from "../scene/Cabinet";
import type { DoveLook } from "../scene/Dove";
import { heartPath, wreathPath } from "../scene/heart";
import { useFinePointer, usePageHidden, useReducedMotion } from "../scene/hooks";
import { Curtain, CURTAIN_MS, type CurtainState } from "../scene/Curtain";
import { SceneBackdrop } from "../scene/SceneBackdrop";
import type { FinalePhase } from "../finale/Finale";
import { useSceneSound } from "../scene/useSceneSound";
import { fetchDay, fetchStatus, finishIntro, saveProgress } from "./api-client";
import { DayStage, type Stage } from "./DayStage";
import { SettingsMenu } from "./SettingsMenu";
import { SignOutButtons } from "./SignOutButtons";
import styles from "./calendar.module.css";

// The last surprise; its 3D scene is downloaded only once the calendar is nearly finished.
const loadFinale = () => import("../finale/Finale");
const Finale = dynamic(() => loadFinale().then((m) => m.Finale), { ssr: false });
/** Remembered per calendar on this device, so the finale starts by itself only once. */
const finaleKey = (calendarId: string) => `advent-finale-seen:${calendarId}`;
/** A breath after the last drawer closes, long enough for its seal to land. */
const FINALE_PAUSE_MS = 1600;

/** Polling while visible: 8 s so another device's change appears within 10 s (PLAN.md section 3). */
const POLL_MS = 8_000;
/**
 * The opening: the theatre curtain parts first, and the side panels begin to
 * swing once it is mostly clear (CURTAIN_LEAD). The panel part keeps its own
 * long first-ever / quick returning timing.
 */
const CURTAIN_LEAD = {
  first: Math.round(CURTAIN_MS.first * 0.85),
  returning: Math.round(CURTAIN_MS.returning * 0.85),
  reduced: CURTAIN_MS.reduced,
} as const;
/** Whole opening sequence per variant; the curtain and panel swing fit inside it. */
const INTRO_MS = {
  first: CURTAIN_LEAD.first + 2400,
  returning: CURTAIN_LEAD.returning + 800,
  reduced: CURTAIN_LEAD.reduced + 250,
} as const;
const SWING = {
  first: { delay: CURTAIN_LEAD.first + 450, duration: 1850 },
  returning: { delay: CURTAIN_LEAD.returning + 40, duration: 700 },
  reduced: { delay: CURTAIN_LEAD.reduced, duration: 200 },
  none: { delay: 0, duration: 0 },
} as const;
const MAX_TIMEOUT = 2 ** 31 - 1;

type Connection = "ok" | "offline" | "expired";
type PendingSave = { day: number; action: ProgressAction; output?: TreeDecoration };
type IntroVariant = "first" | "returning";

const STATE_TEXT: Record<DrawerState, keyof UiText> = {
  locked: "stateLocked",
  waiting: "stateWaiting",
  available: "stateAvailable",
  opened: "stateOpened",
};

type Props = {
  initialStatus: CalendarStatus;
  /** The colour to show first: the configured theme, or the one last chosen on this device. */
  initialTheme: ThemeId;
};

/**
 * The calendar: server-decided drawer states, synchronized progress, the
 * cabinet opening on every login session, and the drawer-zoom content stage.
 * Colour, motion, and sound are presentation only; access is always decided
 * by the server.
 */
export function CalendarApp({ initialStatus, initialTheme }: Props) {
  const [status, setStatus] = useState(initialStatus);
  const [now, setNow] = useState(() => Date.parse(initialStatus.serverNow));
  const [connection, setConnection] = useState<Connection>("ok");
  const [pending, setPending] = useState<PendingSave[]>([]);
  const [stage, setStage] = useState<Stage | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [intro, setIntro] = useState<IntroVariant | null>(() =>
    initialStatus.introPending ? (initialStatus.firstOpeningDoneAt ? "returning" : "first") : null,
  );
  const [doorsOpen, setDoorsOpen] = useState(!initialStatus.introPending);
  // The same closed curtain the sign-in page ended on; it parts on the first frame.
  const [curtain, setCurtain] = useState<CurtainState | null>(initialStatus.introPending ? "closed" : null);
  const [theme, setTheme] = useState<ThemeId>(initialTheme);
  const [doveLook, setDoveLook] = useState<DoveLook>(null);
  const [sealing, setSealing] = useState<number | null>(null);
  /** The finale's showing number while it plays (a new number starts it over). */
  const [finale, setFinale] = useState<number | null>(null);
  const [finalePhase, setFinalePhase] = useState<FinalePhase | null>(null);

  const hidden = usePageHidden();
  const reduced = useReducedMotion();
  const finePointer = useFinePointer();
  const sound = useSceneSound();

  const { names, title: rawTitle, appearance } = status.calendar.settings;
  const text = uiText(status.calendar.settings.text, names);
  const title = personalize(rawTitle, names);
  const lettering = {
    left: appearance.panelLettering?.left && personalize(appearance.panelLettering.left, names),
    right: appearance.panelLettering?.right && personalize(appearance.panelLettering.right, names),
  };
  const tz = status.calendar.timezone;

  // Server time = device time + offset measured when each status arrived.
  const offsetRef = useRef(0);
  const seqRef = useRef(0);
  const appliedSeqRef = useRef(0);
  // Bumped whenever the server confirms a progress write; status responses
  // requested before that are stale and must not overwrite it.
  const epochRef = useRef(0);
  const drawerRefs = useRef(new Map<number, HTMLButtonElement>());
  const doveRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<HTMLDivElement>(null);
  const lookTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const refresh = useCallback(async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const seq = ++seqRef.current;
      const epoch = epochRef.current;
      const result = await fetchStatus();
      if (result.kind === "unauthorized") return setConnection("expired");
      if (result.kind !== "ok") return setConnection((c) => (c === "expired" ? c : "offline"));
      if (seq < appliedSeqRef.current) return; // a newer response was already applied
      if (epoch !== epochRef.current) continue; // a write was confirmed meanwhile: refetch
      appliedSeqRef.current = seq;
      offsetRef.current = Date.parse(result.data.serverNow) - Date.now();
      setStatus(result.data);
      setConnection("ok");
      return;
    }
  }, []);

  // Clock: tick once a second from server time.
  useEffect(() => {
    offsetRef.current = Date.parse(initialStatus.serverNow) - Date.now();
    const id = setInterval(() => setNow(Date.now() + offsetRef.current), 1000);
    return () => clearInterval(id);
  }, [initialStatus.serverNow]);

  // Synchronization: every 8 s while visible, and on focus, return, or reconnection.
  useEffect(() => {
    if (connection === "expired") return;
    const ifVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const id = setInterval(ifVisible, POLL_MS);
    window.addEventListener("focus", ifVisible);
    window.addEventListener("online", ifVisible);
    document.addEventListener("visibilitychange", ifVisible);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", ifVisible);
      window.removeEventListener("online", ifVisible);
      document.removeEventListener("visibilitychange", ifVisible);
    };
  }, [connection, refresh]);

  // Midnight: ask the server again just after the next unlock time.
  useEffect(() => {
    if (!status.nextUnlockAt || connection === "expired") return;
    const delay = Date.parse(status.nextUnlockAt) - (Date.now() + offsetRef.current) + 500;
    const id = setTimeout(() => void refresh(), Math.min(Math.max(delay, 0), MAX_TIMEOUT));
    return () => clearTimeout(id);
  }, [status.nextUnlockAt, connection, refresh]);

  // Remember the colour this device shows so the login page matches it (a colour only).
  useEffect(() => {
    document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
  }, [theme]);

  /** Apply a write the server confirmed. Never applied optimistically. */
  const applyProgress = useCallback((p: ProgressResponse) => {
    epochRef.current++;
    setStatus((s) => ({
      ...s,
      days: s.days.map((d) =>
        d.day === p.day && p.openedAt ? { ...d, state: "opened", revealed: d.revealed || p.revealedAt !== null } : d,
      ),
    }));
  }, []);

  const save = useCallback(
    async (day: number, action: ProgressAction, output?: TreeDecoration): Promise<boolean> => {
      const same = (p: PendingSave) => p.day === day && p.action === action;
      const result = await saveProgress(day, action, output);
      if (result.kind === "ok") {
        applyProgress(result.data);
        setPending((list) => list.filter((p) => !same(p)));
        return true;
      }
      if (result.kind === "unauthorized") {
        setConnection("expired");
      } else if (result.kind === "unavailable") {
        // The day is no longer available (e.g. unpublished): nothing to retry.
        setPending((list) => list.filter((p) => !same(p)));
        void refresh();
      } else {
        // The latest output replaces an older unsaved one for the same action.
        setPending((list) => [...list.filter((p) => !same(p)), { day, action, output }]);
      }
      return false;
    },
    [applyProgress, refresh],
  );

  const retryPending = useCallback(async () => {
    // Idempotent on the server, so re-sending in order is always safe.
    for (const p of pending) await save(p.day, p.action, p.output);
  }, [pending, save]);

  // Retry unsaved progress as soon as the connection returns.
  useEffect(() => {
    if (pending.length === 0) return;
    const onOnline = () => void retryPending();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [pending, retryPending]);

  // Opening: once per login session. The panels start closed and swing open
  // on the next frame; the sequence ends after its variant's duration.
  const endIntro = useCallback(() => {
    setIntro(null);
    setCurtain(null);
    setDoorsOpen(true);
    void finishIntro();
  }, []);
  useEffect(() => {
    if (!intro) return;
    const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setCurtain("opening");
        setDoorsOpen(true);
        sceneAudio.play("curtain");
      }),
    );
    const id = setTimeout(endIntro, isReduced ? INTRO_MS.reduced : INTRO_MS[intro]);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(id);
    };
  }, [intro, endIntro]);

  /** The dove briefly looks toward a drawer, then settles back. */
  const lookAt = useCallback((day: number) => {
    const drawer = drawerRefs.current.get(day)?.getBoundingClientRect();
    const dove = doveRef.current?.getBoundingClientRect();
    if (!drawer || !dove) return;
    setDoveLook(drawer.left + drawer.width / 2 < dove.left + dove.width / 2 ? "left" : "right");
    clearTimeout(lookTimer.current);
    lookTimer.current = setTimeout(() => setDoveLook(null), 1900);
  }, []);
  useEffect(() => () => clearTimeout(lookTimer.current), []);

  const loadDay = useCallback(
    async (day: number) => {
      setStage({ day, phase: "loading" });
      sceneAudio.play("drawer");
      const result = await fetchDay(day);
      if (result.kind === "unauthorized") {
        setConnection("expired");
        return setStage(null);
      }
      if (result.kind === "unavailable") {
        setStage(null);
        void refresh();
        return;
      }
      if (result.kind === "error") return setStage({ day, phase: "error" });
      const content = result.data;
      if (!isAvailableDay(content)) return setStage(null);

      // A game is shown until the message has been revealed; a completed one
      // (e.g. closed before reading) goes straight to the message.
      const showActivity =
        content.game !== null && content.progress.revealedAt === null && content.progress.activityStatus !== "completed";
      setStage({ day, phase: showActivity ? "activity" : "message", content });
      // A failed save stays queued (and visible) for retry; both are idempotent.
      await save(day, "open");
      if (!showActivity) await save(day, "reveal");
    },
    [refresh, save],
  );

  const skipToMessage = useCallback(async () => {
    if (stage?.phase !== "activity") return;
    const { day, content } = stage;
    setStage({ day, phase: "message", content });
    await save(day, "skip");
    await save(day, "reveal");
  }, [stage, save]);

  /** Completion is saved immediately, before the recipient moves on. */
  const completeGame = useCallback(
    async (output?: TreeDecoration) => {
      if (stage?.phase !== "activity") return;
      const { day, content } = stage;
      const progress = {
        ...content.progress,
        activityStatus: "completed" as const,
        activityOutput: output ?? content.progress.activityOutput ?? null,
      };
      setStage((s) => (s && s.day === day && "content" in s ? { ...s, content: { ...s.content, progress } } : s));
      await save(day, "complete", output);
    },
    [stage, save],
  );

  const readMessage = useCallback(async () => {
    if (stage?.phase !== "activity") return;
    const { day, content } = stage;
    setStage({ day, phase: "message", content });
    await save(day, "reveal");
  }, [stage, save]);

  const replay = useCallback(() => {
    if (stage?.phase !== "message" || !stage.content.game) return;
    setStage({ ...stage, phase: "activity" });
  }, [stage]);

  function selectDay(day: number) {
    const entry = status.days.find((d) => d.day === day);
    if (!entry) return;
    if (entry.state === "locked") {
      const date = new Intl.DateTimeFormat(status.calendar.settings.language, { timeZone: tz, dateStyle: "long" })
        .format(new Date(entry.unlockAt));
      return setNote(fillText(text.lockedDay, { day, date }));
    }
    if (entry.state === "waiting") return setNote(text.waitForGift);
    setNote(null);
    void loadDay(day);
  }

  function closeStage() {
    const day = stage?.day;
    setStage(null);
    if (day === undefined) return;
    drawerRefs.current.get(day)?.focus({ preventScroll: true });
    sceneAudio.play("close");
    setSealing(day);
    lookAt(day);
  }

  const getOrigin = useCallback((day: number) => drawerRefs.current.get(day)?.getBoundingClientRect() ?? null, []);

  const today = openableToday(status, now);
  const opened = openedCount(status.days);
  // With nothing focused, the first arrow key picks up today's drawer (or the first one).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.key.startsWith("Arrow") || stage !== null) return;
      if (document.activeElement && document.activeElement !== document.body) return;
      const first = DRAWER_ORDER.find((n) => drawerRefs.current.has(n));
      const target = drawerRefs.current.get(today ?? first ?? 0);
      if (!target) return;
      e.preventDefault();
      target.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, today]);

  // The finale: only once the server says all 24 drawers are open.
  const finished = seasonFinished(status.days);
  const calendarId = status.calendar.id;
  const nearlyFinished = opened >= DRAWER_ORDER.length - 1;
  useEffect(() => {
    if (!nearlyFinished) return;
    void loadFinale().catch(() => undefined);
    void import("../finale/scene").catch(() => undefined);
  }, [nearlyFinished]);
  const finaleReady = finished && stage === null && intro === null && finale === null;
  useEffect(() => {
    if (!finaleReady) return;
    let seen = false;
    try {
      seen = localStorage.getItem(finaleKey(calendarId)) !== null;
    } catch {
      // No storage: the button is still there.
    }
    // Without a tap on this page yet the browser would keep it silent; the button starts it instead.
    if (seen || navigator.userActivation?.hasBeenActive === false) return;
    const id = setTimeout(() => setFinale(0), FINALE_PAUSE_MS);
    return () => clearTimeout(id);
  }, [finaleReady, calendarId]);
  const finaleSeen = useCallback(() => {
    try {
      localStorage.setItem(finaleKey(calendarId), "1");
    } catch {
      // Fine: it would only start by itself again next time.
    }
  }, [calendarId]);

  const saveBanner =
    pending.length > 0 ? (
      <div className={styles.banner} role="alert" data-testid="save-error">
        <span>{text.notSaved}</span>
        <button type="button" className={styles.button} onClick={() => void retryPending()}>
          {text.retry}
        </button>
      </div>
    ) : null;

  const swing = reduced ? SWING.reduced : intro ? SWING[intro] : SWING.none;

  return (
    <div
      ref={appRef}
      className={styles.app}
      data-theme={theme}
      data-intro-running={intro ?? undefined}
      data-finale={finale !== null ? (finalePhase ?? "hush") : undefined}
    >
      <SceneBackdrop paused={hidden} ambient={sound.prefs.ambient && !reduced} lit={opened} parallax={finePointer} />

      <main className={styles.main} inert={intro !== null || finale !== null}>
        <header className={styles.status}>
          <div className={styles.heading}>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.progress}>
              <span data-testid="opened-count">{fillText(text.openedProgress, { opened, total: status.days.length })}</span>
              <span aria-hidden="true"> · </span>
              <span data-testid="countdown" className={styles.countdown}>
                {countdownLine(status, now, text)}
              </span>
            </p>
          </div>
          <div className={styles.controls}>
            {finished ? (
              <button type="button" className={styles.primary} onClick={() => setFinale(0)}>
                {text.finaleOpen}
              </button>
            ) : today !== null && (
              <button type="button" className={styles.primary} onClick={() => selectDay(today)}>
                {text.openToday}
              </button>
            )}
            <SettingsMenu
              text={text}
              prefs={sound.prefs}
              onChange={sound.change}
              blocked={sound.blocked}
              theme={theme}
              onTheme={setTheme}
            >
              <SignOutButtons text={text} />
            </SettingsMenu>
          </div>
        </header>

        {connection === "expired" && (
          <div className={styles.banner} role="alert" data-testid="session-expired">
            <span>{text.sessionExpired}</span>
            <Link className={styles.button} href="/">
              {text.signInAgain}
            </Link>
          </div>
        )}
        {connection === "offline" && (
          <p className={styles.banner} role="status" data-testid="offline">
            {text.connectionLost}
          </p>
        )}
        {stage === null && saveBanner}

        <div className={styles.fit}>
        <Cabinet
          open={doorsOpen}
          timing={swing}
          lettering={lettering}
          doveLook={doveLook}
          doveRef={doveRef}
          tilt={finePointer && sound.prefs.ambient && !reduced && stage === null && finale === null}
          paused={hidden}
        >
          {status.days.length === 0 ? (
            <p className={styles.empty}>{text.noDays}</p>
          ) : (
            <div
              className={styles.grid}
              role="group"
              aria-label={title}
              onKeyDown={(e) => {
                // Arrow keys move between drawers as they appear; Tab still leaves the grid.
                const from = Number((e.target as HTMLElement).dataset.day);
                const to = drawerInDirection(from, e.key, (n) => drawerRefs.current.has(n));
                if (to === null) return;
                e.preventDefault();
                drawerRefs.current.get(to)?.focus();
              }}
            >
              <svg width="0" height="0" className={styles.defs} aria-hidden="true">
                <radialGradient id="seal-metal" cx="0.35" cy="0.3" r="0.8">
                  <stop offset="0" stopColor="#fff6d6" />
                  <stop offset="0.45" style={{ stopColor: "var(--seal-light)" }} />
                  <stop offset="1" style={{ stopColor: "var(--seal-dark)" }} />
                </radialGradient>
              </svg>
              {DRAWER_ORDER.map((n) => {
                const d = status.days.find((x) => x.day === n);
                if (!d) return <span key={n} className={styles.slot} aria-hidden="true" />;
                return (
                  <button
                    key={n}
                    type="button"
                    ref={(el) => {
                      if (el) drawerRefs.current.set(n, el);
                      else drawerRefs.current.delete(n);
                    }}
                    className={styles.drawer}
                    data-day={n}
                    data-state={d.state}
                    data-revealed={d.revealed || undefined}
                    data-today={n === today || undefined}
                    data-active={stage?.day === n || undefined}
                    data-sealing={sealing === n || undefined}
                    data-wreath={n === 24 || undefined}
                    onClick={() => selectDay(n)}
                    onAnimationEnd={(e) => {
                      if (e.animationName.includes("sealStamp")) setSealing(null);
                    }}
                  >
                    <span className={styles.face} aria-hidden="true">
                      <span className={styles.motif} />
                      <span className={styles.notch} />
                      {n === 24 && <Wreath />}
                      <span className={styles.number}>{n}</span>
                      {d.state === "opened" && (
                        <svg viewBox="-12 -12 24 24" className={styles.seal}>
                          <circle r="11" className={styles.sealDisc} />
                          <circle r="8.6" className={styles.sealRing} />
                          <path d={heartPath(0, 0.6, 11)} className={styles.sealHeart} />
                        </svg>
                      )}
                    </span>
                    <span className={styles.visuallyHidden}>
                      {`${fillText(text.dayLabel, { day: n })}, ${text[STATE_TEXT[d.state]]}`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Cabinet>
        </div>

        <p className={styles.note} role="status" data-testid="note">
          {note}
        </p>
      </main>

      {stage && (
        <DayStage
          stage={stage}
          text={text}
          banner={saveBanner}
          reduced={reduced}
          getOrigin={getOrigin}
          onClose={closeStage}
          onRetryLoad={() => void loadDay(stage.day)}
          onSkipToMessage={() => void skipToMessage()}
          onGameComplete={(output) => void completeGame(output)}
          onReadMessage={() => void readMessage()}
          onReplay={replay}
          onRevealed={() => sceneAudio.play("chime")}
        />
      )}

      {finale !== null && (
        <Finale
          key={finale}
          text={text}
          reduced={reduced}
          rootRef={appRef}
          drawerRefs={drawerRefs}
          doveRef={doveRef}
          onPhase={setFinalePhase}
          onSeen={finaleSeen}
          onReplay={() => {
            setFinalePhase(null);
            setFinale(finale + 1);
          }}
          onClose={() => {
            setFinale(null);
            setFinalePhase(null);
          }}
        />
      )}

      {curtain && (
        <Curtain
          state={curtain}
          reduced={reduced}
          duration={reduced ? CURTAIN_MS.reduced : CURTAIN_MS[intro ?? "returning"]}
        />
      )}
    </div>
  );
}

/** The gold wreath that frames drawer 24, as on every reference. */
function Wreath() {
  return (
    <svg viewBox="0 0 40 40" className={styles.wreath}>
      <path d={wreathPath(20, 20, 15.5, 22, 5.4)} />
      <path d={heartPath(20, 35.5, 5)} />
    </svg>
  );
}
