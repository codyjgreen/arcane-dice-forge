/**
 * Thumbnails for the Forge window.
 *
 * Every thumbnail is drawn from the same data the real thing is made from: a dice set's shell and core
 * colours and what floats inside it, an effect's ground and particle layers, a trail's particles. Nothing
 * here is a stored image, so new sets, effects and trails get their thumbnail for free.
 *
 * All the thumbnails of a tab are drawn into one small sprite sheet, so a few hundred cards share one image.
 */
import { SPRITES } from "./liquid-core.js";

export const THUMB = 96;   // pixels drawn per thumbnail; shown at half size so it stays sharp on dense screens
const COLS = 12;
const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ small helpers */
function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
}
function rgba(hex, a = 1) {
  const h = String(hex).replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function mix(a, b, t) {
  const pa = parseInt(String(a).replace("#", ""), 16), pb = parseInt(String(b).replace("#", ""), 16);
  const c = (s) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t);
  return `#${((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1)}`;
}
function hslHex(h, s = 0.9, l = 0.62) {
  const f = (n) => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }
function chip(g, S, color) {
  const r = S * 0.17, m = 2;
  g.beginPath();
  g.moveTo(m + r, m);
  g.arcTo(S - m, m, S - m, S - m, r);
  g.arcTo(S - m, S - m, m, S - m, r);
  g.arcTo(m, S - m, m, m, r);
  g.arcTo(m, m, S - m, m, r);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

const tinted = new Map();
/** Draw an icon from the shared atlas in one colour. Returns false if the atlas isn't loaded. */
function icon(g, name, x, y, size, color) {
  const idx = SPRITES.index?.[name];
  const img = SPRITES.image;
  if (idx === undefined || !img) return false;
  const key = `${name}|${color}`;
  let c = tinted.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 128;
    const cg = c.getContext("2d");
    cg.drawImage(img, (idx % 12) * 128, Math.floor(idx / 12) * 128, 128, 128, 0, 0, 128, 128);
    cg.globalCompositeOperation = "source-in";
    cg.fillStyle = color;
    cg.fillRect(0, 0, 128, 128);
    tinted.set(key, c);
  }
  g.drawImage(c, x - size / 2, y - size / 2, size, size);
  return true;
}

/* ------------------------------------------------------------------ particles */
function dot(g, x, y, r, color) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(color, 1));
  gr.addColorStop(0.35, rgba(color, 0.7));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  circle(g, x, y, r);
  g.fill();
}
function star(g, x, y, r, color) {
  g.fillStyle = rgba(color, 0.95);
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, rr = i % 2 ? r * 0.2 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}
function ring(g, x, y, r, color) {
  g.lineWidth = Math.max(1.5, r * 0.22);
  g.strokeStyle = rgba(color, 0.9);
  circle(g, x, y, r);
  g.stroke();
}
function spark(g, x, y, r, color) {
  g.lineCap = "round";
  g.lineWidth = Math.max(1.5, r * 0.3);
  g.strokeStyle = rgba(color, 0.95);
  g.beginPath();
  g.moveTo(x - r, y + r * 0.5);
  g.lineTo(x + r, y - r * 0.5);
  g.stroke();
}
function smoke(g, x, y, r, color) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(color, 0.75));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  circle(g, x, y, r);
  g.fill();
}
function particle(g, shape, x, y, r, color, name) {
  switch (shape) {
    case "star": return star(g, x, y, r * 1.3, color);
    case "ring": return ring(g, x, y, r * 0.8, color);
    case "spark": return spark(g, x, y, r * 1.5, color);
    case "smoke": return smoke(g, x, y, r * 1.6, color);
    case "icon": return icon(g, name, x, y, r * 2.6, color) || dot(g, x, y, r, color);
    default: return dot(g, x, y, r, color);
  }
}
const shapeOf = (L) => L?.shape ?? (L?.icon ? "icon" : "dot");
const isAdditive = (L) => L?.additive !== false && shapeOf(L) !== "smoke";
const layerColor = (L, i, rand) => {
  if (L.rainbow) return hslHex(rand());
  const c = L.colors ?? ["#ffffff"];
  return (i % 2 ? c[1] : c[0]) ?? c[0];
};

