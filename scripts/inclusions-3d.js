/**
 * Real 3D Blender-sculpted, keyframe-animated inclusions suspended inside liquid-core dice.
 *
 * Shared by Foundry VTT (scripts/main.js) and the local preview bench (tools/preview/bench.js).
 * Zero direct three.js import: constructs meshes/materials using the live constructors on `dicemesh`.
 */

import { LIVE } from "./liquid-core.js";
import { loadGlb, instantiateGlb, ctorsFromMesh } from "./glb-loader.js";

/** Map icon names (from inclusion-sets.js) to our Blender-sculpted .glb models. */
export const ICON_TO_MODEL = {
  "death-skull": "skull",
  "triple-skulls": "skull",
  "dragon-head": "dragon",
  "rose": "rose",
  "broadsword": "sword",
  "crossed-swords": "sword",
  "crown": "crown",
  "hourglass": "hourglass",
  "potion-ball": "potion",
  "ghost": "ghost",
  "butterfly": "butterfly",
  "bat": "bat",
  "spider-alt": "spider",
  "jellyfish": "jellyfish",
  "middle-finger": "hand",
  "heart-organ": "heart"
};

/** Procedural inclusion types that now have bespoke animated Blender .glb models. */
export const TYPE_TO_MODEL = {
  heart: "heart",
  crystal: "crystal",
  d20: "d20",
  ring: "ring",
  planet: "planet"
};

/** Inscribed-to-circumradius ratio per die shape so 3D inclusions fit safely inside any die. */
const SHAPE_IN_RATIO = {
  d2: 0.34,
  d4: 0.44,
  d6: 0.58,
  d8: 0.58,
  d10: 0.64,
  d100: 0.64,
  d12: 0.78,
  d20: 0.78
};

/** Base URL where models/inclusions/<name>.glb lives (overridden by Foundry or preview bench). */
export const MODELS_3D = {
  baseUrl: "modules/arcane-dice-forge/models/inclusions",
  enabled: true,
  materialCtor: null,
  colorCtor: null
};

/** Remember the real PBR material constructor (MeshPhysical/Standard) before DSN's bloom pass can swap it. */
export function registerMaterialCtor(material) {
  if (!material || material.type === "MeshBasicMaterial") return;
  if (!MODELS_3D.materialCtor) MODELS_3D.materialCtor = material.constructor;
  if (!MODELS_3D.colorCtor && material.color) MODELS_3D.colorCtor = material.color.constructor;
}

/** Return the 3D .glb model name for a liquid-core params object, or null if none applies. */
export function modelForParams(params) {
  if (!MODELS_3D.enabled || !params) return null;
  const inc = params.inclusion;
  if (!inc || inc === "none") return null;
  if (TYPE_TO_MODEL[inc]) return TYPE_TO_MODEL[inc];
  if (inc === "sprite" || inc === "orbit") {
    return ICON_TO_MODEL[params.icon] || null;
  }
  return null;
}

