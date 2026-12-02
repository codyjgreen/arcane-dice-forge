# Arcane Dice Forge

A big add-on collection for **[Dice So Nice!](https://foundryvtt.com/packages/dice-so-nice)** in Foundry VTT:

- **120 themes**: gems and crystal, dragonscale and creatures, gothic, metals, stone and wood, arcane tech, candy and whimsy, seasons, elemental
- **32 animated Liquid Core dice sets**: swirling, glowing cores inside the dice in 8 patterns (swirl, galaxy, lava lamp, storm, flame, aurora, bubbles, vortex), each adjustable by every player
- **10 glowing-face dice sets**: Molten Core, Arcane Circle, Abyssal Bloom, Starforged, Fractured Prism, Cinderplate, Frostvein, Necrotic Sigil, Circuit Core, Bloodvein
- **Live FX sliders**: animation speed, glow strength and a breathing glow pulse, with no reload needed
- **Oversized dice**: a size slider per die type, for a giant d20 and the like
- **Fate Marks**: † on a 1 and ☀ on the highest face, with any theme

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
- **Dice System** list, group "Arcane Dice Forge":
  - **Liquid Core: …**: animated cores. Click the gear next to the system to change pattern
    (swirl, galaxy, lava lamp, storm, flame, aurora, bubbles, vortex), 3 colors, speed, size, thickness and glow.
  - Glowing faces: Molten Core, Arcane Circle, Abyssal Bloom, Starforged, Fractured Prism, Cinderplate,
    Frostvein, Necrotic Sigil, Circuit Core, Bloodvein.
  - **Resizable Standard**: normal dice using any theme, at the sizes you set.
  - **Fate Marks**: crit/fumble symbols with any theme.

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
- New liquid-core set: add one line to `scripts/liquid-sets.js`.
- New theme: add an entry to `scripts/themes-forge.js` (or `COLORSETS` in `scripts/main.js`).
- New textures: edit and run `python3 tools/generate_textures.py` (needs numpy, scipy, pillow).

## License
Code and generated textures: MIT (see `LICENSE`). Fonts: SIL OFL 1.1. See `CREDITS.md`.
