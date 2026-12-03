/** Sound effects (synthesized by tools/generate_sounds.py, license-free). Played through Dice So Nice's
 *  PlaySoundCustom special effect, so its volume, mute and secret-roll rules apply. */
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

/** Dice So Nice special-effect entry that plays one of our sounds. */
export function soundSfx(id) {
  const s = SOUNDS[id];
  return s ? { specialEffect: "PlaySoundCustom", options: { path: s.file } } : null;
}