/** Build a lightweight BackSide unit sphere BufferGeometry (for the dark liquid cavity backdrop). */
let cachedCavityGeo = null;
function getCavityGeometry(ctors) {
  if (cachedCavityGeo) return cachedCavityGeo;
  const uSeg = 18, vSeg = 12;
  const pos = [];
  const nor = [];
  const idx = [];
  for (let v = 0; v <= vSeg; v++) {
    const phi = (v / vSeg) * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let u = 0; u <= uSeg; u++) {
      const theta = (u / uSeg) * Math.PI * 2;
      const x = -Math.cos(theta) * sp;
      const y = cp;
      const z = Math.sin(theta) * sp;
      pos.push(x, y, z);
      nor.push(-x, -y, -z);
    }
  }
  for (let v = 0; v < vSeg; v++) {
    for (let u = 0; u < uSeg; u++) {
      const a = v * (uSeg + 1) + u;
      const b = a + uSeg + 1;
      // Inward-facing winding (viewed from inside the sphere): FrontSide shows ONLY the far back wall behind the 3D inclusion
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new ctors.BufferGeometry();
  g.setAttribute("position", new ctors.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new ctors.BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(new ctors.BufferAttribute(new Uint16Array(idx), 1));
  cachedCavityGeo = g;
  return g;
}

function makeInclusionMaterial(matDef, _idx, ctors, params) {
  const colA = params.incColorA || "#ffffff";
  const colB = params.incColorB || "#a0a0c0";
  const colC = params.incColorC || "#ffe0a0";
  const glowK = (Number(params.incGlow ?? 60) || 60) / 100;
  const name = matDef.name || "mat_primary";

  let color = colA;
  let emissive = colA;
  let emissiveIntensity = 0.58 * Math.max(glowK, 0.6);
  let metalness = matDef.metallic;
  let roughness = Math.min(matDef.roughness, 0.30);

  if (name === "mat_secondary") {
    color = colB;
    emissive = colB;
    emissiveIntensity = 0.34 * Math.max(glowK, 0.5);
  } else if (name === "mat_accent") {
    color = colC;
    emissive = colC;
    emissiveIntensity = 0.68 * Math.max(glowK, 0.65);
    metalness = Math.max(metalness, 0.78);
    roughness = Math.min(roughness, 0.18);
  } else if (name === "mat_glow") {
    color = colC;
    emissive = colC;
    emissiveIntensity = 2.1 * Math.max(glowK, 0.65);
    metalness = 0.05;
    roughness = 0.12;
  } else if (name === "mat_dark") {
    color = "#08080e";
    emissive = "#000000";
    emissiveIntensity = 0;
    metalness = 0.1;
    roughness = 0.7;
  }

  const opts = { color, roughness, metalness };
  const m = new ctors.Material(opts);
  if (m.transmission !== undefined) m.transmission = 0;
  if (m.emissive) m.emissive.set(emissive);
  if (m.emissiveIntensity !== undefined) m.emissiveIntensity = emissiveIntensity;
  m.userData.adfSlot = name;
  m.userData.adfBaseEmissive = emissiveIntensity;
  m.userData.adfBaseColor = new ctors.Color(emissive);
  return m;
}

const active = new Map(); // dicemesh -> entry

/**
 * Attach a real Blender 3D animated inclusion inside `dicemesh` if `params` maps to one.
 * Returns a Promise that resolves to the entry (or null).
 */
export async function attach3DInclusion(dicemesh, params, shapeHint = null) {
  const modelName = modelForParams(params);
  if (!modelName || !dicemesh?.geometry) return null;

  // Avoid duplicate attachment on the same mesh
  detach3DInclusion(dicemesh);

  // Capture Three.js constructors synchronously BEFORE awaiting fetch, so DSN's bloom pass
  // cannot swap dicemesh.material to its black MeshBasicMaterial mid-flight.
  const ctors = ctorsFromMesh(dicemesh);
  if (MODELS_3D.materialCtor) ctors.Material = MODELS_3D.materialCtor;
  if (MODELS_3D.colorCtor) ctors.Color = MODELS_3D.colorCtor;

  const url = `${MODELS_3D.baseUrl}/${modelName}.glb`;
  let parsed;
  try {
    parsed = await loadGlb(url);
  } catch (err) {
    console.warn(`arcane-dice-forge | 3D inclusion "${modelName}" failed to load`, err);
    return null;
  }

  // If the die was already removed while fetching, bail cleanly
  if (!dicemesh.parent && shapeHint !== "bench") return null;

  if (!dicemesh.geometry.boundingSphere) dicemesh.geometry.computeBoundingSphere();
  const R = dicemesh.geometry.boundingSphere?.radius || 1;
  const shape = shapeHint || dicemesh.notation?.type || dicemesh.shape || "d20";
  const inRatio = SHAPE_IN_RATIO[shape] ?? 0.65;
  const incScale = ((Number(params.incSize ?? 100) || 100) / 100) * R * inRatio * 1.56;

  // 1. Opaque far-wall polyhedral inner shell matching the exact die shape (d4..d20):
  // deep dark crystal interior so the brightly lit 3D sculpture pops with high contrast.
  const cavityMat = new ctors.Material({
    color: params.colorA || "#040208",
    roughness: 0.92,
    metalness: 0.05,
    side: 1 // THREE.BackSide -> renders only the far interior facets behind the 3D inclusion
  });
  if (cavityMat.transmission !== undefined) cavityMat.transmission = 0;
  if (cavityMat.emissive) {
    cavityMat.emissive.set(params.colorA || "#06030c");
    cavityMat.emissiveIntensity = 0.06;
  }
  const cavity = new ctors.Mesh(dicemesh.geometry, cavityMat);
  cavity.name = "adf_3d_cavity";
  cavity.scale.setScalar(0.985);
  cavity.castShadow = false;
  cavity.receiveShadow = false;
  if (dicemesh.layers) cavity.layers.mask = dicemesh.layers.mask;

  // 2. Gravity-leveled holder + instantiated animated GLB
  const holder = new ctors.Object3D();
  holder.name = "adf_3d_inclusion";
  const inst = instantiateGlb(parsed, ctors, (m, i, c) => makeInclusionMaterial(m, i, c, params));
  inst.root.scale.setScalar(incScale);
  // Tilt ~38° toward overhead viewers (Foundry's top-down table camera) so you see the hero 3/4 front
  // silhouette of the dragon, skull, rose, hand, sword, crown, etc. instead of the top of their heads.
  inst.root.rotation.x = -0.66;
  // Match dicemesh's Three.js layers (e.g. DSN's selective bloom layer) so DSN never swaps our
  // child materials to its black darkMaterial during the bloom pass.
  if (dicemesh.layers) {
    const mask = dicemesh.layers.mask;
    inst.root.traverse((o) => { if (o.layers) o.layers.mask = mask; });
  }
  holder.add(inst.root);

  // Immediately orient upright with world-up (handles rotation on dicemesh OR its parent group)
  dicemesh.updateWorldMatrix(true, false);
  const targetQ = dicemesh.quaternion.clone();
  dicemesh.getWorldQuaternion(targetQ).invert();
  holder.quaternion.copy(targetQ);

  dicemesh.add(cavity);
  dicemesh.add(holder);

  const speed = (Number(params.speed ?? 100) || 100) / 100;
  const entry = {
    dicemesh,
    holder,
    cavity,
    cavityMat,
    inst,
    speed: Math.max(0.2, Math.min(speed, 2.5)),
    phase: shapeHint === "bench" ? 0 : Math.random() * 4.0,
    created: performance.now(),
    targetQ,
    fixedTime: null
  };
  active.set(dicemesh, entry);
  inst.update(LIVE.time.value * entry.speed + entry.phase);
  return entry;
}

export function detach3DInclusion(dicemesh) {
  const e = active.get(dicemesh);
  if (!e) return;
  dicemesh.remove(e.holder);
  dicemesh.remove(e.cavity);
  e.cavityMat.dispose?.();
  for (const m of e.inst.materials) m.dispose?.();
  active.delete(dicemesh);
}

/**
 * Per-frame update for all live 3D inclusions on the table (or preview bench).
 * Drives Blender keyframe animations, gravity-stabilized upright leveling, and Nat 20 / Nat 1 reactions.
 */
export function update3DInclusions(dtSeconds = 0.016, snapGravity = false) {
  if (!active.size) return;
  const now = performance.now();
  const baseT = LIVE.time.value;
  const glowGlobal = LIVE.glow.value;
  const lerpK = snapGravity ? 1.0 : Math.min(1.0, Math.max(dtSeconds, 0.001) * 9.0);

  for (const [mesh, e] of active) {
    if (!mesh.parent && now - e.created > 4000) {
      detach3DInclusion(mesh);
      continue;
    }
    // Read per-die crit state (+1 nat 20, -1 nat 1, 0 normal)
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const crit = mat?.userData?.adfCrit?.value ?? 0;

    // Keep the inclusion smoothly upright with gravity as the die tumbles & lands
    mesh.updateWorldMatrix(true, false);
    mesh.getWorldQuaternion(e.targetQ).invert();
    if (lerpK >= 0.999) e.holder.quaternion.copy(e.targetQ);
    else e.holder.quaternion.slerp(e.targetQ, lerpK);

    // Advance Blender keyframe animation (faster on nat 20, sluggish on nat 1)
    const critSpeed = crit > 0 ? 1 + crit * 0.9 : 1 + crit * 0.45;
    const animT = (e.fixedTime !== null ? e.fixedTime : baseT) * e.speed * critSpeed + e.phase;
    e.inst.update(animT);

    // Dynamic glow & crit color tint
    for (const m of e.inst.materials) {
      if (!m.emissive || m.userData.adfSlot === "mat_dark") continue;
      let k = m.userData.adfBaseEmissive * glowGlobal;
      if (crit > 0.01) {
        k *= 1 + crit * 0.95;
        m.emissive.copy(m.userData.adfBaseColor).lerp({ r: 1, g: 0.82, b: 0.35 }, crit * 0.45);
      } else if (crit < -0.01) {
        const flick = Math.sin(baseT * 28.0) > 0.3 ? 0.35 : 1.0;
        k *= (1 + crit * 0.4) * flick;
        m.emissive.copy(m.userData.adfBaseColor).lerp({ r: 0.9, g: 0.08, b: 0.05 }, -crit * 0.7);
      } else {
        m.emissive.copy(m.userData.adfBaseColor);
      }
      if (m.emissiveIntensity !== undefined) m.emissiveIntensity = k;
    }
  }
}

export function hasActive3DInclusions() {
  return active.size > 0;
}
