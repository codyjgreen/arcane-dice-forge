/**
 * Burst effects played around a die (nat 20, nat 1, every landing...). Each recipe is a list of layers
 * for fx-engine.js. They are registered as Dice So Nice special effects AND offered in our own per-player
 * picker, so any effect can go with any dice.
 */
import { threeFrom, ensureAtlas, particleUniforms, particleGeometry, particleMesh, groundQuad, groundMesh, beamQuad, beamMesh, boltMesh, textQuad, textMesh, releaseMaterial, layersDuration } from "./fx-engine.js";
import { LIVE } from "./liquid-core.js";

// layer helpers
const P = (o) => ({ type: "p", count: 60, ...o });
const G = (ground, colors, o = {}) => ({ type: "g", ground, colors, radius: 2.6, life: 2.2, ...o });
const B = (o) => ({ type: "beam", width: 1.1, height: 6, life: 1.6, colors: ["#ffffff"], ...o });          // light pillar
const BOLT = (o) => ({ type: "bolt", height: 7, width: 0.3, life: 0.9, colors: ["#ffffff", "#80c8ff"], ...o });   // lightning from above
const TXT = (o) => ({ type: "text", text: "CRITICAL!", size: [3.6, 0.9], life: 1.8, colors: ["#ffd23a"], ...o });  // floating words

const GOLD = ["#fff4c0", "#ffb020"];
const RED = ["#ff3010", "#ff8a30"];
const CYAN = ["#7af5ff", "#c58bff"];

