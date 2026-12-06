/**
 * Liquid Core shader patch for Dice So Nice (three.js r15x+ standard/physical/phong materials).
 *
 * Ray-marches a small animated volume inside each die, in the die's own object space, so the
 * swirl stays centred, rotates with the die and scales with oversized dice. Numbers stay on top,
 * and the core feeds Dice So Nice's selective bloom so it glows.
 *
 * Framework-free on purpose: used by the Foundry module and by tools/preview.
 */

export const PATTERNS = {
  swirl: "Liquid swirl",
  galaxy: "Spiral galaxy",
  lava: "Lava lamp blobs",
  storm: "Storm with lightning",
  fire: "Rising flame",
  aurora: "Aurora curtains",
  bubbles: "Rising bubbles",
  vortex: "Vortex"
};

/**
 * Live-tunable values shared by every liquid-core material. Change them at any time and dice on
 * screen update on the next frame. `time` is advanced by advanceClock() so speed changes stay smooth.
 */
export const LIVE = {
  time: { value: 0 }, glow: { value: 1 }, speed: 1, contrast: { value: 1 }, reducedMotion: false,
  steps: { value: 18 }, incSteps: { value: 36 }, quality: 2
};

/**
 * How finely the core is sampled. The loop bounds in the shader are fixed; these decide how many
 * samples are really taken, so quality can change at any time without recompiling anything.
 * `steps` is the liquid volume, `incSteps` the search for the object floating inside it.
 */
export const QUALITY = [
  { id: "low", steps: 10, incSteps: 18 },
  { id: "medium", steps: 14, incSteps: 26 },
  { id: "high", steps: 18, incSteps: 36 }
];

/** Set the shared sampling quality (0 = low, 1 = medium, 2 = high). */
export function setQuality(level) {
  const q = QUALITY[Math.min(Math.max(Math.trunc(Number(level) || 0), 0), QUALITY.length - 1)];
  LIVE.quality = QUALITY.indexOf(q);
  LIVE.steps.value = q.steps;
  LIVE.incSteps.value = q.incSteps;
}

export function advanceClock(dtSeconds) {
  const speed = LIVE.reducedMotion ? Math.min(LIVE.speed, 0.15) : LIVE.speed;
  LIVE.time.value += Math.min(dtSeconds, 0.1) * speed;
}
const PATTERN_INDEX = Object.fromEntries(Object.keys(PATTERNS).map((k, i) => [k, i]));

/** Objects that can float inside the liquid. Sprites use the icon atlas (textures/icons/atlas.png). */
export const INCLUSIONS = {
  none: "Nothing",
  eye: "Blinking eye",
  eyes: "Cluster of eyes",
  moon: "Moon with phases",
  planet: "Ringed planet",
  sun: "Burning sun",
  heart: "Beating heart",
  crystal: "Crystal cluster",
  d20: "Tiny spinning d20",
  ring: "Spinning ring",
  eclipse: "Eclipse",
  sprite: "Floating silhouette",
  orbit: "Orbiting silhouettes"
};
const INCLUSION_INDEX = Object.fromEntries(Object.keys(INCLUSIONS).map((k, i) => [k, i]));
export const EYE_PUPILS = { round: 0, slit: 1, goat: 2 };

/** The icon atlas texture (set once by the host: Foundry module or preview), its 3D relief atlas, and the smoke puff sprite. */
export const SPRITES = { texture: null, reliefTexture: null, index: {}, smoke: null, smokeTexture: null };

/**
 * Baked tileable value noise, shared by every liquid-core material.
 *
 * The shader used to build its noise from hashes: eight per sample, twenty-four for the three-octave
 * version, hundreds of times per pixel. A small 3D texture turns each of those into one lookup. The
 * lattice is generated from a fixed seed, so every client sees the same swirl.
 */
export const NOISE = { texture: null };
const NOISE_SIZE = 64;   // texels per side
const NOISE_CELLS = 8;   // lattice cells per tile: one tile spans 8 noise cells

function buildNoiseData() {
  const N = NOISE_SIZE, C = NOISE_CELLS;
  let seed = 0x2f6e2b1;
  const lattice = new Float32Array(C * C * C);
  for (let i = 0; i < lattice.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    lattice[i] = seed / 4294967296;
  }
  const data = new Uint8Array(N * N * N);
  const fade = (t) => t * t * (3 - 2 * t);
  for (let z = 0; z < N; z++) {
    const fz = (z / N) * C, z0 = Math.floor(fz), tz = fade(fz - z0), z1 = (z0 + 1) % C;
    for (let y = 0; y < N; y++) {
      const fy = (y / N) * C, y0 = Math.floor(fy), ty = fade(fy - y0), y1 = (y0 + 1) % C;
      for (let x = 0; x < N; x++) {
        const fx = (x / N) * C, x0 = Math.floor(fx), tx = fade(fx - x0), x1 = (x0 + 1) % C;
        const at = (a, b, c) => lattice[(c * C + b) * C + a];
        const a = at(x0, y0, z0) + (at(x1, y0, z0) - at(x0, y0, z0)) * tx;
        const b = at(x0, y1, z0) + (at(x1, y1, z0) - at(x0, y1, z0)) * tx;
        const c = at(x0, y0, z1) + (at(x1, y0, z1) - at(x0, y0, z1)) * tx;
        const d = at(x0, y1, z1) + (at(x1, y1, z1) - at(x0, y1, z1)) * tx;
        const top = a + (b - a) * ty, bottom = c + (d - c) * ty;
        data[(z * N + y) * N + x] = Math.round((top + (bottom - top) * tz) * 255);
      }
    }
  }
  return data;
}

/**
 * Create the shared noise texture the first time a liquid-core material is compiled.
 * Takes the three.js Texture class from the die's own label texture: the module never imports three.js,
 * and three.js recognises a 3D texture by its `isData3DTexture` flag. Returns null if that fails, and the
 * shader then falls back to its procedural noise.
 */
export function ensureNoiseTexture(material) {
  if (NOISE.texture || !material?.map) return NOISE.texture;
  try {
    const Texture = Object.getPrototypeOf(material.map.constructor);
    const tex = new Texture({ data: buildNoiseData(), width: NOISE_SIZE, height: NOISE_SIZE, depth: NOISE_SIZE });
    tex.isData3DTexture = true;
    tex.format = 1028;                          // RedFormat
    tex.type = 1009;                            // UnsignedByteType
    tex.minFilter = tex.magFilter = 1006;       // LinearFilter
    tex.wrapS = tex.wrapT = tex.wrapR = 1000;   // RepeatWrapping
    tex.generateMipmaps = false;
    tex.flipY = false;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    NOISE.texture = tex;
  } catch (err) {
    console.warn("arcane-dice-forge | baked noise unavailable, using procedural noise", err);
  }
  return NOISE.texture;
}