/* ------------------------------------------------------------------ ground layers (drawn in a circle of radius R) */
function ground(g, type, R, c1, c2, rand) {
  const stroke = (w, c, a = 1) => { g.lineWidth = w; g.strokeStyle = rgba(c, a); };
  const ringAt = (k, w, c, a) => { stroke(w, c, a); circle(g, 0, 0, R * k); g.stroke(); };
  const jag = (a, len, wig, steps = 5) => {
    g.beginPath();
    g.moveTo(0, 0);
    for (let k = 1; k <= steps; k++) {
      const aa = a + (rand() - 0.5) * wig;
      g.lineTo(Math.cos(aa) * R * len * k / steps, Math.sin(aa) * R * len * k / steps);
    }
    g.stroke();
  };
  switch (type) {
    case "sigil":
      for (const k of [0.95, 0.8, 0.5]) ringAt(k, R * 0.045, c1, 0.95);
      stroke(R * 0.04, c2, 0.9);
      for (const off of [0, Math.PI]) {
        g.beginPath();
        for (let i = 0; i < 3; i++) { const a = off + i * TAU / 3 - Math.PI / 2; g.lineTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); }
        g.closePath();
        g.stroke();
      }
      break;
    case "runes":
      ringAt(0.95, R * 0.045, c1, 0.95);
      ringAt(0.78, R * 0.04, c1, 0.8);
      stroke(R * 0.05, c2, 0.95);
      for (let i = 0; i < 20; i++) {
        const a = i * TAU / 20;
        g.beginPath();
        g.moveTo(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82);
        g.lineTo(Math.cos(a) * R * (i % 3 ? 0.88 : 0.93), Math.sin(a) * R * (i % 3 ? 0.88 : 0.93));
        g.stroke();
      }
      break;
    case "cracks":
      stroke(R * 0.05, c1, 0.95);
      for (let i = 0; i < 8; i++) jag(i * TAU / 8 + 0.2, 0.7 + 0.3 * rand(), 0.55);
      break;
    case "pentagram":
      ringAt(0.92, R * 0.045, c1, 0.95);
      stroke(R * 0.04, c2, 0.95);
      g.beginPath();
      for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * TAU * 2 / 5; g.lineTo(Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88); }
      g.stroke();
      break;
    case "rays": {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
      gr.addColorStop(0, rgba(c1, 0.85));
      gr.addColorStop(1, rgba(c2, 0));
      g.fillStyle = gr;
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12, w = 0.11;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a - w) * R, Math.sin(a - w) * R);
        g.lineTo(Math.cos(a + w) * R, Math.sin(a + w) * R);
        g.closePath();
        g.fill();
      }
      break;
    }
    case "ripples":
      for (const k of [0.95, 0.65, 0.35]) ringAt(k, R * 0.06, k === 0.95 ? c2 : c1, 0.35 + 0.3 * k);
      break;
    case "frost":
      stroke(R * 0.045, c1, 0.95);
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8, len = 0.75 + 0.25 * rand();
        jag(a, len, 0.08, 2);
        for (const s of [-1, 1]) {
          const b = a + s * 0.5, bx = Math.cos(a) * R * len * 0.55, by = Math.sin(a) * R * len * 0.55;
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(bx + Math.cos(b) * R * 0.2, by + Math.sin(b) * R * 0.2);
          g.stroke();
        }
      }
      break;
    case "bloom":
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5 - Math.PI / 2;
        g.beginPath();
        g.ellipse(Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45, R * 0.45, R * 0.26, a, 0, TAU);
        g.fillStyle = rgba(i % 2 ? c1 : c2, 0.55);
        g.fill();
        g.lineWidth = R * 0.03;
        g.strokeStyle = rgba(c1, 0.9);
        g.stroke();
      }
      break;
    case "portal":
      stroke(R * 0.07, c1, 0.9);
      for (let arm = 0; arm < 3; arm++) {
        g.beginPath();
        for (let k = 0; k <= 24; k++) {
          const t = k / 24, a = arm * TAU / 3 + t * 4.2, r = R * (0.12 + 0.82 * t);
          g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.stroke();
      }
      break;
    case "bolt":
      stroke(R * 0.06, c1, 1);
      for (let i = 0; i < 4; i++) jag(i * TAU / 4 + 0.4, 0.95, 0.7, 6);
      break;
    case "hex":
      stroke(R * 0.035, c1, 0.9);
      for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
        if (Math.abs(q + r) > 2) continue;
        const cx = R * 0.3 * (q + r / 2), cy = R * 0.3 * 0.866 * r;
        g.beginPath();
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.lineTo(cx + Math.cos(a) * R * 0.17, cy + Math.sin(a) * R * 0.17); }
        g.closePath();
        g.stroke();
      }
      break;
    default: {   // flash
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
      gr.addColorStop(0, rgba(c1, 0.9));
      gr.addColorStop(0.5, rgba(c2, 0.4));
      gr.addColorStop(1, rgba(c2, 0));
      g.fillStyle = gr;
      circle(g, 0, 0, R);
      g.fill();
      ringAt(0.78, R * 0.07, c1, 0.9);
    }
  }
}

