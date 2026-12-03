/**
 * Live dice FX controls: Configure Settings > Arcane Dice Forge.
 * All of these are per-player (client) settings and apply instantly when saved, with no reload.
 */
import { LIVE, advanceClock } from "./liquid-core.js";

const MODULE_ID = "arcane-dice-forge";

// Glowing-face materials we manage: material -> base emissiveIntensity from its preset.
const faceMaterials = new Map();

// Dice that rolled a nat 20 / nat 1: material -> { dir: +1|-1, kind, start, base }
const critMaterials = new Map();

const FX = {
  critReact: true,
  liquidSpeed: 1,
  liquidGlow: 1,
  faceGlow: 1,
  pulse: 0,
  pulseSpeed: 1
};

const SETTINGS = [
  ["fx-liquid-speed", "Liquid core: animation speed", "How fast every liquid core swirls (100 = normal, 0 = frozen). Each dice set's own speed slider still applies on top.", "liquidSpeed", 100, 0, 300, 10],
  ["fx-liquid-glow", "Liquid core: glow", "How brightly every liquid core glows (100 = normal). Lower it if numbers are hard to read.", "liquidGlow", 100, 0, 200, 5],
  ["fx-face-glow", "Glowing faces: glow", "Glow strength of the glowing-face dice sets (Molten Core, Arcane Circle, Cinderplate...).", "faceGlow", 100, 0, 250, 5],
  ["fx-pulse", "Glow pulse: strength", "Makes all glowing dice breathe in and out (0 = steady glow).", "pulse", 0, 0, 100, 5],
  ["fx-pulse-speed", "Glow pulse: speed", "How fast the glow pulse breathes (100 = about one pulse every 2 seconds).", "pulseSpeed", 100, 10, 400, 10]
];

export function registerFxSettings() {
  game.settings.register(MODULE_ID, "fx-crit-react", {
    name: "Nat 20 / nat 1: dice react",
    hint: "On a natural 20 the die flares gold (eyes open wide, hearts race); on a natural 1 it turns blood red and flickers (eyes shut). Arcane Dice Forge dice sets only.",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    onChange: (v) => { FX.critReact = !!v; }
  });
  for (const [key, name, hint, field, def, min, max, step] of SETTINGS) {
    game.settings.register(MODULE_ID, key, {
      name, hint,
      scope: "client",
      config: true,
      type: Number,
      range: { min, max, step },
      default: def,
      onChange: (v) => { FX[field] = Number(v) / 100; applyStatic(); }
    });
  }
  game.settings.register(MODULE_ID, "fx-reduced-motion", {
    name: "Accessibility: reduced motion",
    hint: "Slows every liquid core and silhouette animation and turns off the glow pulse, without changing your own speed settings (they're restored if you turn this off).",
    scope: "client", config: true, type: Boolean, default: false,
    onChange: (v) => { LIVE.reducedMotion = !!v; applyStatic(); }
  });
  game.settings.register(MODULE_ID, "fx-high-contrast", {
    name: "Accessibility: high-contrast numbers",
    hint: "Dims the glow around the numbers more strongly so they stay easy to read on bright dice.",
    scope: "client", config: true, type: Boolean, default: false,
    onChange: (v) => { LIVE.contrast.value = v ? 1.8 : 1; }
  });
}

export function loadFxSettings() {
  try { FX.critReact = game.settings.get(MODULE_ID, "fx-crit-react") !== false; } catch { /* default */ }
  for (const [key, , , field, def] of SETTINGS) {
    let v = def;
    try { v = Number(game.settings.get(MODULE_ID, key)); } catch { /* not registered yet */ }
    FX[field] = (Number.isFinite(v) ? v : def) / 100;
  }
  try { LIVE.reducedMotion = game.settings.get(MODULE_ID, "fx-reduced-motion") === true; } catch { /* default */ }
  try { LIVE.contrast.value = game.settings.get(MODULE_ID, "fx-high-contrast") === true ? 1.8 : 1; } catch { /* default */ }
  applyStatic();
}

function applyStatic() {
  LIVE.speed = FX.liquidSpeed;
}

