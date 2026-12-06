"""
Procedural 3D animated dice-inclusion generator for Arcane Dice Forge.

Run with Blender 5.x headless:
  blender --background --python tools/build_3d_inclusions.py

Exports 18 lightweight, sculpted, keyframe-animated .glb models into
models/inclusions/<name>.glb. Each model:
  - fits inside a radius ~0.46 sphere centered at the origin (safe for d4..d20)
  - uses semantic material names (mat_primary, mat_secondary, mat_accent,
    mat_glow, mat_dark) so the runtime tints every dice set with its own
    incColorA / incColorB / incColorC / incGlow settings
  - embeds a seamless 120-frame (4 s @ 30 fps) looping glTF animation
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_DIR = os.path.dirname(SCRIPT_DIR)
OUT_DIR = os.path.join(REPO_DIR, "models", "inclusions")
os.makedirs(OUT_DIR, exist_ok=True)

FPS = 30
FRAMES = 120  # 4.0 second seamless loop


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = FRAMES


def make_materials():
    """Semantic PBR materials tinted at runtime by scripts/inclusions-3d.js."""
    specs = {
        "mat_primary":   ((0.88, 0.88, 0.92, 1.0), 0.15, 0.28, (0.15, 0.15, 0.18), 0.35),
        "mat_secondary": ((0.45, 0.45, 0.55, 1.0), 0.35, 0.38, (0.08, 0.08, 0.12), 0.20),
        "mat_accent":    ((0.98, 0.86, 0.55, 1.0), 0.88, 0.18, (0.25, 0.22, 0.15), 0.45),
        "mat_glow":      ((1.00, 0.95, 0.85, 1.0), 0.05, 0.12, (1.00, 0.95, 0.85), 2.20),
        "mat_dark":      ((0.03, 0.03, 0.05, 1.0), 0.10, 0.65, (0.00, 0.00, 0.00), 0.00),
    }
    mats = {}
    for name, (base, metal, rough, emi, emi_s) in specs.items():
        m = bpy.data.materials.new(name=name)
        m.use_nodes = True
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = base
            bsdf.inputs["Metallic"].default_value = metal
            bsdf.inputs["Roughness"].default_value = rough
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*emi, 1.0)
                bsdf.inputs["Emission Strength"].default_value = emi_s
        mats[name] = m
    return mats


def link_mesh(name, bm, mat, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    obj.scale = Vector(scale)
    if parent:
        obj.parent = parent
    return obj


def make_empty(name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    if parent:
        obj.parent = parent
    return obj


def bm_sphere(r=1.0, u=16, v=12, scale=(1, 1, 1), offset=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    for vert in bm.verts:
        vert.co.x = vert.co.x * scale[0] + offset[0]
        vert.co.y = vert.co.y * scale[1] + offset[1]
        vert.co.z = vert.co.z * scale[2] + offset[2]
    return bm


def bm_icosphere(r=1.0, subdiv=2, scale=(1, 1, 1), offset=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=r)
    for vert in bm.verts:
        vert.co.x = vert.co.x * scale[0] + offset[0]
        vert.co.y = vert.co.y * scale[1] + offset[1]
        vert.co.z = vert.co.z * scale[2] + offset[2]
    return bm


def bm_cone(r1=0.1, r2=0.0, depth=0.3, segs=12, offset=(0, 0, 0), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    m = Euler(rot, 'XYZ').to_matrix().to_4x4()
    m.translation = Vector(offset)
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    return bm


def bm_box(size=(0.2, 0.2, 0.2), bevel=0.0, offset=(0, 0, 0), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    m = Euler(rot, 'XYZ').to_matrix().to_4x4()
    m.translation = Vector(offset)
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    return bm


def bm_torus(major_r=0.3, minor_r=0.04, maj_segs=28, min_segs=10, flatten_z=1.0):
    bm = bmesh.new()
    rings = []
    for i in range(maj_segs):
        a = 2.0 * math.pi * i / maj_segs
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(min_segs):
            b = 2.0 * math.pi * j / min_segs
            cb, sb = math.cos(b), math.sin(b)
            r = major_r + minor_r * cb
            v = bm.verts.new((r * ca, r * sa, minor_r * sb * flatten_z))
            ring.append(v)
        rings.append(ring)
    for i in range(maj_segs):
        r0 = rings[i]
        r1 = rings[(i + 1) % maj_segs]
        for j in range(min_segs):
            j1 = (j + 1) % min_segs
            bm.faces.new((r0[j], r1[j], r1[j1], r0[j1]))
    return bm


def bm_tube_along(points, radii, segs=10, cap=True):
    """Sweep a circular cross-section along 3D polyline points with per-point radius."""
    bm = bmesh.new()
    rings = []
    n = len(points)
    prev_up = Vector((0, 0, 1))
    for i, (pt, rad) in enumerate(zip(points, radii)):
        p = Vector(pt)
        if i == 0:
            tang = (Vector(points[1]) - p).normalized()
        elif i == n - 1:
            tang = (p - Vector(points[i - 1])).normalized()
        else:
            tang = (Vector(points[i + 1]) - Vector(points[i - 1])).normalized()
        if abs(tang.dot(prev_up)) > 0.95:
            prev_up = Vector((1, 0, 0))
        side = tang.cross(prev_up).normalized()
        up = side.cross(tang).normalized()
        prev_up = up
        ring = []
        for j in range(segs):
            a = 2.0 * math.pi * j / segs
            v = p + (side * math.cos(a) + up * math.sin(a)) * rad
            ring.append(bm.verts.new(v))
        rings.append(ring)
    for i in range(n - 1):
        for j in range(segs):
            j1 = (j + 1) % segs
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][j1], rings[i][j1]))
    if cap and len(rings) >= 2:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return bm


def key_spin_z(obj, turns=1.0, tilt_x=0.0, tilt_y=0.0, samples=25):
    for k in range(samples):
        f = 1 + int(round((FRAMES - 1) * k / (samples - 1)))
        t = k / (samples - 1)
        obj.rotation_euler = Euler((tilt_x, tilt_y, turns * 2.0 * math.pi * t), 'XYZ')
        obj.keyframe_insert("rotation_euler", frame=f)


def key_func(obj, fn, samples=25):
    """Evaluate fn(obj, t_0_to_1) and keyframe loc/rot/scale smoothly."""
    for k in range(samples):
        f = 1 + int(round((FRAMES - 1) * k / (samples - 1)))
        t = k / (samples - 1)
        fn(obj, t)
        obj.keyframe_insert("location", frame=f)
        obj.keyframe_insert("rotation_euler", frame=f)
        obj.keyframe_insert("scale", frame=f)


def export_glb(name):
    path = os.path.join(OUT_DIR, f"{name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_animations=True,
        export_frame_range=True,
        export_frame_step=1,
        export_force_sampling=True,
        export_materials='EXPORT',
        export_normals=True,
    )
    size_kb = os.path.getsize(path) / 1024.0
    print(f"  exported {name}.glb ({size_kb:.1f} KB)")


# ============================================================================
# 1. SKULL (articulated chattering jaw + glowing eye embers)
# ============================================================================
def build_skull(mats):
    root = make_empty("skull_root")
    # Angular gothic cranium (stronger cheekbones, deep brow, hollowed temples)
    bm = bm_sphere(r=0.23, u=22, v=16)
    for v in bm.verts:
        x, y, z = v.co
        y *= 1.18
        z *= 1.08
        # Narrow temples slightly & push cheekbones out
        if z < 0.04 and z > -0.10 and abs(x) > 0.11:
            x *= 1.12
            y -= 0.025
        elif z > 0.05 and abs(x) > 0.14:
            x *= 0.92
        # Sharp taper toward maxilla / upper jaw
        if z < -0.02:
            t = min((-z - 0.02) / 0.22, 1.0)
            x *= 1.0 - 0.44 * t
            if y < 0.0:
                y *= 1.0 - 0.08 * t
        # Pronounced angular brow ridge
        if y < -0.08 and 0.02 < z < 0.11:
            y -= 0.052 * math.exp(-((z - 0.065) / 0.032) ** 2) * (1.0 - 0.35 * abs(x) / 0.22)
        # Deep, dramatic eye sockets
        for sx in (-0.085, 0.085):
            d = math.hypot((x - sx) * 0.95, (z - 0.002) * 1.1)
            if y < -0.08 and d < 0.082:
                y += 0.115 * (1.0 - d / 0.082) ** 1.4
        # Sharp triangular nasal cavity
        if y < -0.12 and abs(x) < 0.042 and -0.115 < z < -0.02:
            y += 0.085 * (1.0 - abs(x) / 0.042)
        v.co = Vector((x, y, z + 0.08))
    link_mesh("cranium", bm, mats["mat_primary"], root, smooth=False)

    # Larger dark eye cavities + intense glowing ember pupils + nasal hollow
    link_mesh("nasal_void", bm_cone(0.032, 0.004, 0.075, 4, offset=(0, -0.20, 0.015), rot=(0, 0, math.pi / 4)),
              mats["mat_dark"], root, smooth=False)
    for i, sx in enumerate((-0.085, 0.085)):
        link_mesh(f"socket_{i}", bm_sphere(0.062, 12, 8, scale=(1.05, 0.75, 0.92)), mats["mat_dark"], root, loc=(sx, -0.185, 0.082))
        orb = link_mesh(f"ember_{i}", bm_sphere(0.030, 10, 8), mats["mat_glow"], root, loc=(sx, -0.215, 0.082))
        key_func(orb, lambda o, t, ph=i * 0.5: setattr(o, "scale", Vector((1, 1, 1)) * (0.85 + 0.40 * math.sin(2 * math.pi * (t * 2 + ph)) ** 2)), samples=17)

    # Sharp upper teeth row
    for k in range(-2, 3):
        link_mesh(f"tooth_u_{k}", bm_box((0.024, 0.026, 0.048), 0.004), mats["mat_accent"], root,
                  loc=(k * 0.032, -0.205 + abs(k) * 0.016, -0.115), smooth=False)

    # Articulated angular lower jaw
    jaw_pivot = make_empty("jaw_pivot", root, loc=(0, -0.04, -0.09))
    jbm = bm_box((0.19, 0.21, 0.070), 0.018, offset=(0, -0.095, -0.085))
    link_mesh("jaw", jbm, mats["mat_secondary"], jaw_pivot, smooth=False)
    for k in range(-2, 3):
        link_mesh(f"tooth_l_{k}", bm_box((0.022, 0.022, 0.038), 0.004), mats["mat_accent"], jaw_pivot,
                  loc=(k * 0.030, -0.165 + abs(k) * 0.014, -0.038), smooth=False)
    key_func(jaw_pivot, lambda o, t: setattr(o, "rotation_euler", Euler((-0.08 - 0.28 * (0.5 - 0.5 * math.cos(2 * math.pi * t * 2.0)), 0, 0), 'XYZ')), samples=25)
    key_func(root, lambda o, t: (
        setattr(o, "rotation_euler", Euler((0.06 * math.sin(2 * math.pi * t), 0, 2 * math.pi * t), 'XYZ')),
        setattr(o, "location", Vector((0, 0, 0.03 * math.sin(2 * math.pi * t * 2))))
    ), samples=25)


# ============================================================================
# 2. DRAGON HEAD (ferocious angular faceted dragon + roaring jaw + glowing eyes)
# ============================================================================
def build_dragon(mats):
    root = make_empty("dragon_root")
    # Faceted angular skull & tapered ridged snout
    bm = bm_icosphere(0.165, subdiv=1, scale=(0.95, 1.35, 0.85), offset=(0, 0.06, 0.06))
    link_mesh("head", bm, mats["mat_primary"], root, smooth=False)
    snout = bm_cone(0.12, 0.055, 0.30, segs=6, offset=(0, -0.17, 0.035), rot=(math.pi / 2, 0, math.pi / 6))
    for v in snout.verts:
        v.co.z *= 0.68
    link_mesh("snout", snout, mats["mat_primary"], root, smooth=False)
    # Nose horn
    link_mesh("nose_horn", bm_cone(0.022, 0.002, 0.085, 5, offset=(0, -0.28, 0.085), rot=(-0.35, 0, 0)),
              mats["mat_accent"], root, smooth=False)

    # Sweeping twin curved horns + cheek frills + fierce brows + glowing eyes + fangs
    for sgn in (-1, 1):
        pts = [
            (sgn * 0.08, 0.08, 0.13),
            (sgn * 0.17, 0.19, 0.22),
            (sgn * 0.23, 0.32, 0.27),
            (sgn * 0.20, 0.42, 0.35),
        ]
        rads = [0.046, 0.035, 0.022, 0.005]
        link_mesh(f"horn_{sgn}", bm_tube_along(pts, rads, segs=6), mats["mat_accent"], root, smooth=False)
        # Cheek frill spike
        link_mesh(f"frill_{sgn}", bm_cone(0.028, 0.003, 0.16, 5, offset=(sgn * 0.17, 0.14, 0.02), rot=(1.2, 0, sgn * -0.65)),
                  mats["mat_secondary"], root, smooth=False)
        # Sharp angled brow ridge
        link_mesh(f"brow_{sgn}", bm_box((0.052, 0.16, 0.036), 0.005, offset=(sgn * 0.095, -0.07, 0.11), rot=(0.22, sgn * -0.25, sgn * 0.28)),
                  mats["mat_secondary"], root, smooth=False)
        # Glowing dragon eye in dark socket
        link_mesh(f"eye_s_{sgn}", bm_sphere(0.038, 10, 8), mats["mat_dark"], root, loc=(sgn * 0.105, -0.075, 0.068))
        link_mesh(f"eye_{sgn}", bm_sphere(0.028, 10, 8), mats["mat_glow"], root, loc=(sgn * 0.118, -0.088, 0.068))
        # Upper fangs
        link_mesh(f"fang_{sgn}", bm_cone(0.017, 0.002, 0.078, 5, offset=(sgn * 0.055, -0.26, -0.025), rot=(math.pi, 0, 0)),
                  mats["mat_accent"], root, smooth=False)

    # Dorsal crest spikes
    for k in range(4):
        link_mesh(f"crest_{k}", bm_cone(0.028 - k * 0.003, 0.002, 0.11 - k * 0.012, 5,
                                        offset=(0, 0.04 + k * 0.08, 0.18 - k * 0.018), rot=(-0.45, 0, 0)),
                  mats["mat_accent"], root, smooth=False)

    # Glowing fire core in throat
    throat = link_mesh("throat", bm_sphere(0.070, 10, 8), mats["mat_glow"], root, loc=(0, -0.11, -0.03))
    key_func(throat, lambda o, t: setattr(o, "scale", Vector((1, 1, 1)) * (0.75 + 0.50 * math.sin(2 * math.pi * t * 2) ** 2)), samples=17)

    # Articulated lower jaw with lower fangs
    jaw = make_empty("dragon_jaw", root, loc=(0, -0.02, -0.04))
    jbm = bm_cone(0.095, 0.042, 0.27, segs=6, offset=(0, -0.14, -0.035), rot=(math.pi / 2, 0, math.pi / 6))
    for v in jbm.verts:
        v.co.z *= 0.62
    link_mesh("jaw_mesh", jbm, mats["mat_secondary"], jaw, smooth=False)
    for sgn in (-1, 1):
        link_mesh(f"lfang_{sgn}", bm_cone(0.013, 0.002, 0.055, 5, offset=(sgn * 0.042, -0.23, 0.005)),
                  mats["mat_accent"], jaw, smooth=False)
    key_func(jaw, lambda o, t: setattr(o, "rotation_euler", Euler((-0.10 - 0.36 * (0.5 - 0.5 * math.cos(2 * math.pi * t * 2)), 0, 0), 'XYZ')), samples=25)
    key_func(root, lambda o, t: (
        setattr(o, "rotation_euler", Euler((0.12 * math.sin(2 * math.pi * t), 0, 2 * math.pi * t), 'XYZ')),
        setattr(o, "location", Vector((0, 0, 0.025 * math.sin(2 * math.pi * t * 2))))
    ), samples=25)


# ============================================================================
# 3. ROSE (multi-whorl 3D cupped petals breathing + thorny stem)
# ============================================================================
def build_rose(mats):
    root = make_empty("rose_root")
    # Curved stem
    pts = [(0, 0, -0.38), (0.02, 0.01, -0.24), (-0.01, 0, -0.08), (0, 0, 0.04)]
    rads = [0.016, 0.019, 0.022, 0.026]
    link_mesh("stem", bm_tube_along(pts, rads, segs=8), mats["mat_secondary"], root)
    # Two leaves
    for sgn, z0 in ((-1, -0.22), (1, -0.15)):
        lbm = bm_sphere(0.08, 10, 8, scale=(1.4, 0.55, 0.16), offset=(sgn * 0.085, 0, z0))
        link_mesh(f"leaf_{sgn}", lbm, mats["mat_secondary"], root, rot=(0.2, sgn * -0.4, 0))
    # Glowing bud heart
    link_mesh("bud", bm_sphere(0.065, 14, 10, scale=(1, 1, 1.25), offset=(0, 0, 0.12)), mats["mat_glow"], root)

    # 3 concentric whorls of cupped 3D petals
    whorls = [
        (5, 0.085, 0.14, 0.25, 0.11, mats["mat_primary"]),
        (6, 0.145, 0.12, 0.55, 0.145, mats["mat_primary"]),
        (7, 0.205, 0.09, 0.88, 0.175, mats["mat_secondary"]),
    ]
    for wi, (count, rad, zoff, tilt, psize, mat) in enumerate(whorls):
        for i in range(count):
            ang = 2 * math.pi * (i / count) + wi * 0.55
            piv = make_empty(f"petal_piv_{wi}_{i}", root,
                             loc=(math.cos(ang) * rad * 0.55, math.sin(ang) * rad * 0.55, zoff),
                             rot=(0, 0, ang))
            # Cupped petal mesh
            pbm = bm_sphere(psize, 10, 8, scale=(0.30, 0.85, 1.05))
            for v in pbm.verts:
                # curl outward at top
                if v.co.z > 0:
                    v.co.x += 0.35 * (v.co.z / psize) ** 2 * psize
                v.co.z += psize * 0.45
                v.co.x += rad * 0.35
            link_mesh(f"petal_{wi}_{i}", pbm, mat, piv)
            key_func(piv, lambda o, t, a=ang, tl=tilt, w=wi: setattr(
                o, "rotation_euler", Euler((0, tl + (0.06 + 0.05 * w) * math.sin(2 * math.pi * t * 2), a), 'XYZ')
            ), samples=17)

    key_spin_z(root, turns=1.0, tilt_x=0.22, samples=25)


# ============================================================================
# 4. SWORD (beveled broadsword + twin counter-rotating runic rings)
# ============================================================================
def build_sword(mats):
    root = make_empty("sword_root")
    # Diamond-section tapered blade
    bm = bmesh.new()
    sections = [
        (-0.08, 0.058, 0.022),
        (0.18, 0.048, 0.018),
        (0.32, 0.032, 0.013),
        (0.41, 0.001, 0.001),
    ]
    rings = []
    for z, w, th in sections:
        rings.append([
            bm.verts.new((w, 0, z)),
            bm.verts.new((0, th, z)),
            bm.verts.new((-w, 0, z)),
            bm.verts.new((0, -th, z)),
        ])
    for i in range(len(rings) - 1):
        for j in range(4):
            j1 = (j + 1) % 4
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][j1], rings[i][j1]))
    bm.faces.new(list(reversed(rings[0])))
    link_mesh("blade", bm, mats["mat_primary"], root, smooth=False)

    # Crossguard
    link_mesh("guard", bm_box((0.28, 0.045, 0.045), 0.012, offset=(0, 0, -0.095)), mats["mat_accent"], root)
    for sgn in (-1, 1):
        link_mesh(f"quillon_{sgn}", bm_icosphere(0.032, 1, offset=(sgn * 0.145, 0, -0.095)), mats["mat_glow"], root, smooth=False)
    # Grip & pommel
    link_mesh("grip", bm_cone(0.024, 0.028, 0.18, 10, offset=(0, 0, -0.20)), mats["mat_secondary"], root)
    link_mesh("pommel", bm_icosphere(0.046, 1, offset=(0, 0, -0.32)), mats["mat_accent"], root, smooth=False)

    # Two counter-rotating arcane rings
    for idx, (r, tx, dir_s) in enumerate(((0.24, 0.55, 1.0), (0.31, -0.65, -1.0))):
        ring = link_mesh(f"arc_ring_{idx}", bm_torus(r, 0.014, 28, 8), mats["mat_glow"], root)
        key_func(ring, lambda o, t, tx0=tx, d=dir_s: setattr(
            o, "rotation_euler", Euler((tx0, 0.3 * math.sin(2 * math.pi * t), d * 2 * math.pi * t), 'XYZ')
        ), samples=25)

    key_func(root, lambda o, t: (
        setattr(o, "rotation_euler", Euler((0.15, 0.12 * math.sin(2 * math.pi * t), 2 * math.pi * t), 'XYZ')),
        setattr(o, "location", Vector((0, 0, 0.035 * math.sin(2 * math.pi * t * 2))))
    ), samples=25)


# ============================================================================
# 5. CROWN (royal circlet + 6 gothic spires + floating central crystal)
# ============================================================================
def build_crown(mats):
    root = make_empty("crown_root")
    link_mesh("band", bm_torus(0.24, 0.048, 30, 10, flatten_z=1.5), mats["mat_accent"], root, loc=(0, 0, -0.06))
    for i in range(6):
        a = 2 * math.pi * i / 6
        x, y = math.cos(a) * 0.23, math.sin(a) * 0.23
        link_mesh(f"spire_{i}", bm_cone(0.052, 0.010, 0.22, 6, offset=(x, y, 0.08)), mats["mat_accent"], root, smooth=False)
        link_mesh(f"finial_{i}", bm_icosphere(0.030, 1, offset=(x, y, 0.20)), mats["mat_glow"], root, smooth=False)
        link_mesh(f"gem_{i}", bm_icosphere(0.026, 1, offset=(math.cos(a) * 0.285, math.sin(a) * 0.285, -0.06)),
                  mats["mat_primary"], root, smooth=False)

    # Levitating faceted royal jewel in center
    jewel = link_mesh("center_gem", bm_icosphere(0.095, 1, scale=(0.85, 0.85, 1.35)), mats["mat_glow"], root, smooth=False)
    key_func(jewel, lambda o, t: (
        setattr(o, "location", Vector((0, 0, 0.08 + 0.05 * math.sin(2 * math.pi * t * 2)))),
        setattr(o, "rotation_euler", Euler((0, 0, -2 * math.pi * t * 2), 'XYZ'))
    ), samples=25)
    key_spin_z(root, turns=1.0, tilt_x=0.25, samples=25)


# ============================================================================
# 6. HOURGLASS (brass frame + glass bulbs + falling glowing sand grains)
# ============================================================================
def build_hourglass(mats):
    root = make_empty("hourglass_root")
    for sgn in (-1, 1):
        link_mesh(f"cap_{sgn}", bm_cone(0.22, 0.20, 0.045, 8, offset=(0, 0, sgn * 0.34)), mats["mat_accent"], root, smooth=False)
        # Glass bulb
        link_mesh(f"bulb_{sgn}", bm_cone(0.16 if sgn < 0 else 0.025, 0.025 if sgn < 0 else 0.16, 0.27, 16, offset=(0, 0, sgn * 0.16)),
                  mats["mat_primary"], root)
    # 4 slim brass pillars
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        link_mesh(f"pillar_{i}", bm_cone(0.016, 0.016, 0.66, 8, offset=(math.cos(a) * 0.18, math.sin(a) * 0.18, 0)),
                  mats["mat_secondary"], root)
    # Sand mounds
    link_mesh("sand_top", bm_cone(0.02, 0.11, 0.12, 12, offset=(0, 0, 0.11)), mats["mat_glow"], root)
    link_mesh("sand_bot", bm_cone(0.13, 0.02, 0.13, 12, offset=(0, 0, -0.24)), mats["mat_glow"], root)

    # 5 animated falling sand grains looping through the neck
    for i in range(5):
        g = link_mesh(f"grain_{i}", bm_icosphere(0.018, 1), mats["mat_glow"], root, smooth=False)
        key_func(g, lambda o, t, ph=i / 5.0: (
            setattr(o, "location", Vector((0, 0, 0.04 - ((t * 3.0 + ph) % 1.0) * 0.26))),
            setattr(o, "scale", Vector((1, 1, 1)) * (0.6 + 0.6 * math.sin(math.pi * ((t * 3.0 + ph) % 1.0))))
        ), samples=37)

    key_spin_z(root, turns=1.0, tilt_x=0.22, samples=25)


# ============================================================================
# 7. POTION FLASK (round alchemical flask + cork + rising 3D bubbles)
# ============================================================================
def build_potion(mats):
    root = make_empty("potion_root")
    # Flask belly + glowing potion core
    link_mesh("flask_body", bm_sphere(0.24, 20, 14, offset=(0, 0, -0.07)), mats["mat_primary"], root)
    link_mesh("flask_neck", bm_cone(0.072, 0.062, 0.18, 14, offset=(0, 0, 0.21)), mats["mat_primary"], root)
    link_mesh("flask_lip", bm_torus(0.072, 0.018, 18, 8), mats["mat_accent"], root, loc=(0, 0, 0.29))
    link_mesh("cork", bm_cone(0.052, 0.062, 0.08, 12, offset=(0, 0, 0.33)), mats["mat_secondary"], root)
    # Decorative brass harness rings
    link_mesh("harness", bm_torus(0.245, 0.016, 24, 8), mats["mat_accent"], root, loc=(0, 0, -0.07))

    # 6 rising animated 3D bubbles inside/around the flask
    for i in range(6):
        ang = i * 1.05
        rr = 0.07 + 0.06 * (i % 2)
        b = link_mesh(f"bubble_{i}", bm_sphere(0.032 + 0.012 * (i % 3), 10, 8), mats["mat_glow"], root)
        key_func(b, lambda o, t, a=ang, r=rr, ph=i / 6.0: (
            setattr(o, "location", Vector((math.cos(a + t * 4) * r, math.sin(a + t * 4) * r, -0.22 + ((t * 2.0 + ph) % 1.0) * 0.36))),
            setattr(o, "scale", Vector((1, 1, 1)) * math.sin(math.pi * ((t * 2.0 + ph) % 1.0)))
        ), samples=31)

    key_func(root, lambda o, t: (
        setattr(o, "rotation_euler", Euler((0.18 * math.sin(2 * math.pi * t), 0.14 * math.cos(2 * math.pi * t), 2 * math.pi * t), 'XYZ')),
        setattr(o, "location", Vector((0, 0, 0.03 * math.sin(2 * math.pi * t * 2))))
    ), samples=25)


# ============================================================================
# 8. CRYSTAL CLUSTER (faceted multi-spire quartz + orbiting shards)
# ============================================================================
def bm_crystal_spire(r=0.08, h=0.35):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=r, radius2=r * 0.85, depth=h * 0.72)
    tip = bmesh.new()
    bmesh.ops.create_cone(tip, cap_ends=True, segments=6, radius1=r * 0.85, radius2=0.002, depth=h * 0.35)
    bmesh.ops.transform(tip, matrix=Matrix.Translation((0, 0, h * 0.53)), verts=tip.verts)
    for v in tip.verts:
        bm.verts.new(v.co)
    bm.verts.ensure_lookup_table()
    # simpler: build clean single hexagonal prism+pyramid directly
    bm.free()
    tip.free()
    bm = bmesh.new()
    z_bot, z_mid, z_top = -h * 0.45, h * 0.25, h * 0.55
    r_bot = [bm.verts.new((math.cos(i * math.pi / 3) * r, math.sin(i * math.pi / 3) * r, z_bot)) for i in range(6)]
    r_mid = [bm.verts.new((math.cos(i * math.pi / 3) * r * 0.9, math.sin(i * math.pi / 3) * r * 0.9, z_mid)) for i in range(6)]
    v_tip = bm.verts.new((0, 0, z_top))
    bm.faces.new(list(reversed(r_bot)))
    for i in range(6):
        i1 = (i + 1) % 6
        bm.faces.new((r_bot[i], r_bot[i1], r_mid[i1], r_mid[i]))
        bm.faces.new((r_mid[i], r_mid[i1], v_tip))
    return bm


def build_crystal(mats):
    root = make_empty("crystal_root")
    # Central main spire
    link_mesh("spire_main", bm_crystal_spire(0.105, 0.56), mats["mat_primary"], root, loc=(0, 0, 0.02), smooth=False)
    # 5 angled secondary spires
    for i in range(5):
        a = 2 * math.pi * i / 5 + 0.3
        mat = mats["mat_secondary"] if i % 2 else mats["mat_primary"]
        link_mesh(f"spire_{i}", bm_crystal_spire(0.068 + 0.012 * (i % 2), 0.38 + 0.06 * (i % 2)), mat, root,
                  loc=(math.cos(a) * 0.11, math.sin(a) * 0.11, -0.06),
                  rot=(math.sin(a) * 0.55, -math.cos(a) * 0.55, a), smooth=False)
    # 3 glowing orbiting crystal shards
    for i in range(3):
        sh = link_mesh(f"shard_{i}", bm_crystal_spire(0.032, 0.13), mats["mat_glow"], root, smooth=False)
        key_func(sh, lambda o, t, idx=i: (
            setattr(o, "location", Vector((
                math.cos(2 * math.pi * t + idx * 2.094) * 0.30,
                math.sin(2 * math.pi * t + idx * 2.094) * 0.30,
                0.08 * math.sin(4 * math.pi * t + idx * 1.7)
            ))),
            setattr(o, "rotation_euler", Euler((0.4, 0.3, -2 * math.pi * t * 2 + idx), 'XYZ'))
        ), samples=25)
    key_spin_z(root, turns=1.0, tilt_x=0.18, samples=25)


# ============================================================================
# 9. HEART (sculpted 3D heart + aortic crown + true lub-dub beat animation)
# ============================================================================
def build_heart(mats):
    root = make_empty("heart_root")
    bm = bm_sphere(0.28, 28, 22)
    for v in bm.verts:
        x, y, z = v.co
        # Parametric heart deformation
        r = max(v.co.length, 1e-4)
        nx, ny, nz = x / r, y / r, z / r
        # Pinch bottom tip, cleft top center, flatten front-to-back (Y)
        hx = nx * 0.29 * (1.0 - 0.35 * max(-nz, 0.0))
        hz = nz * 0.30 + 0.11 * math.sqrt(max(abs(nx), 0.001)) - 0.08 * (1.0 - abs(nx)) * max(nz, 0.0)
        hy = ny * 0.17 * (1.0 - 0.25 * max(-nz, 0.0))
        v.co = Vector((hx, hy, hz))
    heart = link_mesh("heart_body", bm, mats["mat_primary"], root)
    # Aortic crown tubes on top
    for i, (x0, a) in enumerate(((-0.06, -0.3), (0.04, 0.2))):
        link_mesh(f"aorta_{i}", bm_cone(0.042, 0.034, 0.14, 10, offset=(x0, 0, 0.24), rot=(0, a, 0)),
                  mats["mat_secondary"], root)
    # Glowing inner core pulse
    link_mesh("heart_core", bm_sphere(0.11, 12, 8, offset=(0, -0.08, 0.03)), mats["mat_glow"], root)

    def lub_dub(t):
        # 2 heartbeats per 4s cycle
        p = (t * 2.0) % 1.0
        b1 = math.exp(-((p - 0.14) / 0.055) ** 2) * 0.16
        b2 = math.exp(-((p - 0.30) / 0.065) ** 2) * 0.10
        return 1.0 + b1 + b2

    key_func(root, lambda o, t: (
        setattr(o, "scale", Vector((1, 1, 1)) * lub_dub(t)),
        setattr(o, "rotation_euler", Euler((0.08 * math.sin(2 * math.pi * t), 0, 2 * math.pi * t), 'XYZ'))
    ), samples=49)


# ============================================================================
# 10. GHOST (flowing spectral wraith + hollow eyes + orbiting wisps)
# ============================================================================
def build_ghost(mats):
    root = make_empty("ghost_root")
    bm = bm_sphere(0.22, 24, 18)
    for v in bm.verts:
        x, y, z = v.co
        if z < 0.0:
            # Flared wavy spectral cloak skirt
            t = min(-z / 0.22, 1.0)
            ang = math.atan2(y, x)
            flare = 1.0 + 0.35 * t + 0.16 * t * math.sin(ang * 5.0)
            x *= flare
            y *= flare
            z = z * 1.75 + 0.03 * t * math.cos(ang * 5.0)
        else:
            z = z * 1.15 + 0.04
        v.co = Vector((x, y, z + 0.05))
    link_mesh("wraith_body", bm, mats["mat_primary"], root)

    # Hollow dark eyes + glowing pinpoints
    for sgn in (-1, 1):
        link_mesh(f"g_eye_{sgn}", bm_sphere(0.044, 10, 8, scale=(0.85, 0.7, 1.25)), mats["mat_dark"], root,
                  loc=(sgn * 0.072, -0.185, 0.12))
        link_mesh(f"g_pup_{sgn}", bm_sphere(0.018, 8, 6), mats["mat_glow"], root,
                  loc=(sgn * 0.072, -0.215, 0.12))

    # 3 orbiting ectoplasm wisps
    for i in range(3):
        w = link_mesh(f"wisp_{i}", bm_sphere(0.032, 10, 8), mats["mat_glow"], root)
        key_func(w, lambda o, t, idx=i: setattr(o, "location", Vector((
            math.cos(2 * math.pi * t * 2 + idx * 2.094) * 0.32,
            math.sin(2 * math.pi * t * 2 + idx * 2.094) * 0.32,
            -0.08 + 0.16 * math.sin(2 * math.pi * t + idx * 2.094)
        ))), samples=25)

    key_func(root, lambda o, t: (
        setattr(o, "location", Vector((0, 0, 0.055 * math.sin(2 * math.pi * t * 2)))),
        setattr(o, "rotation_euler", Euler((0.12 * math.sin(2 * math.pi * t), 0.1 * math.cos(2 * math.pi * t), 2 * math.pi * t), 'XYZ'))
    ), samples=25)


# ============================================================================
# 11. BUTTERFLY (sculpted body + 4 hinged flapping 3D wings)
# ============================================================================
def build_butterfly(mats):
    root = make_empty("butterfly_root")
    # Body & head
    link_mesh("body", bm_sphere(0.042, 12, 8, scale=(0.75, 3.6, 0.85)), mats["mat_secondary"], root)
    link_mesh("head", bm_sphere(0.042, 10, 8, offset=(0, -0.15, 0.02)), mats["mat_accent"], root)
    for sgn in (-1, 1):
        pts = [(sgn * 0.015, -0.17, 0.04), (sgn * 0.06, -0.24, 0.10), (sgn * 0.09, -0.27, 0.13)]
        link_mesh(f"ant_{sgn}", bm_tube_along(pts, [0.008, 0.006, 0.010], 6), mats["mat_accent"], root)

        # Hinged wing pivot
        piv = make_empty(f"wing_piv_{sgn}", root, loc=(sgn * 0.025, 0, 0.01))
        # Forewing
        fw = bm_sphere(0.18, 14, 10, scale=(1.15, 0.85, 0.08), offset=(sgn * 0.17, -0.07, 0.02))
        link_mesh(f"forewing_{sgn}", fw, mats["mat_primary"], piv)
        # Hindwing
        hw = bm_sphere(0.13, 12, 8, scale=(0.95, 0.85, 0.08), offset=(sgn * 0.13, 0.11, 0.0))
        link_mesh(f"hindwing_{sgn}", hw, mats["mat_secondary"], piv)
        # Wing accent eye-spot
        link_mesh(f"spot_{sgn}", bm_sphere(0.045, 10, 8, scale=(1.0, 1.0, 0.35), offset=(sgn * 0.21, -0.07, 0.032)),
                  mats["mat_glow"], piv)
        key_func(piv, lambda o, t, s=sgn: setattr(
            o, "rotation_euler", Euler((0, s * (0.15 + 0.72 * math.sin(2 * math.pi * t * 4)), 0), 'XYZ')
        ), samples=37)

    key_func(root, lambda o, t: (
        setattr(o, "location", Vector((0, 0, 0.05 * math.sin(2 * math.pi * t * 4 - 0.8)))),
        setattr(o, "rotation_euler", Euler((0.28, 0, 2 * math.pi * t), 'XYZ'))
    ), samples=37)


# ============================================================================
# 12. BAT SWARM (3 sculpted bats with flapping wings orbiting in 3D)
# ============================================================================
def build_bat(mats):
    root = make_empty("bat_swarm_root")
    for idx in range(3):
        bat = make_empty(f"bat_{idx}", root)
        link_mesh(f"b_body_{idx}", bm_sphere(0.045, 10, 8, scale=(0.8, 1.5, 0.85)), mats["mat_primary"], bat)
        for sgn in (-1, 1):
            link_mesh(f"b_ear_{idx}_{sgn}", bm_cone(0.015, 0.002, 0.045, 5, offset=(sgn * 0.022, -0.04, 0.04)),
                      mats["mat_primary"], bat, smooth=False)
            link_mesh(f"b_eye_{idx}_{sgn}", bm_sphere(0.011, 6, 5, offset=(sgn * 0.018, -0.058, 0.012)),
                      mats["mat_glow"], bat)
            wpiv = make_empty(f"b_wpiv_{idx}_{sgn}", bat, loc=(sgn * 0.025, 0, 0))
            wbm = bm_box((0.15, 0.09, 0.012), 0.003, offset=(sgn * 0.08, 0.01, 0))
            link_mesh(f"b_wing_{idx}_{sgn}", wbm, mats["mat_secondary"], wpiv, smooth=False)
            key_func(wpiv, lambda o, t, s=sgn, ph=idx * 0.33: setattr(
                o, "rotation_euler", Euler((0, s * 0.78 * math.sin(2 * math.pi * (t * 5 + ph)), 0), 'XYZ')
            ), samples=37)

        key_func(bat, lambda o, t, i=idx: (
            setattr(o, "location", Vector((
                math.cos(2 * math.pi * t + i * 2.094) * 0.23,
                math.sin(2 * math.pi * t + i * 2.094) * 0.23,
                0.11 * math.sin(2 * math.pi * t * 2 + i * 2.094)
            ))),
            setattr(o, "rotation_euler", Euler((0.2, 0, 2 * math.pi * t + i * 2.094 + math.pi / 2), 'XYZ'))
        ), samples=25)


# ============================================================================
# 13. SPIDER (sculpted arcane spider + glowing hourglass + 8 articulated legs)
# ============================================================================
def build_spider(mats):
    root = make_empty("spider_root")
    link_mesh("abdomen", bm_sphere(0.145, 16, 12, scale=(0.95, 1.25, 0.90), offset=(0, 0.12, 0.03)), mats["mat_primary"], root)
    link_mesh("thorax", bm_sphere(0.090, 14, 10, scale=(0.92, 1.0, 0.80), offset=(0, -0.08, 0.0)), mats["mat_secondary"], root)
    # Glowing dorsal hourglass mark
    link_mesh("mark_1", bm_cone(0.042, 0.004, 0.055, 6, offset=(0, 0.14, 0.155), rot=(math.pi / 2, 0, 0)), mats["mat_glow"], root, smooth=False)
    link_mesh("mark_2", bm_cone(0.004, 0.042, 0.055, 6, offset=(0, 0.09, 0.155), rot=(math.pi / 2, 0, 0)), mats["mat_glow"], root, smooth=False)
    # 4 glowing eyes
    for sgn in (-1, 1):
        link_mesh(f"s_eye_a_{sgn}", bm_sphere(0.018, 8, 6, offset=(sgn * 0.032, -0.155, 0.025)), mats["mat_glow"], root)
        link_mesh(f"s_eye_b_{sgn}", bm_sphere(0.012, 8, 6, offset=(sgn * 0.058, -0.142, 0.018)), mats["mat_glow"], root)

    # 8 articulated arched legs
    leg_angles = [-0.65, -0.22, 0.22, 0.65]
    for side in (-1, 1):
        for li, yang in enumerate(leg_angles):
            lpiv = make_empty(f"leg_{side}_{li}", root, loc=(side * 0.06, -0.06 + li * 0.035, 0.0), rot=(0, 0, side * yang))
            pts = [(0, 0, 0), (side * 0.14, 0, 0.10), (side * 0.26, 0, -0.05), (side * 0.30, 0, -0.14)]
            rads = [0.020, 0.016, 0.012, 0.005]
            link_mesh(f"leg_m_{side}_{li}", bm_tube_along(pts, rads, 6), mats["mat_accent"], lpiv)
            phase = ((li + (0 if side > 0 else 1)) % 2) * 0.5
            key_func(lpiv, lambda o, t, s=side, y0=yang, ph=phase: setattr(
                o, "rotation_euler", Euler((0, s * 0.16 * math.sin(2 * math.pi * (t * 3 + ph)), s * y0), 'XYZ')
            ), samples=25)

    key_spin_z(root, turns=1.0, tilt_x=0.35, samples=25)


# ============================================================================
# 14. JELLYFISH (pulsing fluted bell dome + 6 swaying tentacles)
# ============================================================================
def build_jellyfish(mats):
    root = make_empty("jellyfish_root")
    # Fluted bell dome
    bm = bm_sphere(0.22, 24, 16)
    for v in bm.verts:
        x, y, z = v.co
        ang = math.atan2(y, x)
        if z < -0.02:
            z = -0.02 + (z + 0.02) * 0.18
        flute = 1.0 + 0.08 * math.sin(ang * 8.0) * (1.0 - max(z, 0) / 0.22)
        v.co = Vector((x * flute, y * flute, z * 0.85 + 0.14))
    bell = link_mesh("bell", bm, mats["mat_primary"], root)
    link_mesh("bell_core", bm_sphere(0.11, 14, 10, offset=(0, 0, 0.14)), mats["mat_glow"], root)

    key_func(bell, lambda o, t: setattr(
        o, "scale", Vector((1.0 + 0.12 * math.sin(2 * math.pi * t * 2),
                            1.0 + 0.12 * math.sin(2 * math.pi * t * 2),
                            1.0 - 0.10 * math.sin(2 * math.pi * t * 2)))
    ), samples=25)

    # 6 trailing wavy tentacles
    for i in range(6):
        a = 2 * math.pi * i / 6
        tpiv = make_empty(f"tent_{i}", root, loc=(math.cos(a) * 0.10, math.sin(a) * 0.10, 0.08), rot=(0, 0, a))
        pts = [(0, 0, 0), (0.03, 0, -0.12), (-0.02, 0, -0.25), (0.03, 0, -0.37), (0, 0, -0.45)]
        rads = [0.020, 0.016, 0.013, 0.009, 0.004]
        link_mesh(f"tent_m_{i}", bm_tube_along(pts, rads, 6), mats["mat_glow"] if i % 2 == 0 else mats["mat_secondary"], tpiv)
        key_func(tpiv, lambda o, t, a0=a, idx=i: setattr(
            o, "rotation_euler", Euler((0.20 * math.sin(2 * math.pi * t * 2 + idx), 0.15 * math.cos(2 * math.pi * t * 2 + idx), a0), 'XYZ')
        ), samples=25)

    key_func(root, lambda o, t: (
        setattr(o, "location", Vector((0, 0, 0.055 * math.sin(2 * math.pi * t * 2 - 0.6)))),
        setattr(o, "rotation_euler", Euler((0.14, 0, 2 * math.pi * t), 'XYZ'))
    ), samples=25)


# ============================================================================
# 15. D20 (sharp-edge beveled inner d20 + glowing gyroscopic rings)
# ============================================================================
def build_d20(mats):
    root = make_empty("d20_root")
    # Faceted inner icosahedron
    bm = bm_icosphere(0.24, subdiv=1)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.015, segments=1, affect='EDGES', clamp_overlap=True)
    die = link_mesh("inner_d20", bm, mats["mat_primary"], root, smooth=False)
    key_func(die, lambda o, t: setattr(
        o, "rotation_euler", Euler((2 * math.pi * t, 2 * math.pi * t * 2, 0), 'XYZ')
    ), samples=25)

    # Twin gyroscopic arcane rings
    r1 = link_mesh("gyro_1", bm_torus(0.32, 0.018, 28, 8), mats["mat_accent"], root)
    r2 = link_mesh("gyro_2", bm_torus(0.38, 0.014, 30, 8), mats["mat_glow"], root)
    key_func(r1, lambda o, t: setattr(o, "rotation_euler", Euler((0.7 + 2 * math.pi * t, 0.3, 2 * math.pi * t), 'XYZ')), samples=25)
    key_func(r2, lambda o, t: setattr(o, "rotation_euler", Euler((-0.5, 2 * math.pi * t, -2 * math.pi * t), 'XYZ')), samples=25)


# ============================================================================
# 16. RING (ornate gilded band + inner gyro ring + levitating solitaire gem)
# ============================================================================
def build_ring(mats):
    root = make_empty("ring_root")
    link_mesh("outer_band", bm_torus(0.29, 0.052, 32, 12, flatten_z=1.35), mats["mat_accent"], root)
    # 8 raised rune bosses around band
    for i in range(8):
        a = 2 * math.pi * i / 8
        link_mesh(f"boss_{i}", bm_icosphere(0.026, 1, offset=(math.cos(a) * 0.34, math.sin(a) * 0.34, 0)),
                  mats["mat_glow"], root, smooth=False)
    inner = link_mesh("inner_gyro", bm_torus(0.19, 0.022, 26, 8), mats["mat_secondary"], root)
    key_func(inner, lambda o, t: setattr(o, "rotation_euler", Euler((2 * math.pi * t, 2 * math.pi * t, 0), 'XYZ')), samples=25)
    gem = link_mesh("solitaire", bm_icosphere(0.082, 1, scale=(1, 1, 1.35)), mats["mat_glow"], root, smooth=False)
    key_func(gem, lambda o, t: (
        setattr(o, "location", Vector((0, 0, 0.03 * math.sin(2 * math.pi * t * 2)))),
        setattr(o, "rotation_euler", Euler((0, 0, -2 * math.pi * t * 2), 'XYZ'))
    ), samples=25)
    key_func(root, lambda o, t: setattr(
        o, "rotation_euler", Euler((0.95 + 0.25 * math.sin(2 * math.pi * t), 0, 2 * math.pi * t), 'XYZ')
    ), samples=25)


# ============================================================================
# 17. HAND (sculpted 3D articulated Flip-the-Bird hand with taunt animation)
# ============================================================================
def build_hand(mats):
    root = make_empty("hand_root")
    # Palm & wrist cuff
    link_mesh("palm", bm_box((0.24, 0.11, 0.22), 0.042, offset=(0, 0, -0.08)), mats["mat_primary"], root)
    link_mesh("wrist", bm_cone(0.095, 0.088, 0.12, 14, offset=(0, 0, -0.24)), mats["mat_secondary"], root)
    link_mesh("cuff", bm_torus(0.096, 0.018, 18, 8), mats["mat_accent"], root, loc=(0, 0, -0.27))

    # Extended middle finger (proud & tall!)
    mf_pts = [(0.0, 0.0, 0.02), (0.0, -0.01, 0.16), (0.0, -0.02, 0.30), (0.0, -0.02, 0.38)]
    mf_rads = [0.042, 0.038, 0.035, 0.026]
    link_mesh("middle_finger", bm_tube_along(mf_pts, mf_rads, 12), mats["mat_primary"], root)
    link_mesh("middle_tip", bm_sphere(0.029, 10, 8, offset=(0, -0.02, 0.39)), mats["mat_primary"], root)
    # Glowing ring on middle finger for attitude
    link_mesh("finger_ring", bm_torus(0.043, 0.011, 16, 8), mats["mat_glow"], root, loc=(0, -0.008, 0.12))

    # 3 curled fingers (index, ring, pinky)
    curled = [(-0.085, 0.036), (0.082, 0.035), (0.145, 0.028)]
    for i, (fx, fr) in enumerate(curled):
        pts = [(fx, 0.0, 0.02), (fx, -0.055, 0.055), (fx, -0.085, 0.0), (fx, -0.055, -0.055)]
        link_mesh(f"curled_{i}", bm_tube_along(pts, [fr, fr * 0.95, fr * 0.9, fr * 0.78], 10), mats["mat_primary"], root)

    # Tucked thumb across front
    t_pts = [(-0.12, -0.02, -0.10), (-0.13, -0.09, -0.04), (-0.05, -0.105, -0.01)]
    link_mesh("thumb", bm_tube_along(t_pts, [0.040, 0.035, 0.028], 10), mats["mat_primary"], root)

    # Taunting 3D wag, pump & jab animation
    key_func(root, lambda o, t: (
        setattr(o, "location", Vector((0, -0.05 * max(0, math.sin(2 * math.pi * t * 2)) ** 3, 0.05 * abs(math.sin(2 * math.pi * t * 3))))),
        setattr(o, "rotation_euler", Euler((0.18 * math.sin(2 * math.pi * t * 2), 0.26 * math.sin(2 * math.pi * t * 3), 0.45 * math.sin(2 * math.pi * t)), 'XYZ'))
    ), samples=37)


# ============================================================================
# 18. PLANET (banded gas giant + tilted dual Saturn rings + orbiting moon)
# ============================================================================
def build_planet(mats):
    root = make_empty("planet_root")
    # Banded sphere
    bm = bm_sphere(0.19, 24, 16)
    for v in bm.verts:
        band = 1.0 + 0.025 * math.sin(v.co.z * 55.0)
        v.co.x *= band
        v.co.y *= band
    globe = link_mesh("globe", bm, mats["mat_primary"], root)
    key_spin_z(globe, turns=1.0, samples=25)

    # Dual Saturn rings with Cassini gap
    rings_grp = make_empty("rings_grp", root, rot=(0.48, 0.18, 0))
    link_mesh("ring_inner", bm_torus(0.285, 0.036, 32, 8, flatten_z=0.14), mats["mat_accent"], rings_grp)
    link_mesh("ring_outer", bm_torus(0.375, 0.028, 36, 8, flatten_z=0.14), mats["mat_secondary"], rings_grp)

    # Orbiting glowing moon
    moon = link_mesh("orbit_moon", bm_icosphere(0.052, 2), mats["mat_glow"], rings_grp)
    key_func(moon, lambda o, t: setattr(o, "location", Vector((
        math.cos(2 * math.pi * t) * 0.40,
        math.sin(2 * math.pi * t) * 0.40,
        0.04 * math.sin(2 * math.pi * t * 2)
    ))), samples=25)

    key_func(root, lambda o, t: setattr(
        o, "rotation_euler", Euler((0.15 * math.sin(2 * math.pi * t), 0, 2 * math.pi * t * 0.5), 'XYZ')
    ), samples=25)


BUILDERS = {
    "skull": build_skull,
    "dragon": build_dragon,
    "rose": build_rose,
    "sword": build_sword,
    "crown": build_crown,
    "hourglass": build_hourglass,
    "potion": build_potion,
    "crystal": build_crystal,
    "heart": build_heart,
    "ghost": build_ghost,
    "butterfly": build_butterfly,
    "bat": build_bat,
    "spider": build_spider,
    "jellyfish": build_jellyfish,
    "d20": build_d20,
    "ring": build_ring,
    "hand": build_hand,
    "planet": build_planet,
}


def main():
    only = [a for a in sys.argv[sys.argv.index("--") + 1:]] if "--" in sys.argv else list(BUILDERS.keys())
    print(f"Building {len(only)} 3D animated inclusions into {OUT_DIR}")
    for name in only:
        if name not in BUILDERS:
            print(f"  SKIP unknown: {name}")
            continue
        clear_scene()
        mats = make_materials()
        BUILDERS[name](mats)
        export_glb(name)
    print("Done.")


if __name__ == "__main__":
    main()
