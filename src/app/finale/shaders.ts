/** GLSL for the finale. Colours are written directly in sRGB; the canvas sits transparent over the village. */

/** Shared flight: cabinet → burst → vortex → place on the tree. Mirrored for the drawers in scene.ts. */
const PATH = /* glsl */ `
  uniform float uT, uShatter, uWeave, uS, uRv, uBase, uCx, uSpin;
  uniform vec2 uCab;
  attribute vec3 aStart;
  attribute vec4 aTree; // angle, radius, y, height 0..1
  attribute vec4 aSeed;

  float unwind(float rem) {
    const float w = 0.7, c = 3.4;
    return rem < c ? 0.5 * w * rem * rem : 0.5 * w * c * c + (rem - c) * w * c;
  }

  vec3 flight(out float landed, out float ang, out float age) {
    vec2 off = aStart.xy - uCab;
    age = uT - uShatter - aSeed.x * 0.22 - length(off) / uS * 0.3;
    float settle = uWeave + 0.7 + aTree.w * 2.7 + aSeed.y * 0.8;
    landed = smoothstep(settle - 2.6, settle, uT);
    // The storm: two arms wound up a funnel, wide at the top.
    float wound = uWeave + 1.6 + aTree.w * 2.7;
    float arm = -0.46 * sin(2.0 * (aTree.x - aSeed.w * 8.0));
    ang = aTree.x + uSpin - unwind(max(wound - uT, 0.0)) + arm * (1.0 - landed);
    float funnel = uRv * (0.22 + 0.86 * pow(aSeed.w, 1.25)) * (0.72 + 0.42 * sqrt(aSeed.z));
    float r = mix(funnel, aTree.y, landed);
    float yv = uBase + uS * (aSeed.w * 1.12 - 0.02 + 0.03 * sin(uT * 1.3 + aSeed.x * 40.0));
    vec3 orbit = vec3(uCx + sin(ang) * r, mix(yv, aTree.z, landed), cos(ang) * r);
    float blow = 1.0 - pow(1.0 - clamp(age / 1.3, 0.0, 1.0), 3.0);
    vec3 dir = vec3(off / uS * 1.1 + (aSeed.yz - 0.5) * 0.8, 0.25 + aSeed.w * 0.9);
    vec3 blast = aStart + dir * uS * 0.55 * blow;
    return mix(blast, orbit, smoothstep(0.25, 2.1, age));
  }
`;

