/**
 * The Dice Forge window: browse combos, dice sets, trails, effects and sounds, preview any of them with a
 * private local roll, and apply them to yourself or to a character. GMs also get spectacle / forcing controls.
 */
import { EFFECTS } from "./effects.js";
import { TRAILS } from "./trails.js";
import { SOUNDS } from "./sounds.js";
import { COMBOS, seasonalCombo } from "./combos.js";
import { MODULE_ID, SYSTEM_CHOICES, SOUND_WHEN, currentPicks, applyLook, encodeLook, decodeLook } from "./picker.js";
import { characterLook } from "./rollstart.js";
import { lookOf } from "./looks.js";
import { ThumbSheet, drawDice, drawEffect, drawTrail, drawCombo } from "./forge-thumbs.js";

const { ApplicationV2 } = foundry.applications.api;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const FIELD_LABEL = { system: "Dice", trail: "Trail", fx20: "Nat 20", fx1: "Nat 1", fxLand: "Landing", snd20: "Nat 20 sound", snd1: "Nat 1 sound", sndLand: "Landing sound" };
const EFFECT_TAGS = {
  win: "Triumph", fail: "Disaster", fun: "Fun", nature: "Nature", fire: "Fire", arcane: "Arcane", storm: "Storm",
  holy: "Holy", cosmic: "Cosmic", neutral: "Neutral", love: "Love", ice: "Ice", gem: "Gems", tech: "Tech"
};
const TABS = [["combos", "Combos"], ["dice", "Dice sets"], ["trails", "Trails"], ["effects", "Effects"], ["sounds", "Sounds"]];
const shortGroup = (g) => g.replace("Arcane Dice Forge: ", "").replace("Arcane Dice Forge", "Arcane Dice Forge extras");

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

/* ------------------------------------------------------------------ thumbnails */
/** One sprite sheet per tab, made the first time that tab is shown. */
const sheets = new Map();
export function sheetFor(tab) {
  let items = null, draw = null, key = tab;
  if (tab === "dice") {
    const systems = [...(game.dice3d?.DiceFactory?.systems ?? [])].filter(([id]) => id === "standard" || id.startsWith("cgd"));
    key = `dice:${systems.length}`;
    items = [["dsn", null], ...systems.map(([id]) => [id, lookOf(id)])];
    draw = (g, S, look, id) => drawDice(g, S, look, id);
  } else if (tab === "trails") {
    items = [["none", null], ...Object.entries(TRAILS)];
    draw = (g, S, t, id) => drawTrail(g, S, t?.layer, id);
  } else if (tab === "effects") {
    items = [...Object.entries(EFFECTS), ["none", null]];
    draw = (g, S, e, id) => drawEffect(g, S, e, id);
  } else if (tab === "combos") {
    items = Object.entries(COMBOS);
    draw = (g, S, c, id) => drawCombo(g, S, { look: lookOf(c.system), trail: TRAILS[c.trail]?.layer, effect: EFFECTS[c.fx20], seed: id });
  }
  if (sheets.has(key)) return sheets.get(key);
  let sheet = null;
  const cells = new Map();
  if (items) {
    sheet = new ThumbSheet(items.length);
    for (const [id, data] of items) cells.set(id, sheet.add((g, S) => draw(g, S, data, id)));
  }
  const out = sheet ? { canvas: sheet.canvas, url: sheet.toURL(), cols: sheet.cols, rows: sheet.rows, cells } : null;
  sheets.set(key, out);
  return out;
}

