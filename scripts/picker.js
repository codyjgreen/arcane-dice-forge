/**
 * Who gets which dice set, trail, effects and sounds - independent of the Dice So Nice theme.
 *
 * A "look" is { system, trail, fx20, fx1, fxLand, snd20, snd1, sndLand }. For every die the look is
 * resolved in layers (highest wins):
 *   1. per-die overrides from a macro:      roll.dice[i].options.adfTrail / adfEffect / adfLook
 *   2. GM forced effect / trail (world settings)
 *   3. the character's look (actor flag, attached at roll start by rollstart.js)
 *   4. the player's own picks (user flag, so every client sees the roller's choices)
 *   5. seasonal surprise (if the player left the defaults)
 * then GM "spectacle" mode (calm / normal / epic), streak reactions and 5e situations adjust it.
 *
 * Effects and sounds are appended to the die's own Dice So Nice special-effect list, so they play with
 * its timing, volume rules, render loop and cleanup.
 */
import { EFFECT_CHOICES, EFFECTS } from "./effects.js";
import { TRAIL_CHOICES, TRAILS, TrailSystem, TRAIL_TUNING } from "./trails.js";
import { SOUND_CHOICES, soundSfx } from "./sounds.js";
import { COMBOS, seasonalCombo } from "./combos.js";
import { LIVE, setQuality } from "./liquid-core.js";
import { baseQuality } from "./fx.js";

export const MODULE_ID = "arcane-dice-forge";
const FLAG = "picks";

/** Filled after Dice So Nice is ready (systems are only known then). Mutated in place so the settings UI sees it. */
export const SYSTEM_CHOICES = { dsn: "Use my Dice So Nice settings" };

export const PICKS = [
  ["my-system", "My dice set (override)", "Roll this dice set no matter what Dice So Nice is set to. Handy for combos; keep 'Use my Dice So Nice settings' to choose dice in Dice So Nice as usual.", SYSTEM_CHOICES, "dsn", "system"],
  ["my-trail", "My dice trail", "Particles that follow your dice across the table. Everyone sees your trail.", TRAIL_CHOICES, "none", "trail"],
  ["my-fx-20", "My nat 20 effect", "Plays around your d20 when it lands on a natural 20, with any dice theme.", EFFECT_CHOICES, "ADFStarburst", "fx20"],
  ["my-fx-1", "My nat 1 effect", "Plays around your d20 when it lands on a natural 1.", EFFECT_CHOICES, "ADFDoomSmoke", "fx1"],
  ["my-fx-land", "My landing effect (every other die)", "Plays around every one of your dice when it lands (except nat 20 / nat 1 d20s). On big rolls they start one after another, up to six at a time.", EFFECT_CHOICES, "none", "fxLand"],
  ["my-snd-20", "My nat 20 sound", "Plays on a natural 20 (uses Dice So Nice's volume).", SOUND_CHOICES, "chime", "snd20"],
  ["my-snd-1", "My nat 1 sound", "Plays on a natural 1.", SOUND_CHOICES, "doom", "snd1"],
  ["my-snd-land", "My landing sound (every other die)", "Plays for every other die when it lands (up to three at once on big rolls).", SOUND_CHOICES, "none", "sndLand"]
];
const DEFAULTS = Object.fromEntries(PICKS.map(([, , , , def, field]) => [field, def]));

/** Which rolls the module's sounds play on. "off" is the same as unticking "Play Arcane Dice Forge sounds". */
export const SOUND_WHEN = { all: "Every roll", crits: "Nat 20 and nat 1 only", nat20: "Nat 20 only", nat1: "Nat 1 only", off: "Off" };

const state = {
  showOthers: true,
  seasonal: true,
  streaks: true,
  sounds: true,
  soundWhen: "all",
  screenGlow: true,
  performance: "auto"
};
let perfLastT = 0, perfSlowSince = 0, perfFastSince = 0, throttle = 0;
// Every die of a big roll lands on the same frame. Landing effects and sounds are staggered, and the ones
// nobody asked for specifically stop after this many, so a handful of dice doesn't stack a wall of them.
const LANDING_EFFECT_CAP = 6;
const LANDING_SOUND_CAP = 3;
const trails = new TrailSystem();
const seen = new WeakSet();
const rollGroups = new Map();       // userId -> the d20s of the roll they are throwing right now
const streaks = new Map();          // userId -> { nat20, low }: how many rolls in a row

