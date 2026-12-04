// Opens the real Forge window in a plain page (see forge-stubs.js for the Foundry stand-ins).
//   ?tab=combos|dice|trails|effects|sounds|gm   ?actor=1 (character mode)   ?theme=light
import { openForge, registerForgeUI, sheetFor } from "../../scripts/forge-app.js";
import { fillSystemChoices } from "../../scripts/picker.js";
import { LIQUID_SETS } from "../../scripts/liquid-sets.js";
import { INCLUSION_SETS } from "../../scripts/inclusion-sets.js";
import { GLOW_SYSTEMS } from "../../scripts/looks.js";
import { SPRITES } from "../../scripts/liquid-core.js";
import { ICON_INDEX } from "../../scripts/icons.js";

const params = new URLSearchParams(location.search);
const systems = globalThis.__adf.systems;
systems.set("standard", { name: "Standard", group: "Dice So Nice" });
systems.set("cgd-standard", { name: "Resizable Standard", group: "Arcane Dice Forge" });
systems.set("cgd-fatemarks", { name: "Fate Marks († on 1, ☀ on max)", group: "Arcane Dice Forge" });
for (const s of GLOW_SYSTEMS) systems.set(`cgd-${s.key}`, { name: s.name, group: "Arcane Dice Forge: Glowing Faces" });
for (const s of LIQUID_SETS) systems.set(`cgd-liquid-${s.key}`, { name: s.name, group: "Arcane Dice Forge: Liquid Cores" });
for (const s of INCLUSION_SETS) systems.set(`cgd-liquid-${s.key}`, { name: s.name, group: s.group });

if (params.get("theme") === "light") document.documentElement.classList.add("light");

// the icon atlas the real module loads at startup, for thumbnails that contain icons
SPRITES.index = ICON_INDEX;
SPRITES.image = await new Promise((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = "../../textures/icons/atlas.png";
});

fillSystemChoices(game.dice3d);
registerForgeUI();

const actor = params.has("actor")
  ? { id: "a1", name: "Test Character", getFlag: () => null, setFlag: async () => {}, unsetFlag: async () => {} }
  : null;
// ?sheet=dice|trails|effects|combos shows that tab's thumbnail sprite sheet at full size instead of the window
// ?w=1000&h=780 sizes the window (the real one opens at 900x740)
if (params.has("sheet")) {
  const sheet = sheetFor(params.get("sheet"));
  document.getElementById("stage").remove();
  if (sheet) {
    sheet.canvas.style.cssText = "display:block;max-width:100vw;max-height:100vh";
    document.body.append(sheet.canvas);
  }
  document.documentElement.dataset.ready = "1";
} else {
  try {
    await openForge({ tab: params.get("tab") ?? "combos", actor });
    const win = document.querySelector("#stage .window");
    if (params.has("w")) win.style.width = `${params.get("w")}px`;
    if (params.has("h")) win.style.height = `${params.get("h")}px`;
    document.documentElement.dataset.ready = "1";
  } catch (err) {
    document.documentElement.dataset.error = String(err?.stack ?? err);
    console.error(err);
  }
}
