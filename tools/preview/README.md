# Preview bench

Renders a d20 with the module's real liquid-core shader and plays its real burst effects and trails, without
Foundry. It is for checking shader and effect changes by eye, and for timing them, before they go near a table.

```
cd tools/preview
npm install
npm start          # http://127.0.0.1:8173/tools/preview/
```

Needs Node 18 or newer. three.js comes from npm (the version Dice So Nice bundles). Nothing in `tools/` is
shipped in `module.zip`, and the server only listens on localhost.

## Using it

Pick a dice set, effect, trail, result and die size. **Throw** plays it in real time; **Freeze** holds the frame
at the time slider.

## URL parameters

| Parameter | Meaning |
|---|---|
| `set` | dice set key, e.g. `beholder`; `glow-<key>` for a glowing-face set, e.g. `glow-molten`; a theme id for a theme, e.g. `cgd_amethyst` or `adf_candycane` |
| `effect` | effect id, e.g. `ADFStarburst`, or `none` |
| `trail` | trail id, e.g. `fire`, or `none` |
| `crit` | `1` for a nat 20, `-1` for a nat 1 |
| `scale` | die size multiplier: `1`, `1.6`, `3` |
| `t` | time in seconds: since the throw began when a trail is set, since the effect began otherwise |
| `bloom` | `0` turns bloom off |
| `env` | reflection strength (default `0.3`, `0` = none) |
| `bare` | hides the control panel |
| `measure` | renders this many frames and reports the average frame cost in ms |

Example: `?set=dragonsblood&effect=ADFStarburst&trail=fire&t=1.75&bare=1`

## From the console

`window.bench` has `show()`, `play()`, `measure()`, the `sets` / `effects` / `trails` id lists, and `debug` for
the scene internals.

## The Forge window

`/tools/preview/forge.html` opens the real Dice Forge window in a plain page, with stand-ins for the few Foundry
globals it touches (no Foundry needed; Font Awesome comes from a CDN for the icons).

| Parameter | Meaning |
|---|---|
| `tab` | `combos`, `dice`, `trails`, `effects`, `sounds` or `gm` |
| `actor` | opens it in character mode |
| `theme` | `light` for the light theme |
| `w`, `h` | window size in pixels (the real one opens at 900x740) |
| `sheet` | shows that tab's thumbnail sprite sheet at full size instead of the window |

## How close it is to Foundry

The die is a flat-shaded icosahedron with a canvas label atlas and a glass material, lit by a neutral room,
with a bloom pass. That is close enough to Dice So Nice to judge the shader, effects and trails; it is not a
pixel match for Foundry's lighting, dice models or selective bloom. Timings only mean something on the machine
you run them on, so compare before and after on the same one.

Glowing-face sets and themes are built the way Dice So Nice builds a face (background colour, the texture
composited over it, then the label), with the module's own fonts and textures. Two limits: the materials are
rough stand-ins for Dice So Nice's own, and a theme that uses one of Dice So Nice's built-in textures is shown
with its colours only, because that texture is not ours to ship (the set list says so).