export const EFFECTS = {
  // ------------------------------------------------------------ triumphant
  ADFStarburst: { name: "Radiant Starburst", tags: "win", layers: [
    G("flash", GOLD, { radius: 3.2, life: 1.2 }),
    P({ count: 110, motion: "burst", speed: [2.5, 7], gravity: 3.5, size: [0.36, 0.05], colors: GOLD, life: 1.4 }),
    P({ count: 50, motion: "float", speed: [0.5, 1.5], radius: 1.2, size: [0.12, 0], colors: ["#ffffff", "#ffe080"], shape: "star", life: 1.6 })] },
  ADFArcaneSigil: { name: "Arcane Sigil", tags: "win", layers: [
    G("sigil", CYAN, { life: 2.6 }),
    P({ count: 70, motion: "float", speed: [0.6, 1.6], radius: 1.6, size: [0.12, 0], colors: ["#a0f8ff", "#d0a0ff"], life: 2, delay: 0.8 })] },
  ADFFireworks: { name: "Fireworks", tags: "win", layers: [
    P({ count: 140, motion: "burst", speed: [3, 8], drag: 1.5, gravity: 1.2, size: [0.25, 0.02], rainbow: true, shape: "spark", life: 1.6, delay: 0.6 }),
    P({ count: 60, motion: "burst", speed: [1, 3], drag: 2, gravity: 0.6, size: [0.15, 0], rainbow: true, shape: "star", life: 1.8, delay: 0.8, flicker: 0.5 })] },
  ADFConfetti: { name: "Confetti Pop", tags: "win", layers: [
    P({ count: 120, motion: "confetti", speed: [4, 8], drag: 2.2, gravity: 2.2, flutter: 0.35, rot: 6, size: [0.22, 0.18], rainbow: true, shape: "icon", icon: "drop", life: 2.2 })] },
  ADFCoinShower: { name: "Coin Shower", tags: "win", layers: [
    P({ count: 70, motion: "rain", speed: [3, 5], height: 5, radius: 2.2, rot: 5, size: [0.4, 0.35], colors: ["#ffd84a", "#c89010"], icon: "two-coins", life: 1.8, delay: 0.8 }),
    G("flash", GOLD, { radius: 2.4, life: 1 })] },
  ADFHeartBurst: { name: "Heart Explosion", tags: "love", layers: [
    P({ count: 60, motion: "burst", speed: [2, 6], drag: 1.6, gravity: 1, rot: 2, size: [0.45, 0.25], colors: ["#ff4a8a", "#ffb0d0"], icon: "heart", life: 1.8 }),
    G("flash", ["#ffb0d0", "#ff2a6a"], { life: 1 })] },
  ADFLoveRain: { name: "Love Rain", tags: "love", layers: [
    P({ count: 60, motion: "rain", speed: [1.5, 3], height: 4.5, radius: 2.5, rot: 1.5, size: [0.4, 0.3], colors: ["#ff6aa0", "#ff2a5a"], icon: "heart", life: 2.4, delay: 1 })] },
  ADFDivineLight: { name: "Divine Light", tags: "holy", layers: [
    G("rays", ["#fff8d0", "#ffd36b"], { radius: 3.4, life: 2.6 }),
    P({ count: 80, motion: "float", speed: [0.8, 2], radius: 1.4, size: [0.14, 0], colors: ["#ffffff", "#ffe8a0"], shape: "star", life: 2.2, delay: 0.6 })] },
  ADFHalo: { name: "Holy Halo", tags: "holy", layers: [
    P({ count: 40, motion: "orbit", spin: 2.5, radius: 1.3, size: [0.22, 0.22], colors: ["#fff8d0", "#ffd36b"], shape: "star", life: 2.2, delay: 0.2 }),
    G("flash", ["#ffffff", "#ffe080"], { life: 1 })] },
  ADFPhoenix: { name: "Phoenix Rise", tags: "fire", layers: [
    P({ count: 120, motion: "spiral", speed: [1.5, 3], spin: 5, radius: 1.1, size: [0.3, 0.02], colors: ["#ffe680", "#ff3a00"], colorBy: "life", life: 1.6, delay: 0.5 }),
    G("flash", ["#ffd040", "#ff4000"], { life: 1.2 }),
    P({ count: 20, motion: "float", speed: [1, 2], radius: 0.8, size: [0.5, 0.2], colors: ["#ffb040", "#ff4000"], icon: "feather", rot: 1, life: 2, delay: 0.5 })] },
  ADFDragonFire: { name: "Dragon Fire", tags: "fire", layers: [
    P({ count: 140, motion: "fountain", speed: [3, 6], drag: 1.2, size: [0.25, 0.7], colors: ["#ffe680", "#ff2000"], colorBy: "life", life: 1.2, delay: 0.5 }),
    P({ count: 30, motion: "fountain", speed: [2, 3], drag: 1, size: [0.5, 1.4], colors: ["#3a2a2a", "#0a0a0a"], shape: "smoke", life: 2, delay: 0.5 })] },
  ADFExplosion: { name: "Explosion", tags: "fire", layers: [
    G("flash", ["#ffffff", "#ff8a20"], { radius: 3.4, life: 1 }),
    P({ count: 120, motion: "burst", speed: [3, 9], drag: 2.5, size: [0.4, 0.9], colors: ["#ffe680", "#ff3000"], colorBy: "life", life: 0.9 }),
    P({ count: 40, motion: "burst", speed: [1, 3], drag: 1.2, drift: [0, 0.8, 0], size: [0.6, 1.6], colors: ["#3a2a20", "#100a08"], shape: "smoke", life: 2.4, delay: 0.1 }),
    P({ count: 50, motion: "burst", speed: [4, 9], gravity: 6, size: [0.12, 0.03], colors: RED, shape: "spark", life: 1.4 })] },
  ADFMeteor: { name: "Meteor Impact", tags: "fire", layers: [
    P({ count: 40, motion: "rain", speed: [9, 10], height: 7, radius: 0.2, size: [0.6, 0.3], colors: ["#ffffff", "#ff6000"], shape: "spark", life: 0.75, delay: 0.05 }),
    G("ripples", ["#ffb040", "#ff3000"], { radius: 3.2, life: 1.8 }),
    P({ count: 90, motion: "ring", speed: [3, 7], drag: 2, size: [0.4, 1], colors: ["#5a4030", "#1a1410"], shape: "smoke", life: 1.6, delay: 0.2 })] },
  ADFLightning: { name: "Lightning Strike", tags: "storm", layers: [
    G("bolt", ["#ffffff", "#5ab0ff"], { radius: 3, life: 1.4 }),
    P({ count: 80, motion: "burst", speed: [3, 8], gravity: 4, size: [0.16, 0.03], colors: ["#ffffff", "#80c8ff"], shape: "spark", life: 1, flicker: 0.4 })] },
  ADFThunderclap: { name: "Thunderclap", tags: "storm", layers: [
    G("flash", ["#e0f4ff", "#3a7bff"], { radius: 3.6, life: 1.1 }),
    P({ count: 100, motion: "ring", speed: [4, 9], drag: 2, size: [0.25, 0.05], colors: ["#ffffff", "#80b0ff"], shape: "spark", life: 1 }),
    P({ count: 30, motion: "burst", speed: [1, 2], drag: 1, size: [0.5, 1.2], colors: ["#3a4050", "#1a1c24"], shape: "smoke", life: 1.8 })] },
  ADFSupernova: { name: "Supernova", tags: "cosmic", layers: [
    G("flash", ["#ffffff", "#8a5aff"], { radius: 4, life: 1.4 }),
    P({ count: 160, motion: "burst", speed: [4, 10], drag: 1.8, size: [0.3, 0.02], colors: ["#ffffff", "#6aa0ff"], shape: "star", life: 1.6 }),
    P({ count: 80, motion: "ring", speed: [3, 6], drag: 1, size: [0.25, 0.05], colors: ["#ff8af0", "#8a5aff"], life: 1.6 })] },
  ADFGalaxySwirl: { name: "Galaxy Swirl", tags: "cosmic", layers: [
    G("portal", ["#ffffff", "#6a2aff"], { radius: 2.6, life: 2.4 }),
    P({ count: 120, motion: "orbit", spin: 3.5, radius: 1.5, size: [0.12, 0.08], colors: ["#ffffff", "#b090ff"], shape: "star", life: 2.2, delay: 0.6 })] },
  ADFStarShower: { name: "Star Shower", tags: "cosmic", layers: [
    P({ count: 50, motion: "rain", speed: [2, 4], height: 5, radius: 2.5, rot: 3, size: [0.35, 0.25], colors: ["#fff4a0", "#ffffff"], icon: "star5", life: 2, delay: 1 }),
    P({ count: 40, motion: "rain", speed: [6, 8], height: 6, radius: 2.5, size: [0.3, 0.1], colors: ["#ffffff", "#a0c8ff"], shape: "spark", life: 0.9, delay: 1.2 })] },
  ADFRainbow: { name: "Rainbow Burst", tags: "fun", layers: [
    P({ count: 150, motion: "burst", speed: [2.5, 7], drag: 1.4, size: [0.3, 0.05], rainbow: true, life: 1.6 }),
    P({ count: 30, motion: "float", speed: [0.6, 1.4], radius: 1.4, size: [0.3, 0.1], rainbow: true, icon: "rainbow-star", life: 2, delay: 0.4 })] },
  ADFMagicMissile: { name: "Magic Missile", tags: "arcane", layers: [
    P({ count: 90, motion: "implode", radius: 3, size: [0.2, 0.08], colors: ["#e0b0ff", "#7a3aff"], shape: "spark", life: 0.8, delay: 0.4 }),
    G("flash", ["#f0d0ff", "#8a3aff"], { life: 1.6, start: 0.8 })] },
  ADFFairyDust: { name: "Fairy Dust", tags: "nature", layers: [
    P({ count: 90, motion: "float", speed: [0.6, 1.8], radius: 1.6, flutter: 0.25, size: [0.14, 0], colors: ["#fff8b0", "#ff9af0"], shape: "star", life: 2.4, delay: 0.8, flicker: 0.4 }),
    P({ count: 6, motion: "float", speed: [0.8, 1.2], radius: 1, flutter: 0.4, size: [0.5, 0.4], colors: ["#fff0a0", "#ffd0ff"], icon: "fairy", life: 2.4 })] },
  ADFButterflies: { name: "Butterfly Release", tags: "nature", layers: [
    P({ count: 26, motion: "float", speed: [0.8, 1.8], radius: 1.4, flutter: 0.6, size: [0.45, 0.35], rainbow: true, icon: "butterfly", life: 2.6, delay: 0.5 })] },
  ADFBloom: { name: "Flower Bloom", tags: "nature", layers: [
    G("bloom", ["#ffd0f0", "#ff5aa8"], { radius: 2.2, life: 2.6 }),
    P({ count: 30, motion: "float", speed: [0.6, 1.4], radius: 1.4, flutter: 0.3, rot: 1, size: [0.35, 0.3], colors: ["#ffb0e0", "#ffffff"], icon: "flower-twirl", life: 2.4, delay: 0.6 })] },
  ADFPetals: { name: "Cherry Blossoms", tags: "nature", layers: [
    P({ count: 80, motion: "confetti", speed: [3, 6], drag: 2, gravity: 1.2, flutter: 0.5, rot: 3, size: [0.25, 0.22], colors: ["#ffd0e8", "#ff8ac0"], icon: "drop", life: 2.6 })] },
  ADFSnowBurst: { name: "Snow Burst", tags: "ice", layers: [
    G("frost", ["#ffffff", "#7ad0ff"], { radius: 2.6, life: 2.4 }),
    P({ count: 70, motion: "confetti", speed: [3, 6], drag: 2, gravity: 0.8, flutter: 0.4, rot: 2, size: [0.3, 0.25], colors: ["#ffffff", "#c0e8ff"], icon: "snowflake-1", life: 2.4 })] },
  ADFIceShatter: { name: "Ice Shatter", tags: "ice", layers: [
    G("frost", ["#e0f8ff", "#3a9aff"], { radius: 2.8, life: 2 }),
    P({ count: 60, motion: "burst", speed: [3, 7], gravity: 5, rot: 6, size: [0.3, 0.2], colors: ["#e0f8ff", "#80c8ff"], icon: "ice-cube", life: 1.4 })] },
  ADFCrystalBurst: { name: "Crystal Burst", tags: "gem", layers: [
    P({ count: 50, motion: "burst", speed: [3, 6], gravity: 4, rot: 5, size: [0.35, 0.25], rainbow: true, icon: "cut-diamond", life: 1.6 }),
    P({ count: 60, motion: "burst", speed: [1, 3], size: [0.12, 0], colors: ["#ffffff", "#d0f0ff"], shape: "star", life: 1.2 })] },
  ADFMusic: { name: "Music Notes", tags: "fun", layers: [
    P({ count: 30, motion: "float", speed: [0.8, 1.8], radius: 1.3, flutter: 0.4, size: [0.45, 0.35], rainbow: true, icon: "musical-notes", life: 2.4, delay: 0.8 })] },
  ADFBubbles: { name: "Bubble Pop", tags: "fun", layers: [
    P({ count: 50, motion: "float", speed: [0.6, 1.6], radius: 1.5, flutter: 0.25, size: [0.2, 0.45], colors: ["#d0f8ff", "#a0c0ff"], shape: "ring", life: 2.2, delay: 0.8 })] },
  ADFClover: { name: "Lucky Clover", tags: "fun", layers: [
    P({ count: 60, motion: "confetti", speed: [4, 7], drag: 2, gravity: 1.8, flutter: 0.3, rot: 4, size: [0.32, 0.28], colors: ["#4aff6a", "#1a9a3a"], icon: "shamrock", life: 2.2 }),
    P({ count: 20, motion: "burst", speed: [2, 4], gravity: 3, rot: 6, size: [0.3, 0.25], colors: ["#ffd84a", "#c89010"], icon: "two-coins", life: 1.6 })] },
  ADFTrophy: { name: "Trophy Fanfare", tags: "win", layers: [
    P({ count: 8, motion: "orbit", spin: 2, radius: 1.4, size: [0.5, 0.5], colors: ["#ffe080", "#ffb020"], icon: "trophy-cup", life: 2.2 }),
    P({ count: 100, motion: "confetti", speed: [4, 8], drag: 2.2, gravity: 2, flutter: 0.3, rot: 6, size: [0.2, 0.16], rainbow: true, icon: "drop", life: 2.2 })] },
  ADFCoronation: { name: "Coronation", tags: "win", layers: [
    P({ count: 10, motion: "orbit", spin: 1.6, radius: 1.3, size: [0.5, 0.5], colors: ["#ffe080", "#ffb020"], icon: "crown", life: 2.4 }),
    G("rays", GOLD, { radius: 3, life: 2.4 })] },
  ADFLevelUp: { name: "Level Up", tags: "win", layers: [
    P({ count: 140, motion: "spiral", speed: [1.5, 3.5], spin: 6, radius: 1.2, size: [0.18, 0.02], colors: ["#fff8b0", "#40ffb0"], colorBy: "life", shape: "star", life: 1.8 }),
    G("hex", ["#80ffd0", "#ffe080"], { radius: 2.6, life: 2 })] },
  ADFLaser: { name: "Laser Show", tags: "tech", layers: [
    P({ count: 80, motion: "ring", speed: [5, 9], size: [0.18, 0.05], rainbow: true, shape: "spark", life: 1, delay: 0.8 }),
    G("hex", ["#ff2aff", "#2affff"], { radius: 2.8, life: 2 })] },
  ADFElectric: { name: "Electric Arc", tags: "storm", layers: [
    P({ count: 120, motion: "burst", speed: [2, 6], drag: 3, size: [0.14, 0.04], colors: ["#ffffff", "#3ab0ff"], shape: "spark", life: 0.6, delay: 1, flicker: 0.6 }),
    G("bolt", ["#e0f8ff", "#2a8aff"], { radius: 2.2, life: 1.6 })] },
  ADFWindGust: { name: "Wind Gust", tags: "nature", layers: [
    P({ count: 50, motion: "ring", speed: [3, 6], drag: 1, drift: [0, 0.6, 0], flutter: 0.3, rot: 5, size: [0.3, 0.2], colors: ["#7aff6a", "#2a9a3a"], icon: "oak-leaf", life: 1.8 })] },
  ADFAutumn: { name: "Autumn Fall", tags: "nature", layers: [
    P({ count: 60, motion: "confetti", speed: [3, 6], drag: 2, gravity: 1.2, flutter: 0.5, rot: 3, size: [0.32, 0.28], colors: ["#ff8a20", "#c02a00"], icon: "maple-leaf", life: 2.6 })] },
  ADFDisco: { name: "Disco Inferno", tags: "fun", layers: [
    P({ count: 60, motion: "orbit", spin: 4, radius: 1.6, size: [0.25, 0.25], rainbow: true, shape: "star", life: 2.2, flicker: 0.5 }),
    G("hex", ["#ff2aff", "#ffe02a"], { radius: 2.6, life: 2.2 })] },
  ADFPizza: { name: "Pizza Party", tags: "fun", layers: [
    P({ count: 40, motion: "confetti", speed: [4, 7], drag: 2, gravity: 2, flutter: 0.2, rot: 4, size: [0.4, 0.35], colors: ["#ffcf6a", "#e05a20"], icon: "pizza-slice", life: 2.2 })] },
  ADFSweets: { name: "Sweet Treats", tags: "fun", layers: [
    P({ count: 20, motion: "confetti", speed: [4, 7], drag: 2, gravity: 2, rot: 4, size: [0.4, 0.35], colors: ["#ff9ad0", "#ffd0a0"], icon: "donut", life: 2.2 }),
    P({ count: 20, motion: "confetti", speed: [4, 7], drag: 2, gravity: 2, rot: 4, size: [0.4, 0.35], colors: ["#ffb0e0", "#a0e0ff"], icon: "cupcake", life: 2.2 }),
    P({ count: 20, motion: "confetti", speed: [4, 7], drag: 2, gravity: 2, rot: 4, size: [0.35, 0.3], rainbow: true, icon: "wrapped-sweet", life: 2.2 })] },
  ADFPawPrints: { name: "Paw Prints", tags: "fun", layers: [
    P({ count: 24, motion: "ring", speed: [1.5, 3], drag: 1.5, size: [0.4, 0.35], colors: ["#ffb060", "#a05020"], icon: "paw-print", life: 2.2, delay: 0.8 })] },
  ADFDoves: { name: "Peace Doves", tags: "holy", layers: [
    P({ count: 12, motion: "float", speed: [1, 2.2], radius: 1.4, flutter: 0.5, size: [0.5, 0.4], colors: ["#ffffff", "#d0e8ff"], icon: "dove", life: 2.6, delay: 0.4 }),
    G("flash", ["#ffffff", "#d0e8ff"], { life: 1 })] },
  ADFGems: { name: "Treasure Hoard", tags: "gem", layers: [
    P({ count: 30, motion: "fountain", speed: [4, 6], gravity: 6, rot: 5, size: [0.35, 0.3], colors: ["#40ff90", "#108a40"], icon: "emerald", life: 1.8 }),
    P({ count: 30, motion: "fountain", speed: [4, 6], gravity: 6, rot: 5, size: [0.35, 0.3], colors: ["#ffd84a", "#c89010"], icon: "two-coins", life: 1.8 }),
    P({ count: 20, motion: "fountain", speed: [4, 6], gravity: 6, rot: 5, size: [0.35, 0.3], colors: ["#ff4a6a", "#a0102a"], icon: "cut-diamond", life: 1.8 })] },
  ADFShockwave: { name: "Shockwave", tags: "neutral", layers: [
    G("ripples", ["#ffffff", "#80c0ff"], { radius: 3.4, life: 1.6 }),
    P({ count: 80, motion: "ring", speed: [5, 9], drag: 2.5, size: [0.2, 0.6], colors: ["#d0e0ff", "#8090c0"], shape: "smoke", life: 1.2 })] },
  ADFRipple: { name: "Water Ripple", tags: "neutral", layers: [
    G("ripples", ["#c0f0ff", "#2a8aff"], { radius: 2.8, life: 2.2 }),
    P({ count: 50, motion: "fountain", speed: [3, 5], gravity: 8, size: [0.18, 0.08], colors: ["#e0f8ff", "#60b0ff"], icon: "drop", life: 1.2 })] },
  ADFPortal: { name: "Portal", tags: "arcane", layers: [
    G("portal", ["#ffffff", "#2affb0"], { radius: 2.8, life: 2.4 }),
    P({ count: 80, motion: "implode", radius: 2.6, size: [0.16, 0.04], colors: ["#e0fff0", "#2affb0"], shape: "star", life: 1.4, delay: 0.8 })] },
  ADFRuneCircle: { name: "Rune Circle", tags: "arcane", layers: [
    G("runes", ["#a0ff80", "#2aff6a"], { life: 2.6 }),
    P({ count: 40, motion: "float", speed: [0.6, 1.4], radius: 1.5, size: [0.14, 0], colors: ["#c0ffb0", "#40ff80"], life: 2, delay: 0.8 })] },
  ADFSpellbook: { name: "Spellbook Flurry", tags: "arcane", layers: [
    P({ count: 8, motion: "orbit", spin: 2.4, radius: 1.3, size: [0.5, 0.5], colors: ["#f0d8a0", "#a07030"], icon: "spell-book", life: 2.2 }),
    P({ count: 80, motion: "spiral", speed: [1, 2.5], spin: 4, radius: 1.2, size: [0.12, 0], colors: ["#e0c0ff", "#8a5aff"], shape: "star", life: 2 })] },

  // ------------------------------------------------------------ doom & gloom
  ADFDoomSmoke: { name: "Doom Smoke", tags: "fail", layers: [
    G("flash", ["#ff2a10", "#3a0000"], { radius: 2, life: 1 }),
    P({ count: 32, motion: "burst", speed: [0.6, 1.4], drift: [0, 0.9, 0], size: [0.4, 1.1], colors: ["#2a0a30", "#08020a"], shape: "smoke", life: 2.2, delay: 0.5 }),
    P({ count: 70, motion: "float", speed: [0.6, 1.6], radius: 1.2, gravity: 0, size: [0.14, 0], colors: RED, life: 1.8, delay: 0.5 })] },
  ADFCursedCracks: { name: "Cursed Cracks", tags: "fail", layers: [
    G("cracks", ["#ff3010", "#6a0000"], { radius: 2.8, life: 2.4 }),
    P({ count: 20, motion: "float", speed: [0.5, 1.2], radius: 0.8, size: [0.5, 1], colors: ["#140008", "#000000"], shape: "smoke", life: 2.2 })] },
  ADFSkullBurst: { name: "Skull Burst", tags: "fail", layers: [
    P({ count: 30, motion: "burst", speed: [2, 5], drag: 1.6, gravity: 1, rot: 2, size: [0.45, 0.35], colors: ["#f0f0e0", "#a0a090"], icon: "death-skull", life: 1.8 }),
    P({ count: 20, motion: "burst", speed: [0.5, 1.2], drift: [0, 0.8, 0], size: [0.5, 1.2], colors: ["#201820", "#000000"], shape: "smoke", life: 2 })] },
  ADFGhosts: { name: "Ghostly Wail", tags: "fail", layers: [
    P({ count: 12, motion: "float", speed: [0.8, 1.8], radius: 1.2, flutter: 0.5, size: [0.5, 0.45], colors: ["#ffffff", "#a0c0e0"], icon: "ghost", life: 2.4 }),
    G("ripples", ["#a0c0e0", "#304050"], { life: 2 })] },
  ADFBatSwarm: { name: "Bat Swarm", tags: "fail", layers: [
    P({ count: 40, motion: "burst", speed: [2, 5], drag: 0.8, drift: [0, 1, 0], flutter: 0.3, size: [0.4, 0.3], colors: ["#3a0008", "#ff2a2a"], icon: "bat", life: 2 })] },
  ADFBloodSplatter: { name: "Blood Splatter", tags: "fail", layers: [
    P({ count: 90, motion: "burst", speed: [2, 7], gravity: 9, size: [0.22, 0.12], colors: ["#c00010", "#5a0004"], icon: "drop", additive: false, life: 1.2 }),
    G("bloom", ["#a00010", "#400004"], { radius: 1.6, life: 2.4, additive: false })] },
  ADFToxicCloud: { name: "Toxic Cloud", tags: "fail", layers: [
    P({ count: 40, motion: "burst", speed: [0.8, 2], drag: 1, drift: [0, 0.5, 0], size: [0.5, 1.4], colors: ["#7aff2a", "#1a5a00"], shape: "smoke", life: 2.4 }),
    P({ count: 40, motion: "float", speed: [0.4, 1], radius: 1.4, size: [0.1, 0.3], colors: ["#c0ff60", "#60ff20"], shape: "ring", life: 2 })] },
  ADFHellfire: { name: "Hellfire", tags: "fail", layers: [
    G("pentagram", ["#ff3010", "#a00000"], { radius: 2.6, life: 2.4 }),
    P({ count: 120, motion: "fountain", speed: [1.5, 3.5], drag: 0.8, size: [0.25, 0.5], colors: ["#ffd040", "#c01000"], colorBy: "life", life: 1.2, delay: 0.6 })] },
  ADFVoid: { name: "Void Implosion", tags: "fail", layers: [
    G("portal", ["#c080ff", "#1a0030"], { radius: 2.4, life: 2.2 }),
    P({ count: 120, motion: "implode", radius: 2.8, size: [0.18, 0.02], colors: ["#d0a0ff", "#3a0a6a"], shape: "spark", life: 1.2, delay: 0.6 })] },
  ADFShatter: { name: "Glass Shatter", tags: "fail", layers: [
    G("cracks", ["#ffffff", "#80a0c0"], { radius: 2.6, life: 2 }),
    P({ count: 50, motion: "burst", speed: [3, 7], gravity: 7, rot: 8, size: [0.3, 0.2], colors: ["#e0f0ff", "#90b0d0"], icon: "cracked-glass", life: 1.4 })] },
  ADFStormCloud: { name: "Storm Cloud", tags: "fail", layers: [
    P({ count: 40, motion: "burst", speed: [0.8, 1.6], drift: [0, 1.2, 0], size: [0.6, 1.4], colors: ["#303440", "#101218"], shape: "smoke", life: 2.4 }),
    G("bolt", ["#ffffff", "#5a80ff"], { radius: 2.2, life: 2.2 })] },
  ADFSadRain: { name: "Sad Rain", tags: "fail", layers: [
    P({ count: 80, motion: "rain", speed: [3, 5], height: 4, radius: 1.6, size: [0.18, 0.15], colors: ["#80b0ff", "#3a6ad0"], icon: "drop", life: 1.2, delay: 1.2 }),
    P({ count: 16, motion: "float", speed: [0.3, 0.6], radius: 0.6, drift: [0, 2.2, 0], size: [0.7, 1.4], colors: ["#506070", "#202830"], shape: "smoke", life: 2.6 })] },
  ADFBrokenHeart: { name: "Broken Heart", tags: "fail", layers: [
    P({ count: 30, motion: "fountain", speed: [2, 4], gravity: 5, rot: 3, size: [0.4, 0.3], colors: ["#a01030", "#ff4a6a"], icon: "heartburn", life: 1.8 })] },
  ADFTombstone: { name: "Rest in Peace", tags: "fail", layers: [
    P({ count: 6, motion: "float", speed: [0.6, 1], radius: 0.9, size: [0.6, 0.55], colors: ["#c0c8c0", "#707870"], icon: "tombstone", life: 2.6 }),
    P({ count: 30, motion: "ring", speed: [1, 2.5], drag: 1, size: [0.5, 1.1], colors: ["#606860", "#202420"], shape: "smoke", life: 2 })] },
  ADFSpiders: { name: "Spider Swarm", tags: "fail", layers: [
    P({ count: 30, motion: "ring", speed: [1.5, 3.5], drag: 0.6, rot: 0.5, size: [0.35, 0.3], colors: ["#20102a", "#000000"], icon: "spider-alt", additive: false, life: 2.2 })] },
  ADFBlackHole: { name: "Black Hole", tags: "fail", layers: [
    G("portal", ["#ff8a30", "#100008"], { radius: 2.6, life: 2.4 }),
    P({ count: 140, motion: "implode", radius: 3.2, size: [0.14, 0.02], colors: ["#ffffff", "#ff8a30"], shape: "spark", life: 1.6, delay: 0.6 })] },
  ADFNecrotic: { name: "Necrotic Burst", tags: "fail", layers: [
    P({ count: 20, motion: "burst", speed: [2, 4], drag: 1.2, rot: 2, size: [0.4, 0.3], colors: ["#a0ff80", "#2a8a20"], icon: "death-skull", life: 1.8 }),
    P({ count: 30, motion: "burst", speed: [0.6, 1.4], drift: [0, 0.8, 0], size: [0.5, 1.2], colors: ["#3aff5a", "#0a3a10"], shape: "smoke", life: 2.2 })] },
  ADFPoison: { name: "Poisoned", tags: "fail", layers: [
    P({ count: 60, motion: "float", speed: [0.6, 1.4], radius: 1.2, size: [0.12, 0.3], colors: ["#c0ff40", "#40a000"], shape: "ring", life: 2.2 }),
    P({ count: 20, motion: "fountain", speed: [2, 3], gravity: 6, size: [0.2, 0.15], colors: ["#80ff30", "#2a8a00"], icon: "drop", life: 1.4 })] },
  ADFCurse: { name: "Witch's Curse", tags: "fail", layers: [
    G("sigil", ["#c040ff", "#2a0040"], { life: 2.4 }),
    P({ count: 50, motion: "spiral", speed: [1, 2], spin: -4, radius: 1.3, size: [0.2, 0.05], colors: ["#d070ff", "#3a0a5a"], shape: "spark", life: 1.8, delay: 0.5 })] },
  ADFSwordBreak: { name: "Broken Blade", tags: "fail", layers: [
    P({ count: 4, motion: "fountain", speed: [2, 3], gravity: 5, rot: 4, size: [0.7, 0.6], colors: ["#d0d8e0", "#707880"], icon: "sword-break", life: 1.8 }),
    P({ count: 60, motion: "burst", speed: [3, 6], gravity: 6, size: [0.12, 0.03], colors: ["#ffffff", "#ffb040"], shape: "spark", life: 1 })] },

  // ------------------------------------------------------------ pillars, bolts, words
  ADFLightPillar: { name: "Light Pillar", tags: "holy", layers: [
    B({ colors: ["#fff8d0", "#ffd36b"], width: 1.3, height: 6.5, life: 1.8 }),
    G("flash", GOLD, { radius: 3, life: 1.2 }),
    P({ count: 60, motion: "float", speed: [0.8, 2.2], radius: 1.3, size: [0.14, 0], colors: ["#ffffff", "#ffe8a0"], shape: "star", life: 2, delay: 0.6 })] },
  ADFSoulBeam: { name: "Soul Beam", tags: "arcane", layers: [
    B({ colors: ["#f0d0ff", "#8a3aff"], width: 1.0, height: 7, life: 1.6 }),
    G("sigil", ["#c58bff", "#7a3aff"], { life: 2.2, radius: 2.2 }),
    P({ count: 50, motion: "spiral", speed: [1.2, 2.6], spin: 5, radius: 1.0, size: [0.14, 0.02], colors: ["#e0b0ff", "#7a3aff"], life: 1.6, delay: 0.4 })] },
  ADFHealingLight: { name: "Healing Light", tags: "holy", layers: [
    B({ colors: ["#eaffd0", "#5aff8a"], width: 1.4, height: 5.5, life: 2 }),
    G("flash", ["#d8ffb0", "#3aff7a"], { radius: 2.4, life: 1.8 }),
    // small soft stars drifting up: the icon sprite at this size tiled into a flat wash, so these are drawn, not sampled
    P({ count: 46, motion: "float", speed: [0.6, 1.6], radius: 1.3, size: [0.2, 0], colors: ["#ffffff", "#8affb0"], shape: "star", life: 2.2, delay: 0.6, flicker: 0.35 })] },
  ADFSkyBolt: { name: "Thunderbolt", tags: "storm", shake: true, layers: [
    BOLT({ colors: ["#ffffff", "#5ab0ff"], height: 7, width: 0.32 }),
    G("flash", ["#e0f4ff", "#3a7bff"], { radius: 3.4, life: 0.9 }),
    P({ count: 90, motion: "burst", speed: [3, 8], gravity: 4, size: [0.16, 0.03], colors: ["#ffffff", "#80c8ff"], shape: "spark", life: 1, flicker: 0.4 })] },
  ADFBlastWave: { name: "Blast Wave", tags: "win", shake: true, layers: [
    G("shockwave", ["#ffffff", "#ffd36b"], { radius: 4.2, life: 1.1 }),
    P({ count: 100, motion: "ring", speed: [5, 9], drag: 2.2, size: [0.22, 0.05], colors: ["#fff4c0", "#ffb020"], life: 1.1 }),
    P({ count: 30, motion: "ring", speed: [2, 4], drag: 1.5, size: [0.6, 1.4], colors: ["#6a5a4a", "#2a221a"], shape: "smoke", life: 1.8, delay: 0.15 })] },
  ADFCritical: { name: "Critical!", tags: "win", layers: [
    TXT({ text: "CRITICAL!", colors: ["#ffd23a"] }),
    G("flash", GOLD, { radius: 3, life: 1.1 }),
    P({ count: 90, motion: "burst", speed: [2.5, 7], gravity: 3.5, size: [0.3, 0.05], colors: GOLD, life: 1.4 }),
    P({ count: 70, motion: "confetti", speed: [3, 5.5], drag: 2.2, gravity: 2.2, flutter: 0.35, rot: 6, size: [0.18, 0.14], rainbow: true, shape: "icon", icon: "drop", life: 2.2, delay: 0.2 })] },
  ADFFumble: { name: "Fumble!", tags: "fail", layers: [
    TXT({ text: "FUMBLE!", colors: ["#e03020"] }),
    G("cracks", ["#ff5a4a", "#7a1010"], { radius: 2.6, life: 2 }),
    P({ count: 40, motion: "burst", speed: [0.8, 2], drag: 1, drift: [0, 0.6, 0], size: [0.5, 1.3], colors: ["#4a3a3a", "#1a1212"], shape: "smoke", life: 2.2, delay: 0.2 })] }
};

