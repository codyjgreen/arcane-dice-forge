#!/usr/bin/env python3
"""Generate every texture used by the Arcane Dice Forge module.

Run from anywhere:  python3 tools/generate_textures.py
Writes into ../textures relative to this file. Needs numpy, scipy, pillow.
Change SEED to get a fresh variation of every texture.
"""
import math
import os
import random
from contextlib import contextmanager

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from scipy.spatial import cKDTree

SEED = 1337
S = 256  # Dice So Nice expects 256x256 face textures
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "textures")
rng = np.random.default_rng(SEED)
random.seed(SEED)


# ---------------------------------------------------------------- helpers
def norm(a):
    a = a - a.min()
    m = a.max()
    return a / m if m > 0 else a


def fbm(octaves=5, base=4, persistence=0.5, size=S):
    """Smooth fractal noise in [0,1]."""
    out = np.zeros((size, size))
    amp, total = 1.0, 0.0
    for o in range(octaves):
        cells = base * 2 ** o
        grid = rng.random((cells + 1, cells + 1))
        layer = zoom(grid, size / (cells + 1), order=3)[:size, :size]
        out += layer * amp
        total += amp
        amp *= persistence
    return norm(out / total)


def warp(field, strength=12.0):
    """Domain-warp a field with noise for an organic look."""
    dx = (fbm(4, 3) - 0.5) * 2 * strength
    dy = (fbm(4, 3) - 0.5) * 2 * strength
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    return map_coordinates(field, [yy + dy, xx + dx], order=1, mode="reflect")


def voronoi(n_points, jitter_warp=0.0):
    pts = rng.random((n_points, 2)) * S
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    if jitter_warp:
        xx = xx + (fbm(4, 3) - 0.5) * 2 * jitter_warp
        yy = yy + (fbm(4, 3) - 0.5) * 2 * jitter_warp
    tree = cKDTree(pts)
    d, idx = tree.query(np.stack([xx.ravel(), yy.ravel()], -1), k=2)
    d1 = d[:, 0].reshape(S, S)
    d2 = d[:, 1].reshape(S, S)
    cell = idx[:, 0].reshape(S, S)
    return d1, d2, cell, pts


def lerp_colors(t, stops):
    """Map t in [0,1] through a list of (pos, (r,g,b)) stops -> HxWx3 float."""
    t = np.clip(t, 0, 1)
    out = np.zeros(t.shape + (3,))
    for (p0, c0), (p1, c1) in zip(stops[:-1], stops[1:]):
        mask = (t >= p0) & (t <= p1)
        f = ((t - p0) / max(p1 - p0, 1e-6))[..., None]
        out[mask] = (np.array(c0) * (1 - f) + np.array(c1) * f)[mask]
    return out


def save_rgb(arr, name):
    Image.fromarray(np.clip(arr * 255, 0, 255).astype(np.uint8), "RGB").save(os.path.join(OUT, name))


@contextmanager
def local_noise(seed):
    """Run a block with its own noise streams, then put the shared ones back exactly as they were.

    The generators above are shared and consumed in order, so a recipe that draws a different amount of
    noise would silently change every texture made after it. A redone recipe keeps its original lines (they
    move the shared streams on as before), then runs its new version inside this block.
    """
    global rng
    saved = (rng, rng.bit_generator.state, random.getstate())
    rng = np.random.default_rng(seed)
    random.seed(seed)
    try:
        yield
    finally:
        rng, state, rstate = saved
        rng.bit_generator.state = state
        random.setstate(rstate)


def save_rgba(rgb, alpha, name):
    a = np.dstack([rgb, alpha[..., None]])
    Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8), "RGBA").save(os.path.join(OUT, name))


def save_gray(arr, name):
    Image.fromarray(np.clip(arr * 255, 0, 255).astype(np.uint8), "L").save(os.path.join(OUT, name))


def stars(density=0.004, big=6):
    """Star field mask in [0,1]."""
    m = np.zeros((S, S))
    n = int(S * S * density)
    ys, xs = rng.integers(0, S, n), rng.integers(0, S, n)
    m[ys, xs] = rng.random(n) ** 3
    m = np.maximum(m, gaussian_filter(m, 0.7) * 3)
    for _ in range(big):  # a few bright stars with cross glints
        y, x = rng.integers(20, S - 20, 2)
        r = rng.integers(5, 11)
        for k in range(-r, r + 1):
            fall = (1 - abs(k) / (r + 1)) ** 2
            m[y, np.clip(x + k, 0, S - 1)] = max(m[y, np.clip(x + k, 0, S - 1)], fall)
            m[np.clip(y + k, 0, S - 1), x] = max(m[np.clip(y + k, 0, S - 1), x], fall)
        m = np.maximum(m, 0)
    glow = gaussian_filter(m, 2.0) * 2.5
    return np.clip(np.maximum(m, glow), 0, 1)


# ---------------------------------------------------------------- crystal facets (tintable)
def crystal_facets():
    d1, d2, cell, _ = voronoi(14)
    n = cell.max() + 1
    # each facet is a tilted plane -> linear gradient inside the cell
    ang = rng.random(n) * 2 * math.pi
    base = 0.42 + rng.random(n) * 0.22
    yy, xx = np.mgrid[0:S, 0:S].astype(float) / S
    grad = (np.cos(ang)[cell] * xx + np.sin(ang)[cell] * yy)
    shade = base[cell] + (grad - 0.5) * 0.22
    edge = np.exp(-((d2 - d1) ** 2) / 4.0)  # bright facet edges
    glints = np.zeros((S, S))
    for _ in range(18):
        y, x = rng.integers(0, S, 2)
        glints[y, x] = 1
    glints = np.clip(gaussian_filter(glints, 1.2) * 12, 0, 1) * 0.35
    tex = np.clip(shade + edge * 0.3 + glints, 0, 1)
    tex = gaussian_filter(tex, 0.6)
    save_gray(tex, "facets.png")
    bump = np.clip(0.55 + (grad - 0.5) * 0.5 - edge * 0.45, 0, 1)
    save_gray(gaussian_filter(bump, 0.8), "facets_bump.png")


# ---------------------------------------------------------------- frost
def frost():
    img = Image.new("L", (S, S), 0)
    dr = ImageDraw.Draw(img)

    def branch(x, y, ang, length, width, depth):
        if depth == 0 or length < 4:
            return
        x2 = x + math.cos(ang) * length
        y2 = y + math.sin(ang) * length
        dr.line([(x, y), (x2, y2)], fill=255, width=max(1, int(width)))
        for side in (-1, 1):
            branch(x + (x2 - x) * 0.5, y + (y2 - y) * 0.5, ang + side * random.uniform(0.6, 1.0),
                   length * 0.45, width * 0.6, depth - 1)
        branch(x2, y2, ang + random.uniform(-0.3, 0.3), length * 0.7, width * 0.75, depth - 1)

    for _ in range(4):
        x, y = random.uniform(0, S), random.uniform(0, S)
        for k in range(6):  # snowflake-ish spokes
            branch(x, y, k * math.pi / 3 + random.uniform(-0.2, 0.2), random.uniform(30, 60), 3, 4)
    lines = np.asarray(img.filter(ImageFilter.GaussianBlur(0.8)), float) / 255
    haze = fbm(5, 4) ** 2 * 0.45
    speck = (rng.random((S, S)) > 0.985) * 0.8
    alpha = np.clip(lines * 0.85 + haze + speck, 0, 1)
    rgb = np.ones((S, S, 3)) * np.array([0.92, 0.98, 1.0])
    save_rgba(rgb, alpha, "frost.png")
    save_gray(np.clip(1 - lines * 0.6, 0, 1), "frost_bump.png")


