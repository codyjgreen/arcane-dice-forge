/**
 * Runs on every client when Dice So Nice starts animating a roll. Changes made to the roll's dice options
 * here are used by the animation, so this is where we attach:
 *   - the dice set override (player's "My dice set" or the character's look)
 *   - the character's look (actor flag "look"), for every die of rolls spoken as that actor
 *   - D&D 5e smart triggers: the roll's own crit / fumble range and death saves (tested live on dnd5e 6.1.1)
 *   - PF2e smart triggers: the check's actual degree of success (not just the raw die). This is written from
 *     PF2e's documented chat-message shape, but there's no PF2e table to test it live against - if effects
 *     don't trigger right for your PF2e crits, that's the part to report.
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
      const diceSystem = actorLook?.system && actorLook.system !== "dsn" ? actorLook.system
        : picks.system && picks.system !== "dsn" ? picks.system : null;

      const gameSystem = game.system?.id;
      let smart = false;
      try { smart = (gameSystem === "dnd5e" || gameSystem === "pf2e") && game.settings.get(MODULE_ID, "gm-system-triggers"); } catch { /* off */ }
      // dnd5e (v4+, tested on 6.1.1): a death save is a ChatMessage with type "save" and system.type "death".
      const isDeathSave = smart && gameSystem === "dnd5e" && msg?.type === "save" && msg?.system?.type === "death";
      // pf2e (untested live): the degree of success already accounts for a natural 20/1, so use it directly
      // instead of the raw die - a +12 check that crits on a 15 should still celebrate.
      const pf2eOutcome = smart && gameSystem === "pf2e" ? msg?.flags?.pf2e?.context?.outcome : null;

      for (const term of roll.dice) {
        term.options ??= {};
        if (diceSystem && !term.options.appearance?.system) term.options.appearance = { ...(term.options.appearance ?? {}), system: diceSystem };
        if (actorLook) term.options.adfLook = actorLook;
        if (smart && term.faces === 20) {
          if (pf2eOutcome) {
            term.options.adfCritOverride = pf2eOutcome === "criticalSuccess" ? 1 : pf2eOutcome === "criticalFailure" ? -1 : 0;
          } else if (gameSystem === "dnd5e") {
            const crit = Number(roll.options?.criticalSuccess);
            const fumble = Number(roll.options?.criticalFailure);
            if (Number.isFinite(crit) || Number.isFinite(fumble)) term.options.adfCritRange = { crit: Number.isFinite(crit) ? crit : 20, fumble: Number.isFinite(fumble) ? fumble : 1 };
          }
          if (isDeathSave) term.options.adfDeathSave = true;
        }
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | roll start hook failed`, err);
    }
  });
}
