#!/usr/bin/env python3
"""Build the dice-set animations in the gallery from frames the preview bench captured.

  1. node tools/preview/serve.mjs                 (the bench server, with its capture route)
  2. open http://127.0.0.1:8173/tools/preview/?bare=1 and run in the console:

         for (const set of bench.sets) await bench.capture({ set })      # every set, or just the ones you want

  3. python tools/make_gallery.py                 (needs pillow)

Frames are read from tools/preview/.captures/<set>__NNN.png (git-ignored). The set lists and names are read
from the module's own scripts, so the gallery follows whatever sets exist.
"""
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
CAPTURES = os.path.join(ROOT, "tools", "preview", ".captures")
FRAMES = 18
COLS = 6
CELL_W, CELL_H = 160, 162
TILE = 140
BAR = 40
BG = (27, 27, 38)            # the bench renders captures on this colour
BAR_BG = (13, 13, 20)
TITLE_FG = (255, 243, 176)
NAME_FG = (240, 240, 245)


def font(size):
    for path in ("C:/Windows/Fonts/arialbd.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def groups():
    """[(group key, title, output file, [(set key, name), ...]), ...]"""
    inc = read(os.path.join(ROOT, "scripts", "inclusion-sets.js"))
    liq = read(os.path.join(ROOT, "scripts", "liquid-sets.js"))
    looks = read(os.path.join(ROOT, "scripts", "looks.js"))
    titles = dict(re.findall(r"^\s+(\w+): \"([^\"]+)\",?$", inc, re.M))
    out = []
    for key, title in titles.items():
        sets = re.findall(r"^\s+S\(\"([^\"]+)\", \"([^\"]+)\", \"%s\"" % key, inc, re.M)
        name = "flip-the-bird" if key == "fun" else f"dice-{key}"
        out.append((key, title, os.path.join(ROOT, "previews" if key == "fun" else "media", name + ".gif"), sets))
    out.append(("liquid", "Liquid Cores", os.path.join(ROOT, "media", "dice-liquid.gif"),
                re.findall(r"\{ key: \"([^\"]+)\",\s+name: \"([^\"]+)\"", liq)))
    out.append(("glow", "Glowing Faces", os.path.join(ROOT, "media", "dice-glow.gif"),
                [("glow-" + k, n) for k, n in re.findall(r"\{ key: \"([^\"]+)\",\s+name: \"([^\"]+)\"", looks)]))
    return out


def load(set_key):
    """The set's frames, resized for a cell, or None if it was not captured."""
    frames = []
    for i in range(FRAMES):
        path = os.path.join(CAPTURES, f"{set_key}__{i:03d}.png")
        if not os.path.exists(path):
            return None
        frames.append(Image.open(path).convert("RGB").resize((TILE, TILE), Image.LANCZOS))
    return frames


def build(title, out_path, sets):
    sets = [(k, n, load(k)) for k, n in sets]
    missing = [k for k, _, f in sets if f is None]
    sets = [(k, n, f) for k, n, f in sets if f is not None]
    if not sets:
        print(f"  {os.path.basename(out_path)}: nothing captured, skipped")
        return
    rows = (len(sets) + COLS - 1) // COLS
    width, height = COLS * CELL_W, BAR + rows * CELL_H + 6
    title_font, name_font = font(20), font(13)
    bg = sets[0][2][0].getpixel((2, 2))            # the colour the bench's backdrop came out as, so tiles blend in
    sheets = []
    for i in range(FRAMES):
        sheet = Image.new("RGB", (width, height), bg)
        dr = ImageDraw.Draw(sheet)
        dr.rectangle([0, 0, width, BAR], fill=tuple(int(c * 0.6) for c in bg))
        dr.text((12, 8), f"Arcane Dice Forge: {title}" if not title.startswith("Arcane Dice Forge") else title, font=title_font, fill=TITLE_FG)
        for k, (key, name, frames) in enumerate(sets):
            x, y = (k % COLS) * CELL_W, BAR + (k // COLS) * CELL_H
            sheet.paste(frames[i], (x + (CELL_W - TILE) // 2, y + 2))
            w = dr.textlength(name, font=name_font)
            dr.text((x + (CELL_W - w) / 2, y + TILE + 6), name, font=name_font, fill=NAME_FG)
        sheets.append(sheet)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    sheets[0].save(out_path, save_all=True, append_images=sheets[1:], duration=100, loop=0, optimize=True)
    kb = os.path.getsize(out_path) // 1024
    print(f"  {os.path.relpath(out_path, ROOT)}: {len(sets)} sets, {width}x{height}, {FRAMES} frames, {kb} KB"
          + (f" (not captured: {', '.join(missing)})" if missing else ""))


def themes_sheet():
    """A still of every theme the bench could render (one captured frame each) -> previews/themes-on-dice.png."""
    own = read(os.path.join(ROOT, "scripts", "themes.js"))
    forge = read(os.path.join(ROOT, "scripts", "themes-forge.js"))
    themes = re.findall(r"name: \"([^\"]+)\",\s+description: \"([^\"]+)\"", own)
    themes += [("adf_" + k, d) for k, d in re.findall(r"cs\(\w+, \"([^\"]+)\", \"([^\"]+)\"", forge)]
    tiles = []
    for key, name in themes:
        path = os.path.join(CAPTURES, f"{key}__000.png")
        if os.path.exists(path):
            tiles.append((name, Image.open(path).convert("RGB").resize((120, 120), Image.LANCZOS)))
    if not tiles:
        print("  previews/themes-on-dice.png: nothing captured, skipped")
        return
    cols, cw, ch, bar = 10, 124, 140, 40
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cw, bar + rows * ch + 6), tiles[0][1].getpixel((2, 2)))
    dr = ImageDraw.Draw(sheet)
    dr.rectangle([0, 0, sheet.width, bar], fill=tuple(int(c * 0.6) for c in tiles[0][1].getpixel((2, 2))))
    dr.text((12, 8), "Arcane Dice Forge: themes on dice (those with our own textures; the rest use Dice So Nice's)",
            font=font(16), fill=TITLE_FG)
    name_font = font(10)
    for k, (name, tile) in enumerate(tiles):
        x, y = (k % cols) * cw, bar + (k // cols) * ch
        sheet.paste(tile, (x + 2, y + 2))
        label = name if dr.textlength(name, font=name_font) <= cw - 4 else name[:18] + "..."
        dr.text((x + (cw - dr.textlength(label, font=name_font)) / 2, y + 124), label, font=name_font, fill=NAME_FG)
    out_path = os.path.join(ROOT, "previews", "themes-on-dice.png")
    sheet.save(out_path, optimize=True)
    print(f"  previews/themes-on-dice.png: {len(tiles)} of {len(themes)} themes, {sheet.width}x{sheet.height}")


if __name__ == "__main__":
    only = set(sys.argv[1:])
    for key, title, out_path, sets in groups():
        if only and key not in only:
            continue
        build(title, out_path, sets)
    if not only or "themes" in only:
        themes_sheet()
