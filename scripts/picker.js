/**
 * Per-player effect & trail picker, independent of the dice theme.
 *
 * Each player picks a trail plus effects for a nat 20, a nat 1 and (optionally) every other landing.
 * Picks are stored as a user flag so every client renders the roller's choices. Effects are handed to
 * Dice So Nice by appending them to the die's own special-effect list, so they play with its usual
 * timing, render loop and cleanup.
 */
import { EFFECT_CHOICES, EFFECTS } from "./effects.js";
import { TRAIL_CHOICES, TrailSystem, TRAIL_TUNING } from "./trails.js";

const MODULE_ID = "arcane-dice-forge";
const FLAG = "picks";

const PICKS = [
  ["my-trail", "My dice trail", "Particles that follow your dice across the table. Everyone sees your trail.", TRAIL_CHOICES, "none", "trail"],
  ["my-fx-20", "My nat 20 effect", "Plays around your d20 when it lands on a natural 20, with any dice theme.", EFFECT_CHOICES, "ADFStarburst", "fx20"],
  ["my-fx-1", "My nat 1 effect", "Plays around your d20 when it lands on a natural 1.", EFFECT_CHOICES, "ADFDoomSmoke", "fx1"],
  ["my-fx-land", "My landing effect (every other die)", "Plays around every one of your dice when it lands (except nat 20 / nat 1 d20s). Can get busy with big rolls!", EFFECT_CHOICES, "none", "fxLand"]
];

let showOthers = true;
const trails = new TrailSystem();
const seen = new WeakSet();

function currentPicks() {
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

export function registerPickerSettings() {
  for (const [key, name, hint, choices, def] of PICKS) {
    game.settings.register(MODULE_ID, key, {
      name, hint, scope: "client", config: true, type: String, choices, default: def,
      onChange: () => publishPicks()
    });
  }
  game.settings.register(MODULE_ID, "fx-trail-density", {
    name: "Trail density",
    hint: "How many trail particles are drawn (100 = normal). Lower it for a subtler trail or on slower computers.",
    scope: "client", config: true, type: Number, range: { min: 10, max: 300, step: 10 }, default: 100,
    onChange: (v) => { TRAIL_TUNING.density = Number(v) / 100; }
  });
  game.settings.register(MODULE_ID, "fx-show-others", {
    name: "Show other players' trails and effects",
    hint: "Turn off to only see your own Arcane Dice Forge trails and effects.",
    scope: "client", config: true, type: Boolean, default: true,
    onChange: (v) => { showOthers = !!v; }
  });
}

export function initPicker() {
  try { showOthers = game.settings.get(MODULE_ID, "fx-show-others") !== false; } catch { /* default */ }
  try { TRAIL_TUNING.density = Number(game.settings.get(MODULE_ID, "fx-trail-density")) / 100 || 1; } catch { /* default */ }
  publishPicks();
}

function picksFor(userId) {
  const user = game.users?.get(userId);
  const flag = user?.getFlag(MODULE_ID, FLAG);
  if (flag) return flag;
  if (userId === game.user?.id) return currentPicks();
  return null;
}

/** Called every frame from the FX loop. */
export function pickerFrame(now) {
  const box = game.dice3d?.box;
  if (!box) return;
  const list = box.throwEngine?.diceList ?? [];
  for (const dicemesh of list) {
    if (seen.has(dicemesh)) continue;
    seen.add(dicemesh);
    const owner = dicemesh.options?.owner ?? game.user?.id;
    if (owner !== game.user?.id && !showOthers) continue;
    const picks = picksFor(owner) ?? {};
    // per-die overrides from a macro / system: roll.dice[i].options.adfTrail / .adfEffect
    const ov = dicemesh.options ?? {};
    const trail = ov.adfTrail ?? picks.trail;
    dicemesh.userData.adfTrail = trail && trail !== "none" ? trail : null;
    if (ov.ghost) continue;                                      // result unknown to this client
    const type = dicemesh.notation?.type ?? dicemesh.shape;
    const result = parseInt(dicemesh.forcedResult);
    let fx = picks.fxLand;
    if (type === "d20" && result === 20) fx = picks.fx20;
    else if (type === "d20" && result === 1) fx = picks.fx1;
    if (ov.adfEffect) fx = ov.adfEffect;
    if (fx && fx !== "none" && EFFECTS[fx]) {
      dicemesh.specialEffects = [...(dicemesh.specialEffects ?? []), { specialEffect: fx, options: {} }];
    }
  }
  try {
    trails.update(now, box, (m) => m.userData?.adfTrail);
  } catch (err) {
    if (!pickerFrame.warned) console.warn("arcane-dice-forge | trail update failed", err);
    pickerFrame.warned = true;
  }
}
