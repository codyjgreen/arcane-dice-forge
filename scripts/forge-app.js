/**
 * The Dice Forge window: browse combos, dice sets, trails, effects and sounds, preview any of them with a
 * private local roll, and apply them to yourself or to a character. GMs also get spectacle / forcing controls.
 */
import { EFFECTS } from "./effects.js";
import { TRAILS } from "./trails.js";
import { SOUNDS } from "./sounds.js";
import { COMBOS, seasonalCombo } from "./combos.js";
import { MODULE_ID, SYSTEM_CHOICES, currentPicks, applyLook, encodeLook, decodeLook } from "./picker.js";
import { characterLook } from "./rollstart.js";

const { ApplicationV2 } = foundry.applications.api;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const FIELD_LABEL = { system: "Dice", trail: "Trail", fx20: "Nat 20", fx1: "Nat 1", fxLand: "Landing", snd20: "Nat 20 sound", snd1: "Nat 1 sound", sndLand: "Landing sound" };

function nameOf(field, id) {
  if (!id || id === "none") return "None";
  if (field === "system") return SYSTEM_CHOICES[id] ?? id;
  if (field === "trail") return TRAILS[id]?.name ?? id;
  if (field.startsWith("fx")) return EFFECTS[id]?.name ?? id;
  if (field.startsWith("snd")) return SOUNDS[id]?.name ?? id;
  return id;
}

/** Private preview roll: only this client sees it, no chat message. */
export async function previewLook({ system = null, trail = null, effect = null, sound = null, results = [10], crit = null } = {}) {
  if (!game.dice3d) return;
  const roll = new Roll(results.map(() => "1d20").join("+"));
  await roll.evaluate();
  roll.dice.forEach((d, i) => {
    d.results[0].result = results[i];
    if (system && system !== "dsn") d.options.appearance = { system };
    if (trail) d.options.adfTrail = trail;
    if (effect) d.options.adfEffect = effect;
  });
  if (sound && SOUNDS[sound]) foundry.audio.AudioHelper.play({ src: SOUNDS[sound].file, volume: 0.8 }, false);
  return game.dice3d.showForRoll(roll, game.user, false);
}

function favoriteCombos() {
  return game.user?.getFlag(MODULE_ID, "favoriteCombos") ?? [];
}
async function toggleFavoriteCombo(id) {
  const cur = favoriteCombos();
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  await game.user.setFlag(MODULE_ID, "favoriteCombos", next);
}