/** The sound that goes with each effect. Picking an effect in the Forge window picks this too. */
const SUGGESTED = {
  ADFStarburst: "chime", ADFArcaneSigil: "shimmer", ADFFireworks: "boom", ADFConfetti: "pop", ADFCoinShower: "coins",
  ADFHeartBurst: "sparkle", ADFLoveRain: "sparkle", ADFDivineLight: "angelic", ADFHalo: "angelic", ADFPhoenix: "whoosh",
  ADFDragonFire: "whoosh", ADFExplosion: "boom", ADFMeteor: "boom", ADFLightning: "thunder", ADFThunderclap: "thunder",
  ADFSupernova: "boom", ADFGalaxySwirl: "shimmer", ADFStarShower: "sparkle", ADFRainbow: "chime", ADFMagicMissile: "shimmer",
  ADFFairyDust: "sparkle", ADFButterflies: "sparkle", ADFBloom: "chime", ADFPetals: "sparkle", ADFSnowBurst: "chime",
  ADFIceShatter: "glass", ADFCrystalBurst: "glass", ADFMusic: "levelup", ADFBubbles: "pop", ADFClover: "coins",
  ADFTrophy: "fanfare", ADFCoronation: "fanfare", ADFLevelUp: "levelup", ADFLaser: "levelup", ADFElectric: "thunder",
  ADFWindGust: "whoosh", ADFAutumn: "whoosh", ADFDisco: "levelup", ADFPizza: "pop", ADFSweets: "pop", ADFPawPrints: "pop",
  ADFDoves: "angelic", ADFGems: "coins", ADFShockwave: "whoosh", ADFBlastWave: "boom", ADFRipple: "pop", ADFPortal: "shimmer", ADFRuneCircle: "shimmer",
  ADFSpellbook: "shimmer", ADFDoomSmoke: "doom", ADFCursedCracks: "gong", ADFSkullBurst: "doom", ADFGhosts: "ghost",
  ADFBatSwarm: "ghost", ADFBloodSplatter: "doom", ADFToxicCloud: "ghost", ADFHellfire: "doom", ADFVoid: "gong",
  ADFShatter: "glass", ADFStormCloud: "thunder", ADFSadRain: "trombone", ADFBrokenHeart: "trombone", ADFTombstone: "gong",
  ADFSpiders: "ghost", ADFBlackHole: "gong", ADFNecrotic: "doom", ADFPoison: "pop", ADFCurse: "gong", ADFSwordBreak: "glass",
  ADFLightPillar: "angelic", ADFSoulBeam: "shimmer", ADFHealingLight: "chime", ADFSkyBolt: "thunder", ADFCritical: "fanfare",
  ADFFumble: "trombone"
};
for (const [id, snd] of Object.entries(SUGGESTED)) if (EFFECTS[id]) EFFECTS[id].snd = snd;

