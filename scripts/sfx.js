/**
 * Nat 20 / nat 1 burst effects for Dice So Nice (Special Effects API).
 *
 * Built without importing three.js: the classes we need are taken from the die's own mesh
 * (Mesh, BufferGeometry, BufferAttribute, its material class), and the look is entirely our
 * own shaders installed through onBeforeCompile. Works around any die, any theme.
 *
 * makeSfxClasses(DiceSFX) -> array of effect classes to pass to dice3d.addSFXMode().
 */

const PARTICLE_VS = /* glsl */`
attribute vec2 aCorner;
attribute vec4 aSeed;
uniform float uTime;
uniform float uMode;
uniform float uScale;
uniform float uDur;
varying vec2 vC;
varying float vLife;
varying vec4 vSeed;
void main() {
  float delay = aSeed.w * (uMode > 0.5 ? 0.5 : 0.15);
  float age = max(uTime - delay, 0.0);
  float life = clamp(age / (uDur * (0.55 + 0.45 * aSeed.z)), 0.0, 1.0);
  float ang = aSeed.x * 6.2831853;
  vec3 c;
  float size;
  if (uMode < 0.5) {                 // sparks: burst out and up, then fall
    float sp = 2.5 + aSeed.z * 4.5;
    vec3 dir = normalize(vec3(cos(ang), 0.35 + aSeed.y * 1.6, sin(ang)));
    c = dir * sp * age + vec3(0.0, -3.5 * age * age, 0.0);
    size = (0.2 + 0.16 * aSeed.y) * (1.0 - life * 0.8);
  } else if (uMode < 1.5) {          // smoke: billow up and out
    float sp = 0.6 + aSeed.z * 0.8;
    c = vec3(cos(ang) * sp * age * 0.8, 0.2 + age * (0.9 + aSeed.y * 0.9), sin(ang) * sp * age * 0.8);
    size = (0.3 + life * 0.75) * (0.7 + aSeed.y * 0.5);
  } else {                           // embers / motes: drift up and fall
    vec3 dir = normalize(vec3(cos(ang), 0.8 + aSeed.y, sin(ang)));
    c = dir * (1.0 + aSeed.z * 1.5) * age + vec3(sin(age * 6.0 + ang) * 0.1, -1.2 * age * age, 0.0);
    size = 0.13 * (1.0 - life * 0.7);
  }
  vec4 mv = modelViewMatrix * vec4(c, 1.0);
  mv.xy += aCorner * size * uScale;
  gl_Position = projectionMatrix * mv;
  if (uTime < delay || life >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vC = aCorner;
  vLife = life;
  vSeed = aSeed;
}
`;

const PARTICLE_FS = /* glsl */`
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uMode;
varying vec2 vC;
varying float vLife;
varying vec4 vSeed;
void main() {
  float d = length(vC);
  if (d > 1.0) discard;
  if (uMode < 0.5 || uMode > 1.5) {
    float a = pow(1.0 - d, 2.0);
    vec3 col = mix(uColA, uColB, vSeed.y) * (1.0 + 2.0 * pow(1.0 - d, 6.0));
    gl_FragColor = vec4(col * a, a);
  } else {
    float a = smoothstep(1.0, 0.1, d) * (1.0 - vLife) * min(vLife * 6.0, 1.0) * 0.42;
    gl_FragColor = vec4(mix(uColA, uColB, vLife), a);
  }
}
`;

const GROUND_VS = /* glsl */`
attribute vec2 aCorner;
varying vec2 vC;
void main() {
  vC = aCorner;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(aCorner.x, 0.0, aCorner.y, 1.0);
}
`;