export class DiceForgeApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "adf-forge",
    classes: ["adf-forge"],
    window: { title: "Arcane Dice Forge", icon: "fa-solid fa-dice-d20", resizable: true },
    position: { width: 860, height: 720 },
    actions: {
      tab: DiceForgeApp.#onTab,
      preview: DiceForgeApp.#onPreview,
      use: DiceForgeApp.#onUse,
      combo: DiceForgeApp.#onCombo,
      reset: DiceForgeApp.#onReset,
      spectacle: DiceForgeApp.#onSpectacle,
      clearForce: DiceForgeApp.#onClearForce,
      copyLook: DiceForgeApp.#onCopyLook,
      importLook: DiceForgeApp.#onImportLook,
      favorite: DiceForgeApp.#onFavorite
    }
  };

  constructor(options = {}) {
    super(options);
    this.actor = options.actor ?? null;
    this.tab = options.tab ?? "combos";
    this.filter = "";
  }

  get title() { return this.actor ? `Dice Forge: ${this.actor.name}` : "Arcane Dice Forge"; }

  get look() {
    return this.actor ? (characterLook(this.actor) ?? {}) : currentPicks();
  }

  async setLook(changes) {
    if (this.actor) {
      const cur = characterLook(this.actor) ?? {};
      await this.actor.setFlag(MODULE_ID, "look", { ...cur, ...changes });
    } else {
      await applyLook(changes);
    }
    this.render();
  }

  /* -------------------------------------------- rendering */
  async _renderHTML() {
    const tabs = [["combos", "Combos"], ["dice", "Dice sets"], ["trails", "Trails"], ["effects", "Effects"], ["sounds", "Sounds"]];
    if (game.user.isGM && !this.actor) tabs.push(["gm", "GM"]);
    const look = this.look;
    const summary = Object.keys(FIELD_LABEL).map((f) => `<span class="adf-chip"><b>${FIELD_LABEL[f]}:</b> ${esc(nameOf(f, look[f]) ?? "-")}</span>`).join("");
    const season = seasonalCombo();
    const head = `
      <header class="adf-head">
        <div class="adf-who">${this.actor ? `<i class="fa-solid fa-user"></i> Dice for <b>${esc(this.actor.name)}</b> (used when this character rolls)` : `<i class="fa-solid fa-user"></i> Your look (everyone at the table sees it)`}
          ${season && !this.actor ? `<span class="adf-season"><i class="fa-solid fa-calendar-star"></i> Seasonal: ${esc(COMBOS[season].name)}</span>` : ""}</div>
        <div class="adf-summary">${summary}</div>
        <div class="adf-row"><input type="search" class="adf-search" placeholder="Search..." value="${esc(this.filter)}">
          <button type="button" data-action="reset"><i class="fa-solid fa-rotate-left"></i> ${this.actor ? "Clear character look" : "Reset to defaults"}</button></div>
        <div class="adf-row adf-share">
          <input type="text" class="adf-lookcode" readonly value="${esc(encodeLook(look))}" title="This look as a code - copy it to share">
          <button type="button" data-action="copyLook"><i class="fa-solid fa-copy"></i> Copy code</button>
          <input type="text" class="adf-importcode" placeholder="Paste a look code...">
          <button type="button" data-action="importLook"><i class="fa-solid fa-file-import"></i> Import</button>
        </div>
        <nav class="adf-tabs">${tabs.map(([id, l]) => `<a data-action="tab" data-adftab="${id}" class="${this.tab === id ? "active" : ""}">${l}</a>`).join("")}</nav>
      </header>`;
    return `${head}<section class="adf-body">${this.#body(look)}</section>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    content.addEventListener("click", (ev) => {
      const target = ev.target.closest("[data-action]");
      if (!target || !content.contains(target)) return;
      const handler = this.constructor.DEFAULT_OPTIONS.actions[target.dataset.action];
      if (typeof handler === "function") handler.call(this, ev, target);
    });
    const search = content.querySelector(".adf-search");
    search?.addEventListener("input", (ev) => {
      this.filter = ev.target.value;
      const q = this.filter.toLowerCase();
      content.querySelectorAll(".adf-item").forEach((el) => { el.hidden = q && !el.dataset.name.toLowerCase().includes(q); });
    });
    if (this.filter) search.dispatchEvent(new Event("input"));
    content.querySelectorAll("select[data-force]").forEach((sel) => sel.addEventListener("change", (ev) => {
      game.settings.set(MODULE_ID, ev.target.dataset.force, ev.target.value).then(() => this.render());
    }));
  }

  #item(name, sub, buttons, active = false) {
    return `<div class="adf-item ${active ? "active" : ""}" data-name="${esc(name + " " + sub)}"><div class="adf-name">${esc(name)}<small>${esc(sub)}</small></div><div class="adf-btns">${buttons}</div></div>`;
  }

  #body(look) {
    const btn = (action, label, data, icon = "") => `<button type="button" data-action="${action}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(" ")}>${icon ? `<i class="${icon}"></i> ` : ""}${label}</button>`;
    const prev = (data) => btn("preview", "", data, "fa-solid fa-play");
    switch (this.tab) {
      case "combos": {
        const favs = favoriteCombos();
        const entries = Object.entries(COMBOS).sort(([a], [b]) => favs.includes(b) - favs.includes(a));
        return `<p class="adf-hint">A combo sets dice, trail, nat 20 / nat 1 effects and sounds in one click. Star one to pin it to the top.</p><div class="adf-grid">${entries.map(([id, c]) =>
          this.#item(c.name, `${nameOf("system", c.system)} · ${nameOf("trail", c.trail)} · ${nameOf("fx20", c.fx20)} / ${nameOf("fx1", c.fx1)}${c.season || c.friday13 ? " · seasonal" : ""}`,
            btn("favorite", "", { id }, favs.includes(id) ? "fa-solid fa-star" : "fa-regular fa-star") +
            prev({ kind: "combo", id }) + btn("combo", "Use", { id }, "fa-solid fa-check"))).join("")}</div>`;
      }
      case "dice": {
        const groups = {};
        for (const [id, sys] of game.dice3d?.DiceFactory?.systems ?? []) {
          if (id !== "standard" && !id.startsWith("cgd")) continue;
          (groups[sys.group || "Dice So Nice"] ??= []).push([id, sys.name]);
        }
        return `<p class="adf-hint">Pick a dice set here to override Dice So Nice, or keep "Use my Dice So Nice settings".</p>
          <div class="adf-grid">${this.#item("Use my Dice So Nice settings", "choose dice in Dice So Nice as usual", btn("use", "Use", { field: "system", id: "dsn" }, "fa-solid fa-check"), look.system === "dsn")}</div>` +
          Object.entries(groups).map(([g, list]) => `<h3>${esc(g.replace("Arcane Dice Forge: ", "").replace("Arcane Dice Forge", "Arcane Dice Forge extras"))}</h3><div class="adf-grid">${list.map(([id, n]) =>
            this.#item(n, g.replace("Arcane Dice Forge: ", ""), prev({ kind: "system", id }) + btn("use", "Use", { field: "system", id }, "fa-solid fa-check"), look.system === id)).join("")}</div>`).join("");
      }
      case "trails":
        return `<div class="adf-grid">${this.#item("None", "no trail", btn("use", "Use", { field: "trail", id: "none" }, "fa-solid fa-check"), look.trail === "none")}${Object.entries(TRAILS).map(([id, t]) =>
          this.#item(t.name, "trail", prev({ kind: "trail", id }) + btn("use", "Use", { field: "trail", id }, "fa-solid fa-check"), look.trail === id)).join("")}</div>`;
      case "effects":
        return `<p class="adf-hint">Use an effect for a nat 20, a nat 1, or every other landing.</p><div class="adf-grid">${Object.entries(EFFECTS).map(([id, e]) =>
          this.#item(e.name, [look.fx20 === id && "nat 20", look.fx1 === id && "nat 1", look.fxLand === id && "landing"].filter(Boolean).join(" · ") || e.tags,
            prev({ kind: "effect", id }) + btn("use", "20", { field: "fx20", id }) + btn("use", "1", { field: "fx1", id }) + btn("use", "Land", { field: "fxLand", id }),
            [look.fx20, look.fx1, look.fxLand].includes(id))).join("")}
          ${this.#item("None", "clear", btn("use", "20", { field: "fx20", id: "none" }) + btn("use", "1", { field: "fx1", id: "none" }) + btn("use", "Land", { field: "fxLand", id: "none" }))}</div>`;
      case "sounds":
        return `<div class="adf-grid">${Object.entries(SOUNDS).map(([id, s]) =>
          this.#item(s.name, [look.snd20 === id && "nat 20", look.snd1 === id && "nat 1", look.sndLand === id && "landing"].filter(Boolean).join(" · ") || "sound",
            prev({ kind: "sound", id }) + btn("use", "20", { field: "snd20", id }) + btn("use", "1", { field: "snd1", id }) + btn("use", "Land", { field: "sndLand", id }),
            [look.snd20, look.snd1, look.sndLand].includes(id))).join("")}
          ${this.#item("None", "silence", btn("use", "20", { field: "snd20", id: "none" }) + btn("use", "1", { field: "snd1", id: "none" }) + btn("use", "Land", { field: "sndLand", id: "none" }))}</div>`;
      case "gm": {
        const mode = game.settings.get(MODULE_ID, "gm-spectacle");
        const opt = (choices, cur) => Object.entries(choices).map(([k, v]) => `<option value="${esc(k)}" ${k === cur ? "selected" : ""}>${esc(v)}</option>`).join("");
        const fxChoices = { none: "None", ...Object.fromEntries(Object.entries(EFFECTS).map(([k, e]) => [k, e.name])) };
        const trChoices = { none: "None", ...Object.fromEntries(Object.entries(TRAILS).map(([k, t]) => [k, t.name])) };
        return `<div class="adf-gm">
          <h3>Spectacle mode (everyone, instantly)</h3>
          <div class="adf-row">${["calm", "normal", "epic"].map((m) => btn("spectacle", m[0].toUpperCase() + m.slice(1), { mode: m }, m === mode ? "fa-solid fa-circle-dot" : "fa-regular fa-circle")).join("")}</div>
          <p class="adf-hint">Calm: no trails, effects or sounds (serious scenes). Epic: double trails and a landing effect on every die.</p>
          <h3>Force for everyone</h3>
          <label>Landing effect <select data-force="gm-force-effect">${opt(fxChoices, game.settings.get(MODULE_ID, "gm-force-effect"))}</select></label>
          <label>Trail <select data-force="gm-force-trail">${opt(trChoices, game.settings.get(MODULE_ID, "gm-force-trail"))}</select></label>
          ${btn("clearForce", "Clear forced effect and trail", {}, "fa-solid fa-xmark")}
          <h3>Character dice</h3>
          <p class="adf-hint">Open any actor's sheet and click <b>Dice Forge</b> in its header to give that character or NPC its own dice, trail and effects.</p>
        </div>`;
      }
    }
    return "";
  }

  /* -------------------------------------------- actions */
  static #onTab(ev, target) { this.tab = target.dataset.adftab; this.render(); }

  static async #onPreview(ev, target) {
    const { kind, id } = target.dataset;
    const look = this.look;
    const sys = look.system && look.system !== "dsn" ? look.system : null;
    if (kind === "system") return previewLook({ system: id, results: [20] });
    if (kind === "trail") return previewLook({ system: sys, trail: id, results: [7, 13] });
    if (kind === "effect") return previewLook({ system: sys, effect: id, results: [10] });
    if (kind === "sound") return foundry.audio.AudioHelper.play({ src: SOUNDS[id].file, volume: 0.8 }, false);
    if (kind === "combo") {
      const c = COMBOS[id];
      return previewLook({ system: c.system, trail: c.trail, effect: c.fx20, sound: c.snd20, results: [20] });
    }
  }

  static async #onUse(ev, target) { await this.setLook({ [target.dataset.field]: target.dataset.id }); }

  static async #onCombo(ev, target) {
    const c = COMBOS[target.dataset.id];
    const { name, season, friday13, ...look } = c;
    await this.setLook(look);
    ui.notifications.info(`${this.actor ? this.actor.name : "Your dice"}: ${name}`);
  }

  static async #onReset() {
    if (this.actor) await this.actor.unsetFlag(MODULE_ID, "look");
    else for (const s of ["my-system", "my-trail", "my-fx-20", "my-fx-1", "my-fx-land", "my-snd-20", "my-snd-1", "my-snd-land"]) {
      const def = game.settings.settings.get(`${MODULE_ID}.${s}`)?.default;
      await game.settings.set(MODULE_ID, s, def);
    }
    await applyLook({});
    this.render();
  }

  static async #onSpectacle(ev, target) { await game.settings.set(MODULE_ID, "gm-spectacle", target.dataset.mode); this.render(); }

  static async #onClearForce() {
    await game.settings.set(MODULE_ID, "gm-force-effect", "none");
    await game.settings.set(MODULE_ID, "gm-force-trail", "none");
    this.render();
  }

  static async #onCopyLook(ev, target) {
    const code = target.closest(".adf-share")?.querySelector(".adf-lookcode")?.value;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      ui.notifications.info("Look code copied.");
    } catch {
      ui.notifications.warn("Couldn't copy automatically - the code is in the text box, copy it manually.");
    }
  }

  static async #onImportLook(ev, target) {
    const input = target.closest(".adf-share")?.querySelector(".adf-importcode");
    try {
      const look = decodeLook(input?.value);
      await this.setLook(look);
      ui.notifications.info(`${this.actor ? this.actor.name : "Your dice"}: look imported.`);
    } catch (err) {
      ui.notifications.error(err.message ?? "That look code didn't work.");
    }
  }

  static async #onFavorite(ev, target) {
    await toggleFavoriteCombo(target.dataset.id);
    this.render();
  }
}