# ---------------------------------------------------------------- nebula (full colour)
def nebula(name, stops):
    f = warp(fbm(6, 3, 0.55), 20)
    f2 = warp(fbm(5, 5), 14)
    col = lerp_colors(f, stops)
    dust = np.clip((f2 - 0.45) * 2, 0, 1)[..., None]
    col = col * (0.55 + 0.6 * dust)
    st = stars(0.003, 4)[..., None]
    col = np.clip(col + st * 0.9, 0, 1)
    save_rgb(col, name)


# ---------------------------------------------------------------- black opal flecks
def opal():
    d1, d2, cell, _ = voronoi(160, jitter_warp=8)
    n = cell.max() + 1
    hues = rng.random(n)
    bright = (rng.random(n) > 0.15) * (0.35 + rng.random(n) * 0.65)
    h = hues[cell]
    rgb = np.dstack([
        0.5 + 0.5 * np.cos(2 * math.pi * (h + 0.0)),
        0.5 + 0.5 * np.cos(2 * math.pi * (h + 0.33)),
        0.5 + 0.5 * np.cos(2 * math.pi * (h + 0.66)),
    ])
    edge = np.exp(-((d2 - d1) ** 2) / 3.0)
    mask = bright[cell] * (1 - edge * 0.8) * (0.55 + 0.45 * np.clip(1 - d1 / 22, 0, 1))
    mask *= fbm(4, 4) * 0.6 + 0.4
    save_rgb(np.clip(rgb * mask[..., None], 0, 1), "opal.png")


# ---------------------------------------------------------------- rune helpers
def rune_glyph(dr, cx, cy, size, width, fill=255):
    """Draw a random angular rune made of strokes."""
    pts = [(cx + dx * size, cy + dy * size) for dx, dy in
           [(-0.5, -1), (0.5, -1), (-0.5, 0), (0.5, 0), (-0.5, 1), (0.5, 1), (0, -1), (0, 1), (0, 0)]]
    stem = random.choice([(6, 7), (0, 4), (1, 5)])
    dr.line([pts[stem[0]], pts[stem[1]]], fill=fill, width=width)
    for _ in range(random.randint(1, 3)):
        a, b = random.sample(range(9), 2)
        dr.line([pts[a], pts[b]], fill=fill, width=width)


def magic_circle(size=S, margin=14, runes=12, inner=True, width=2):
    img = Image.new("L", (size, size), 0)
    dr = ImageDraw.Draw(img)
    c = size / 2
    r1 = c - margin
    r2 = r1 - 22
    dr.ellipse([c - r1, c - r1, c + r1, c + r1], outline=255, width=width)
    dr.ellipse([c - r2, c - r2, c + r2, c + r2], outline=255, width=width)
    for k in range(runes):
        a = 2 * math.pi * k / runes
        rr = (r1 + r2) / 2
        rune_glyph(dr, c + math.cos(a) * rr, c + math.sin(a) * rr, 5, width)
    if inner:
        n = random.choice([3, 5, 6])
        poly = [(c + math.cos(2 * math.pi * k / n - math.pi / 2) * r2,
                 c + math.sin(2 * math.pi * k / n - math.pi / 2) * r2) for k in range(n)]
        step = 2 if n == 5 else 1
        for k in range(n):
            dr.line([poly[k], poly[(k + step) % n]], fill=255, width=1)
    return np.asarray(img, float) / 255


def runes_texture():
    lines = magic_circle(runes=14, width=2) * 0.8
    glow = gaussian_filter(lines, 3) * 1.6
    alpha = np.clip(lines + glow, 0, 1) * 0.9
    rgb = np.ones((S, S, 3)) * np.array([0.45, 0.9, 1.0])
    # redone: carved and lit from within, with a dim middle for the number
    with local_noise(SEED + 13):
        core, halo, lip = channel(lines)
        flow = 0.75 + 0.5 * fbm(3, 5)
        alpha = np.clip(core * flow + halo * 0.8, 0, 1) * quiet_zone(0.12, 0.4, 0.4)
        rgb = lerp_colors(np.clip(core * flow, 0, 1), [(0, (0.45, 0.9, 1.0)), (1, (0.92, 1.0, 1.0))])
    save_rgba(rgb, alpha, "runes.png")


# ---------------------------------------------------------------- smoke (tintable)
def smoke():
    f = warp(warp(fbm(6, 3, 0.6), 18), 10)
    save_gray(0.25 + f * 0.6, "smoke.png")


# ---------------------------------------------------------------- crack field shared by molten / kintsugi / prism
def crack_field(points=10, warp_amt=10, sharp=3.0):
    d1, d2, cell, _ = voronoi(points, jitter_warp=warp_amt)
    c = np.exp(-((d2 - d1) ** 2) / sharp)
    fine = voronoi(30, jitter_warp=6)
    c2 = np.exp(-((fine[1] - fine[0]) ** 2) / 1.5) * (fbm(3, 3) > 0.5)
    return np.clip(c + c2 * 0.5, 0, 1), cell


def kintsugi():
    c, _ = crack_field(7, 14, 2.5)
    c = np.clip(c * 1.2, 0, 1)
    rgb = lerp_colors(fbm(3, 6), [(0, (0.62, 0.42, 0.10)), (0.6, (0.95, 0.78, 0.35)), (1, (1.0, 0.95, 0.7))])
    save_rgba(rgb, c, "kintsugi.png")
    save_gray(np.clip(0.5 + c * 0.5, 0, 1), "kintsugi_bump.png")


# ---------------------------------------------------------------- dragon scales (tintable)
def dragonscale():
    w = 32.0
    h = w * 0.55
    R = w * 0.62
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    shade = np.full((S, S), 0.5)
    bump = np.full((S, S), 0.5)
    rows = int(S / h) + 3
    for r in range(rows, -3, -1):  # paint bottom rows first so upper scales overlap them
        cy = r * h
        off = (r % 2) * w / 2
        for c in range(-1, int(S / w) + 2):
            cx = c * w + off
            d = np.hypot(xx - cx, yy - cy)
            m = (d < R) & (yy > cy - R * 0.05)
            t = np.clip(d / R, 0, 1)
            # bright ridge down the middle, dark rim
            ridge = np.exp(-((xx - cx) ** 2) / (2 * (w * 0.12) ** 2)) * 0.25
            val = 0.35 + (yy - cy) / R * 0.35 + ridge - (t > 0.86) * 0.3
            shade[m] = val[m]
            bump[m] = (1 - t ** 2 * 0.8)[m]
    shade = np.clip(shade + (fbm(4, 8) - 0.5) * 0.12, 0, 1)
    save_gray(gaussian_filter(shade, 0.6), "scales.png")
    save_gray(gaussian_filter(bump, 0.8), "scales_bump.png")


# ---------------------------------------------------------------- glowing system faces (bg + emissive mask)
def face_molten(i):
    c, cell = crack_field(9 + i, 12, 3.5)
    rock = fbm(6, 4)
    base = lerp_colors(rock, [(0, (0.05, 0.04, 0.04)), (0.6, (0.13, 0.10, 0.09)), (1, (0.25, 0.20, 0.17))])
    heat = gaussian_filter(c, 2.5)
    lava = lerp_colors(np.clip(c * 1.2, 0, 1), [(0, (0.6, 0.05, 0.0)), (0.5, (1.0, 0.42, 0.05)), (1, (1.0, 0.92, 0.55))])
    a = np.clip(c * 1.3 + heat * 0.6, 0, 1)[..., None]
    rgb = base * (1 - a) + lava * a
    emi = np.clip(c * 1.1 + heat * 0.5, 0, 1)
    bump = np.clip(0.35 + rock * 0.5 - c * 0.3, 0, 1)
    return rgb, emi, bump


