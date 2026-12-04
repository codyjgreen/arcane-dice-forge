/**
 * Shared particle engine for Arcane Dice Forge burst effects and dice trails.
 *
 * Everything is GPU-animated from a few attributes, so one draw call per layer. three.js classes are
 * borrowed from a die's mesh (no separate three.js import), and the look comes from our own shaders.
 *
 * Particle layer options (all optional):
 *   motion  burst | fountain | ring | rain | implode | spiral | orbit | float | confetti | trail
 *   shape   dot | star | ring | icon | smoke | spark        icon: name from textures/icons
 *   count, life (s), delay (spread of start times, s), speed [min,max], drag, gravity, radius, height,
 *   spin (spiral/orbit angular speed), rot (sprite rotation speed), flutter, drift [x,y,z],
 *   size [start,end], colors [a,b], colorBy "seed" | "life", rainbow, additive (default true), flicker
 * Ground layer options: ground: flash | sigil | cracks | pentagram | rays | ripples | frost | bloom |
 *   portal | bolt | hex | runes, radius, colors, life
 */
import { SPRITES } from "./liquid-core.js";

export const MOTION = { burst: 0, fountain: 1, ring: 2, rain: 3, implode: 4, spiral: 5, orbit: 6, float: 7, confetti: 8, trail: 9 };
export const SHAPE = { dot: 0, star: 1, ring: 2, icon: 3, smoke: 4, spark: 5 };
export const GROUND = { flash: 0, sigil: 1, cracks: 2, pentagram: 3, rays: 4, ripples: 5, frost: 6, bloom: 7, portal: 8, bolt: 9, hex: 10, runes: 11, shockwave: 12 };
const GRID = 12;