export function openForge(options = {}) {
  const id = options.actor ? `adf-forge-${options.actor.id}` : "adf-forge";
  const existing = foundry.applications.instances?.get?.(id);
  if (existing) return existing.render({ force: true });
  return new DiceForgeApp({ ...options, id }).render({ force: true });
}

/** Settings-menu button that opens the window. */
export class DiceForgeMenu extends ApplicationV2 {
  async render() { openForge(); return this; }
}

export function registerForgeUI() {
  game.settings.registerMenu(MODULE_ID, "forge", {
    name: "Arcane Dice Forge",
    label: "Open Dice Forge",
    hint: "Browse and preview combos, dice sets, trails, effects and sounds.",
    icon: "fa-solid fa-dice-d20",
    type: DiceForgeMenu,
    restricted: false
  });
  game.keybindings.register(MODULE_ID, "open-forge", {
    name: "Open Arcane Dice Forge",
    editable: [{ key: "KeyF", modifiers: ["Shift", "Alt"] }],
    onDown: () => { openForge(); return true; }
  });
  // /forge chat command
  Hooks.on("chatMessage", (log, message) => {
    if (/^\/forge\b/i.test(message.trim())) { openForge(); return false; }
  });
  // "Dice Forge" button on actor sheets (ApplicationV2 and legacy sheets)
  const canEdit = (actor) => actor && (game.user.isGM || actor.isOwner);
  Hooks.on("getHeaderControlsActorSheetV2", (app, controls) => {
    const actor = app.document ?? app.actor;
    if (!canEdit(actor)) return;
    app.options.actions ??= {};
    app.options.actions.adfForge = () => openForge({ actor });
    controls.push({ icon: "fa-solid fa-dice-d20", label: "Dice Forge", action: "adfForge" });
  });
  Hooks.on("getActorSheetHeaderButtons", (app, buttons) => {
    if (!canEdit(app.actor)) return;
    buttons.unshift({ label: "Dice Forge", class: "adf-forge-btn", icon: "fa-solid fa-dice-d20", onclick: () => openForge({ actor: app.actor }) });
  });
}