export const EFFECT_CHOICES = Object.fromEntries(
  [["none", "None"], ...Object.entries(EFFECTS).map(([id, e]) => [id, e.name])]
);

/** The colour a die glows in while an effect plays: the brightest thing in the recipe. */
function glowColor(recipe) {
  const L = recipe.layers.find((l) => l.type === "p" && l.additive !== false && l.shape !== "smoke")
    ?? recipe.layers.find((l) => l.type === "g" || l.type === "beam");
  return (L?.colors ?? ["#ffffff"])[0];
}

/**
 * Give this die its own copy of its material so it can glow in the effect's colour without tinting every
 * other die that shares the material. Returns what is needed to animate and undo it, or null.
 *
 * A liquid-core die is lit through its own shader (a rim around the silhouette that leaves the numbers
 * alone). Its uniform object is created on the original first, so the copy shares it: the shader patch is
 * handed the original material when the copy compiles.
 */
function startDieGlow(dicemesh, color) {
  if (dicemesh?.userData?.adfCritMaterial) return null;        // a nat 20 / nat 1 die already reacts on its own
  const orig = dicemesh?.material;
  if (!orig || Array.isArray(orig) || !orig.emissive) return null;
  let mat;
  try { mat = orig.clone(); } catch { return null; }
  mat.onBeforeCompile = orig.onBeforeCompile;
  if (orig.mixer) mat.mixer = orig.mixer;
  mat.customProgramCacheKey = orig.customProgramCacheKey;
  const liquid = !!orig.userData?.adfCrit;                     // set by the liquid-core shader patch
  if (liquid) orig.userData.adfDieGlow ??= { value: [0, 0, 0] };
  mat.userData = { ...orig.userData };                         // keep the textures in there by reference
  dicemesh.material = mat;
  return { mat, liquid, base: mat.emissive.clone(), intensity: mat.emissiveIntensity ?? 1, color: new orig.emissive.constructor(color) };
}

