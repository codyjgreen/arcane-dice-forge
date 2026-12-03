/**
 * Arcane Dice Forge — custom themes for Dice So Nice!
 *
 * Two kinds of content are registered:
 *  1. COLORSETS  — pick under Dice So Nice settings > Appearance > Theme.
 *     Work with any dice system (Standard, etc.).
 *  2. GLOW SYSTEMS — pick under Dice So Nice settings > Appearance > Dice System.
 *     Each face gets a painted background whose cracks / runes / stars actually emit light.
 *
 *  3. LIQUID CORE SYSTEMS — animated swirling cores inside the dice (custom shader). Each has
 *     player-adjustable colours / pattern / speed / glow in the Dice System settings.
 *  4. Size settings (Configure Settings > Arcane Dice Forge) scale every die of these systems,
 *     e.g. a giant d20. The "Resizable Standard" system lets any theme use the sizes.
 *
 * Glow needs Dice So Nice's "Glow" + "Bump mapping / realistic lighting" options enabled
 * (on by default when Foundry's performance mode is High or Maximum).
 */

import { PATTERNS, INCLUSIONS, EYE_PUPILS, MOTIONS, SPRITES, patchLiquidShader } from "./liquid-core.js";
import { LIQUID_SETS } from "./liquid-sets.js";
import { FORGE_TEXTURES, FORGE_COLORSETS, registerForgeFonts } from "./themes-forge.js";
import { registerFxSettings, loadFxSettings, startFxLoop, trackFaceMaterial, armCrit, fireCrit, addFrameHook, KEEP_RENDERING } from "./fx.js";
import { INCLUSION_SETS } from "./inclusion-sets.js";
import { ICON_INDEX } from "./icons.js";
import { makeEffectClasses } from "./effects.js";
import { makeSoundClass } from "./sounds.js";
import { registerPickerSettings, initPicker, pickerFrame, fillSystemChoices, applyLook, picksFor, encodeLook, decodeLook, currentPicks } from "./picker.js";
import { registerRollStart, characterLook } from "./rollstart.js";
import { registerCombatTriggers } from "./combat.js";
import { registerForgeUI, openForge, previewLook } from "./forge-app.js";
import { COMBOS } from "./combos.js";

const MODULE_ID = "arcane-dice-forge";
const T = `modules/${MODULE_ID}/textures`;
const CATEGORY = "Arcane Dice Forge";
const FONT = "Modesto Condensed";

/* ------------------------------------------------------------------ textures */
const TEXTURES = {
  cgd_facets:   { name: "CG: Crystal Facets", composite: "overlay",     source: `${T}/facets.png`,   bump: `${T}/facets_bump.png` },
  cgd_frost:    { name: "CG: Frost",          composite: "source-over", source: `${T}/frost.png`,    bump: `${T}/frost_bump.png` },
  cgd_nebula1:  { name: "CG: Nebula Violet",  composite: "source-over", source: `${T}/nebula1.png`,  bump: "" },
  cgd_nebula2:  { name: "CG: Nebula Azure",   composite: "source-over", source: `${T}/nebula2.png`,  bump: "" },
  cgd_nebula3:  { name: "CG: Nebula Ember",   composite: "source-over", source: `${T}/nebula3.png`,  bump: "" },
  cgd_opal:     { name: "CG: Opal Fire",      composite: "screen",      source: `${T}/opal.png`,     bump: "" },
  cgd_runes:    { name: "CG: Rune Circle",    composite: "source-over", source: `${T}/runes.png`,    bump: "" },
  cgd_smoke:    { name: "CG: Smoke",          composite: "overlay",     source: `${T}/smoke.png`,    bump: "" },
  cgd_kintsugi: { name: "CG: Gold Veins",     composite: "source-over", source: `${T}/kintsugi.png`, bump: `${T}/kintsugi_bump.png` },
  cgd_scales:   { name: "CG: Dragon Scales",  composite: "overlay",     source: `${T}/scales.png`,   bump: `${T}/scales_bump.png` }
};