/* ------------------------------------------------------------------ the thumbnails */
/** A dice set: its shell, the core glowing through it, whatever floats inside, and a number. */
export function drawDice(g, S, look, seed = "") {
  const rand = rng(seed);
  chip(g, S, look?.shell ?? "#2b2b33");
  const cx = S / 2, cy = S / 2;
  if (!look) {
    g.lineWidth = S * 0.035;
    g.strokeStyle = "rgba(255,255,255,0.35)";
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6; g.lineTo(cx + Math.cos(a) * S * 0.3, cy + Math.sin(a) * S * 0.3); }
    g.closePath();
    g.stroke();
  } else if (look.kind === "liquid") {
    const gr = g.createRadialGradient(cx, cy, 1, cx, cy, S * 0.47);
    gr.addColorStop(0, rgba(look.core[2], 0.95));
    gr.addColorStop(0.42, rgba(look.core[1], 0.9));
    gr.addColorStop(0.8, rgba(look.core[0], 0.75));
    gr.addColorStop(1, rgba(look.core[0], 0));
    g.fillStyle = gr;
    circle(g, cx, cy, S * 0.47);
    g.fill();
    const R = S * 0.2;
    switch (look.inclusion) {
      case "eye": case "eyes": {
        const eyes = look.inclusion === "eyes" ? [[cx, cy, 1], [cx - S * 0.2, cy - S * 0.16, 0.62], [cx + S * 0.2, cy + S * 0.15, 0.62]] : [[cx, cy, 1.15]];
        for (const [x, y, k] of eyes) {
          g.fillStyle = "#efe9df";
          g.beginPath();
          g.ellipse(x, y, R * k * 1.25, R * k * 0.8, 0, 0, TAU);
          g.fill();
          g.fillStyle = look.incColorA;
          circle(g, x, y, R * k * 0.6);
          g.fill();
          g.fillStyle = "#050505";
          g.beginPath();
          if (look.incVariant === "slit") g.ellipse(x, y, R * k * 0.13, R * k * 0.52, 0, 0, TAU);
          else if (look.incVariant === "goat") g.ellipse(x, y, R * k * 0.42, R * k * 0.16, 0, 0, TAU);
          else circle(g, x, y, R * k * 0.27);
          g.fill();
        }
        break;
      }
      case "sprite": icon(g, look.icon, cx, cy, S * 0.5, look.incColorA) || dot(g, cx, cy, R, look.incColorA); break;
      case "orbit":
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4 + 0.5;
          icon(g, look.icon, cx + Math.cos(a) * S * 0.24, cy + Math.sin(a) * S * 0.2, S * 0.2, look.incColorA);
        }
        break;
      case "moon": icon(g, "moon", cx, cy, S * 0.46, look.incColorA); break;
      case "planet": icon(g, "ringed-planet", cx, cy, S * 0.5, look.incColorA); break;
      case "sun": icon(g, "sun", cx, cy, S * 0.5, look.incColorA); break;
      case "heart": icon(g, "heart", cx, cy, S * 0.42, look.incColorA); break;
      case "crystal": icon(g, "emerald", cx, cy, S * 0.46, look.incColorA); break;
      case "d20": icon(g, "dice-twenty-faces-twenty", cx, cy, S * 0.46, look.incColorA); break;
      case "eclipse":
        g.fillStyle = look.incColorA;
        circle(g, cx, cy, S * 0.23);
        g.fill();
        g.fillStyle = "#050505";
        circle(g, cx + S * 0.05, cy - S * 0.03, S * 0.19);
        g.fill();
        break;
      default: break;   // nothing inside: the core on its own
    }
  } else if (look.kind === "glow") {
    g.lineCap = "round";
    g.shadowColor = look.glow;
    g.shadowBlur = S * 0.1;
    g.strokeStyle = look.glow;
    for (let i = 0; i < 5; i++) {
      g.lineWidth = S * (0.02 + 0.02 * rand());
      let x = S * (0.1 + 0.8 * rand()), y = S * (0.1 + 0.8 * rand());
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        x = Math.min(Math.max(x + (rand() - 0.5) * S * 0.5, S * 0.06), S * 0.94);
        y = Math.min(Math.max(y + (rand() - 0.5) * S * 0.5, S * 0.06), S * 0.94);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.shadowBlur = 0;
  }
  // the number, as it sits on the die
  g.font = `bold ${Math.round(S * 0.2)}px Georgia, "Times New Roman", serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = S * 0.05;
  g.strokeStyle = "rgba(0,0,0,0.85)";
  g.strokeText("20", S * 0.74, S * 0.78);
  g.fillStyle = look?.label ?? "#ffffff";
  g.fillText("20", S * 0.74, S * 0.78);
}

/** A burst effect: its ground layer seen at a slant, with its particles above. */
export function drawEffect(g, S, recipe, seed = "") {
  const rand = rng(seed);
  const layers = recipe?.layers ?? [];
  const gl = layers.find((L) => L.type === "g");
  chip(g, S, gl && gl.additive === false ? "#3b3e47" : "#101218");
  if (gl) {
    g.save();
    g.translate(S / 2, S * 0.66);
    g.scale(1, 0.5);
    g.globalCompositeOperation = gl.additive === false ? "source-over" : "lighter";
    const c = gl.colors ?? ["#ffffff"];
    ground(g, gl.ground, S * 0.43, c[0], c[1] ?? c[0], rand);
    g.restore();
  }
  let drawn = 0;
  for (const L of layers) {
    if (L.type === "g") continue;
    const shape = shapeOf(L);
    g.globalCompositeOperation = isAdditive(L) ? "lighter" : "source-over";
    const count = shape === "smoke" ? 3 : 7;
    for (let i = 0; i < count && drawn < 18; i++, drawn++) {
      particle(g, shape, S * (0.14 + 0.72 * rand()), S * (0.1 + 0.48 * rand()), S * (0.045 + 0.04 * rand()), layerColor(L, i, rand), L.icon);
    }
  }
  g.globalCompositeOperation = "source-over";
}

function trailParticles(g, S, layer, rand, count, alpha = 1) {
  const shape = shapeOf(layer);
  g.globalCompositeOperation = isAdditive(layer) ? "lighter" : "source-over";
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);   // 0 = oldest, at the tail; 1 = newest, at the die
    const x = S * (0.14 + 0.68 * t) + (rand() - 0.5) * S * 0.07;
    const y = S * (0.84 - 0.62 * t) + (rand() - 0.5) * S * 0.07 - Math.sin(t * Math.PI) * S * 0.05;
    const r = S * (0.03 + 0.05 * t) * (shape === "smoke" ? 1.5 : 1);
    const c = layer.colors ?? ["#ffffff"];
    const color = layer.rainbow ? hslHex(t * 0.85) : layer.colorBy === "life" ? mix(c[0], c[1] ?? c[0], 1 - t) : (i % 2 ? c[1] : c[0]) ?? c[0];
    g.globalAlpha = alpha * (0.35 + 0.65 * t);
    particle(g, shape, x, y, r, color, layer.icon);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
}

/** A dice trail: its particles strung along the path of a throw. */
export function drawTrail(g, S, layer, seed = "") {
  const rand = rng(seed);
  chip(g, S, layer && !isAdditive(layer) ? "#3b3e47" : "#101218");
  if (layer) trailParticles(g, S, layer, rand, 14);
}

/** A combo: the dice, with its trail and its nat 20 effect around them. */
export function drawCombo(g, S, { look, trail, effect, seed = "" }) {
  drawDice(g, S, look, seed);
  const rand = rng(seed);
  if (trail) trailParticles(g, S, trail, rand, 8, 0.95);
  const layers = effect?.layers ?? [];
  const gl = layers.find((L) => L.type === "g");
  if (gl) {
    g.save();
    g.translate(S / 2, S * 0.9);
    g.scale(1, 0.3);
    g.globalCompositeOperation = "lighter";
    const c = gl.colors ?? ["#ffffff"];
    ground(g, gl.ground, S * 0.46, c[0], c[1] ?? c[0], rand);
    g.restore();
  }
  const pl = layers.find((L) => L.type !== "g");
  if (pl) {
    g.globalCompositeOperation = isAdditive(pl) ? "lighter" : "source-over";
    for (let i = 0; i < 5; i++) particle(g, shapeOf(pl), S * (0.1 + 0.8 * rand()), S * (0.08 + 0.3 * rand()), S * (0.04 + 0.03 * rand()), layerColor(pl, i, rand), pl.icon);
    g.globalCompositeOperation = "source-over";
  }
}

/* ------------------------------------------------------------------ the sheet */
export class ThumbSheet {
  constructor(count) {
    this.cols = COLS;
    this.rows = Math.max(1, Math.ceil(count / COLS));
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.cols * THUMB;
    this.canvas.height = this.rows * THUMB;
    this.g = this.canvas.getContext("2d");
    this.next = 0;
    this.url = null;
  }
  /** Draw the next thumbnail; returns its cell { x, y } in the sheet. */
  add(draw) {
    const i = this.next++;
    const cell = { x: i % this.cols, y: Math.floor(i / this.cols) };
    this.g.save();
    this.g.translate(cell.x * THUMB, cell.y * THUMB);
    this.g.beginPath();
    this.g.rect(0, 0, THUMB, THUMB);
    this.g.clip();
    draw(this.g, THUMB);
    this.g.restore();
    return cell;
  }
  /** The sheet as a data URL (made once). WebP keeps a few hundred thumbnails to a fraction of a megabyte. */
  toURL() {
    if (!this.url) {
      const webp = this.canvas.toDataURL("image/webp", 0.9);
      this.url = webp.startsWith("data:image/webp") ? webp : this.canvas.toDataURL("image/png");
    }
    return this.url;
  }
}