def face_arcane(i):
    stone = fbm(6, 5)
    base = lerp_colors(stone, [(0, (0.06, 0.07, 0.11)), (1, (0.20, 0.23, 0.30))])
    lines = magic_circle(runes=10 + 2 * i, width=2)
    glow = gaussian_filter(lines, 2.5)
    a = np.clip(lines + glow * 1.5, 0, 1)[..., None]
    rgb = base * (1 - a) + np.array([0.55, 0.92, 1.0]) * a
    emi = np.clip(lines * 0.9 + glow * 1.2, 0, 1)
    bump = np.clip(0.5 + stone * 0.4 - lines * 0.3, 0, 1)
    # redone: the circle is carved into the stone and lit from within (a hot core, a soft halo, a shadowed
    # lip), the energy in it drifts, a few motes hang in the air, and the middle stays dark for the number
    with local_noise(SEED + 10):
        core, halo, lip = channel(lines)
        flow = 0.7 + 0.6 * fbm(3, 5)
        dust = np.clip(gaussian_filter((rng.random((S, S)) > 0.992) * 0.9, 0.8) * 6, 0, 1) * (1 - np.clip(lines * 2, 0, 1))
        a = np.clip(core * flow + halo * 0.75 + dust * 0.5, 0, 1)[..., None]
        rgb = base * (1 - a) + np.array([0.55, 0.92, 1.0]) * a
        rgb = rgb + (core * flow)[..., None] * np.array([0.45, 0.08, 0.0])      # the core burns toward white
        rgb = rgb * (1 - 0.45 * lip * (1 - core))[..., None]
        emi = np.clip(core * flow * 1.1 + halo * 0.55 + dust * 0.4, 0, 1)
        bump = np.clip(0.5 + stone * 0.45 - core * 0.5 - lip * 0.2, 0, 1)
    return rgb, emi, bump


def face_biolum(i):
    water = warp(fbm(5, 3), 16)
    base = lerp_colors(water, [(0, (0.0, 0.06, 0.08)), (1, (0.02, 0.22, 0.26))])
    d1, d2, cell, _ = voronoi(12 + i * 2, jitter_warp=9)
    veins = np.exp(-((d2 - d1) ** 2) / 2.0) * (fbm(3, 4) > 0.35)
    spores = np.zeros((S, S))
    for _ in range(40):
        y, x = rng.integers(0, S, 2)
        spores[y, x] = rng.random() * 0.6 + 0.4
    spores = np.clip(gaussian_filter(spores, 2.2) * 25, 0, 1)
    m = np.clip(veins * 0.8 + spores, 0, 1)
    glow = gaussian_filter(m, 3)
    a = np.clip(m + glow, 0, 1)[..., None]
    rgb = base * (1 - a) + np.array([0.35, 1.0, 0.75]) * a
    return rgb, np.clip(m + glow * 0.8, 0, 1), np.clip(0.5 + water * 0.3, 0, 1)


def face_starforged(i):
    f = warp(fbm(6, 3, 0.55), 22)
    base = lerp_colors(f, [(0, (0.0, 0.0, 0.02)), (0.55, (0.05, 0.03, 0.15)), (0.8, (0.22, 0.10, 0.40)), (1, (0.45, 0.30, 0.75))])
    base *= 0.8
    st = stars(0.004, 5)
    rgb = np.clip(base + st[..., None] * np.array([0.9, 0.95, 1.0]), 0, 1)
    emi = np.clip(st * 1.1 + np.clip(f - 0.7, 0, 1) * 0.8, 0, 1)
    return rgb, emi, np.full((S, S), 0.6)


def face_prism(i):
    d1, d2, cell, _ = voronoi(12 + i, 0)
    n = cell.max() + 1
    ang = rng.random(n) * 2 * math.pi
    yy, xx = np.mgrid[0:S, 0:S].astype(float) / S
    grad = np.cos(ang)[cell] * xx + np.sin(ang)[cell] * yy
    t = np.clip(grad * 0.6 + rng.random(n)[cell] * 0.4, 0, 1)
    rgb = lerp_colors(t, [(0, (0.08, 0.03, 0.20)), (0.5, (0.25, 0.10, 0.45)), (0.8, (0.20, 0.35, 0.65)), (1, (0.55, 0.75, 0.95))])
    fract = np.exp(-((d2 - d1) ** 2) / 1.6)
    glow = gaussian_filter(fract, 2.0) * 0.8
    a = np.clip(fract + glow, 0, 1)[..., None]
    rgb = rgb * (1 - a) + np.array([1.0, 0.6, 0.95]) * a
    bump = np.clip(0.55 + (grad - 0.5) * 0.5 - fract * 0.4, 0, 1)
    return rgb, np.clip(fract + glow * 0.7, 0, 1), bump


# ================================================================ v3 "forge" collection textures
def lines_img(draw_fn, blur=0.8):
    img = Image.new("L", (S, S), 0)
    draw_fn(ImageDraw.Draw(img))
    return np.asarray(img.filter(ImageFilter.GaussianBlur(blur)), float) / 255


def quiet_zone(inner=0.14, outer=0.44, depth=0.45):
    """A soft dark pool in the middle of a face. The number is drawn there, and it has to stay readable."""
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    r = np.hypot(xx - S / 2, yy - S / 2) / (S / 2)
    return 1 - depth * (1 - smoothstep_np(inner, outer, r))


def channel(lines, halo_w=3.0):
    """Turn flat line art into a carved, glowing channel: (hot core, soft halo, the lip just outside it)."""
    core = np.clip(gaussian_filter(lines, 0.55) * 1.7, 0, 1)
    halo = np.clip(gaussian_filter(lines, halo_w) * 2.4, 0, 1)
    lip = np.clip(gaussian_filter(lines, 1.7) * 2.0 - lines * 1.2, 0, 1)
    return core, halo, lip


def circuit_board(dr, chips, traces, solid_chips=False):
    """A small circuit board: chips with pins, traces of a few widths, ending in pads and vias."""
    for _ in range(chips):
        cx, cy = random.randrange(24, S - 88, 8), random.randrange(24, S - 88, 8)
        w, h = random.choice([(40, 28), (28, 40), (48, 48)])
        if solid_chips:
            dr.rectangle([cx, cy, cx + w, cy + h], fill=255)
        else:
            dr.rectangle([cx, cy, cx + w, cy + h], outline=255, width=2)
        for k in range(4, w, 8):
            dr.line([(cx + k, cy - 6), (cx + k, cy)], fill=255, width=2)
            dr.line([(cx + k, cy + h), (cx + k, cy + h + 6)], fill=255, width=2)
        for k in range(4, h, 8):
            dr.line([(cx - 6, cy + k), (cx, cy + k)], fill=255, width=2)
            dr.line([(cx + w, cy + k), (cx + w + 6, cy + k)], fill=255, width=2)
    for _ in range(traces):
        x, y = random.randrange(0, S, 8), random.randrange(0, S, 8)
        width = random.choice([2, 2, 3, 4])
        for _ in range(random.randint(3, 7)):
            d = random.choice([(1, 0), (0, 1), (-1, 0), (0, -1), (1, 1), (1, -1)])
            L = random.randrange(16, 64, 8)
            nx, ny = x + d[0] * L, y + d[1] * L
            dr.line([(x, y), (nx, ny)], fill=255, width=width)
            x, y = nx, ny
        if random.random() < 0.5:
            dr.ellipse([x - 5, y - 5, x + 5, y + 5], fill=255)               # pad
        else:
            dr.ellipse([x - 5, y - 5, x + 5, y + 5], outline=255, width=2)    # via