/** A short jolt of the whole dice overlay, for the effects that hit hard. */
function shakeScreen() {
  if (LIVE.reducedMotion || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const el = document.getElementById("dice-box-canvas");
  if (!el) return;
  el.classList.remove("adf-shake");
  void el.offsetWidth;                                         // restart the animation
  el.classList.add("adf-shake");
}

/** Build Dice So Nice special-effect classes for every recipe. */
export function makeEffectClasses(DiceSFX) {
  return Object.entries(EFFECTS).map(([id, recipe]) => {
    const dur = layersDuration(recipe.layers);
    // Per layer: the geometry is built once and shared by every die that plays this effect; materials
    // go back to this list when an effect ends and are reused by the next one.
    const cache = recipe.layers.map(() => ({ geometry: null, free: [] }));
    const cls = class extends DiceSFX {
      async play() {
        const T = threeFrom(this.dicemesh);
        if (!T) return false;
        const atlas = ensureAtlas(T);
        const unit = this.box?.dicefactory?.baseScale || 1;
        const root = this.dicemesh.parent ?? this.dicemesh;
        // The camera decides which way is "up" for pillars, bolts and words, so they show from any angle.
        const cam = this.box?.diceScene?.camera ?? this.box?.camera ?? null;
        const ce = cam?.matrixWorld?.elements;
        const up = ce ? new T.Vector3(ce[4], ce[5], ce[6]).normalize() : new T.Vector3(0, 1, 0);
        this.layers = [];
        for (const [i, L] of recipe.layers.entries()) {
          const time = { value: -(L.start ?? 0) };
          const c = cache[i];
          let mesh, tick = null, own = false;
          if (L.type === "g") {
            mesh = groundMesh(T, L, time, unit, "g", (c.geometry ??= groundQuad(T)), c.free);
            mesh.position.set(root.position.x, 0.003 * unit, root.position.z);
          } else if (L.type === "beam") {
            mesh = beamMesh(T, L, time, unit, (c.geometry ??= beamQuad(T)), c.free);
            mesh.position.copy(root.position);
          } else if (L.type === "bolt") {
            mesh = boltMesh(T, L, time, unit, c.free, cam);
            mesh.position.copy(root.position);
            own = true;                                         // its shape is made for this strike alone
          } else if (L.type === "text") {
            const made = textMesh(T, L, time, unit, (c.geometry ??= textQuad(T)), c.free);
            mesh = made.mesh;
            const life = L.life ?? 1.8, rise = L.rise ?? 0.4;
            tick = (t) => {
              const k = Math.min(Math.max(t / life, 0), 1);
              // float up the screen from just above the die, never across it
              mesh.position.copy(root.position).addScaledVector(up, (1.35 + rise * (1 - (1 - k) ** 3)) * unit);
              made.uniforms.uAlpha.value = Math.min(k * 8, 1) * (1 - Math.max(0, (k - 0.6) / 0.4));
            };
            tick(0);
          } else {
            mesh = particleMesh(T, (c.geometry ??= particleGeometry(T, L.count, false).geometry), particleUniforms(L, time, unit, atlas), "p", c.free);
            mesh.position.copy(root.position);
          }
          // additive layers join the die's bloom pass
          const blooms = L.type === "g" ? L.additive !== false : L.type === "p" ? (L.additive !== false && L.shape !== "smoke") : L.type !== "text";
          if (blooms) mesh.layers.mask |= (this.dicemesh.layers?.mask ?? 1);
          this.box.scene.add(mesh);
          this.layers.push({ mesh, time, start: L.start ?? 0, free: c.free, own, tick });
        }
        this.glow = startDieGlow(this.dicemesh, glowColor(recipe));
        if (recipe.shake) shakeScreen();
        // options.delay (seconds) staggers effects that would otherwise all start on the same frame
        this.start = performance.now() + Math.max(0, Number(this.options?.delay) || 0) * 1000;
        return true;
      }

      render() {
        if (!this.layers) return;
        const t = (performance.now() - this.start) / 1000;
        for (const l of this.layers) {
          l.time.value = t - l.start;
          l.tick?.(t - l.start);
        }
        if (this.glow) {
          // the die lights up in the effect's colour, holds, and settles back
          const up = Math.min(Math.max(t / 0.12, 0), 1), down = 1 - Math.min(Math.max((t - dur * 0.35) / (dur * 0.45), 0), 1);
          const w = up * down;
          const g = this.glow;
          if (g.liquid) {
            g.mat.userData.adfDieGlow.value = [g.color.r * w, g.color.g * w, g.color.b * w];
          } else {
            // other dice: a gentler tint, so their glowing numbers don't wash out
            g.mat.emissive.copy(g.base).lerp(g.color, w * 0.7);
            g.mat.emissiveIntensity = g.intensity * (1 + 0.7 * w);
          }
        }
        if (t > dur) this.destroy();
      }

      destroy() {
        for (const { mesh, free, own } of this.layers ?? []) {
          this.box.scene.remove(mesh);
          if (own) mesh.geometry.dispose();
          releaseMaterial(free, mesh.material);
        }
        this.layers = [];
        if (this.glow) {
          if (this.glow.liquid) {
            this.glow.mat.userData.adfDieGlow.value = [0, 0, 0];
          } else {
            this.glow.mat.emissive.copy(this.glow.base);
            this.glow.mat.emissiveIntensity = this.glow.intensity;
          }
          // the copy was only ours while the die still wears it (a second effect on the same die may have taken over)
          if (this.dicemesh?.material === this.glow.mat) this.glow.mat.dispose();
          this.glow = null;
        }
        this.destroyed = true;
      }
    };
    cls.id = id;
    cls.specialEffectName = `Arcane Dice Forge: ${recipe.name}`;
    return cls;
  });
}
