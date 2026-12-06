/**
 * Tiny, zero-dependency GLB (glTF 2.0 binary) loader & animation player.
 *
 * Arcane Dice Forge never imports three.js directly (Foundry / Dice So Nice bundle their own copy).
 * Instead, instantiateGlb() takes the live Three.js constructors off any existing Mesh on the table
 * (Mesh, BufferGeometry, BufferAttribute, Material, Object3D) so it works identically in Foundry VTT
 * and on the local preview bench.
 */

const COMP_TYPE = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array
};
const TYPE_SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

const cache = new Map();

function readAccessor(json, bin, idx) {
  const acc = json.accessors[idx];
  const bv = json.bufferViews[acc.bufferView];
  const Ctor = COMP_TYPE[acc.componentType];
  const comps = TYPE_SIZE[acc.type];
  const count = acc.count;
  const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || 0;
  const elemBytes = Ctor.BYTES_PER_ELEMENT * comps;

  if (!stride || stride === elemBytes) {
    return new Ctor(bin, byteOffset, count * comps);
  }
  const out = new Ctor(count * comps);
  const dv = new DataView(bin);
  for (let i = 0; i < count; i++) {
    const base = byteOffset + i * stride;
    for (let c = 0; c < comps; c++) {
      const off = base + c * Ctor.BYTES_PER_ELEMENT;
      if (Ctor === Float32Array) out[i * comps + c] = dv.getFloat32(off, true);
      else if (Ctor === Uint16Array) out[i * comps + c] = dv.getUint16(off, true);
      else if (Ctor === Uint32Array) out[i * comps + c] = dv.getUint32(off, true);
      else if (Ctor === Int16Array) out[i * comps + c] = dv.getInt16(off, true);
      else if (Ctor === Uint8Array) out[i * comps + c] = dv.getUint8(off);
      else out[i * comps + c] = dv.getInt8(off);
    }
  }
  return out;
}

/** Parse a binary .glb ArrayBuffer into a Three.js-agnostic intermediate representation. */
export function parseGlb(buffer) {
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("Not a GLB file");
  let offset = 12;
  let json = null;
  let bin = null;
  while (offset < buffer.byteLength) {
    const len = dv.getUint32(offset, true);
    const type = dv.getUint32(offset + 4, true);
    offset += 8;
    if (type === 0x4e4f534a) {
      json = JSON.parse(new TextDecoder("utf-8").decode(new Uint8Array(buffer, offset, len)));
    } else if (type === 0x004e4942) {
      bin = buffer.slice(offset, offset + len);
    }
    offset += len;
  }
  if (!json || !bin) throw new Error("Incomplete GLB");

  const materials = (json.materials || []).map((m) => {
    const pbr = m.pbrMetallicRoughness || {};
    return {
      name: m.name || "mat_primary",
      baseColor: pbr.baseColorFactor || [0.85, 0.85, 0.85, 1],
      metallic: pbr.metallicFactor ?? 0.2,
      roughness: pbr.roughnessFactor ?? 0.35,
      emissive: m.emissiveFactor || [0, 0, 0]
    };
  });

  const meshes = (json.meshes || []).map((mesh) =>
    (mesh.primitives || []).map((prim) => ({
      position: readAccessor(json, bin, prim.attributes.POSITION),
      normal: prim.attributes.NORMAL !== undefined ? readAccessor(json, bin, prim.attributes.NORMAL) : null,
      index: prim.indices !== undefined ? readAccessor(json, bin, prim.indices) : null,
      material: prim.material ?? 0
    }))
  );

  const nodes = (json.nodes || []).map((n) => ({
    name: n.name || "",
    mesh: n.mesh ?? -1,
    children: n.children || [],
    translation: n.translation || [0, 0, 0],
    rotation: n.rotation || [0, 0, 0, 1],
    scale: n.scale || [1, 1, 1]
  }));

  const sceneIdx = json.scene ?? 0;
  const rootNodes = json.scenes?.[sceneIdx]?.nodes || [];

  const tracks = [];
  let duration = 0;
  for (const anim of json.animations || []) {
    for (const ch of anim.channels || []) {
      const targetNode = ch.target?.node;
      const path = ch.target?.path;
      if (targetNode === undefined || !["translation", "rotation", "scale"].includes(path)) continue;
      const sampler = anim.samplers[ch.sampler];
      const times = readAccessor(json, bin, sampler.input);
      const values = readAccessor(json, bin, sampler.output);
      const stride = path === "rotation" ? 4 : 3;
      const dur = times.length ? times[times.length - 1] : 0;
      if (dur > duration) duration = dur;
      tracks.push({ node: targetNode, path, times, values, stride });
    }
  }

  return { materials, meshes, nodes, rootNodes, animation: { duration, tracks }, _geoCache: null };
}

/** Fetch and cache a parsed GLB by URL. */
export function loadGlb(url) {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`GLB ${r.status}: ${url}`);
        return r.arrayBuffer();
      })
      .then(parseGlb);
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

