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
export const LIVE = { time: { value: 0 }, glow: { value: 1 }, speed: 1 };

export function advanceClock(dtSeconds) {
  LIVE.time.value += Math.min(dtSeconds, 0.1) * LIVE.speed;
}
const PATTERN_INDEX = Object.fromEntries(Object.keys(PATTERNS).map((k, i) => [k, i]));

export const DEFAULT_PARAMS = {
  pattern: "swirl",
  colorA: "#2a0010",
  colorB: "#d4102c",
  colorC: "#ffd36b",
  speed: 100,     // %
  coreSize: 80,   // % of the die
  density: 100,   // %
  glow: 70        // %
};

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
    cgdGlobalGlow: LIVE.glow
  };
}

const COMMON = /* glsl */`
varying vec3 vCgdPos;
varying vec3 vCgdCam;
varying float vCgdR;
`;

const VERTEX_MAIN = /* glsl */`
vCgdPos = position;
vCgdR = max(length(position), 1e-5);
vCgdCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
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

float cgdH(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float cgdN(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cgdH(i), cgdH(i + vec3(1.0, 0.0, 0.0)), f.x),
                 mix(cgdH(i + vec3(0.0, 1.0, 0.0)), cgdH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(cgdH(i + vec3(0.0, 0.0, 1.0)), cgdH(i + vec3(1.0, 0.0, 1.0)), f.x),
                 mix(cgdH(i + vec3(0.0, 1.0, 1.0)), cgdH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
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

// x = density, y = palette position (0 = colA, 0.5 = colB, 1 = colC)
vec2 cgdField(vec3 p, float t) {
  float r = length(p);
  float shell = smoothstep(cgdSize, cgdSize * 0.55, r);
  if (cgdPattern < 0.5) {            // liquid swirl
    vec3 q = p;
    q.xz = cgdRot(t * 0.8 + r * 3.0) * q.xz;
    float n = cgdF(q * 2.2 + vec3(0.0, t * 0.35, 0.0));
    return vec2(smoothstep(0.40, 0.70, n) * shell, n);
  } else if (cgdPattern < 1.5) {     // spiral galaxy
    float rr = length(p.xz);
    float a = atan(p.z, p.x);
    float arms = 0.5 + 0.5 * cos(2.0 * a - rr * 9.0 + t * 1.2);
    float disk = exp(-p.y * p.y * 60.0);
    float n = cgdF(p * 4.0 + vec3(t * 0.2));
    float core = exp(-r * r * 30.0) * 2.0;
    float d = (pow(arms, 3.0) * disk * (0.4 + 0.8 * n) + core) * smoothstep(cgdSize, cgdSize * 0.6, rr);
    float spark = step(0.996, cgdH(floor(p * 30.0))) * disk * 1.5;
    return vec2(d + spark, clamp(core * 0.5 + arms * 0.5 + spark, 0.0, 1.0));
  } else if (cgdPattern < 2.5) {     // lava lamp
    float f = 0.0;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      vec3 c = vec3(sin(t * 0.5 + fi * 1.7) * 0.3,
                    sin(t * 0.37 * (1.0 + fi * 0.2) + fi * 2.3) * 0.45,
                    cos(t * 0.43 + fi * 1.1) * 0.3) * cgdSize;
      vec3 dv = p - c;
      f += (0.045 * cgdSize * cgdSize) / (dot(dv, dv) + 0.001);
    }
    return vec2(smoothstep(0.8, 1.3, f) * step(r, cgdSize), clamp(p.y * 0.8 + 0.5, 0.0, 1.0));
  } else if (cgdPattern < 3.5) {     // storm with lightning
    float n = cgdF(p * 2.5 + vec3(t * 0.3, 0.0, t * 0.2));
    float beat = floor(t * 3.0);
    float flash = step(0.9, cgdH(vec3(beat, 3.1, 7.7)));
    float off = (cgdN(vec3(p.y * 6.0, beat, 0.0)) - 0.5) * 0.5;
    vec2 dxz = p.xz - vec2(off, (cgdH(vec3(beat, 1.0, 2.0)) - 0.5) * 0.4);
    float bolt = exp(-dot(dxz, dxz) * 500.0) * flash * step(abs(p.y), cgdSize);
    return vec2(smoothstep(0.45, 0.75, n) * shell * (0.7 + flash * 0.6) + bolt * 4.0,
                clamp(mix(n * 0.6, 1.0, clamp(bolt + flash * 0.25, 0.0, 1.0)), 0.0, 1.0));
  } else if (cgdPattern < 4.5) {     // rising flame
    float n = cgdF(vec3(p.x * 3.0, p.y * 2.5 - t * 1.5, p.z * 3.0));
    float h = clamp(1.0 - (p.y + cgdSize) / (2.0 * cgdSize), 0.0, 1.0);
    float body = smoothstep(cgdSize * 0.9, 0.0, length(p.xz) * (1.4 - h * 0.6));
    return vec2(smoothstep(0.25, 0.75, n * (0.4 + h)) * body * step(r, cgdSize), clamp(h * 0.9 + n * 0.3, 0.0, 1.0));
  }
  if (cgdPattern > 6.5) {             // vortex
    float rr = length(p.xz);
    float a = atan(p.z, p.x);
    float spiral = 0.5 + 0.5 * sin(a * 3.0 + log(rr + 0.05) * 7.0 - t * 3.0);
    float disk = exp(-p.y * p.y * (18.0 + 30.0 * rr));
    float core = exp(-r * r * 50.0) * 1.5;
    float d = smoothstep(0.35, 0.9, spiral) * disk * smoothstep(cgdSize, 0.1, rr) + core;
    return vec2(d, clamp(1.0 - rr / cgdSize + core, 0.0, 1.0));
  }
  if (cgdPattern > 5.5) {             // rising bubbles in liquid
    vec3 q = p * 3.5 + vec3(0.0, -t * 1.2, 0.0);
    vec3 id = floor(q);
    vec3 f = fract(q) - 0.5;
    vec3 off = (vec3(cgdH(id), cgdH(id + 7.1), cgdH(id + 3.7)) - 0.5) * 0.5;
    float br = 0.12 + 0.12 * cgdH(id + 1.3);
    float dd = length(f - off);
    float bubble = (smoothstep(br, br - 0.05, dd) - smoothstep(br - 0.05, br - 0.12, dd)) * step(0.45, cgdH(id + 9.9));
    float liquid = smoothstep(0.4, 0.75, cgdF(p * 2.0 + vec3(0.0, t * 0.2, 0.0))) * 0.25;
    float inside = step(r, cgdSize);
    return vec2((liquid + bubble * 2.5) * inside, clamp(0.35 + bubble * 0.8 + liquid * 0.4, 0.0, 1.0));
  }
  // aurora curtains
  float n = cgdN(vec3(p.x * 3.0 + t * 0.4, 0.0, p.z * 3.0 - t * 0.3));
  float y = (p.y - (n - 0.5) * 0.6) * 6.0;
  float band = exp(-y * y);
  float fine = 0.6 + 0.4 * sin(p.x * 30.0 + n * 10.0 + t);
  return vec2(band * fine * shell * 1.5, clamp(p.y * 0.9 + 0.5 + n * 0.2, 0.0, 1.0));
}

vec3 cgdPal(float x) {
  vec3 c = mix(cgdColA, cgdColB, smoothstep(0.0, 0.55, x));
  return mix(c, cgdColC, smoothstep(0.55, 1.0, x));
}

vec4 cgdMarch() {
  vec3 ro = vCgdPos / vCgdR;
  vec3 rd = normalize(vCgdPos - vCgdCam);
  float t = cgdTime * cgdSpeed;
  const int STEPS = 22;
  float dt = 2.0 / float(STEPS);
  float s = dt * (0.35 + 0.3 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))));
  vec4 acc = vec4(0.0);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = ro + rd * s;
    s += dt;
    if (dot(p, p) > 1.0) continue;
    vec2 f = cgdField(p, t);
    float a = clamp(f.x * cgdDensity * dt * 2.5, 0.0, 1.0);
    acc.rgb += (1.0 - acc.a) * a * cgdPal(f.y);
    acc.a += (1.0 - acc.a) * a;
    if (acc.a > 0.97) break;
  }
  return acc;
}
`;

