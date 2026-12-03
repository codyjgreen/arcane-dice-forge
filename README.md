# Arcane Dice Forge

A big add-on collection for **[Dice So Nice!](https://foundryvtt.com/packages/dice-so-nice)** in Foundry VTT:

- **104 "something inside" dice sets**: blinking eyes (round, cat/dragon slit, goat), clusters of eyes,
  moons with phases, ringed planets, suns, eclipses, beating hearts, crystal clusters, a tiny spinning d20,
  a spinning ring, and floating or orbiting silhouettes (wolves, owls, ravens, cats, dragons, jellyfish,
  axolotls, roses, swords, crowns, potions, skulls, ghosts...) suspended in animated liquid
- **Nat 20 / nat 1 reactions**: the die itself flares gold (eyes open wide, hearts race) or turns blood red
  and flickers (eyes squeeze shut), plus four burst effects around the die: Radiant Starburst, Arcane Sigil,
  Doom Smoke and Cursed Cracks
- **Swappable crit faces**: every set has themed icons on its 20 and 1 (a wolf set shows a howling wolf,
  the dragon's eye shows a dragon and a broken sword...), or pick one style for all of them
- **Flip the Bird**: a middle finger taunting inside the die that spins into a thumbs up on a nat 20 and
  doubles down into two fingers on a nat 1. Any silhouette set can do this: set *Nat 20 / Nat 1: silhouette
  turns into* and *Silhouette motion* in the set's gear menu
- **68 burst effects and 45 dice trails, mix and match with ANY dice**: Configure Settings → Arcane Dice Forge →
  *My dice trail*, *My nat 20 effect*, *My nat 1 effect*, *My landing effect*. Everyone at the table sees your
  picks. Effects include Fireworks, Explosion, Meteor Impact, Heart Explosion, Coin Shower, Supernova, Portal,
  Hellfire, Black Hole, Blood Splatter...; trails include Flame, Comet Tail, Rainbow Ribbon, Hearts, Bats,
  Ghosts, Snowflakes, Lightning, Gold Coins, Paw Prints... The effects are also available as Dice So Nice
  special effects for custom triggers.
- **26 bundled fonts** (gothic, creepy, celestial, whimsical)

- **120 themes**: gems and crystal, dragonscale and creatures, gothic, metals, stone and wood, arcane tech, candy and whimsy, seasons, elemental
- **32 animated Liquid Core dice sets**: swirling, glowing cores inside the dice in 8 patterns (swirl, galaxy, lava lamp, storm, flame, aurora, bubbles, vortex), each adjustable by every player
- **10 glowing-face dice sets**: Molten Core, Arcane Circle, Abyssal Bloom, Starforged, Fractured Prism, Cinderplate, Frostvein, Necrotic Sigil, Circuit Core, Bloodvein
- **Live FX sliders**: animation speed, glow strength and a breathing glow pulse, with no reload needed
- **Oversized dice**: a size slider per die type, for a giant d20 and the like
- **Fate Marks**: † on a 1 and ☀ on the highest face, with any theme

![Flip the Bird](previews/flip-the-bird.gif)

![Things inside the dice](previews/inclusions.gif)

![Eyes & Horrors](previews/inclusions-eyes.png)
![Celestial](previews/inclusions-sky.png)
![Creatures](previews/inclusions-beasts.png)
![Relics & Nature](previews/inclusions-relics.png)

![Liquid cores](previews/liquid-cores.gif)

![All 32 liquid cores](previews/liquid-cores-all.png)

## Install
In Foundry: **Add-on Modules → Install Module**, paste this manifest URL and click Install:

```
https://github.com/codyjgreen/arcane-dice-forge/releases/latest/download/module.json
```

Then enable **Arcane Dice Forge** in your world (Dice So Nice! must be enabled too).

## Use
**Game Settings → Dice So Nice! → 3D Dice Settings → Appearance**
- **Theme** list: look for the categories starting with "Arcane Dice Forge". They work with any dice system.
- **Dice System** list, groups "Arcane Dice Forge: Eyes & Horrors / Celestial / Creatures / Relics & Nature"
  (things inside), "Liquid Cores", "Glowing Faces" and "Arcane Dice Forge":
  - **Liquid Core: …**: animated cores. Click the gear next to the system to change pattern
    (swirl, galaxy, lava lamp, storm, flame, aurora, bubbles, vortex), 3 colors, speed, size, thickness and glow.
  - Glowing faces: Molten Core, Arcane Circle, Abyssal Bloom, Starforged, Fractured Prism, Cinderplate,
    Frostvein, Necrotic Sigil, Circuit Core, Bloodvein.
  - **Resizable Standard**: normal dice using any theme, at the sizes you set.
  - **Fate Marks**: crit/fumble symbols with any theme.

**Nat 20 / nat 1:**
- *Burst effects*: new players get Radiant Starburst on a 20 and Doom Smoke on a 1 automatically. Anyone can
  change them (or add Arcane Sigil / Cursed Cracks) in **Dice So Nice → Special Effects**: pick die type d20,
  result 20 or 1, and an "Arcane Dice Forge: …" effect. Players who had already saved their special-effect
  settings need to add these lines themselves.
- *The die reacting*: Configure Settings → Arcane Dice Forge → "Nat 20 / nat 1: dice react" (on by default).
- *Crit faces*: Configure Settings → Arcane Dice Forge → "Nat 20 / nat 1 faces": each set's own icons, plain
  numbers, ☀/†, crown/skull, trophy/broken skull, d20 icons, laurel/cracked glass, star/tear or dragon/broken sword.

**Changing what's inside a die:** click the gear next to any liquid dice set. Besides the core pattern and
colours you can swap the object (eye, moon, planet, sun, heart, crystals, d20, ring, eclipse, silhouette,
orbiting silhouettes), choose any of the 94 silhouettes, the eye's pupil shape, its colours, size and glow.

**Animation speed and glow (live):** Game Settings → Configure Settings → Arcane Dice Forge.
These are per-player and apply the moment you click Save, even on dice already on screen:
- *Liquid core: animation speed*, 0-300% (0 freezes the swirl)
- *Liquid core: glow*, 0-200% (turn it down if numbers are hard to read)
- *Glowing faces: glow*, 0-250%
- *Glow pulse: strength / speed*: makes every glowing die breathe in and out

Each Liquid Core set's gear menu also has its own speed, glow, colors and pattern for fine-tuning.

**Oversized dice:** Game Settings → Configure Settings → Arcane Dice Forge, then set a size multiplier
per die type (e.g. d20 = 1.6). This is world-wide and needs a reload.

**Glow and animation:** turn on **Glow** and **Bump mapping** in Dice So Nice's graphics settings
(on by default with Foundry's performance mode on High or Maximum).

![Themes](previews/forge-themes.png)

## Releasing a new version (maintainers)
1. Commit your changes.
2. `git tag v3.1.0 && git push origin main --tags`
3. GitHub Actions builds `module.zip` and `module.json` and publishes the release. Every server with
   the module installed sees the update in Foundry's "Check for updates".

## Making your own
- New liquid-core set: add one line to `scripts/liquid-sets.js`, or to `scripts/inclusion-sets.js` for one with something inside.
- New silhouettes: add game-icons.net SVG names to the list and run `node tools/build_icons.mjs <svg-dir> .`
- New theme: add an entry to `scripts/themes-forge.js` (or `COLORSETS` in `scripts/main.js`).
- New textures: edit and run `python3 tools/generate_textures.py` (needs numpy, scipy, pillow).

## License
Code and generated textures: MIT (see `LICENSE`). Fonts: SIL OFL 1.1. See `CREDITS.md`.