export const DEFAULT_PARAMS = {
  pattern: "swirl",
  colorA: "#2a0010",
  colorB: "#d4102c",
  colorC: "#ffd36b",
  speed: 100,     // %
  coreSize: 80,   // % of the die
  density: 100,   // %
  glow: 70,       // %
  inclusion: "none",
  incColorA: "#ffffff",
  incColorB: "#ffffff",
  incColorC: "#ffffff",
  incSize: 100,   // %
  incGlow: 60,    // %
  incVariant: 0,  // eye pupil (0 round, 1 slit, 2 goat) or icon name for sprites
  icon: "",
  incHi: "",      // floating silhouette turns into this icon on a nat 20 ("" = no change)
  incLo: "",      // ...and into this one on a nat 1
  incLoCount: 1,  // 2 = the nat 1 icon appears twice
  incMotion: "float" // "float" (gentle drift) or "taunt" (wag, pump and jab)
};
export const MOTIONS = { float: "Gentle float", taunt: "Taunt (wag, pump, jab)" };

function hexToLinear(hex) {
  const h = String(hex || "#000000").replace("#", "").padEnd(6, "0");
  return [0, 2, 4].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
}

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** Merge player settings over defaults and turn them into uniform values. */
export function buildUniforms(params, timeUniform = LIVE.time) {
  const p = { ...DEFAULT_PARAMS, ...Object.fromEntries(Object.entries(params || {}).filter(([, v]) => v !== "" && v != null)) };
  return {
    cgdTime: timeUniform,
    cgdColA: { value: hexToLinear(p.colorA) },
    cgdColB: { value: hexToLinear(p.colorB) },
    cgdColC: { value: hexToLinear(p.colorC) },
    cgdPattern: { value: PATTERN_INDEX[p.pattern] ?? 0 },
    cgdSpeed: { value: num(p.speed, 100) / 100 },
    cgdSize: { value: Math.min(Math.max(num(p.coreSize, 80) / 100, 0.2), 1.0) },
    cgdDensity: { value: num(p.density, 100) / 100 },
    cgdGlowK: { value: num(p.glow, 70) / 100 },
    cgdGlobalGlow: LIVE.glow,
    cgdContrast: LIVE.contrast,
    cgdInc: { value: INCLUSION_INDEX[p.inclusion] ?? 0 },
    cgdIncA: { value: hexToLinear(p.incColorA) },
    cgdIncB: { value: hexToLinear(p.incColorB) },
    cgdIncC: { value: hexToLinear(p.incColorC) },
    cgdIncSize: { value: num(p.incSize, 100) / 100 },
    cgdIncGlow: { value: num(p.incGlow, 60) / 100 },
    cgdIncVar: { value: p.inclusion === "sprite" || p.inclusion === "orbit" ? (SPRITES.index[p.icon] ?? 0) : num(EYE_PUPILS[p.incVariant] ?? p.incVariant, 0) },
    cgdIncHi: { value: p.incHi && SPRITES.index[p.incHi] !== undefined ? SPRITES.index[p.incHi] : -1 },
    cgdIncLo: { value: p.incLo && SPRITES.index[p.incLo] !== undefined ? SPRITES.index[p.incLo] : -1 },
    cgdIncLoCount: { value: num(p.incLoCount, 1) },
    cgdIncMotion: { value: p.incMotion === "taunt" ? 1 : 0 },
    cgdSprite: { value: SPRITES.texture },
    cgdHasSprite: { value: SPRITES.texture ? 1 : 0 },
    cgdSprite3D: { value: SPRITES.reliefTexture },
    cgdHasRelief: { value: SPRITES.reliefTexture ? 1 : 0 },
    cgdHas3DInc: { value: p.has3DInc ? 1 : 0 },
    cgdSteps: LIVE.steps,
    cgdIncSteps: LIVE.incSteps,
    cgdNoise: { value: NOISE.texture }
  };
}

const COMMON = /* glsl */`
varying vec3 vCgdPos;
varying vec3 vCgdCam;
varying float vCgdR;
varying vec3 vCgdUp;
varying vec3 vCgdFwd;
varying vec3 vCgdWUp;
`;

const VERTEX_MAIN = /* glsl */`
vCgdPos = position;
vCgdR = max(length(position), 1e-5);
mat4 cgdInvM = inverse(modelMatrix);
vCgdCam = (cgdInvM * vec4(cameraPosition, 1.0)).xyz;
// the world's up, in the die's own space: gravity. However the die lies, what rises rises toward the sky.
vCgdWUp = normalize((cgdInvM * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
mat4 cgdInvMV = inverse(modelViewMatrix);
vCgdUp = normalize((cgdInvMV * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
vCgdFwd = normalize((cgdInvMV * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
`;