def forge_textures():
    yy, xx = np.mgrid[0:S, 0:S].astype(float)

    # vellum: blotchy hide with fine veins
    d1, d2, _, _ = voronoi(40, jitter_warp=14)
    veins = np.exp(-((d2 - d1) ** 2) / 1.2)
    save_gray(np.clip(0.5 + (fbm(5, 3) - 0.5) * 0.5 - veins * 0.25, 0, 1), "f_vellum.png")

    # ooze: glossy blobs with specular dots
    f = warp(fbm(4, 3), 25)
    blob = smoothstep_np(0.45, 0.6, f)
    spec = np.clip(gaussian_filter((np.roll(blob, 4, 0) - blob).clip(0, 1), 1.5) * 2, 0, 1)
    save_gray(np.clip(0.35 + blob * 0.3 + spec * 0.4, 0, 1), "f_ooze.png")
    save_gray(gaussian_filter(0.3 + blob * 0.6, 2), "f_ooze_bump.png")
    # redone: domed blobs, darker creases between them, a broader wet highlight
    with local_noise(SEED + 1):
        f = warp(fbm(5, 3), 30)
        blob = smoothstep_np(0.42, 0.6, f)
        dome = smoothstep_np(0.42, 0.95, f)
        crease = np.exp(-((f - 0.42) ** 2) / 0.0012)
        spec = np.clip(gaussian_filter((np.roll(blob, 6, 0) - np.roll(blob, 6, 1)).clip(0, 1), 2.2) * 3, 0, 1)
        save_gray(np.clip(0.3 + blob * 0.2 + dome * 0.28 - crease * 0.16 + spec * 0.5, 0, 1), "f_ooze.png")
        save_gray(gaussian_filter(0.25 + dome * 0.7, 1.5), "f_ooze_bump.png")

    # tendrils: thorny vine web
    def vines(dr):
        for _ in range(9):
            x, y = random.uniform(0, S), random.uniform(0, S)
            a = random.uniform(0, 2 * math.pi)
            for _ in range(60):
                a += random.uniform(-0.35, 0.35)
                nx, ny = x + math.cos(a) * 5, y + math.sin(a) * 5
                dr.line([(x, y), (nx, ny)], fill=255, width=3)
                if random.random() < 0.15:
                    dr.line([(nx, ny), (nx + math.cos(a + 1.2) * 7, ny + math.sin(a + 1.2) * 7)], fill=255, width=1)
                x, y = nx % S, ny % S
    v = lines_img(vines, 0.7)
    save_gray(np.clip(0.55 - v * 0.45 + (fbm(4, 4) - 0.5) * 0.2, 0, 1), "f_tendrils.png")
    save_gray(np.clip(0.4 + v * 0.6, 0, 1), "f_tendrils_bump.png")

    # scorch: charred patches with ember-bright rims
    f = warp(fbm(5, 3), 20)
    save_gray(np.clip(0.75 - smoothstep_np(0.4, 0.75, f) * 0.6 + np.exp(-((f - 0.4) ** 2) / 0.002) * 0.2, 0, 1), "f_scorch.png")

    # claws: sets of three parallel gashes
    def claws(dr):
        for _ in range(3):
            x, y = random.uniform(30, S - 30), random.uniform(20, S - 120)
            a = random.uniform(0.9, 2.2)
            for k in range(3):
                ox, oy = x + k * 16 * math.sin(a), y - k * 16 * math.cos(a) * 0.3
                pts = [(ox + math.cos(a) * t * 110, oy + math.sin(a) * t * 110) for t in np.linspace(0, 1, 12)]
                for i, (p0, p1) in enumerate(zip(pts[:-1], pts[1:])):
                    w = int(1 + 5 * math.sin(math.pi * (i + 0.5) / 11))
                    dr.line([p0, p1], fill=255, width=w)
    c = lines_img(claws, 1.0)
    save_gray(np.clip(0.55 - c * 0.5 + (fbm(4, 6) - 0.5) * 0.15, 0, 1), "f_claws.png")
    save_gray(np.clip(0.6 - c * 0.6, 0, 1), "f_claws_bump.png")
    # redone: a raised, lighter torn rim around each gash so it reads as a cut into the surface
    with local_noise(SEED + 6):
        c = lines_img(claws, 1.0)
        rim = np.clip(gaussian_filter(c, 3.0) * 1.8, 0, 1)
        save_gray(np.clip(0.5 + (fbm(4, 6) - 0.5) * 0.15 + rim * (1 - c) * 0.16 - c * 0.6, 0, 1), "f_claws.png")
        save_gray(np.clip(0.6 + rim * 0.25 - c * 0.7, 0, 1), "f_claws_bump.png")

    # hammered metal dimples
    d1, d2, cell, pts = voronoi(70)
    dimple = (d1 / (d1 + d2 + 1e-6))
    save_gray(np.clip(0.35 + dimple * 0.5 + (fbm(3, 8) - 0.5) * 0.1, 0, 1), "f_hammered.png")
    save_gray(np.clip(dimple * 1.6, 0, 1), "f_hammered_bump.png")

    # granite: pitted speckle
    sp = rng.random((S, S))
    g = 0.5 + (fbm(5, 8) - 0.5) * 0.35 - (sp > 0.97) * 0.35 + (sp < 0.02) * 0.3
    save_gray(np.clip(gaussian_filter(g, 0.5), 0, 1), "f_granite.png")
    save_gray(np.clip(0.6 - (sp > 0.97) * 0.4 + fbm(4, 10) * 0.2, 0, 1), "f_granite_bump.png")
    # redone: interlocking crystals of different shades under the speckle
    with local_noise(SEED + 4):
        d1, d2, cell, _ = voronoi(150)
        n = cell.max() + 1
        shade = (rng.random(n) - 0.5) * 0.24
        sp = rng.random((S, S))
        g = (0.5 + shade[cell] + (fbm(5, 8) - 0.5) * 0.25 - (sp > 0.975) * 0.35 + (sp < 0.02) * 0.3
             - np.exp(-((d2 - d1) ** 2) / 1.5) * 0.08)
        save_gray(np.clip(gaussian_filter(g, 0.5), 0, 1), "f_granite.png")
        save_gray(np.clip(0.6 + shade[cell] - (sp > 0.975) * 0.4 + fbm(4, 10) * 0.2, 0, 1), "f_granite_bump.png")

    # vertical streaks
    st = zoom(rng.random((1, 48)), (S, S / 48), order=1)[:S, :S]
    st = warp(st, 6) * 0.7 + fbm(4, 4) * 0.3
    save_gray(np.clip(0.25 + st * 0.6, 0, 1), "f_streaks.png")

    # brushed metal
    br = gaussian_filter(rng.random((S, S)), (0.3, 18))
    br = norm(br) * 0.35 + 0.45 + np.sin(xx / S * 2 * math.pi) * 0.04
    save_gray(np.clip(br, 0, 1), "f_brushed.png")
    # redone: two scales of brushing, a diagonal sheen, a few stray scratches
    with local_noise(SEED + 3):
        br1 = norm(gaussian_filter(rng.random((S, S)), (0.3, 22)))
        br2 = norm(gaussian_filter(rng.random((S, S)), (0.6, 6)))
        sheen = np.exp(-(((xx + yy * 0.35) / S - 0.55) ** 2) / 0.02) * 0.2

        def scratches(dr):
            for _ in range(14):
                x, y = random.uniform(0, S), random.uniform(0, S)
                a = random.uniform(-0.12, 0.12)
                L = random.uniform(40, 160)
                dr.line([(x, y), (x + math.cos(a) * L, y + math.sin(a) * L)], fill=random.randint(90, 200), width=1)
        sc = lines_img(scratches, 0.5)
        save_gray(np.clip(0.34 + br1 * 0.3 + br2 * 0.12 + sheen - sc * 0.14 + (fbm(3, 3) - 0.5) * 0.06, 0, 1), "f_brushed.png")

    # ink wash swirls
    f = warp(warp(fbm(5, 2, 0.55), 30), 15)
    ink = smoothstep_np(0.5, 0.75, f) * 0.8 + np.exp(-((f - 0.5) ** 2) / 0.0006) * 0.3
    save_gray(np.clip(0.8 - ink * 0.75, 0, 1), "f_ink.png")
    # redone: three washes of ink with darker pooled edges, on grained paper
    with local_noise(SEED + 2):
        f = warp(warp(fbm(5, 2, 0.55), 30), 15)
        wash = smoothstep_np(0.38, 0.5, f)
        mid = smoothstep_np(0.5, 0.62, f)
        deep = smoothstep_np(0.62, 0.76, f)
        pool = np.exp(-((f - 0.38) ** 2) / 0.0004) * 0.22 + np.exp(-((f - 0.5) ** 2) / 0.0004) * 0.18
        grain = (fbm(3, 64) - 0.5) * 0.08
        save_gray(np.clip(0.86 - wash * 0.2 - mid * 0.24 - deep * 0.3 - pool + grain, 0, 1), "f_ink.png")

    # ocean waves
    w = np.sin((yy + np.sin(xx / 18) * 9 + fbm(3, 3) * 25) / 9)
    crest = smoothstep_np(0.75, 0.98, w)
    save_gray(np.clip(0.4 + w * 0.15 + crest * 0.4, 0, 1), "f_waves.png")
    # redone: three wave trains with foam on the crests, darker troughs and fine ripples
    with local_noise(SEED + 14):
        w1 = np.sin((yy + np.sin(xx / 26) * 12 + fbm(3, 3) * 30) / 10)
        w2 = np.sin((yy * 1.3 + np.sin(xx / 15 + 1.3) * 8 + fbm(3, 4) * 22) / 7 + 1.7)
        w3 = np.sin((yy * 0.7 - np.sin(xx / 40 + 0.4) * 16 + fbm(3, 2) * 40) / 16 + 4.1)
        swell = 0.5 + 0.22 * w3 + 0.16 * w1 + 0.10 * w2
        foam = smoothstep_np(0.80, 0.97, w1) * 0.30 + smoothstep_np(0.86, 0.98, w2) * 0.18
        ripple = (fbm(4, 24) - 0.5) * 0.07
        save_gray(np.clip(0.30 + swell * 0.42 + foam + ripple, 0, 1), "f_waves.png")

    # bone / ivory: fibrous grain with hairline cracks
    fib = gaussian_filter(rng.random((S, S)), (10, 0.6))
    fib = warp(norm(fib), 8)
    c, _ = crack_field(6, 12, 1.0)
    save_gray(np.clip(0.55 + (fib - 0.5) * 0.3 + (fbm(4, 3) - 0.5) * 0.2 - c * 0.25, 0, 1), "f_bone.png")

    # planks with grain and nails
    plank_w = S / 4
    pidx = np.floor(xx / plank_w)
    grain = np.sin((xx + fbm(4, 3) * 40 + pidx * 37) / 3.0) * 0.5 + 0.5
    seam = (np.abs((xx % plank_w)) < 2.5) * 1.0
    shade = 0.45 + (rng.random(4)[pidx.astype(int) % 4] - 0.5) * 0.15
    nails = np.zeros((S, S))
    for k in range(4):
        for ny in (24, S - 24):
            nails[ny, int(k * plank_w + plank_w / 2)] = 1
    nails = np.clip(gaussian_filter(nails, 2.2) * 40, 0, 1)
    save_gray(np.clip(shade + (grain - 0.5) * 0.18 - seam * 0.35 - nails * 0.3, 0, 1), "f_planks.png")
    save_gray(np.clip(0.6 - seam * 0.5 + grain * 0.1, 0, 1), "f_planks_bump.png")

    # cracked: bright cracks on mid grey
    c, _ = crack_field(8, 10, 2.0)
    save_gray(np.clip(0.35 + c * 0.6, 0, 1), "f_cracks.png")

    # sunburst engraving
    cx = cy = S / 2
    ang = np.arctan2(yy - cy, xx - cx)
    rr = np.hypot(xx - cx, yy - cy)
    rays = 0.5 + 0.5 * np.cos(ang * 16)
    ring = np.exp(-((rr - 70) ** 2) / 8) + np.exp(-((rr - 82) ** 2) / 4)
    save_gray(np.clip(0.45 + rays * 0.2 * (rr > 85) + ring * 0.35, 0, 1), "f_sunburst.png")
    save_gray(np.clip(0.5 + ring * 0.4 + rays * 0.1, 0, 1), "f_sunburst_bump.png")
    # redone: V-cut rays, a raised ring and a centre boss, lit from the upper left
    with local_noise(SEED + 15):
        groove = smoothstep_np(0.15, 0.85, np.cos(ang * 24))
        light = 0.5 + 0.5 * np.cos(ang - 2.2)
        ridge = np.exp(-((rr - 72) ** 2) / 10) + np.exp(-((rr - 84) ** 2) / 5) * 0.7
        boss = np.exp(-(rr ** 2) / 90.0)
        face = 0.42 + (groove - 0.5) * 0.26 * (rr > 88) + (fbm(4, 6) - 0.5) * 0.08
        face = face + ridge * (0.22 + 0.22 * light) - np.exp(-((rr - 78) ** 2) / 6) * 0.12 * (1 - light)
        face = face + boss * 0.2 * (0.6 + 0.4 * light)
        save_gray(np.clip(face, 0, 1), "f_sunburst.png")
        save_gray(np.clip(0.5 + ridge * 0.45 + (groove - 0.5) * 0.2 * (rr > 88) + boss * 0.3, 0, 1), "f_sunburst_bump.png")

    # candy swirl (white spiral stripes, RGBA, coloured by background)
    sw = np.sin(ang * 3 + rr / 14)
    a = smoothstep_np(0.1, 0.35, sw)
    save_rgba(np.ones((S, S, 3)), a * 0.85, "f_candy.png")
    # redone: glossy stripes, a little darker toward the seam, a soft dark line on the coloured side, one highlight
    with local_noise(SEED + 16):
        a = smoothstep_np(0.1, 0.35, sw)
        edge = np.exp(-((sw - 0.1) ** 2) / 0.02) + np.exp(-((sw - 0.35) ** 2) / 0.02)
        gloss = np.exp(-(((xx - yy * 0.6) / S - 0.22) ** 2) / 0.01) * 0.10
        shade = 0.86 + 0.14 * smoothstep_np(0.35, 1.0, sw)
        seam = np.clip(edge, 0, 1) * 0.25 * (1 - a)
        alpha = np.clip(a + seam, 0, 1)
        rgb = (np.clip(np.ones((S, S, 3)) * shade[..., None] + gloss[..., None], 0, 1) * a[..., None]) / np.maximum(alpha, 1e-4)[..., None]
        save_rgba(rgb, alpha, "f_candy.png")

    # duality swirl: two-tone warped swirl
    dual = warp(np.sin(ang * 1 + rr / 30) * 0.5 + 0.5, 20)
    save_gray(np.clip(0.2 + smoothstep_np(0.4, 0.6, dual) * 0.6 + (fbm(3, 6) - 0.5) * 0.1, 0, 1), "f_duality.png")
    # redone: a soft glowing seam where the two tones meet, and a darker outer edge
    with local_noise(SEED + 5):
        dual = warp(np.sin(ang + rr / 30) * 0.5 + 0.5, 20)
        band = np.exp(-((dual - 0.5) ** 2) / 0.006)
        vign = 1 - np.clip(rr / (S * 0.75), 0, 1) ** 2 * 0.35
        save_gray(np.clip((0.2 + smoothstep_np(0.4, 0.6, dual) * 0.55 + band * 0.14 + (fbm(3, 6) - 0.5) * 0.1) * vign, 0, 1), "f_duality.png")

    # circuit traces (overlay)
    def traces(dr):
        for _ in range(26):
            x, y = random.randrange(0, S, 8), random.randrange(0, S, 8)
            for _ in range(random.randint(3, 7)):
                d = random.choice([(1, 0), (0, 1), (-1, 0), (0, -1), (1, 1), (1, -1)])
                L = random.randrange(16, 64, 8)
                nx, ny = x + d[0] * L, y + d[1] * L
                dr.line([(x, y), (nx, ny)], fill=255, width=2)
                x, y = nx, ny
            dr.ellipse([x - 4, y - 4, x + 4, y + 4], outline=255, width=2)
    t = lines_img(traces, 0.5)
    dith = ((xx // 4 + yy // 4) % 2) * 0.06
    save_gray(np.clip(0.35 + t * 0.55 + dith, 0, 1), "f_circuit.png")
    # redone: a real board (chips with pins, traces of a few widths, pads and vias) with a lit core and a soft halo
    with local_noise(SEED + 17):
        t = lines_img(lambda dr: circuit_board(dr, 2, 24, solid_chips=True), 0.5)
        core, halo, lip = channel(t, 2.0)
        save_gray(np.clip(0.30 + dith + core * 0.58 + halo * 0.16 - lip * 0.10, 0, 1), "f_circuit.png")

    # gold leaf flakes (RGBA)
    d1, d2, cell, _ = voronoi(220, jitter_warp=4)
    n = cell.max() + 1
    keep = (rng.random(n) > 0.72)[cell] * (warp(fbm(3, 3), 10) > 0.45)
    shade = (0.75 + rng.random(n) * 0.25)[cell]
    gold = np.dstack([shade, shade * 0.78, shade * 0.32])
    save_rgba(gold, keep * 1.0 * (1 - np.exp(-((d2 - d1) ** 2) / 2.0) * 0.6), "f_goldleaf.png")

    # lightning arcs (RGBA)
    def bolts(dr):
        for _ in range(3):
            x, y = random.uniform(0, S), 0
            while y < S:
                nx, ny = x + random.uniform(-14, 14), y + random.uniform(6, 16)
                dr.line([(x, y), (nx, ny)], fill=255, width=2)
                if random.random() < 0.18:
                    bx, by = nx, ny
                    for _ in range(5):
                        cx2, cy2 = bx + random.uniform(-12, 12), by + random.uniform(4, 10)
                        dr.line([(bx, by), (cx2, cy2)], fill=180, width=1)
                        bx, by = cx2, cy2
                x, y = nx, ny
    b = lines_img(bolts, 0.6)
    glow = gaussian_filter(b, 4) * 2
    save_rgba(np.dstack([0.85 + b * 0.15, 0.92 + b * 0.08, np.ones((S, S))]), np.clip(b + glow, 0, 1), "f_lightning.png")
    # redone: a white-hot core inside a blue halo, more forks, and the glow of the cloud it comes from
    with local_noise(SEED + 19):
        def bolts2(dr):
            for _ in range(3):
                x, y = random.uniform(0, S), 0
                while y < S:
                    nx, ny = x + random.uniform(-14, 14), y + random.uniform(6, 16)
                    dr.line([(x, y), (nx, ny)], fill=255, width=3)
                    if random.random() < 0.3:
                        bx, by = nx, ny
                        for _ in range(random.randint(3, 7)):
                            cx2, cy2 = bx + random.uniform(-14, 14), by + random.uniform(4, 10)
                            dr.line([(bx, by), (cx2, cy2)], fill=170, width=1)
                            bx, by = cx2, cy2
                    x, y = nx, ny
        b = lines_img(bolts2, 0.6)
        core = np.clip(gaussian_filter(b, 0.5) * 1.8, 0, 1)
        halo = np.clip(gaussian_filter(b, 5) * 2.6, 0, 1)
        cloud = np.clip(1 - yy / (S * 0.35), 0, 1) ** 2 * (0.5 + 0.5 * fbm(3, 4)) * 0.35
        alpha = np.clip(core + halo * 0.75 + cloud, 0, 1)
        rgb = lerp_colors(np.clip(core, 0, 1), [(0, (0.72, 0.80, 1.0)), (1, (1.0, 1.0, 1.0))])
        save_rgba(rgb, alpha, "f_lightning.png")

    # aurora ribbons (RGBA)
    bands = np.zeros((S, S))
    hue = np.zeros((S, S))
    for k in range(3):
        y0 = S * (0.25 + 0.25 * k) + np.sin(xx / 30 + k * 2) * 18 + (fbm(3, 3) - 0.5) * 40
        bb = np.exp(-((yy - y0) ** 2) / (2 * (10 + 6 * k) ** 2)) * (0.7 + 0.3 * np.sin(xx / 14 + k * 1.7)) * (0.85 + 0.15 * np.sin(xx / 2.5 + k))
        bands = np.maximum(bands, bb)
        hue = np.where(bb >= bands, k / 2.0, hue)
    col = lerp_colors(hue, [(0, (0.2, 1.0, 0.6)), (0.5, (0.2, 0.7, 1.0)), (1, (0.9, 0.4, 1.0))])
    save_rgba(col, np.clip(bands * 1.2, 0, 1), "f_aurora.png")

    # rust patches (RGBA)
    f = warp(fbm(5, 4), 12)
    a = smoothstep_np(0.55, 0.75, f) * (0.6 + fbm(3, 16) * 0.4)
    col = lerp_colors(fbm(4, 8), [(0, (0.35, 0.12, 0.04)), (0.6, (0.62, 0.28, 0.08)), (1, (0.85, 0.5, 0.2))])
    save_rgba(col, a, "f_rust.png")

    # gold marble veins (RGBA)
    f = warp(warp(fbm(4, 2), 30), 12)
    v = np.exp(-((f - 0.5) ** 2) / 0.0008) + np.exp(-((f - 0.3) ** 2) / 0.0003) * 0.6
    save_rgba(lerp_colors(fbm(3, 8), [(0, (0.7, 0.5, 0.15)), (1, (1.0, 0.88, 0.5))]), np.clip(v, 0, 1), "f_goldvein.png")

    # illuminated border (RGBA): gold frame with green leaf dots
    def border(dr):
        dr.rectangle([10, 10, S - 11, S - 11], outline=255, width=4)
        dr.rectangle([20, 20, S - 21, S - 21], outline=200, width=1)
        for k in range(16):
            for (x, y) in ((15 + k * 15.3, 15), (15 + k * 15.3, S - 15), (15, 15 + k * 15.3), (S - 15, 15 + k * 15.3)):
                dr.ellipse([x - 3, y - 3, x + 3, y + 3], fill=120)
    bd = lines_img(border, 0.6)
    col = np.where((bd > 0.3)[..., None] & (bd < 0.6)[..., None], np.array([0.2, 0.55, 0.25]), np.array([0.95, 0.75, 0.3]))
    save_rgba(col, np.clip(bd * 1.4, 0, 1), "f_manuscript.png")
    # redone: a bevelled gilt frame with corner arcs, alternating green and ruby gems, and the ruled lines of a page
    with local_noise(SEED + 8):
        def border2(dr):
            dr.rectangle([8, 8, S - 9, S - 9], outline=255, width=5)
            dr.rectangle([19, 19, S - 20, S - 20], outline=210, width=2)
            for (cx, cy, a0) in ((19, 19, 0), (S - 20, 19, 90), (S - 20, S - 20, 180), (19, S - 20, 270)):
                dr.arc([cx - 24, cy - 24, cx + 24, cy + 24], a0, a0 + 90, fill=220, width=2)
                dr.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=255)
            for k in range(13):
                p = 34 + k * (S - 68) / 12
                for (x, y) in ((p, 13.5), (p, S - 13.5), (13.5, p), (S - 13.5, p)):
                    dr.ellipse([x - 3, y - 3, x + 3, y + 3], fill=150)
        bd = lines_img(border2, 0.6)

        def ruling(dr):
            for y in range(44, S - 40, 22):
                dr.line([(38, y), (S - 38, y)], fill=255, width=1)
        rl = lines_img(ruling, 0.5)
        shade = 0.78 + 0.22 * fbm(3, 16)
        bevel = 0.85 + 0.15 * np.clip(1 - (xx + yy) / (2 * S), 0, 1)      # brighter toward the top left
        gold = np.array([0.95, 0.75, 0.3]) * (shade * bevel)[..., None]
        gems = ((xx // 16 + yy // 16) % 2 == 0)[..., None]
        gemcol = np.where(gems, np.array([0.2, 0.6, 0.28]), np.array([0.75, 0.12, 0.16]))
        col = np.where(((bd > 0.35) & (bd < 0.62))[..., None], gemcol, gold)
        ink = np.clip(rl, 0, 1) * 0.16 * (1 - np.clip(bd * 2, 0, 1))
        col = col * (1 - ink[..., None]) + np.array([0.3, 0.18, 0.08]) * ink[..., None]
        save_rgba(col, np.clip(np.clip(bd * 1.4, 0, 1) + ink, 0, 1), "f_manuscript.png")

    # hologram grid (RGBA)
    grid = np.maximum(np.exp(-((xx % 24) ** 2) / 2), np.exp(-((yy % 24) ** 2) / 2)) * 0.7
    scan = (np.sin(yy * 1.2) * 0.5 + 0.5) * 0.15
    save_rgba(np.dstack([np.full((S, S), 0.4), np.ones((S, S)), np.ones((S, S))]), np.clip(grid + scan, 0, 1), "f_holo.png")
    # redone: a fine grid with brighter major lines, dots at the crossings, a diagonal light sweep and a soft edge
    with local_noise(SEED + 7):
        minor = np.maximum(np.exp(-(((xx + 8) % 16 - 8) ** 2) / 0.9), np.exp(-(((yy + 8) % 16 - 8) ** 2) / 0.9))
        major = np.maximum(np.exp(-(((xx + 32) % 64 - 32) ** 2) / 2.5), np.exp(-(((yy + 32) % 64 - 32) ** 2) / 2.5))
        dots = np.exp(-(((xx % 16 - 8) ** 2) + ((yy % 16 - 8) ** 2)) / 2.5)
        sweep = np.exp(-(((xx - yy) / S - 0.15) ** 2) / 0.012)
        scan = (np.sin(yy * 1.2) * 0.5 + 0.5) * 0.1
        vign = 1 - np.clip(np.hypot(xx - S / 2, yy - S / 2) / (S * 0.72), 0, 1) ** 3 * 0.5
        a = np.clip(minor * 0.4 + major * 0.75 + dots * 0.3 + sweep * 0.22 + scan, 0, 1) * vign
        col = lerp_colors(np.clip(major + sweep * 0.5, 0, 1), [(0, (0.3, 0.92, 1.0)), (1, (0.9, 1.0, 1.0))])
        save_rgba(col, a, "f_holo.png")

    # sparks (RGBA)
    m = np.zeros((S, S))
    for _ in range(25):
        x, y = rng.uniform(0, S, 2)
        a0 = rng.uniform(0, 2 * math.pi)
        L = rng.uniform(8, 26)
        for t2 in np.linspace(0, 1, 30):
            px, py = int(x + math.cos(a0) * L * t2) % S, int(y + math.sin(a0) * L * t2) % S
            m[py, px] = max(m[py, px], 1 - t2)
    m = np.clip(m + gaussian_filter(m, 1.5) * 3, 0, 1)
    save_rgba(np.dstack([np.ones((S, S)), np.full((S, S), 0.85), np.full((S, S), 0.4)]), m, "f_sparks.png")
    # redone: embers with a white-hot head, a cooling tail and a soft glow
    with local_noise(SEED + 18):
        m = np.zeros((S, S))
        heads = np.zeros((S, S))
        for _ in range(46):
            x, y = rng.uniform(0, S, 2)
            a0 = rng.uniform(0, 2 * math.pi)
            L = rng.uniform(6, 34) * (1.6 if rng.random() < 0.15 else 1.0)
            for t2 in np.linspace(0, 1, 40):
                px, py = int(x + math.cos(a0) * L * t2) % S, int(y + math.sin(a0) * L * t2) % S
                m[py, px] = max(m[py, px], (1 - t2) ** 1.5)
            heads[int(y) % S, int(x) % S] = 1
        heads = np.clip(gaussian_filter(heads, 1.6) * 14, 0, 1)
        glow = np.clip(gaussian_filter(m, 2.5) * 3.5, 0, 1)
        alpha = np.clip(m + heads + glow * 0.8, 0, 1)
        rgb = lerp_colors(np.clip(heads + m * 0.5, 0, 1), [(0, (1.0, 0.55, 0.15)), (0.6, (1.0, 0.85, 0.4)), (1, (1.0, 0.98, 0.85))])
        save_rgba(rgb, alpha, "f_sparks.png")


def smoothstep_np(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def face_cinder(i):
    d1, d2, cell, _ = voronoi(8 + i, 0)
    n = cell.max() + 1
    plate = (0.10 + rng.random(n) * 0.06)[cell] + (fbm(5, 6) - 0.5) * 0.08
    seam = np.exp(-((d2 - d1) ** 2) / 3.0)
    heat = gaussian_filter(seam, 3)
    base = np.dstack([plate * 1.05, plate, plate * 0.95])
    lava = lerp_colors(np.clip(seam, 0, 1), [(0, (0.5, 0.06, 0.0)), (0.6, (1.0, 0.45, 0.05)), (1, (1.0, 0.85, 0.4))])
    a = np.clip(seam * 1.2 + heat * 0.8, 0, 1)[..., None]
    rgb = base * (1 - a) + lava * a
    # rivets
    yy, xx = np.mgrid[0:S, 0:S]
    riv = np.zeros((S, S))
    for (x, y) in [(20, 20), (S - 20, 20), (20, S - 20), (S - 20, S - 20)]:
        riv += np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / 18.0)
    rgb = np.clip(rgb + riv[..., None] * 0.35, 0, 1)
    emi = np.clip(seam + heat * 0.6, 0, 1)
    bump = np.clip(0.6 - seam * 0.5 + riv * 0.4, 0, 1)
    return rgb, emi, bump



def face_frostvein(i):
    ice = warp(fbm(5, 4), 10)
    base = lerp_colors(ice, [(0, (0.55, 0.72, 0.85)), (1, (0.85, 0.94, 1.0))]) * 0.55
    c, _ = crack_field(9 + i, 10, 1.8)
    glow = gaussian_filter(c, 2.0)
    a = np.clip(c + glow * 0.8, 0, 1)[..., None]
    rgb = base * (1 - a) + np.array([0.7, 0.95, 1.0]) * a
    return rgb, np.clip(c + glow * 0.6, 0, 1), np.clip(0.55 + ice * 0.3 - c * 0.3, 0, 1)


def face_necrotic(i):
    bone = fbm(6, 5)
    base = lerp_colors(bone, [(0, (0.04, 0.05, 0.04)), (1, (0.16, 0.18, 0.14))])
    lines = magic_circle(runes=8 + 2 * i, width=2)
    glow = gaussian_filter(lines, 3.0)
    a = np.clip(lines + glow * 1.4, 0, 1)[..., None]
    rgb = base * (1 - a) + np.array([0.55, 1.0, 0.45]) * a
    return rgb, np.clip(lines * 0.9 + glow, 0, 1), np.clip(0.5 + bone * 0.4 - lines * 0.3, 0, 1)
    # redone: carved into the bone and lit from within, like the arcane circle
    with local_noise(SEED + 11):
        core, halo, lip = channel(lines)
        flow = 0.7 + 0.6 * fbm(3, 5)
        dust = np.clip(gaussian_filter((rng.random((S, S)) > 0.993) * 0.9, 0.8) * 6, 0, 1) * (1 - np.clip(lines * 2, 0, 1))
        a = np.clip(core * flow + halo * 0.75 + dust * 0.5, 0, 1)[..., None]
        rgb = base * (1 - a) + np.array([0.55, 1.0, 0.45]) * a
        rgb = rgb + (core * flow)[..., None] * np.array([0.45, 0.0, 0.5])
        rgb = rgb * (1 - 0.45 * lip * (1 - core))[..., None]
        emi = np.clip(core * flow * 1.1 + halo * 0.55 + dust * 0.4, 0, 1)
        bump = np.clip(0.5 + bone * 0.45 - core * 0.5 - lip * 0.2, 0, 1)
    return rgb, emi, bump


def face_circuit(i):
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    def traces(dr):
        for _ in range(18 + 3 * i):
            x, y = random.randrange(0, S, 8), random.randrange(0, S, 8)
            for _ in range(random.randint(3, 7)):
                d = random.choice([(1, 0), (0, 1), (-1, 0), (0, -1), (1, 1), (1, -1)])
                L = random.randrange(16, 64, 8)
                nx, ny = x + d[0] * L, y + d[1] * L
                dr.line([(x, y), (nx, ny)], fill=255, width=2)
                x, y = nx, ny
            dr.ellipse([x - 4, y - 4, x + 4, y + 4], outline=255, width=2)
    t = lines_img(traces, 0.5)
    glow = gaussian_filter(t, 2.0)
    base = np.full((S, S, 3), 0.03) + ((xx // 4 + yy // 4) % 2)[..., None] * 0.015
    a = np.clip(t + glow, 0, 1)[..., None]
    rgb = base * (1 - a) + np.array([0.35, 0.95, 1.0]) * a
    return rgb, np.clip(t + glow * 0.6, 0, 1), np.clip(0.5 + t * 0.4, 0, 1)
    # redone: a real board (chips with pins, traces of a few widths, pads and vias), lit from within
    with local_noise(SEED + 12):
        t = lines_img(lambda dr: circuit_board(dr, 2 + (i % 2), 16 + 3 * i), 0.5)
        core, halo, lip = channel(t, 2.2)
        base = np.full((S, S, 3), 0.03) + (((xx // 4 + yy // 4) % 2) * 0.02)[..., None]
        a = np.clip(core + halo * 0.7, 0, 1)[..., None]
        rgb = base * (1 - a) + np.array([0.35, 0.95, 1.0]) * a + core[..., None] * np.array([0.5, 0.05, 0.0])
        emi = np.clip(core * 1.05 + halo * 0.5, 0, 1)
        bump = np.clip(0.5 + core * 0.45, 0, 1)
    return rgb, emi, bump


def face_bloodvein(i):
    flesh = warp(fbm(5, 4), 14)
    base = lerp_colors(flesh, [(0, (0.08, 0.0, 0.01)), (1, (0.28, 0.03, 0.05))])
    d1, d2, _, _ = voronoi(10 + 2 * i, jitter_warp=16)
    v = np.exp(-((d2 - d1) ** 2) / 2.5) * (fbm(3, 4) > 0.3)
    glow = gaussian_filter(v, 2.5)
    a = np.clip(v + glow, 0, 1)[..., None]
    rgb = base * (1 - a) + np.array([1.0, 0.15, 0.12]) * a
    return rgb, np.clip(v + glow * 0.7, 0, 1), np.clip(0.5 + flesh * 0.3 + v * 0.3, 0, 1)

GLOW_SYSTEMS = {
    "molten": face_molten,
    "arcane": face_arcane,
    "biolum": face_biolum,
    "starforged": face_starforged,
    "prism": face_prism,
    "cinder": face_cinder,
    "frostvein": face_frostvein,
    "necrotic": face_necrotic,
    "circuit": face_circuit,
    "bloodvein": face_bloodvein,
}
VARIANTS = 4


def glow_faces():
    for key, fn in GLOW_SYSTEMS.items():
        d = os.path.join(OUT, key)
        os.makedirs(d, exist_ok=True)
        for i in range(VARIANTS):
            rgb, emi, bump = fn(i)
            q = quiet_zone()                      # the number sits in a dimmer pool, so it stays readable
            rgb, emi = rgb * q[..., None], emi * q
            save_rgb(rgb, f"{key}/bg{i}.png")
            save_gray(emi, f"{key}/emi{i}.png")
            save_gray(gaussian_filter(bump, 0.8), f"{key}/bump{i}.png")


# ---------------------------------------------------------------- preview sheet
def preview():
    files = []
    for root, _, names in os.walk(OUT):
        for n in sorted(names):
            if n.endswith(".png") and "emi" not in n and "bump" not in n and n != "preview.png":
                files.append(os.path.join(root, n))
    files.sort()
    cols = 6
    rows = math.ceil(len(files) / cols)
    tile = 160
    sheet = Image.new("RGB", (cols * tile, rows * (tile + 18)), (24, 24, 28))
    dr = ImageDraw.Draw(sheet)
    for k, f in enumerate(files):
        im = Image.open(f).convert("RGBA").resize((tile - 8, tile - 8))
        bg = Image.new("RGBA", im.size, (60, 40, 90, 255))
        bg.alpha_composite(im)
        x, y = (k % cols) * tile + 4, (k // cols) * (tile + 18) + 4
        sheet.paste(bg.convert("RGB"), (x, y))
        dr.text((x, y + tile - 6), os.path.relpath(f, OUT), fill=(220, 220, 230))
    os.makedirs(os.path.join(os.path.dirname(OUT), "previews"), exist_ok=True)
    sheet.save(os.path.join(os.path.dirname(OUT), "previews", "textures.png"))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    crystal_facets()
    frost()
    nebula("nebula1.png", [(0, (0.02, 0.0, 0.06)), (0.5, (0.30, 0.05, 0.45)), (0.8, (0.85, 0.30, 0.65)), (1, (1.0, 0.8, 0.9))])
    nebula("nebula2.png", [(0, (0.0, 0.02, 0.06)), (0.5, (0.02, 0.20, 0.45)), (0.8, (0.20, 0.70, 0.85)), (1, (0.85, 1.0, 1.0))])
    nebula("nebula3.png", [(0, (0.03, 0.0, 0.03)), (0.5, (0.35, 0.05, 0.15)), (0.8, (0.95, 0.45, 0.25)), (1, (1.0, 0.9, 0.7))])
    opal()
    runes_texture()
    smoke()
    kintsugi()
    dragonscale()
    glow_faces()
    forge_textures()
    preview()
    print("done ->", os.path.abspath(OUT))
