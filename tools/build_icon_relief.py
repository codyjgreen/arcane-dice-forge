"""
Bake a 3D beveled normal + dome-height atlas from textures/icons/atlas.png.

Output: textures/icons/atlas_3d.png (1536x1536 RGBA, same 12x12 layout):
  R = surface normal X (0..255 -> -1..+1)
  G = surface normal Y (0..255 -> -1..+1)
  B = dome height / thickness (0..255)
  A = original silhouette alpha (0..255)

Used by scripts/liquid-core.js so every remaining icon-based inclusion is
shaded with true 3D beveled normals, specular highlights and Fresnel rim
instead of a flat silhouette.
"""

import os
import math
import numpy as np
from PIL import Image

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_DIR = os.path.dirname(SCRIPT_DIR)
SRC = os.path.join(REPO_DIR, "textures", "icons", "atlas.png")
DST = os.path.join(REPO_DIR, "textures", "icons", "atlas_3d.png")


def edt_2d(mask):
    """Exact squared Euclidean distance transform (Felzenszwalb & Huttenlocher) in pure numpy."""
    H, W = mask.shape
    INF = 1e9
    # Distance to nearest False (0) pixel
    f = np.where(mask, INF, 0.0).astype(np.float32)

    def edt_1d(arr):
        # arr: (N, M), transform along axis 1
        N, M = arr.shape
        out = np.empty_like(arr)
        v = np.zeros(M, dtype=np.int32)
        z = np.zeros(M + 1, dtype=np.float32)
        for r in range(N):
            row = arr[r]
            k = 0
            v[0] = 0
            z[0] = -INF
            z[1] = INF
            for q in range(1, M):
                fq = row[q]
                while True:
                    vk = v[k]
                    s = ((fq + q * q) - (row[vk] + vk * vk)) / (2.0 * (q - vk))
                    if s <= z[k]:
                        k -= 1
                    else:
                        break
                k += 1
                v[k] = q
                z[k] = s
                z[k + 1] = INF
            k = 0
            for q in range(M):
                while z[k + 1] < q:
                    k += 1
                d = q - v[k]
                out[r, q] = d * d + row[v[k]]
        return out

    d1 = edt_1d(f)
    d2 = edt_1d(d1.T).T
    return np.sqrt(np.maximum(d2, 0.0))


def build_cell_relief(alpha_u8):
    a = alpha_u8.astype(np.float32) / 255.0
    mask = a > 0.35
    if not np.any(mask):
        H, W = a.shape
        out = np.zeros((H, W, 4), dtype=np.uint8)
        out[..., 0] = 128
        out[..., 1] = 128
        return out

    dist = edt_2d(mask)
    # Bevel radius: adapt subtly to icon stroke width so thin icons still get full 3D bevels
    max_d = float(np.percentile(dist[mask], 92))
    bevel_r = max(3.5, min(max_d * 0.95, 16.0))
    u = np.clip(dist / bevel_r, 0.0, 1.0)
    # Cabochon dome: steep beveled edge + rounded crown
    h = np.power(1.0 - np.power(1.0 - u, 2.0), 0.65)
    # Add gentle secondary thickness for thick interiors
    h = np.clip(h * 0.85 + np.clip(dist / 28.0, 0.0, 1.0) * 0.15, 0.0, 1.0)
    # Soften slightly at anti-aliased edge
    h *= np.clip(a * 1.4, 0.0, 1.0)

    # Smooth height once with a tiny 3x3 Gaussian to remove pixel stair-stepping in normals
    p = np.pad(h, 1, mode="edge")
    hs = (
        p[:-2, :-2] + 2 * p[:-2, 1:-1] + p[:-2, 2:]
        + 2 * p[1:-1, :-2] + 4 * p[1:-1, 1:-1] + 2 * p[1:-1, 2:]
        + p[2:, :-2] + 2 * p[2:, 1:-1] + p[2:, 2:]
    ) / 16.0

    # Scharr gradient for crisp 3D normals
    ps = np.pad(hs, 1, mode="edge")
    gx = (
        3 * ps[:-2, 2:] + 10 * ps[1:-1, 2:] + 3 * ps[2:, 2:]
        - 3 * ps[:-2, :-2] - 10 * ps[1:-1, :-2] - 3 * ps[2:, :-2]
    ) / 32.0
    gy = (
        3 * ps[2:, :-2] + 10 * ps[2:, 1:-1] + 3 * ps[2:, 2:]
        - 3 * ps[:-2, :-2] - 10 * ps[:-2, 1:-1] - 3 * ps[:-2, 2:]
    ) / 32.0

    strength = 4.2
    nx = -gx * strength
    ny = gy * strength  # +Y up in shader space (image Y goes down)
    nz = np.ones_like(nx)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    nx *= inv_len
    ny *= inv_len

    out = np.zeros((a.shape[0], a.shape[1], 4), dtype=np.uint8)
    out[..., 0] = np.clip(nx * 127.5 + 127.5, 0, 255).astype(np.uint8)
    out[..., 1] = np.clip(ny * 127.5 + 127.5, 0, 255).astype(np.uint8)
    out[..., 2] = np.clip(hs * 255.0, 0, 255).astype(np.uint8)
    out[..., 3] = alpha_u8
    return out


def main():
    img = Image.open(SRC).convert("RGBA")
    arr = np.array(img)
    H, W, _ = arr.shape
    grid = 12
    cell = W // grid
    out = np.zeros_like(arr)
    for row in range(grid):
        for col in range(grid):
            y0, y1 = row * cell, (row + 1) * cell
            x0, x1 = col * cell, (col + 1) * cell
            out[y0:y1, x0:x1] = build_cell_relief(arr[y0:y1, x0:x1, 3])
    Image.fromarray(out, "RGBA").save(DST, optimize=True)
    print(f"Saved {DST} ({os.path.getsize(DST) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