const FRAGMENT_HEAD = /* glsl */`
uniform float cgdTime;
uniform vec3 cgdColA;
uniform vec3 cgdColB;
uniform vec3 cgdColC;
uniform float cgdPattern;
uniform float cgdSpeed;
uniform float cgdSize;
uniform float cgdDensity;
uniform float cgdGlowK;
uniform float cgdGlobalGlow;
uniform float cgdContrast;
uniform float cgdInc;
uniform vec3 cgdIncA;
uniform vec3 cgdIncB;
uniform vec3 cgdIncC;
uniform float cgdIncSize;
uniform float cgdIncGlow;
uniform float cgdIncVar;
uniform float cgdIncHi;
uniform float cgdIncLo;
uniform float cgdIncLoCount;
uniform float cgdIncMotion;
uniform sampler2D cgdSprite;
uniform float cgdHasSprite;
uniform sampler2D cgdSprite3D;
uniform float cgdHasRelief;
uniform float cgdHas3DInc;
uniform float cgdCrit;
uniform vec3 cgdDieGlow;
uniform int cgdSteps;
uniform int cgdIncSteps;
#ifdef CGD_NOISE_TEX
uniform highp sampler3D cgdNoise;
#endif

float cgdH(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
#ifdef CGD_NOISE_TEX
// baked tileable value noise: one lookup instead of eight hashes
float cgdN(vec3 x) {
  return textureLod(cgdNoise, x * 0.125, 0.0).r;
}
#else
float cgdN(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cgdH(i), cgdH(i + vec3(1.0, 0.0, 0.0)), f.x),
                 mix(cgdH(i + vec3(0.0, 1.0, 0.0)), cgdH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(cgdH(i + vec3(0.0, 0.0, 1.0)), cgdH(i + vec3(1.0, 0.0, 1.0)), f.x),
                 mix(cgdH(i + vec3(0.0, 1.0, 1.0)), cgdH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
#endif
float cgdF(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 3; i++) {
    s += a * cgdN(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return s / 0.875;
}
mat2 cgdRot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

// a slow, heavy drift that pushes the noise domain around, so shapes stretch and fold like a thick liquid
vec3 cgdWarp(vec3 p, float t) {
  return vec3(cgdN(p * 1.15 + vec3(0.0, t * 0.13, 0.0)),
              cgdN(p * 1.15 + vec3(5.2, -t * 0.11, 1.3)),
              cgdN(p * 1.15 + vec3(9.1, 2.7, t * 0.12))) - 0.5;
}

// the die's own axes re-expressed with the world's up as up: the liquid stays level while the die turns
vec3 cgdLevel(vec3 p) {
  vec3 ax = normalize(cross(vCgdWUp, vec3(0.31, 0.21, 0.93)));
  vec3 az = cross(vCgdWUp, ax);
  return vec3(dot(p, ax), dot(p, vCgdWUp), dot(p, az));
}

// x = density, y = palette position (0 = colA, 0.5 = colB, 1 = colC)
// One exit on purpose: every branch assigns o, which keeps shader compilers from warning about a return
// value that might never have been written.
vec2 cgdField(vec3 p, float t) {
  float r = length(p);
  float shell = smoothstep(cgdSize, cgdSize * 0.55, r);
  vec2 o = vec2(0.0);
  if (cgdPattern < 0.5) {            // liquid swirl: thick ribbons with a defined skin, folded by a slow drift
    vec3 q = p;
    if (cgdSteps > 11) q += cgdWarp(p, t) * 0.8;      // the drift is skipped at Low quality
    q.xz = cgdRot(t * 0.8 + r * 3.0) * q.xz;
    float n = cgdF(q * 2.2 + vec3(0.0, t * 0.35, 0.0));
    float body = smoothstep(0.43, 0.60, n);
    float skin = smoothstep(0.43, 0.50, n) * (1.0 - smoothstep(0.50, 0.60, n));
    o = vec2((body * 0.75 + skin * 0.8) * shell, clamp(n * 0.85 + skin * 0.4, 0.0, 1.0));
  } else if (cgdPattern < 1.5) {     // spiral galaxy
    float rr = length(p.xz);
    float a = atan(p.z, p.x + 1e-6);
    float arms = 0.5 + 0.5 * cos(2.0 * a - rr * 9.0 + t * 1.2);
    float disk = exp(-p.y * p.y * 60.0);
    float n = cgdF(p * 4.0 + vec3(t * 0.2));
    float core = exp(-r * r * 30.0) * 2.0;
    float d = (pow(max(arms, 0.0), 3.0) * disk * (0.4 + 0.8 * n) + core) * smoothstep(cgdSize, cgdSize * 0.6, rr);
    float spark = step(0.996, cgdH(floor(p * 30.0))) * disk * 1.5;
    o = vec2(d + spark, clamp(core * 0.5 + arms * 0.5 + spark, 0.0, 1.0));
  } else if (cgdPattern < 2.5) {     // lava lamp: blobs that sink and rise with gravity, each with a skin
    vec3 pl = cgdLevel(p);
    float f = 0.0;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      vec3 c = vec3(sin(t * 0.5 + fi * 1.7) * 0.3,
                    sin(t * 0.37 * (1.0 + fi * 0.2) + fi * 2.3) * 0.45,
                    cos(t * 0.43 + fi * 1.1) * 0.3) * cgdSize;
      vec3 dv = pl - c;
      f += (0.045 * cgdSize * cgdSize) / (dot(dv, dv) + 0.001);
    }
    float body = smoothstep(0.8, 1.25, f);
    float skin = smoothstep(0.8, 1.0, f) * (1.0 - smoothstep(1.0, 1.3, f));
    o = vec2((body + skin * 0.6) * step(r, cgdSize), clamp(pl.y * 0.8 + 0.5 + skin * 0.3, 0.0, 1.0));
  } else if (cgdPattern < 3.5) {     // storm with lightning
    vec3 pl = cgdLevel(p);
    float n = cgdF(pl * 2.5 + vec3(t * 0.3, 0.0, t * 0.2));
    float beat = floor(t * 3.0);
    float flash = step(0.9, cgdH(vec3(beat, 3.1, 7.7)));
    float off = (cgdN(vec3(pl.y * 6.0, beat, 0.0)) - 0.5) * 0.5;
    vec2 dxz = pl.xz - vec2(off, (cgdH(vec3(beat, 1.0, 2.0)) - 0.5) * 0.4);
    float bolt = exp(-dot(dxz, dxz) * 500.0) * flash * step(abs(pl.y), cgdSize);
    o = vec2(smoothstep(0.45, 0.75, n) * shell * (0.7 + flash * 0.6) + bolt * 4.0,
             clamp(mix(n * 0.6, 1.0, clamp(bolt + flash * 0.25, 0.0, 1.0)), 0.0, 1.0));
  } else if (cgdPattern < 4.5) {     // rising flame: tongues that climb toward the sky however the die lies
    vec3 pl = cgdLevel(p);
    float n = cgdF(vec3(pl.x * 4.5, pl.y * 2.2 - t * 1.6, pl.z * 4.5));
    float h = clamp(1.0 - (pl.y + cgdSize) / (2.0 * cgdSize), 0.0, 1.0);      // 1 at the base, 0 at the tip
    float body = smoothstep(cgdSize * 0.9, 0.0, length(pl.xz) * (1.4 - h * 0.6));
    float v = n * (0.25 + 1.1 * h);                                             // only the ridges survive higher up
    float fb = smoothstep(0.34, 0.50, v);
    float skin = smoothstep(0.34, 0.41, v) * (1.0 - smoothstep(0.41, 0.50, v));   // the edge of each tongue
    o = vec2((fb * 0.8 + skin * 0.6) * body * step(r, cgdSize), clamp(h * 0.9 + n * 0.3 + skin * 0.25, 0.0, 1.0));
  } else if (cgdPattern < 5.5) {     // aurora curtains, hung level with the sky
    vec3 pl = cgdLevel(p);
    float n = cgdN(vec3(pl.x * 3.0 + t * 0.4, 0.0, pl.z * 3.0 - t * 0.3));
    float y = (pl.y - (n - 0.5) * 0.6) * 6.0;
    float band = exp(-y * y);
    float fine = 0.6 + 0.4 * sin(pl.x * 30.0 + n * 10.0 + t);
    o = vec2(band * fine * shell * 1.5, clamp(pl.y * 0.9 + 0.5 + n * 0.2, 0.0, 1.0));
  } else if (cgdPattern < 6.5) {     // the liquid the bubbles rise through (the bubbles themselves are traced in cgdMarch)
    float liquid = smoothstep(0.35, 0.70, cgdF(p * 2.0 + vec3(0.0, t * 0.2, 0.0))) * 0.45;
    o = vec2(liquid * step(r, cgdSize), clamp(0.35 + liquid * 0.6, 0.0, 1.0));
  } else {                           // vortex
    float rr = length(p.xz);
    float a = atan(p.z, p.x + 1e-6);
    float spiral = 0.5 + 0.5 * sin(a * 3.0 + log(rr + 0.05) * 7.0 - t * 3.0);
    float disk = exp(-p.y * p.y * (18.0 + 30.0 * rr));
    float core = exp(-r * r * 50.0) * 1.5;
    float d = smoothstep(0.35, 0.9, spiral) * disk * smoothstep(cgdSize, 0.1, rr) + core;
    o = vec2(d, clamp(1.0 - rr / cgdSize + core, 0.0, 1.0));
  }
  return o;
}

vec3 cgdPal(float x) {
  vec3 c = mix(cgdColA, cgdColB, smoothstep(0.0, 0.55, x));
  c = mix(c, cgdColC, smoothstep(0.55, 1.0, x));
  // nat 20: shift toward radiant gold, nat 1: toward blood red
  c = mix(c, vec3(1.0, 0.78, 0.32), 0.35 * max(cgdCrit, 0.0));
  c = mix(c, vec3(0.55, 0.0, 0.02), 0.65 * max(-cgdCrit, 0.0));
  return c;
}

float cgdFlicker() {
  return 1.0 - 0.75 * max(-cgdCrit, 0.0) * step(0.45, cgdH(vec3(floor(cgdTime * 14.0), 1.0, 2.0)));
}

/* ---------------- inclusions ---------------- */
mat3 cgdRotY(float a) { float c = cos(a); float s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 cgdRotX(float a) { float c = cos(a); float s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }

// object-space vector -> screen-aligned coords (x right, y up, z toward viewer)
vec3 cgdFace(vec3 v) {
  vec3 f = vCgdFwd;
  vec3 r = normalize(cross(vCgdUp, f));
  vec3 u = cross(f, r);
  return vec3(dot(v, r), dot(v, u), dot(v, f));
}

float cgdDot2(vec2 v) { return dot(v, v); }
float cgdHeart2(vec2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return sqrt(cgdDot2(p - vec2(0.25, 0.75))) - 0.3535534;
  return sqrt(min(cgdDot2(p - vec2(0.0, 1.0)), cgdDot2(p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
}
float cgdIco(vec3 p, float r) {
  vec3 q = abs(p);
  const float g = 1.618034;
  float d = dot(q, normalize(vec3(1.0)));
  d = max(d, dot(q, normalize(vec3(0.0, 1.0 / g, g))));
  d = max(d, dot(q, normalize(vec3(1.0 / g, g, 0.0))));
  d = max(d, dot(q, normalize(vec3(g, 0.0, 1.0 / g))));
  return d - r;
}
float cgdHexPrism(vec3 p, vec2 h) {
  const vec3 k = vec3(-0.8660254, 0.5, 0.57735);
  p = abs(p);
  p.xy -= 2.0 * min(dot(k.xy, p.xy), 0.0) * k.xy;
  vec2 d = vec2(length(p.xy - vec2(clamp(p.x, -k.z * h.x, k.z * h.x), h.x)) * sign(p.y - h.x), p.z - h.y);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}
float cgdCrystal(vec3 p, float r, float h) {
  float pr = cgdHexPrism(p.xzy, vec2(r, h));
  float tip = (abs(p.y) + length(p.xz) * 1.1 - h - r * 0.4) * 0.65;
  return max(pr, tip);
}

float cgdIncId;
float cgdSDF(vec3 p, float t) {
  float s = cgdIncSize;
  cgdIncId = 0.0;
  if (cgdInc < 1.5) return length(p) - 0.42 * s;                           // eye
  if (cgdInc < 2.5) {                                                       // eye cluster
    float d = 1e5;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      vec3 c = vec3(cos(fi * 2.094 + t * 0.25), 0.3 * sin(fi * 2.094 + t * 0.4), sin(fi * 2.094 + t * 0.25)) * 0.34 * s;
      float di = length(p - c) - 0.19 * s;
      if (di < d) { d = di; cgdIncId = fi; }
    }
    return d;
  }
  if (cgdInc < 3.5) return length(p) - 0.45 * s;                           // moon
  if (cgdInc < 4.5) {                                                       // ringed planet
    float sp = length(p) - 0.28 * s;
    vec3 q = cgdRotX(0.45) * p;
    float ring = max(abs(q.y) - 0.008, abs(length(q.xz) - 0.47 * s) - 0.11 * s);
    if (ring < sp) { cgdIncId = 1.0; return ring; }
    return sp;
  }
  if (cgdInc < 5.5) return length(p) - 0.34 * s;                           // sun
  if (cgdInc < 6.5) {                                                       // heart
    float beat = 1.0 + (0.08 + 0.1 * max(cgdCrit, 0.0)) * pow(abs(sin(t * (2.4 + 3.0 * max(cgdCrit, 0.0)))), 6.0);
    float k = s * beat * 0.62;
    vec3 q = cgdFace(p) / k;
    q.xz = mat2(cos(sin(t * 0.6) * 0.5), -sin(sin(t * 0.6) * 0.5), sin(sin(t * 0.6) * 0.5), cos(sin(t * 0.6) * 0.5)) * q.xz;
    q.y += 0.55;
    float d2 = cgdHeart2(q.xy);
    vec2 w = vec2(d2, abs(q.z));
    float d3 = min(max(w.x, w.y - 0.16), 0.0) + length(max(w - vec2(0.0, 0.16), 0.0)) - 0.07;
    return d3 * k;
  }
  if (cgdInc < 7.5) {                                                       // crystal cluster
    vec3 q = cgdRotY(t * 0.3) * p / (s * 1.45);
    q.y += 0.25;
    float d = cgdCrystal(q, 0.11, 0.42);
    for (int i = 0; i < 4; i++) {
      float a = float(i) * 1.5708 + 0.4;
      vec3 c = cgdRotY(a) * cgdRotX(0.55) * (q - vec3(cos(a), 0.0, sin(a)) * 0.05);
      float di = cgdCrystal(c - vec3(0.0, 0.12, 0.0), 0.075 + 0.02 * float(i % 2), 0.28);
      if (di < d) { d = di; cgdIncId = 1.0 + float(i); }
    }
    return d * s * 1.45;
  }
  if (cgdInc < 8.5) {                                                       // tiny d20
    vec3 q = cgdRotY(t * 0.7) * cgdRotX(t * 0.45) * p;
    return cgdIco(q, 0.3 * s);
  }
  if (cgdInc < 9.5) {                                                       // ring
    vec3 q = cgdRotY(t * 0.8) * cgdRotX(1.1 + 0.3 * sin(t * 0.4)) * p;
    vec2 w = vec2(length(q.xz) - 0.34 * s, q.y);
    return length(w * vec2(1.0, 1.6)) / 1.6 - 0.06 * s;
  }
  // eclipse: a dark moon drifting in front of a sun
  vec3 f = vCgdFwd;
  vec3 side = normalize(cross(vCgdUp, f));
  float sun = length(p + f * 0.18) - 0.33 * s;
  float moon = length(p - f * 0.14 - side * sin(t * 0.22) * 0.22 * s) - 0.31 * s;
  if (moon < sun) { cgdIncId = 1.0; return moon; }
  return sun;
}

vec3 cgdNormal(vec3 p, float t) {
  const vec2 e = vec2(0.002, 0.0);
  return normalize(vec3(cgdSDF(p + e.xyy, t) - cgdSDF(p - e.xyy, t),
                        cgdSDF(p + e.yxy, t) - cgdSDF(p - e.yxy, t),
                        cgdSDF(p + e.yyx, t) - cgdSDF(p - e.yyx, t)));
}

vec3 cgdEyeCenter(float id, float t) {
  if (cgdInc < 1.5) return vec3(0.0);
  float s = cgdIncSize;
  return vec3(cos(id * 2.094 + t * 0.25), 0.3 * sin(id * 2.094 + t * 0.4), sin(id * 2.094 + t * 0.25)) * 0.34 * s;
}

// shade an eye; returns colour, writes glow
vec3 cgdEye(vec3 n, float t, float phase, inout vec3 emi) {
  vec3 f = cgdFace(n);
  float calm = 1.0 - abs(cgdCrit);
  vec2 wander = vec2(sin(t * 0.7 + phase * 3.1), sin(t * 0.53 + phase * 1.7) * 0.6) * 0.32 * calm;
  vec3 g = normalize(vec3(wander, 1.0));
  float c = dot(f, g);
  float bt = fract(t * 0.21 + phase * 0.37);
  float blink = smoothstep(0.0, 0.025, bt) * (1.0 - smoothstep(0.035, 0.07, bt));
  float closure = clamp(blink * calm + max(-cgdCrit, 0.0), 0.0, 1.0);
  float open = mix(0.6, -0.06, closure) + max(cgdCrit, 0.0) * 0.3;
  vec3 skin = mix(cgdIncB * 0.06, vec3(0.025, 0.02, 0.02), 0.6);
  if (f.z < 0.02 || f.y > open || f.y < -open * 0.8) {
    float crease = smoothstep(0.05, 0.0, abs(f.y - open)) * 0.6;
    return skin + crease * 0.05;
  }
  vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), g));
  vec3 u = cross(g, r);
  float pu = dot(f, r);
  float pv = dot(f, u);
  float irisEdge = 0.78;
  vec3 col = cgdIncC;                                                       // sclera
  col *= 0.85 + 0.15 * smoothstep(0.2, 0.8, c);
  col = mix(col, vec3(0.6, 0.05, 0.05), smoothstep(0.6, 0.0, c) * 0.35 * cgdN(f * 18.0)); // veins
  if (c > irisEdge) {
    float rr = (1.0 - c) / (1.0 - irisEdge);
    float streak = 0.5 + 0.5 * sin(atan(pv, pu + 1e-6) * 22.0 + cgdN(f * 30.0) * 4.0);
    vec3 iris = mix(cgdIncB, cgdIncA, rr) * (0.7 + 0.5 * streak);
    iris *= smoothstep(1.0, 0.82, rr) * 0.7 + 0.3;                         // dark limbal ring
    float pupil;
    float dil = 1.0 - 0.45 * max(cgdCrit, 0.0);
    if (cgdIncVar < 0.5) pupil = step(rr, 0.42 * dil);
    else if (cgdIncVar < 1.5) pupil = step(abs(pu) * 9.0 / dil + abs(pv) * 0.6, 0.12 * 9.0 * (1.0 - rr) + 0.05);
    else pupil = step(abs(pv) * 9.0 / dil + abs(pu) * 0.6, 0.12 * 9.0 * (1.0 - rr) + 0.05);
    col = mix(iris, vec3(0.01), pupil);
    emi += iris * (1.0 - pupil) * cgdIncGlow * 1.4;
  }
  return col;
}

vec3 cgdShadeInc(vec3 p, vec3 n, vec3 rd, float t, inout vec3 emi) {
  vec3 L = normalize(vCgdFwd + vCgdUp * 0.8 + cross(vCgdUp, vCgdFwd) * 0.3);
  float dif = 0.35 + 0.65 * max(dot(n, L), 0.0);
  float spec = pow(max(dot(reflect(-L, n), -rd), 0.0), 40.0);
  float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
  vec3 col = vec3(0.0);                                                     // one exit, like cgdField
  if (cgdInc < 2.5) {
    vec3 c0 = cgdEyeCenter(cgdIncId, t);
    col = cgdEye(normalize(p - c0), t, cgdIncId, emi) * dif + spec * 0.35;
  } else if (cgdInc < 3.5) {                                                // moon phases
    vec3 q = cgdRotY(t * 0.1) * n;
    float cr = cgdF(q * 5.0);
    vec3 base = mix(cgdIncB, cgdIncA, smoothstep(0.3, 0.75, cr));
    vec3 ld = normalize(cgdRotY(t * 0.22) * cross(vCgdUp, vCgdFwd) * 1.0 + vCgdFwd * 0.25);
    float lit = smoothstep(-0.08, 0.18, dot(n, ld));
    emi += base * lit * cgdIncGlow * 0.6;
    col = mix(base * 0.04, base * (0.6 + 0.4 * dif), lit) + cgdIncC * rim * 0.25;
  } else if (cgdInc < 4.5) {                                                // planet
    if (cgdIncId > 0.5) {
      vec3 q = cgdRotX(0.45) * p;
      float rr = length(q.xz) / max(cgdIncSize, 0.01);
      vec3 rc = cgdIncC * (0.6 + 0.4 * sin(rr * 90.0));
      emi += rc * cgdIncGlow * 0.4;
      col = rc * dif;
    } else {
      vec3 q = cgdRotY(t * 0.5) * n;
      float band = 0.5 + 0.5 * sin(q.y * 22.0 + cgdN(q * 4.0) * 3.0);
      vec3 base = mix(cgdIncA, cgdIncB, band);
      emi += base * cgdIncGlow * 0.35;
      col = base * dif + spec * 0.4;
    }
  } else if (cgdInc < 5.5) {                                                // sun
    float surf = cgdF(n * 5.0 + vec3(t * 0.4, t * 0.2, 0.0));
    vec3 base = mix(cgdIncA, cgdIncB, smoothstep(0.3, 0.8, surf));
    emi += base * cgdIncGlow * 2.0;
    col = base;
  } else if (cgdInc < 6.5) {                                                // heart
    vec3 base = mix(cgdIncA, cgdIncB, 0.5 + 0.5 * cgdFace(n).y);
    emi += cgdIncA * cgdIncGlow * (0.6 + 0.6 * pow(abs(sin(t * 2.4)), 6.0));
    col = base * dif + spec * 0.8 + cgdIncC * rim * 0.4;
  } else if (cgdInc < 7.5) {                                                // crystals
    vec3 base = mix(cgdIncA, cgdIncB, fract(cgdIncId * 0.37) );
    float facet = 0.6 + 0.4 * abs(dot(n, L));
    emi += base * cgdIncGlow * 0.9;
    col = base * facet + cgdIncC * rim * 0.8 + spec;
  } else if (cgdInc < 8.5) {                                                // tiny d20
    vec3 base = cgdIncA * (0.55 + 0.45 * dif);
    emi += cgdIncB * cgdIncGlow * 0.4;
    col = base + spec * cgdIncC + rim * cgdIncB * 0.4;
  } else if (cgdInc < 9.5) {                                                // ring
    emi += cgdIncB * cgdIncGlow * 0.5;
    col = cgdIncA * (0.35 + 0.65 * dif) + spec * 1.2 + rim * cgdIncC * 0.5;
  } else if (cgdIncId > 0.5) {                                              // eclipse: the moon in front
    col = vec3(0.0) + rim * cgdIncC * 1.5;
  } else {                                                                  // ...and the sun behind it
    emi += cgdIncA * cgdIncGlow * 2.0;
    col = cgdIncA;
  }
  return col;
}

// A floating silhouette, drawn as a charm of coloured glass rather than a flat sticker: the liquid in front
// of it bends its outline, its thin edges and the sides facing the light catch the light, its thick middle
// stays deep, and a glint slides across it. Screen-facing at centre c (in face coords). Returns alpha.
float cgdSpriteHit(vec3 rof, vec3 rdf, vec3 c, float size, float flip, float t, float icon, float xs, float tilt, out vec3 col, out float tp, inout vec3 emi) {
  col = vec3(0.0);
  tp = (c.z - rof.z) / rdf.z;
  if (tp < 0.0 || xs < 0.04) return 0.0;
  vec2 h = (rof + rdf * tp).xy - c.xy;
  float sway = sin(t * 0.9 + c.x * 3.0) * 0.12 + tilt;
  h = mat2(cos(sway), -sin(sway), sin(sway), cos(sway)) * h;
  vec2 uv = h / size;
  uv.x *= flip / xs;
  if (abs(uv.x) > 1.0 || abs(uv.y) > 1.0) return 0.0;
  // the liquid in front of it bends what you see: the outline wobbles and breathes
  uv = clamp(uv + (vec2(cgdN(vec3(uv * 2.6, t * 0.55)), cgdN(vec3(uv * 2.6 + 7.3, t * 0.55))) - 0.5) * 0.07, -0.98, 0.98);
  vec2 cell = vec2(mod(icon, 12.0), floor(icon / 12.0));
  vec2 st = (cell + vec2(uv.x * 0.5 + 0.5, 0.5 - uv.y * 0.5)) / 12.0;
  float a = textureLod(cgdSprite, st, 0.0).a;
  float thick = textureLod(cgdSprite, st, 2.0).a;                           // how much glass the ray passes through
  float aura = max(thick, textureLod(cgdSprite, st, 3.2).a * 0.8);
  float grain = cgdN(vec3(uv * 7.0, t * 0.12));                            // a faint ripple in the glass
  vec3 body = mix(cgdIncA, cgdIncB, smoothstep(0.35, 0.95, thick));        // deep where it is thick, pale where thin
  body = mix(body, cgdIncA, uv.y * 0.22 + 0.06);
  if (cgdHasRelief > 0.5) {
    // True 3D beveled normal + cabochon height baked in atlas_3d.png: crisp 3D lighting, specular & Fresnel rim
    vec4 r3 = textureLod(cgdSprite3D, st, 0.0);
    a = r3.a;
    float h3 = r3.b;
    vec2 nxy = r3.rg * 2.0 - 1.0;
    vec3 sn = normalize(vec3(nxy, sqrt(max(1.0 - dot(nxy, nxy), 0.04))));
    // Rotating light subtly shifts as the charm breathes so facets catch live highlights
    vec3 lDir = normalize(vec3(-0.48 + 0.22 * sin(t * 0.7), 0.68, 0.58));
    vec3 vDir = vec3(0.0, 0.0, 1.0);
    float ndl = max(dot(sn, lDir), 0.0);
    float spec3 = pow(max(dot(reflect(-lDir, sn), vDir), 0.0), 36.0);
    float fres3 = pow(1.0 - max(sn.z, 0.0), 2.4);
    vec3 rbody = mix(cgdIncB, cgdIncA, smoothstep(0.15, 0.88, h3));
    col = rbody * (0.34 + 0.78 * ndl) * (0.90 + 0.18 * grain);
    col += mix(cgdIncA, cgdIncC, 0.5) * fres3 * 0.85;
    col += vec3(1.0) * spec3 * 0.95;
    body = rbody;
  } else {
    // Fallback when 3D relief atlas is unavailable
    vec2 toLight = vec2(-0.5, -0.7) * 0.022;
    float slope = textureLod(cgdSprite, st + toLight, 1.5).a - textureLod(cgdSprite, st - toLight, 1.5).a;
    float rimIn = clamp(a - thick, 0.0, 1.0);
    col = body * (0.82 + 0.3 * grain);
    col += cgdIncA * rimIn * 0.9;
    col += vec3(1.0) * max(slope, 0.0) * 0.85;
    col *= 1.0 + min(slope, 0.0) * 0.9;
  }
  float glint = smoothstep(0.11, 0.0, abs(uv.x * 0.55 + uv.y * 0.8 - 0.6 * sin(t * 0.45))) * thick;
  col += vec3(1.0) * glint * 0.32;
  // dark silhouettes get a stronger backlit rim so they read against the liquid
  float darkness = 1.0 - smoothstep(0.02, 0.25, max(body.r, max(body.g, body.b)));
  emi += cgdIncC * aura * (1.0 - a) * cgdIncGlow * (1.0 + 1.6 * darkness);
  emi += col * a * cgdIncGlow * 0.5;
  return a;
}

// front-to-back: liquid volume, stopping at the inclusion, which is composited behind the liquid in front of it
vec4 cgdMarch(out vec3 incCol, out float incA, out vec3 incEmi, out vec3 sheen) {
  vec3 ro = vCgdPos / vCgdR;
  vec3 rd = normalize(vCgdPos - vCgdCam);
  float t = cgdTime * cgdSpeed * (1.0 + 1.5 * max(cgdCrit, 0.0));
  incCol = vec3(0.0);
  incA = 0.0;
  incEmi = vec3(0.0);
  sheen = vec3(0.0);

  float tHit = 3.0;
  vec3 hitCol = vec3(0.0);
  vec3 hitEmi = vec3(0.0);
  float hitA = 0.0;
  vec3 halo = vec3(0.0);
  if (cgdHas3DInc < 0.5 && cgdInc > 0.5 && cgdInc < 10.5) {
    float RB = 0.95 * cgdIncSize + 0.05;
    float bb = dot(ro, rd);
    float hb = bb * bb - (dot(ro, ro) - RB * RB);
    float tt = hb > 0.0 ? max(-bb - sqrt(hb), 0.0) : 9.0;
    float tEnd = hb > 0.0 ? -bb + sqrt(hb) : 0.0;
    float minD = 1e5;
    for (int i = 0; i < 36; i++) {
      if (i >= cgdIncSteps || tt > tEnd) break;
      vec3 p = ro + rd * tt;
      float d = cgdSDF(p, t);
      minD = min(minD, d);
      if (d < 0.002) { tHit = tt; break; }
      tt += d * 0.9;
      if (tt > 2.2) break;
    }
    if (tHit < 3.0) {
      vec3 p = ro + rd * tHit;
      vec3 n = cgdNormal(p, t);
      hitCol = cgdShadeInc(p, n, rd, t, hitEmi);
      hitA = 1.0;
    }
    // a glow that hugs the object instead of hazing over the whole die (the sun and the eclipse keep a wide one)
    float haloK = (cgdInc > 4.5 && cgdInc < 5.5) || cgdInc > 9.5 ? 1.3 : 0.32;
    halo = cgdIncA * exp(-max(minD, 0.0) * 26.0) * cgdIncGlow * haloK;
  } else if (cgdHas3DInc < 0.5 && cgdInc > 10.5 && cgdHasSprite > 0.5) {
    vec3 rof = cgdFace(ro);
    vec3 rdf = cgdFace(rd);
    if (cgdInc < 11.5) {
      // crit transformation: spin edge-on, swap icon halfway, spin back (optionally split in two on a nat 1)
      float hiOn = step(-0.5, cgdIncHi) * max(cgdCrit, 0.0);
      float loOn = step(-0.5, cgdIncLo) * max(-cgdCrit, 0.0);
      float tr = max(hiOn, loOn);
      float xs = abs(cos(tr * 3.14159));
      float icon = tr > 0.5 ? (hiOn > 0.0 ? cgdIncHi : cgdIncLo) : cgdIncVar;
      float size = 0.5 * cgdIncSize;
      float tilt = 0.0;
      vec3 c = vec3(0.0, 0.05 * sin(t * 0.8), 0.0);
      if (cgdIncMotion > 0.5) {                                             // taunt
        tilt = 0.22 * sin(t * 2.3) * (1.0 - tr * 0.6);
        c.y = 0.07 * abs(sin(t * 3.0));
        size *= 1.0 + 0.16 * pow(max(sin(t * 1.4), 0.0), 10.0);
      }
      bool twin = loOn > 0.5 && cgdIncLoCount > 1.5;
      vec3 col; float tp;
      if (!twin) {
        float a = cgdSpriteHit(rof, rdf, c, size, 1.0, t, icon, xs, tilt, col, tp, hitEmi);
        if (a > 0.02) { tHit = tp; hitCol = col; hitA = a; }
      } else {
        float spread = smoothstep(0.5, 1.0, loOn);
        for (int k = 0; k < 2; k++) {
          float sgn = k == 0 ? -1.0 : 1.0;
          vec3 ck = c + vec3(sgn * 0.27 * spread * cgdIncSize, 0.04 * sin(t * 4.0 + sgn), 0.0);
          vec3 e = vec3(0.0);
          float a = cgdSpriteHit(rof, rdf, ck, size * mix(1.0, 0.72, spread), sgn, t, icon, xs, tilt + sgn * 0.28 * spread, col, tp, e);
          if (a > 0.02 && tp < tHit) { tHit = tp; hitCol = col; hitA = a; hitEmi = e; }
        }
      }
    } else {
      for (int i = 0; i < 4; i++) {
        float ang = t * 0.6 + float(i) * 1.5708;
        vec3 c = vec3(cos(ang) * 0.48, 0.12 * sin(ang * 2.0 + float(i)), sin(ang) * 0.48) * cgdIncSize;
        vec3 col; float tp; vec3 e = vec3(0.0);
        float a = cgdSpriteHit(rof, rdf, c, 0.24 * cgdIncSize, -sign(sin(ang) + 1e-3), t + float(i), cgdIncVar, 1.0, 0.0, col, tp, e);
        if (a > 0.3 && tp < tHit) { tHit = tp; hitCol = col; hitA = a; hitEmi = e; }
      }
    }
  }

  float critK = (1.0 + 0.6 * max(cgdCrit, 0.0)) * cgdFlicker();
  vec4 acc = vec4(0.0);
  if (cgdDensity > 0.001) {
    const int STEPS = 18;                         // loop bound; cgdSteps says how many samples are really taken
    float R = min(cgdSize + 0.08, 1.0);
    float b = dot(ro, rd);
    float h = b * b - (dot(ro, ro) - R * R);
    float s0 = 0.0, s1 = -1.0;
    if (h > 0.0) { float sh = sqrt(h); s0 = max(-b - sh, 0.0); s1 = min(-b + sh, tHit); }
    float dt = max(s1 - s0, 0.0) / float(max(cgdSteps, 1));
    float s = s0 + dt * (0.35 + 0.3 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))));
    for (int i = 0; i < STEPS; i++) {
      if (i >= cgdSteps || s > s1) break;
      vec3 p = ro + rd * s;
      s += dt;
      if (dot(p, p) > 1.0) continue;
      vec2 f = cgdField(p, t);
      float a = clamp(f.x * cgdDensity * dt * 2.5 * (1.0 + 0.6 * max(-cgdCrit, 0.0)), 0.0, 1.0);  // dt = chord / STEPS
      // light falls from the sky, so the top of the core reads brighter than the bottom, and what lies
      // deeper is dimmer: the core has depth, not just colour
      vec3 lit = cgdPal(f.y) * (0.80 + 0.32 * dot(p, vCgdWUp) / R) * mix(1.0, 0.62, acc.a);
      acc.rgb += (1.0 - acc.a) * a * lit;
      acc.a += (1.0 - acc.a) * a;
      if (acc.a > 0.97) break;
    }
    // bubbles are real spheres, traced through their lattice: a crisp rim and a glint on each, and the ones
    // deeper in the liquid sit further back (the coarse steps above would slice a thin shell into a
    // screen-door pattern)
    if (cgdPattern > 5.5 && cgdPattern < 6.5 && h > 0.0) {
      float sb = s0;
      float bub = 0.0;
      vec3 bn = vec3(0.0);
      for (int i = 0; i < 14; i++) {
        vec3 p = ro + rd * sb;
        if (dot(p, p) > R * R || sb > s1) break;
        vec3 q = cgdLevel(p) * 3.5 + vec3(0.0, -t * 1.2, 0.0);
        vec3 id = floor(q);
        vec3 f = fract(q) - 0.5;
        vec3 off = (vec3(cgdH(id), cgdH(id + 7.1), cgdH(id + 3.7)) - 0.5) * 0.5;
        float br = 0.12 + 0.12 * cgdH(id + 1.3);
        float d = length(f - off) - br;
        if (d < 0.012) {
          if (cgdH(id + 9.9) > 0.45) { bub = 1.0; bn = normalize(f - off); }
          break;
        }
        float wall = 0.5 - max(abs(f.x), max(abs(f.y), abs(f.z)));          // never step over a cell wall unseen
        sb += max(min(d, wall + 0.02), 0.012) / 3.5;
      }
      if (bub > 0.5) {
        vec3 rdl = normalize(cgdLevel(rd));
        float fr = pow(1.0 - max(dot(bn, -rdl), 0.0), 2.0);                 // bright where the view grazes the bubble
        float gl = pow(max(dot(reflect(rdl, bn), normalize(vec3(-0.45, 0.7, 0.55))), 0.0), 50.0);
        float depth = clamp((sb - s0) / max(s1 - s0, 1e-3), 0.0, 1.0);
        vec3 bc = cgdPal(0.92) * (0.12 + 0.9 * fr) + vec3(1.0) * gl;
        float ba = clamp((0.16 + 0.84 * fr + gl) * mix(1.0, 0.5, depth), 0.0, 1.0);
        acc.rgb = mix(acc.rgb, bc * critK, ba * (1.0 - 0.45 * acc.a));
      }
    }
    // the surface of the liquid (only for rays that reach the core: a missed ray has no surface to light):
    // a meniscus where it meets the shell, a tight glint and a broad soft one from the light above, and a
    // body that darkens toward the edge, so the whole thing reads as a volume
    if (h > 0.0) {
      float chord = min(sqrt(h) / R, 1.0);           // 1 through the middle, 0 at the edge
      float edge = 1.0 - chord;
      vec3 rl = reflect(rd, normalize(ro + rd * s0));
      float glint = pow(max(dot(rl, normalize(vCgdWUp * 0.8 + vCgdFwd * 0.6)), 0.0), 90.0);
      float soft = pow(max(dot(rl, normalize(vCgdWUp * 0.45 + vCgdFwd * 0.9)), 0.0), 12.0);
      float meniscus = smoothstep(0.0, 0.05, edge) * (1.0 - smoothstep(0.05, 0.24, edge));
      sheen = mix(cgdColB, cgdColC, 0.4) * (pow(edge, 3.0) * 0.2 + meniscus * 0.3 + glint * 0.9 + soft * 0.16) * critK;
      acc.rgb *= 1.0 - 0.4 * smoothstep(0.3, 1.0, edge);
    }
  }
  if (hitA > 0.0) {
    vec3 tint = mix(vec3(1.0), vec3(1.0, 0.85, 0.5), 0.4 * max(cgdCrit, 0.0));
    tint = mix(tint, vec3(1.0, 0.25, 0.2), 0.6 * max(-cgdCrit, 0.0));
    incCol = hitCol * tint;
    incA = hitA * (1.0 - acc.a);
    incEmi = hitEmi * tint * (1.0 - acc.a) * critK;
  }
  incEmi += halo * (1.0 - acc.a) * critK * (1.0 - 0.85 * hitA);
  acc.rgb *= critK;
  return acc;
}
`;