const GROUND_FS = /* glsl */`
uniform float uTime;
uniform float uMode;
uniform float uDur;
uniform vec3 uColA;
uniform vec3 uColB;
varying vec2 vC;
float hh(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float r = length(vC);
  if (r > 1.0) discard;
  float a = atan(vC.y, vC.x);
  float fade = smoothstep(0.0, 0.2, uTime) * (1.0 - smoothstep(uDur * 0.7, uDur, uTime));
  float v = 0.0;
  vec3 col = uColA;
  if (uMode < 0.5) {                 // expanding flash ring
    float rr = uTime * 1.4;
    float band = exp(-pow((r - rr) * 9.0, 2.0)) * (1.0 - clamp(uTime / 1.2, 0.0, 1.0));
    float core = exp(-r * r * 10.0) * max(0.0, 1.0 - uTime * 2.0);
    v = band + core;
    col = mix(uColA, uColB, r);
    fade = 1.0;
  } else if (uMode < 1.5) {          // arcane sigil drawing itself
    float rot = uTime * 0.8;
    float ring = smoothstep(0.014, 0.0, abs(r - 0.92)) + smoothstep(0.009, 0.0, abs(r - 0.8)) + smoothstep(0.009, 0.0, abs(r - 0.5));
    float seg = (a + rot) / 6.2831853;
    float ticks = step(0.75, fract(seg * 36.0)) * step(0.8, r) * step(r, 0.92);
    float rs = (a - rot * 0.5) / 6.2831853 * 16.0;
    float runes = step(0.5, hh(floor(rs))) * step(0.83, r) * step(r, 0.89) * step(0.3, fract(rs * 3.0));
    float tri = 0.0;
    for (int k = 0; k < 6; k++) {
      float ak = float(k) * 1.0471976 + rot * 0.5;
      vec2 p0 = vec2(cos(ak), sin(ak)) * 0.8;
      vec2 p1 = vec2(cos(ak + 2.0944), sin(ak + 2.0944)) * 0.8;
      vec2 pa = vC - p0;
      vec2 ba = p1 - p0;
      float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
      tri += smoothstep(0.012, 0.0, length(pa - ba * t));
    }
    float sweep = step(fract((a + 3.14159) / 6.2831853), smoothstep(0.0, 1.0, uTime * 1.4));
    v = (ring + ticks + runes + tri * 0.8) * sweep;
    col = mix(uColA, uColB, 0.5 + 0.5 * sin(r * 10.0 - uTime * 4.0));
  } else {                           // cursed cracks spreading
    float grow = smoothstep(0.0, 0.6, uTime) * 0.95;
    for (int k = 0; k < 9; k++) {
      float fk = float(k);
      float ak = fk * 0.698 + hh(fk) * 0.5 - 3.14159;
      float wig = ak + 0.18 * sin(r * 13.0 + fk * 2.0) + 0.08 * sin(r * 31.0 + fk);
      float dAng = abs(mod(a - wig + 3.14159, 6.2831853) - 3.14159) * r;
      float lenk = grow * (0.6 + 0.4 * hh(fk + 3.0));
      v += smoothstep(0.025, 0.0, dAng) * step(r, lenk) * (1.0 - r / max(lenk, 0.01) * 0.5);
    }
    v += exp(-r * r * 14.0) * 0.5;
    col = mix(uColA, uColB, r);
  }
  gl_FragColor = vec4(col * v * 1.8 * fade, clamp(v * fade, 0.0, 1.0));
}
`;

const hex = (h) => [0, 2, 4].map((i) => Math.pow(parseInt(h.slice(1 + i, 3 + i), 16) / 255, 2.2));

/** Grab three.js classes from the die itself. */
function threeFrom(dicemesh) {
  let mesh = dicemesh?.isMesh ? dicemesh : null;
  if (!mesh) dicemesh?.traverse?.((o) => { if (!mesh && o.isMesh) mesh = o; });
  if (!mesh) return null;
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return {
    Mesh: mesh.constructor,
    Geometry: mesh.geometry.constructor,
    Attribute: mesh.geometry.getAttribute("position").constructor,
    Material: mat.constructor
  };
}

function makeMaterial(T, key, vs, fs, uniforms, additive, bloom) {
  const m = new T.Material();
  m.transparent = true;
  m.depthWrite = false;
  m.blending = additive ? 2 : 1;      // AdditiveBlending : NormalBlending
  m.side = 2;                         // DoubleSide
  m.toneMapped = false;
  if ("transmission" in m) m.transmission = 0;
  if (bloom && m.emissive) m.emissive.setRGB(1, 1, 1);   // lets Dice So Nice's glow pass pick it up
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = vs;
    shader.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => `adf-sfx-${key}`;
  return m;
}

