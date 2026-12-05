/**
 * The module's own themes (colours and textures) for normal Dice So Nice dice.
 * Kept free of side effects, so the preview bench can render them as well as the module.
 */
const T = "modules/arcane-dice-forge/textures";

/* ------------------------------------------------------------------ textures */
export const TEXTURES = {
  cgd_facets:   { name: "CG: Crystal Facets", composite: "overlay",     source: `${T}/facets.png`,   bump: `${T}/facets_bump.png` },
  cgd_frost:    { name: "CG: Frost",          composite: "source-over", source: `${T}/frost.png`,    bump: `${T}/frost_bump.png` },
  cgd_nebula1:  { name: "CG: Nebula Violet",  composite: "source-over", source: `${T}/nebula1.png`,  bump: "" },
  cgd_nebula2:  { name: "CG: Nebula Azure",   composite: "source-over", source: `${T}/nebula2.png`,  bump: "" },
  cgd_nebula3:  { name: "CG: Nebula Ember",   composite: "source-over", source: `${T}/nebula3.png`,  bump: "" },
  cgd_opal:     { name: "CG: Opal Fire",      composite: "screen",      source: `${T}/opal.png`,     bump: "" },
  cgd_runes:    { name: "CG: Rune Circle",    composite: "source-over", source: `${T}/runes.png`,    bump: "" },
  cgd_smoke:    { name: "CG: Smoke",          composite: "overlay",     source: `${T}/smoke.png`,    bump: "" },
  cgd_kintsugi: { name: "CG: Gold Veins",     composite: "source-over", source: `${T}/kintsugi.png`, bump: `${T}/kintsugi_bump.png` },
  cgd_scales:   { name: "CG: Dragon Scales",  composite: "overlay",     source: `${T}/scales.png`,   bump: `${T}/scales_bump.png` }
};