export const PARTICLE_VS = /* glsl */`
attribute vec2 aCorner;
attribute vec4 aSeed;
attribute vec3 aOrigin;
attribute vec3 aVel;
attribute float aBorn;
uniform float uTime;
uniform float uMotion;
uniform float uLife;
uniform float uDelay;
uniform vec2 uSpeed;
uniform float uDrag;
uniform float uGravity;
uniform float uRadius;
uniform float uHeight;
uniform float uSpin;
uniform float uRot;
uniform float uFlutter;
uniform vec3 uDrift;
uniform vec2 uSize;
uniform float uUnit;
uniform float uShape;
uniform float uFloor;
varying vec2 vC;
varying float vLife;
varying float vAge;
varying vec4 vSeed;
varying float vFloor;
varying float vClear;

vec3 adfMotion(vec4 s, float age, float life) {
  float ang = s.x * 6.2831853;
  float sp = mix(uSpeed.x, uSpeed.y, s.z);
  float dist = uDrag > 0.0 ? sp * (1.0 - exp(-uDrag * age)) / uDrag : sp * age;
  vec3 g = vec3(0.0, -0.5 * uGravity * age * age, 0.0);
  vec3 p;
  if (uMotion < 0.5) {                       // burst (sphere, upper-biased)
    float u = mix(-0.15, 1.0, s.y);
    float q = sqrt(max(1.0 - u * u, 0.0));
    p = vec3(cos(ang) * q, u, sin(ang) * q) * dist + g;
  } else if (uMotion < 1.5) {                // fountain (upward cone)
    float w = 0.4 * s.y;
    p = normalize(vec3(cos(ang) * w, 1.0, sin(ang) * w)) * dist + g;
  } else if (uMotion < 2.5) {                // flat ring
    p = vec3(cos(ang), 0.05 + 0.12 * s.y, sin(ang)) * dist + g;
  } else if (uMotion < 3.5) {                // rain from above
    float r = uRadius * sqrt(s.y);
    p = vec3(cos(ang) * r, max(uHeight - dist, 0.0), sin(ang) * r);
  } else if (uMotion < 4.5) {                // implode into the die
    float u = mix(-0.1, 1.0, s.y);
    float q = sqrt(max(1.0 - u * u, 0.0));
    p = vec3(cos(ang) * q, u, sin(ang) * q) * uRadius * (0.6 + 0.4 * s.z) * (1.0 - smoothstep(0.0, 1.0, life));
  } else if (uMotion < 5.5) {                // spiral up
    float a = ang + age * uSpin;
    float r = uRadius * (0.3 + 0.7 * s.y);
    p = vec3(cos(a) * r, dist, sin(a) * r);
  } else if (uMotion < 6.5) {                // orbit
    float a = ang + age * uSpin;
    p = vec3(cos(a) * uRadius, 0.25 + 0.4 * s.y + 0.1 * sin(age * 3.0 + ang), sin(a) * uRadius);
  } else if (uMotion < 7.5) {                // float up gently
    float r = uRadius * s.y;
    p = vec3(cos(ang) * r + sin(age * 2.0 + ang) * uFlutter, dist, sin(ang) * r + cos(age * 1.7 + ang) * uFlutter);
  } else if (uMotion < 8.5) {                // confetti
    float w = 0.7 * s.y;
    p = normalize(vec3(cos(ang) * w, 1.0, sin(ang) * w)) * dist + g + vec3(sin(age * 4.0 + ang), 0.0, cos(age * 3.3 + ang)) * uFlutter;
  } else {                                   // trail: small jitter, drift, flutter, and a little of the die's own momentum
    p = (s.xyz - 0.5) * uRadius + g + vec3(sin(age * 5.0 + ang), 0.0, cos(age * 4.0 + ang)) * uFlutter * age
        + aVel * (1.0 - exp(-3.0 * age)) / 3.0;
  }
  return p + uDrift * age;
}

void main() {
  float age = uTime - aBorn - aSeed.w * uDelay;
  float life = clamp(age / (uLife * (0.6 + 0.4 * aSeed.z)), 0.0, 1.0);
  vec3 local = adfMotion(aSeed, max(age, 0.0), life) * uUnit;
  vec4 wp = modelMatrix * vec4(aOrigin + local, 1.0);
  // particles sink into the table softly instead of ending at a hard line
  vFloor = smoothstep(uFloor - 0.02 * uUnit, uFloor + 0.3 * uUnit, wp.y);
  wp.y = max(wp.y, uFloor);
  vec4 mv = viewMatrix * wp;
  // keep the resting die's faces clear: a particle that sits between the camera and the die fades out, so
  // the number on the face stays readable
  vec4 mvc = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float off = length(mv.xy - mvc.xy) / uUnit;
  vClear = mv.z > mvc.z ? smoothstep(0.6, 1.2, off) : 1.0;
  float size = mix(uSize.x, uSize.y, life) * uUnit * min(max(age, 0.0) * 12.0, 1.0);
  vec2 corner = aCorner;
  if (uRot != 0.0) {
    float a = aSeed.x * 6.2831853 + age * uRot;
    corner = mat2(cos(a), -sin(a), sin(a), cos(a)) * corner;
  }
  if (uShape > 4.5) {                        // spark: stretch along screen velocity
    vec3 l2 = adfMotion(aSeed, max(age, 0.0) + 0.04, life) * uUnit;
    vec4 mv2 = viewMatrix * modelMatrix * vec4(aOrigin + l2, 1.0);
    vec2 d = mv2.xy - mv.xy;
    float len = length(d);
    vec2 dir = len > 1e-6 ? d / len : vec2(0.0, 1.0);
    vec2 perp = vec2(-dir.y, dir.x);
    mv.xy += dir * aCorner.y * (size + len * 1.5) + perp * aCorner.x * size * 0.25;
  } else {
    mv.xy += corner * size;
  }
  gl_Position = projectionMatrix * mv;
  if (age < 0.0 || life >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vC = aCorner;
  vLife = life;
  vAge = age;
  vSeed = aSeed;
}
`;

export const PARTICLE_FS = /* glsl */`
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uColorBy;
uniform float uRainbow;
uniform float uShape;
uniform float uIcon;
uniform float uAdditive;
uniform float uFlicker;
uniform float uTime;
uniform sampler2D uAtlas;
uniform sampler2D uSmoke;
uniform float uHasSmoke;
varying vec2 vC;
varying float vLife;
varying float vAge;
varying vec4 vSeed;
varying float vFloor;
varying float vClear;

vec3 adfHue(float h) {
  return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
}

void main() {
  float d = length(vC);
  float a;
  if (uShape < 0.5) a = pow(max(1.0 - d, 0.0), 2.0) * (1.0 + 2.0 * pow(max(1.0 - d, 0.0), 6.0));
  else if (uShape < 1.5) {
    float flare = max(0.0, 1.0 - min(abs(vC.x), abs(vC.y)) * 9.0) * max(0.0, 1.0 - d);
    a = pow(max(1.0 - d, 0.0), 3.0) * 0.8 + flare;
  }
  else if (uShape < 2.5) a = smoothstep(0.14, 0.0, abs(d - 0.72));
  else if (uShape < 3.5) {
    vec2 cell = vec2(mod(uIcon, ${GRID.toFixed(1)}), floor(uIcon / ${GRID.toFixed(1)}));
    vec2 st = (cell + vec2(vC.x * 0.5 + 0.5, 0.5 - vC.y * 0.5)) / ${GRID.toFixed(1)};
    a = textureLod(uAtlas, st, 0.0).a + textureLod(uAtlas, st, 2.5).a * 0.35;
  }
  else if (uShape < 4.5) {
    // smoke: the cloud texture (each puff showing a different part of it) inside a soft round falloff,
    // or a plain soft blob when the texture hasn't loaded
    float blob = smoothstep(1.0, 0.15, d) * 0.5;
    vec2 suv = vC * 0.36 + 0.5 + (vSeed.xy - 0.5) * 0.26;
    float puff = texture2D(uSmoke, suv).r * smoothstep(1.0, 0.2, d) * 0.75;
    a = mix(blob, puff, uHasSmoke);
  }
  else a = (1.0 - abs(vC.x)) * smoothstep(1.0, 0.2, abs(vC.y));
  if (d > 1.0 && uShape < 4.5) discard;
  vec3 col = uRainbow > 0.5 ? adfHue(vSeed.x + vAge * 0.35) : mix(uColA, uColB, uColorBy > 0.5 ? vLife : vSeed.y);
  float fade = pow(max(1.0 - vLife, 0.0), 1.2) * vFloor * vClear;
  if (uShape > 3.5 && uShape < 4.5) fade *= min(vLife * 5.0, 1.0);
  if (uFlicker > 0.0) fade *= 1.0 - uFlicker * step(0.5, fract(sin(floor(uTime * 18.0) + vSeed.x * 91.7) * 43758.5));
  a = clamp(a * fade, 0.0, 1.0);
  if (a < 0.003) discard;
  gl_FragColor = uAdditive > 0.5 ? vec4(col * a, a) : vec4(col, a);
}
`;

