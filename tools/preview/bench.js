/**
 * Arcane Dice Forge preview bench (development only).
 *
 * Renders a d20 with the module's real liquid-core shader and plays its real burst effects and trails,
 * using three.js from node_modules (the version Dice So Nice bundles) instead of Foundry. It exists so
 * shader and effect changes can be looked at, screenshotted and timed without a live table.
 *
 *   cd tools/preview && npm install && npm start      then open the printed URL
 *
 * Everything is reachable on window.bench. URL parameters set up one frozen frame (handy for screenshots):
 *   ?set=beholder&effect=ADFStarburst&trail=fire&crit=1&scale=1&bloom=1&t=1.8&bare=1
 *   ?measure=40            average frame cost over 40 frames instead of a single frame
 * <html data-ready="1"> is set once the frame is on screen; <html data-error="..."> on failure.
 */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import { SPRITES, LIVE, NOISE, QUALITY, setQuality, advanceClock, patchLiquidShader } from "../../scripts/liquid-core.js";
import { MODELS_3D, modelForParams, attach3DInclusion, detach3DInclusion, update3DInclusions } from "../../scripts/inclusions-3d.js";
import { ICON_INDEX } from "../../scripts/icons.js";
import { LIQUID_SETS } from "../../scripts/liquid-sets.js";
import { INCLUSION_SETS } from "../../scripts/inclusion-sets.js";
import { GLOW_SYSTEMS } from "../../scripts/looks.js";
import { TEXTURES, COLORSETS } from "../../scripts/themes.js";
import { FORGE_TEXTURES, FORGE_COLORSETS, FORGE_FONTS } from "../../scripts/themes-forge.js";
import { EFFECTS, makeEffectClasses } from "../../scripts/effects.js";
import { TRAILS, TrailSystem } from "../../scripts/trails.js";

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const statusEl = $("status");
const say = (msg) => { statusEl.textContent = msg; };

/* ------------------------------------------------------------------ constants */
const IN_RADIUS = (Math.sqrt(3) * (3 + Math.sqrt(5))) / 12;   // face distance of a unit-circumradius icosahedron
const COLS = 5, ROWS = 4;                                      // 20 faces in the label atlas
const THROW_TIME = 1.2;                                        // seconds of throw before the die is at rest
const TOP_FACE = 19;                                           // the face that shows "20"

const ALL_TEXTURES = { ...TEXTURES, ...FORGE_TEXTURES };
const usesForeignTexture = (c) => {
  const ids = c.texture == null || c.texture === "none" ? [] : (Array.isArray(c.texture) ? c.texture : [c.texture]);
  return ids.some((id) => !ALL_TEXTURES[id]);          // one of Dice So Nice's own textures: not ours to ship
};
const SETS = [
  ...[...LIQUID_SETS, ...INCLUSION_SETS].map((s) => ({
    kind: "liquid", key: s.key, name: s.name, shell: s.shell, label: s.label, core: s.core
  })),
  ...GLOW_SYSTEMS.map((s) => ({
    kind: "glow", key: `glow-${s.key}`, name: `${s.name} (glowing face)`, colorset: s.colorset, emissive: s.emissive, intensity: s.intensity
  })),
  ...[...COLORSETS, ...FORGE_COLORSETS].map((c) => ({
    kind: "theme", key: c.name, name: usesForeignTexture(c) ? `${c.description} (theme, Dice So Nice texture not previewed)` : `${c.description} (theme)`,
    colorset: c, foreign: usesForeignTexture(c)
  }))
];

/* ------------------------------------------------------------------ renderer */
const canvas = $("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
// ?ss=3 renders at three times the window size in each direction. On a fast GPU the shader's share of a
// frame is too small to compare at 1x; supersampling multiplies it so before/after numbers mean something.
const SS = Math.max(1, Number(params.get("ss") ?? 1));
renderer.setPixelRatio(SS);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0c10);
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
// Close framing for looking at the die; a wider one when a trail is shown so the whole throw is in view.
const CAM_CLOSE = { pos: [0, 3.9, 5.6], look: [0, 0.8, 0] };
const CAM_WIDE = { pos: [0, 4.9, 7.2], look: [-0.7, 1.0, -0.4] };
function frameCamera(wide) {
  const c = wide ? CAM_WIDE : CAM_CLOSE;
  camera.position.set(...c.pos);
  camera.lookAt(...c.look);
}
frameCamera(false);