/**
 * Called on SPAWN for dice of our systems. Dice So Nice already knows the result, so a d20 that
 * will show 20 or 1 gets its own material copy (materials are otherwise shared between dice).
 */
export function armCrit(dicemesh, kind) {
  if (!FX.critReact || !dicemesh?.material || Array.isArray(dicemesh.material)) return;
  const type = dicemesh.notation?.type ?? dicemesh.shape;
  if (type !== "d20") return;
  const result = parseInt(dicemesh.forcedResult);
  const range = dicemesh.options?.adfCritRange ?? { crit: 20, fumble: 1 };
  const override = dicemesh.options?.adfCritOverride;
  const dir = Number.isFinite(override) ? override : result >= range.crit ? 1 : result <= range.fumble ? -1 : 0;
  if (!dir) return;
  const orig = dicemesh.material;
  let mat;
  try { mat = orig.clone(); } catch (err) { console.warn("arcane-dice-forge | crit reaction skipped", err); return; }
  mat.onBeforeCompile = orig.onBeforeCompile;
  if (orig.mixer) mat.mixer = orig.mixer;
  mat.customProgramCacheKey = orig.customProgramCacheKey;
  mat.userData.adfCrit = { value: 0 };
  dicemesh.material = mat;
  const base = faceMaterials.get(orig) ?? orig.emissiveIntensity ?? 1;
  critMaterials.set(mat, { dir, kind, start: 0, base, created: performance.now() });
  dicemesh.userData.adfCritMaterial = mat;
}

/** Called on RESULT: start the reaction once the die has landed. */
export function fireCrit(dicemesh) {
  const mat = dicemesh?.userData?.adfCritMaterial;
  const entry = mat && critMaterials.get(mat);
  if (entry && !entry.start) entry.start = performance.now();
}

function updateCrits(now, wave) {
  for (const [mat, e] of critMaterials) {
    if (now - e.created > 60000) { critMaterials.delete(mat); continue; }
    if (!e.start) continue;
    const p = Math.min((now - e.start) / 600, 1);
    const ease = p * p * (3 - 2 * p);
    if (e.kind === "liquid") {
      mat.userData.adfCrit.value = e.dir * ease;
    } else {
      const k = FX.faceGlow * wave;
      if (e.dir > 0) mat.emissiveIntensity = e.base * k * (1 + ease * (0.45 + 0.25 * Math.sin(now / 120)));
      else mat.emissiveIntensity = e.base * k * Math.max(0.08, 1 - ease * 0.9) * (Math.random() < 0.15 * ease ? 2.5 : 1);
    }
  }
}

/** Called from a glowing-face DiceSystem's processMaterial callback. */
export function trackFaceMaterial(material) {
  if (!material || material.emissiveIntensity === undefined) return;
  material.mixer = KEEP_RENDERING;
  if (!faceMaterials.has(material)) faceMaterials.set(material, material.emissiveIntensity || 1);
  material.emissiveIntensity = faceMaterials.get(material) * FX.faceGlow;
}

const frameHooks = [];
/** Run a callback every animation frame (used by the effect/trail picker). */
export function addFrameHook(cb) { frameHooks.push(cb); }

/** Dice So Nice keeps rendering after dice land only if something on them is "animated". */
export const KEEP_RENDERING = { update() {} };

let running = false;
export function startFxLoop() {
  if (running) return;
  running = true;
  let last = performance.now();
  let pulseClock = 0;
  const frame = (now) => {
    const dt = (now - last) / 1000;
    last = now;
    advanceClock(dt);
    pulseClock += Math.min(dt, 0.1) * FX.pulseSpeed;
    const wave = !LIVE.reducedMotion && FX.pulse > 0 ? 1 + FX.pulse * 0.6 * Math.sin(pulseClock * Math.PI) : 1;
    LIVE.glow.value = FX.liquidGlow * wave;
    if (faceMaterials.size) {
      const k = FX.faceGlow * wave;
      for (const [mat, base] of faceMaterials) mat.emissiveIntensity = base * k;
    }
    if (critMaterials.size) updateCrits(now, wave);
    for (const cb of frameHooks) cb(now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