export const GROUND_VS = /* glsl */`
attribute vec2 aCorner;
uniform float uUnit;
uniform float uRadius;
varying vec2 vC;
void main() {
  vC = aCorner;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(aCorner.x * uRadius * uUnit, 0.0, aCorner.y * uRadius * uUnit, 1.0);
}
`;

export const GROUND_FS = /* glsl */`
uniform float uTime;
uniform float uMode;
uniform float uLife;
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uAdditive;
varying vec2 vC;
float hh(float n) { return fract(sin(n) * 43758.5453); }
float seg(vec2 p, vec2 a, vec2 b, float w) {
  vec2 pa = p - a; vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return smoothstep(w, 0.0, length(pa - ba * t));
}
void main() {
  float r = length(vC);
  if (r > 1.0) discard;
  float a = atan(vC.y, vC.x + 1e-6);
  float T = uTime;
  float fade = smoothstep(0.0, 0.18, T) * (1.0 - smoothstep(uLife * 0.65, uLife, T));
  float v = 0.0;
  float mixT = r;
  if (uMode < 0.5) {                                 // flash + expanding ring
    float rr = T / uLife * 1.6;
    v = exp(-((r - rr) * 9.0) * ((r - rr) * 9.0)) * (1.0 - clamp(T / uLife, 0.0, 1.0)) + exp(-r * r * 10.0) * max(0.0, 1.0 - T * 2.5);
    fade = 1.0;
  } else if (uMode < 1.5 || (uMode > 10.5 && uMode < 11.5)) {        // sigil / rune ring
    float rot = T * 0.8;
    float ring = smoothstep(0.014, 0.0, abs(r - 0.92)) + smoothstep(0.009, 0.0, abs(r - 0.8)) + smoothstep(0.009, 0.0, abs(r - 0.5));
    float sg = (a + rot) / 6.2831853;
    float ticks = step(0.75, fract(sg * 36.0)) * step(0.8, r) * step(r, 0.92);
    float rs = (a - rot * 0.5) / 6.2831853 * 16.0;
    float runes = step(0.5, hh(floor(rs))) * step(0.83, r) * step(r, 0.89) * step(0.3, fract(rs * 3.0));
    float tri = 0.0;
    if (uMode < 1.5) {
      for (int k = 0; k < 6; k++) {
        float ak = float(k) * 1.0471976 + rot * 0.5;
        tri += seg(vC, vec2(cos(ak), sin(ak)) * 0.8, vec2(cos(ak + 2.0944), sin(ak + 2.0944)) * 0.8, 0.012);
      }
    } else {
      float rs2 = (a + rot) / 6.2831853 * 10.0;
      tri = step(0.4, hh(floor(rs2) + 7.0)) * step(0.55, r) * step(r, 0.72) * step(0.25, fract(rs2 * 2.0));
    }
    float sweep = step(fract((a + 3.14159) / 6.2831853), smoothstep(0.0, 1.0, T * 1.4));
    v = (ring + ticks + runes + tri * 0.8) * sweep;
    mixT = 0.5 + 0.5 * sin(r * 10.0 - T * 4.0);
  } else if (uMode < 2.5) {                          // cracks
    float grow = smoothstep(0.0, 0.6, T) * 0.95;
    for (int k = 0; k < 9; k++) {
      float fk = float(k);
      float ak = fk * 0.698 + hh(fk) * 0.5 - 3.14159;
      float wig = ak + 0.18 * sin(r * 13.0 + fk * 2.0) + 0.08 * sin(r * 31.0 + fk);
      float dA = abs(mod(a - wig + 3.14159, 6.2831853) - 3.14159) * r;
      float lenk = grow * (0.6 + 0.4 * hh(fk + 3.0));
      v += smoothstep(0.025, 0.0, dA) * step(r, lenk) * (1.0 - r / max(lenk, 0.01) * 0.5);
    }
    v += exp(-r * r * 14.0) * 0.5;
  } else if (uMode < 3.5) {                          // pentagram
    float rot = T * 0.3;
    float ring = smoothstep(0.012, 0.0, abs(r - 0.9)) + smoothstep(0.008, 0.0, abs(r - 0.82));
    float st = 0.0;
    for (int k = 0; k < 5; k++) {
      float ak = float(k) * 1.2566371 + rot + 1.5708;
      float ak2 = ak + 2.5132741;
      st += seg(vC, vec2(cos(ak), sin(ak)) * 0.82, vec2(cos(ak2), sin(ak2)) * 0.82, 0.014);
    }
    float sweep = smoothstep(0.0, 0.8, T);
    v = (ring + st) * sweep;
  } else if (uMode < 4.5) {                          // light rays
    float rays = pow(max(0.5 + 0.5 * cos(a * 14.0 + T * 1.5), 0.0), 6.0) + pow(max(0.5 + 0.5 * cos(a * 9.0 - T), 0.0), 8.0) * 0.6;
    v = rays * (1.0 - r) * 1.2 + exp(-r * r * 8.0) * 0.6;
  } else if (uMode < 5.5) {                          // ripples
    for (int k = 0; k < 4; k++) {
      float rr = (T - float(k) * 0.25) * 0.7;
      v += exp(-((r - rr) * 14.0) * ((r - rr) * 14.0)) * step(0.0, rr) * (1.0 - clamp(rr, 0.0, 1.0));
    }
  } else if (uMode < 6.5) {                          // frost spikes
    float grow = smoothstep(0.0, 0.7, T);
    for (int k = 0; k < 12; k++) {
      float fk = float(k);
      float ak = fk * 0.5236 + hh(fk) * 0.2 - 3.14159;
      float dA = abs(mod(a - ak + 3.14159, 6.2831853) - 3.14159) * r;
      float lenk = grow * (0.5 + 0.5 * hh(fk + 9.0));
      float w = 0.03 * (1.0 - r / max(lenk, 0.01));
      v += smoothstep(w, 0.0, dA) * step(r, lenk);
      float side = abs(mod(a - ak - 0.5 + 3.14159, 6.2831853) - 3.14159) * r;
      v += smoothstep(0.012, 0.0, side) * step(r, lenk * 0.7) * step(lenk * 0.3, r) * 0.6;
    }
    v += exp(-r * r * 20.0) * 0.4;
  } else if (uMode < 7.5) {                          // blooming petals
    float open = smoothstep(0.0, 0.8, T);
    float petal = abs(cos(a * 3.0 + T * 0.3));
    float edge = petal * 0.9 * open;
    v = smoothstep(edge, edge - 0.08, r) * (0.35 + 0.65 * r / max(edge, 0.01));
    v += smoothstep(0.015, 0.0, abs(r - edge)) * 0.8;
    mixT = r / max(edge, 0.01);
  } else if (uMode < 8.5) {                          // portal swirl
    float sw = 0.5 + 0.5 * sin(a * 3.0 + log(r + 0.03) * 8.0 - T * 5.0);
    v = pow(max(sw, 0.0), 3.0) * smoothstep(1.0, 0.3, r) * smoothstep(0.0, 0.15, r) + exp(-r * r * 30.0) * 0.8;
    mixT = r;
  } else if (uMode < 9.5) {                          // forked lightning
    for (int k = 0; k < 6; k++) {
      float fk = float(k);
      float ak = fk * 1.0472 + hh(fk + floor(T * 6.0)) * 0.6;
      float wig = ak + 0.25 * sin(r * 20.0 + fk * 3.0 + floor(T * 8.0));
      float dA = abs(mod(a - wig + 3.14159, 6.2831853) - 3.14159) * r;
      v += smoothstep(0.02, 0.0, dA) * step(r, 0.95);
    }
    v *= step(0.4, hh(floor(T * 12.0)));
    v += exp(-r * r * 9.0) * 0.6;
  } else if (uMode < 11.5) {                          // hex grid pulse
    vec2 p = vC * 7.0;
    vec2 q = vec2(p.x * 1.1547, p.y + p.x * 0.57735);
    vec2 pi = floor(q);
    vec2 pf = fract(q);
    float e = min(min(pf.x, pf.y), min(1.0 - pf.x, 1.0 - pf.y));
    float wave = exp(-((r - T * 0.9) * 5.0) * ((r - T * 0.9) * 5.0));
    v = smoothstep(0.06, 0.0, e) * (0.25 + wave * 1.5) * (1.0 - r);
  } else {                                           // shockwave: a thick ring racing outward, a fainter one behind
    float rr = T / uLife * 1.25;
    float w = 0.05 + 0.05 * rr;
    v = exp(-((r - rr) * (r - rr)) / (w * w)) * (1.0 - smoothstep(0.6, 1.0, T / uLife));
    v += exp(-((r - rr * 0.6) * (r - rr * 0.6)) / (w * w * 0.5)) * 0.35 * (1.0 - smoothstep(0.5, 0.9, T / uLife));
    v += exp(-r * r * 16.0) * max(0.0, 1.0 - T * 4.0) * 0.6;
    mixT = r;
  }
  vec3 col = mix(uColA, uColB, clamp(mixT, 0.0, 1.0));
  float al = clamp(v * fade, 0.0, 1.0);
  gl_FragColor = uAdditive > 0.5 ? vec4(col * v * 1.8 * fade, al) : vec4(col, al);
}
`;