const FRAGMENT_APPLY = /* glsl */`
{
  float cgdLabel = 0.0;
  float cgdNear = 0.0;
  #ifdef USE_MAP
    vec3 cgdTex = texture2D(map, vMapUv).rgb;
    cgdLabel = smoothstep(0.10, 0.35, max(cgdTex.r, max(cgdTex.g, cgdTex.b)));
    // halo: is a number nearby? (8 taps at ~7 and ~14 texels) -> dim the core around digits for contrast
    vec2 cgdPx = 1.0 / vec2(textureSize(map, 0));
    for (int k = 0; k < 8; k++) {
      float ang = float(k) * 0.7853982;
      vec2 dir = vec2(cos(ang), sin(ang)) * cgdPx;
      vec3 a1 = texture2D(map, vMapUv + dir * 7.0).rgb;
      vec3 a2 = texture2D(map, vMapUv + dir * 14.0).rgb;
      cgdNear = max(cgdNear, smoothstep(0.10, 0.35, max(a1.r, max(a1.g, a1.b))));
      cgdNear = max(cgdNear, 0.6 * smoothstep(0.10, 0.35, max(a2.r, max(a2.g, a2.b))));
    }
  #endif
  vec4 cgdCore = cgdMarch();
  float cgdA = cgdCore.a * (1.0 - cgdLabel) * (1.0 - 0.7 * cgdNear);
  diffuseColor.rgb = mix(diffuseColor.rgb, cgdCore.rgb * 0.35, cgdA * 0.8);
  cgdGlow = cgdCore.rgb * cgdA * cgdGlowK * cgdGlobalGlow * (1.0 - 0.6 * cgdNear);
  totalEmissiveRadiance += cgdGlow;
}
`;

