/**
 * Combat tracker tie-in: when a creature drops to 0 HP during an active combat, flash a burst directly on
 * the game canvas at its token (real canvas coordinates via PIXI - this does NOT use the Three.js dice overlay,
 * since that overlay has no relationship to where tokens sit on the map).
 */
import { MODULE_ID } from "./picker.js";
import { SOUNDS, SOUND_CHOICES } from "./sounds.js";

const reactedActors = new WeakSet();

function hpValueOf(actor) {
  const hp = actor?.system?.attributes?.hp;
  return typeof hp?.value === "number" ? hp.value : null;
}

function canvasBurst(token, color) {
  if (!canvas?.ready || !token?.center) return;
  const layer = canvas.interface ?? canvas.effects ?? canvas.tokens;
  if (!layer) return;
  const g = new PIXI.Graphics();
  layer.addChild(g);
  const start = performance.now();
  const dur = 900;
  const { x, y } = token.center;
  const tick = () => {
    const t = (performance.now() - start) / dur;
    if (t >= 1 || g.destroyed) { canvas.app.ticker.remove(tick); if (!g.destroyed) { layer.removeChild(g); g.destroy(); } return; }
    g.clear();
    const r = 16 + t * 90;
    g.lineStyle(7 * (1 - t), color, 0.9 * (1 - t));
    g.drawCircle(x, y, r);
    g.lineStyle(3 * (1 - t), color, 0.6 * (1 - t));
    g.drawCircle(x, y, r * 0.6);
  };
  canvas.app.ticker.add(tick);
}

function playSound(id) {
  const s = SOUNDS[id];
  if (!s) return;
  let gain = 1;
  try { gain = Number(game.settings.get(MODULE_ID, "fx-sound-volume")) / 100 || 1; } catch { /* default */ }
  let core = 0.5;
  try { core = Number(game.settings.get("core", "globalInterfaceVolume")); } catch { /* default */ }
  foundry.audio.AudioHelper.play({ src: s.file, volume: core * gain }, false);
}

export function registerCombatTriggers() {
  game.settings.register(MODULE_ID, "gm-finishing-blow", {
    name: "GM: finishing blow reaction",
    hint: "When a creature's HP drops to 0 during combat, flash a burst at its token and play a sound, for everyone. Off by default since it's a visible tell that something just went down.",
    scope: "world", config: true, type: Boolean, default: false
  });
  game.settings.register(MODULE_ID, "gm-finishing-blow-sound", {
    name: "GM: finishing blow sound",
    hint: "Sound played alongside the finishing blow flash.",
    scope: "world", config: true, type: String, choices: SOUND_CHOICES, default: "boom"
  });

  Hooks.on("updateActor", (actor, changes) => {
    try {
      if (!game.settings.get(MODULE_ID, "gm-finishing-blow")) return;
      if (!game.combat?.started) return;
      if (foundry.utils.getProperty(changes, "system.attributes.hp.value") === undefined) return;
      const hp = hpValueOf(actor);
      if (hp === null) return;
      if (hp > 0) { reactedActors.delete(actor); return; }
      if (reactedActors.has(actor)) return;
      reactedActors.add(actor);
      for (const token of actor.getActiveTokens?.(true) ?? []) canvasBurst(token, 0xff2222);
      const sound = game.settings.get(MODULE_ID, "gm-finishing-blow-sound");
      if (sound && sound !== "none") playSound(sound);
    } catch (err) {
      console.warn(`${MODULE_ID} | finishing blow trigger failed`, err);
    }
  });
}