// Reflections come from a neutral room so the die reads as glass; ?env=0 turns them off to inspect the
// core shader on its own, and ?env=2 doubles them.
const envLevel = Number(params.get("env") ?? 0.3);
scene.environment = envLevel > 0 ? new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture : null;
scene.environmentIntensity = envLevel;
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(16, 64),
  new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.96, metalness: 0 })
);
floor.rotation.x = -Math.PI / 2;
// Dice So Nice has no table mesh under the dice, so nothing there clips the particles. Keep the bench
// floor from writing depth for the same reason (it still gives the eye a surface to rest the die on).
floor.material.depthWrite = false;
floor.renderOrder = -1;
scene.add(floor);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.5, 1.0));
composer.addPass(new OutputPass());
let useBloom = true;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(SS);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", () => { resize(); if (!playing) render(); });

/* ------------------------------------------------------------------ the die */
const ICO_VERTS = [
  [-1, 1, 0], [1, 1, 0], [-1, -1, 0], [1, -1, 0], [0, -1, 1], [0, 1, 1], [0, -1, -1], [0, 1, -1],
  [1, 0, -1], [1, 0, 1], [-1, 0, -1], [-1, 0, 1]
].map(([x, y, z]) => new THREE.Vector3(x * (1 + Math.sqrt(5)) / 2, y * (1 + Math.sqrt(5)) / 2, z).normalize());
const ICO_FACES = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
];

/** Per-face frame {u, w, n}: right, up and outward normal in the die's own space. */
const FRAMES = ICO_FACES.map((f) => {
  const [a, b, c] = f.map((k) => ICO_VERTS[k]);
  const n = new THREE.Vector3().add(a).add(b).add(c).normalize();
  const upRef = Math.abs(n.y) > 0.9 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(upRef, n).normalize();
  const w = new THREE.Vector3().crossVectors(n, u).normalize();
  return { u, w, n, edge: a.distanceTo(b) };
});

