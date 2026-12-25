/**
 * The finale's clock. The whole show is a function of one time value (in
 * seconds), so it can be skipped to the end, paused while the tab is hidden,
 * and inspected frame by frame on the development page.
 */
export const DRAWERS = 24;

export const T = {
  /** A heartbeat, and one light running through the seals from 1 to 24. */
  beats: [0.7, 1.75, 2.8],
  sealRun: 0.9,
  sealRunEnd: 3.3,
  /** Drawers launch in day order, faster and faster. */
  launch: 3.8,
  launchEnd: 6.7,
  /** The dove leaves its perch for the first time. */
  takeOff: 6.5,
  /** The empty cabinet breaks into its own lacquer and gold. */
  shatter: 7.7,
  /** The pieces wind themselves into a tree, bottom to top. */
  weave: 11,
  weaveEnd: 15,
  /** The dove returns with the heart, and spirals up the dark tree. */
  climb: 15.2,
  climbEnd: 19.4,
  ignite: 20,
  words: 20.7,
  wordsEnd: 23.6,
  /** The dove settles on the last word. */
  doveHome: 25.2,
  end: 26,
} as const;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const outCubic = (x: number) => 1 - (1 - clamp01(x)) ** 3;

/** When day `day` (1–24) leaves the cabinet. Gaps shrink from about 0.3 s to 0.07 s. */
export function launchTime(day: number): number {
  return lerp(T.launch, T.launchEnd, ((day - 1) / (DRAWERS - 1)) ** 0.68);
}

/** Height of day `day`'s heart on the tree, 0 (lowest bough) to 1 (tip): evenly spaced along the garland. */
export function heartHeight(day: number): number {
  return 1 - Math.sqrt(1 - (0.05 + ((day - 1) / (DRAWERS - 1)) * 0.9));
}

/** When day `day`'s drawer reaches its bough and becomes a heart. */
export function landTime(day: number): number {
  return lerp(T.weave + 1.1, T.weaveEnd - 0.2, (day - 1) / (DRAWERS - 1));
}

/** How far up the tree the lights are burning at time `t`, 0 to 1 (they follow the dove). */
export function litHeight(t: number): number {
  return clamp01((t - T.climb - 0.25) / (T.climbEnd - T.climb)) * 1.06;
}
