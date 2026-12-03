# Arcane Dice Forge

**A huge add-on for [Dice So Nice!](https://foundryvtt.com/packages/dice-so-nice) in Foundry VTT.**
Animated liquid-core dice with things floating inside them, 68 burst effects, 45 dice trails, nat 20 / nat 1
reactions, swappable crit faces and 120 themes, and you can mix any of it with any dice.

![Things inside the dice](media/dice-eyes.gif)

| | |
|---|---|
| **147 animated dice sets** | 104 with something floating inside (blinking eyes, moons, planets, wolves, owls, roses, swords...), 32 swirling liquid cores, 10 glowing-face sets, Flip the Bird |
| **68 burst effects** | Fireworks, Explosion, Meteor Impact, Heart Explosion, Coin Shower, Supernova, Portal, Hellfire, Black Hole... |
| **45 dice trails** | Flame, Comet Tail, Rainbow Ribbon, Hearts, Bats, Ghosts, Snowflakes, Gold Coins, Paw Prints... |
| **Mix and match** | Any dice + any trail + any nat 20 / nat 1 / landing effect, picked per player |
| **Nat 20 / nat 1** | The die itself reacts, a burst plays around it, and the 20 and 1 faces show themed icons |
| **120 themes** | Gems, dragonscale, gothic, metals, wood, arcane tech, candy, seasons, elements |
| **Quality of life** | Live sliders for animation speed and glow, a trail density slider, oversized dice, 26 bundled fonts |

---

## Contents
1. [Install](#1-install)
2. [Quick start (2 minutes)](#2-quick-start-2-minutes)
3. [Choosing your dice](#3-choosing-your-dice)
4. [Effects and trails (any dice)](#4-effects-and-trails-work-with-any-dice)
5. [Nat 20 / nat 1](#5-nat-20--nat-1)
6. [Customising a dice set](#6-customising-a-dice-set-the-gear-menu)
7. [All settings explained](#7-all-settings-explained)
8. [For GMs and macro writers](#8-for-gms-and-macro-writers)
9. [Performance tips](#9-performance-tips)
10. [Troubleshooting](#10-troubleshooting)
11. [Gallery](#11-gallery)
12. [Making your own / contributing](#12-making-your-own)
13. [Credits & licence](#13-credits--licence)

---

## 1. Install

**Requirements:** Foundry VTT v13 or v14, and **Dice So Nice!** installed and enabled (6.x recommended).

1. In Foundry's setup screen go to **Add-on Modules → Install Module**.
2. Paste this into **Manifest URL** at the bottom and click **Install**:
   ```
   https://github.com/codyjgreen/arcane-dice-forge/releases/latest/download/module.json
   ```
3. Launch your world, open **Game Settings → Manage Modules**, tick **Arcane Dice Forge** (and Dice So Nice!) and save.

Updates appear in Foundry's normal **Check for Updates** button on the Add-on Modules tab.

## 2. Quick start (2 minutes)

1. **Pick your dice:** *Game Settings → Dice So Nice! → 3D Dice Settings → Appearance*.
   In **Dice System** choose something from an *Arcane Dice Forge* group, e.g.
   *Arcane Dice Forge: Eyes & Horrors → Floating Dragon's Eye*. Click **Save**.
2. **Pick your trail and crit effects:** *Game Settings → Configure Settings → Arcane Dice Forge*:
   - **My dice trail**: e.g. *Flame*
   - **My nat 20 effect**: e.g. *Fireworks* (default: *Radiant Starburst*)
   - **My nat 1 effect**: e.g. *Skull Burst* (default: *Doom Smoke*)
3. Roll a d20 (`/r 1d20` in chat). That's it. Everyone at the table sees your dice, trail and effects.

> **Glow tip:** the glow looks best with Dice So Nice's graphics quality on *High* (Dice So Nice settings →
> Graphics), or with Foundry's *Performance Mode* on High/Maximum.

## 3. Choosing your dice

Everything is in **Dice So Nice! → 3D Dice Settings → Appearance**. There are two kinds of things to pick:

### Dice systems (the animated stuff)
Open the **Dice System** dropdown. Our systems are grouped:

| Group | What it is |
|---|---|
| **Arcane Dice Forge: Eyes & Horrors** (22) | Blinking eyes (round, cat/dragon slit, goat pupil), beholder eye-clusters, ghosts, skulls, a beating heart, bats |
| **Arcane Dice Forge: Celestial** (17) | Moons with phases, ringed planets, suns, eclipses, comets, a spinning cosmic d20 |
| **Arcane Dice Forge: Creatures** (29) | Howling wolf, owls, raven, cat, fox, dragon, jellyfish, axolotl, bees, butterflies, kraken... |
| **Arcane Dice Forge: Relics & Nature** (36) | Roses, tree of life, mushrooms, crystals, sword, crown, ring, potion, grimoire, hourglass, a d20 inside a d20... |
| **Arcane Dice Forge: Just for Fun** (1) | *Flip the Bird*: a taunting middle finger; thumbs-up on a nat 20, double-down on a nat 1 |
| **Arcane Dice Forge: Liquid Cores** (32) | Animated swirling cores: galaxy, lava lamp, storm, aurora, bubbles, vortex, flame... |
| **Arcane Dice Forge: Glowing Faces** (10) | Faces with glowing cracks, runes, circuits or veins (Molten Core, Cinderplate, Frostvein...) |
| **Arcane Dice Forge** | *Resizable Standard* (normal dice that obey the size sliders) and *Fate Marks* (☀ on 20, † on 1) |

You can set a different system per die type (d4, d6, d20...) using the tabs at the top of the Appearance page.

### Themes (colours and textures)
The **Theme** dropdown has 120 *Arcane Dice Forge* themes (gems, dragonscale, gothic, wood, candy, seasons...).
Themes work with Dice So Nice's normal dice, *Resizable Standard* and *Fate Marks*.
(Liquid-core and glowing systems bring their own look, so they ignore the theme.)

## 4. Effects and trails (work with ANY dice)

Your effects and trail are chosen **separately from your dice**, so a galaxy die can have an explosion effect and
a hearts trail. Set them in **Game Settings → Configure Settings → Arcane Dice Forge**:

| Setting | What it does |
|---|---|
| **My dice trail** | Particles that follow each of your dice across the table |
| **My nat 20 effect** | Plays around a d20 that lands on a natural 20 |
| **My nat 1 effect** | Plays around a d20 that lands on a natural 1 |
| **My landing effect (every other die)** | Plays around every other die when it lands. Fun, but busy with big rolls |
| **Show other players' trails and effects** | Turn off to only see your own |
| **Trail density** | Fewer/more trail particles (10-300%) |

Your choices are saved to your Foundry user, so **everyone at the table sees them on your rolls** while each player
keeps their own. Previews of every effect and trail are in the [Gallery](#11-gallery).

**Also as Dice So Nice special effects:** all 68 effects are registered in *Dice So Nice → Special Effects* as
"Arcane Dice Forge: ...". Use that if you want different triggers (e.g. *max on a d8*, or a formula).

## 5. Nat 20 / nat 1

Three things happen on a natural 20 or 1 on a **d20**, and you can control each:

1. **A burst effect** around the die: *My nat 20 effect* / *My nat 1 effect* (see above). Any dice.
2. **The die itself reacts** (Arcane Dice Forge systems only): on a 20 the core flares gold, eyes open wide,
   hearts race and silhouettes can transform; on a 1 it turns blood red and flickers and eyes squeeze shut.
   Toggle: *Configure Settings → Nat 20 / nat 1: dice react*.
3. **Crit faces**: the 20 and 1 faces show icons instead of numbers. Each set has themed icons (a wolf set shows
   a howling wolf / wolf head, the dragon's eye shows a dragon / broken sword...). To use one style everywhere:
   *Configure Settings → Nat 20 / nat 1 faces*: plain numbers, ☀ / †, crown / skull, trophy / broken skull,
   d20 icons, laurel / cracked glass, star / tear or dragon / broken sword. (Needs a reload.)

![Nat 20 / nat 1 reactions](media/dice-crit.gif)

## 6. Customising a dice set (the gear menu)

Every liquid-core / inclusion set has a **gear icon** next to the Dice System dropdown. Everything there is per
player and per die type:

| Option | |
|---|---|
| Core pattern | swirl, galaxy, lava lamp, storm, flame, aurora, bubbles, vortex |
| Core colours | deep / main / highlight |
| Swirl speed, core size, core thickness, core glow | sliders |
| Object | none, blinking eye, cluster of eyes, moon, ringed planet, sun, heart, crystals, tiny d20, ring, eclipse, floating silhouette, orbiting silhouettes |
| Silhouette | any of 120+ icons (wolf, owl, rose, sword, skull, ghost, jellyfish...) |
| Eye pupil | round, slit (cat / dragon), horizontal (goat) |
| Object colours, size, glow | |
| Silhouette motion | gentle float, or *taunt* (wag, pump and jab) |
| Nat 20 / Nat 1: silhouette turns into | e.g. a wolf that becomes a crown on a 20 and two skulls on a 1 |

So the 147 sets are really starting points: you can put an eye in a lava lamp, or orbiting bats in a galaxy.

## 7. All settings explained

*Game Settings → Configure Settings → Arcane Dice Forge*

**Per player (each person sets their own):**

| Setting | Default | Notes |
|---|---|---|
| My dice trail | None | see section 4 |
| My nat 20 effect | Radiant Starburst | |
| My nat 1 effect | Doom Smoke | |
| My landing effect | None | |
| Show other players' trails and effects | On | |
| Trail density | 100 | 10-300 |
| Nat 20 / nat 1: dice react | On | |
| Liquid core: animation speed | 100 | 0 = frozen. Applies instantly |
| Liquid core: glow | 100 | lower it if numbers are hard to read |
| Glowing faces: glow | 100 | for the Glowing Faces systems |
| Glow pulse: strength / speed | 0 / 100 | makes all glowing dice breathe |
| Nat 20 / nat 1 faces | Each set's own | needs a reload |

**World (GM only):** *d2 ... d100 size*: size multiplier per die type (0.6x-3x) for every Arcane Dice Forge
system, e.g. **d20 = 1.6** for a chunky d20. Use *Resizable Standard* to get oversized dice with any theme.
Needs a reload.

## 8. For GMs and macro writers

Force a trail or an effect on specific dice of a roll (any dice system), e.g. a boss attack:

```js
const roll = await new Roll("1d20 + 7").evaluate();
roll.dice[0].options.adfTrail = "hellfire";        // trail id
roll.dice[0].options.adfEffect = "ADFExplosion";   // effect id, plays when the die lands
roll.toMessage({ flavor: "The dragon strikes!" });
```

- **Trail ids:** `sparkle, glitter, rainbow, comet, fire, blueflame, hellfire, embers, smoke, shadow, void, lightning,
  plasma, neonpink, neoncyan, holy, galaxy, fairy, hearts, stars, rainbowstars, music, bubbles, snow, frost, leaves,
  greenleaves, petals, flowers, butterflies, bats, ghosts, skulls, toxic, blood, coins, gems, paws, footprints,
  clovers, candy, feathers, ink, lava, pumpkins`
- **Effect ids:** all start with `ADF`, e.g. `ADFStarburst, ADFFireworks, ADFExplosion, ADFMeteor, ADFHeartBurst,
  ADFCoinShower, ADFSupernova, ADFPortal, ADFHellfire, ADFBlackHole, ADFSkullBurst, ADFDoomSmoke`.
  The full list is in [`scripts/effects.js`](scripts/effects.js) or in Dice So Nice's Special Effects dropdown.

Show a specific dice set for one roll (Dice So Nice's own appearance override):
```js
roll.dice[0].options.appearance = { system: "cgd-liquid-dragonseye" };
```
System ids: `cgd-liquid-<set>` for liquid / inclusion sets, `cgd-<name>` for glowing faces, `cgd-standard`,
`cgd-fatemarks`.

## 9. Performance tips

Tested live on Foundry v14 (build 370) + Dice So Nice 6.4.5 in Chrome (RTX 3080 Ti): every one of the 149 dice
systems rolled with nat 20s and nat 1s, and all 68 effects and 45 trails were played in mixed combinations.
Typical frame time during a roll: **16.7 ms (60 fps)**, with 95% of frames at or under 17 ms, and no console errors.

- The **first time** a new dice set appears in a session, Dice So Nice paints its faces (~0.2-0.3 s hitch, the same
  as any Dice So Nice set). After that it is cached. Your own configured dice are preloaded when the world loads.
- On a slower computer: lower **Trail density**, set **Liquid core: animation speed** to 0 (frozen cores are almost
  free), or turn off *Show other players' trails and effects*.
- Big rolls (10d6+) with a **landing effect** play one effect per die: keep *My landing effect* on *None* if that's
  too much.
- Dice So Nice's own *Graphics quality* setting matters most: *Medium* is much cheaper than *High*, but disables glow.

## 10. Troubleshooting

| Problem | Fix |
|---|---|
| No glow, cores look flat | Dice So Nice → Graphics: quality *High* (glow + bump mapping on) |
| My nat 20 effect plays twice | You also have a Dice So Nice Special Effects line for the same thing: delete one of them |
| An effect plays on *every* d20 | Check Dice So Nice → Special Effects for a line with no result set |
| I don't see my trail | *My dice trail* is set per player; also check *Trail density* isn't 10 |
| Others don't see my effects | They may have *Show other players' trails and effects* off |
| Crit faces didn't change | *Nat 20 / nat 1 faces* needs a page reload (F5) |
| Oversized dice didn't change | Only Arcane Dice Forge systems are resized; use *Resizable Standard*. Reload after changing |
| Numbers hard to read | Lower *Liquid core: glow*, or the set's *Core glow* / *Object glow* in its gear menu |

Still stuck? [Open an issue](https://github.com/codyjgreen/arcane-dice-forge/issues) with your Foundry and Dice So
Nice versions and the browser console log (F12).

## 11. Gallery

All animations below are recorded from the module's own shaders.

**Dice sets**

![Eyes & Horrors](media/dice-eyes.gif)
![Celestial](media/dice-sky.gif)
![Creatures](media/dice-beasts.gif)
![Relics & Nature](media/dice-relics.gif)
![Liquid Cores](media/dice-liquid.gif)
![Flip the Bird](previews/flip-the-bird.gif)

**Burst effects** (all 68)

![Effects 1](media/effects-1.gif)
![Effects 2](media/effects-2.gif)
![Effects 3](media/effects-3.gif)
![Effects 4](media/effects-4.gif)
![Effects 5](media/effects-5.gif)
![Effects 6](media/effects-6.gif)

**Dice trails** (all 45)

![Trails 1](media/trails-1.gif)
![Trails 2](media/trails-2.gif)
![Trails 3](media/trails-3.gif)
![Trails 4](media/trails-4.gif)

**Live in Foundry** (recorded on a real table: six dice, each with its own set, trail and landing effect;
[full-quality MP4](media/live-table.mp4))

![Live table](media/live-table.gif)

**Themes and glowing faces**

![Themes](previews/forge-themes.png)
![Glowing face textures](previews/textures.png)

## 12. Making your own

- New liquid-core set: one line in [`scripts/liquid-sets.js`](scripts/liquid-sets.js), or in
  [`scripts/inclusion-sets.js`](scripts/inclusion-sets.js) for one with something inside.
- New theme: [`scripts/themes-forge.js`](scripts/themes-forge.js). New effect: [`scripts/effects.js`](scripts/effects.js).
  New trail: [`scripts/trails.js`](scripts/trails.js). Effects and trails are short recipes for the shared particle
  engine in [`scripts/fx-engine.js`](scripts/fx-engine.js).
- Textures: `python3 tools/generate_textures.py` (numpy, scipy, pillow). Icons: `node tools/build_icons.mjs <svg-dir> .`

**Releasing:** commit, then `git tag vX.Y.Z && git push origin main --tags`. GitHub Actions builds `module.zip` +
`module.json` and publishes the release; Foundry servers see the update automatically.

## 13. Credits & licence

Code and generated textures: MIT. Fonts: SIL OFL 1.1. Icons: game-icons.net, CC BY 3.0 (authors in
[CREDITS.md](CREDITS.md)). Looks inspired by community Dice So Nice packs and real resin dice makers; no assets
were copied. See [CREDITS.md](CREDITS.md).