function d20Geometry() {
  const cell = 1 / COLS;
  const pos = [], nor = [], uv = [];
  ICO_FACES.forEach((f, i) => {
    const { u, w, n, edge } = FRAMES[i];
    const cx = ((i % COLS) + 0.5) * cell;
    const cy = (Math.floor(i / COLS) + 0.5) * cell;
    for (const k of f) {
      const p = ICO_VERTS[k];
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      // face-local coordinates (in edge lengths, relative to the face centre) -> atlas cell
      const x = p.dot(u) / edge, y = p.dot(w) / edge;
      uv.push(cx + x * cell * 0.78, cy - y * cell * 0.78);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Label atlas the way Dice So Nice builds it: number colour on the shell colour, flipY off. */
function labelTexture(set) {
  const S = 1024, cell = S / COLS;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  g.fillStyle = set.shell;
  g.fillRect(0, 0, S, S);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `bold ${Math.round(cell * 0.27)}px Georgia, "Times New Roman", serif`;
  g.lineWidth = 5;
  g.strokeStyle = "#000000";
  g.fillStyle = set.label;
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = ((i % COLS) + 0.5) * cell, y = (Math.floor(i / COLS) + 0.5) * cell;
    g.strokeText(String(i + 1), x, y);
    g.fillText(String(i + 1), x, y);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/* ------------------------------------------------------------------ glowing faces and themes */
// Dice So Nice builds each face on a canvas: the background colour, the texture (composited over it), then
// the label. The bench does the same for the glowing-face systems and the themes, so they can be judged on
// a die and not only as flat swatches. Materials are rough stand-ins for Dice So Nice's own.
const MATERIALS = {
  glass: { roughness: 0.15, metalness: 0, clearcoat: 0 },
  metal: { roughness: 0.5, metalness: 0.85 },
  chrome: { roughness: 0.35, metalness: 1 },      // a true mirror blows out under the bench's room lights
  stone: { roughness: 0.9, metalness: 0 },
  wood: { roughness: 0.8, metalness: 0 },
  plastic: { roughness: 0.4, metalness: 0, clearcoat: 0.4 },
  frosted: { roughness: 0.65, metalness: 0 },
  resin: { roughness: 0.25, metalness: 0, clearcoat: 0.6 },
  velvet: { roughness: 1, metalness: 0, sheen: 1 },
  iridescent: { roughness: 0.2, metalness: 0, iridescence: 1 },
  pristine: { roughness: 0.05, metalness: 0, clearcoat: 1 }
};
const imageCache = new Map();
function faceImage(src) {
  if (!imageCache.has(src)) imageCache.set(src, loadImage(src));
  return imageCache.get(src);
}
const localPath = (p) => `../../${p.replace("modules/arcane-dice-forge/", "")}`;
const fontCache = new Map();
function loadFont(family) {
  const file = FORGE_FONTS[family];
  if (!file) return Promise.resolve();
  if (!fontCache.has(family)) {
    fontCache.set(family, (async () => {
      try {
        const face = new FontFace(family, `url(../../fonts/${file})`);
        await face.load();
        document.fonts.add(face);
      } catch { /* fall back to the default serif */ }
    })());
  }
  return fontCache.get(family);
}
function drawLabel(g, i, fill, outline, font) {
  const S = 1024, cell = S / COLS;
  const x = ((i % COLS) + 0.5) * cell, y = (Math.floor(i / COLS) + 0.5) * cell;
  g.font = `bold ${Math.round(cell * 0.27)}px ${font}`;
  g.lineWidth = 5;
  g.strokeStyle = outline;
  g.fillStyle = fill;
  g.strokeText(String(i + 1), x, y);
  g.fillText(String(i + 1), x, y);
}

async function texturedDie(set) {
  const c = set.colorset;
  await loadFont(c.font);
  const font = `"${c.font ?? "Georgia"}", Georgia, "Times New Roman", serif`;
  const S = 1024, cell = S / COLS;
  const mk = () => { const cv = document.createElement("canvas"); cv.width = cv.height = S; return cv; };
  const mapCv = mk(), emiCv = mk(), bumpCv = mk();
  const m = mapCv.getContext("2d"), e = emiCv.getContext("2d"), b = bumpCv.getContext("2d");
  for (const g of [m, e, b]) { g.textAlign = "center"; g.textBaseline = "middle"; }
  e.fillStyle = "#000000"; e.fillRect(0, 0, S, S);
  b.fillStyle = "#808080"; b.fillRect(0, 0, S, S);
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = (i % COLS) * cell, y = Math.floor(i / COLS) * cell;
    if (set.kind === "glow") {
      const dir = `../../textures/${set.key.slice(5)}`;                 // "glow-molten" -> textures/molten
      const [bg, emi, bump] = await Promise.all(["bg", "emi", "bump"].map((kind) => faceImage(`${dir}/${kind}${i % 4}.png`)));
      m.drawImage(bg, x, y, cell, cell);
      e.drawImage(emi, x, y, cell, cell);
      b.drawImage(bump, x, y, cell, cell);
    } else {
      m.fillStyle = Array.isArray(c.background) ? c.background[i % c.background.length] : c.background;
      m.fillRect(x, y, cell, cell);
      const ids = c.texture == null || c.texture === "none" ? [] : (Array.isArray(c.texture) ? c.texture : [c.texture]);
      const def = ids.length ? ALL_TEXTURES[ids[i % ids.length]] : null;
      if (def) {
        const img = await faceImage(localPath(def.source));
        if (img) {
          m.globalCompositeOperation = def.composite || "source-over";
          m.drawImage(img, x, y, cell, cell);
          m.globalCompositeOperation = "source-over";
        }
        if (def.bump) {
          const bp = await faceImage(localPath(def.bump));
          if (bp) b.drawImage(bp, x, y, cell, cell);
        }
      }
    }
    drawLabel(m, i, c.foreground, c.outline ?? "#000000", font);
    // glowing numbers: drawn dimmer than the cracks, which is how they read on the table (at full
    // strength the bench's bloom turns them into white blobs)
    if (set.kind === "glow" || c.emissiveLabels) drawLabel(e, i, "#9a9a9a", "#9a9a9a", font);
    if (set.kind === "glow") drawLabel(b, i, "#ffffff", "#ffffff", font);
  }
  const tex = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.flipY = false;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  };
  const glow = set.kind === "glow";
  return new THREE.MeshPhysicalMaterial({
    map: tex(mapCv, true), emissiveMap: tex(emiCv, true), bumpMap: tex(bumpCv, false), bumpScale: 1.5,
    emissive: new THREE.Color(glow ? set.emissive : 0xffffff),
    emissiveIntensity: glow ? set.intensity : (c.emissiveLabels ? 0.6 : 0),
    envMapIntensity: 1,
    ...(MATERIALS[c.material] ?? MATERIALS.plastic)
  });
}

/** Orientation that rests `face` on the table with its number upright for the camera. */
function restQuaternion(face) {
  const { u, w, n } = FRAMES[face];
  const from = new THREE.Matrix4().makeBasis(u, w, n);
  const to = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0));
  return new THREE.Quaternion().setFromRotationMatrix(to.multiply(from.invert()));
}

const geometry = d20Geometry();
let die = null;
let dieScale = 1;
const restQuat = restQuaternion(TOP_FACE);
// Dice So Nice keeps the die mesh at the origin of a group that the physics moves, and the module's
// trails and effects follow that group's position. The bench does the same, so the code under test
// sees the same structure it does in Foundry.
const holder = new THREE.Group();
scene.add(holder);

async function buildDie(setKey, { crit = 0, scale = 1 } = {}) {
  const set = SETS.find((s) => s.key === setKey) ?? SETS[0];
  if (die) {
    detach3DInclusion(die);
    holder.remove(die);
    for (const t of [die.material.map, die.material.emissiveMap, die.material.bumpMap]) t?.dispose();
    die.material.dispose();
  }
  if (set.kind !== "liquid") {
    die = new THREE.Mesh(geometry, await texturedDie(set));
    dieScale = scale;
    die.scale.setScalar(scale);
    holder.add(die);
    box.throwEngine.diceList = [die];
    atRest();
    return set;
  }
  const tex = labelTexture(set);
  const has3DInc = !!modelForParams(set.core);
  const material = new THREE.MeshPhysicalMaterial({
    map: tex, emissiveMap: tex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.6,
    roughness: 0.22, metalness: 0, clearcoat: 0, envMapIntensity: 1,
    transparent: true, opacity: 1
  });
  material.userData.adfCrit = { value: crit };
  material.onBeforeCompile = (shader) => {
    const ok = patchLiquidShader(shader, { ...set.core, has3DInc }, undefined, material);
    if (!ok) console.warn("preview bench: liquid-core shader injection points not found");
  };
  die = new THREE.Mesh(geometry, material);
  dieScale = scale;
  die.scale.setScalar(scale);
  holder.add(die);
  box.throwEngine.diceList = [die];
  atRest();
  if (has3DInc) await attach3DInclusion(die, set.core, "bench");
  return set;
}

/* ------------------------------------------------------------------ what Dice So Nice would provide */
const box = {
  scene,
  dicefactory: { baseScale: 1 },
  throwEngine: { diceList: [] },
  diceScene: { animatedDiceDetected: false, camera }
};
class DiceSFXShim {
  constructor(b, dicemesh) { this.box = b; this.dicemesh = dicemesh; this.destroyed = false; }
}
const EFFECT_CLASSES = Object.fromEntries(makeEffectClasses(DiceSFXShim).map((c) => [c.id, c]));
const trails = new TrailSystem();
let activeEffect = null;

function clearEffect() {
  if (!activeEffect) return;
  activeEffect.destroy();
  activeEffect = null;
}

/* ------------------------------------------------------------------ throw */
const TUMBLE_AXIS = new THREE.Vector3(0.6, 0.2, 0.77).normalize();
const tmpQuat = new THREE.Quaternion();
const easeOut = (x) => 1 - (1 - x) ** 3;

function atRest() {
  holder.position.set(0, IN_RADIUS * dieScale, 0);
  holder.quaternion.copy(restQuat);
}

/** Pose of the die at s = 0..1 of the throw: slides in from the back left, hops once, settles. */
function throwPose(s) {
  const k = easeOut(Math.min(s * 1.3, 1));
  const hop = Math.abs(Math.sin(Math.min(s * 1.7, 1) * Math.PI)) * 1.4 * (1 - s);
  holder.position.set(
    THREE.MathUtils.lerp(-3.8, 0, k) * dieScale,
    (IN_RADIUS + hop) * dieScale,
    THREE.MathUtils.lerp(-2.2, 0, k) * dieScale
  );
  holder.quaternion.copy(restQuat).premultiply(tmpQuat.setFromAxisAngle(TUMBLE_AXIS, (1 - s) ** 2 * 10));
}

function resetTrails() {
  trails.reset();
  trails.t0 = 0;
  trails.state = new WeakMap();
}

/** Step the throw from 0 to sEnd at 120 Hz so trail emission is repeatable. */
function simulateThrow(sEnd, trailId) {
  resetTrails();
  const steps = Math.max(1, Math.round(sEnd * 120));
  for (let i = 0; i <= steps; i++) {
    const s = (i / steps) * sEnd;
    throwPose(s);
    trails.update(s * THROW_TIME * 1000, box, () => trailId);
  }
}

/* ------------------------------------------------------------------ frames */
function render() {
  renderer.info.reset();
  if (useBloom) composer.render();
  else renderer.render(scene, camera);
}

/** Draw one repeatable frame. `t` is seconds since the throw began (or since the effect began with no trail). */
async function show({ set = current.set, effect = current.effect, trail = current.trail, crit = current.crit, scale = current.scale, bloom = current.bloom, quality = current.quality, t = 0 } = {}) {
  stop();
  Object.assign(current, { set, effect, trail, crit, scale, bloom, quality });
  useBloom = bloom;
  setQuality(quality);
  const chosen = await buildDie(set, { crit, scale });
  LIVE.time.value = t;
  const hasTrail = trail && trail !== "none";
  frameCamera(hasTrail);
  if (hasTrail) {
    simulateThrow(Math.min(t / THROW_TIME, 1), trail);
    // let the trail system see the frame's real time: particles age, and idle pools switch themselves off
    trails.update(t * 1000, box, () => null);
  } else { resetTrails(); atRest(); }
  update3DInclusions(0.016, true);
  clearEffect();
  if (effect && effect !== "none" && EFFECT_CLASSES[effect]) {
    const t0 = hasTrail ? THROW_TIME : 0;
    activeEffect = new EFFECT_CLASSES[effect](box, die);
    await activeEffect.play();
    // let the effect render itself at this moment, so everything it animates (layers, the die's glow) is in the frame
    activeEffect.start = performance.now() - (t - t0) * 1000;
    activeEffect.render();
    if (activeEffect.destroyed) activeEffect = null;
  }
  render();
  return chosen;
}

let playing = false;
let rafId = 0;
function stop() {
  playing = false;
  cancelAnimationFrame(rafId);
}

/** Real-time throw with the chosen effect and trail, looping. */
async function play(opts = {}) {
  await show({ ...opts, t: 0 });
  const { trail, effect } = current;
  const t0 = performance.now();
  let last = t0;
  playing = true;
  const frame = (now) => {
    if (!playing) return;
    const t = (now - t0) / 1000;
    const dt = (now - last) / 1000;
    advanceClock(dt);
    last = now;
    const s = (t % (THROW_TIME + 3.2)) / THROW_TIME;
    if (trail && trail !== "none") {
      if (s <= 1) throwPose(s);
      trails.update(now, box, () => (s <= 1 ? trail : null));
    }
    update3DInclusions(dt);
    if (activeEffect) {
      if (t > THROW_TIME + 3.2) { clearEffect(); }
      else if (t >= THROW_TIME) {
        if (!activeEffect.start) activeEffect.start = now - THROW_TIME * 1000;
        activeEffect.render();
      }
    }
    render();
    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);
}

/** Average cost of a frame, forcing the GPU to finish each one so the number means something. */
async function measure({ frames = 30, ...opts } = {}) {
  await show(opts);
  const gl = renderer.getContext();
  const px = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  render();
  sync();
  const times = [];
  for (let i = 0; i < frames; i++) {
    LIVE.time.value = (opts.t ?? 0) + i * 0.016;
    update3DInclusions(0.016, true);
    const f0 = performance.now();
    render();
    sync();
    times.push(performance.now() - f0);
  }
  times.sort((a, b) => a - b);
  const round = (v) => Math.round(v * 1000) / 1000;
  return {
    ms: round(times[Math.floor(times.length / 2)]),   // median
    min: round(times[0]),
    p90: round(times[Math.floor(times.length * 0.9)]),
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    programs: renderer.info.programs?.length ?? 0,
    renderer: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  };
}

/* ------------------------------------------------------------------ controls */
const current = {
  set: params.get("set") ?? SETS[0].key,
  effect: params.get("effect") ?? "none",
  trail: params.get("trail") ?? "none",
  crit: Number(params.get("crit") ?? 0),
  scale: Number(params.get("scale") ?? 1),
  bloom: params.get("bloom") !== "0",
  quality: Number(params.get("q") ?? QUALITY.length - 1)
};

function fill(select, entries, value) {
  select.replaceChildren(...entries.map(([id, name]) => new Option(name, id)));
  select.value = value;
}
// the set list, grouped: liquid cores and floating objects, glowing faces, themes
$("set").replaceChildren(...[["Liquid cores and floating objects", "liquid"], ["Glowing faces", "glow"], ["Themes", "theme"]].flatMap(([label, kind]) => {
  const group = document.createElement("optgroup");
  group.label = label;
  group.append(...SETS.filter((s) => s.kind === kind).map((s) => new Option(s.name, s.key)));
  return [group];
}));
$("set").value = current.set;
fill($("effect"), [["none", "None"], ...Object.entries(EFFECTS).map(([id, e]) => [id, e.name])], current.effect);
fill($("trail"), [["none", "None"], ...Object.entries(TRAILS).map(([id, t]) => [id, t.name])], current.trail);
fill($("quality"), QUALITY.map((q, i) => [String(i), q.id[0].toUpperCase() + q.id.slice(1)]), String(current.quality));
$("crit").value = String(current.crit);
$("scale").value = String(current.scale);
$("bloom").checked = current.bloom;
if (params.has("bare")) document.body.classList.add("bare");

const readControls = () => ({
  set: $("set").value, effect: $("effect").value, trail: $("trail").value,
  crit: Number($("crit").value), scale: Number($("scale").value), bloom: $("bloom").checked,
  quality: Number($("quality").value), t: Number($("time").value)
});
const writeControls = () => {
  $("set").value = current.set; $("effect").value = current.effect; $("trail").value = current.trail;
  $("crit").value = String(current.crit); $("scale").value = String(current.scale); $("bloom").checked = current.bloom;
  $("quality").value = String(current.quality);
};
for (const id of ["set", "effect", "trail", "crit", "scale", "bloom", "quality"]) {
  $(id).addEventListener("change", () => { writeControls(); show(readControls()); });
}
$("time").addEventListener("input", () => { $("timeOut").textContent = Number($("time").value).toFixed(2); show(readControls()); });
$("throw").addEventListener("click", () => { play(readControls()); });
$("freeze").addEventListener("click", async () => { await show(readControls()); say("Frozen."); });

/* ------------------------------------------------------------------ start */
async function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Render one set turning on the spot and save the frames to tools/preview/.captures/<set>__NNN.png, for
 * tools/make_gallery.py to turn into the gallery animations. Square frames, no floor, sheet-coloured backdrop.
 */
async function capture({ set, frames = 18, size = 220, seconds = 3 } = {}) {
  if (window.__capAbort) throw new Error("capture aborted");
  await show({ set, trail: "none", effect: "none", t: 0 });
  const backdrop = scene.background, env = scene.environmentIntensity;
  scene.background = new THREE.Color(0x1b1b26);
  scene.environmentIntensity = env * 0.4;            // the room's light washes the top face out at this angle
  floor.visible = false;
  renderer.setSize(size, size, false);
  composer.setSize(size, size);
  camera.aspect = 1;
  camera.position.set(0, 3.0, 4.1);                   // closer than the bench's own framing: the die fills the tile
  camera.lookAt(0, 0.8, 0);
  camera.updateProjectionMatrix();
  for (let i = 0; i < frames; i++) {
    const u = i / frames;
    holder.quaternion.copy(restQuat).premultiply(tmpQuat.setFromAxisAngle(TUMBLE_AXIS, u * Math.PI * 2));
    LIVE.time.value = u * seconds;
    update3DInclusions(0.016, true);
    render();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    const res = await fetch(`/__capture/${set}__${String(i).padStart(3, "0")}.png`, { method: "POST", body: blob });
    if (!res.ok) throw new Error(`capture failed for ${set}: ${res.status}`);
  }
  scene.background = backdrop;
  scene.environmentIntensity = env;
  floor.visible = true;
  resize();
  render();
  return frames;
}

window.bench = {
  ready: null,
  sets: SETS.map((s) => s.key),
  themes: SETS.filter((s) => s.kind === "theme" && !s.foreign).map((s) => s.key),
  effects: Object.keys(EFFECTS),
  trails: Object.keys(TRAILS),
  show, play, stop, measure, capture,
  quality: setQuality,
  state: () => ({ ...current }),
  // internals, for poking at from the console
  debug: { trails, box, scene, render, LIVE, NOISE, get die() { return die; }, get effect() { return activeEffect; } }
};

window.addEventListener("error", (ev) => {
  document.documentElement.dataset.error = String(ev.message ?? ev.error);
  say(`Error: ${ev.message ?? ev.error}`);
});

window.bench.ready = (async () => {
  resize();
  MODELS_3D.baseUrl = "../../models/inclusions";
  SPRITES.index = ICON_INDEX;
  SPRITES.image = await loadImage("../../textures/icons/atlas.png");
  SPRITES.reliefImage = await loadImage("../../textures/icons/atlas_3d.png");
  SPRITES.smoke = await loadImage("../../textures/smoke.png");
  if (SPRITES.image) {
    const tex = new THREE.CanvasTexture(SPRITES.image);
    tex.flipY = false;
    SPRITES.texture = tex;
  }
  if (SPRITES.reliefImage) {
    const rtex = new THREE.CanvasTexture(SPRITES.reliefImage);
    rtex.flipY = false;
    rtex.generateMipmaps = false;
    rtex.minFilter = rtex.magFilter = THREE.LinearFilter;
    SPRITES.reliefTexture = rtex;
  }
  const t = Number(params.get("t") ?? 0);
  $("time").value = String(t);
  $("timeOut").textContent = t.toFixed(2);
  const frames = Number(params.get("measure") ?? 0);
  if (frames > 0) {
    const result = await measure({ frames, ...current, t });
    window.bench.result = result;
    say(`${result.ms} ms/frame on ${result.renderer}`);
  } else {
    await show({ ...current, t });
    say("Ready.");
  }
  document.documentElement.dataset.ready = "1";
})().catch((err) => {
  document.documentElement.dataset.error = String(err?.stack ?? err);
  say(`Error: ${err}`);
  console.error(err);
});