/* ------------------------------------------------------------------ settings */
export function currentPicks() {
  const out = {};
  for (const [key, , , , def, field] of PICKS) {
    let v = def;
    try { v = game.settings.get(MODULE_ID, key) ?? def; } catch { /* default */ }
    out[field] = v;
  }
  return out;
}

async function publishPicks() {
  if (!game.user) return;
  const picks = currentPicks();
  const old = game.user.getFlag(MODULE_ID, FLAG) ?? {};
  if (JSON.stringify(old) !== JSON.stringify(picks)) await game.user.setFlag(MODULE_ID, FLAG, picks);
}

/** Apply a look to my own settings (Dice Forge window / API). */
export async function applyLook(look) {
  for (const [key, , , , , field] of PICKS) {
    if (look[field] !== undefined) await game.settings.set(MODULE_ID, key, look[field]);
  }
  await publishPicks();
}

const LOOK_CODE_FIELDS = PICKS.map(([, , , , , field]) => field);

/** A short copyable code for a look, to share with other players or move between worlds. */
export function encodeLook(look) {
  const packed = LOOK_CODE_FIELDS.map((f) => look[f] ?? "none").join("|");
  return "ADF1:" + btoa(packed);
}

/** The reverse of encodeLook(); throws if the code isn't one of ours. */
export function decodeLook(code) {
  const trimmed = String(code ?? "").trim();
  if (!trimmed.startsWith("ADF1:")) throw new Error("That doesn't look like an Arcane Dice Forge look code.");
  let parts;
  try { parts = atob(trimmed.slice(5)).split("|"); } catch { throw new Error("That doesn't look like an Arcane Dice Forge look code."); }
  const out = {};
  LOOK_CODE_FIELDS.forEach((f, i) => { out[f] = parts[i] ?? "none"; });
  return out;
}

export function registerPickerSettings() {
  for (const [key, name, hint, choices, def] of PICKS) {
    game.settings.register(MODULE_ID, key, {
      name, hint, scope: "client", config: true, type: String, choices, default: def,
      onChange: () => publishPicks()
    });
  }
  const bool = (key, name, hint, def, field) => game.settings.register(MODULE_ID, key, {
    name, hint, scope: "client", config: true, type: Boolean, default: def, onChange: (v) => { state[field] = !!v; }
  });
  bool("fx-sounds", "Play Arcane Dice Forge sounds", "Nat 20 / nat 1 / landing sounds (yours and other players').", true, "sounds");
  game.settings.register(MODULE_ID, "fx-sound-when", {
    name: "Play sounds for",
    hint: "Which rolls play Arcane Dice Forge sounds (yours and other players'). 'Off' is the same as unticking 'Play Arcane Dice Forge sounds'.",
    scope: "client", config: true, type: String, choices: SOUND_WHEN, default: "all",
    onChange: (v) => { state.soundWhen = SOUND_WHEN[v] ? v : "all"; }
  });
  game.settings.register(MODULE_ID, "fx-sound-volume", {
    name: "Sound volume",
    hint: "Volume of Arcane Dice Forge sounds (100 = normal, on top of Foundry's own interface volume and secret-roll muting).",
    scope: "client", config: true, type: Number, range: { min: 0, max: 200, step: 10 }, default: 100
  });
  bool("fx-seasonal", "Seasonal surprises", "Around Halloween, winter holidays, New Year, Valentine's, St Patrick's and Friday the 13th, players who kept the default trail/effects get a matching seasonal look.", true, "seasonal");
  bool("fx-streaks", "Streak reactions", "Two rolls in a row with a natural 20 get an extra celebration; three rolls in a row where every d20 is 5 or less get a little sympathy.", true, "streaks");
  bool("fx-screen-glow", "Nat 20 / nat 1: screen glow", "A soft pulse of gold (nat 20) or red (nat 1) at the edge of the screen. Never plays when reduced motion is on.", true, "screenGlow");
  game.settings.register(MODULE_ID, "fx-performance", {
    name: "Performance",
    hint: "Auto: if your computer can't keep up with a roll's trails for a couple of seconds, trail density is quietly halved until things catch up. High: never throttle. Low: always run at half trail density.",
    scope: "client", config: true, type: String, default: "auto",
    choices: { auto: "Auto (recommended)", high: "High (never throttle)", low: "Low (always lighter)" },
    onChange: (v) => { state.performance = v; perfSlowSince = perfFastSince = 0; throttle = 0; TRAIL_TUNING.autoScale = v === "low" ? 0.5 : 1; if (v !== "auto") setQuality(baseQuality()); }
  });
  game.settings.register(MODULE_ID, "fx-trail-density", {
    name: "Trail density",
    hint: "How many trail particles are drawn (100 = normal). Lower it for a subtler trail or on slower computers.",
    scope: "client", config: true, type: Number, range: { min: 10, max: 300, step: 10 }, default: 100,
    onChange: (v) => { TRAIL_TUNING.density = Number(v) / 100; }
  });
  bool("fx-show-others", "Show other players' trails and effects", "Turn off to only see your own Arcane Dice Forge trails and effects.", true, "showOthers");

  // ---- GM (world) controls
  game.settings.register(MODULE_ID, "gm-spectacle", {
    name: "GM: spectacle mode",
    hint: "Calm = no trails, effects or sounds for anyone (serious scenes). Epic = double trails and a landing effect on every die. Changes apply instantly for everyone.",
    scope: "world", config: true, type: String, default: "normal",
    choices: { calm: "Calm (no trails / effects / sounds)", normal: "Normal", epic: "Epic (more of everything)" }
  });
  game.settings.register(MODULE_ID, "gm-force-effect", {
    name: "GM: force a landing effect for everyone",
    hint: "Every die rolled by anyone plays this effect when it lands, until set back to None.",
    scope: "world", config: true, type: String, choices: EFFECT_CHOICES, default: "none"
  });
  game.settings.register(MODULE_ID, "gm-force-trail", {
    name: "GM: force a trail for everyone",
    hint: "Every die rolled by anyone uses this trail, until set back to None.",
    scope: "world", config: true, type: String, choices: TRAIL_CHOICES, default: "none"
  });
  game.settings.register(MODULE_ID, "gm-system-triggers", {
    name: "Smart triggers (D&D 5e / PF2e)",
    hint: "D&D 5e: use the system's own critical/fumble range (e.g. 19-20) for nat 20 / nat 1 effects, and celebrate or mourn death saves. PF2e: use the check's actual degree of success (critical success/failure) instead of the raw die.",
    scope: "world", config: true, type: Boolean, default: true
  });
}