const FRAGMENT_APPLY = /* glsl */`
{
  float cgdLabel = 0.0;
  float cgdNear = 0.0;
  float cgdFar = 0.0;
  #ifdef USE_MAP
    vec3 cgdTex = texture2D(map, vMapUv).rgb;
    cgdLabel = smoothstep(0.10, 0.35, max(cgdTex.r, max(cgdTex.g, cgdTex.b)));
    // halo: is a number nearby? -> dim the core around digits for contrast. One blurred lookup of the
    // label atlas answers that; the ring of taps is only for the rare case of an atlas without mipmaps.
    #ifdef CGD_HALO_MIP
      vec3 cgdBlur = textureLod(map, vMapUv, 3.5).rgb;
      cgdNear = smoothstep(0.02, 0.16, max(cgdBlur.r, max(cgdBlur.g, cgdBlur.b)));
      vec3 cgdWide = textureLod(map, vMapUv, 4.5).rgb;
      cgdFar = smoothstep(0.01, 0.12, max(cgdWide.r, max(cgdWide.g, cgdWide.b)));
    #else
      vec2 cgdPx = 1.0 / vec2(textureSize(map, 0));
      for (int k = 0; k < 8; k++) {
        float ang = float(k) * 0.7853982;
        vec2 dir = vec2(cos(ang), sin(ang)) * cgdPx;
        vec3 a1 = texture2D(map, vMapUv + dir * 9.0).rgb;
        cgdNear = max(cgdNear, smoothstep(0.10, 0.35, max(a1.r, max(a1.g, a1.b))));
      }
      cgdFar = cgdNear;
    #endif
  #endif
  vec3 cgdIncCol; float cgdIncA; vec3 cgdIncEmi; vec3 cgdSheen;
  vec4 cgdCore = cgdMarch(cgdIncCol, cgdIncA, cgdIncEmi, cgdSheen);
  float cgdVis = (1.0 - cgdLabel) * (1.0 - min(0.7 * cgdContrast, 0.95) * cgdNear);
  float cgdA = cgdCore.a * cgdVis;
  diffuseColor.rgb = mix(diffuseColor.rgb, cgdCore.rgb * 0.35, cgdA * 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, cgdIncCol * 0.45, cgdIncA * 0.85 * cgdVis);
  // a dark plate under and around the digits, and a glow that falls away toward them: however bright the
  // core is, the number sits on a quiet background
  diffuseColor.rgb *= 1.0 - min(0.8 * cgdContrast, 0.92) * cgdNear * (1.0 - cgdLabel);
  float cgdQuiet = (1.0 - min(0.92 * cgdContrast, 0.97) * cgdNear) * (1.0 - min(0.5 * cgdContrast, 0.9) * cgdFar);
  cgdGlow = cgdCore.rgb * cgdA * cgdGlowK * cgdGlobalGlow * cgdQuiet;
  cgdGlow += (cgdIncCol * cgdIncA * 0.28 + cgdIncEmi * 0.5 * cgdGlobalGlow) * cgdVis * cgdQuiet;
  cgdGlow += cgdSheen * cgdGlowK * cgdGlobalGlow * cgdVis * cgdQuiet;
  #if defined(STANDARD) || defined(PHONG) || defined(PHYSICAL)
    // an effect can light the die up in its own colour: a rim around the silhouette and a faint wash over
    // the faces, both kept off the numbers
    float cgdRim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
    cgdGlow += cgdDieGlow * (cgdRim * 0.55 + 0.03) * (1.0 - cgdLabel) * cgdQuiet;
    if (cgdHas3DInc > 0.5) {
      // Water-clear crystal window in the center so the 3D Blender sculpture shines through even from
      // Foundry's steep top-down camera, with Fresnel glass edges, subtle swirling liquid, and a tight
      // opaque halo right around the digits so numbers stay razor-sharp without hiding the inclusion.
      float cgdTight = cgdNear;
      #ifdef CGD_HALO_MIP
        vec3 cgdEdgeTap = textureLod(map, vMapUv, 1.8).rgb;
        cgdTight = smoothstep(0.05, 0.25, max(cgdEdgeTap.r, max(cgdEdgeTap.g, cgdEdgeTap.b)));
      #endif
      float cgdGlassA = clamp(0.06 + cgdRim * 0.54 + cgdCore.a * 0.30, 0.06, 0.62);
      float cgdNumPlate = clamp(cgdLabel * 1.5 + cgdTight * 0.85, 0.0, 1.0);
      diffuseColor.a = mix(cgdGlassA, 1.0, cgdNumPlate);
    }
  #endif
  totalEmissiveRadiance += cgdGlow;
}
`;

