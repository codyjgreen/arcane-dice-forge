# Arcane Dice Forge

**A huge add-on for [Dice So Nice!](https://foundryvtt.com/packages/dice-so-nice) in Foundry VTT.**
Animated liquid-core dice with things floating inside them, 75 burst effects, 46 dice trails, 17 original sounds,
nat 20 / nat 1 reactions, swappable crit faces and 120 themes — browse and preview all of it from one window, and
mix any of it with any dice.

![Things inside the dice](media/dice-eyes.gif)

| | |
|---|---|
| **153 animated dice sets** | 104 with something floating inside (blinking eyes, moons, planets, wolves, owls, roses, swords...), 32 swirling liquid cores, 10 glowing-face sets, 7 Flip the Bird looks |
| **75 burst effects, 46 trails, 17 sounds** | Fireworks, Explosion, Supernova, Hellfire, Black Hole, Light Pillar, Thunderbolt, Critical!... Flame, Hearts, Bats, Ghosts, Gold Coins... chimes, fanfares, thunder, a sad trombone... |
| **Dice Forge window** | Browse and preview every dice set, trail, effect and sound; ~30 one-click combos; `/forge` or Shift+Alt+F |
| **Mix and match** | Any dice + any trail + any nat 20 / nat 1 / landing effect + sound, picked per player, per character, or forced table-wide by the GM |
| **Nat 20 / nat 1** | The die itself reacts, a burst plays around it, themed crit faces, streak reactions, and (dnd5e) real crit ranges + death saves |
| **120 themes, seasonal surprises** | Gems, dragonscale, gothic, metals, wood, arcane tech, candy, seasons, elements; automatic Halloween/winter/Valentine's/etc. looks |
| **Quality of life** | Auto performance throttling, dice preloading, reduced-motion and high-contrast accessibility settings, 26 bundled fonts |

---

## Contents
1. [Install](#1-install)
2. [Quick start (2 minutes)](#2-quick-start-2-minutes)
3. [Choosing your dice](#3-choosing-your-dice)
4. [Effects and trails (any dice)](#4-effects-and-trails-work-with-any-dice)
5. [The Dice Forge window: combos, sounds and streaks](#5-the-dice-forge-window-combos-sounds-and-streaks)
6. [Nat 20 / nat 1](#6-nat-20--nat-1)
7. [Customising a dice set](#7-customising-a-dice-set-the-gear-menu)
8. [Character dice, GM spectacle and system-aware triggers](#8-character-dice-gm-spectacle-and-system-aware-triggers)
9. [All settings explained](#9-all-settings-explained)
10. [For GMs and macro writers](#10-for-gms-and-macro-writers)
11. [Performance, accessibility and seasonal surprises](#11-performance-accessibility-and-seasonal-surprises)
12. [Troubleshooting](#12-troubleshooting)
13. [Gallery](#13-gallery)
14. [Making your own / contributing](#14-making-your-own)
15. [Credits & licence](#15-credits--licence)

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

**The fast way:** type `/forge` in chat (or press **Shift+Alt+F**), open the **Combos** tab, click ▶ on a few to
preview them, then **Use** on one you like. Done — skip to step 3.

**The manual way:**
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
| **Arcane Dice Forge: Just for Fun** (7) | *Flip the Bird*: a taunting middle finger with a cleaner redrawn silhouette; thumbs-up on a nat 20, a second finger on a nat 1. 7 looks - molten, cosmic, toxic, frost, gilded, shadow and the classic |
| **Arcane Dice Forge: Liquid Cores** (32) | Animated swirling cores: galaxy, lava lamp, storm, aurora, bubbles, vortex, flame... |
| **Arcane Dice Forge: Glowing Faces** (10) | Faces with glowing cracks, runes, circuits or veins (Molten Core, Cinderplate, Frostvein...) |
| **Arcane Dice Forge** | *Resizable Standard* (normal dice that obey the size sliders) and *Fate Marks* (☀ on 20, † on 1) |

You can set a different system per die type (d4, d6, d20...) using the tabs at the top of the Appearance page.

### Themes (colours and textures)
The **Theme** dropdown has 120 *Arcane Dice Forge* themes (gems, dragonscale, gothic, wood, candy, seasons...).
Themes work with Dice So Nice's normal dice, *Resizable Standard* and *Fate Marks*.
(Liquid-core and glowing systems bring their own look, so they ignore the theme.)

**How the liquid dice look.** The cores are lit from the sky and stay level with gravity, so flames and
bubbles rise toward the top of the screen however the die lies. Ribbons fold and stretch like a thick
liquid, and the core has a surface (a meniscus and two highlights) and real depth. What floats inside is
shaded as a charm of coloured glass instead of a flat silhouette, and the rising bubbles are proper spheres
with a rim and a glint. The numbers sit on a dark plate, effect particles keep off the resting die's faces,
and when an effect lights the die up it does so with a rim around the silhouette that leaves the digits alone.

**How the glowing faces and themes look.** On the glowing-face sets the cracks, circles and circuits are carved
into the face and lit from within (a hot core, a soft halo, a shadowed lip), and every glowing face has a
dimmer pool in the middle so the number stays readable. The flattest theme textures were redone with depth:
the circuit board has chips, pads and vias, the sunburst is engraved and lit from one side, the waves have
foam and darker troughs, the lightning has a white-hot core and the glow of its cloud, the sparks are embers
with heads and tails, and the candy stripes are glossy with a seam.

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

**Also as Dice So Nice special effects:** all 75 effects are registered in *Dice So Nice → Special Effects* as
"Arcane Dice Forge: ...". Use that if you want different triggers (e.g. *max on a d8*, or a formula).

Those Dice So Nice lines are separate from the settings above, and both play if you use both. If an effect
shows up on every roll when you chose none for landings, look in *Dice So Nice → Settings → Special Effects*
for a line that plays an "Arcane Dice Forge: ..." effect on every d20 result and remove it (or narrow it to
the results you want).

## 5. The Dice Forge window: combos, sounds and streaks

Picking a dice set, trail, effects and sounds one setting at a time works, but it's slower than it needs to be.
Open **Arcane Dice Forge → Dice Forge window** from Configure Settings (or type `/forge` in chat, or press
**Shift+Alt+F**) for a browser with live previews.

Every dice set, trail and effect has a thumbnail drawn from its own recipe — the set's colours and whatever
floats inside it, the effect's ground and particles, the trail's particles — so you can browse by eye. **Effects**
has mood filters (Triumph, Disaster, Fire, Storm...) and **Dice sets** has group filters; both combine with the
search box. The tabs work with the arrow keys, and the list keeps its place when you apply something.

| Tab | What it's for |
|---|---|
| **Combos** | ~30 ready-made looks (dice + trail + nat 20 / nat 1 effects + sounds that go together), e.g. *Dragonfire*, *Beholder's Lair*, *Pirate's Luck*. Click the ▶ to preview, **Use** to apply to yourself |
| **Dice sets** | Every Arcane Dice Forge system, with a one-click override that doesn't require going into Dice So Nice's own settings |
| **Trails** | Preview and pick your trail |
| **Effects** | Preview and assign an effect to nat 20, nat 1 or landing |
| **Sounds** | 17 original sounds (chimes, fanfares, a sad trombone, thunder, a war drum...), previewable and assignable the same way |
| **GM** | Spectacle mode, forcing an effect/trail on everyone, and a reminder of where character dice live (see below) |

**Sounds:** nat 20 / nat 1 / landing can each play a sound, independent of the burst effect. They're synthesized
specifically for this module (license-free), respect secret-roll muting the same way Dice So Nice's own sounds do,
and have their own volume slider on top of Foundry's interface volume (*Configure Settings → Sound volume*).
One control decides when they play: **Play sounds for** (at the top of the Forge window's Sounds tab, or
*Configure Settings → Play sounds for*): *Every roll*, *Nat 20 and nat 1 only*, *Nat 20 only*, *Nat 1 only* or
*Off*. *Off* is the same as unticking *Configure Settings → Play Arcane Dice Forge sounds*. It applies to your
browser, whoever is rolling.

Every effect has a sound that goes with it: picking an effect in the Effects tab picks that sound too (change it
in the Sounds tab). The heavier effects also jolt the dice overlay and light the die up in the effect's colour
while it plays, and a nat 20 / nat 1 pulses the edge of the screen gold / red (*Configure Settings → Nat 20 /
nat 1: screen glow*; never with reduced motion on). Landing sounds vary a little in volume so several dice
landing together don't sound like one machine. (Pitch is left alone: Foundry plays sounds through a path that
doesn't expose a safe way to change it.)

**Favorites:** star a combo in the Combos tab to pin it to the top of the list, so your go-tos are always first.

**Sharing a look:** every Forge window shows a short **look code** for whatever's currently set (your own look,
or a character's), with a **Copy code** button. Paste a code into the box next to it and click **Import** to
apply someone else's look — to yourself, to a character, or on a different world entirely. The code only encodes
your dice/trail/effect/sound choices, nothing personal.

**Streak reactions:** turned on by default (*Configure Settings → Streak reactions*). Two rolls in a row with
a natural 20 adds a Supernova and a fanfare on top of whatever your nat 20 effect already is; three rolls in a
row where every d20 came up 5 or less gets a little Sad Rain and a sad trombone, then resets. Rolls are counted
per roll, not per die, so a 2d20 with two 20s is one good roll.

**Seasonal surprises:** also on by default. Around Halloween, the winter holidays, New Year's, Valentine's, St
Patrick's and Friday the 13th, anyone who left their trail and nat 20/1 effects on the defaults gets a matching
seasonal look for the day automatically (nobody who picked their own look is overridden). Turn it off per-player
with *Configure Settings → Seasonal surprises*.

## 6. Nat 20 / nat 1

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

## 7. Customising a dice set (the gear menu)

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

So the 153 sets are really starting points: you can put an eye in a lava lamp, or orbiting bats in a galaxy.

## 8. Character dice, GM spectacle and system-aware triggers

**Character dice:** open any actor's (or NPC's) sheet and click **Dice Forge** in its header. Anything you set
there — dice, trail, nat 20/1 effects, sounds — is used whenever *that character* rolls, no matter who's holding
the mouse, and overrides the player's own picks for that roll. Handy for a boss that should always roll fire dice,
or a PC whose player wants a signature look tied to their sheet instead of their account.

**GM spectacle mode** (*Dice Forge → GM tab*, applies to the whole table instantly):
- **Calm** – no trails, effects or sounds for anyone. For a quiet roleplay scene.
- **Normal** – everything works as configured.
- **Epic** – trail density is doubled and every die gets a landing effect, even if the roller didn't set one.

**Force for everyone:** also in the GM tab, pick a trail or effect that overrides every player's own choice until
cleared. Useful for a one-off table-wide moment (a thunderclap on every roll during a storm) without asking
everyone to change their settings.

**Smart triggers** (*Configure Settings → Smart triggers (D&D 5e / PF2e)*, on by default):
- **D&D 5e** (tested live): nat 20/1 effects use the roll's *actual* crit range, so a Champion fighter's 19-20
  crit range or Lucky feat adjustments are respected rather than always assuming 20. Death saving throws get
  their own reaction: a success rolls your nat 20 look (Holy Halo + an angelic choir by default), a failure
  rolls your nat 1 look (Rest in Peace + a gong).
- **PF2e** (**not tested against a real PF2e table** — this is written from PF2e's documented chat-message
  shape, not verified live): uses the check's actual degree of success instead of the raw die, so a +12 check
  that crits on a 15 still celebrates. If your crits don't trigger right, that's the part to report.

**Finishing blow reaction** (*Configure Settings → GM: finishing blow reaction*, off by default): when a
creature's HP drops to 0 during an active combat, flashes a burst directly on its token on the map (not a dice
effect — a separate, simpler flash drawn straight onto the canvas) and plays a sound, for everyone. It's off by
default because it's a visible tell that something just went down; turn it on with *GM: finishing blow sound* to
pick the sound.

## 9. All settings explained

*Game Settings → Configure Settings → Arcane Dice Forge*

**Per player (each person sets their own):**

| Setting | Default | Notes |
|---|---|---|
| My dice set (override) | Use my Dice So Nice settings | set from the Dice Forge window; a character's own dice (section 8) win over this |
| My dice trail | None | see section 4 |
| My nat 20 effect | Radiant Starburst | |
| My nat 1 effect | Doom Smoke | |
| My landing effect | None | |
| My nat 20 / nat 1 / landing sound | Crystal Chime / Doom Thud / None | see section 5 |
| Play Arcane Dice Forge sounds | On | turns all of the above sounds on/off at once |
| Play sounds for | Every roll | Every roll / Nat 20 and nat 1 only / Nat 20 only / Nat 1 only / Off; see section 5 |
| Sound volume | 100 | 0-200, on top of Foundry's interface volume; see section 5 |
| Seasonal surprises | On | see section 5 |
| Streak reactions | On | see section 5 |
| Nat 20 / nat 1: screen glow | On | gold / red pulse at the screen edge; never with reduced motion |
| Show other players' trails and effects | On | |
| Trail density | 100 | 10-300 |
| Performance | Auto | Auto halves trail density and coarsens the liquid cores a notch if your computer falls behind; see section 11 |
| Nat 20 / nat 1: dice react | On | |
| Liquid core: animation speed | 100 | 0 = frozen. Applies instantly |
| Liquid core: glow | 100 | lower it if numbers are hard to read |
| Liquid core: quality | Auto | Auto follows Dice So Nice's image quality; Low / Medium / High sample the core more or less finely. Applies instantly |
| Glowing faces: glow | 100 | for the Glowing Faces systems |
| Glow pulse: strength / speed | 0 / 100 | makes all glowing dice breathe |
| Accessibility: reduced motion | Off | slows every animation and stops the glow pulse, without losing your own speed settings |
| Accessibility: high-contrast numbers | Off | dims the glow around numbers more strongly |
| Nat 20 / nat 1 faces | Each set's own | needs a reload |

**World (GM only):**
- *d2 ... d100 size*: size multiplier per die type (0.6x-3x) for every Arcane Dice Forge system, e.g. **d20 = 1.6**
  for a chunky d20. Use *Resizable Standard* to get oversized dice with any theme. Needs a reload.
- *GM: spectacle mode*, *GM: force a landing effect / trail for everyone*, *Smart triggers (D&D 5e / PF2e)*,
  *GM: finishing blow reaction / sound* — see section 8.

## 10. For GMs and macro writers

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

**Module API** (`game.modules.get("arcane-dice-forge").api`), for macros and other modules:

```js
const adf = game.modules.get("arcane-dice-forge").api;
adf.openForge();                                  // open the Dice Forge window for yourself
adf.openForge({ actor: someActor });              // ...for a specific character/NPC
adf.applyCombo("dragonfire");                     // apply a combo to yourself
adf.applyCombo("dragonfire", someActor);          // ...or to a character
adf.setCharacterLook(someActor, { system: "cgd-liquid-howlingwolf", trail: "galaxy" });
adf.getCharacterLook(someActor);                  // read it back, or null
adf.setSpectacle("epic");                         // "calm" | "normal" | "epic", whole table
adf.forceEffect("ADFExplosion"); adf.forceTrail("hellfire");  // "none" clears either
adf.preview({ system: "cgd-liquid-galaxy", trail: "fire", effect: "ADFExplosion", results: [20] }); // private preview roll
console.log(adf.combos);                          // the full combo list ({ name, system, trail, fx20, fx1, ... })
const code = adf.exportLook();                    // your own look as a short code; pass an actor to export theirs
adf.importLook(code);                             // apply a code to yourself; pass an actor as a 2nd argument for theirs
```

## 11. Performance, accessibility and seasonal surprises

Tested live on Foundry v14 (build 370) + Dice So Nice 6.4.5 in Chrome (RTX 3080 Ti): every one of the 149 dice
systems rolled with nat 20s and nat 1s, and all 68 effects (75 since v7.5.0) and 45 trails were played (46 since v7.4.0) in mixed combinations.
Typical frame time during a roll: **16.7 ms (60 fps)**, with 95% of frames at or under 17 ms, and no console errors.

v7.3.0 was checked again on the same Foundry build and Dice So Nice version in Chrome (RTX 5090): liquid
cores at every quality level, effects, trails, a ten-die roll with landing effects and the Forge window, with
no console errors. A ten-die roll with a trail and an effect on every die held the display's full rate (about
6.5 ms per frame on a 154 Hz screen, no frame over 25 ms).

v7.4.0 was checked on the same setup: the redesigned Forge window (thumbnails, filters, the favourite star), liquid
cores with the new lighting, the smoke sprite, the Sparks trail and the redone face textures, with no console errors.

v7.5.0 to v7.5.2 were checked on the same server: the new effects (the pillar, the bolt and the words after they
were made to follow the camera, so they show from Dice So Nice's top-down view), the die glowing in the effect's
colour, the screen shake, the gold pulse at the screen edge on a nat 20, and the streak count (a 2d20 with two
20s is one roll; the second roll in a row with a 20 adds the Supernova; the count then resets). No errors from
the module in the console.

v7.7.0 was checked on the same server: a Howling Wolf die with the Radiant Starburst effect in a frozen frame
(the glass charm, the particles staying off the die's faces, the numbers readable), with no errors from the
module in the console. On the preview bench all 143 sets rendered and all 75 effects played with no errors or
warnings, and the frame cost at giant size was unchanged to within 0.2 ms on an RTX 5090.

- The **first time** a new dice set appears in a session, Dice So Nice paints its faces (~0.2-0.3 s hitch, the same
  as any Dice So Nice set). After that it is cached. Your own configured dice are preloaded when the world loads,
  and so is every other active player's chosen dice set, so the first roll anyone makes doesn't hitch.
- **Performance: Auto** (default, *Configure Settings*) quietly halves your trail density and steps
  **Liquid core: quality** down a notch any time a roll's frame rate stays below ~30fps for a second and a half,
  and climbs back once frames are quick again. Set it to *Low* to always run lighter, or *High* to never throttle.
- The liquid cores read their noise from a small baked texture instead of computing it per pixel, and the quality
  setting decides how many samples each pixel takes. In the preview bench, with the die at 3x size, the core cost
  about half as much per frame as before on High and about a third as much on Low.
- On a slower computer: also try lowering **Trail density** yourself, setting **Liquid core: animation speed** to
  0 (frozen cores are almost free), or turning off *Show other players' trails and effects*.
- Big rolls (10d6+) with a **landing effect** start the effects one after another and stop after six at a time
  (three landing sounds), so a handful of dice can't stack a wall of effects. A nat 20 / nat 1, or an effect the GM
  or a macro asked for, always plays.
- Dice So Nice's own *Graphics quality* setting matters most: *Medium* is much cheaper than *High*, but disables glow.

**Accessibility:** *Accessibility: reduced motion* slows every liquid core swirl and silhouette animation and turns
off the glow pulse, without changing (or losing) your own speed and pulse settings — turn it back off and they
return. *Accessibility: high-contrast numbers* dims the glow around the digits more strongly so they stay legible
on the brightest dice.

## 12. Troubleshooting

| Problem | Fix |
|---|---|
| No glow, cores look flat | Dice So Nice → Graphics: quality *High* (glow + bump mapping on) |
| My nat 20 effect plays twice | You also have a Dice So Nice Special Effects line for the same thing: delete one of them |
| An effect plays on *every* d20 | Check Dice So Nice → Special Effects for a line with no result set |
| I don't see my trail | *My dice trail* is set per player; also check *Trail density* isn't 10 |
| Others don't see my effects | They may have *Show other players' trails and effects* off |
| Crit faces didn't change | *Nat 20 / nat 1 faces* needs a page reload (F5) |
| Oversized dice didn't change | Only Arcane Dice Forge systems are resized; use *Resizable Standard*. Reload after changing |
| Numbers hard to read | Lower *Liquid core: glow*, or the set's *Core glow* / *Object glow* in its gear menu; try *Accessibility: high-contrast numbers* |
| `/forge` doesn't open anything | Make sure you typed it with nothing else in the chat box, then press Enter |
| A character always rolls the wrong dice | Check that character's own **Dice Forge** (sheet header) — a character look overrides the player's own picks |
| Nothing seems to react to my crits | *D&D 5e: smart triggers* uses the roll's real crit range; check it's still enabled if you use a non-20 crit range |

Still stuck? [Open an issue](https://github.com/codyjgreen/arcane-dice-forge/issues) with your Foundry and Dice So
Nice versions and the browser console log (F12).

## 13. Gallery

All animations below are recorded from the module's own shaders. The dice-set animations are current:
the preview bench in `tools/preview` renders them with the same code the module runs. The effect, trail and
live-table recordings are older.

**Dice sets**

![Eyes & Horrors](media/dice-eyes.gif)
![Celestial](media/dice-sky.gif)
![Creatures](media/dice-beasts.gif)
![Relics & Nature](media/dice-relics.gif)
![Liquid Cores](media/dice-liquid.gif)
![Glowing Faces](media/dice-glow.gif)
![Flip the Bird](previews/flip-the-bird.gif)

**Burst effects** (a selection of the 75)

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

![Themes on dice](previews/themes-on-dice.png)
![Themes as flat faces](previews/forge-themes.png)
![Glowing face textures](previews/textures.png)

## 14. Making your own

- New liquid-core set: one line in [`scripts/liquid-sets.js`](scripts/liquid-sets.js), or in
  [`scripts/inclusion-sets.js`](scripts/inclusion-sets.js) for one with something inside.
- New theme: [`scripts/themes-forge.js`](scripts/themes-forge.js). New effect: [`scripts/effects.js`](scripts/effects.js).
  New trail: [`scripts/trails.js`](scripts/trails.js). Effects and trails are short recipes for the shared particle
  engine in [`scripts/fx-engine.js`](scripts/fx-engine.js).
- Textures: `python3 tools/generate_textures.py` (numpy, scipy, pillow). Icons: `node tools/build_icons.mjs <svg-dir> .`
- Preview without Foundry: `cd tools/preview && npm install && npm start` renders a die with the real liquid-core
  shader and plays any effect or trail, for looking at and timing changes (see
  [tools/preview/README.md](tools/preview/README.md)). It renders the glowing-face sets and the themes too.
- Gallery: with the bench running, `for (const set of bench.sets) await bench.capture({ set })` in its console
  saves a turn of every set, and `python tools/make_gallery.py` (pillow) rebuilds the dice-set animations above.

**Releasing:** commit, then `git tag vX.Y.Z && git push origin main --tags`. GitHub Actions builds `module.zip` +
`module.json` and publishes the release; Foundry servers see the update automatically.

## 15. Credits & licence

Code and generated textures: MIT. Fonts: SIL OFL 1.1. Icons: game-icons.net, CC BY 3.0 (authors in
[CREDITS.md](CREDITS.md)). Looks inspired by community Dice So Nice packs and real resin dice makers; no assets
were copied. See [CREDITS.md](CREDITS.md).