export function initPicker() {
  const get = (k, d) => { try { return game.settings.get(MODULE_ID, k); } catch { return d; } };
  state.showOthers = get("fx-show-others", true) !== false;
  state.seasonal = get("fx-seasonal", true) !== false;
  state.streaks = get("fx-streaks", true) !== false;
  state.sounds = get("fx-sounds", true) !== false;
  const when = get("fx-sound-when", "all");
  state.soundWhen = SOUND_WHEN[when] ? when : "all";
  state.screenGlow = get("fx-screen-glow", true) !== false;
  state.performance = get("fx-performance", "auto");
  TRAIL_TUNING.density = Number(get("fx-trail-density", 100)) / 100 || 1;
  TRAIL_TUNING.autoScale = state.performance === "low" ? 0.5 : 1;
  publishPicks();
}

/** Called once Dice So Nice is ready: list every dice system for the "My dice set" setting. */
export function fillSystemChoices(dice3d) {
  for (const [id, sys] of dice3d.DiceFactory.systems) {
    if (id === "standard" || id.startsWith("cgd")) SYSTEM_CHOICES[id] = `${sys.group && sys.group !== sys.name ? sys.group.replace("Arcane Dice Forge: ", "") + " - " : ""}${sys.name}`;
  }
}

/* ------------------------------------------------------------------ resolution */
export function picksFor(userId) {
  const user = game.users?.get(userId);
  const flag = user?.getFlag(MODULE_ID, FLAG);
  if (flag) return { ...DEFAULTS, ...flag };
  if (userId === game.user?.id) return currentPicks();
  return { ...DEFAULTS };
}

/** The look a roller's dice use before per-die details (character look, then player picks + seasonal). */
export function lookFor(userId, actorLook = null) {
  let look = { ...picksFor(userId) };
  if (state.seasonal && !actorLook) {
    const sid = seasonalCombo();
    if (sid) {
      const s = COMBOS[sid];
      if (look.trail === DEFAULTS.trail) look.trail = s.trail;
      if (look.fx20 === DEFAULTS.fx20) look.fx20 = s.fx20;
      if (look.fx1 === DEFAULTS.fx1) look.fx1 = s.fx1;
    }
  }
  if (actorLook) look = { ...look, ...Object.fromEntries(Object.entries(actorLook).filter(([, v]) => v != null && v !== "")) };
  return look;
}

