/**
 * Dice trails: particles left behind every die while it tumbles across the table.
 * Works with any dice system/theme. One pooled mesh per trail type, GPU-animated (fx-engine.js).
 */
import { threeFrom, ensureAtlas, particleUniforms, particleGeometry, particleMesh } from "./fx-engine.js";

// Rates/sizes were tuned on the live table: icon trails are sparse, glow trails denser.
const T_ = (name, rate, layer) => {
  const icon = !!layer.icon;
  const size = (layer.size ?? [0.2, 0.05]).map((v) => v * (icon ? 0.7 : 0.85));
  return { name, rate: rate * (icon ? 0.3 : 0.55), layer: { motion: "trail", count: 900, delay: 0, ...layer, size } };
};

/** Player multiplier for how many trail particles are emitted (Configure Settings). */
export const TRAIL_TUNING = { density: 1, autoScale: 1 };

export const TRAILS = {
  sparkle: T_("Golden Sparkle", 16, { shape: "star", colors: ["#fff4c0", "#ffb020"], size: [0.45, 0.05], life: 0.9, radius: 0.4, drift: [0, 0.4, 0], flicker: 0.4 }),
  glitter: T_("Rainbow Glitter", 18, { shape: "star", rainbow: true, size: [0.42, 0.05], life: 1, radius: 0.5, flicker: 0.5 }),
  rainbow: T_("Rainbow Ribbon", 26, { shape: "dot", rainbow: true, size: [0.35, 0.05], life: 0.7, radius: 0.1 }),
  comet: T_("Comet Tail", 26, { shape: "dot", colors: ["#ffffff", "#4a8aff"], colorBy: "life", size: [0.4, 0.02], life: 0.6, radius: 0.08 }),
  fire: T_("Flame", 20, { shape: "dot", colors: ["#ffe680", "#ff2a00"], colorBy: "life", size: [0.35, 0.6], life: 0.7, radius: 0.3, drift: [0, 1.2, 0] }),
  blueflame: T_("Blue Flame", 20, { shape: "dot", colors: ["#e0ffff", "#2a6aff"], colorBy: "life", size: [0.35, 0.6], life: 0.7, radius: 0.3, drift: [0, 1.2, 0] }),
  hellfire: T_("Hellfire", 20, { shape: "dot", colors: ["#ff8a30", "#600000"], colorBy: "life", size: [0.4, 0.7], life: 0.8, radius: 0.35, drift: [0, 1.4, 0], flicker: 0.3 }),
  embers: T_("Embers", 14, { shape: "spark", colors: ["#ffd060", "#ff3000"], size: [0.3, 0.05], life: 1.4, radius: 0.5, drift: [0, 0.9, 0], flutter: 0.4, flicker: 0.5 }),
  sparks: T_("Sparks", 44, { shape: "spark", colors: ["#fff4c8", "#ff7a20"], colorBy: "life", size: [0.62, 0.12], life: 0.6, radius: 0.4, gravity: 3, flicker: 0.4 }),
  smoke: T_("Smoke", 7, { shape: "smoke", colors: ["#606060", "#202020"], size: [0.4, 1.2], life: 1.4, radius: 0.3, drift: [0, 0.6, 0] }),
  shadow: T_("Shadow", 9, { shape: "smoke", colors: ["#20002a", "#000000"], size: [0.5, 1.1], life: 1.2, radius: 0.25, drift: [0, 0.3, 0] }),
  void: T_("Void Rift", 22, { shape: "dot", colors: ["#d090ff", "#3a0a70"], colorBy: "life", size: [0.45, 0.1], life: 0.8, radius: 0.5, drift: [0, 0.3, 0] }),
  lightning: T_("Lightning", 22, { shape: "star", colors: ["#ffffff", "#3ab0ff"], size: [0.5, 0.1], life: 0.45, radius: 0.7, flicker: 0.6 }),
  plasma: T_("Plasma", 22, { shape: "dot", colors: ["#ff2aff", "#2affff"], size: [0.3, 0.05], life: 0.7, radius: 0.15 }),
  neonpink: T_("Neon Pink", 24, { shape: "dot", colors: ["#ff4ad0", "#ff2a8a"], size: [0.3, 0.05], life: 0.6, radius: 0.05 }),
  neoncyan: T_("Neon Cyan", 24, { shape: "dot", colors: ["#7af5ff", "#2a8aff"], size: [0.3, 0.05], life: 0.6, radius: 0.05 }),
  holy: T_("Holy Light", 16, { shape: "star", colors: ["#ffffff", "#ffe8a0"], size: [0.42, 0.05], life: 1.2, radius: 0.4, drift: [0, 1, 0] }),
  galaxy: T_("Galaxy Dust", 20, { shape: "star", colors: ["#ffffff", "#b080ff"], size: [0.38, 0.05], life: 1.3, radius: 0.6, flicker: 0.5 }),
  fairy: T_("Fairy Dust", 18, { shape: "star", colors: ["#fff8b0", "#ff9af0"], size: [0.38, 0.05], life: 1.4, radius: 0.5, drift: [0, 0.5, 0], flutter: 0.4, flicker: 0.5 }),
  hearts: T_("Hearts", 3, { icon: "heart", colors: ["#ff4a8a", "#ffb0d0"], size: [0.32, 0.18], life: 1.4, radius: 0.3, drift: [0, 0.8, 0], flutter: 0.3 }),
  stars: T_("Stars", 3, { icon: "star5", colors: ["#fff4a0", "#ffd040"], size: [0.3, 0.1], life: 1.3, radius: 0.3, rot: 3 }),
  rainbowstars: T_("Rainbow Stars", 3, { icon: "star5", rainbow: true, size: [0.3, 0.1], life: 1.3, radius: 0.3, rot: 3 }),
  music: T_("Music Notes", 2, { icon: "musical-notes", rainbow: true, size: [0.35, 0.25], life: 1.6, radius: 0.3, drift: [0, 1, 0], flutter: 0.4 }),
  bubbles: T_("Bubbles", 5, { shape: "ring", colors: ["#d0f8ff", "#a0c0ff"], size: [0.12, 0.3], life: 1.6, radius: 0.3, drift: [0, 0.8, 0], flutter: 0.3 }),
  snow: T_("Snowflakes", 3, { icon: "snowflake-1", colors: ["#ffffff", "#c0e8ff"], size: [0.28, 0.15], life: 1.8, radius: 0.4, gravity: 0.3, flutter: 0.4, rot: 2 }),
  frost: T_("Frost Crystals", 18, { shape: "star", colors: ["#ffffff", "#7ad0ff"], size: [0.4, 0.05], life: 1, radius: 0.35 }),
  leaves: T_("Autumn Leaves", 2, { icon: "maple-leaf", colors: ["#ff8a20", "#c02a00"], size: [0.32, 0.25], life: 1.8, radius: 0.4, gravity: 0.4, flutter: 0.5, rot: 3 }),
  greenleaves: T_("Forest Leaves", 2, { icon: "oak-leaf", colors: ["#7aff6a", "#2a9a3a"], size: [0.32, 0.25], life: 1.8, radius: 0.4, gravity: 0.4, flutter: 0.5, rot: 3 }),
  petals: T_("Cherry Petals", 4, { icon: "drop", colors: ["#ffd0e8", "#ff8ac0"], size: [0.2, 0.15], life: 1.8, radius: 0.4, gravity: 0.3, flutter: 0.5, rot: 4 }),
  flowers: T_("Flowers", 2, { icon: "daisy", rainbow: true, size: [0.32, 0.25], life: 1.6, radius: 0.3, rot: 1 }),
  butterflies: T_("Butterflies", 1.2, { icon: "butterfly", rainbow: true, size: [0.35, 0.3], life: 1.8, radius: 0.3, drift: [0, 1, 0], flutter: 0.6 }),
  bats: T_("Bats", 1.8, { icon: "bat", colors: ["#ff3a3a", "#8a0010"], size: [0.32, 0.25], life: 1.4, radius: 0.4, drift: [0, 1, 0], flutter: 0.5 }),
  ghosts: T_("Ghosts", 1.2, { icon: "ghost", colors: ["#ffffff", "#a0c0e0"], size: [0.35, 0.25], life: 1.6, radius: 0.3, drift: [0, 0.8, 0], flutter: 0.4 }),
  skulls: T_("Skulls", 1.5, { icon: "death-skull", colors: ["#f0f0e0", "#a0a090"], size: [0.3, 0.2], life: 1.4, radius: 0.3, rot: 1 }),
  toxic: T_("Toxic Drips", 6, { icon: "drop", colors: ["#a0ff40", "#40a000"], size: [0.16, 0.12], life: 1, radius: 0.3, gravity: 3 }),
  blood: T_("Blood Drops", 8, { icon: "drop", colors: ["#e01020", "#7a0008"], size: [0.24, 0.16], life: 1, radius: 0.3, gravity: 3, additive: false }),
  coins: T_("Gold Coins", 2, { icon: "two-coins", colors: ["#ffd84a", "#c89010"], size: [0.3, 0.25], life: 1.2, radius: 0.3, gravity: 1.5, rot: 5 }),
  gems: T_("Gems", 2, { icon: "cut-diamond", rainbow: true, size: [0.28, 0.2], life: 1.2, radius: 0.3, rot: 4 }),
  paws: T_("Paw Prints", 1.5, { icon: "paw-print", colors: ["#ffb060", "#a05020"], size: [0.3, 0.3], life: 2, radius: 0.1 }),
  footprints: T_("Footprints", 1.5, { icon: "footprint", colors: ["#e0d0b0", "#806040"], size: [0.3, 0.3], life: 2, radius: 0.1 }),
  clovers: T_("Lucky Clovers", 2, { icon: "shamrock", colors: ["#4aff6a", "#1a9a3a"], size: [0.3, 0.22], life: 1.5, radius: 0.3, rot: 2 }),
  candy: T_("Candy", 2, { icon: "wrapped-sweet", rainbow: true, size: [0.3, 0.22], life: 1.4, radius: 0.3, rot: 3 }),
  feathers: T_("Feathers", 1.5, { icon: "feather", colors: ["#ffffff", "#d0d8e0"], size: [0.35, 0.3], life: 2, radius: 0.3, gravity: 0.25, flutter: 0.5, rot: 1.5 }),
  ink: T_("Ink Blots", 7, { shape: "smoke", colors: ["#100820", "#000000"], size: [0.3, 0.6], life: 1.2, radius: 0.2 }),
  lava: T_("Lava Drips", 7, { icon: "drop", colors: ["#ffb030", "#ff2000"], size: [0.18, 0.1], life: 1, radius: 0.3, gravity: 3 }),
  pumpkins: T_("Pumpkins", 1.2, { icon: "pumpkin-lantern", colors: ["#ff8a20", "#ffd040"], size: [0.35, 0.3], life: 1.6, radius: 0.3, rot: 1 })
};

