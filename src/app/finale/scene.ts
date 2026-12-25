import {
  AddEquation,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CustomBlending,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LatheGeometry,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OneFactor,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  QuadraticBezierCurve3,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  SrcAlphaFactor,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  ZeroFactor,
  type IUniform,
  type Material,
  type Object3D,
  type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { seeded } from "../scene/heart";
import {
  AURORA_FRAG,
  BURST_FRAG,
  DUST_FRAG,
  DUST_VERT,
  FIREWORK_FRAG,
  FIREWORK_VERT,
  LEAF_FRAG,
  LEAF_VERT,
  SCREEN_VERT,
  TRAIL_VERT,
  WORD_FRAG,
  WORD_VERT,
} from "./shaders";
import { clamp01, DRAWERS, heartHeight, landTime, launchTime, lerp, litHeight, outCubic, smooth, T } from "./timeline";

export type Box = { left: number; top: number; width: number; height: number };

/** Where everything stood on screen when the show began, so the 3D pieces take over in place. */
export type Origins = { cabinet: Box; panels: Box[]; drawers: Map<number, Box>; dove: Box | null };

export type Palette = { surface: string; raised: string; deep: string; trim: string; high: string; numeral: string };

/** One word of the message as laid out on the page. */
export type Word = { text: string; box: Box; font: string; ascent: number };

export type FinaleScene = {
  /** Draw the show at time `t` (seconds). */
  render: (t: number) => void;
  resize: () => void;
  /** Turn the tree by hand (radians). */
  turn: (by: number) => void;
  /** Pointer position, -0.5 to 0.5 on both axes, for a little parallax. */
  look: (x: number, y: number) => void;
  /** Hang one of the couple's photos in the air around the tree; `t` is the show time now. */
  addPhoto: (image: ImageBitmap, alt: string, index: number, t: number) => void;
  /** A tap at viewport pixels: brings a photo forward or puts it back, rings a heart, or sends up a firework. */
  tap: (x: number, y: number, t: number) => Touch;
  /** Whether a photo or heart is under the pointer. */
  over: (x: number, y: number) => boolean;
  /** Lower the pixel density when frames are slow. */
  soften: () => void;
  /** Viewport position where the dove lands: on top of the last word. */
  perch: () => { x: number; y: number };
  dispose: () => void;
};

export type Touch = { kind: "photo"; alt: string } | { kind: "back" } | { kind: "heart"; day: number } | { kind: "sky" };

type Options = {
  canvas: HTMLCanvasElement;
  origins: Origins;
  palette: Palette;
  words: Word[];
  /** A firework opened (for its soft pop). */
  onFirework: () => void;
};

const TAU = Math.PI * 2;
const TIERS = 7;
const TREE_WIDTH = 0.33;

/** Tree outline: seven tiers of boughs, each widest at its lower edge. `h` runs 0 to 1. */
function boughRadius(h: number): number {
  const f = (h * TIERS) % 1;
  return TREE_WIDTH * (1 - h) ** 0.9 * (1.06 - 0.4 * f) + 0.004;
}

/** The angle a turning piece still has to travel `rem` seconds before it settles (same as the shader's). */
function unwind(rem: number): number {
  const w = 0.7;
  const c = 3.4;
  return rem < c ? 0.5 * w * rem * rem : 0.5 * w * c * c + (rem - c) * w * c;
}

function rgb(css: string): Vector3 {
  const c = new Color().setStyle(css, "").convertLinearToSRGB();
  const raw = /^#([0-9a-f]{6})$/i.exec(css.trim());
  if (!raw) return new Vector3(c.r, c.g, c.b);
  const n = parseInt(raw[1]!, 16);
  return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** The calendar's heart, one unit wide. */
function heartShape(): Shape {
  const s = new Shape();
  s.moveTo(0, 0.18);
  s.bezierCurveTo(-0.08, 0.42, -0.5, 0.46, -0.5, 0.12);
  s.bezierCurveTo(-0.5, -0.12, -0.22, -0.28, 0, -0.46);
  s.bezierCurveTo(0.22, -0.28, 0.5, -0.12, 0.5, 0.12);
  s.bezierCurveTo(0.5, 0.46, 0.08, 0.42, 0, 0.18);
  return s;
}

const glowBlend = {
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: SrcAlphaFactor,
  blendDst: OneFactor,
  // Light adds to the page behind the canvas without covering it.
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;

function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/** One drawer front, matching the cabinet's: quilted lacquer, gold line, numeral, and seal. */
function drawerTexture(day: number, p: Palette, display: string): CanvasTexture {
  return paint(192, 160, (g) => {
    g.fillStyle = p.raised;
    g.fillRect(0, 0, 192, 160);
    g.strokeStyle = p.trim;
    g.globalAlpha = 0.2;
    g.lineWidth = 1.5;
    for (let i = -160; i < 192; i += 24) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 160, 160);
      g.moveTo(i + 160, 0);
      g.lineTo(i, 160);
      g.stroke();
    }
    g.globalAlpha = 0.9;
    g.lineWidth = 3;
    g.strokeRect(7, 7, 178, 146);
    g.globalAlpha = 1;
    g.fillStyle = p.deep;
    g.beginPath();
    g.arc(96, 0, 20, 0, Math.PI);
    g.fill();
    g.fillStyle = p.numeral;
    g.font = `500 74px ${display}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(day), 96, 92);
  });
}

export function createFinaleScene({ canvas, origins, palette, words, onFirework }: Options): FinaleScene {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 10, 10000);
  const trash: { dispose: () => void }[] = [renderer];
  const keep = <X extends { dispose: () => void }>(x: X): X => {
    trash.push(x);
    return x;
  };
  const rand = seeded(2412);
  const display = getComputedStyle(canvas).getPropertyValue("--font-display") || "serif";

  /* ───────────── Measures: world units are CSS pixels on the z = 0 plane ───────────── */

  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const sideways = H < 540 && W > H;
  const S = sideways ? H * 0.68 : Math.min(H * 0.575, W * 1.22);
  const cx = sideways ? W * 0.25 : 0;
  const baseY = sideways ? -H * 0.34 : -H * 0.215;
  const topY = baseY + S;
  const rv = Math.min(S * 0.56, W * 0.46);
  const D = H / 2 / Math.tan((35 / 2) * (Math.PI / 180));
  const toWorld = (b: Box) => ({ x: b.left + b.width / 2 - W / 2, y: H / 2 - b.top - b.height / 2, w: b.width, h: b.height });
  const cab = toWorld(origins.cabinet);
  let ratio = Math.min(window.devicePixelRatio || 1, 2);

  const high = rgb(palette.high);
  const u: Record<string, IUniform> = {
    uT: { value: 0 },
    uShatter: { value: T.shatter },
    uWeave: { value: T.weave },
    uS: { value: S },
    uRv: { value: rv },
    uBase: { value: baseY },
    uCx: { value: cx },
    uSpin: { value: 0 },
    uCab: { value: new Vector2(cab.x, cab.y) },
    uLit: { value: 0 },
    uPR: { value: ratio },
    uD: { value: D },
    uFlash: { value: 0 },
    uSurface: { value: rgb(palette.surface) },
    uRaised: { value: rgb(palette.raised) },
    uTrim: { value: rgb(palette.trim) },
    uHigh: { value: high },
    uView: { value: new Vector2(W, H) },
  };

  /* ───────────── Light for the solid pieces ───────────── */

  const pmrem = keep(new PMREMGenerator(renderer));
  const env = keep(pmrem.fromScene(new RoomEnvironment(), 0.04));
  scene.add(new HemisphereLight(0xffe9c8, 0x1a2440, 0.55));
  const key = new DirectionalLight(0xfff0d2, 2);
  key.position.set(-0.45, 0.75, 0.8);
  scene.add(key);

  const glowTex = keep(
    paint(128, 128, (g) => {
      const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, "rgb(255 244 214)");
      r.addColorStop(0.22, "rgb(255 208 128 / 0.62)");
      r.addColorStop(0.55, "rgb(255 170 80 / 0.16)");
      r.addColorStop(1, "rgb(255 150 60 / 0)");
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    }),
  );
  const glow = (size: number, tint = 0xffffff) => {
    const s = new Sprite(keep(new SpriteMaterial({ map: glowTex, color: tint, ...glowBlend })));
    s.scale.setScalar(size);
    scene.add(s);
    return s;
  };

  /* ───────────── Sky: aurora and bursts of light ───────────── */

  const screenQuad = keep(new PlaneGeometry(2, 2));
  const screen = (fragmentShader: string, uniforms: Record<string, IUniform>, order: number) => {
    const m = new Mesh(
      screenQuad,
      keep(
        new ShaderMaterial({
          vertexShader: SCREEN_VERT,
          fragmentShader,
          uniforms,
          ...glowBlend,
        }),
      ),
    );
    m.frustumCulled = false;
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const aurora = screen(AURORA_FRAG, { uT: u.uT!, uI: { value: 0 }, uAspect: { value: W / H } }, -20);
  const burst = screen(
    BURST_FRAG,
    { uT: u.uT!, uI: { value: 0 }, uRing: { value: 0 }, uReach: { value: Math.max(W, H) * 0.62 }, uView: u.uView!, uC: { value: new Vector2() }, uHigh: u.uHigh! },
    -10,
  );
  const uniformsOf = (m: Mesh | Points) => (m.material as ShaderMaterial).uniforms as Record<string, IUniform>;

  /* ───────────── The cabinet's pieces: lacquer leaves with gold edges, and gold dust ───────────── */

  /** A point on the closed cabinet (or one of its open panels) for a piece to start from. */
  const panels = origins.panels.map(toWorld).filter((b) => b.w > 4);
  const startPoint = (): [number, number, number] => {
    const b = panels.length > 0 && rand() < 0.3 ? panels[Math.floor(rand() * panels.length)]! : cab;
    return [b.x + (rand() - 0.5) * b.w, b.y + (rand() - 0.5) * b.h, rand() * 20];
  };

  const LEAVES = 4200;
  const leafGeo = keep(new InstancedBufferGeometry());
  {
    // base, tip, left, right; two faces folded along the vein.
    const corner = new Float32Array([0, 0, 0, 1, 0, 2, 0.42, 0.5, 1, 0, 0, 0, 0.42, -0.5, 1, 1, 0, 2]);
    leafGeo.setAttribute("aCorner", new BufferAttribute(corner, 3));
    leafGeo.setAttribute("position", new BufferAttribute(new Float32Array(18), 3));
    const start = new Float32Array(LEAVES * 3);
    const tree = new Float32Array(LEAVES * 4);
    const seed = new Float32Array(LEAVES * 4);
    const leaf = new Float32Array(LEAVES * 4);
    for (let i = 0; i < LEAVES; i++) {
      start.set(startPoint(), i * 3);
      // More pieces where the tree is wider; gathered toward each tier's lower edge.
      const u = rand();
      let h = 1 - Math.sqrt(1 - u * 0.9996);
      const tier = Math.floor(h * TIERS);
      h = (tier + ((h * TIERS) % 1) ** 1.25) / TIERS;
      const depth = 0.42 + 0.58 * Math.sqrt(rand());
      const r = boughRadius(h) * depth * S;
      const f = (h * TIERS) % 1;
      tree.set([rand() * TAU, r, baseY + h * S, h], i * 4);
      // Pieces keep their order in the storm: what whirls highest settles highest.
      seed.set([rand(), rand(), rand(), u * 0.9 + rand() * 0.1], i * 4);
      leaf.set([S * (0.036 + rand() * 0.03) * (1 - 0.5 * h), 0.1 + 0.55 * (1 - f) + rand() * 0.25, rand(), ((depth - 0.42) / 0.58) ** 1.3], i * 4);
    }
    leafGeo.setAttribute("aStart", new InstancedBufferAttribute(start, 3));
    leafGeo.setAttribute("aTree", new InstancedBufferAttribute(tree, 4));
    leafGeo.setAttribute("aSeed", new InstancedBufferAttribute(seed, 4));
    leafGeo.setAttribute("aLeaf", new InstancedBufferAttribute(leaf, 4));
    leafGeo.instanceCount = LEAVES;
  }
  const leaves = new Mesh(leafGeo, keep(new ShaderMaterial({ vertexShader: LEAF_VERT, fragmentShader: LEAF_FRAG, uniforms: u, side: DoubleSide })));
  leaves.frustumCulled = false;
  scene.add(leaves);

  const GARLAND = 1500;
  const FAIRY = 620;
  const MOTES = 900;
  const GARLAND_TURNS = 5.5;
  const DUST = GARLAND + FAIRY + MOTES;
  const dustGeo = keep(new BufferGeometry());
  {
    const start = new Float32Array(DUST * 3);
    const tree = new Float32Array(DUST * 4);
    const seed = new Float32Array(DUST * 4);
    const dot = new Float32Array(DUST * 4);
    for (let i = 0; i < DUST; i++) {
      start.set(startPoint(), i * 3);
      if (i < GARLAND) {
        const h = 1 - Math.sqrt(1 - (i / GARLAND) * 0.995);
        tree.set([h * GARLAND_TURNS * TAU + (rand() - 0.5) * 0.05, (garlandRadius(h) + (rand() - 0.5) * 0.008) * S, baseY + (h + (rand() - 0.5) * 0.008) * S, h], i * 4);
        dot.set([S * (0.007 + rand() * 0.008), 0, rand(), rand()], i * 4);
      } else if (i < GARLAND + FAIRY) {
        const h = 1 - Math.sqrt(1 - rand() * 0.998);
        tree.set([rand() * TAU, boughRadius(h) * (0.86 + rand() * 0.2) * S, baseY + h * S, h], i * 4);
        dot.set([S * (0.018 + rand() * 0.024), 1, rand(), rand() * 0.7], i * 4);
      } else {
        const h = rand();
        tree.set([rand() * TAU, S * (0.2 + rand() * 0.42), baseY + (h * 1.2 - 0.05) * S, h], i * 4);
        dot.set([S * (0.006 + rand() * 0.012), 2, rand(), rand()], i * 4);
      }
      seed.set([rand(), rand(), rand(), (1 - (1 - tree[i * 4 + 3]!) ** 2) * 0.88 + rand() * 0.12], i * 4);
    }
    dustGeo.setAttribute("position", new BufferAttribute(start, 3));
    dustGeo.setAttribute("aStart", new BufferAttribute(start, 3));
    dustGeo.setAttribute("aTree", new BufferAttribute(tree, 4));
    dustGeo.setAttribute("aSeed", new BufferAttribute(seed, 4));
    dustGeo.setAttribute("aDot", new BufferAttribute(dot, 4));
  }
  const dust = new Points(dustGeo, keep(new ShaderMaterial({ vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, uniforms: u, ...glowBlend })));
  dust.frustumCulled = false;
  scene.add(dust);

  /** The garland rests just outside the boughs, on a smooth cone. */
  function garlandRadius(h: number): number {
    return TREE_WIDTH * (1 - h) ** 0.9 * 0.98 + 0.012;
  }

  /* ───────────── The ground, trunk, and gifts ───────────── */

  const std = (color: string | number, metalness: number, roughness: number) => keep(new MeshStandardMaterial({ envMap: env.texture, color, metalness, roughness }));
  const goldMat = std(palette.trim, 1, 0.28);
  const lacquerMat = std(palette.raised, 0.15, 0.35);
  const deepMat = std(palette.surface, 0.15, 0.4);

  const discGeo = keep(new CircleGeometry(1, 48));
  const disc = (size: number, tex: Texture, extra: Partial<typeof glowBlend>, order: number) => {
    const m = new Mesh(discGeo, keep(new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, ...extra })));
    m.rotation.x = -Math.PI / 2;
    m.scale.set(size, size, 1);
    m.position.set(cx, baseY - S * 0.075, 0);
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const snowTex = keep(
    paint(128, 128, (g) => {
      const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, "rgb(196 208 230 / 0.95)");
      r.addColorStop(0.55, "rgb(150 168 202 / 0.6)");
      r.addColorStop(1, "rgb(120 140 180 / 0)");
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    }),
  );
  const snow = disc(S * 0.62, snowTex, {}, -5);
  const pool = disc(S * 0.56, glowTex, glowBlend, -4);

  const trunk = new Mesh(keep(new CylinderGeometry(S * 0.022, S * 0.03, S * 0.13, 12)), goldMat);
  trunk.position.set(cx, baseY - S * 0.02, 0);
  scene.add(trunk);

  const gifts: { group: Group; at: number }[] = [];
  const unit = keep(new BoxGeometry(1, 1, 1));
  const loop = keep(new TorusGeometry(0.16, 0.035, 8, 20));
  const giftSpots: [number, number, number, number, number, number][] = [
    // x, z, w, h, d, turn (fractions of the tree's height)
    [-0.25, 0.22, 0.1, 0.085, 0.09, 0.4],
    [-0.11, 0.33, 0.075, 0.055, 0.075, -0.25],
    [0.17, 0.3, 0.095, 0.1, 0.085, -0.35],
    [0.31, 0.16, 0.08, 0.06, 0.08, 0.5],
    [0.04, 0.38, 0.055, 0.05, 0.055, 0.2],
  ];
  giftSpots.forEach(([x, z, w, h, d, turnBy], i) => {
    const g = new Group();
    const box = new Mesh(unit, i % 2 ? deepMat : lacquerMat);
    box.scale.set(w, h, d);
    const wrapA = new Mesh(unit, goldMat);
    wrapA.scale.set(w * 0.16, h * 1.03, d * 1.03);
    const wrapB = new Mesh(unit, goldMat);
    wrapB.scale.set(w * 1.03, h * 1.03, d * 0.16);
    g.add(box, wrapA, wrapB);
    for (const side of [-1, 1]) {
      const bow = new Mesh(loop, goldMat);
      bow.scale.setScalar(w);
      bow.position.set(side * w * 0.14, h * 0.5 + w * 0.12, 0);
      bow.rotation.z = side * -0.6;
      bow.rotation.y = 0.5 * side;
      g.add(bow);
    }
    g.position.set(cx + x * S, baseY + (h / 2 - 0.075) * S, z * S);
    g.rotation.y = turnBy;
    scene.add(g);
    gifts.push({ group: g, at: T.weave + 2.2 + i * 0.28 });
  });

  /* ───────────── The 24 drawers, and the 24 hearts they become ───────────── */

  const heartGeo = keep(
    new ExtrudeGeometry(heartShape(), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.11, bevelSize: 0.06, bevelSegments: 6, curveSegments: 18 }),
  );
  heartGeo.translate(0, 0, -0.06);
  const plate = keep(new PlaneGeometry(0.62, 0.62));
  const sideMats = [lacquerMat, lacquerMat, lacquerMat, lacquerMat];

  type Piece = {
    day: number;
    from: ReturnType<typeof toWorld>;
    box: Mesh;
    heart: Group;
    metal: MeshStandardMaterial;
    halo: Sprite;
    at: number;
    land: number;
    slot: { ang: number; r: number; y: number; h: number };
    jitter: number;
    /** Show time of the last tap. */
    rung: number;
  };
  const pieces: Piece[] = [];
  for (let day = 1; day <= DRAWERS; day++) {
    const rect = origins.drawers.get(day);
    const from = rect ? toWorld(rect) : { x: cab.x, y: cab.y, w: cab.w / 5, h: cab.h / 7 };
    const face = keep(new MeshStandardMaterial({ envMap: env.texture, map: keep(drawerTexture(day, palette, display)), metalness: 0.1, roughness: 0.5, envMapIntensity: 0.4 }));
    const box = new Mesh(unit, [...sideMats, face, goldMat]);
    scene.add(box);

    const ruby = day % 2 === 0;
    const metal = keep(
      new MeshStandardMaterial(
        ruby
          ? { envMap: env.texture, color: 0xc01a36, metalness: 0.55, roughness: 0.2, emissive: 0x7a0718 }
          : { envMap: env.texture, color: 0xf0c468, metalness: 1, roughness: 0.2, emissive: 0x5a3208 },
      ),
    );
    const heart = new Group();
    heart.add(new Mesh(heartGeo, metal));
    const numeral = keep(
      paint(96, 96, (g) => {
        g.fillStyle = ruby ? "#ffe9b0" : "#5a1018";
        g.font = `600 58px ${display}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(String(day), 48, 50);
      }),
    );
    const label = new Mesh(plate, keep(new MeshBasicMaterial({ map: numeral, transparent: true, depthWrite: false })));
    label.position.z = 0.176;
    heart.add(label);
    scene.add(heart);

    const h = heartHeight(day);
    pieces.push({
      day,
      from,
      box,
      heart,
      metal,
      halo: glow(S * 0.16),
      at: launchTime(day),
      land: landTime(day),
      slot: { ang: h * GARLAND_TURNS * TAU, r: (garlandRadius(h) + 0.022) * S, y: baseY + (h - 0.012) * S, h },
      jitter: (day * 0.618) % 1,
      rung: -9,
    });
  }

  let spin = 0;
  let userSpin = 0;

  /** A drawer's flight: out of its slot, round the storm, home to its bough. */
  function drawerPosition(p: Piece, t: number, out: Vector3): Vector3 {
    const age = t - p.at;
    const landed = smooth(p.land - 2.3, p.land, t);
    const ang = p.slot.ang + spin - unwind(Math.max(p.land - t, 0));
    const r = lerp(rv * (0.5 + 0.62 * p.jitter), p.slot.r, landed);
    const yv = baseY + S * (0.06 + p.jitter * 0.95) + Math.sin(t * 1.4 + p.day) * S * 0.02;
    const y = lerp(yv, p.slot.y, landed);
    const pop = outCubic(age / 0.7);
    const k = smooth(0.35, 1.9, age);
    const bx = p.from.x + (p.from.x - cab.x) * pop * 0.5;
    const by = p.from.y + (p.from.y - cab.y) * pop * 0.3;
    const bz = pop * S * 0.42;
    return out.set(lerp(bx, cx + Math.sin(ang) * r, k), lerp(by, y, k), lerp(bz, Math.cos(ang) * r, k));
  }

  /* ───────────── Light trails ───────────── */

  const TAIL = 16;
  const DOVE_TAIL = 90;
  const trailCount = DRAWERS * TAIL + DOVE_TAIL;
  const trailPos = new Float32Array(trailCount * 3);
  const trailGlow = new Float32Array(trailCount * 2);
  const trailGeo = keep(new BufferGeometry());
  trailGeo.setAttribute("position", new BufferAttribute(trailPos, 3));
  trailGeo.setAttribute("aGlow", new BufferAttribute(trailGlow, 2));
  const trails = new Points(
    trailGeo,
    keep(new ShaderMaterial({ vertexShader: TRAIL_VERT, fragmentShader: DUST_FRAG, uniforms: u, ...glowBlend })),
  );
  trails.frustumCulled = false;
  scene.add(trails);

  /* ───────────── The dove, and the last heart ───────────── */

  const dove = new Group();
  const paper = keep(new MeshStandardMaterial({ envMap: env.texture, color: 0xe9dcc0, envMapIntensity: 0.35, roughness: 0.8, metalness: 0, side: DoubleSide, flatShading: true, emissive: 0x6a5a3c, emissiveIntensity: 0.55 }));
  const body = new Mesh(
    keep(
      new LatheGeometry(
        [[0, -0.36], [0.05, -0.3], [0.1, -0.14], [0.125, 0.04], [0.1, 0.2], [0.07, 0.28]].map(([x, y]) => new Vector2(x, y)),
        10,
      ),
    ),
    paper,
  );
  body.rotation.z = -Math.PI / 2;
  const head = new Mesh(keep(new SphereGeometry(0.085, 10, 8)), paper);
  head.position.set(0.31, 0.055, 0);
  const beak = new Mesh(keep(new ConeGeometry(0.024, 0.08, 6)), goldMat);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.42, 0.045, 0);
  const tailShape = new Shape();
  tailShape.moveTo(0, -0.04);
  for (let i = 0; i <= 5; i++) {
    const a = -0.5 + i * 0.2;
    tailShape.lineTo(-Math.cos(a) * (i % 2 ? 0.27 : 0.33), Math.sin(a) * 0.36);
  }
  tailShape.lineTo(0, 0.04);
  const tail = new Mesh(keep(new ShapeGeometry(tailShape)), paper);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(-0.27, 0.01, 0);
  dove.add(body, head, beak, tail);

  // Each wing is two hinged paper sections; the outer one follows a moment later.
  const innerShape = new Shape();
  innerShape.moveTo(0.17, 0);
  innerShape.lineTo(0.2, 0.3);
  innerShape.lineTo(-0.16, 0.3);
  innerShape.quadraticCurveTo(-0.2, 0.15, -0.13, 0);
  const outerShape = new Shape();
  outerShape.moveTo(0.2, 0);
  outerShape.quadraticCurveTo(0.17, 0.24, -0.06, 0.5);
  outerShape.lineTo(-0.08, 0.38);
  outerShape.lineTo(-0.16, 0.36);
  outerShape.lineTo(-0.15, 0.24);
  outerShape.lineTo(-0.21, 0.2);
  outerShape.lineTo(-0.16, 0);
  const innerGeo = keep(new ShapeGeometry(innerShape, 6));
  const outerGeo = keep(new ShapeGeometry(outerShape, 6));
  const wings = [1, -1].map((side) => {
    const hinge = new Group();
    hinge.position.set(0.02, 0.07, side * 0.05);
    hinge.scale.z = side;
    const inner = new Mesh(innerGeo, paper);
    inner.rotation.x = Math.PI / 2;
    const tip = new Group();
    tip.position.z = 0.3;
    const outer = new Mesh(outerGeo, paper);
    outer.rotation.x = Math.PI / 2;
    tip.add(outer);
    hinge.add(inner, tip);
    dove.add(hinge);
    return { hinge, tip };
  });
  scene.add(dove);
  const doveSize = Math.max(S * 0.17, 74);

  const topMat = keep(new MeshStandardMaterial({ envMap: env.texture, color: 0xd01f3c, metalness: 0.45, roughness: 0.16, emissive: 0xc01030, emissiveIntensity: 0.6 }));
  const topHeart = new Group();
  topHeart.add(new Mesh(heartGeo, topMat));
  const rim = new Mesh(heartGeo, goldMat);
  rim.scale.set(1.13, 1.13, 0.5);
  topHeart.add(rim);
  scene.add(topHeart);
  // The storm's burning core, seen between the whirling pieces.
  const core = [0.16, 0.42, 0.7].map((h, i) => {
    const s = glow(S * (0.42 + i * 0.16), 0xffb870);
    s.position.set(cx, baseY + S * h, 0);
    return s;
  });
  const topHalo = glow(S * 0.3);
  topHalo.renderOrder = -3;
  const topRose = glow(S * 0.5, 0xff8a9a);
  topRose.renderOrder = -3;
  const topAt = new Vector3(cx, topY + S * 0.035, 0);

  const perchAt = origins.dove ? toWorld(origins.dove) : { x: cab.x, y: cab.y + cab.h / 2, w: 60, h: 45 };
  const leave = new QuadraticBezierCurve3(
    new Vector3(perchAt.x, perchAt.y, 12),
    new Vector3(perchAt.x - S * 0.25, perchAt.y + S * 0.42, S * 0.5),
    new Vector3(-W * 0.72, H * 0.62, S * 0.2),
  );
  const CLIMB_TURNS = 2.25;
  const climbAngle = (k: number) => -0.95 - (1 - k) * CLIMB_TURNS * TAU;
  const climbPoint = (k: number, out: Vector3) => {
    const h = k * 1.0;
    const r = (boughRadius(Math.min(h, 0.99)) * 1.02 + 0.13) * S;
    const a = climbAngle(k);
    return out.set(cx + Math.sin(a) * r, baseY + S * (0.03 + h * 1.03), Math.cos(a) * r);
  };
  const arrive = new QuadraticBezierCurve3(new Vector3(-W * 0.75, H * 0.2, S * 0.5), new Vector3(-W * 0.35, -H * 0.05, S * 0.7), climbPoint(0, new Vector3()));
  const letter = findPerch();
  let homeward: CatmullRomCurve3 | null = null;

  /** World point on the z = 0 plane under a viewport position, for the present camera. */
  function under(x: number, y: number): Vector3 {
    const p = new Vector3((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(camera);
    const dir = p.sub(camera.position);
    return camera.position.clone().addScaledVector(dir, -camera.position.z / dir.z);
  }

  function dovePosition(t: number, out: Vector3): boolean {
    if (t < T.takeOff) return false;
    if (t < T.takeOff + 2.1) {
      leave.getPoint(((t - T.takeOff) / 2.1) ** 1.6, out);
      return true;
    }
    if (t < T.climb - 1.3) return false;
    if (t < T.climb) {
      arrive.getPoint(clamp01((t - T.climb + 1.3) / 1.3), out);
      return true;
    }
    const k = clamp01((t - T.climb) / (T.climbEnd - T.climb));
    climbPoint(k, out);
    if (t > T.climbEnd) {
      // Lean in and set the heart down.
      const lean = smooth(T.climbEnd, T.ignite, t);
      out.lerp(new Vector3(cx - S * 0.13, topAt.y + S * 0.05, S * 0.06), lean);
    }
    if (t > T.ignite + 0.1) {
      if (!homeward) {
        const end = under(letter.x, letter.y - doveSize * 0.3);
        homeward = new CatmullRomCurve3([
          new Vector3(cx - S * 0.13, topAt.y + S * 0.05, S * 0.06),
          new Vector3(cx - S * 0.36, topAt.y - S * 0.06, S * 0.12),
          new Vector3(cx - S * 0.4, baseY + S * 0.6, -S * 0.3),
          new Vector3(cx + S * 0.25, baseY + S * 0.5, -S * 0.42),
          new Vector3(end.x + S * 0.3, end.y + S * 0.42, S * 0.1),
          new Vector3(end.x + S * 0.1, end.y + S * 0.12, S * 0.05),
          end,
        ]);
      }
      const h = clamp01((t - T.ignite - 0.1) / (T.doveHome - T.ignite - 0.1));
      homeward.getPoint(1 - (1 - h) ** 1.35, out);
    }
    return t < T.doveHome;
  }

  /* ───────────── The couple's photos ───────────── */

  type Photo = { mesh: Mesh; paper: MeshBasicMaterial; alt: string; w: number; h: number; i: number; born: number; start: Vector3; near: number };
  const photos: Photo[] = [];
  let held: Photo | null = null;
  const narrow = W < 700;
  const cardEdge = keep(new MeshBasicMaterial({ color: 0xcaa45c }));

  function addPhoto(image: ImageBitmap, alt: string, i: number, t: number) {
    // Large enough to stay sharp when it is brought forward.
    const k = Math.min(1, 720 / Math.max(image.width, image.height));
    const iw = Math.round(image.width * k);
    const ih = Math.round(image.height * k);
    const rim = Math.round(Math.max(iw, ih) * 0.045);
    const tex = keep(
      paint(iw + rim * 2, ih + rim * 2, (g) => {
        g.fillStyle = "#fbf3e0";
        g.fillRect(0, 0, iw + rim * 2, ih + rim * 2);
        g.drawImage(image, rim, rim, iw, ih);
        g.strokeStyle = "#c89f52";
        g.lineWidth = Math.max(2, rim * 0.14);
        g.strokeRect(rim * 0.62, rim * 0.62, iw + rim * 0.76, ih + rim * 0.76);
      }),
    );
    const paper = keep(new MeshBasicMaterial({ map: tex }));
    const mesh = new Mesh(unit, [cardEdge, cardEdge, cardEdge, cardEdge, paper, paper]);
    const aspect = (iw + rim * 2) / (ih + rim * 2);
    // Every photo gets the same area, whatever its shape.
    const size = S * (narrow ? 0.135 : 0.165);
    const from = pieces[(i * 7) % pieces.length]!.from;
    mesh.visible = false;
    scene.add(mesh);
    photos.push({
      mesh,
      paper,
      alt,
      w: size * Math.sqrt(aspect),
      h: size / Math.sqrt(aspect),
      i,
      born: Math.max(t, T.shatter + 0.15 + (i % 7) * 0.07),
      start: new Vector3(from.x, from.y, 10),
      near: 0,
    });
  }

  /** Out of the drawers, round in the storm, then a slow wide ring about the tree. */
  function photoPosition(p: Photo, t: number, out: Vector3): Vector3 {
    const age = t - p.born;
    const settled = smooth(T.weave + 1.2, T.climb, t);
    // A different step from the angle's, so neighbours hang at different heights.
    const place = (p.i * 0.7549 + 0.1) % 1;
    const ang = p.i * 2.39996 + 0.075 * (t - T.weave) + userSpin * 0.6 - unwind(Math.max(T.climb - t, 0)) * 0.8;
    const rx = lerp(rv * 1.1, sideways ? W * 0.19 : narrow ? W * 0.35 : Math.min(S * 0.98, W * 0.42), settled);
    const rz = lerp(rv, S * 0.5, settled);
    const low = narrow ? 0.4 : 0.24;
    const y = baseY + S * (lerp(place, low + place * (0.9 - low), settled) + 0.012 * Math.sin(t * 0.8 + p.i * 2));
    const k = smooth(0.2, 1.8, age);
    const pop = outCubic(age / 0.9);
    out.set(p.start.x * (1 + pop * 0.4), p.start.y, pop * S * 0.5);
    return out.set(lerp(out.x, cx + Math.sin(ang) * rx, k), lerp(out.y, y, k), lerp(out.z, Math.cos(ang) * rz, k));
  }

  function hangPhotos(t: number, dt: number, lit: number) {
    for (const p of photos) {
      const age = t - p.born;
      p.mesh.visible = age > 0;
      if (age <= 0) continue;
      photoPosition(p, t, tmp);
      p.near += ((p === held ? 1 : 0) - p.near) * (1 - Math.exp(-dt * 6));
      const whirl = (1 - smooth(T.weave, T.climb - 0.5, t)) * Math.max(0, 1 - p.near);
      const grow = outCubic(age / 0.8);
      // Brought forward: half way to the camera, so it stands clear of the tree and lights.
      const apparent = Math.min((H * 0.6) / p.h, (W * 0.84) / p.w);
      const front = tmp3.set(0, sideways ? 0 : 0.2, 0.5).unproject(camera).sub(camera.position).normalize();
      tmp2.copy(camera.position).addScaledVector(front, D * 0.5);
      const e = p.near * p.near * (3 - 2 * p.near);
      p.mesh.position.copy(tmp).lerp(tmp2, e);
      const scale = lerp(grow, apparent * 0.5, e);
      p.mesh.scale.set(p.w * scale, p.h * scale, S * 0.006);
      p.mesh.quaternion.copy(camera.quaternion);
      p.mesh.rotateY(whirl * (age * 2.2 + p.i) + (1 - e) * 0.28 * Math.sin(t * 0.5 + p.i));
      p.mesh.rotateZ((1 - e) * (0.09 * Math.sin(p.i * 5.3) + 0.03 * Math.sin(t * 0.9 + p.i)) + whirl * 0.5 * Math.sin(age * 1.7 + p.i));
      // Dim while the tree waits in the dark; those behind it stay a little quieter.
      const back = smooth(-S * 0.5, S * 0.3, tmp.z);
      const day = lerp(1, lerp(0.3, 1, lit), smooth(T.weave, T.climb, t));
      p.paper.color.setScalar(lerp(day * lerp(0.62, 1, back), 1, e));
    }
  }

  function photoUnder(x: number, y: number): Photo | null {
    let best: Photo | null = null;
    for (const p of photos) {
      if (!p.mesh.visible) continue;
      tmp.copy(p.mesh.position).project(camera);
      const near = D / Math.max(1, camera.position.distanceTo(p.mesh.position));
      const dx = Math.abs(((tmp.x + 1) / 2) * W - x);
      const dy = Math.abs(((1 - tmp.y) / 2) * H - y);
      // At least a fingertip wide; photos behind the boughs can't be reached.
      if (dx > Math.max(24, (p.mesh.scale.x * near) / 2) || dy > Math.max(24, (p.mesh.scale.y * near) / 2)) continue;
      if (p.mesh.position.z < 0 && Math.abs(p.mesh.position.x - cx) < S * TREE_WIDTH * (1 - (p.mesh.position.y - baseY) / S)) continue;
      if (!best || p.mesh.position.z > best.mesh.position.z) best = p;
    }
    return best;
  }

  /* ───────────── The words ───────────── */

  const wordGeo = keep(new BufferGeometry());
  /** The words drawn to an offscreen canvas exactly where the page lays them out. */
  function wordPixels(scale: number, only = words) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(W * scale);
    c.height = Math.ceil(H * scale);
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.scale(scale, scale);
    g.fillStyle = "#fff";
    for (const w of only) {
      g.font = w.font;
      g.fillText(w.text, w.box.left, w.box.top + w.ascent);
    }
    return g.getImageData(0, 0, c.width, c.height);
  }
  {
    const scale = 0.75;
    const img = wordPixels(scale);
    const inked: number[] = [];
    for (let i = 3; i < img.data.length; i += 4) if (img.data[i]! > 120) inked.push((i - 3) / 4);
    const n = Math.min(inked.length, 3400);
    const spot = new Float32Array(n * 4);
    const left = Math.min(...words.map((w) => w.box.left));
    const right = Math.max(...words.map((w) => w.box.left + w.box.width));
    for (let i = 0; i < n; i++) {
      const at = inked[Math.floor(rand() * inked.length)]!;
      const x = ((at % img.width) + rand()) / scale;
      const y = (Math.floor(at / img.width) + rand()) / scale;
      spot.set([x - W / 2, H / 2 - y, (x - left) / Math.max(1, right - left), rand()], i * 4);
    }
    wordGeo.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
    wordGeo.setAttribute("aSpot", new BufferAttribute(spot, 4));
  }
  const from = new Vector2();
  const wordPoints = new Points(
    wordGeo,
    keep(
      new ShaderMaterial({
        vertexShader: WORD_VERT,
        fragmentShader: WORD_FRAG,
        uniforms: { uT: u.uT!, uPR: u.uPR!, uView: u.uView!, uWords: { value: T.words }, uFrom: { value: from } },
        depthTest: false,
        ...glowBlend,
      }),
    ),
  );
  wordPoints.frustumCulled = false;
  wordPoints.renderOrder = 20;
  scene.add(wordPoints);

  /** The highest ink near the end of the line: somewhere for a dove to sit. */
  function findPerch(): { x: number; y: number } {
    // When the message wraps, the first line: a dove on a lower one would cover the letters above it.
    const last = words.filter((w) => Math.abs(w.box.top - words[0]!.box.top) < 4).at(-1);
    if (!last) return { x: W / 2, y: H * 0.8 };
    const x = last.box.left + last.box.width * 0.72;
    const img = wordPixels(1, [last]);
    for (let y = Math.max(0, Math.floor(last.box.top)); y < last.box.top + last.box.height && y < img.height; y++) {
      for (let dx = -5; dx <= 5; dx++) {
        if (img.data[(y * img.width + Math.round(x) + dx) * 4 + 3]! > 120) return { x, y };
      }
    }
    return { x, y: last.box.top + last.box.height * 0.4 };
  }

  /* ───────────── Heart fireworks ───────────── */

  const fireGeo = keep(new BufferGeometry());
  {
    const SPARKS = 150;
    const LAGS = 5;
    const outline = heartShape().getSpacedPoints(110);
    const dir = new Float32Array(SPARKS * LAGS * 3);
    const spark = new Float32Array(SPARKS * LAGS * 3);
    for (let i = 0; i < SPARKS; i++) {
      const p = outline[i % outline.length]!;
      const k = i < 110 ? 1 + (rand() - 0.5) * 0.08 : 0.35 + rand() * 0.4;
      const z = (rand() - 0.5) * 0.25;
      const phase = rand();
      const size = 5 + rand() * 5;
      for (let j = 0; j < LAGS; j++) {
        dir.set([p.x * k, p.y * k, z], (i * LAGS + j) * 3);
        spark.set([j * 0.035, size * (1 - j * 0.14), phase], (i * LAGS + j) * 3);
      }
    }
    fireGeo.setAttribute("position", new BufferAttribute(new Float32Array(SPARKS * LAGS * 3), 3));
    fireGeo.setAttribute("aDir", new BufferAttribute(dir, 3));
    fireGeo.setAttribute("aSpark", new BufferAttribute(spark, 3));
  }
  const FIRE_COLORS = [new Vector3(1, 0.36, 0.44), new Vector3(1, 0.76, 0.36), new Vector3(1, 0.62, 0.7), new Vector3(1, 0.92, 0.7)];
  const rockets = Array.from({ length: 14 }, () => {
    const m = new Points(
      fireGeo,
      keep(
        new ShaderMaterial({
          vertexShader: FIREWORK_VERT,
          fragmentShader: FIREWORK_FRAG,
          uniforms: { uAge: { value: 0 }, uSize: { value: 1 }, uPos: { value: new Vector3() }, uColor: { value: FIRE_COLORS[0] }, uPR: u.uPR! },
          ...glowBlend,
        }),
      ),
    );
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return m;
  });
  const LIFE = 2.9;
  const OPENING = 9;
  const showTime = (k: number) => (k < OPENING ? T.ignite + 0.1 + k * 0.3 : T.end + 0.5 + (k - OPENING) * 2.1);
  let lastShow = -1;
  const taps: { at: number; pos: Vector3; size: number; color: number }[] = [];

  function light(slot: Points | undefined, age: number, pos: Vector3, size: number, color: number) {
    if (!slot) return;
    const un = uniformsOf(slot);
    un.uAge!.value = age;
    (un.uPos!.value as Vector3).copy(pos);
    un.uSize!.value = size;
    un.uColor!.value = FIRE_COLORS[color % FIRE_COLORS.length];
    slot.visible = true;
  }

  function fireworks(t: number) {
    for (const r of rockets) r.visible = false;
    let next = 0;
    const from = t < T.end ? 0 : Math.max(0, OPENING + Math.floor((t - LIFE - T.end - 0.5) / 2.1));
    for (let k = from; showTime(k) <= t && next < 10; k++) {
      const age = t - showTime(k);
      if (age > LIFE) continue;
      if (k > lastShow) {
        lastShow = k;
        if (age < 0.2) onFirework();
      }
      const r = seeded(k * 77 + 5);
      const side = k % 2 ? 1 : -1;
      const x = side * W * (0.14 + r() * 0.3);
      const y = H * (0.12 + r() * 0.3);
      light(rockets[next++], age, tmp.set(x * 1.25, y * 1.25, -S * 0.6), Math.min(W * 0.5, S * (0.34 + r() * 0.24)), k);
    }
    for (let i = taps.length - 1; i >= 0; i--) {
      const tap = taps[i]!;
      if (t - tap.at > LIFE) taps.splice(i, 1);
      else light(rockets[next++], t - tap.at, tap.pos, tap.size, tap.color);
    }
  }

  /* ───────────── One frame ───────────── */

  const tmp = new Vector3();
  const tmp2 = new Vector3();
  const tmp3 = new Vector3();
  const basis = new Matrix4();
  const gaze = new Vector2();
  const gazeTo = new Vector2();
  const sizes = () => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    u.uPR!.value = ratio;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  };
  sizes();

  function moveCamera(t: number) {
    gaze.lerp(gazeTo, 0.05);
    const lift = smooth(T.shatter, T.weave + 1, t);
    const back = smooth(T.launch, T.shatter + 0.5, t) - smooth(T.weave, T.climbEnd, t);
    // Two jolts: the cabinet giving way, and the tree catching light.
    const jolt = [T.shatter, T.ignite].reduce((s, at) => s + (t > at ? Math.exp(-(t - at) * 4.2) : 0), 0);
    const tremble = smooth(T.launchEnd - 1, T.shatter, t) * (t < T.shatter ? 0.35 : 0);
    const shake = (jolt + tremble) * S * 0.012;
    const drift = smooth(T.shatter, T.weave, t);
    camera.position.set(
      drift * D * (0.035 * Math.sin(t * 0.21) + gaze.x * 0.12) + Math.sin(t * 71) * shake,
      D * (0.15 * lift - gaze.y * 0.05 * drift) + Math.cos(t * 83) * shake,
      D * (1 + back * 0.12),
    );
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
  }

  let lastT = -1;
  function render(t: number) {
    // Only the photos' coming and going is eased frame by frame; the rest follows the clock.
    const dt = lastT < 0 ? 0.016 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    moveCamera(t);
    spin = 0.13 * Math.max(0, t - T.weave) + userSpin;
    const lit = litHeight(t);
    const flash = t > T.ignite ? Math.exp(-(t - T.ignite) * 1.7) : 0;
    u.uT!.value = t;
    u.uSpin!.value = spin;
    u.uLit!.value = lit;
    u.uFlash!.value = flash;

    leaves.visible = dust.visible = t >= T.shatter;

    // Sky.
    const sky = uniformsOf(aurora);
    sky.uI!.value = 0.12 * smooth(T.weave, T.climb, t) + 0.62 * smooth(T.ignite, T.ignite + 3.5, t);
    aurora.visible = (sky.uI!.value as number) > 0.001;
    const b = uniformsOf(burst);
    const storm = smooth(T.shatter + 0.4, T.shatter + 1.8, t) * (1 - smooth(T.weave + 1, T.weaveEnd - 0.6, t));
    core.forEach((s, i) => {
      s.visible = storm > 0;
      (s.material as SpriteMaterial).opacity = storm * (0.75 + 0.2 * Math.sin(t * 5 + i * 2));
    });
    const swell = smooth(T.launch, T.shatter, t) ** 2;
    if (t < T.climb) {
      b.uI!.value = t < T.shatter ? swell * 0.85 : 1.5 * Math.exp(-(t - T.shatter) * 1.5) + 0.3 * storm;
      b.uRing!.value = Math.max(0, t - T.shatter) * 0.9;
      (b.uC!.value as Vector2).set(cab.x, cab.y);
    } else {
      tmp.copy(topAt).project(camera);
      b.uI!.value = t < T.ignite ? 0 : 0.24 + 0.95 * Math.exp(-(t - T.ignite) * 1.25);
      b.uRing!.value = Math.max(0, t - T.ignite) * 0.8;
      (b.uC!.value as Vector2).set((tmp.x * W) / 2, (tmp.y * H) / 2);
    }
    burst.visible = (b.uI!.value as number) > 0.004;

    // Ground.
    const ground = smooth(T.weave, T.weave + 2.5, t);
    (snow.material as MeshBasicMaterial).opacity = 0.75 * ground;
    (pool.material as MeshBasicMaterial).opacity = Math.min(1, 0.6 * clamp01(lit * 1.5) + flash * 0.5);
    trunk.scale.setScalar(Math.max(ground, 0.0001));
    trunk.visible = ground > 0;
    for (const g of gifts) {
      const k = outCubic((t - g.at) / 0.9);
      g.group.visible = k > 0;
      g.group.scale.setScalar(Math.max(k * S, 0.0001));
    }
    const bright = lerp(0.25, 0.6, Math.max(smooth(T.weave, T.shatter, t), clamp01(lit * 4)));
    goldMat.envMapIntensity = lacquerMat.envMapIntensity = deepMat.envMapIntensity = bright;

    // Drawers and hearts, each with its tail of light.
    let n = 0;
    const mark = (at: Vector3, size: number, alpha: number) => {
      at.toArray(trailPos, n * 3);
      trailGlow[n * 2] = size;
      trailGlow[n * 2 + 1] = alpha;
      n++;
    };
    for (const p of pieces) {
      const age = t - p.at;
      const flying = age >= 0 && t < p.land;
      p.box.visible = flying;
      p.heart.visible = t >= p.land - 0.12;
      drawerPosition(p, t, tmp);
      if (flying) {
        const settle = smooth(p.land - 1.4, p.land, t);
        const size = lerp(1, 0.24, smooth(0.5, 3.4, age)) * (1 - 0.6 * settle);
        p.box.scale.set(p.from.w * size, p.from.h * size, p.from.w * 0.62 * size);
        p.box.position.copy(tmp);
        const roll = smooth(0.25, 1.4, age) * age;
        p.box.rotation.set(roll * (1.5 + p.jitter), roll * (2.1 - p.jitter), roll * 0.7);
      }
      if (p.heart.visible) {
        const grow = outCubic((t - p.land + 0.12) / 0.7);
        // Rung by hand, or by the ripple that runs up the tree when the dove lands.
      const ripple = t - T.doveHome - p.day * 0.045;
      const rung = Math.max(0, 1 - (t - p.rung) / 0.9, ripple > 0 ? 1 - ripple / 0.9 : 0);
        const on = smooth(p.slot.h - 0.02, p.slot.h + 0.05, lit);
        p.heart.position.copy(tmp);
        p.heart.scale.setScalar(S * 0.068 * (1 - 0.25 * p.slot.h) * (grow + 0.25 * Math.sin(grow * Math.PI)) * (1 + rung * 0.55));
        p.heart.rotation.set(0, p.slot.ang + spin + 0.12 * Math.sin(t * 0.9 + p.day), 0.05 * Math.sin(t * 1.1 + p.day * 2) + rung * Math.sin(rung * 20) * 0.35);
        p.metal.envMapIntensity = lerp(0.25, 1.25, on);
        p.metal.emissiveIntensity = lerp(0.12, 0.75, on) + flash * 1.2 + rung * 1.6;
      }
      // A flash as each drawer turns into its heart, then a small steady glow.
      const pop = t > p.land - 0.15 ? Math.exp(-Math.max(0, t - p.land) * 3.2) : 0;
      p.halo.position.copy(tmp);
      p.halo.visible = age > 0;
      const carry = flying ? 0.5 * smooth(0, 0.3, age) : 0;
      (p.halo.material as SpriteMaterial).opacity = Math.max(carry, pop, 0.3 * smooth(p.slot.h, p.slot.h + 0.05, lit) + Math.max(0, 1 - (t - p.rung) / 0.9));
      p.halo.scale.setScalar(S * (0.13 + pop * 0.17));
      for (let j = 0; j < TAIL; j++) {
        const back = t - j * 0.035;
        const alive = back > p.at && t < p.land + 0.4;
        if (alive) drawerPosition(p, Math.min(back, p.land), tmp2);
        mark(tmp2, S * 0.032 * (1 - j / TAIL), alive ? 0.5 * (1 - j / TAIL) * clamp01((p.land + 0.4 - t) / 0.4) : 0);
      }
    }

    hangPhotos(t, dt, clamp01(litHeight(t)));

    // The dove.
    const airborne = dovePosition(t, tmp);
    dove.visible = airborne;
    const carrying = t > T.climb - 1.3 && t < T.ignite;
    if (airborne) {
      const steady = t > T.climbEnd && t < T.ignite + 0.1;
      const ok = dovePosition(t + 0.05, tmp2);
      const ahead = ok && !steady ? tmp3.copy(tmp2).sub(tmp) : tmp3.set(1, 0.15, 0.1);
      if (ahead.lengthSq() < 0.0001) ahead.set(-1, 0, 0);
      ahead.normalize();
      // Birds keep fairly level however steeply they climb.
      ahead.y *= 0.6;
      ahead.normalize();
      const up = new Vector3(0, 1, 0).addScaledVector(ahead, -ahead.y).normalize();
      basis.makeBasis(ahead, up, new Vector3().crossVectors(ahead, up));
      dove.quaternion.setFromRotationMatrix(basis);
      const grown = lerp(perchAt.w / 0.8, doveSize, smooth(T.takeOff, T.takeOff + 0.6, t));
      const landing = smooth(T.doveHome - 0.25, T.doveHome, t);
      dove.scale.setScalar(grown * (1 - 0.25 * landing));
      const beat = Math.sin(t * 13);
      dove.position.copy(tmp).y += beat * -0.03 * grown;
      for (const w of wings) {
        w.hinge.rotation.x = -(beat * 0.75 + 0.22);
        w.tip.rotation.x = -(Math.sin(t * 13 - 0.9) * 0.6 - 0.05);
      }
    }
    for (let j = 0; j < DOVE_TAIL; j++) {
      const back = t - j * 0.028;
      const on = back > T.climb - 1.3 && back < T.ignite && dovePosition(back, tmp2);
      if (on) {
        const jig = seeded(Math.floor(back / 0.028) * 13 + 1);
        tmp2.x += (jig() - 0.5) * S * 0.03;
        tmp2.y += -S * 0.02 + (jig() - 0.5) * S * 0.03 - j * j * S * 0.00001;
      }
      mark(tmp2, S * 0.035 * (1 - j / DOVE_TAIL), on ? 0.85 * (1 - j / DOVE_TAIL) : 0);
    }
    trailGeo.attributes.position!.needsUpdate = true;
    trailGeo.attributes.aGlow!.needsUpdate = true;

    // The last heart: carried in its beak, then set on the tip.
    topHeart.visible = t > T.climb - 1.3;
    if (topHeart.visible) {
      const set = smooth(T.climbEnd + 0.15, T.ignite, t);
      if (carrying) {
        tmp2.set(0.46, -0.1, 0).applyQuaternion(dove.quaternion).multiplyScalar(dove.scale.x).add(dove.position);
        topHeart.position.copy(tmp2).lerp(topAt, set);
      } else topHeart.position.copy(topAt);
      const beatPhase = (t - T.ignite) % 1.7;
      const pulse = t > T.ignite ? 0.07 * (Math.exp(-(((beatPhase - 0.12) * 11) ** 2)) + 0.6 * Math.exp(-(((beatPhase - 0.42) * 11) ** 2))) : 0;
      topHeart.scale.setScalar(S * lerp(0.042, 0.125, set) * (1 + pulse + flash * 0.35));
      topHeart.rotation.y = 0.35 * Math.sin(t * 0.7) * set;
      topMat.emissiveIntensity = lerp(0.5, 0.42, set) + flash * 1.1 + pulse * 4;
      topHalo.position.copy(topHeart.position);
      topHalo.scale.setScalar(S * (lerp(0.16, 0.42, set) + flash * 0.6));
      topRose.position.copy(topHeart.position);
      (topRose.material as SpriteMaterial).opacity = t > T.ignite ? 0.32 + pulse * 3 : 0;
      (topHalo.material as SpriteMaterial).opacity = lerp(1, 0.5, set) + flash * 0.5;
    }
    topHalo.visible = topRose.visible = topHeart.visible;

    // Words pour from the topper.
    wordPoints.visible = t > T.words;
    tmp.copy(topAt).project(camera);
    from.set((tmp.x * W) / 2, (tmp.y * H) / 2);

    fireworks(t);
    renderer.render(scene, camera);
  }

  function heartUnder(x: number, y: number): Piece | null {
    let best: { piece: Piece; d: number } | null = null;
    for (const p of pieces) {
      // Only hearts on the near side can be touched.
      if (p.heart.position.z < 0) continue;
      tmp.copy(p.heart.position).project(camera);
      const d = Math.hypot(((tmp.x + 1) / 2) * W - x, ((1 - tmp.y) / 2) * H - y);
      if (d < Math.max(26, S * 0.05) && (!best || d < best.d)) best = { piece: p, d };
    }
    return best?.piece ?? null;
  }

  function tap(x: number, y: number, t: number): Touch {
    if (held) {
      held = null;
      return { kind: "back" };
    }
    held = photoUnder(x, y);
    if (held) return { kind: "photo", alt: held.alt };
    const heart = heartUnder(x, y);
    if (heart) {
      heart.rung = t;
      return { kind: "heart", day: heart.day };
    }
    if (taps.length < 4) taps.push({ at: t, pos: under(x, y).setZ(2), size: S * 0.32, color: Math.floor(rand() * 4) });
    return { kind: "sky" };
  }

  return {
    addPhoto,
    over: (x, y) => held !== null || photoUnder(x, y) !== null || heartUnder(x, y) !== null,
    render,
    resize: sizes,
    turn: (by) => void (userSpin += by),
    look: (x, y) => void gazeTo.set(x, y),
    tap,
    soften: () => {
      if (ratio <= 1) return;
      ratio = Math.max(1, ratio * 0.75);
      sizes();
    },
    perch: () => letter,
    dispose: () => {
      scene.traverse((o: Object3D) => {
        const m = (o as Mesh).material as Material | Material[] | undefined;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
      });
      trash.reverse().forEach((x) => x.dispose());
    },
  };
}