function spectacle() {
  try { return game.settings.get(MODULE_ID, "gm-spectacle") || "normal"; } catch { return "normal"; }
}
function gmForced(key) {
  try { const v = game.settings.get(MODULE_ID, key); return v && v !== "none" ? v : null; } catch { return null; }
}

/** Dice that appear within a moment of each other from one player are one roll. */
function rollFor(owner, now) {
  let g = rollGroups.get(owner);
  if (!g || now - g.last > 400) {
    g = { last: now, d20s: [] };
    rollGroups.set(owner, g);
  }
  g.last = now;
  return g;
}

/**
 * A finished roll. Two rolls in a row with a natural 20 celebrate; three rolls in a row where every d20
 * came up 5 or less get sympathy. Counted per roll, not per die: a 2d20 with two 20s is one good roll.
 */
function closeRoll(owner, g) {
  if (!g.d20s.length) return null;
  const s = streaks.get(owner) ?? { nat20: 0, low: 0 };
  const crits = g.d20s.filter((d) => d.crit > 0);
  let bonus = null;
  if (crits.length) {
    s.low = 0;
    if (++s.nat20 >= 2) { s.nat20 = 0; bonus = { fx: "ADFSupernova", snd: "fanfare", mesh: crits[crits.length - 1].mesh, crit: 1 }; }
  } else if (g.d20s.every((d) => d.result <= 5)) {
    s.nat20 = 0;
    if (++s.low >= 3) { s.low = 0; bonus = { fx: "ADFSadRain", snd: "trombone", mesh: g.d20s[g.d20s.length - 1].mesh, crit: 0 }; }
  } else { s.nat20 = 0; s.low = 0; }
  streaks.set(owner, s);
  return bonus;
}