export const hexLinear = (h) => [0, 2, 4].map((i) => Math.pow(parseInt(String(h).slice(1 + i, 3 + i), 16) / 255, 2.2));

/** Borrow three.js classes from a die mesh. */
export function threeFrom(dicemesh) {
  let mesh = dicemesh?.isMesh ? dicemesh : null;
  if (!mesh) dicemesh?.traverse?.((o) => { if (!mesh && o.isMesh) mesh = o; });
  if (!mesh?.geometry) return null;
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return {
    Mesh: mesh.constructor,
    Geometry: mesh.geometry.constructor,
    Attribute: mesh.geometry.getAttribute("position").constructor,
    Material: mat.constructor,
    Vector3: mesh.position?.constructor,
    map: mat.map ?? null
  };
}

/** Icon atlas texture shared by inclusions, effects and trails (and the smoke puff sprite). */
export function ensureAtlas(T) {
  if (T?.map) {
    for (const [image, key] of [[SPRITES.image, "texture"], [SPRITES.smoke, "smokeTexture"]]) {
      if (!SPRITES[key] && image) {
        const tex = new T.map.constructor(image);
        tex.flipY = false;
        tex.needsUpdate = true;
        SPRITES[key] = tex;
      }
    }
  }
  return SPRITES.texture;
}