function particleMesh(T, n, uniforms, additive, key) {
  const corner = new Float32Array(n * 8);
  const seed = new Float32Array(n * 16);
  const pos = new Float32Array(n * 12);
  const index = [];
  const corners = [-1, -1, 1, -1, 1, 1, -1, 1];
  for (let i = 0; i < n; i++) {
    const s = [Math.random(), Math.random(), Math.random(), Math.random()];
    for (let v = 0; v < 4; v++) {
      corner.set([corners[v * 2], corners[v * 2 + 1]], (i * 4 + v) * 2);
      seed.set(s, (i * 4 + v) * 4);
    }
    const b = i * 4;
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new T.Geometry();
  g.setAttribute("position", new T.Attribute(pos, 3));
  g.setAttribute("aCorner", new T.Attribute(corner, 2));
  g.setAttribute("aSeed", new T.Attribute(seed, 4));
  g.setIndex(index);
  const mesh = new T.Mesh(g, makeMaterial(T, key, PARTICLE_VS, PARTICLE_FS, uniforms, additive, additive));
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return mesh;
}

function groundMesh(T, uniforms, key) {
  const g = new T.Geometry();
  g.setAttribute("position", new T.Attribute(new Float32Array(12), 3));
  g.setAttribute("aCorner", new T.Attribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new T.Mesh(g, makeMaterial(T, key, GROUND_VS, GROUND_FS, uniforms, true, true));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return mesh;
}

/**
 * Effect recipe: list of layers. particle layer: {type:"p", mode, count, a, b, additive}
 * ground layer: {type:"g", mode, radius, a, b}
 */
const RECIPES = {
  ADFStarburst: { name: "Arcane Dice Forge: Radiant Starburst", dur: 1.9, layers: [
    { type: "g", mode: 0, radius: 3.2, a: "#fff3b0", b: "#ffb020" },
    { type: "p", mode: 0, count: 110, a: "#fff4c0", b: "#ffb020", additive: true },
    { type: "p", mode: 2, count: 50, a: "#ffffff", b: "#ffe080", additive: true }
  ] },
  ADFArcaneSigil: { name: "Arcane Dice Forge: Arcane Sigil", dur: 2.6, layers: [
    { type: "g", mode: 1, radius: 2.6, a: "#7af5ff", b: "#c58bff" },
    { type: "p", mode: 2, count: 70, a: "#a0f8ff", b: "#d0a0ff", additive: true }
  ] },
  ADFDoomSmoke: { name: "Arcane Dice Forge: Doom Smoke", dur: 2.4, layers: [
    { type: "p", mode: 1, count: 32, a: "#2a0a30", b: "#08020a", additive: false },
    { type: "p", mode: 2, count: 70, a: "#ff3010", b: "#ff8a30", additive: true },
    { type: "g", mode: 0, radius: 2.0, a: "#ff2a10", b: "#3a0000" }
  ] },
  ADFCursedCracks: { name: "Arcane Dice Forge: Cursed Cracks", dur: 2.4, layers: [
    { type: "g", mode: 2, radius: 2.8, a: "#ff3010", b: "#6a0000" },
    { type: "p", mode: 1, count: 20, a: "#140008", b: "#000000", additive: false }
  ] }
};

export const SFX_IDS = Object.keys(RECIPES);

export function makeSfxClasses(DiceSFX) {
  return Object.entries(RECIPES).map(([id, recipe]) => {
    const cls = class extends DiceSFX {
      constructor(box, dicemesh, options) {
        super(box, dicemesh, options);
        this.layers = [];
      }

      async play() {
        const T = threeFrom(this.dicemesh);
        if (!T) return false;
        const unit = this.box?.dicefactory?.baseScale || 1;
        const root = this.dicemesh.parent ?? this.dicemesh;
        const time = { value: 0 };
        for (const [i, L] of recipe.layers.entries()) {
          const uniforms = {
            uTime: time, uMode: { value: L.mode }, uDur: { value: recipe.dur },
            uScale: { value: unit }, uColA: { value: hex(L.a) }, uColB: { value: hex(L.b) }
          };
          const mesh = L.type === "g" ? groundMesh(T, uniforms, `${id}-${i}`) : particleMesh(T, L.count, uniforms, L.additive, `${id}-${i}`);
          const s = L.type === "g" ? unit * L.radius : unit;
          mesh.scale.set(s, s, s);
          mesh.position.copy(root.position);
          if (L.type === "g") mesh.position.y = 0.002 * unit;
          // glowing layers join the die's render layers so Dice So Nice's bloom pass picks them up
          if (L.type === "g" || L.additive) mesh.layers.mask |= (this.dicemesh.layers?.mask ?? 1);
          this.box.scene.add(mesh);
          this.layers.push(mesh);
        }
        this.time = time;
        this.start = performance.now();
        return true;
      }

      render() {
        if (!this.time) return;
        this.time.value = (performance.now() - this.start) / 1000;
        if (this.time.value > recipe.dur) this.destroy();
      }

      destroy() {
        for (const m of this.layers) {
          this.box.scene.remove(m);
          m.geometry.dispose();
          m.material.dispose();
        }
        this.layers = [];
        this.destroyed = true;
      }
    };
    cls.id = id;
    cls.specialEffectName = recipe.name;
    return cls;
  });
}

/** New players get these lines in their Special Effects settings. */
export const SFX_DEFAULTS = [
  { diceType: "d20", onResult: ["20"], specialEffect: "ADFStarburst" },
  { diceType: "d20", onResult: ["1"], specialEffect: "ADFDoomSmoke" }
];