/* ------------------------------------------------------------------ colorsets */
const COLORSETS = [
  // ---- gemstones (faceted glass, tinted by background colour)
  { name: "cgd_amethyst",  description: "Amethyst Geode",  foreground: "#fbeaff", outline: "#2a0a40", edge: "#3b0f5c",
    background: ["#6a2aa3", "#5b1f8a", "#7b3bb8"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_emerald",   description: "Emerald Shard",   foreground: "#ffe08a", outline: "#0b2a14", edge: "#0f4020",
    background: ["#138a45", "#0f7339", "#1aa152"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_ruby",      description: "Ruby Heart",      foreground: "#ffd36b", outline: "#3a0008", edge: "#5c0010",
    background: ["#b0102a", "#8f0b22", "#c81d38"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_sapphire",  description: "Star Sapphire",   foreground: "#e9f2ff", outline: "#06173d", edge: "#0a2358",
    background: ["#1a4fb5", "#123f96", "#2560d0"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_citrine",   description: "Citrine Sun",     foreground: "#3a2200", outline: "#fff4c2", edge: "#a86b00",
    background: ["#f2b51d", "#e09b0c", "#ffc93c"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_rosequartz",description: "Rose Quartz",     foreground: "#ffffff", outline: "#8a2a55", edge: "#c45a8a",
    background: ["#f3a6c8", "#e891b8", "#f7b8d4"], texture: "cgd_facets", material: "frosted" },
  { name: "cgd_prismatic", description: "Prismatic Crystal (rainbow faces)", foreground: "#ffffff", outline: "#1b1b2a", edge: "#ffffff",
    background: ["#e83a5a", "#f29a2e", "#f2e23a", "#3ad17a", "#3a9ef2", "#8a5af2"], texture: "cgd_facets", material: "iridescent" },

  // ---- glowing-number themes (labels emit light)
  { name: "cgd_frost",     description: "Frostbound (glowing numbers)", foreground: "#e8fbff", outline: "#1b6fa8", edge: "#9fd8f5",
    background: ["#5fb8e6", "#4aa3d6", "#7cc8ee"], texture: "cgd_frost", material: "glass", emissiveLabels: true },
  { name: "cgd_nebula",    description: "Nebula (glowing numbers)",     foreground: "#ffffff", outline: "#14002b", edge: "#1a0633",
    background: "#120024", texture: ["cgd_nebula1", "cgd_nebula2", "cgd_nebula3"], material: "glass", emissiveLabels: true },
  { name: "cgd_blackopal", description: "Black Opal",                   foreground: "#ffffff", outline: "#000000", edge: "#14182b",
    background: ["#14182b", "#101425", "#1a1f36"], texture: "cgd_opal", material: "iridescent" },
  { name: "cgd_arcane",    description: "Arcane Sigil (glowing numbers)", foreground: "#8af0ff", outline: "#062a33", edge: "#151a24",
    background: ["#232a38", "#1c2230", "#2a3242"], texture: "cgd_runes", material: "stone", emissiveLabels: true },
  { name: "cgd_kintsugi",  description: "Kintsugi Obsidian",            foreground: "#f1cf74", outline: "#2a1a00", edge: "#0d0d10",
    background: ["#0d0d10", "#131318", "#0a0a0c"], texture: "cgd_kintsugi", material: "glass" },
  { name: "cgd_shadow",    description: "Shadowflame (glowing numbers)", foreground: "#d2a2ff", outline: "#1a0029", edge: "#120a1a",
    background: ["#2a1240", "#1e0d2e", "#33164d"], texture: "cgd_smoke", material: "resin", emissiveLabels: true },
  { name: "cgd_bloodmoon", description: "Blood Moon (glowing numbers)", foreground: "#ff5a5a", outline: "#1a0003", edge: "#2a0005",
    background: ["#4a0010", "#3d000b", "#5c0816"], texture: "cgd_smoke", material: "resin", emissiveLabels: true },

  // ---- dragonhide
  { name: "cgd_reddragon",   description: "Red Dragon Scale",    foreground: "#ffd36b", outline: "#2a0000", edge: "#5c0a0a",
    background: ["#a3140f", "#8a0f0b", "#bf2a14"], texture: "cgd_scales", material: "metal" },
  { name: "cgd_greendragon", description: "Green Dragon Scale",  foreground: "#f0ffb0", outline: "#062000", edge: "#1e4a10",
    background: ["#2f7a1a", "#256614", "#3c8f22"], texture: "cgd_scales", material: "metal" },
  { name: "cgd_blackdragon", description: "Black Dragon Scale",  foreground: "#b8ff5a", outline: "#000000", edge: "#111111",
    background: ["#1c1c22", "#141418", "#25252c"], texture: "cgd_scales", material: "metal", emissiveLabels: true },
  { name: "cgd_golddragon",  description: "Gold Dragon Scale",   foreground: "#3a1e00", outline: "#fff0b0", edge: "#a87400",
    background: ["#d9a21b", "#c48d10", "#e8b52c"], texture: "cgd_scales", material: "chrome" },
  { name: "cgd_silverdragon",description: "Silver Dragon Scale", foreground: "#0b2a4a", outline: "#ffffff", edge: "#9aa6b5",
    background: ["#c9d2dd", "#b5c0cc", "#dde4ec"], texture: "cgd_scales", material: "chrome" },
  { name: "cgd_bluedragon",  description: "Blue Dragon Scale (glowing numbers)", foreground: "#bfeaff", outline: "#00142a", edge: "#0e3a6e",
    background: ["#1a5fb0", "#134e96", "#2270c8"], texture: "cgd_scales", material: "metal", emissiveLabels: true },

  // ---- more gems
  { name: "cgd_moonstone",  description: "Moonstone",   foreground: "#2a3a66", outline: "#ffffff", edge: "#dfe8f5",
    background: ["#e6edf7", "#dbe4f2", "#f0f4fa"], texture: "cgd_facets", material: "iridescent" },
  { name: "cgd_aquamarine", description: "Aquamarine",  foreground: "#ffffff", outline: "#04404a", edge: "#3fb8c4",
    background: ["#4fd1d9", "#3cbcc6", "#66e0e6"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_topaz",      description: "Imperial Topaz", foreground: "#fff3d6", outline: "#3a1400", edge: "#b8560a",
    background: ["#e0741a", "#c9620e", "#f08a2e"], texture: "cgd_facets", material: "glass" }
];

/* ------------------------------------------------------------------ glowing dice systems */
const VARIANTS = 4; // bg0..bg3 per system
const GLOW_SYSTEMS = [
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

// Labels per die type. d4 has no face backgrounds (its faces are laid out differently).
const DICE_LABELS = {
  d2:   ["1", "2"],
  d4:   ["1", "2", "3", "4"],
  d6:   ["1", "2", "3", "4", "5", "6"],
  d8:   ["1", "2", "3", "4", "5", "6", "7", "8"],
  d10:  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  d12:  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
  d20:  Array.from({ length: 20 }, (_, i) => String(i + 1)),
  d100: ["10", "20", "30", "40", "50", "60", "70", "80", "90", "00"]
};

function cycle(key, kind, count) {
  return Array.from({ length: count }, (_, i) => `${T}/${key}/${kind}${i % VARIANTS}.png`);
}

/* ------------------------------------------------------------------ size settings */
const SIZE_TYPES = ["d2", "d4", "d6", "d8", "d10", "d12", "d20", "d100"];

Hooks.once("init", () => {
  registerForgeFonts();
  for (const type of SIZE_TYPES) {
    game.settings.register(MODULE_ID, `size-${type}`, {
      name: `${type} size`,
      hint: type === "d20"
        ? "Size multiplier for d20s in every Arcane Dice Forge dice system (1 = normal, 1.6 = oversized). Applies to everyone in the world after reload."
        : `Size multiplier for ${type}s in every Arcane Dice Forge dice system.`,
      scope: "world",
      config: true,
      type: Number,
      range: { min: 0.6, max: 3, step: 0.1 },
      default: 1,
      requiresReload: true
    });
  }
});

Hooks.once("init", () => {
  registerPickerSettings();
  registerFxSettings();
  registerForgeUI();
  registerRollStart();
  registerCombatTriggers();
  // public API for macros and other modules
  game.modules.get(MODULE_ID).api = {
    openForge,
    preview: previewLook,
    combos: COMBOS,
    applyCombo: (id, actor = null) => {
      const { name, season, friday13, ...look } = COMBOS[id] ?? {};
      if (!name) throw new Error(`Unknown combo ${id}`);
      return actor ? actor.setFlag(MODULE_ID, "look", look) : applyLook(look);
    },
    setCharacterLook: (actor, look) => actor.setFlag(MODULE_ID, "look", look),
    getCharacterLook: characterLook,
    setSpectacle: (mode) => game.settings.set(MODULE_ID, "gm-spectacle", mode),
    forceEffect: (id = "none") => game.settings.set(MODULE_ID, "gm-force-effect", id),
    forceTrail: (id = "none") => game.settings.set(MODULE_ID, "gm-force-trail", id),
    exportLook: (actor = null) => encodeLook(actor ? (characterLook(actor) ?? {}) : currentPicks()),
    importLook: (code, actor = null) => { const look = decodeLook(code); return actor ? actor.setFlag(MODULE_ID, "look", look) : applyLook(look); }
  };
});

/* ------------------------------------------------------------------ nat 20 / nat 1 faces */
const CRIT_STYLES = {
  set: "Each dice set's own symbols",
  number: "Plain numbers (20 and 1)",
  symbols: "Sun and dagger (☀ / †)",
  crown: "Crown / skull",
  trophy: "Trophy / broken skull",
  dice: "d20 icons",
  laurel: "Laurel wreath / cracked glass",
  star: "Star / tear",
  dragon: "Dragon / broken sword"
};
const STYLE_FACES = {
  number: ["20", "1"], symbols: ["☀", "†"], crown: ["crown", "death-skull"], trophy: ["trophy-cup", "broken-skull"],
  dice: ["dice-twenty-faces-twenty", "dice-twenty-faces-one"], laurel: ["laurel-crown", "cracked-glass"],
  star: ["barbed-star", "tear-tracks"], dragon: ["dragon-head", "sword-break"]
};
// defaults for the sets that existed before crit faces
const PATTERN_CRIT = {
  swirl: ["crown", "broken-skull"], galaxy: ["star-swirl", "comet-spark"], lava: ["sun", "moon"],
  storm: ["lightning-helix", "cracked-glass"], fire: ["fire-ring", "candle-flame"], aurora: ["sparkles", "tear-tracks"],
  bubbles: ["potion-ball", "broken-skull"], vortex: ["crystal-ball", "cursed-star"]
};
const GLOW_CRIT = {
  molten: ["fire-ring", "broken-skull"], arcane: ["rune-stone", "cracked-glass"], biolum: ["jellyfish", "octopus"],
  starforged: ["barbed-star", "comet-spark"], prism: ["sparkles", "cracked-glass"], cinder: ["fire-ring", "sword-break"],
  frostvein: ["snowflake-1", "broken-skull"], necrotic: ["crowned-skull", "tombstone"], circuit: ["lightning-helix", "cracked-glass"],
  bloodvein: ["heart-organ", "heartburn"]
};

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "crit-faces", {
    name: "Nat 20 / nat 1 faces",
    hint: "What the 20 and the 1 show on d20s of every Arcane Dice Forge dice set. 'Each dice set's own symbols' uses themed icons (an eye set shows eyes, a wolf set shows wolves...). Needs a reload.",
    scope: "client",
    config: true,
    type: String,
    choices: CRIT_STYLES,
    default: "set",
    requiresReload: true
  });
});

function faceLabel(v) {
  return ICON_INDEX[v] !== undefined ? `${T}/icons/faces/${v}.png` : String(v);
}

/** [hi, lo] labels for a set whose own default is `own` = [hi, lo]. */
function critFaces(own) {
  let style = "set";
  try { style = game.settings.get(MODULE_ID, "crit-faces") || "set"; } catch { /* default */ }
  const pair = style === "set" || !STYLE_FACES[style] ? (own ?? ["20", "1"]) : STYLE_FACES[style];
  return [faceLabel(pair[0]), faceLabel(pair[1])];
}

function withCritFaces(type, labels, faces) {
  if (type !== "d20" || !faces) return labels;
  const out = [...labels];
  out[19] = faces[0];
  out[0] = faces[1];
  return out;
}

function sizeOf(type) {
  try { return Number(game.settings.get(MODULE_ID, `size-${type}`)) || 1; } catch { return 1; }
}

/* ------------------------------------------------------------------ registration */
async function loadDiceSystemClass() {
  try {
    const api = await import(new URL("../../dice-so-nice/api.js", import.meta.url).href);
    return api.DiceSystem;
  } catch (err) {
    console.warn(`${MODULE_ID} | could not load the Dice So Nice API, liquid cores disabled`, err);
    return null;
  }
}

// Drop empty values so a player's untouched settings fall back to the set's own defaults.
function cleanSettings(settings) {
  return Object.fromEntries(Object.entries(settings || {}).filter(([, v]) => v !== "" && v !== null && v !== undefined));
}

function addLiquidSettings(system, core) {
  system.addSettingHTML({ name: "<p>Animated core inside the dice. Turn on Dice So Nice's <b>Glow</b> graphics option for the full effect.</p>" });
  system.addSettingSelect({ id: "pattern", name: "Core pattern", defaultValue: core.pattern, options: PATTERNS });
  system.addSettingColor({ id: "colorA", name: "Core colour (deep)", defaultValue: core.colorA });
  system.addSettingColor({ id: "colorB", name: "Core colour (main)", defaultValue: core.colorB });
  system.addSettingColor({ id: "colorC", name: "Core colour (highlight)", defaultValue: core.colorC });
  system.addSettingRange({ id: "speed", name: "Swirl speed", defaultValue: core.speed, min: 0, max: 300, step: 10 });
  system.addSettingRange({ id: "coreSize", name: "Core size", defaultValue: core.coreSize, min: 30, max: 100, step: 5 });
  system.addSettingRange({ id: "density", name: "Core thickness", defaultValue: core.density, min: 0, max: 300, step: 10 });
  system.addSettingRange({ id: "glow", name: "Core glow", defaultValue: core.glow, min: 0, max: 300, step: 5 });
  system.addSettingSeparator({ name: "Object inside" });
  system.addSettingSelect({ id: "inclusion", name: "Object", defaultValue: core.inclusion ?? "none", options: INCLUSIONS });
  system.addSettingSelect({ id: "icon", name: "Silhouette (for floating / orbiting)", defaultValue: core.icon || "owl", options: ICON_OPTIONS });
  system.addSettingSelect({ id: "incVariant", name: "Eye pupil", defaultValue: core.incVariant ?? "round", options: { round: "Round", slit: "Slit (cat / dragon)", goat: "Horizontal (goat)" } });
  system.addSettingColor({ id: "incColorA", name: "Object colour 1", defaultValue: core.incColorA ?? "#ffffff" });
  system.addSettingColor({ id: "incColorB", name: "Object colour 2", defaultValue: core.incColorB ?? "#ffffff" });
  system.addSettingColor({ id: "incColorC", name: "Object accent", defaultValue: core.incColorC ?? "#ffffff" });
  system.addSettingRange({ id: "incSize", name: "Object size", defaultValue: core.incSize ?? 100, min: 40, max: 160, step: 5 });
  system.addSettingRange({ id: "incGlow", name: "Object glow", defaultValue: core.incGlow ?? 60, min: 0, max: 200, step: 5 });
  system.addSettingSelect({ id: "incMotion", name: "Silhouette motion", defaultValue: core.incMotion ?? "float", options: MOTIONS });
  system.addSettingSelect({ id: "incHi", name: "Nat 20: silhouette turns into", defaultValue: core.incHi ?? "", options: { "": "No change", ...ICON_OPTIONS } });
  system.addSettingSelect({ id: "incLo", name: "Nat 1: silhouette turns into", defaultValue: core.incLo ?? "", options: { "": "No change", ...ICON_OPTIONS } });
  system.addSettingSelect({ id: "incLoCount", name: "Nat 1: how many", defaultValue: String(core.incLoCount ?? 1), options: { 1: "One", 2: "Two" } });
}

const ICON_OPTIONS = Object.fromEntries(Object.keys(ICON_INDEX).sort().map((k) => [k, k.replace(/-/g, " ")]));

/** Lazily turn the loaded atlas image into a texture of the same three.js build Dice So Nice uses. */
function ensureSpriteTexture(material) {
  if (SPRITES.texture || !SPRITES.image || !material?.map) return;
  const tex = new material.map.constructor(SPRITES.image);
  tex.flipY = false;
  tex.needsUpdate = true;
  SPRITES.texture = tex;
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function registerLiquidSet(dice3d, DiceSystem, set) {
  const systemId = `cgd-liquid-${set.key}`;
  const colorsetId = `cgd_liquid_${set.key}`;
  const font = set.font || FONT;
  await dice3d.addColorset({
    name: colorsetId,
    description: `${set.name} (system default)`,
    category: CATEGORY,
    foreground: set.label,
    background: set.shell,
    outline: "#000000",
    edge: set.shell,
    texture: "none",
    material: set.material || "glass",
    font,
    labelComposite: "tint",
    visibility: "hidden"
  });

  const system = new DiceSystem(systemId, set.name, "default", set.group);
  addLiquidSettings(system, set.core);
  system.registerBeforeShaderCompileCallback((shader, material, diceType, appearance) => {
    ensureSpriteTexture(material);
    const ok = patchLiquidShader(shader, { ...set.core, ...cleanSettings(appearance?.systemSettings) }, undefined, material);
    if (!ok) console.warn(`${MODULE_ID} | liquid core: shader layout not recognised for ${diceType}`);
  });
  system.registerProcessMaterialCallback((diceType, material) => { material.mixer = KEEP_RENDERING; });
  system.on(DiceSystem.DICE_EVENT_TYPE.SPAWN, (e) => armCrit(e.dice, "liquid"));
  system.on(DiceSystem.DICE_EVENT_TYPE.RESULT, (e) => fireCrit(e.dice));
  dice3d.addSystem(system, "default");

  const faces = critFaces(set.own);
  for (const [type, baseLabels] of Object.entries(DICE_LABELS)) {
    const labels = withCritFaces(type, baseLabels, faces);
    dice3d.addDicePreset({
      type,
      system: systemId,
      colorset: colorsetId,
      font,
      labels,
      emissiveMaps: [...labels],
      emissive: 0xffffff,
      emissiveIntensity: 0.6,
      scaleModifier: sizeOf(type)
    });
  }
}

Hooks.once("diceSoNiceReady", async (dice3d) => {
  try {
    await Promise.all(Object.entries(TEXTURES).map(([id, data]) => dice3d.addTexture(id, data)));

    for (const cs of COLORSETS) {
      await dice3d.addColorset({ category: CATEGORY, font: FONT, visibility: "visible", ...cs });
    }

    // ---- the wider collection (looks inspired by community sets, rebuilt with our own / DSN built-in textures)
    await Promise.all(Object.entries(FORGE_TEXTURES).map(([id, data]) => dice3d.addTexture(id, data)));
    for (const cs of FORGE_COLORSETS) {
      await dice3d.addColorset({ font: FONT, visibility: "visible", ...cs });
    }

    // ---- Resizable Standard: plain dice that use whatever theme the player picks
    dice3d.addSystem({ id: "cgd-standard", name: "Resizable Standard", group: "Arcane Dice Forge" }, "default");
    for (const [type, labels] of Object.entries(DICE_LABELS)) {
      dice3d.addDicePreset({ type, system: "cgd-standard", labels, scaleModifier: sizeOf(type) });
    }

    // ---- Fate Marks: dagger on a 1, sun on the highest face, any theme
    dice3d.addSystem({ id: "cgd-fatemarks", name: "Fate Marks († on 1, ☀ on max)", group: "Arcane Dice Forge" }, "default");
    for (const [type, labels] of Object.entries(DICE_LABELS)) {
      if (type === "d100") continue;
      let marked = [...labels];
      marked[0] = "†";
      marked[marked.length - 1] = "☀";
      marked = withCritFaces(type, marked, critFaces(["☀", "†"]));
      dice3d.addDicePreset({ type, system: "cgd-fatemarks", labels: marked, scaleModifier: sizeOf(type) });
    }

    loadFxSettings();
    initPicker();
    addFrameHook(pickerFrame);
    startFxLoop();
    const DiceSystem = await loadDiceSystemClass();
    SPRITES.index = ICON_INDEX;
    SPRITES.image = await loadImage(`${T}/icons/atlas.png`);

    // ---- glowing face systems
    for (const sys of GLOW_SYSTEMS) {
      const systemId = `cgd-${sys.key}`;
      const colorsetId = `cgd_sys_${sys.key}`;

      await dice3d.addColorset({
        name: colorsetId,
        description: `${sys.name} (system default)`,
        category: CATEGORY,
        texture: "none",
        font: FONT,
        visibility: "hidden",
        labelComposite: "tint",
        ...sys.colorset
      });
      const sysFaces = critFaces(GLOW_CRIT[sys.key]);
      const sysFont = sys.colorset.font || FONT;

      if (DiceSystem) {
        const system = new DiceSystem(systemId, sys.name, "default", "Arcane Dice Forge: Glowing Faces");
        system.registerProcessMaterialCallback((diceType, material) => trackFaceMaterial(material));
        system.on(DiceSystem.DICE_EVENT_TYPE.SPAWN, (e) => armCrit(e.dice, "face"));
        system.on(DiceSystem.DICE_EVENT_TYPE.RESULT, (e) => fireCrit(e.dice));
        dice3d.addSystem(system, "default");
      } else {
        dice3d.addSystem({ id: systemId, name: sys.name, group: "Arcane Dice Forge" }, "default");
      }

      for (const [type, baseLabels] of Object.entries(DICE_LABELS)) {
        const labels = withCritFaces(type, baseLabels, sysFaces);
        const preset = {
          type,
          system: systemId,
          colorset: colorsetId,
          font: sysFont,
          labels,
          emissive: sys.emissive,
          emissiveIntensity: sys.intensity,
          scaleModifier: sizeOf(type)
        };
        if (type !== "d4") {
          // Plain-text entries are required so Dice So Nice keeps the background glow/bump layers.
          preset.emissiveMaps = [...labels];
          preset.bumpMaps = [...labels];
          preset.backgrounds = {
            labels: cycle(sys.key, "bg", labels.length),
            emissiveMaps: cycle(sys.key, "emi", labels.length),
            bumpMaps: cycle(sys.key, "bump", labels.length)
          };
        }
        dice3d.addDicePreset(preset);
      }
    }

    // ---- liquid core systems (animated shader), with and without objects inside
    let liquidCount = 0;
    if (DiceSystem) {
      const all = [
        ...LIQUID_SETS.map((set) => ({ ...set, group: "Arcane Dice Forge: Liquid Cores", font: FONT, own: PATTERN_CRIT[set.core.pattern] })),
        ...INCLUSION_SETS.map((set) => ({ ...set, material: "glass", own: [set.crit.hi, set.crit.lo] }))
      ];
      for (const set of all) {
        await registerLiquidSet(dice3d, DiceSystem, set);
        liquidCount++;
      }
      // nat 20 / nat 1 burst effects
      try {
        const { DiceSFX } = await import(new URL("../../dice-so-nice/api.js", import.meta.url).href);
        for (const cls of makeEffectClasses(DiceSFX)) dice3d.addSFXMode(cls);
        dice3d.addSFXMode(makeSoundClass(DiceSFX));
      } catch (err) {
        console.warn(`${MODULE_ID} | special effects not registered`, err);
      }
    }

    fillSystemChoices(dice3d);

    // Preload other active players' chosen dice set too, not just our own (which Dice So Nice already preloads),
    // so the first roll anyone makes this session doesn't hitch while materials are built.
    try {
      for (const user of game.users ?? []) {
        if (user.id === game.user.id || !user.active) continue;
        const sys = picksFor(user.id)?.system;
        if (sys && sys !== "dsn" && sys.startsWith("cgd")) dice3d.preloadPresets(sys).catch(() => {});
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | preload of other players' dice failed`, err);
    }

    console.log(`${MODULE_ID} | registered ${COLORSETS.length + FORGE_COLORSETS.length} themes, ${GLOW_SYSTEMS.length} glowing systems, ${liquidCount} liquid-core systems`);
  } catch (err) {
    console.error(`${MODULE_ID} | failed to register dice`, err);
  }
});