export const TRAIL_CHOICES = Object.fromEntries([["none", "None"], ...Object.entries(TRAILS).map(([id, t]) => [id, t.name])]);

/** Follows dice and feeds the pooled trail meshes. */
export class TrailSystem {
  constructor() {
    this.pools = new Map();         // trailId -> { mesh, aOrigin, aBorn, next, count }
    this.scene = null;
    this.time = { value: 0 };
    this.t0 = performance.now();
    this.state = new WeakMap();     // dicemesh -> { x, y, z, acc }
    this.lastEmit = 0;
  }

  reset() {
    for (const p of this.pools.values()) {
      p.mesh.parent?.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    this.pools.clear();
  }

  pool(id, dicemesh, unit) {
    let p = this.pools.get(id);
    if (p) return p;
    const T = threeFrom(dicemesh);
    if (!T) return null;
    const recipe = TRAILS[id];
    const atlas = ensureAtlas(T);
    const made = particleGeometry(T, recipe.layer.count, true);
    const mesh = particleMesh(T, made.geometry, particleUniforms(recipe.layer, this.time, unit, atlas), "p");
    if (recipe.layer.additive !== false && recipe.layer.shape !== "smoke") mesh.layers.mask |= (dicemesh.layers?.mask ?? 1);
    mesh.visible = false;   // nothing alive in it yet
    this.scene.add(mesh);
    p = {
      mesh, aOrigin: made.aOrigin, aBorn: made.aBorn, aVel: made.aVel, next: 0, count: recipe.layer.count, unit,
      life: (recipe.layer.life ?? 1.2) + (recipe.layer.delay ?? 0), lastEmit: -Infinity
    };
    this.pools.set(id, p);
    return p;
  }

  /**
   * @param box       game.dice3d.box
   * @param trailFor  (dicemesh) => trail id or null
   */
  update(now, box, trailFor) {
    const scene = box?.scene;
    if (!scene) return;
    if (scene !== this.scene) { this.reset(); this.scene = scene; }
    this.time.value = (now - this.t0) / 1000;
    const unit = box.dicefactory?.baseScale || 1;
    const list = box.throwEngine?.diceList ?? [];
    let emitted = false;
    for (const dicemesh of list) {
      const id = trailFor(dicemesh);
      if (!id || !TRAILS[id]) continue;
      const pos = (dicemesh.parent ?? dicemesh).position;
      let st = this.state.get(dicemesh);
      if (!st) { st = { x: pos.x, y: pos.y, z: pos.z, acc: 0, t: now }; this.state.set(dicemesh, st); continue; }
      const dt = Math.min(Math.max((now - st.t) / 1000, 1 / 240), 0.25);
      st.t = now;
      const dx = pos.x - st.x, dy = pos.y - st.y, dz = pos.z - st.z;
      const dist = Math.hypot(dx, dy, dz) / unit;
      if (dist < 1e-4 || dist > 50) { st.x = pos.x; st.y = pos.y; st.z = pos.z; continue; }
      const p = this.pool(id, dicemesh, unit);
      if (!p) continue;
      if (p.unit !== unit) {
        // Dice So Nice rescaled the dice (autoscale, window resize): particle sizes follow
        const u = p.mesh.material.userData.adfLive ?? p.mesh.material.userData.adfSource;
        if (u) { u.uUnit.value = unit; u.uFloor.value = 0.01 * unit; }
        p.unit = unit;
      }
      st.acc += dist * TRAILS[id].rate * TRAIL_TUNING.density * TRAIL_TUNING.autoScale * (TRAIL_TUNING.mode ?? 1);
      const n = Math.min(Math.floor(st.acc), 40);
      st.acc -= Math.floor(st.acc);
      const o = p.aOrigin.array, b = p.aBorn.array, v = p.aVel.array;
      // a little of the die's own momentum, so particles keep drifting its way and sparks stretch along its path
      const inv = 0.22 / (dt * unit);
      let vx = dx * inv, vy = dy * inv, vz = dz * inv;
      const sp = Math.hypot(vx, vy, vz);
      if (sp > 3) { const k = 3 / sp; vx *= k; vy *= k; vz *= k; }
      const i0 = p.next;
      for (let k = 0; k < n; k++) {
        const f = (k + 1) / n;
        const i = (i0 + k) % p.count;
        o[i * 3] = st.x + dx * f; o[i * 3 + 1] = st.y + dy * f; o[i * 3 + 2] = st.z + dz * f;
        v[i * 3] = vx; v[i * 3 + 1] = vy; v[i * 3 + 2] = vz;
        b[i] = this.time.value - (1 - f) * 0.016;
      }
      if (n) {
        // send only the instances that changed to the GPU (the ring can wrap around the end)
        const wrap = i0 + n > p.count;
        const head = wrap ? p.count - i0 : n;
        for (const attr of [p.aOrigin, p.aVel]) {
          attr.addUpdateRange(i0 * 3, head * 3);
          if (wrap) attr.addUpdateRange(0, (i0 + n - p.count) * 3);
          attr.needsUpdate = true;
        }
        p.aBorn.addUpdateRange(i0, head);
        if (wrap) p.aBorn.addUpdateRange(0, i0 + n - p.count);
        p.aBorn.needsUpdate = true;
        p.lastEmit = now;
        p.mesh.visible = true;
        emitted = true;
      }
      p.next = (i0 + n) % p.count;
      st.x = pos.x; st.y = pos.y; st.z = pos.z;
    }
    // a pool with nothing alive in it stops drawing, so an idle trail costs nothing
    for (const p of this.pools.values()) if (now - p.lastEmit > p.life * 1000 + 200) p.mesh.visible = false;
    if (emitted) {
      this.lastEmit = now;
      // keep Dice So Nice rendering while trails are alive
      if (box.diceScene) box.diceScene.animatedDiceDetected = true;
    }
  }
}