/** Extract Three.js constructors from an existing Mesh without importing three.js. */
export function ctorsFromMesh(mesh) {
  const Mesh = mesh.constructor;
  const Object3D = Object.getPrototypeOf(Mesh);
  const BufferGeometry = mesh.geometry.constructor;
  // position may be a typed subclass (Float32BufferAttribute); its prototype's constructor is the base BufferAttribute
  const posCtor = mesh.geometry.attributes.position.constructor;
  const baseAttr = Object.getPrototypeOf(posCtor);
  const BufferAttribute = typeof baseAttr === "function" && baseAttr !== Object ? baseAttr : posCtor;
  const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const Material = srcMat.constructor;
  const Color = srcMat.color.constructor;
  return { Mesh, Object3D, BufferGeometry, BufferAttribute, Material, Color };
}

function getSharedGeometries(parsed, ctors) {
  if (parsed._geoCache) return parsed._geoCache;
  parsed._geoCache = parsed.meshes.map((prims) =>
    prims.map((p) => {
      const g = new ctors.BufferGeometry();
      g.setAttribute("position", new ctors.BufferAttribute(p.position, 3));
      if (p.normal) g.setAttribute("normal", new ctors.BufferAttribute(p.normal, 3));
      if (p.index) g.setIndex(new ctors.BufferAttribute(p.index, 1));
      if (!p.normal) g.computeVertexNormals();
      return { geometry: g, materialIdx: p.material };
    })
  );
  return parsed._geoCache;
}

/**
 * Instantiate a parsed GLB as a live Three.js Object3D hierarchy with an update(timeSeconds)
 * callback that drives all embedded Blender keyframe animations.
 */
export function instantiateGlb(parsed, ctors, makeMaterial) {
  const sharedGeos = getSharedGeometries(parsed, ctors);
  const mats = parsed.materials.map((m, i) => makeMaterial(m, i, ctors));
  const nodeObjs = parsed.nodes.map((n) => {
    const obj = new ctors.Object3D();
    obj.name = n.name;
    obj.position.set(n.translation[0], n.translation[1], n.translation[2]);
    obj.quaternion.set(n.rotation[0], n.rotation[1], n.rotation[2], n.rotation[3]);
    obj.scale.set(n.scale[0], n.scale[1], n.scale[2]);
    if (n.mesh >= 0) {
      for (const part of sharedGeos[n.mesh]) {
        const m = new ctors.Mesh(part.geometry, mats[part.materialIdx] || mats[0]);
        m.castShadow = false;
        m.receiveShadow = false;
        obj.add(m);
      }
    }
    return obj;
  });

  for (let i = 0; i < parsed.nodes.length; i++) {
    for (const ci of parsed.nodes[i].children) nodeObjs[i].add(nodeObjs[ci]);
  }

  const root = new ctors.Object3D();
  for (const ri of parsed.rootNodes) root.add(nodeObjs[ri]);

  const { duration, tracks } = parsed.animation;
  function update(timeSeconds) {
    if (!duration || !tracks.length) return;
    const t = ((timeSeconds % duration) + duration) % duration;
    for (let ti = 0; ti < tracks.length; ti++) {
      const tr = tracks[ti];
      const times = tr.times;
      const n = times.length;
      if (!n) continue;
      // binary search for segment
      let lo = 0, hi = n - 1;
      if (t <= times[0]) { lo = hi = 0; }
      else if (t >= times[hi]) { lo = hi = n - 1; }
      else {
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (times[mid] <= t) lo = mid; else hi = mid;
        }
      }
      const span = times[hi] - times[lo];
      const u = span > 1e-6 ? (t - times[lo]) / span : 0;
      const v = tr.values;
      const s = tr.stride;
      const i0 = lo * s, i1 = hi * s;
      const obj = nodeObjs[tr.node];
      if (tr.path === "translation") {
        obj.position.set(
          v[i0] + (v[i1] - v[i0]) * u,
          v[i0 + 1] + (v[i1 + 1] - v[i0 + 1]) * u,
          v[i0 + 2] + (v[i1 + 2] - v[i0 + 2]) * u
        );
      } else if (tr.path === "scale") {
        obj.scale.set(
          v[i0] + (v[i1] - v[i0]) * u,
          v[i0 + 1] + (v[i1 + 1] - v[i0 + 1]) * u,
          v[i0 + 2] + (v[i1 + 2] - v[i0 + 2]) * u
        );
      } else {
        // normalized linear interpolation (shortest arc) — indistinguishable from slerp at 30fps keys
        let x0 = v[i0], y0 = v[i0 + 1], z0 = v[i0 + 2], w0 = v[i0 + 3];
        let x1 = v[i1], y1 = v[i1 + 1], z1 = v[i1 + 2], w1 = v[i1 + 3];
        if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
        let x = x0 + (x1 - x0) * u;
        let y = y0 + (y1 - y0) * u;
        let z = z0 + (z1 - z0) * u;
        let w = w0 + (w1 - w0) * u;
        const inv = 1 / (Math.hypot(x, y, z, w) || 1);
        obj.quaternion.set(x * inv, y * inv, z * inv, w * inv);
      }
    }
  }

  return { root, materials: mats, update };
}