/**
 * Patch a three.js shader object (the one passed to onBeforeCompile).
 * @returns {boolean} true if every injection point was found
 */
/** True when a blurred lookup of this texture is possible (three.js mipmap filters: 1004, 1005, 1007, 1008). */
function hasMipmaps(tex) {
  return !!tex && tex.generateMipmaps !== false && [1004, 1005, 1007, 1008].includes(tex.minFilter);
}

export function patchLiquidShader(shader, params, timeUniform, material = null) {
  let ok = true;
  const replaceOnce = (src, find, repl) => {
    if (!src.includes(find)) { ok = false; return src; }
    return src.replace(find, repl);
  };

  ensureNoiseTexture(material);
  Object.assign(shader.uniforms, buildUniforms(params, timeUniform));
  // per-material crit state (nat 20 = +1, nat 1 = -1), animated by fx.js on cloned materials
  const crit = material ? (material.userData.adfCrit ??= { value: 0 }) : { value: 0 };
  shader.uniforms.cgdCrit = crit;
  // a per-die glow in an effect's colour, set by effects.js while an effect plays (black = off)
  shader.uniforms.cgdDieGlow = material ? (material.userData.adfDieGlow ??= { value: [0, 0, 0] }) : { value: [0, 0, 0] };

  const defines = [];
  if (NOISE.texture) defines.push("#define CGD_NOISE_TEX");
  if (hasMipmaps(material?.map)) defines.push("#define CGD_HALO_MIP");

  shader.vertexShader = COMMON + replaceOnce(shader.vertexShader, "#include <project_vertex>",
    "#include <project_vertex>\n" + VERTEX_MAIN);

  let fs = COMMON + defines.join("\n") + (defines.length ? "\n" : "") + FRAGMENT_HEAD + shader.fragmentShader;
  fs = replaceOnce(fs, "void main() {", "void main() {\n  vec3 cgdGlow = vec3(0.0);");
  fs = replaceOnce(fs, "#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + FRAGMENT_APPLY);
  // Dice So Nice selective bloom pass: let the core bloom too, not only the numbers.
  fs = fs.replace("gl_FragColor.rgb = emissiveColor.rgb * emissive * totalEmissiveRadiance;",
    "gl_FragColor.rgb = emissiveColor.rgb * emissive * (totalEmissiveRadiance - cgdGlow) + cgdGlow * 0.3;");
  fs = fs.replace(/(if \(globalBloom > 0\.5\) \{[\s\S]*?#else\s*)gl_FragColor\.rgb = vec3\(0\.0\);/,
    "$1gl_FragColor.rgb = cgdGlow * 0.3;");
  shader.fragmentShader = fs;
  return ok;
}