let glowEl = null;
/** A soft pulse of colour at the edge of the screen: gold for a nat 20, red for a nat 1. */
function flashScreen(dir) {
  if (!state.screenGlow || LIVE.reducedMotion || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  if (!glowEl) {
    glowEl = document.createElement("div");
    glowEl.className = "adf-screen-glow";
    glowEl.setAttribute("aria-hidden", "true");
    document.body.append(glowEl);
  }
  glowEl.style.setProperty("--adf-glow", dir > 0 ? "#ffcf5a" : "#e0281c");
  glowEl.classList.remove("adf-on");
  void glowEl.offsetWidth;                                         // restart the animation
  glowEl.classList.add("adf-on");
}

/** Whether a sound may play for a die that landed: crit is 1 (nat 20), -1 (nat 1) or 0 (anything else). */
function soundAllowed(crit) {
  const when = state.sounds ? state.soundWhen : "off";
  return when === "all" || (when === "crits" && crit !== 0) || (when === "nat20" && crit > 0) || (when === "nat1" && crit < 0);
}

/** Called every frame from the FX loop. */
export function pickerFrame(now) {
  const box = game.dice3d?.box;
  if (!box) return;
  if (state.performance === "auto") {
    const dt = perfLastT ? now - perfLastT : 16.7;
    perfLastT = now;
    const list0 = box.throwEngine?.diceList ?? [];
    if (list0.length) {
      if (dt > 33) { perfFastSince = 0; if (!perfSlowSince) perfSlowSince = now; }
      else if (dt < 22) { perfSlowSince = 0; if (!perfFastSince) perfFastSince = now; }
      // A second and a half of slow frames: step down a notch (half the trail particles, a coarser core).
      // Climb back one notch at a time, and only after a few seconds of quick frames.
      if (perfSlowSince && now - perfSlowSince > 1500 && throttle < 2) { throttle++; perfSlowSince = now; }
      else if (perfFastSince && now - perfFastSince > 4000 && throttle > 0) { throttle--; perfFastSince = now; }
    } else { perfSlowSince = perfFastSince = 0; throttle = 0; }
    TRAIL_TUNING.autoScale = throttle >= 1 ? 0.5 : 1;
    setQuality(Math.max(0, baseQuality() - throttle));
  }
  const mode = spectacle();
  TRAIL_TUNING.mode = mode === "epic" ? 2 : 1;
  const list = box.throwEngine?.diceList ?? [];
  let landed = 0, landedSounds = 0;
  for (const dicemesh of list) {
    if (seen.has(dicemesh)) continue;
    seen.add(dicemesh);
    const owner = dicemesh.options?.owner ?? game.user?.id;
    if (owner !== game.user?.id && !state.showOthers) continue;
    if (mode === "calm") { dicemesh.userData.adfTrail = null; continue; }
    const ov = dicemesh.options ?? {};
    const look = lookFor(owner, ov.adfLook ?? null);

    const trail = gmForced("gm-force-trail") ?? ov.adfTrail ?? look.trail;
    dicemesh.userData.adfTrail = trail && trail !== "none" && TRAILS[trail] ? trail : null;
    if (ov.ghost) continue;                                      // result unknown to this client

    const type = dicemesh.notation?.type ?? dicemesh.shape;
    const result = parseInt(dicemesh.forcedResult);
    // system-aware crit/fumble: rollstart.js either gives a direct override (PF2e's degree of success,
    // which already accounts for the natural die) or a crit/fumble range to compare the raw die against (dnd5e).
    const range = ov.adfCritRange ?? { crit: 20, fumble: 1 };
    const crit = type !== "d20" ? 0
      : Number.isFinite(ov.adfCritOverride) ? ov.adfCritOverride
      : !Number.isFinite(result) ? 0
      : result >= range.crit ? 1 : result <= range.fumble ? -1 : 0;
    let fx = crit > 0 ? look.fx20 : crit < 0 ? look.fx1 : look.fxLand;
    let snd = crit > 0 ? look.snd20 : crit < 0 ? look.snd1 : look.sndLand;
    if (ov.adfDeathSave && !crit) {
      if (result >= 10) { fx = "ADFHalo"; snd = "angelic"; } else { fx = "ADFTombstone"; snd = "gong"; }
    }
    if (mode === "epic" && (!fx || fx === "none")) fx = "ADFStarburst";
    const forced = gmForced("gm-force-effect") ?? ov.adfEffect;
    fx = forced ?? fx;
    if (ov.adfEffect && EFFECTS[ov.adfEffect]?.snd) snd = EFFECTS[ov.adfEffect].snd;   // a macro's effect brings its own sound
    if (crit) {
      rollFor(owner, now).d20s.push({ mesh: dicemesh, result, crit });
      if (owner === game.user?.id || state.showOthers) flashScreen(crit);
    } else if (type === "d20" && Number.isFinite(result)) rollFor(owner, now).d20s.push({ mesh: dicemesh, result, crit });

    const extra = [];
    if (fx && fx !== "none" && EFFECTS[fx]) {
      // start them one after another, and for plain landings stop after a few (a nat 20 / nat 1 or an
      // effect the GM or a macro asked for always plays)
      const delay = landed++ * 0.08;
      if (crit || forced || landed <= LANDING_EFFECT_CAP) extra.push({ specialEffect: fx, options: { delay } });
    }
    if (soundAllowed(crit) && snd && snd !== "none" && (crit || ov.adfEffect || ++landedSounds <= LANDING_SOUND_CAP)) {
      // landing sounds vary a little in volume, so a few dice landing don't sound like one machine
      const s = soundSfx(snd, crit || ov.adfEffect ? {} : { vary: true });
      if (s) extra.push(s);
    }
    if (extra.length) dicemesh.specialEffects = [...(dicemesh.specialEffects ?? []), ...extra];
  }
  // rolls whose dice have all appeared: streak reactions
  for (const [owner, g] of rollGroups) {
    if (now - g.last <= 400) continue;                              // still being thrown
    rollGroups.delete(owner);
    if (!state.streaks || mode === "calm") continue;
    const bonus = closeRoll(owner, g);
    if (!bonus) continue;
    const extra = [{ specialEffect: bonus.fx, options: {} }];
    if (soundAllowed(bonus.crit)) { const s = soundSfx(bonus.snd); if (s) extra.push(s); }
    bonus.mesh.specialEffects = [...(bonus.mesh.specialEffects ?? []), ...extra];
  }
  try {
    trails.update(now, box, (m) => m.userData?.adfTrail);
  } catch (err) {
    if (!pickerFrame.warned) console.warn("arcane-dice-forge | trail update failed", err);
    pickerFrame.warned = true;
  }
}
