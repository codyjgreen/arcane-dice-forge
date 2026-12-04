// Minimal stand-ins for the Foundry globals the Forge window touches, so it can be opened in a plain page.
// Development only: this is not how the module runs in Foundry, just enough to look at the window.
(() => {
  const settings = new Map();
  const flags = new Map();
  const instances = new Map();
  const systems = new Map();

  class ApplicationV2 {
    static DEFAULT_OPTIONS = {};
    constructor(options = {}) {
      this.options = { ...this.constructor.DEFAULT_OPTIONS, ...options };
      this.element = null;
    }
    get title() { return this.options.window?.title ?? ""; }
    async render() {
      if (!this.element) {
        const el = document.createElement("div");
        el.className = `window app ${(this.options.classes ?? []).join(" ")}`;
        el.id = this.options.id ?? "";
        el.innerHTML = `<header class="window-header"><h1 class="window-title"></h1>
          <button type="button" class="header-button fa-solid fa-xmark" data-action="close" aria-label="Close"></button></header>
          <div class="window-content"></div>`;
        el.querySelector('[data-action="close"]').addEventListener("click", () => this.close());
        document.getElementById("stage").append(el);
        this.element = el;
        instances.set(el.id, this);
      }
      this.element.querySelector(".window-title").textContent = this.title;
      const result = await this._renderHTML();
      this._replaceHTML(result, this.element.querySelector(".window-content"));
      return this;
    }
    async close() {
      if (this.element?.id) instances.delete(this.element.id);
      this.element?.remove();
      this.element = null;
      return this;
    }
  }

  globalThis.foundry = {
    applications: { api: { ApplicationV2 }, instances },
    audio: { AudioHelper: { play() {} } },
    utils: { getProperty: (o, p) => p.split(".").reduce((a, k) => a?.[k], o) }
  };
  globalThis.Hooks = { on() {}, once() {} };
  globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
  globalThis.Roll = class Roll {
    constructor(formula) { this.dice = String(formula).split("+").map(() => ({ results: [{ result: 1 }], options: {} })); }
    async evaluate() { return this; }
  };
  globalThis.ChatMessage = { getSpeakerActor: () => null };
  globalThis.__adf = { settings, flags, systems };

  globalThis.game = {
    user: {
      id: "u1", name: "Tester", isGM: true,
      getFlag: (m, k) => flags.get(`${m}.${k}`),
      setFlag: async (m, k, v) => { flags.set(`${m}.${k}`, v); }
    },
    users: [],
    modules: { get: (id) => ({ id, api: {} }) },
    settings: {
      settings: new Map(),
      get: (m, k) => settings.get(`${m}.${k}`),
      set: async (m, k, v) => { settings.set(`${m}.${k}`, v); },
      register() {}, registerMenu() {}
    },
    keybindings: { register() {} },
    dice3d: { DiceFactory: { systems }, showForRoll: async () => {} },
    system: { id: "dnd5e" },
    i18n: { localize: (s) => s }
  };
})();
