/**
 * One-click "looks": a dice set + trail + nat 20 / nat 1 / landing effects + sounds that go together.
 * A look can be applied to yourself (Dice Forge window), to a character/NPC, or forced by the GM.
 *
 * system: a Dice So Nice system id ("dsn" = keep whatever the player set in Dice So Nice).
 * season: optional [fromMonth, fromDay, toMonth, toDay] when the seasonal surprise uses it.
 */
const L = (name, system, trail, fx20, fx1, fxLand = "none", snd20 = "chime", snd1 = "doom", extra = {}) =>
  ({ name, system, trail, fx20, fx1, fxLand, snd20, snd1, sndLand: "none", ...extra });

export const COMBOS = {
  dragonfire: L("Dragonfire", "cgd-liquid-dragonseye", "fire", "ADFDragonFire", "ADFSwordBreak", "none", "fanfare", "boom"),
  beholder: L("Beholder's Lair", "cgd-liquid-beholder", "void", "ADFGalaxySwirl", "ADFVoid", "none", "shimmer", "gong"),
  wolfmoon: L("Night of the Wolf", "cgd-liquid-howlingwolf", "galaxy", "ADFStarShower", "ADFBatSwarm", "none", "angelic", "ghost"),
  necromancer: L("Necromancer", "cgd-liquid-gravewhisper", "skulls", "ADFNecrotic", "ADFTombstone", "none", "gong", "ghost"),
  stargazer: L("Stargazer", "cgd-liquid-fullmoon", "galaxy", "ADFSupernova", "ADFBlackHole", "none", "shimmer", "gong"),
  sunpriest: L("Sun Priest", "cgd-liquid-heartofsun", "holy", "ADFDivineLight", "ADFCurse", "none", "angelic", "gong"),
  archmage: L("Archmage", "cgd-liquid-archmage", "fairy", "ADFArcaneSigil", "ADFMagicMissile", "none", "shimmer", "glass"),
  warlock: L("Warlock's Pact", "cgd-liquid-summoning", "hellfire", "ADFHellfire", "ADFPortal", "none", "gong", "doom"),
  druid: L("Grove Keeper", "cgd-liquid-treeoflife", "greenleaves", "ADFBloom", "ADFPoison", "none", "sparkle", "doom"),
  fey: L("Feywild", "cgd-liquid-fairylantern", "butterflies", "ADFFairyDust", "ADFSpiders", "none", "sparkle", "ghost"),
  pirate: L("Pirate's Luck", "cgd-liquid-sunkenanchor", "coins", "ADFCoinShower", "ADFSadRain", "none", "coins", "trombone"),
  rogue: L("Shadow Rogue", "cgd-liquid-ravenomen", "shadow", "ADFBatSwarm", "ADFShatter", "none", "whoosh", "glass"),
  paladin: L("Holy Paladin", "cgd-liquid-crownofkings", "holy", "ADFHalo", "ADFBrokenHeart", "none", "angelic", "doom"),
  barbarian: L("Barbarian Rage", "cgd-molten", "fire", "ADFExplosion", "ADFSwordBreak", "none", "drum", "boom"),
  stormcaller: L("Storm Caller", "cgd-liquid-lightningjar", "lightning", "ADFLightning", "ADFStormCloud", "none", "thunder", "thunder"),
  frost: L("Frost Giant", "cgd-liquid-frostwyrm", "snow", "ADFIceShatter", "ADFSnowBurst", "none", "chime", "glass"),
  deepsea: L("Call of the Deep", "cgd-liquid-fromthedeep", "bubbles", "ADFRipple", "ADFSadRain", "none", "shimmer", "gong"),
  vampire: L("Vampire Lord", "cgd-liquid-countschalice", "blood", "ADFBatSwarm", "ADFBloodSplatter", "none", "gong", "ghost"),
  romance: L("Bard's Romance", "cgd-liquid-telltale", "hearts", "ADFHeartBurst", "ADFBrokenHeart", "none", "fanfare", "trombone"),
  bard: L("Rockstar Bard", "cgd-liquid-witchbrew", "music", "ADFMusic", "ADFShatter", "none", "fanfare", "trombone"),
  champion: L("Champion", "cgd-liquid-championscup", "sparkle", "ADFTrophy", "ADFSadRain", "none", "fanfare", "trombone"),
  arcade: L("Arcade Hero", "cgd-circuit", "neoncyan", "ADFLevelUp", "ADFShatter", "none", "levelup", "trombone"),
  cosmic: L("Cosmic Horror", "cgd-liquid-abysswatch", "void", "ADFSupernova", "ADFVoid", "none", "gong", "ghost"),
  alchemist: L("Mad Alchemist", "cgd-liquid-alchemist", "toxic", "ADFExplosion", "ADFToxicCloud", "none", "boom", "doom"),
  phoenix: L("Phoenix Reborn", "cgd-liquid-phoenixplume", "embers", "ADFPhoenix", "ADFDoomSmoke", "none", "fanfare", "doom"),
  lucky: L("Lucky Charm", "cgd-liquid-luckyclover", "clovers", "ADFClover", "ADFSadRain", "none", "coins", "trombone"),
  sweet: L("Sugar Rush", "cgd-liquid-cottoncandy", "candy", "ADFSweets", "ADFBrokenHeart", "none", "sparkle", "trombone"),
  rude: L("Flip the Bird", "cgd-liquid-flipthebird", "neonpink", "ADFFireworks", "ADFSkullBurst", "none", "fanfare", "trombone"),
  // seasonal (also picked automatically by "Seasonal surprises")
  halloween: L("Hallow's Eve", "cgd-liquid-batswarm", "pumpkins", "ADFGhosts", "ADFSkullBurst", "none", "ghost", "gong", { season: [10, 15, 11, 2] }),
  newyear: L("New Year's Eve", "cgd-liquid-champagne", "glitter", "ADFFireworks", "ADFConfetti", "none", "fanfare", "pop", { season: [12, 30, 1, 2] }),
  winter: L("Winter Wonderland", "cgd-liquid-snowglobe", "snow", "ADFSnowBurst", "ADFIceShatter", "none", "chime", "glass", { season: [12, 10, 1, 1] }),
  valentine: L("Valentine's", "cgd-liquid-eternalrose", "hearts", "ADFHeartBurst", "ADFBrokenHeart", "none", "chime", "trombone", { season: [2, 10, 2, 15] }),
  stpatrick: L("St Patrick's", "cgd-liquid-luckyclover", "clovers", "ADFClover", "ADFSadRain", "none", "coins", "trombone", { season: [3, 14, 3, 18] }),
  spooky13: L("Friday the 13th", "cgd-liquid-ossuary", "skulls", "ADFSkullBurst", "ADFGhosts", "none", "gong", "ghost", { friday13: true })
};

/** The seasonal combo for a date, if any. */
export function seasonalCombo(date = new Date()) {
  const m = date.getMonth() + 1, d = date.getDate();
  const key = m * 100 + d;
  for (const [id, c] of Object.entries(COMBOS)) {
    if (c.friday13 && date.getDay() === 5 && d === 13) return id;
    if (!c.season) continue;
    const [m1, d1, m2, d2] = c.season;
    const a = m1 * 100 + d1, b = m2 * 100 + d2;
    if (a <= b ? key >= a && key <= b : key >= a || key <= b) return id;
  }
  return null;
}
