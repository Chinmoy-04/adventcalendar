"use client";

/**
 * Optional scene audio (9A), synthesized in the browser with the Web Audio
 * API: an original, slow piano loop, a soft drawer slide, a reveal chime, and
 * a velvet curtain swish.
 * Nothing is downloaded or licensed; see ASSETS.md for provenance.
 *
 * Music is on by default but only plays after a user action has resumed the
 * AudioContext; on the sign-in page it is held silent until sign-in succeeds.
 * It pauses while the tab is hidden and never conveys information on its own.
 */

export type SoundEffect = "drawer" | "close" | "chime" | "curtain";
export type AudioSettings = { music: boolean; effects: boolean; muted: boolean };

const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);

// Original progression in F: Fmaj7 – Dm7 – B♭maj7 – C, two bars each.
const CHORDS = [
  { arp: [53, 57, 60, 64], bass: 41, melody: [69, 72, 76, 74] },
  { arp: [50, 53, 57, 60], bass: 38, melody: [77, 76, 74, 69] },
  { arp: [58, 62, 65, 69], bass: 46, melody: [74, 77, 69, 72] },
  { arp: [55, 60, 64, 67], bass: 36, melody: [76, 74, 72, 67] },
];
const ARP = [0, 1, 2, 3, 2, 1, 2, 3];
const EIGHTH = 60 / 62 / 2;
const STEPS = CHORDS.length * 16;

class SceneAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private fxBus!: GainNode;
  private reverb!: ConvolverNode;
  private settings: AudioSettings = { music: false, effects: false, muted: false };
  private configured = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private step = 0;
  private lastFx = new Map<SoundEffect, number>();
  private hidden = false;
  private held = false;
  private yielded = false;

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = typeof window === "undefined" ? undefined : window.AudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      this.master = ctx.createGain();
      this.master.gain.value = 0.7;
      const comp = ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(ctx.destination);

      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this.impulse(ctx, 2.6);
      const wet = ctx.createGain();
      wet.gain.value = 0.32;
      this.reverb.connect(wet).connect(this.master);

      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0;
      this.fxBus = ctx.createGain();
      this.fxBus.gain.value = 0.9;
      for (const bus of [this.musicBus, this.fxBus]) {
        bus.connect(this.master);
        bus.connect(this.reverb);
      }
      this.ctx = ctx;
      return ctx;
    } catch {
      return null;
    }
  }

  private impulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.round(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    return buf;
  }

  /**
   * Resume audio from a user action. Resolves false when the browser keeps it
   * blocked (or never answers), so the interface can say so.
   */
  async unlock(): Promise<boolean> {
    const ctx = this.ensure();
    if (!ctx) return false;
    try {
      await Promise.race([
        ctx.resume(),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 1200)),
      ]);
    } catch {
      return false;
    }
    if (ctx.state !== "running") return false;
    this.apply();
    return true;
  }

  /** Whether music may play: not when it has been muted or turned off in Sound & settings. */
  get musicAllowed(): boolean {
    return !this.configured || (this.settings.music && !this.settings.muted);
  }

  /** The audio graph for the finale's own score (src/app/finale/score.ts), or null while sound can't play. */
  graph(kind: "music" | "effects"): { ctx: AudioContext; dry: AudioNode; wet: AudioNode } | null {
    const { ctx, settings } = this;
    if (!ctx || ctx.state !== "running" || settings.muted || !settings[kind] || this.hidden) return null;
    return { ctx, dry: this.master, wet: this.reverb };
  }

  get running(): boolean {
    return this.ctx?.state === "running";
  }

  configure(next: AudioSettings) {
    this.settings = next;
    this.configured = true;
    if (this.ctx) this.apply();
  }

  /** Keep music silent (the sign-in page) until released; the context can still be unlocked meanwhile. */
  setHeld(held: boolean) {
    this.held = held;
    this.apply();
  }

  /** Fade the music out while another recording (the cassette) is playing. */
  setYielded(yielded: boolean) {
    this.yielded = yielded;
    this.apply();
  }

  setHidden(hidden: boolean) {
    this.hidden = hidden;
    const ctx = this.ctx;
    if (!ctx) return;
    if (hidden) void ctx.suspend().catch(() => undefined);
    else if (this.wantsSound()) void ctx.resume().catch(() => undefined);
    this.apply();
  }

  private wantsSound() {
    return !this.settings.muted && (this.settings.music || this.settings.effects);
  }

  private apply() {
    const ctx = this.ctx;
    if (!ctx) return;
    const playMusic =
      this.settings.music && !this.settings.muted && !this.hidden && !this.held && !this.yielded && ctx.state === "running";
    const t = ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(t);
    this.musicBus.gain.setTargetAtTime(playMusic ? 0.55 : 0, t, playMusic ? 0.8 : 0.25);
    if (playMusic && !this.timer) {
      this.nextTime = t + 0.1;
      this.timer = setInterval(() => this.schedule(), 120);
    } else if (!playMusic && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    while (this.nextTime < ctx.currentTime + 0.6) {
      const chord = CHORDS[Math.floor(this.step / 16)]!;
      const i = this.step % 16;
      const t = this.nextTime;
      this.piano(midi(chord.arp[ARP[i % 8]!]!), t, 0.045);
      if (i === 0 || i === 8) this.piano(midi(chord.bass), t, 0.07);
      if (i % 4 === 0) this.piano(midi(chord.melody[i / 4]!), t + 0.01, 0.075);
      this.step = (this.step + 1) % STEPS;
      this.nextTime += EIGHTH;
    }
  }

  /** A soft felt-piano tone from a few decaying partials. */
  private piano(freq: number, t: number, vel: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.01);
    g.gain.exponentialRampToValueAtTime(vel * 0.3, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(Math.min(5200, freq * 7), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(500, freq * 2), t + 1.6);
    lp.connect(g).connect(this.musicBus);
    [1, 2, 3, 4.02].forEach((ratio, k) => {
      const osc = ctx.createOscillator();
      const pg = ctx.createGain();
      osc.frequency.value = freq * ratio;
      pg.gain.value = [1, 0.4, 0.16, 0.07][k]!;
      osc.connect(pg).connect(lp);
      osc.start(t);
      osc.stop(t + 3.5);
    });
  }

  /** Quiet effects; repeated triggers within 300 ms are ignored so they never stack. */
  play(effect: SoundEffect) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running" || !this.settings.effects || this.settings.muted || this.hidden) return;
    const now = performance.now();
    if (now - (this.lastFx.get(effect) ?? 0) < 300) return;
    this.lastFx.set(effect, now);
    const t = ctx.currentTime + 0.01;
    if (effect === "chime") {
      // E5 then B5: an octave lower than the first version, for a warmer chime.
      this.bell(midi(76), t, 0.07);
      this.bell(midi(83), t + 0.14, 0.05);
    } else if (effect === "curtain") {
      this.swish(t);
    } else {
      this.slide(t, effect === "drawer");
    }
  }

  private bell(freq: number, t: number, vel: number) {
    const ctx = this.ctx!;
    [1, 2.76, 5.4, 8.93].forEach((ratio, k) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = freq * ratio;
      const v = vel * [1, 0.36, 0.16, 0.06][k]!;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6 / (1 + k * 0.6));
      osc.connect(g).connect(this.fxBus);
      osc.start(t);
      osc.stop(t + 2.8);
    });
  }

  /** A soft velvet swish: low, slowly opening filtered noise that fades out. */
  private swish(t: number) {
    const ctx = this.ctx!;
    const seconds = 1.3;
    const len = Math.round(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let last = 0;
      // Brownish noise sounds like heavy fabric rather than hiss.
      for (let i = 0; i < len; i++) {
        last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
        data[i] = last * 3.2;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(320, t);
    lp.frequency.exponentialRampToValueAtTime(1500, t + 0.55);
    lp.frequency.exponentialRampToValueAtTime(500, t + seconds);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(lp).connect(g).connect(this.fxBus);
    src.start(t);
    src.stop(t + seconds);
  }

  /** A short filtered-noise slide with a soft wooden knock. */
  private slide(t: number, opening: boolean) {
    const ctx = this.ctx!;
    const len = Math.round(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(opening ? 380 : 1100, t);
    bp.frequency.exponentialRampToValueAtTime(opening ? 1100 : 380, t + 0.32);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    src.connect(bp).connect(g).connect(this.fxBus);
    src.start(t);

    const knock = ctx.createOscillator();
    const kg = ctx.createGain();
    knock.frequency.setValueAtTime(140, t + (opening ? 0 : 0.28));
    knock.frequency.exponentialRampToValueAtTime(70, t + (opening ? 0.12 : 0.4));
    kg.gain.setValueAtTime(0, t);
    kg.gain.setValueAtTime(0.0001, t + (opening ? 0 : 0.28));
    kg.gain.linearRampToValueAtTime(0.08, t + (opening ? 0.01 : 0.29));
    kg.gain.exponentialRampToValueAtTime(0.0001, t + (opening ? 0.14 : 0.42));
    knock.connect(kg).connect(this.fxBus);
    knock.start(t);
    knock.stop(t + 0.5);
  }
}

export const sceneAudio = new SceneAudio();