function shaderMaterial(T, key, vs, fs, uniforms, additive) {
  const m = new T.Material();
  m.transparent = true;
  m.depthWrite = false;
  m.blending = additive ? 2 : 1;
  m.side = 2;
  m.toneMapped = false;
  if ("transmission" in m) m.transmission = 0;
  if (additive && m.emissive) m.emissive.setRGB(1, 1, 1);
  // The uniforms live on the material so a material that is reused for another layer can be pointed at
  // that layer's values instead of the ones it was made with.
  m.userData.adfSource = uniforms;
  m.userData.adfClock = uniforms.uTime;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, m.userData.adfSource);
    shader.uniforms.uTime = m.userData.adfClock;
    m.userData.adfLive = shader.uniforms;
    shader.vertexShader = vs;
    shader.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => `adf-fx-${key}`;
  return m;
}

/**
 * Take a spare material from `free` and point it at this layer's clock and scale, or make a new one.
 * (The scale matters: Dice So Nice can change it between rolls when it autoscales the dice.)
 */
function takeMaterial(T, key, vs, fs, uniforms, additive, free) {
  const m = free?.pop();
  if (!m) return shaderMaterial(T, key, vs, fs, uniforms, additive);
  m.userData.adfClock = uniforms.uTime;
  const live = m.userData.adfLive;
  if (!live) m.userData.adfSource = uniforms;          // never compiled yet: swap the whole set
  else {
    live.uTime = uniforms.uTime;
    for (const k of ["uUnit", "uFloor"]) if (live[k]) live[k].value = uniforms[k].value;
  }
  return m;
}

/** Give a material back for the next layer that needs the same look. */
export function releaseMaterial(free, material) {
  free?.push(material);
}

