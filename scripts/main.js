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
import { modelForParams, attach3DInclusion, registerMaterialCtor } from "./inclusions-3d.js";
import { LIQUID_SETS } from "./liquid-sets.js";
import { FORGE_TEXTURES, FORGE_COLORSETS, registerForgeFonts } from "./themes-forge.js";
import { TEXTURES, COLORSETS } from "./themes.js";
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
import { GLOW_SYSTEMS } from "./looks.js";

const MODULE_ID = "arcane-dice-forge";
const T = `modules/${MODULE_ID}/textures`;
const CATEGORY = "Arcane Dice Forge";
const FONT = "Modesto Condensed";


/* ------------------------------------------------------------------ glowing dice systems */
const VARIANTS = 4; // bg0..bg3 per system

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

/** Lazily turn the loaded atlas images into textures of the same three.js build Dice So Nice uses. */
function ensureSpriteTexture(material) {
  if (!material?.map) return;
  if (!SPRITES.texture && SPRITES.image) {
    const tex = new material.map.constructor(SPRITES.image);
    tex.flipY = false;
    tex.needsUpdate = true;
    SPRITES.texture = tex;
  }
  if (!SPRITES.reliefTexture && SPRITES.reliefImage) {
    const rtex = new material.map.constructor(SPRITES.reliefImage);
    rtex.flipY = false;
    rtex.generateMipmaps = false;
    rtex.minFilter = rtex.magFilter = 1006; // LinearFilter: never blur encoded normals
    rtex.needsUpdate = true;
    SPRITES.reliefTexture = rtex;
  }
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
    registerMaterialCtor(material);
    const merged = { ...set.core, ...cleanSettings(appearance?.systemSettings) };
    const has3DInc = !!modelForParams(merged);
    if (has3DInc) {
      material.transparent = true;
      material.side = 0; // FrontSide: prevents DSN advancedGlass DoubleSide from showing backwards far-side numbers
      if (material.transmission !== undefined) material.transmission = 0;
    }
    material.userData.adfCoreParams = merged;
    const ok = patchLiquidShader(shader, { ...merged, has3DInc }, undefined, material);
    if (!ok) console.warn(`${MODULE_ID} | liquid core: shader layout not recognised for ${diceType}`);
  });
  system.registerProcessMaterialCallback((diceType, material) => {
    material.mixer = KEEP_RENDERING;
    registerMaterialCtor(material);
    if (modelForParams(set.core)) {
      material.transparent = true;
      material.side = 0;
      if (material.transmission !== undefined) material.transmission = 0;
    }
  });
  system.on(DiceSystem.DICE_EVENT_TYPE.SPAWN, (e) => {
    armCrit(e.dice, "liquid");
    const mat = Array.isArray(e.dice?.material) ? e.dice.material[0] : e.dice?.material;
    const params = mat?.userData?.adfCoreParams || set.core;
    if (modelForParams(params)) attach3DInclusion(e.dice, params);
  });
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
    SPRITES.reliefImage = await loadImage(`${T}/icons/atlas_3d.png`);
    SPRITES.smoke = await loadImage(`${T}/smoke.png`);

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