/**
 * Patch a three.js shader object (the one passed to onBeforeCompile).
 * @returns {boolean} true if every injection point was found
 */
export function patchLiquidShader(shader, params, timeUniform) {
  let ok = true;
  const replaceOnce = (src, find, repl) => {
    if (!src.includes(find)) { ok = false; return src; }
    return src.replace(find, repl);
  };

  Object.assign(shader.uniforms, buildUniforms(params, timeUniform));

  shader.vertexShader = COMMON + replaceOnce(shader.vertexShader, "#include <project_vertex>",
    "#include <project_vertex>\n" + VERTEX_MAIN);

  let fs = COMMON + FRAGMENT_HEAD + shader.fragmentShader;
  fs = replaceOnce(fs, "void main() {", "void main() {\n  vec3 cgdGlow = vec3(0.0);");
  fs = replaceOnce(fs, "#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + FRAGMENT_APPLY);
  // Dice So Nice selective bloom pass: let the core bloom too, not only the numbers.
  fs = fs.replace("gl_FragColor.rgb = emissiveColor.rgb * emissive * totalEmissiveRadiance;",
    "gl_FragColor.rgb = emissiveColor.rgb * emissive * (totalEmissiveRadiance - cgdGlow) + cgdGlow * 0.45;");
  fs = fs.replace(/(if \(globalBloom > 0\.5\) \{[\s\S]*?#else\s*)gl_FragColor\.rgb = vec3\(0\.0\);/,
    "$1gl_FragColor.rgb = cgdGlow * 0.45;");
  shader.fragmentShader = fs;
  return ok;
}