export class DiceForgeApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "adf-forge",
    classes: ["adf-forge"],
    window: { title: "Arcane Dice Forge", icon: "fa-solid fa-dice-d20", resizable: true },
    position: { width: 900, height: 740 },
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
    this.tag = null;      // effects: the mood being shown (null = all)
    this.group = null;    // dice sets: the group being shown (null = all)
    this.scroll = 0;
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
    const tabs = [...TABS];
    if (game.user.isGM && !this.actor) tabs.push(["gm", "GM"]);
    const look = this.look;
    const summary = Object.keys(FIELD_LABEL).map((f) => `<span class="adf-chip"><b>${FIELD_LABEL[f]}:</b> ${esc(nameOf(f, look[f]) ?? "-")}</span>`).join("");
    const season = seasonalCombo();
    const sheet = sheetFor(this.tab);
    this.sheet = sheet;
    // remember where the list was scrolled to: a re-render (after "Use", say) should not jump back to the top
    this.scroll = this.tab === "gm" ? 0 : (this.element?.querySelector(".adf-body")?.scrollTop ?? 0);
    const head = `
      <header class="adf-head">
        <div class="adf-who">${this.actor ? `<i class="fa-solid fa-user" aria-hidden="true"></i> Dice for <b>${esc(this.actor.name)}</b> (used when this character rolls)` : `<i class="fa-solid fa-user" aria-hidden="true"></i> Your look (everyone at the table sees it)`}
          ${season && !this.actor ? `<span class="adf-season"><i class="fa-solid fa-calendar-star" aria-hidden="true"></i> Seasonal: ${esc(COMBOS[season].name)}</span>` : ""}</div>
        <div class="adf-summary" aria-label="Current look">${summary}</div>
        <div class="adf-row"><input type="search" class="adf-search" placeholder="Search..." value="${esc(this.filter)}" aria-label="Search this list">
          <button type="button" data-action="reset"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> ${this.actor ? "Clear character look" : "Reset to defaults"}</button></div>
        <div class="adf-row adf-share">
          <input type="text" class="adf-lookcode" readonly value="${esc(encodeLook(look))}" title="This look as a code - copy it to share" aria-label="Your look code">
          <button type="button" data-action="copyLook"><i class="fa-solid fa-copy" aria-hidden="true"></i> Copy code</button>
          <input type="text" class="adf-importcode" placeholder="Paste a look code..." aria-label="Paste a look code">
          <button type="button" data-action="importLook"><i class="fa-solid fa-file-import" aria-hidden="true"></i> Import</button>
        </div>
        <nav class="adf-tabs" role="tablist" aria-label="Dice Forge sections">${tabs.map(([id, l]) => `<button type="button" role="tab" id="adf-tab-${id}" data-action="tab" data-adftab="${id}" aria-selected="${this.tab === id}" aria-controls="adf-panel" tabindex="${this.tab === id ? 0 : -1}">${l}</button>`).join("")}</nav>
        ${this.#filters()}
      </header>`;
    // The sprite sheet itself is attached in _replaceHTML: its data URL has semicolons, which an inline
    // style attribute would mistake for the end of the declaration.
    const sheetStyle = sheet ? ` style="--adf-sheet-w:calc(${sheet.cols} * 3rem);--adf-sheet-h:calc(${sheet.rows} * 3rem)"` : "";
    return `${head}<section class="adf-body" id="adf-panel" role="tabpanel" aria-labelledby="adf-tab-${this.tab}" tabindex="0"${sheetStyle}>${this.#body(look, sheet)}<p class="adf-empty" hidden>Nothing here matches that search.</p></section>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    // The container itself survives re-renders, so the delegated click handler is swapped rather than stacked.
    if (content._adfClick) content.removeEventListener("click", content._adfClick);
    content._adfClick = (ev) => {
      const target = ev.target.closest("[data-action]");
      if (!target || !content.contains(target)) return;
      if (target.dataset.action === "filter") { this.#setFilter(target, content); return; }
      const handler = this.constructor.DEFAULT_OPTIONS.actions[target.dataset.action];
      if (typeof handler === "function") handler.call(this, ev, target);
    };
    content.addEventListener("click", content._adfClick);

    const search = content.querySelector(".adf-search");
    search?.addEventListener("input", (ev) => { this.filter = ev.target.value; this.#applyFilters(content); });
    if (this.filter) this.#applyFilters(content);
    content.querySelectorAll("select[data-force]").forEach((sel) => sel.addEventListener("change", (ev) => {
      game.settings.set(MODULE_ID, ev.target.dataset.force, ev.target.value).then(() => this.render());
    }));
    // "Play sounds for": Off unticks the master switch, anything else ticks it and sets the restriction
    content.querySelector("select[data-soundwhen]")?.addEventListener("change", async (ev) => {
      const v = ev.target.value;
      if (v !== "off") await game.settings.set(MODULE_ID, "fx-sound-when", v);
      await game.settings.set(MODULE_ID, "fx-sounds", v !== "off");
      this.render();
    });
    // left / right arrows move between the tabs
    const tablist = content.querySelector(".adf-tabs");
    tablist?.addEventListener("keydown", (ev) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)) return;
      const tabs = [...tablist.querySelectorAll('[role="tab"]')];
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const j = ev.key === "Home" ? 0 : ev.key === "End" ? tabs.length - 1 : (i + (ev.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
      ev.preventDefault();
      tabs[j].focus();
      tabs[j].click();
    });
    const body = content.querySelector(".adf-body");
    if (body) {
      if (this.sheet) body.style.setProperty("--adf-sheet", `url("${this.sheet.url}")`);
      body.scrollTop = this.scroll;
    }
  }

  #setFilter(target, content) {
    const value = target.dataset.value;
    if (this.tab === "effects") this.tag = value === "all" ? null : value;
    else this.group = value === "all" ? null : value;
    for (const chip of content.querySelectorAll(".adf-tag")) chip.setAttribute("aria-pressed", String(chip === target));
    this.#applyFilters(content);
  }

  #applyFilters(content) {
    const q = this.filter.trim().toLowerCase();
    let visible = 0;
    for (const el of content.querySelectorAll(".adf-item")) {
      const show = (!q || el.dataset.name.toLowerCase().includes(q))
        && (!this.tag || el.dataset.tags === this.tag)
        && (!this.group || el.dataset.group === this.group);
      el.hidden = !show;
      if (show) visible++;
    }
    // a group heading stays only while it still has something under it
    for (const h of content.querySelectorAll(".adf-body h3")) {
      let n = h.nextElementSibling, any = false;
      while (n && !n.matches("h3")) {
        if (n.matches(".adf-grid") && n.querySelector(".adf-item:not([hidden])")) { any = true; break; }
        n = n.nextElementSibling;
      }
      h.hidden = !any;
    }
    const empty = content.querySelector(".adf-empty");
    if (empty) empty.hidden = visible > 0;
  }

  #chip(value, label, count, pressed) {
    return `<button type="button" class="adf-tag" data-action="filter" data-value="${esc(value)}" aria-pressed="${pressed}">${esc(label)} <span class="adf-count">${count}</span></button>`;
  }

  #diceGroups() {
    const groups = new Map();
    for (const [id, sys] of game.dice3d?.DiceFactory?.systems ?? []) {
      if (id !== "standard" && !id.startsWith("cgd")) continue;
      const g = shortGroup(sys.group || "Dice So Nice");
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push([id, sys.name]);
    }
    return groups;
  }

  #filters() {
    if (this.tab === "effects") {
      const counts = {};
      for (const e of Object.values(EFFECTS)) counts[e.tags] = (counts[e.tags] ?? 0) + 1;
      const tags = Object.keys(EFFECT_TAGS).filter((t) => counts[t]);
      return `<div class="adf-filters" role="group" aria-label="Filter effects by mood">${this.#chip("all", "All", Object.keys(EFFECTS).length, !this.tag)}${tags.map((t) => this.#chip(t, EFFECT_TAGS[t], counts[t], this.tag === t)).join("")}</div>`;
    }
    if (this.tab === "dice") {
      const groups = this.#diceGroups();
      const total = [...groups.values()].reduce((n, list) => n + list.length, 0);
      return `<div class="adf-filters" role="group" aria-label="Filter dice sets by group">${this.#chip("all", "All", total, !this.group)}${[...groups].map(([g, list]) => this.#chip(g, g, list.length, this.group === g)).join("")}</div>`;
    }
    return "";
  }

  #card({ name, sub, cell = null, icon = null, active = false, group = null, tags = null, buttons }) {
    const thumb = cell ? `<span class="adf-thumb" style="--x:${cell.x};--y:${cell.y}" aria-hidden="true"></span>`
      : icon ? `<span class="adf-thumb adf-thumb-icon" aria-hidden="true"><i class="${icon}"></i></span>` : "";
    return `<div class="adf-item adf-card${active ? " active" : ""}" role="listitem" data-name="${esc(name + " " + sub)}"${group ? ` data-group="${esc(group)}"` : ""}${tags ? ` data-tags="${esc(tags)}"` : ""}${active ? ' aria-current="true"' : ""}>${thumb}<span class="adf-name">${esc(name)}<small>${esc(sub)}</small></span><span class="adf-btns">${buttons}</span></div>`;
  }

  #body(look, sheet) {
    const cell = (id) => sheet?.cells.get(id) ?? null;
    const btn = (action, label, data, icon = "", title = "", attrs = "") =>
      `<button type="button" data-action="${action}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(" ")}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ""}${attrs ? ` ${attrs}` : ""}>${icon ? `<i class="${icon}" aria-hidden="true"></i>` : ""}${label ? `${icon ? " " : ""}${esc(label)}` : ""}</button>`;
    const prev = (data, title) => btn("preview", "", data, "fa-solid fa-play", title);
    const use = (field, id, label, title) => btn("use", label, { field, id }, "", title);
    const grid = (cards, wide = false) => `<div class="adf-grid${wide ? " adf-grid-wide" : ""}" role="list">${cards}</div>`;
    switch (this.tab) {
      case "combos": {
        const favs = favoriteCombos();
        const entries = Object.entries(COMBOS).sort(([a], [b]) => favs.includes(b) - favs.includes(a));
        return `<p class="adf-hint">A combo sets dice, trail, nat 20 / nat 1 effects and sounds in one click. Star one to pin it to the top.</p>` + grid(entries.map(([id, c]) => {
          const pinned = favs.includes(id);
          return this.#card({ name: c.name, sub: `${nameOf("system", c.system)} · ${nameOf("trail", c.trail)} · ${nameOf("fx20", c.fx20)} / ${nameOf("fx1", c.fx1)}${c.season || c.friday13 ? " · seasonal" : ""}`, cell: cell(id), buttons:
            btn("favorite", "", { id }, pinned ? "fa-solid fa-star" : "fa-regular fa-star", pinned ? `Unpin ${c.name}` : `Pin ${c.name} to the top`, `aria-pressed="${pinned}"`) +
            prev({ kind: "combo", id }, `Preview ${c.name}`) + btn("combo", "Use", { id }, "fa-solid fa-check", `Use ${c.name}`) });
        }).join(""));
      }
      case "dice": {
        const groups = this.#diceGroups();
        const first = this.#card({ name: "Use my Dice So Nice settings", sub: "choose dice in Dice So Nice as usual", cell: cell("dsn"), group: "Dice So Nice", active: look.system === "dsn", buttons: btn("use", "Use", { field: "system", id: "dsn" }, "fa-solid fa-check", "Use my Dice So Nice settings") });
        return `<p class="adf-hint">Pick a dice set here to override Dice So Nice, or keep "Use my Dice So Nice settings".</p>${grid(first)}` +
          [...groups].map(([g, list]) => `<h3>${esc(g)}</h3>${grid(list.map(([id, n]) =>
            this.#card({ name: n, sub: g, cell: cell(id), group: g, active: look.system === id, buttons: prev({ kind: "system", id }, `Preview ${n}`) + btn("use", "Use", { field: "system", id }, "fa-solid fa-check", `Use ${n}`) })).join(""))}`).join("");
      }
      case "trails":
        return grid(this.#card({ name: "None", sub: "no trail", cell: cell("none"), active: look.trail === "none", buttons: btn("use", "Use", { field: "trail", id: "none" }, "fa-solid fa-check", "Use no trail") }) +
          Object.entries(TRAILS).map(([id, t]) =>
            this.#card({ name: t.name, sub: "trail", cell: cell(id), active: look.trail === id, buttons: prev({ kind: "trail", id }, `Preview ${t.name}`) + btn("use", "Use", { field: "trail", id }, "fa-solid fa-check", `Use ${t.name}`) })).join(""));
      case "effects":
        return `<p class="adf-hint">Use an effect for a nat 20, a nat 1, or every other landing. Picking one also picks the sound that goes with it; change that in the Sounds tab.</p>` + grid(Object.entries(EFFECTS).map(([id, e]) => {
          const used = [look.fx20 === id && "nat 20", look.fx1 === id && "nat 1", look.fxLand === id && "landing"].filter(Boolean);
          return this.#card({ name: e.name, sub: used.join(" · ") || EFFECT_TAGS[e.tags] || e.tags, cell: cell(id), tags: e.tags, active: used.length > 0, buttons:
            prev({ kind: "effect", id }, `Preview ${e.name}`) + use("fx20", id, "20", `Use ${e.name} for a nat 20`) + use("fx1", id, "1", `Use ${e.name} for a nat 1`) + use("fxLand", id, "Land", `Use ${e.name} for every other landing`) });
        }).join("") +
          this.#card({ name: "None", sub: "clear", cell: cell("none"), buttons: use("fx20", "none", "20", "No nat 20 effect") + use("fx1", "none", "1", "No nat 1 effect") + use("fxLand", "none", "Land", "No landing effect") }), true);
      case "sounds": {
        // one place to turn the module's sounds off, or keep them for nat 20s / nat 1s only
        const on = game.settings.get(MODULE_ID, "fx-sounds") !== false;
        const when = on ? (SOUND_WHEN[game.settings.get(MODULE_ID, "fx-sound-when")] ? game.settings.get(MODULE_ID, "fx-sound-when") : "all") : "off";
        const head = `<div class="adf-row"><label for="adf-sound-when">Play sounds for</label><select id="adf-sound-when" data-soundwhen>${Object.entries(SOUND_WHEN).map(([k, v]) => `<option value="${esc(k)}" ${k === when ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></div>
          <p class="adf-hint">This is for your browser, whoever is rolling. The sounds themselves are chosen below; picking an effect in the Effects tab picks its sound too.</p>`;
        return head + grid(Object.entries(SOUNDS).map(([id, s]) => {
          const used = [look.snd20 === id && "nat 20", look.snd1 === id && "nat 1", look.sndLand === id && "landing"].filter(Boolean);
          return this.#card({ name: s.name, sub: used.join(" · ") || "sound", icon: "fa-solid fa-volume-high", active: used.length > 0, buttons:
            prev({ kind: "sound", id }, `Play ${s.name}`) + use("snd20", id, "20", `Use ${s.name} for a nat 20`) + use("snd1", id, "1", `Use ${s.name} for a nat 1`) + use("sndLand", id, "Land", `Use ${s.name} for every other landing`) });
        }).join("") +
          this.#card({ name: "None", sub: "silence", icon: "fa-solid fa-volume-xmark", buttons: use("snd20", "none", "20", "No nat 20 sound") + use("snd1", "none", "1", "No nat 1 sound") + use("sndLand", "none", "Land", "No landing sound") }), true);
      }
      case "gm": {
        const mode = game.settings.get(MODULE_ID, "gm-spectacle");
        const opt = (choices, cur) => Object.entries(choices).map(([k, v]) => `<option value="${esc(k)}" ${k === cur ? "selected" : ""}>${esc(v)}</option>`).join("");
        const fxChoices = { none: "None", ...Object.fromEntries(Object.entries(EFFECTS).map(([k, e]) => [k, e.name])) };
        const trChoices = { none: "None", ...Object.fromEntries(Object.entries(TRAILS).map(([k, t]) => [k, t.name])) };
        return `<div class="adf-gm">
          <h3>Spectacle mode (everyone, instantly)</h3>
          <div class="adf-row">${["calm", "normal", "epic"].map((m) => btn("spectacle", m[0].toUpperCase() + m.slice(1), { mode: m }, m === mode ? "fa-solid fa-circle-dot" : "fa-regular fa-circle", "", m === mode ? 'aria-pressed="true"' : 'aria-pressed="false"')).join("")}</div>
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
    if (kind === "effect") return previewLook({ system: sys, effect: id, sound: EFFECTS[id]?.snd, results: [10] });
    if (kind === "sound") return foundry.audio.AudioHelper.play({ src: SOUNDS[id].file, volume: 0.8 }, false);
    if (kind === "combo") {
      const c = COMBOS[id];
      return previewLook({ system: c.system, trail: c.trail, effect: c.fx20, sound: c.snd20, results: [20] });
    }
  }

  static async #onUse(ev, target) {
    const { field, id } = target.dataset;
    const changes = { [field]: id };
    // picking an effect also picks the sound that goes with it (change that in the Sounds tab)
    const snd = field.startsWith("fx") && id !== "none" ? EFFECTS[id]?.snd : null;
    if (snd) changes[field.replace("fx", "snd")] = snd;
    await this.setLook(changes);
  }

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
