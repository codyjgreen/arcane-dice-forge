/**
 * Runs on every client when Dice So Nice starts animating a roll. Changes made to the roll's dice options
 * here are used by the animation, so this is where we attach:
 *   - the dice set override (player's "My dice set" or the character's look)
 *   - the character's look (actor flag "look"), for every die of rolls spoken as that actor
 *   - D&D 5e smart triggers: the roll's own crit / fumble range and death saves
 */
import { MODULE_ID, picksFor } from "./picker.js";

export function characterLook(actor) {
  const look = actor?.getFlag?.(MODULE_ID, "look");
  return look && Object.keys(look).length ? look : null;
}

function rollerId(user) {
  if (!user) return game.user?.id;
  return typeof user === "string" ? user : user.id;
}

export function registerRollStart() {
  Hooks.on("diceSoNiceRollStart", (messageId, context) => {
    try {
      const roll = context?.roll;
      if (!roll?.dice?.length) return;
      const userId = rollerId(context.user);
      const msg = messageId ? game.messages?.get(messageId) : null;
      const actor = msg ? ChatMessage.getSpeakerActor(msg.speaker) : null;
      const actorLook = characterLook(actor);
      const picks = picksFor(userId);
      const system = actorLook?.system && actorLook.system !== "dsn" ? actorLook.system
        : picks.system && picks.system !== "dsn" ? picks.system : null;

      let smart = false;
      try { smart = game.system?.id === "dnd5e" && game.settings.get(MODULE_ID, "gm-5e-triggers"); } catch { /* off */ }
      // dnd5e (v4+, tested on 6.1.1): a death save is a ChatMessage with type "save" and system.type "death".
      const isDeathSave = smart && msg?.type === "save" && msg?.system?.type === "death";

      for (const term of roll.dice) {
        term.options ??= {};
        if (system && !term.options.appearance?.system) term.options.appearance = { ...(term.options.appearance ?? {}), system };
        if (actorLook) term.options.adfLook = actorLook;
        if (smart && term.faces === 20) {
          const crit = Number(roll.options?.criticalSuccess);
          const fumble = Number(roll.options?.criticalFailure);
          if (Number.isFinite(crit) || Number.isFinite(fumble)) term.options.adfCritRange = { crit: Number.isFinite(crit) ? crit : 20, fumble: Number.isFinite(fumble) ? fumble : 1 };
          if (isDeathSave) term.options.adfDeathSave = true;
        }
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | roll start hook failed`, err);
    }
  });
}
