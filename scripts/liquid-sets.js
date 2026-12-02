/**
 * Liquid-core dice sets. Each becomes its own Dice So Nice "Dice System".
 * shell = the die body (keep it dark so the core shows), label = number colour (keep it bright).
 * The core values are only defaults: players can change them in the system's settings.
 */
export const LIQUID_SETS = [
  { key: "dragonsblood", name: "Dragon's Blood",     shell: "#140006", label: "#ffe2b0", material: "glass",
    core: { pattern: "swirl",  colorA: "#2a0008", colorB: "#c8102e", colorC: "#ffcf6b", speed: 90,  coreSize: 85, density: 110, glow: 110 } },
  { key: "galaxy",       name: "Galaxy Core",        shell: "#05030f", label: "#ffffff", material: "glass",
    core: { pattern: "galaxy", colorA: "#1a0b3d", colorB: "#6a4cff", colorC: "#ffffff", speed: 60,  coreSize: 90, density: 120, glow: 150 } },
  { key: "toxic",        name: "Toxic Sludge",       shell: "#061200", label: "#f4ffb0", material: "glass",
    core: { pattern: "swirl",  colorA: "#0b2a00", colorB: "#5cff2a", colorC: "#f4ff7a", speed: 70,  coreSize: 80, density: 120, glow: 130 } },
  { key: "lavalamp",     name: "Lava Lamp",          shell: "#14040c", label: "#fff0d0", material: "glass",
    core: { pattern: "lava",   colorA: "#ff2a6d", colorB: "#ff8a00", colorC: "#ffe14d", speed: 100, coreSize: 85, density: 140, glow: 120 } },
  { key: "storm",        name: "Storm in a Bottle",  shell: "#050a16", label: "#e8f4ff", material: "glass",
    core: { pattern: "storm",  colorA: "#0b1a3a", colorB: "#3a7bff", colorC: "#e8f4ff", speed: 100, coreSize: 85, density: 100, glow: 140 } },
  { key: "moltengold",   name: "Molten Gold",        shell: "#120900", label: "#fff6d8", material: "glass",
    core: { pattern: "swirl",  colorA: "#3a1a00", colorB: "#d48a00", colorC: "#fff2b0", speed: 60,  coreSize: 85, density: 130, glow: 110 } },
  { key: "void",         name: "Abyssal Void",       shell: "#030006", label: "#d9b8ff", material: "glass",
    core: { pattern: "swirl",  colorA: "#050008", colorB: "#4b0a8a", colorC: "#c58bff", speed: 50,  coreSize: 90, density: 140, glow: 130 } },
  { key: "aurora",       name: "Aurora",             shell: "#020a12", label: "#eafff8", material: "glass",
    core: { pattern: "aurora", colorA: "#00ff9c", colorB: "#00b3ff", colorC: "#ff4fd8", speed: 80,  coreSize: 90, density: 110, glow: 160 } },
  { key: "phoenix",      name: "Phoenix Ember",      shell: "#100300", label: "#fff1c4", material: "glass",
    core: { pattern: "fire",   colorA: "#7a0a00", colorB: "#ff6a00", colorC: "#ffe680", speed: 100, coreSize: 85, density: 130, glow: 150 } },
  { key: "frostheart",   name: "Frost Heart",        shell: "#06121e", label: "#ffffff", material: "glass",
    core: { pattern: "swirl",  colorA: "#0a2a4a", colorB: "#6fd3ff", colorC: "#ffffff", speed: 40,  coreSize: 80, density: 110, glow: 120 } },
  { key: "spiritwisp",   name: "Spirit Wisp",        shell: "#021010", label: "#e0fffa", material: "glass",
    core: { pattern: "fire",   colorA: "#003a3a", colorB: "#2affd5", colorC: "#e0fffa", speed: 60,  coreSize: 85, density: 150, glow: 170 } },
  { key: "manapotion",   name: "Mana Potion",        shell: "#020818", label: "#d8f1ff", material: "glass",
    core: { pattern: "swirl",  colorA: "#001a4a", colorB: "#2a6bff", colorC: "#9fe3ff", speed: 80,  coreSize: 80, density: 120, glow: 130 } }
];
