/**
 * Live dice FX controls: Configure Settings > Arcane Dice Forge.
 * All of these are per-player (client) settings and apply instantly when saved, with no reload.
 */
import { LIVE, advanceClock } from "./liquid-core.js";

const MODULE_ID = "arcane-dice-forge";

// Glowing-face materials we manage: material -> base emissiveIntensity from its preset.
const faceMaterials = new Map();

const FX = {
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
}

export function loadFxSettings() {
  for (const [key, , , field, def] of SETTINGS) {
    let v = def;
    try { v = Number(game.settings.get(MODULE_ID, key)); } catch { /* not registered yet */ }
    FX[field] = (Number.isFinite(v) ? v : def) / 100;
  }
  applyStatic();
}

function applyStatic() {
  LIVE.speed = FX.liquidSpeed;
}

/** Called from a glowing-face DiceSystem's processMaterial callback. */
export function trackFaceMaterial(material) {
  if (!material || material.emissiveIntensity === undefined) return;
  if (!faceMaterials.has(material)) faceMaterials.set(material, material.emissiveIntensity || 1);
  material.emissiveIntensity = faceMaterials.get(material) * FX.faceGlow;
}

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
    const wave = FX.pulse > 0 ? 1 + FX.pulse * 0.6 * Math.sin(pulseClock * Math.PI) : 1;
    LIVE.glow.value = FX.liquidGlow * wave;
    if (faceMaterials.size) {
      const k = FX.faceGlow * wave;
      for (const [mat, base] of faceMaterials) mat.emissiveIntensity = base * k;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