export const LEAF_VERT = /* glsl */ `
  ${PATH}
  uniform float uLit;
  attribute vec3 aCorner; // along, across, weight index
  attribute vec4 aLeaf;   // length, droop, tone, depth
  varying vec3 vPos, vW;
  varying float vLight, vTone, vDepth, vFly;

  vec3 turn(vec3 v, vec3 k, float a) {
    float c = cos(a), s = sin(a);
    return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
  }

  void main() {
    float landed, ang, age;
    vec3 p = flight(landed, ang, age);
    vec3 outward = vec3(sin(ang), 0.0, cos(ang));
    float droop = aLeaf.y + 0.03 * sin(uT * 1.1 + aSeed.x * 30.0) * landed;
    vec3 along = normalize(outward * cos(droop) - vec3(0.0, 1.0, 0.0) * sin(droop));
    vec3 side = normalize(vec3(cos(ang), 0.0, -sin(ang)) + along * (aSeed.z - 0.5) * 0.9);
    vec3 up = normalize(cross(side, along));
    vec3 axis = normalize(aSeed.yzw - 0.5 + 0.001);
    float tumble = (1.0 - landed) * (aSeed.x * 6.0 + max(age, 0.0) * (1.5 + 3.0 * aSeed.y));
    float len = aLeaf.x * step(0.0, uT - uShatter);
    vec3 local = along * aCorner.x * len + side * aCorner.y * len * 0.34 + up * abs(aCorner.y) * len * 0.1;
    p += turn(local, axis, tumble);
    vPos = p;
    vW = vec3(step(aCorner.z, 0.5), step(1.5, aCorner.z), step(0.5, aCorner.z) * step(aCorner.z, 1.5));
    vTone = aLeaf.z;
    vDepth = mix(1.0, aLeaf.w, landed);
    vFly = 1.0 - landed;
    vLight = max(smoothstep(-0.03, 0.05, uLit - aTree.w), vFly);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

export const LEAF_FRAG = /* glsl */ `
  uniform vec3 uSurface, uRaised, uTrim, uHigh;
  uniform float uFlash;
  varying vec3 vPos, vW;
  varying float vLight, vTone, vDepth, vFly;

  void main() {
    vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
    vec3 v = normalize(cameraPosition - vPos);
    if (dot(n, v) < 0.0) n = -n;
    vec3 key = normalize(vec3(-0.45, 0.75, 0.6));
    float diff = max(dot(n, key), 0.0);
    float spec = pow(max(dot(reflect(-key, n), v), 0.0), 18.0);
    float edge = 1.0 - smoothstep(0.03, 0.11, min(vW.x, vW.y));
    vec3 lacquer = mix(uSurface, uRaised, vTone);
    vec3 night = lacquer * (0.32 + 0.5 * diff) + vec3(0.03, 0.05, 0.1) * diff;
    // Pale lacquer needs less light to keep its shading.
    float ease = 1.0 / (1.0 + dot(lacquer, vec3(0.33)) * 0.95);
    vec3 warm = lacquer * (0.7 + 1.5 * diff) * ease * 1.12 + uHigh * spec * 0.55;
    vec3 gold = mix(uTrim * 0.6, uHigh, clamp(diff * diff * 0.8 + spec, 0.0, 1.0));
    vec3 col = mix(night, warm, vLight);
    col = mix(col, gold * mix(0.34, 1.0, vLight), edge * 0.85);
    col *= mix(0.3, 1.0, vDepth);
    col += uHigh * uFlash * (0.25 + 0.75 * diff);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const DUST_VERT = /* glsl */ `
  ${PATH}
  uniform float uLit, uPR, uD, uFlash;
  attribute vec4 aDot; // size, kind (0 garland, 1 fairy light, 2 mote), twinkle phase, warmth
  varying float vA, vWarm;

  void main() {
    float landed, ang, age;
    vec3 p = flight(landed, ang, age);
    float mote = step(1.5, aDot.y);
    p.y += mote * landed * sin(uT * 0.35 + aDot.z * 9.0) * uS * 0.05;
    p.x += mote * landed * cos(uT * 0.27 + aDot.z * 7.0) * uS * 0.03;
    float lit = smoothstep(-0.02, 0.03, uLit - aTree.w);
    float tw = 0.62 + 0.38 * sin(uT * (1.4 + aDot.z * 2.6) + aDot.z * 50.0);
    float rest = mix(mix(0.1, 1.0, lit) * tw, 0.5 * tw * mix(0.4, 1.0, lit), mote);
    vA = mix(0.9 * (0.6 + 0.4 * tw), rest, landed) * step(0.0, age + 0.02);
    vA += uFlash * 0.5 * landed;
    vWarm = aDot.w;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aDot.x * uPR * (uD / -mv.z) * mix(1.0, 0.75 + 0.5 * lit, landed);
  }
`;

export const DUST_FRAG = /* glsl */ `
  uniform vec3 uHigh;
  varying float vA, vWarm;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float core = smoothstep(0.34, 0.0, d);
    float halo = pow(1.0 - d, 2.4);
    vec3 col = mix(vec3(1.0, 0.72, 0.36), uHigh, vWarm);
    gl_FragColor = vec4(col * halo * 0.75 + vec3(1.0, 0.95, 0.82) * core, clamp(vA, 0.0, 1.5));
  }
`;

/** Plain glowing points whose positions are written on the CPU (trails behind the drawers and the dove). */
export const TRAIL_VERT = /* glsl */ `
  uniform float uPR, uD;
  attribute vec2 aGlow; // size, alpha
  varying float vA, vWarm;
  void main() {
    vA = aGlow.y;
    vWarm = 0.6;
    vec4 mv = viewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aGlow.x * uPR * (uD / -mv.z);
  }
`;

export const FIREWORK_VERT = /* glsl */ `
  uniform float uAge, uSize, uPR;
  uniform vec3 uPos;
  attribute vec3 aDir;
  attribute vec3 aSpark; // lag, size, phase
  varying float vA;
  void main() {
    float age = max(uAge - aSpark.x, 0.0);
    float reach = 1.0 - exp(-2.7 * age);
    vec3 p = uPos + aDir * uSize * reach;
    p.y -= uSize * 0.1 * age * age;
    float life = clamp(1.0 - age / (1.9 + aSpark.z * 0.8), 0.0, 1.0);
    vA = life * (0.65 + 0.35 * sin(age * 24.0 + aSpark.z * 40.0)) * (1.0 - aSpark.x * 5.5);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    gl_PointSize = aSpark.y * uPR * (0.5 + 0.5 * life);
  }
`;

export const FIREWORK_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    gl_FragColor = vec4(uColor * pow(1.0 - d, 1.8) + vec3(1.0, 0.96, 0.88) * smoothstep(0.4, 0.0, d) * 0.8, vA);
  }