/* ------------------------------------------------------------------ colorsets */
export const COLORSETS = [
  // ---- gemstones (faceted glass, tinted by background colour)
  { name: "cgd_amethyst",  description: "Amethyst Geode",  foreground: "#fbeaff", outline: "#2a0a40", edge: "#3b0f5c",
    background: ["#6a2aa3", "#5b1f8a", "#7b3bb8"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_emerald",   description: "Emerald Shard",   foreground: "#ffe08a", outline: "#0b2a14", edge: "#0f4020",
    background: ["#138a45", "#0f7339", "#1aa152"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_ruby",      description: "Ruby Heart",      foreground: "#ffd36b", outline: "#3a0008", edge: "#5c0010",
    background: ["#b0102a", "#8f0b22", "#c81d38"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_sapphire",  description: "Star Sapphire",   foreground: "#e9f2ff", outline: "#06173d", edge: "#0a2358",
    background: ["#1a4fb5", "#123f96", "#2560d0"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_citrine",   description: "Citrine Sun",     foreground: "#3a2200", outline: "#fff4c2", edge: "#a86b00",
    background: ["#f2b51d", "#e09b0c", "#ffc93c"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_rosequartz",description: "Rose Quartz",     foreground: "#ffffff", outline: "#8a2a55", edge: "#c45a8a",
    background: ["#f3a6c8", "#e891b8", "#f7b8d4"], texture: "cgd_facets", material: "frosted" },
  { name: "cgd_prismatic", description: "Prismatic Crystal (rainbow faces)", foreground: "#ffffff", outline: "#1b1b2a", edge: "#ffffff",
    background: ["#e83a5a", "#f29a2e", "#f2e23a", "#3ad17a", "#3a9ef2", "#8a5af2"], texture: "cgd_facets", material: "iridescent" },

  // ---- glowing-number themes (labels emit light)
  { name: "cgd_frost",     description: "Frostbound (glowing numbers)", foreground: "#e8fbff", outline: "#1b6fa8", edge: "#9fd8f5",
    background: ["#5fb8e6", "#4aa3d6", "#7cc8ee"], texture: "cgd_frost", material: "glass", emissiveLabels: true },
  { name: "cgd_nebula",    description: "Nebula (glowing numbers)",     foreground: "#ffffff", outline: "#14002b", edge: "#1a0633",
    background: "#120024", texture: ["cgd_nebula1", "cgd_nebula2", "cgd_nebula3"], material: "glass", emissiveLabels: true },
  { name: "cgd_blackopal", description: "Black Opal",                   foreground: "#ffffff", outline: "#000000", edge: "#14182b",
    background: ["#14182b", "#101425", "#1a1f36"], texture: "cgd_opal", material: "iridescent" },
  { name: "cgd_arcane",    description: "Arcane Sigil (glowing numbers)", foreground: "#8af0ff", outline: "#062a33", edge: "#151a24",
    background: ["#232a38", "#1c2230", "#2a3242"], texture: "cgd_runes", material: "stone", emissiveLabels: true },
  { name: "cgd_kintsugi",  description: "Kintsugi Obsidian",            foreground: "#f1cf74", outline: "#2a1a00", edge: "#0d0d10",
    background: ["#0d0d10", "#131318", "#0a0a0c"], texture: "cgd_kintsugi", material: "glass" },
  { name: "cgd_shadow",    description: "Shadowflame (glowing numbers)", foreground: "#d2a2ff", outline: "#1a0029", edge: "#120a1a",
    background: ["#2a1240", "#1e0d2e", "#33164d"], texture: "cgd_smoke", material: "resin", emissiveLabels: true },
  { name: "cgd_bloodmoon", description: "Blood Moon (glowing numbers)", foreground: "#ff5a5a", outline: "#1a0003", edge: "#2a0005",
    background: ["#4a0010", "#3d000b", "#5c0816"], texture: "cgd_smoke", material: "resin", emissiveLabels: true },

  // ---- dragonhide
  { name: "cgd_reddragon",   description: "Red Dragon Scale",    foreground: "#ffd36b", outline: "#2a0000", edge: "#5c0a0a",
    background: ["#a3140f", "#8a0f0b", "#bf2a14"], texture: "cgd_scales", material: "metal" },
  { name: "cgd_greendragon", description: "Green Dragon Scale",  foreground: "#f0ffb0", outline: "#062000", edge: "#1e4a10",
    background: ["#2f7a1a", "#256614", "#3c8f22"], texture: "cgd_scales", material: "metal" },
  { name: "cgd_blackdragon", description: "Black Dragon Scale",  foreground: "#b8ff5a", outline: "#000000", edge: "#111111",
    background: ["#1c1c22", "#141418", "#25252c"], texture: "cgd_scales", material: "metal", emissiveLabels: true },
  { name: "cgd_golddragon",  description: "Gold Dragon Scale",   foreground: "#3a1e00", outline: "#fff0b0", edge: "#a87400",
    background: ["#d9a21b", "#c48d10", "#e8b52c"], texture: "cgd_scales", material: "chrome" },
  { name: "cgd_silverdragon",description: "Silver Dragon Scale", foreground: "#0b2a4a", outline: "#ffffff", edge: "#9aa6b5",
    background: ["#c9d2dd", "#b5c0cc", "#dde4ec"], texture: "cgd_scales", material: "chrome" },
  { name: "cgd_bluedragon",  description: "Blue Dragon Scale (glowing numbers)", foreground: "#bfeaff", outline: "#00142a", edge: "#0e3a6e",
    background: ["#1a5fb0", "#134e96", "#2270c8"], texture: "cgd_scales", material: "metal", emissiveLabels: true },

  // ---- more gems
  { name: "cgd_moonstone",  description: "Moonstone",   foreground: "#2a3a66", outline: "#ffffff", edge: "#dfe8f5",
    background: ["#e6edf7", "#dbe4f2", "#f0f4fa"], texture: "cgd_facets", material: "iridescent" },
  { name: "cgd_aquamarine", description: "Aquamarine",  foreground: "#ffffff", outline: "#04404a", edge: "#3fb8c4",
    background: ["#4fd1d9", "#3cbcc6", "#66e0e6"], texture: "cgd_facets", material: "glass" },
  { name: "cgd_topaz",      description: "Imperial Topaz", foreground: "#fff3d6", outline: "#3a1400", edge: "#b8560a",
    background: ["#e0741a", "#c9620e", "#f08a2e"], texture: "cgd_facets", material: "glass" }
];
