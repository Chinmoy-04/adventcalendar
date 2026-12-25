import { sceneAudio } from "../scene/audio";

/**
 * The finale's score, synthesized like the rest of the calendar's sound:
 * a heartbeat, a rise, a note per drawer, the break, the dove's climb, and
 * then "Silent Night" (Franz Xaver Gruber, 1818; public domain) on a music
 * box over soft strings. Effects and music each follow their own setting.
 */

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
/** D major: the key of the whole show. */
const HOME = 62;
const SCALE = [0, 2, 4, 7, 9];
const step = (i: number) => HOME + SCALE[i % 5]! + 12 * Math.floor(i / 5);

type Graph = { ctx: AudioContext; dry: AudioNode; wet: AudioNode };

/** A gain into the room: the given envelope, partly dry and partly through the reverb. */
function voice({ ctx, dry, wet }: Graph, t: number, peak: number, attack: number, decay: number, room = 1): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(dry);
  const send = ctx.createGain();
  send.gain.value = room;
  g.connect(send).connect(wet);
  return g;
}

function tone(g: Graph, out: AudioNode, freq: number, t: number, seconds: number, level = 1, type: OscillatorType = "sine", to?: number) {
  const osc = g.ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
  const l = g.ctx.createGain();
  l.gain.value = level;
  osc.connect(l).connect(out);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

function bell(g: Graph, note: number, t: number, vel: number, decay = 2.4) {
  const f = hz(note);
  [1, 2.01, 3.02, 5.4].forEach((r, i) => tone(g, voice(g, t, vel * [1, 0.3, 0.14, 0.07][i]!, 0.004, decay / (1 + i * 0.7)), f * r, t, decay));
}

function noise(g: Graph, seconds: number): AudioBufferSourceNode {
  const len = Math.round(g.ctx.sampleRate * seconds);
  const buf = g.ctx.createBuffer(1, len, g.ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = g.ctx.createBufferSource();
  src.buffer = buf;
  return src;
}

/** Filtered noise that swells and falls: wind, glitter, and whoosh. */
function wind(g: Graph, t: number, seconds: number, peak: number, from: number, to: number, attack = 0.5, q = 0.9) {
  const src = noise(g, seconds);
  const f = g.ctx.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + seconds);
  src.connect(f).connect(voice(g, t, peak, seconds * attack, seconds * (1 - attack)));
  src.start(t);
}

const fx = (play: (g: Graph, t: number) => void) => {
  const g = sceneAudio.graph("effects");
  if (g) play(g, g.ctx.currentTime + 0.01);
};

export const finaleSound = {
  heartbeat: () =>
    fx((g, t) => {
      for (const [at, vel] of [[0, 0.5], [0.24, 0.34]] as const) tone(g, voice(g, t + at, vel, 0.012, 0.3, 0.3), 74, t + at, 0.3, 1, "sine", 40);
    }),
  seal: (day: number) => fx((g, t) => bell(g, step(5 + (day % 10)), t, 0.014, 0.9)),
  rise: (seconds: number) =>
    fx((g, t) => {
      wind(g, t, seconds, 0.11, 180, 2600, 0.93);
      const out = voice(g, t, 0.07, seconds * 0.95, seconds * 0.05 + 0.2);
      for (const n of [HOME - 24, HOME - 12, HOME - 5]) tone(g, out, hz(n), t, seconds, 0.5, "triangle", hz(n + 5));
    }),
  drawer: (day: number) =>
    fx((g, t) => {
      bell(g, step(day - 1) - (day > 15 ? 12 : 0), t, 0.05, 1.5);
      wind(g, t, 0.45, 0.05, 500, 2400, 0.2);
    }),
  shatter: () =>
    fx((g, t) => {
      tone(g, voice(g, t, 0.6, 0.008, 1.6, 0.8), 95, t, 1.6, 1, "sine", 32);
      wind(g, t, 1.6, 0.26, 3600, 420, 0.02, 0.5);
      for (let i = 0; i < 16; i++) bell(g, step(10 + ((i * 7) % 15)), t + 0.04 + i * 0.045, 0.022, 1.3);
    }),
  storm: (seconds: number) =>
    fx((g, t) => {
      wind(g, t, seconds, 0.075, 420, 1500, 0.3);
      // Harp sweeps turning with the storm, each a little higher.
      for (let s = 0; s < Math.floor(seconds / 1.1); s++) {
        for (let i = 0; i < 10; i++) bell(g, step(i + s) + 12, t + s * 1.1 + i * 0.075, 0.015, 1);
      }
    }),
  land: (day: number) => fx((g, t) => bell(g, step((day - 1) % 15) + 12, t, 0.03, 1.8)),
  climb: (i: number) => fx((g, t) => bell(g, step(i), t, 0.055, 2.6)),
  ignite: () =>
    fx((g, t) => {
      tone(g, voice(g, t, 0.55, 0.01, 2.2, 1), 73.4, t, 2.2, 1, "sine", 36.7);
      wind(g, t, 2.8, 0.14, 5200, 900, 0.02, 0.4);
      const chord = voice(g, t, 0.11, 0.06, 4.5, 1);
      for (const n of [0, 7, 12, 16, 19, 24]) tone(g, chord, hz(HOME - 12 + n), t, 4.5, 0.3, "triangle");
      for (let i = 0; i < 18; i++) bell(g, step(6 + i), t + i * 0.05, 0.028, 2.4);
    }),
  firework: () =>
    fx((g, t) => {
      tone(g, voice(g, t, 0.09, 0.005, 0.5, 1), 120, t, 0.5, 1, "sine", 50);
      wind(g, t + 0.05, 1.1, 0.022, 5200, 2600, 0.05);
    }),
  ring: (day: number) => fx((g, t) => bell(g, step((day - 1) % 15) + 12, t, 0.07, 2.4)),
};

/* ───────────── Silent Night ───────────── */

// [semitones above the tonic, beats]
const G_A_G_E = [[7, 1.5], [9, 0.5], [7, 1], [4, 3]] as const;
const A_A = [[9, 2], [9, 1], [12, 1.5], [11, 0.5], [9, 1]] as const;
const MELODY: readonly (readonly [number, number])[] = [
  ...G_A_G_E, ...G_A_G_E,
  [14, 2], [14, 1], [11, 3], [12, 2], [12, 1], [7, 3],
  ...A_A, ...G_A_G_E, ...A_A, ...G_A_G_E,
  [14, 2], [14, 1], [17, 1.5], [14, 0.5], [11, 1], [12, 3], [16, 3],
  [12, 1], [7, 1], [4, 1], [7, 1.5], [5, 0.5], [2, 1], [0, 6],
];
const I = [0, 4, 7];
const IV = [-7, 0, 5];
const V = [-5, 2, 5];
const BARS = [I, I, I, I, V, V, I, I, IV, IV, I, I, IV, IV, I, I, V, V, I, I, I, V, I, I];
const BEAT = 0.62;

/** Plays the carol round and round until the returned function fades it out. */
export function startCarol(): () => void {
  let events: { beat: number; play: (g: Graph, t: number, pass: number) => void }[] = [];
  let beat = 0;
  for (const [n, len] of MELODY) {
    events.push({ beat, play: (g, t, pass) => {
      bell(g, HOME + 12 + n, t, 0.062, 1.2 + len * 0.7);
      if (pass % 2 === 1) bell(g, HOME + n, t, 0.03, 1.6);
    } });
    beat += len;
  }
  BARS.forEach((chord, bar) => {
    events.push({ beat: bar * 3, play: (g, t) => {
      const seconds = BEAT * 3 + 0.9;
      const lp = g.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 850;
      const v = g.ctx.createGain();
      v.gain.setValueAtTime(0.0001, t);
      v.gain.linearRampToValueAtTime(0.05, t + 0.8);
      v.gain.setValueAtTime(0.05, t + BEAT * 3 - 0.1);
      v.gain.linearRampToValueAtTime(0.0001, t + seconds);
      lp.connect(v);
      v.connect(g.dry);
      v.connect(g.wet);
      for (const n of chord) for (const cents of [0.997, 1.003]) tone(g, lp, hz(HOME - 12 + n) * cents, t, seconds, 0.32, "sawtooth");
      tone(g, voice(g, t, 0.1, 0.03, 2, 0.4), hz(HOME - 24 + chord[0]!), t, 2);
    } });
    for (const b of [1, 2]) events.push({ beat: bar * 3 + b, play: (g, t) => bell(g, HOME + chord[b]!, t, 0.016, 1.2) });
  });
  events = events.sort((a, b) => a.beat - b.beat);
  const LOOP = BARS.length * 3;

  let bus: GainNode | null = null;
  let start = 0;
  let next = 0;
  let pass = 0;
  const id = setInterval(() => {
    const g = sceneAudio.graph("music");
    if (!g) return;
    if (!bus) {
      bus = g.ctx.createGain();
      bus.connect(g.dry);
      start = g.ctx.currentTime + 0.1;
    }
    while (true) {
      const e = events[next]!;
      const at = start + (pass * LOOP + e.beat) * BEAT;
      if (at > g.ctx.currentTime + 0.5) break;
      if (at > g.ctx.currentTime - 0.1) e.play({ ctx: g.ctx, dry: bus, wet: g.wet }, Math.max(at, g.ctx.currentTime), pass);
      if (++next === events.length) {
        next = 0;
        pass++;
      }
    }
  }, 120);
  return () => {
    clearInterval(id);
    if (!bus) return;
    const t = bus.context.currentTime;
    bus.gain.setTargetAtTime(0, t, 0.35);
    const done = bus;
    setTimeout(() => done.disconnect(), 2500);
  };
}