`;

/** The words: sparks poured from the topper into letter shapes, in screen pixels. */
export const WORD_VERT = /* glsl */ `
  uniform float uT, uWords, uPR;
  uniform vec2 uView, uFrom;
  attribute vec4 aSpot; // target x, y (px from centre), order 0..1, seed
  varying float vA;
  void main() {
    float t0 = uWords + aSpot.z * 1.55 + aSpot.w * 0.35;
    float k = clamp((uT - t0) / 1.15, 0.0, 1.0);
    float e = 1.0 - pow(1.0 - k, 3.0);
    vec2 to = aSpot.xy;
    vec2 span = to - uFrom;
    vec2 p = mix(uFrom, to, e);
    float swirl = sin(k * 3.1416) * (aSpot.w - 0.5);
    p += vec2(-span.y, span.x) * swirl * 0.55 + vec2(0.0, sin(k * 3.1416) * uView.y * 0.04);
    float done = smoothstep(1.0, 2.4, uT - t0);
    float tw = pow(0.5 + 0.5 * sin(uT * (0.8 + aSpot.w * 1.7) + aSpot.w * 90.0), 14.0);
    vA = smoothstep(0.0, 0.06, k) * mix(0.95, tw * 0.5, done);
    gl_Position = vec4(p / (uView * 0.5), 0.0, 1.0);
    gl_PointSize = uPR * mix(4.6 - 1.8 * e, 1.4 + tw * 2.6, done);
  }
`;

export const WORD_FRAG = /* glsl */ `
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    gl_FragColor = vec4(mix(vec3(1.0, 0.78, 0.42), vec3(1.0, 0.96, 0.86), 1.0 - d) * pow(1.0 - d, 1.3), vA);
  }
`;

export const SCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.99999, 1.0); }
`;

/** Slow curtains of northern light, gold and rose over blue-green. */
export const AURORA_FRAG = /* glsl */ `
  uniform float uT, uI, uAspect;
  varying vec2 vUv;
  float ribbon(vec2 p, float seed, float base, float speed) {
    float x = p.x * 1.7 + seed * 3.0;
    float y = base + 0.09 * sin(x * 1.3 + uT * speed) + 0.05 * sin(x * 2.9 - uT * speed * 1.4 + seed) + 0.02 * sin(x * 6.1 + uT * speed * 2.0);
    float above = p.y - y;
    float rays = 0.62 + 0.38 * sin(x * 21.0 + sin(x * 5.0 + uT * 0.35) * 3.0) * sin(x * 9.0 - uT * 0.22);
    return smoothstep(-0.035, 0.015, above) * exp(-max(above, 0.0) * 5.2) * rays;
  }
  void main() {
    vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y);
    float a = ribbon(p, 0.2, 0.56, 0.16);
    float b = ribbon(p, 1.7, 0.66, 0.12);
    float c = ribbon(p, 3.1, 0.5, 0.2);
    vec3 col = a * mix(vec3(0.1, 0.62, 0.5), vec3(0.35, 0.25, 0.62), smoothstep(0.55, 0.95, vUv.y))
             + b * mix(vec3(0.85, 0.3, 0.42), vec3(0.4, 0.2, 0.6), smoothstep(0.65, 1.0, vUv.y)) * 0.75
             + c * vec3(0.95, 0.66, 0.3) * 0.35;
    gl_FragColor = vec4(col * uI, 1.0);
  }
`;

/** Rays of light and a shock ring around one point. */
export const BURST_FRAG = /* glsl */ `
  uniform float uT, uI, uRing, uReach;
  uniform vec2 uView, uC;
  uniform vec3 uHigh;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * uView - uC;
    float r = length(p) / uReach;
    float a = atan(p.y, p.x);
    float rays = 0.5 + 0.5 * sin(a * 9.0 + uT * 0.7) * sin(a * 14.0 - uT * 0.45) + 0.25 * sin(a * 31.0 + uT * 0.3);
    float glow = exp(-r * 3.4) * 1.1 + exp(-r * 1.5) * rays * 0.5;
    float ring = exp(-pow((r - uRing) * 13.0, 2.0)) * exp(-uRing * 1.6) * step(0.001, uRing);
    gl_FragColor = vec4(mix(vec3(1.0, 0.68, 0.32), uHigh, exp(-r * 2.0)) * (glow * uI + ring * 0.8), 1.0);
  }
`;
