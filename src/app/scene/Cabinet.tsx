"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode, type Ref } from "react";
import { Dove, type DoveLook } from "./Dove";
import { HeartTree, Lamp, Gifts } from "./Props";
import { heartPath } from "./heart";
import { CoverEmblem, LeftPanelArt, RightPanelArt } from "./PanelArt";
import s from "./scene.module.css";

type Props = {
  /** Outer panels swung open. */
  open: boolean;
  /** Panel swing timing; 0 duration snaps (e.g. already open on refresh). */
  timing?: { delay: number; duration: number };
  /** Optional lettering on the inside of each panel (after login only). */
  lettering?: { left?: string; right?: string };
  doveLook?: DoveLook;
  doveRef?: Ref<HTMLDivElement>;
  /** Pointer-driven depth tilt (fine pointers, motion allowed, ambient on). */
  tilt?: boolean;
  /** Tab hidden: freeze the dove and lights. */
  paused?: boolean;
  /** The 24 drawers (or placeholders before login). */
  children: ReactNode;
};

/**
 * The keepsake cabinet in real CSS 3D: a box with depth, two hinged outer
 * panels (engraved inside, emblem outside), a fixed top frame with the dove,
 * and the heart tree, lamp, and gifts placed at their own depths around it.
 */
export function Cabinet({ open, timing = { delay: 0, duration: 0 }, lettering, doveLook = null, doveRef, tilt = false, paused = false, children }: Props) {
  const rigRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rig = rigRef.current;
    if (!tilt || !rig) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const x = e.clientX / window.innerWidth - 0.5;
        const y = e.clientY / window.innerHeight - 0.5;
        rig.style.setProperty("--tilt-x", `${(-y * 3).toFixed(2)}deg`);
        rig.style.setProperty("--tilt-y", `${(x * 5).toFixed(2)}deg`);
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      rig.style.removeProperty("--tilt-x");
      rig.style.removeProperty("--tilt-y");
    };
  }, [tilt]);

  const style = {
    "--swing-delay": `${timing.delay}ms`,
    "--swing-ms": `${timing.duration}ms`,
  } as CSSProperties;

  return (
    <div className={s.stage} data-paused={paused || undefined}>
      <div ref={rigRef} className={s.rig} data-tilt={tilt || undefined}>
        <div className={s.floor} aria-hidden="true" />
        <HeartTree className={s.tree} />
        <Lamp className={s.lamp} />

        <div className={s.cabinet} data-open={open || undefined} data-swing={timing.duration > 0 || undefined} style={style}>
          <div className={s.box} data-part="box">
            <span className={s.sideLeft} aria-hidden="true" />
            <span className={s.sideRight} aria-hidden="true" />
            <span className={s.sideTop} aria-hidden="true" />
            <span className={s.cornice} aria-hidden="true" />
            <div className={s.interior}>{children}</div>
            <span className={s.interiorGlow} aria-hidden="true" />
          </div>

          {(["left", "right"] as const).map((side) => (
            <div key={side} className={s.door} data-part="panel" data-side={side} aria-hidden="true">
              <div className={s.doorFront}>
                <span className={s.doorFrame} />
                <span className={s.emblemSlot}>
                  <CoverEmblem />
                </span>
              </div>
              <div className={s.doorBack}>
                <span className={s.doorFrame} />
                {lettering?.[side] && <span className={s.lettering}>{lettering[side]}</span>}
                {side === "left" ? <LeftPanelArt /> : <RightPanelArt />}
              </div>
              <span className={s.doorEdge} />
              {side === "right" && (
                <svg viewBox="-12 -12 24 24" className={s.clasp}>
                  <path d={heartPath(0, 0.5, 20)} />
                </svg>
              )}
            </div>
          ))}

          <div className={s.perch}>
            <Dove ref={doveRef} look={doveLook} />
          </div>
        </div>

        <Gifts className={s.giftsLeft} variant="left" />
        <Gifts className={s.giftsRight} variant="right" />
      </div>
    </div>
  );
}