/** Uniforms for a particle layer definition. */
export function particleUniforms(L, time, unit, atlas) {
  const add = L.additive !== false && L.shape !== "smoke";
  const iconIdx = L.icon ? (SPRITES.index?.[L.icon] ?? 0) : 0;
  return {
    uTime: time,
    uMotion: { value: MOTION[L.motion ?? "burst"] ?? 0 },
    uLife: { value: L.life ?? 1.2 },
    uDelay: { value: L.delay ?? 0.15 },
    uSpeed: { value: L.speed ?? [2, 5] },
    uDrag: { value: L.drag ?? 0 },
    uGravity: { value: L.gravity ?? 0 },
    uRadius: { value: L.radius ?? 1.5 },
    uHeight: { value: L.height ?? 4 },
    uSpin: { value: L.spin ?? 2 },
    uRot: { value: L.rot ?? 0 },
    uFlutter: { value: L.flutter ?? 0 },
    uDrift: { value: L.drift ?? [0, 0, 0] },
    uSize: { value: L.size ?? [0.2, 0.05] },
    uUnit: { value: unit },
    uShape: { value: SHAPE[L.shape ?? (L.icon ? "icon" : "dot")] ?? 0 },
    uIcon: { value: iconIdx },
    uColA: { value: hexLinear((L.colors ?? ["#ffffff"])[0]) },
    uColB: { value: hexLinear((L.colors ?? ["#ffffff", "#ffffff"])[1] ?? (L.colors ?? ["#ffffff"])[0]) },
    uColorBy: { value: L.colorBy === "life" ? 1 : 0 },
    uRainbow: { value: L.rainbow ? 1 : 0 },
    uAdditive: { value: add ? 1 : 0 },
    uFlicker: { value: L.flicker ?? 0 },
    uFloor: { value: 0.01 * unit },
    uAtlas: { value: atlas },
    uSmoke: { value: SPRITES.smokeTexture },
    uHasSmoke: { value: SPRITES.smokeTexture ? 1 : 0 }
  };
}

/** Mark a plain three.js attribute as one value per instance (three.js keys instancing off this flag). */
function perInstance(T, array, itemSize, dynamic = false) {
  const a = new T.Attribute(array, itemSize);
  a.isInstancedBufferAttribute = true;
  a.meshPerAttribute = 1;
  if (dynamic) a.setUsage(35048);   // DynamicDrawUsage
  return a;
}

/**
 * Geometry for `count` camera-facing quads: one quad drawn `count` times, each instance with its own
 * seed and, for trails, its own spawn point, birth time and a little of the die's velocity.
 * Returns { geometry, aOrigin, aBorn, aVel }.
 *
 * Instancing keeps the buffers a quarter of the size of four real vertices per particle, which matters
 * most for trail pools that are re-uploaded every frame.
 */
