/** Sound effects (synthesized by tools/generate_sounds.py, license-free). Played through our own ADFSound
 *  Dice So Nice special effect, so secret-roll muting still applies, with our own volume slider on top. */
const MODULE_ID = "arcane-dice-forge";
const S = "modules/arcane-dice-forge/sounds";

export const SOUNDS = {
  chime: { name: "Crystal Chime", file: `${S}/chime.mp3` },
  fanfare: { name: "Victory Fanfare", file: `${S}/fanfare.mp3` },
  sparkle: { name: "Sparkle", file: `${S}/sparkle.mp3` },
  angelic: { name: "Angelic Choir", file: `${S}/angelic.mp3` },
  coins: { name: "Coin Jingle", file: `${S}/coins.mp3` },
  shimmer: { name: "Magic Shimmer", file: `${S}/shimmer.mp3` },
  levelup: { name: "8-bit Level Up", file: `${S}/levelup.mp3` },
  doom: { name: "Doom Thud", file: `${S}/doom.mp3` },
  trombone: { name: "Sad Trombone", file: `${S}/trombone.mp3` },
  gong: { name: "Ominous Gong", file: `${S}/gong.mp3` },
  thunder: { name: "Thunder", file: `${S}/thunder.mp3` },
  glass: { name: "Glass Shatter", file: `${S}/glass.mp3` },
  ghost: { name: "Ghostly Wail", file: `${S}/ghost.mp3` },
  boom: { name: "Boom", file: `${S}/boom.mp3` },
  whoosh: { name: "Whoosh", file: `${S}/whoosh.mp3` },
  pop: { name: "Pop", file: `${S}/pop.mp3` },
  drum: { name: "War Drum", file: `${S}/drum.mp3` }
};

export const SOUND_CHOICES = Object.fromEntries([["none", "None"], ...Object.entries(SOUNDS).map(([id, s]) => [id, s.name])]);

/** Dice So Nice special-effect entry that plays one of our sounds. `vary` nudges the volume so repeats don't sound mechanical. */
export function soundSfx(id, options = {}) {
  const s = SOUNDS[id];
  return s ? { specialEffect: "ADFSound", options: { path: s.file, ...options } } : null;
}

/** Build the Dice So Nice special-effect class that actually plays our sounds (registered once in main.js). */
export function makeSoundClass(DiceSFX) {
  const cls = class extends DiceSFX {
    async play() {
      const path = this.options?.path;
      if (!path) return false;
      let gain = 1;
      try { gain = Number(game.settings.get(MODULE_ID, "fx-sound-volume")) / 100; } catch { /* default */ }
      if (!Number.isFinite(gain)) gain = 1;
      if (this.options?.vary) gain *= 0.8 + Math.random() * 0.4;
      foundry.audio.AudioHelper.play({ src: path, volume: this.volume * gain }, false);
      return true;
    }
  };
  cls.id = "ADFSound";
  cls.specialEffectName = "Arcane Dice Forge: Sound";
  return cls;
}
