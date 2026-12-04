/**
 * What each dice system looks like, in one place, so the Forge window can draw a thumbnail for any of them.
 * (The dice systems themselves are registered from main.js; this is only their appearance.)
 */
import { LIQUID_SETS } from "./liquid-sets.js";
import { INCLUSION_SETS } from "./inclusion-sets.js";

/** Glowing-face systems: a painted face background whose cracks / runes / stars emit light. */
export const GLOW_SYSTEMS = [
  { key: "molten",     name: "Molten Core",       emissive: 0xff6a1a, intensity: 1.8,
    colorset: { foreground: "#ffd27a", outline: "#2a0a00", edge: "#1a1210", background: "#1a1210", material: "stone" } },
  { key: "arcane",     name: "Arcane Circle",     emissive: 0x38d4ff, intensity: 1.6,
    colorset: { foreground: "#c8f6ff", outline: "#04202a", edge: "#1c2230", background: "#1c2230", material: "stone" } },
  { key: "biolum",     name: "Abyssal Bloom",     emissive: 0x3dffb4, intensity: 1.6,
    colorset: { foreground: "#c9fff0", outline: "#002a24", edge: "#03262c", background: "#03262c", material: "resin" } },
  { key: "starforged", name: "Starforged",        emissive: 0xcfdcff, intensity: 2.0,
    colorset: { foreground: "#ffffff", outline: "#0a0420", edge: "#07031a", background: "#07031a", material: "glass" } },
  { key: "prism",      name: "Fractured Prism",   emissive: 0xff5ae0, intensity: 1.8,
    colorset: { foreground: "#ffe6fb", outline: "#1a0630", edge: "#1a0a38", background: "#1a0a38", material: "glass" } },
  { key: "cinder",     name: "Cinderplate",       emissive: 0xff7a1a, intensity: 1.8,
    colorset: { foreground: "#ffd9a0", outline: "#1a0800", edge: "#1c1a1a", background: "#1c1a1a", material: "metal", font: "Black Ops One" } },
  { key: "frostvein",  name: "Frostvein",         emissive: 0x8ae6ff, intensity: 1.5,
    colorset: { foreground: "#ffffff", outline: "#06304a", edge: "#3a5a70", background: "#3a5a70", material: "glass", font: "Cinzel" } },
  { key: "necrotic",   name: "Necrotic Sigil",    emissive: 0x7aff5a, intensity: 1.6,
    colorset: { foreground: "#dfffd0", outline: "#001400", edge: "#141810", background: "#141810", material: "stone", font: "UnifrakturCook" } },
  { key: "circuit",    name: "Circuit Core",      emissive: 0x3af0ff, intensity: 1.7,
    colorset: { foreground: "#e0fcff", outline: "#00262c", edge: "#080a0c", background: "#080a0c", material: "metal", font: "Audiowide" } },
  { key: "bloodvein",  name: "Bloodvein",         emissive: 0xff2a1a, intensity: 1.6,
    colorset: { foreground: "#ffd8d0", outline: "#1a0000", edge: "#200004", background: "#200004", material: "resin", font: "Metal Mania" } }
];

const LIQUID = new Map(LIQUID_SETS.map((s) => [s.key, s]));
const INCLUSION = new Map(INCLUSION_SETS.map((s) => [s.key, s]));
const GLOW = new Map(GLOW_SYSTEMS.map((s) => [s.key, s]));

const hex = (n) => `#${n.toString(16).padStart(6, "0")}`;

/**
 * What a dice system looks like, by its Dice So Nice system id.
 * Returns null for systems that aren't ours (they get a plain chip).
 *   kind "liquid"  -> { shell, label, core: [deep, main, highlight], inclusion, icon, incColorA }
 *   kind "glow"    -> { shell, label, glow }
 *   kind "plain"   -> { shell, label }
 */
export function lookOf(systemId) {
  if (systemId?.startsWith("cgd-liquid-")) {
    const key = systemId.slice("cgd-liquid-".length);
    const s = LIQUID.get(key) ?? INCLUSION.get(key);
    if (!s) return null;
    const c = s.core;
    return {
      kind: "liquid", shell: s.shell, label: s.label, core: [c.colorA, c.colorB, c.colorC],
      inclusion: c.inclusion ?? "none", icon: c.icon ?? null, incColorA: c.incColorA ?? "#ffffff",
      incVariant: c.incVariant ?? "round"
    };
  }
  if (systemId?.startsWith("cgd-")) {
    const s = GLOW.get(systemId.slice(4));
    if (s) return { kind: "glow", shell: s.colorset.background, label: s.colorset.foreground, glow: hex(s.emissive) };
    if (systemId === "cgd-standard") return { kind: "plain", shell: "#3a3a44", label: "#ffffff" };
    if (systemId === "cgd-fatemarks") return { kind: "plain", shell: "#2a2a33", label: "#ffd36b" };
  }
  return null;
}