export function particleGeometry(T, count, trail = false) {
  const g = new T.Geometry();
  g.setAttribute("position", new T.Attribute(new Float32Array(12), 3));
  g.setAttribute("aCorner", new T.Attribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.isInstancedBufferGeometry = true;
  g.instanceCount = count;
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const origin = new Float32Array(count * 3);
  const born = new Float32Array(count).fill(trail ? -1e6 : 0);
  const aOrigin = perInstance(T, origin, 3, trail);
  const aBorn = perInstance(T, born, 1, trail);
  const aVel = perInstance(T, new Float32Array(count * 3), 3, trail);
  g.setAttribute("aSeed", perInstance(T, seed, 4));
  g.setAttribute("aOrigin", aOrigin);
  g.setAttribute("aBorn", aBorn);
  g.setAttribute("aVel", aVel);
  return { geometry: g, aOrigin, aBorn, aVel };
}

/** Mesh for a particle layer. `free` is an optional list of spare materials to reuse. */
export function particleMesh(T, geometry, uniforms, key, free = null) {
  const mesh = new T.Mesh(geometry, takeMaterial(T, key, PARTICLE_VS, PARTICLE_FS, uniforms, uniforms.uAdditive.value > 0.5, free));
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return mesh;
}

/** The one-quad geometry every ground layer shares. */
export function groundQuad(T) {
  const g = new T.Geometry();
  g.setAttribute("position", new T.Attribute(new Float32Array(12), 3));
  g.setAttribute("aCorner", new T.Attribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** Mesh for a ground layer. `free` is an optional list of spare materials to reuse. */
export function groundMesh(T, L, time, unit, key, geometry, free = null) {
  const uniforms = {
    uTime: time, uMode: { value: GROUND[L.ground] ?? 0 }, uLife: { value: L.life ?? 2 },
    uUnit: { value: unit }, uRadius: { value: L.radius ?? 2.5 },
    uColA: { value: hexLinear((L.colors ?? ["#ffffff"])[0]) },
    uColB: { value: hexLinear((L.colors ?? ["#ffffff", "#ffffff"])[1] ?? (L.colors ?? ["#ffffff"])[0]) },
    uAdditive: { value: L.additive === false ? 0 : 1 }
  };
  const mesh = new T.Mesh(geometry, takeMaterial(T, key, GROUND_VS, GROUND_FS, uniforms, L.additive !== false, free));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return mesh;
}

/** Duration of a layer list (seconds). */
export function layersDuration(layers) {
  return Math.max(...layers.map((L) => (L.life ?? (L.ground ? 2 : 1.2)) + (L.type === "p" ? (L.delay ?? 0.15) : 0) + (L.start ?? 0))) + 0.1;
}

/* ------------------------------------------------------------------ light pillar (beam) */
// A shaft of light rising from the die. It is drawn along the camera's own up direction, so it still reads
// as a pillar when the camera looks steeply down at the table (where a world-vertical shaft is seen end-on).
export const BEAM_VS = /* glsl */`
attribute vec2 aCorner;
uniform float uUnit;
uniform float uWidth;
uniform float uHeight;
varying vec2 vC;
void main() {
  vC = aCorner;
  vec3 c = modelMatrix[3].xyz;
  vec3 up = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
  vec3 right = normalize(cross(up, cameraPosition - c));
  vec3 wp = c + right * (aCorner.x * uWidth * uUnit) + up * (aCorner.y * uHeight * uUnit);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

export const BEAM_FS = /* glsl */`
uniform float uTime;
uniform float uLife;
uniform vec3 uColA;
uniform vec3 uColB;
varying vec2 vC;
void main() {
  float x = max(1.0 - abs(vC.x), 0.0);
  float core = pow(x, 2.2);
  float halo = pow(x, 1.2) * 0.45;
  float grow = smoothstep(0.0, 0.12, uTime);                              // shoots up from the die
  float fade = smoothstep(0.0, 0.08, uTime) * (1.0 - smoothstep(uLife * 0.55, uLife, uTime));
  float flick = 0.85 + 0.15 * sin(uTime * 40.0 + vC.y * 9.0);
  float a = (core + halo) * pow(1.0 - vC.y, 1.4) * step(vC.y, grow) * fade * flick;
  gl_FragColor = vec4(mix(uColB, uColA, core) * a, a);
}
`;

export function beamQuad(T) {
  const g = new T.Geometry();
  g.setAttribute("position", new T.Attribute(new Float32Array(12), 3));
  g.setAttribute("aCorner", new T.Attribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

export function beamMesh(T, L, time, unit, geometry, free = null) {
  const c = L.colors ?? ["#ffffff"];
  const uniforms = {
    uTime: time, uLife: { value: L.life ?? 1.6 }, uUnit: { value: unit },
    uWidth: { value: L.width ?? 0.9 }, uHeight: { value: L.height ?? 6 },
    uColA: { value: hexLinear(c[0]) }, uColB: { value: hexLinear(c[1] ?? c[0]) }
  };
  const mesh = new T.Mesh(geometry, takeMaterial(T, "beam", BEAM_VS, BEAM_FS, uniforms, true, free));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return mesh;
}

/* ------------------------------------------------------------------ lightning bolt from above */
// A jagged ribbon (two crossed ribbons, so it has body from any side) that strikes, flickers and is gone.
export const BOLT_VS = /* glsl */`
attribute vec2 aUv;
varying vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const BOLT_FS = /* glsl */`
uniform float uTime;
uniform float uLife;
uniform vec3 uColA;
uniform vec3 uColB;
varying vec2 vUv;
void main() {
  float x = max(1.0 - abs(vUv.x), 0.0);
  float core = pow(x, 4.0);
  float halo = pow(x, 1.5) * 0.4;
  float strike = step(uTime, 0.09) + step(0.16, uTime) * step(uTime, 0.26) * 0.8 + step(0.34, uTime) * step(uTime, 0.42) * 0.5;
  float after = exp(-uTime * 5.0) * 0.25;
  float a = (core + halo) * (strike + after) * (1.0 - smoothstep(uLife * 0.8, uLife, uTime));
  gl_FragColor = vec4(mix(uColB, uColA, core) * a, a);
}
`;

/**
 * Each strike gets its own shape, so this mesh owns its geometry. The ribbon is laid out along the camera's
 * up direction (like the pillar and the words), so the bolt comes down the screen to the die from any angle.
 */
export function boltMesh(T, L, time, unit, free = null, cam = null) {
  const H = (L.height ?? 7) * unit, w = (L.width ?? 0.3) * unit * 0.5;
  const V3 = T.Vector3;
  const e = cam?.matrixWorld?.elements;
  const up = e ? new V3(e[4], e[5], e[6]).normalize() : new V3(0, 1, 0);
  const right = e ? new V3(e[0], e[1], e[2]).normalize() : new V3(1, 0, 0);
  const depth = new V3().crossVectors(right, up);
  const segs = 14;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;                              // 0 at the top, 1 at the die
    const j = ((1 - t) * 0.9 + 0.08) * unit;         // wide swings up high, tight near the die
    const a = (Math.random() - 0.5) * j, b = (Math.random() - 0.5) * j * 0.5;
    pts.push([right.x * a + depth.x * b + up.x * H * (1 - t), right.y * a + depth.y * b + up.y * H * (1 - t), right.z * a + depth.z * b + up.z * H * (1 - t)]);
  }
  const pos = [], uv = [], idx = [];
  const ribbon = (a, b) => {
    const base = pos.length / 3;
    for (const [p, v] of [[a, 0], [b, 1]]) {
      for (const s of [-1, 1]) {
        pos.push(p[0] + right.x * s * w, p[1] + right.y * s * w, p[2] + right.z * s * w);
        uv.push(s, v);
      }
    }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  };
  for (let i = 0; i < segs; i++) ribbon(pts[i], pts[i + 1]);
  for (let k = 0; k < 2; k++) {                      // a couple of forks
    const a = pts[3 + Math.floor(Math.random() * 6)];
    const sx = (Math.random() - 0.5) * 1.6 * unit, sd = (Math.random() - 0.5) * 0.8 * unit, sy = H * 0.22;
    ribbon(a, [a[0] + right.x * sx + depth.x * sd - up.x * sy, a[1] + right.y * sx + depth.y * sd - up.y * sy, a[2] + right.z * sx + depth.z * sd - up.z * sy]);
  }
  const g = new T.Geometry();
  g.setAttribute("position", new T.Attribute(new Float32Array(pos), 3));
  g.setAttribute("aUv", new T.Attribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  const c = L.colors ?? ["#ffffff", "#80c8ff"];
  const uniforms = {
    uTime: time, uLife: { value: L.life ?? 0.9 },
    uColA: { value: hexLinear(c[0]) }, uColB: { value: hexLinear(c[1] ?? c[0]) }
  };
  const mesh = new T.Mesh(g, takeMaterial(T, "bolt", BOLT_VS, BOLT_FS, uniforms, true, free));
  mesh.frustumCulled = false;
  mesh.renderOrder = 11;
  return mesh;
}

/* ------------------------------------------------------------------ floating text */
export const TEXT_VS = /* glsl */`
uniform float uUnit;
uniform vec2 uSize;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 c = modelMatrix[3].xyz;
  vec3 up = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
  vec3 right = normalize(cross(up, cameraPosition - c));
  vec3 wp = c + right * (position.x * uSize.x * uUnit) + up * (position.y * uSize.y * uUnit);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

export const TEXT_FS = /* glsl */`
uniform sampler2D uMap;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * uAlpha;
  gl_FragColor = vec4(t.rgb * a, a);
}
`;

const textTextures = new Map();
/** The words, drawn once into a texture: bright face, dark outline, so they read over anything. */
function textTexture(T, text, color) {
  const key = `${text}|${color}`;
  let tex = textTextures.get(key);
  if (tex) return tex;
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 128;
  const g = cv.getContext("2d");
  g.font = '900 88px Impact, "Arial Black", "Segoe UI Black", sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = 16;
  g.strokeStyle = "rgba(24,10,0,0.92)";
  g.strokeText(text, 256, 68);
  const grad = g.createLinearGradient(0, 26, 0, 110);
  grad.addColorStop(0, "#fffbe6");
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, color);
  g.fillStyle = grad;
  g.fillText(text, 256, 68);
  tex = new T.map.constructor(cv);
  textTextures.set(key, tex);
  return tex;
}

export function textQuad(T) {
  const g = new T.Geometry();
  g.setAttribute("position", new T.Attribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setAttribute("uv", new T.Attribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** Returns { mesh, uniforms }; the caller moves the mesh and sets uAlpha each frame. */
export function textMesh(T, L, time, unit, geometry, free = null) {
  const uniforms = {
    uTime: time, uUnit: { value: unit }, uSize: { value: L.size ?? [2.6, 0.65] }, uAlpha: { value: 0 },
    uMap: { value: T.map ? textTexture(T, L.text, (L.colors ?? ["#ffd23a"])[0]) : null }
  };
  // drawn over the scene, not added into it: the dark outline has to stay dark for the words to read
  const mesh = new T.Mesh(geometry, takeMaterial(T, "text", TEXT_VS, TEXT_FS, uniforms, false, free));
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  return { mesh, uniforms };
}
