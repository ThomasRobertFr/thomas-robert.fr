// Vigie's dashboard cards, loaded by Vigie itself (__init__.py: a static path and add_extra_js_url).
// They read only entity states and call only alarm_control_panel actions, so they work for non-admin users
// (a wall tablet). No list of their own: everything comes from Vigie's entities.
// With Bubble Card installed they are built from Bubble Card pieces; without it (or with `bubble: false` on
// the card), they draw lookalikes themselves.
//
//   type: custom:vigie-alarm-keypad-card
//   entity: alarm_control_panel.vigie        # optional (default)
//   modes: [armed_night, armed_away, armed_vacation]   # optional: the arm buttons, in this order (also: armed_home)
//
//   type: custom:vigie-alarm-row-card              # the alarm in one line (options: see VigieRowCard)
//
//   type: custom:vigie-alarm-sensors-card
//   entity: binary_sensor.vigie_contacts_open  # optional (default): its `zones` attribute lists the contacts
//   health: true                               # optional: cameras, sirens, internet, sounds
//
// The keypad follows Vigie's rules (alarm_control_panel.py): arming needs no code; while arming, "now"
// arms again in the same mode, which skips the exit delay; armed, the countdown and the alarm only offer the
// disarm (a code); a visit (armed_custom_bypass) only offers to arm again (no code, through the exit delay). A fire or
// a leak shows above it, with its "I've seen it" button.

const ALARM = "alarm_control_panel.vigie";
const CONTACTS = "binary_sensor.vigie_contacts_open";
const SILENT = "binary_sensor.vigie_silent_alarm";
const LEVEL = "sensor.vigie_level";
// The keypad's default buttons; a card's `modes` takes any of ARM_SERVICE's.
const MODES = ["armed_night", "armed_away", "armed_vacation"];
const ROW_MODES = ["armed_night", "armed_away"];  // the row's
const ARM_SERVICE = { armed_home: "alarm_arm_home", armed_night: "alarm_arm_night", armed_away: "alarm_arm_away", armed_vacation: "alarm_arm_vacation" };

const TEXT = {
  fr: {
    modes: "Modes proposés", modes_help: "Les boutons d'activation, dans cet ordre. Si rien n'a été choisi :",
    disarmed: "Désactivée", arming: "Activation", armed_home: "Présent", armed_night: "Nuit", armed_away: "Absent",
    armed_vacation: "Vacances", armed_custom_bypass: "Visite", pending: "Intrusion détectée",
    triggered: "ALARME", unavailable: "Indisponible",
    arm_in: "Activation dans", now: "Sans délai", cancel: "Annuler", back: "Retour",
    disarm: "Désactiver", rearm: "Réactiver l'alarme", by: "par", since: "depuis",
    visit_ends_in: "Fin dans", visit_limit_in: "Fin au plus tard dans", visit_open: "Tant que quelqu'un bouge",
    visit_extended: (t) => `prolongé automatiquement jusqu'à ${t}`, visit_moving: "prolongé tant que quelqu'un bouge",
    silent: "Alarme silencieuse", sirens_on: "sirènes en cours", now_short: "Sans délai", rearm_short: "Réactiver",
    privacy: "Confidentialité des caméras", n_open: (n) => (n > 1 ? `${n} ouvertes :` : "Ouverte :"),
    n_bypassed: (n) => (n > 1 ? `${n} ignorées :` : "Ignorée :"),
    system: "Système", all_ok: "Tout fonctionne", cam_down: (n) => (n > 1 ? `${n} caméras injoignables` : "1 caméra injoignable"),
    siren_down: (n) => (n > 1 ? `${n} sirènes injoignables` : "1 sirène injoignable"),
    open_warn: (n) => (n > 1 ? `${n} ouvertures ouvertes, ignorées à l'activation :` : "Ouverture ouverte, ignorée à l'activation :"),
    bypassed: "Ignorés :", countdown: "Sirènes dans", ringing: "Sirènes en cours",
    all_closed: "Tout est fermé", no_answer: "Sans réponse :", open: "Ouvert :", code: "Code",
    cameras: "Caméras joignables", sirens: "Sirènes joignables", internet_up: "Internet OK",
    internet_down: "Internet coupé", main_link_down: "Lien Internet principal coupé", muted: "Sons coupés (sirènes muettes)", no_zones: "Aucune ouverture (redémarrez Vigie)",
    err_wrong: "Code incorrect", err_locked: "Trop d'essais, réessayez plus tard",
    err_visitor: "Ce code de visiteur ne peut pas faire ça", err_off: "L'alarme est déjà désactivée",
    hazard_seen: "J'ai vu",
    err_lost: "Connexion perdue : vérifiez l'état de l'alarme", err_failed: "Échec : vérifiez l'état de l'alarme",
  },
  en: {
    modes: "Modes shown", modes_help: "The arm buttons, in this order. If never set:",
    disarmed: "Disarmed", arming: "Arming", armed_home: "Home", armed_night: "Night", armed_away: "Away",
    armed_vacation: "Vacation", armed_custom_bypass: "Visit", pending: "Intrusion detected",
    triggered: "ALARM", unavailable: "Unavailable",
    arm_in: "Arming in", now: "Skip delay", cancel: "Cancel", back: "Back",
    disarm: "Disarm", rearm: "Arm again", by: "by", since: "since",
    visit_ends_in: "Ends in", visit_limit_in: "Ends at the latest in", visit_open: "While someone moves",
    visit_extended: (t) => `extended automatically until ${t}`, visit_moving: "extended while someone moves",
    silent: "Silent alarm", sirens_on: "sirens on", now_short: "Skip delay", rearm_short: "Arm again",
    privacy: "Camera privacy", n_open: (n) => (n > 1 ? `${n} open:` : "Open:"),
    n_bypassed: (n) => (n > 1 ? `${n} bypassed:` : "Bypassed:"),
    system: "System", all_ok: "All working", cam_down: (n) => (n > 1 ? `${n} cameras unreachable` : "1 camera unreachable"),
    siren_down: (n) => (n > 1 ? `${n} sirens unreachable` : "1 siren unreachable"),
    open_warn: (n) => (n > 1 ? `${n} open, bypassed when armed:` : "Open, bypassed when armed:"),
    bypassed: "Bypassed:", countdown: "Sirens in", ringing: "Sirens on",
    all_closed: "All closed", no_answer: "No answer:", open: "Open:", code: "Code",
    cameras: "Cameras reachable", sirens: "Sirens reachable", internet_up: "Internet up",
    internet_down: "Internet down", main_link_down: "Main internet link down", muted: "Sounds off (sirens muted)", no_zones: "No contacts (restart Vigie)",
    err_wrong: "Wrong code", err_locked: "Too many tries, try again later",
    err_visitor: "A visitor's code can't do that", err_off: "The alarm is already off",
    hazard_seen: "I've seen it",
    err_lost: "Connection lost: check the alarm's state", err_failed: "It failed: check the alarm's state",
  },
};

const ICON = {
  disarmed: "mdi:shield-off-outline", arming: "mdi:shield-sync-outline", armed_home: "mdi:shield-home", armed_night: "mdi:weather-night",
  armed_away: "mdi:shield-lock", armed_vacation: "mdi:airplane", armed_custom_bypass: "mdi:account-key",
  pending: "mdi:shield-alert", triggered: "mdi:alarm-light", unavailable: "mdi:shield-remove-outline",
};
const COLOR = {
  disarmed: "var(--disabled-color, #9e9e9e)", arming: "var(--amber-color, #ffc107)",
  armed_home: "var(--green-color, #4caf50)", armed_night: "var(--light-green-color, #8bc34a)", armed_away: "var(--amber-color, #ffc107)",
  armed_vacation: "var(--orange-color, #ff9800)", armed_custom_bypass: "var(--blue-color, #2196f3)",
  pending: "var(--deep-orange-color, #ff5722)", triggered: "var(--error-color, #db4437)",
  unavailable: "var(--disabled-color, #9e9e9e)",
};

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const lang = (hass) => {
  LOCALE = String(hass?.locale?.language || hass?.language || "fr");
  return LOCALE.startsWith("fr") ? TEXT.fr : TEXT.en;
};
// The card's visual editor, drawn by Home Assistant: the modes to offer, picked and dragged in order. The other options
// stay as they are in the YAML. `defaults`: the buttons of a card that doesn't say.
const modesForm = (defaults) => {
  const t = lang(document.querySelector("home-assistant")?.hass);
  return {
    schema: [{ name: "modes", selector: { select: { multiple: true, reorder: true,
      options: Object.keys(ARM_SERVICE).map((m) => ({ value: m, label: t[m] })) } } }],
    computeLabel: () => t.modes,
    computeHelper: () => `${t.modes_help} ${defaults.map((m) => t[m]).join(", ")}.`,
  };
};
// Vigie's times are epoch seconds (expires_at, visit_until, visit_limit); accept ISO strings too.
const toMs = (v) => (v == null || v === "" ? null : typeof v === "number" ? v * 1000 : Date.parse(v) || null);
let LOCALE = "fr";
const hhmm = (ms) => new Date(ms).toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" });
const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const p2 = (n) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}` : `${Math.floor(s / 60)}:${p2(s % 60)}`;
};
// What a clock shows: {label, end (ms), below}. A visit ends at the later of the end asked for (visit_until)
// and its last activity + idle, at the latest at its ceiling (visit_limit): before the end asked for, its
// delay and the ceiling below; after it (or none), the delay to the ceiling.
const clockOf = (t, s, a) => {
  if (s === "arming") return { label: t.arm_in, end: toMs(a.expires_at), below: "" };
  if (s === "pending") return { label: t.countdown, end: toMs(a.expires_at), below: "" };
  if (s !== "armed_custom_bypass") return { label: "", end: null, below: "" };
  const until = toMs(a.visit_until);
  const limit = toMs(a.visit_limit);
  if (until && until > Date.now()) {
    return { label: t.visit_ends_in, end: until, below: limit && limit > until ? t.visit_extended(hhmm(limit)) : "" };
  }
  if (limit) return { label: t.visit_limit_in, end: limit, below: t.visit_moving };
  return { label: t.visit_open, end: null, below: "" };
};
// A contact's name in the configuration (binary_sensor.vigie_contacts_open's `zones`), else its friendly name.
const contactName = (hass, entity) => {
  for (const z of hass.states[CONTACTS]?.attributes?.zones || []) {
    for (const c of z.contacts) if (c.entity === entity) return c.name;
  }
  return hass.states[entity]?.attributes?.friendly_name || entity;
};
// The contacts that say nothing (unavailable, or no state yet), by name: nobody knows whether they are closed.
const silentState = (state) => state === "unavailable" || state === "unknown";  // undefined: the states are still loading
const silentContacts = (hass, entity = CONTACTS) => (hass.states[entity]?.attributes?.zones || []).flatMap((z) => z.contacts)
  .filter((c) => silentState(hass.states[c.entity]?.state)).map((c) => c.name);
// Draw with Bubble Card: installed, and not turned off by the card's `bubble: false` (every card has it).
const useBubble = (config) => config?.bubble !== false && !!customElements.get("bubble-card");
const fire = (node, type, detail) =>
  node.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));

// Why an action failed, in words, never empty: Vigie's refusals by their translation key (alarm_control_panel.py's
// REFUSALS), or by their exact text where Home Assistant sends no key; else what the error says. Home Assistant
// rejects with {code, message, translation_domain, translation_key}, that inside {error}, or a number (3: connection lost).
const REFUSED = {
  code_wrong: ["err_wrong", "Wrong code"], code_locked: ["err_locked", "Code locked, try again later"],
  code_visitor: ["err_visitor", "A visitor's code can't do that"], not_armed: ["err_off", "The alarm is off: no visit needed"],
};
const failure = (hass, err) => {
  const t = lang(hass);
  const e = err?.error && typeof err.error === "object" ? err.error : err;
  if (e === 3 || e?.code === 3) return t.err_lost;
  const text = (typeof e === "string" ? e : typeof e?.message === "string" ? e.message : "").replace(/^Validation error: /, "").trim();
  const known = e?.translation_key ? e.translation_domain === "vigie_alarm" && REFUSED[e.translation_key]
    : Object.values(REFUSED).find(([, said]) => said === text);
  return known ? t[known[0]] : text || t.err_failed;
};

// A fire, a leak… going on (binary_sensor.vigie_hazard_<key>), whatever the alarm's state: on the row, above the sensors,
// and above the keypad: a line per hazard whose detectors are on, and there "I've seen it" (button.vigie_hazard_seen, no code) while the house is being warned.
const HAZARD = "binary_sensor.vigie_hazard_";
const HAZARD_SEEN = "button.vigie_hazard_seen";
const HAZARD_ICON = { fire: "mdi:fire", leak: "mdi:water-alert" };
const hazardsOn = (hass) => Object.keys(hass.states).filter((e) => e.startsWith(HAZARD) && hass.states[e].state === "on").sort()
  .map((e) => ({ key: e.slice(HAZARD.length), ...hass.states[e].attributes }));
const hazardIcon = (h) => HAZARD_ICON[h.key] || "mdi:alert";
const hazardLines = (on) => on.map((h) => `<div class="hazard"><ha-icon icon="${hazardIcon(h)}"></ha-icon><b>${esc(h.name)}</b><span>${esc((h.labels || []).join(", "))}</span></div>`).join("");
const hazardsHtml = (hass) => {
  const on = hazardsOn(hass);
  return hazardLines(on)
    + (on.some((h) => h.warning) ? `<button class="hseen" data-hazard-seen="1"><ha-icon icon="mdi:eye-check"></ha-icon>${esc(lang(hass).hazard_seen)}</button>` : "");
};
// `seen`: presses it, true once done (else the button can be pressed again)
const hazardsWire = (root, seen) => {
  const b = root.querySelector("[data-hazard-seen]");
  b?.addEventListener("click", async () => {
    b.disabled = true;
    if (!(await seen())) b.disabled = false;
  });
};
const HAZARD_CSS = `
  .hazard { display: flex; gap: 8px; align-items: center; padding: 10px 14px; border-radius: 18px; margin-bottom: 8px;
    background: var(--error-color, #db4437); color: #fff; --mdc-icon-size: 24px; }
  .hseen { width: 100%; display: flex; gap: 8px; align-items: center; justify-content: center; padding: 14px; border-radius: 18px;
    margin-bottom: 8px; font-weight: 700; background: color-mix(in srgb, var(--error-color, #db4437) 22%, var(--secondary-background-color)); }
  .hseen[disabled] { opacity: 0.5; }
`;

const BASE_CSS = `
  :host { display: block; }
  ha-card { padding: 16px; box-sizing: border-box; overflow: hidden; }
  .muted { color: var(--secondary-text-color); }
  button { font: inherit; color: inherit; border: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
`;

// ---------------------------------------------------------------- keypad

// A button: a real Bubble Card button when Bubble Card is installed (its look, its ripple), a lookalike
// otherwise. Our own click handler does the work (the keypad shows the refusals itself).
const bubbleButton = (name, icon, color, onClick, opts = {}) => {
  let el;
  if (opts.bubble !== false && customElements.get("bubble-card")) {
    el = document.createElement("bubble-card");
    const none = { action: "none" };
    el.setConfig({
      type: "custom:bubble-card", card_type: "button", button_type: "name", scrolling_effect: false, name, icon, show_state: false,
      tap_action: none, hold_action: none, double_tap_action: none,
      button_action: { tap_action: none, hold_action: none, double_tap_action: none },
      styles: [
        color ? `.bubble-icon { color: ${color} !important; }` : "",
        opts.tint ? `.bubble-button-background { background-color: ${color} !important; opacity: 0.5 !important; }` : "",
      ].join("\n"),
    });
  } else {
    el = document.createElement("button");
    el.className = "bbtn";
    el.innerHTML = `<span class="bic" style="color:${color || "inherit"}"><ha-icon icon="${icon}"></ha-icon></span><span>${esc(name)}</span>`;
    if (opts.tint) el.style.background = `color-mix(in srgb, ${color} 50%, var(--secondary-background-color))`;
  }
  el.classList.add("act");
  el.addEventListener("click", onClick);
  return el;
};

// The keys of a keypad but OK, whose look is each design's.
const KEYS = `${["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => `<button class="key" data-key="${d}">${d}</button>`).join("")}
  <button class="key fn" data-key="back" aria-label="⌫"><ha-icon icon="mdi:backspace-outline"></ha-icon></button>
  <button class="key" data-key="0">0</button>`;

// What the two keypads share: the code typed, the calls and their refusals, the clock. Each draws the rest its own way
// (`set hass`), and what a call changes when it starts and when it ends (`_drawCall`: _busy, _error).
const CODE_IDLE = 15000;
const PAD_STATES = ["pending", "triggered", "armed_home", "armed_night", "armed_away", "armed_vacation"];  // the keys always show
class VigieKeypad extends HTMLElement {
  static getStubConfig() {
    return { modes: [...MODES] };  // written, so the editor shows them
  }

  static getConfigForm() {
    return modesForm(MODES);
  }

  setConfig(config) {
    const modes = config.modes || MODES;
    if (!Array.isArray(modes) || modes.some((m) => !ARM_SERVICE[m])) {
      throw new Error(`vigie-alarm-keypad-card: modes must be among ${Object.keys(ARM_SERVICE).join(", ")}`);
    }
    this._config = { entity: ALARM, ...config, modes };
    this._code = "";
    this._error = "";
    this._busy = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
  }

  connectedCallback() {
    this._tick = setInterval(() => {
      this._expireCode();
      this._updateClock();
    }, 500);
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    this._code = "";
    this._updateDots();
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  _state() {
    const st = this._hass?.states?.[this._config.entity];
    const s = !st || st.state === "unavailable" || st.state === "unknown" ? "unavailable" : st.state;
    return { s, a: st?.attributes || {} };
  }

  // A refusal: said above the keys, or alone where the state shows none (arming, skipping the delay, a visit). That one
  // goes when the alarm changes state: it was about the state before.
  _refused(err) {
    this._error = failure(this._hass, err);
    this._errorIn = this._state().s;
    fire(this, "haptic", "failure");
  }

  _forgetRefusal(s) {
    if (this._error && !PAD_STATES.includes(this._errorIn) && s !== this._errorIn) this._error = "";
  }

  async _hazardSeen() {
    try {
      await this._hass.callService("button", "press", {}, { entity_id: HAZARD_SEEN });
      if (this._error) {
        this._error = "";
        this._drawCall();
      }
      return true;
    } catch (err) {
      this._refused(err);
      this._drawCall();
      return false;
    }
  }

  // The digits typed and left there: gone CODE_IDLE ms after the last key, and once disarmed. Else a stray digit would
  // spoil the next code (in a countdown), and a code typed without OK would disarm for whoever comes next.
  _clearCode() {
    if (!this._code) return;
    this._code = "";
    this._updateDots();
  }

  _expireCode() {
    if (this._code && Date.now() - this._typedAt >= CODE_IDLE) this._clearCode();
  }

  _updateClock() {
    const el = this.shadowRoot?.getElementById("time");
    if (!el || !this._hass) return;
    const { s, a } = this._state();
    const c = clockOf(lang(this._hass), s, a);
    el.textContent = c.end ? mmss(c.end - Date.now()) : "";
    const set = (id, v) => {
      const n = this.shadowRoot.getElementById(id);
      if (n && n.textContent !== v) n.textContent = v;
    };
    set("clabel", c.label);
    set("cbelow", c.below);
  }

  _updateDots() {
    const el = this.shadowRoot?.getElementById("dots");
    if (!el) return;
    const n = Math.max(4, this._code.length);
    el.innerHTML = Array.from({ length: n }, (_, i) => `<span class="${i < this._code.length ? "on" : ""}"></span>`).join("");
  }

  _showError() {
    const e = this.shadowRoot?.querySelector(".error");
    if (e) e.textContent = this._error;
    const pad = this.shadowRoot?.querySelector(".pad");
    if (pad) {
      pad.classList.remove("shake");
      if (this._error) {
        void pad.offsetWidth;  // restart the animation
        pad.classList.add("shake");
      }
    }
  }

  _key(k) {
    fire(this, "haptic", "light");
    this._expireCode();  // the tick may have slept (a tablet's screen off)
    this._typedAt = Date.now();
    if (k === "back") this._code = this._code.slice(0, -1);
    else if (k === "ok") return this._disarm();
    else if (this._code.length < 8) this._code += k;
    if (this._error) {
      this._error = "";
      this._showError();
    }
    this._updateDots();
  }

  async _call(service, data) {
    this._busy = true;
    this._error = "";
    this._drawCall();
    try {
      await this._hass.callService("alarm_control_panel", service, data, { entity_id: this._config.entity });
      fire(this, "haptic", "success");
      return true;
    } catch (err) {
      this._refused(err);
      return false;
    } finally {
      this._busy = false;
      this._drawCall();
    }
  }

  _arm(mode) {
    if (ARM_SERVICE[mode]) this._call(ARM_SERVICE[mode], {});
  }

  async _disarm() {
    if (!this._code) return;
    const code = this._code;
    this._code = "";
    this._updateDots();
    if (await this._call("alarm_disarm", { code })) this._cancelling = false;
  }
}

// The keypad, built from Bubble Card pieces when it is installed (otherwise VigiePlainKeypad): the header is a vigie-alarm-row-card (a
// bubble-card: the state, its tint, the delays' fill, the detail line), the mode and action buttons are
// Bubble buttons; the countdown and the keys, which Bubble has no card for, take its look (the theme's
// secondary background, 28 px radius, round keys on the card colour).
class VigieKeypadCard extends VigieKeypad {
  setConfig(config) {
    super.setConfig(config);
    this._layout = "";
    this._cancelling = false;
    this._plain?.setConfig(this._config);
    if (!customElements.get("bubble-card")) {
      customElements.whenDefined("bubble-card").then(() => {  // loaded after us: rebuild with it
        this._layout = "";
        if (this._hass) this.hass = this._hass;
      });
    }
  }

  set hass(hass) {
    this._hass = hass;
    if (!useBubble(this._config)) {  // its own design: the plain keypad, inside
      if (!this._plain) {
        this.shadowRoot.innerHTML = "<style>:host { display: block; }</style>";
        this._plain = document.createElement("vigie-alarm-keypad-plain");
        this._plain.setConfig(this._config);
        this.shadowRoot.append(this._plain);
        this._layout = "plain";
        this._header = null;
        this._buttons = [];
      }
      this._plain.hass = hass;
      return;
    }
    if (this._plain) {
      this._plain = null;
      this._layout = "";
    }
    const { s, a } = this._state();
    if (s !== "arming") this._cancelling = false;
    if (s === "disarmed") this._clearCode();
    this._forgetRefusal(s);
    // The layout (which pieces show) changes with the state; the rest updates in place.
    const layout = JSON.stringify([s, a.arm_mode, this._cancelling, lang(hass) === TEXT.fr, useBubble(this._config)]);
    if (layout !== this._layout) {
      this._layout = layout;
      this._build();
    }
    const hz = hazardsHtml(hass), box = this.shadowRoot?.getElementById?.("hazards");
    if (box && box.dataset.html !== hz) {
      box.dataset.html = box.innerHTML = hz;
      hazardsWire(box, () => this._hazardSeen());
    }
    if (this._header) this._header.hass = hass;
    for (const b of this._buttons || []) if (b.tagName === "BUBBLE-CARD") b.hass = hass;  // Bubble draws on hass
    this._updateClock();
  }

  _build() {
    const t = lang(this._hass);
    const { s, a } = this._state();
    const mode = a.arm_mode && ARM_SERVICE[a.arm_mode] ? a.arm_mode : null;
    const color = (s === "arming" && mode ? COLOR[mode] : COLOR[s]) || COLOR.unavailable;
    const pad = PAD_STATES.includes(s)
      || (s === "arming" && this._cancelling);
    const clock = s === "arming" || s === "pending" || s === "armed_custom_bypass";

    const root = this.shadowRoot;
    root.innerHTML = `
      <style>${BASE_CSS}${KEYPAD_CSS}${HAZARD_CSS}</style>
      <div class="wrap s-${esc(s)}" style="--c:${color}">
        <div id="hazards"></div>
        <div id="head"></div>
        ${clock ? `<div class="panel clock"><div class="crow"><span class="clabel" id="clabel"></span><span class="time" id="time"></span></div>
          <div class="cbelow" id="cbelow"></div></div>` : ""}
        <div class="grid" id="actions"></div>
        ${pad ? `<div class="panel pad">
          <div class="dots" id="dots" aria-label="${esc(t.code)}"></div>
          <div class="error" role="alert"></div>
          <div class="keys">
            ${KEYS}
            <button class="key ok" data-key="ok" aria-label="${esc(t.disarm)}"><ha-icon icon="mdi:lock-open-variant"></ha-icon></button>
          </div></div>` : `<div class="error lone" role="alert"></div>`}
      </div>`;

    // the header: the row card, without its buttons nor the delay (shown big below)
    this._header = document.createElement("vigie-alarm-row-card");
    this._header.setConfig({ entity: this._config.entity, tap: null, buttons: false, countdown: false, privacy: false, hazards: false, large: true,
      bubble: this._config.bubble });
    this._header.hass = this._hass;
    root.getElementById("head").append(this._header);

    // the buttons the state allows
    const actions = root.getElementById("actions");
    this._buttons = [];
    const bb = (name, icon, color, onClick, opts = {}) => bubbleButton(name, icon, color, onClick, { ...opts, bubble: this._config.bubble });
    const add = (cols, ...els) => {
      actions.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
      actions.append(...els);
      this._buttons.push(...els);
    };
    if (s === "disarmed") {
      add(1, ...this._config.modes.map((m) => bb(t[m], ICON[m], COLOR[m], () => this._arm(m))));
    } else if (s === "arming" && !this._cancelling) {
      add(2, bb(t.now_short, "mdi:fast-forward", color, () => this._arm(mode), { tint: true }),
        bb(t.cancel, "mdi:close", null, () => this._setCancelling(true)));
    } else if (s === "arming" && this._cancelling) {
      add(1, bb(t.back, "mdi:arrow-left", null, () => this._setCancelling(false)));
    } else if (s === "armed_custom_bypass" && mode) {
      add(1, bb(t.rearm, "mdi:shield-lock", color, () => this._arm(mode), { tint: true }));
    }
    if (!actions.children.length) actions.remove();
    for (const b of this._buttons) if (b.tagName === "BUBBLE-CARD") b.hass = this._hass;

    root.querySelectorAll("[data-key]").forEach((b) => b.addEventListener("click", () => this._key(b.dataset.key)));
    this._drawCall();
    this._updateDots();
    this._updateClock();
  }

  _setCancelling(on) {
    this._cancelling = on;
    this._code = "";
    this._layout = "";
    this.hass = this._hass;
  }

  _drawCall() {
    this._showError();
    this.shadowRoot?.querySelector(".wrap")?.classList.toggle("busy", this._busy);
  }
}

// Bubble Card's look for what it has no card for: the theme's secondary background, 28 px radius,
// round controls on the card colour, 13 px semibold text; 8 px between pieces, as between Bubble rows.
const KEYPAD_CSS = `
  .wrap { display: flex; flex-direction: column; gap: 8px; }
  #hazards:empty { display: none; }
  .wrap.busy .act, .wrap.busy .key.ok { opacity: 0.5; pointer-events: none; }
  .panel { border-radius: 28px; padding: 12px 18px;
    background: var(--bubble-button-main-background-color, var(--bubble-main-background-color, var(--secondary-background-color))); }
  .crow { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .clabel { font-size: 13px; font-weight: 600; }
  .time { font-size: 40px; line-height: 48px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--c); }
  .cbelow { text-align: right; font-size: 12px; opacity: 0.7; }
  .cbelow:empty { display: none; }
  .grid { display: grid; gap: 8px; }
  .bbtn { display: flex; align-items: center; gap: 10px; height: 56px; padding: 0 8px; border-radius: 28px; font-weight: 600; font-size: 13px;
    background: var(--secondary-background-color); color: var(--primary-text-color); }
  .bic { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; background: var(--card-background-color); --mdc-icon-size: 24px; }
  .bbtn:active, .key:active { transform: scale(0.96); }
  .pad { padding: 12px; }
  .dots { display: flex; justify-content: center; gap: 12px; height: 18px; align-items: center; margin-top: 4px; }
  .dots span { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--secondary-text-color); box-sizing: border-box; }
  .dots span.on { background: var(--primary-text-color); border-color: var(--primary-text-color); }
  .error { min-height: 18px; text-align: center; font-size: 12px; font-weight: 600; color: var(--error-color, #db4437); margin: 4px 0; }
  .error.lone { font-size: 14px; }
  .error.lone:empty { display: none; }
  .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; max-width: 320px; margin: 0 auto; }
  .key { height: 56px; border-radius: 28px; background: var(--bubble-sub-button-background-color, var(--card-background-color));
    color: var(--primary-text-color); font-size: 22px; font-weight: 600; display: grid; place-items: center; --mdc-icon-size: 24px; }
  .key.fn { background: transparent; color: var(--secondary-text-color); }
  .key.ok { background: var(--c); color: var(--text-primary-color, #fff); }
  .s-armed_night .key.ok, .s-armed_away .key.ok, .s-armed_vacation .key.ok, .s-armed_home .key.ok, .s-arming .key.ok, .s-disarmed .key.ok {
    background: var(--bubble-accent-color, var(--primary-color)); }
  .shake { animation: shake 0.35s; }
  @keyframes shake { 20%, 60% { transform: translateX(-8px); } 40%, 80% { transform: translateX(8px); } }
`;

// The keypad without Bubble Card (or with bubble: false): its own design, a classic card (the state's
// badge and title, the big mode buttons, pills, the keys). vigie-alarm-keypad-card draws one inside itself.
class VigiePlainKeypad extends VigieKeypad {
  setConfig(config) {
    super.setConfig(config);
    this._sig = "";
  }

  set hass(hass) {
    this._hass = hass;
    const st = hass.states[this._config.entity];
    if (st?.state === "disarmed") this._clearCode();
    this._forgetRefusal(this._state().s);
    const silent = hass.states[SILENT];
    const open = hass.states[CONTACTS]?.attributes?.labels || [];
    const sig = JSON.stringify([st?.state, st?.attributes, silent?.state, open, hazardsOn(hass), this._error, this._busy, lang(hass) === TEXT.fr]);
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }

  _render() {
    const t = lang(this._hass);
    const { s, a } = this._state();
    const color = COLOR[s] || COLOR.unavailable;
    const mode = a.arm_mode && ARM_SERVICE[a.arm_mode] ? a.arm_mode : null;
    const silent = this._hass.states[SILENT];
    const showPad = PAD_STATES.includes(s) || (s === "arming" && this._cancelling);

    let title = t[s] || s;
    let icon = ICON[s] || ICON.unavailable;
    if (s === "arming" && mode) {
      title = `${t.arming} · ${t[mode]}`;
      icon = ICON[mode];
    }
    const sub = "";

    const open = this._hass.states[CONTACTS]?.attributes?.labels || [];
    const bypassed = (a.bypassed_sensors || []).map((e) => contactName(this._hass, e));
    let note = "";
    if (s === "disarmed" && open.length) {
      note = `<div class="note warn"><ha-icon icon="mdi:door-open"></ha-icon><span>${esc(t.open_warn(open.length))} ${esc(open.join(", "))}</span></div>`;
    } else if (bypassed.length && s.startsWith("armed")) {
      note = `<div class="note"><ha-icon icon="mdi:shield-off-outline"></ha-icon><span>${esc(t.bypassed)} ${esc(bypassed.join(", "))}</span></div>`;
    }
    if (silent?.state === "on" && !silent.attributes?.visitor) {
      note += `<div class="note warn"><ha-icon icon="mdi:incognito"></ha-icon><span>${esc(t.silent)}</span></div>`;
    }

    // the clock: the exit delay, the entry countdown, a visit's end (clockOf)
    const clock = s === "arming" || s === "pending" || s === "armed_custom_bypass"
      ? `<div class="clock"><span class="muted" id="clabel"></span><span class="time" id="time"></span></div>
         <div class="muted cbelow" id="cbelow"></div>`
      : "";

    // actions
    let actions = "";
    if (s === "disarmed") {
      actions = `<div class="modes">${this._config.modes.map((m) => `
        <button class="mode" data-arm="${m}" style="--c:${COLOR[m]}" ${this._busy ? "disabled" : ""}>
          <ha-icon icon="${ICON[m]}"></ha-icon><span>${esc(t[m])}</span></button>`).join("")}</div>`;
    } else if (s === "arming" && !this._cancelling) {
      actions = `<div class="row">
        <button class="pill primary" data-arm="${mode || ""}" ${this._busy || !mode ? "disabled" : ""}><ha-icon icon="mdi:fast-forward"></ha-icon>${esc(t.now)}</button>
        <button class="pill" data-act="cancel"><ha-icon icon="mdi:close"></ha-icon>${esc(t.cancel)}</button></div>`;
    } else if (s === "armed_custom_bypass") {
      actions = `<div class="row"><button class="pill primary big" data-arm="${mode || ""}" ${this._busy || !mode ? "disabled" : ""}>
        <ha-icon icon="mdi:shield-lock"></ha-icon>${esc(t.rearm)}</button></div>
`;
    }

    const pad = showPad ? `
      <div class="pad ${this._error ? "shake" : ""}">
        <div class="dots" id="dots" aria-label="${esc(t.code)}"></div>
        <div class="error" role="alert">${esc(this._error)}</div>
        <div class="keys">
          ${KEYS}
          <button class="key fn ok" data-key="ok" aria-label="${esc(t.disarm)}" ${this._busy ? "disabled" : ""}><ha-icon icon="mdi:lock-open-variant"></ha-icon></button>
        </div>
        ${s === "arming" ? `<button class="pill back" data-act="back"><ha-icon icon="mdi:arrow-left"></ha-icon>${esc(t.back)}</button>` : ""}
      </div>` : `<div class="error lone" role="alert">${esc(this._error)}</div>`;

    this.shadowRoot.innerHTML = `
      <style>${BASE_CSS}${PLAIN_KEYPAD_CSS}${HAZARD_CSS}</style>
      <ha-card class="s-${esc(s)}" style="--c:${color}">
        ${hazardsHtml(this._hass)}
        <div class="head">
          <div class="badge"><ha-icon icon="${icon}"></ha-icon></div>
          <div class="titles">
            <div class="title">${esc(title)}</div>
            ${sub ? `<div class="sub muted">${esc(sub)}</div>` : ""}
          </div>
        </div>
        ${clock}${note}${actions}${pad}
      </ha-card>`;
    hazardsWire(this.shadowRoot, () => this._hazardSeen());
    this.shadowRoot.querySelectorAll("[data-arm]").forEach((b) => b.addEventListener("click", () => this._arm(b.dataset.arm)));
    this.shadowRoot.querySelectorAll("[data-key]").forEach((b) => b.addEventListener("click", () => this._key(b.dataset.key)));
    this.shadowRoot.querySelector("[data-act=cancel]")?.addEventListener("click", () => {
      this._cancelling = true;
      this._sig = "";
      this._render();
    });
    this.shadowRoot.querySelector("[data-act=back]")?.addEventListener("click", () => {
      this._cancelling = false;
      this._code = "";
      this._sig = "";
      this._render();
    });
    if (s !== "arming") this._cancelling = false;
    this._updateDots();
    this._updateClock();
  }

  _drawCall() {
    this._sig = "";
    this._render();
  }
}

const PLAIN_KEYPAD_CSS = `
  .head { display: flex; align-items: center; gap: 14px; }
  .badge { width: 52px; height: 52px; flex: 0 0 52px; border-radius: 50%; display: grid; place-items: center;
    background: color-mix(in srgb, var(--c) 22%, transparent); color: var(--c); --mdc-icon-size: 30px; }
  .title { font-size: 22px; font-weight: 700; line-height: 1.2; }
  .sub { font-size: 14px; margin-top: 2px; }
  .s-triggered .badge { animation: pulse 1s infinite; }
  .s-triggered, .s-pending { background: color-mix(in srgb, var(--c) 12%, var(--ha-card-background, var(--card-background-color))); }
  @keyframes pulse { 50% { background: var(--c); color: #fff; } }
  .clock { display: flex; align-items: baseline; justify-content: space-between; margin-top: 14px; }
  .cbelow { text-align: right; }
  .cbelow:empty { display: none; }
  .time { font-size: 40px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--c); }
  .note { display: flex; gap: 8px; align-items: flex-start; margin-top: 12px; font-size: 14px; padding: 8px 10px;
    border-radius: 12px; background: var(--secondary-background-color); --mdc-icon-size: 18px; }
  .note.warn { background: color-mix(in srgb, var(--warning-color, #ff9800) 16%, transparent); }
  .note.warn ha-icon { color: var(--warning-color, #ff9800); }
  .modes { display: grid; grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); gap: 10px; margin-top: 16px; }
  .mode { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 14px 6px; border-radius: 18px;
    background: color-mix(in srgb, var(--c) 16%, var(--secondary-background-color)); font-weight: 600; --mdc-icon-size: 28px; }
  .mode ha-icon { color: var(--c); }
  .mode:active, .key:active, .pill:active { transform: scale(0.96); }
  .row { display: flex; gap: 10px; margin-top: 16px; }
  .pill { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 12px 14px;
    border-radius: 999px; background: var(--secondary-background-color); font-weight: 600; --mdc-icon-size: 20px; }
  .pill.primary { background: var(--c); color: var(--text-primary-color, #fff); }
  .pill.big { padding: 16px; font-size: 17px; }
  .pill.back { margin-top: 10px; width: 100%; }
  .hint { text-align: center; font-size: 13px; margin-top: 6px; }
  button[disabled] { opacity: 0.5; pointer-events: none; }
  .pad { margin-top: 14px; }
  .dots { display: flex; justify-content: center; gap: 12px; height: 18px; align-items: center; }
  .dots span { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--secondary-text-color); box-sizing: border-box; }
  .dots span.on { background: var(--primary-text-color); border-color: var(--primary-text-color); }
  .error { min-height: 20px; text-align: center; font-size: 14px; color: var(--error-color, #db4437); margin: 4px 0; }
  .error.lone { margin-top: 12px; font-weight: 600; }
  .error.lone:empty { display: none; }
  .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; max-width: 320px; margin: 0 auto; }
  .key { height: 56px; border-radius: 18px; background: var(--secondary-background-color); font-size: 24px; font-weight: 500;
    display: grid; place-items: center; --mdc-icon-size: 24px; }
  .key.fn { background: transparent; color: var(--secondary-text-color); }
  .key.ok { background: var(--c); color: var(--text-primary-color, #fff); }
  .s-armed_night .key.ok, .s-armed_away .key.ok, .s-armed_vacation .key.ok, .s-armed_home .key.ok, .s-arming .key.ok { background: var(--primary-color); }
  .shake { animation: shake 0.35s; }
  @keyframes shake { 20%, 60% { transform: translateX(-8px); } 40%, 80% { transform: translateX(8px); } }
`;

// ---------------------------------------------------------------- sensors

// The contact's icon from its name in the configuration, in English or French (contacts often all report the `door` device class).
const contactIcon = (c, open) => {
  const n = c.name.toLowerCase();
  if (/fen[eê]tre|window|velux/.test(n)) return open ? "mdi:window-open-variant" : "mdi:window-closed-variant";
  if (/baie|slid|coulissante/.test(n)) return open ? "mdi:door-sliding-open" : "mdi:door-sliding";
  if (/garage/.test(n)) return open ? "mdi:garage-open-variant" : "mdi:garage-variant";
  return open ? "mdi:door-open" : "mdi:door-closed";
};

class VigieSensorsCard extends HTMLElement {
  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = { entity: CONTACTS, health: true, ...config };
    this._sig = "";
    this._rows = new Map();  // key -> {el, key (its config), text}: the Bubble rows, kept between renders
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    if (!customElements.get("bubble-card")) {
      customElements.whenDefined("bubble-card").then(() => {  // loaded after us: switch to it
        this._sig = "";
        if (this._hass) this.hass = this._hass;
      });
    }
  }

  connectedCallback() {
    this._tick = setInterval(() => this._patch(), 1000);
  }

  disconnectedCallback() {
    clearInterval(this._tick);
  }

  set hass(hass) {
    this._hass = hass;
    const src = hass.states[this._config.entity];
    const zones = src?.attributes?.zones || [];
    const ents = zones.flatMap((z) => z.contacts.map((c) => c.entity));
    const health = this._config.health ? this._healthIds(hass) : [];
    const sig = JSON.stringify([
      zones, ents.map((e) => hass.states[e]?.state), health.map((e) => [hass.states[e]?.state]),
      hass.states[LEVEL]?.attributes, hass.states[ALARM]?.attributes?.bypassed_sensors, hazardsOn(hass), lang(hass) === TEXT.fr,
    ]);
    if (sig !== this._sig) {
      this._sig = sig;
      if (useBubble(this._config)) this._renderBubble();
      else this._render();
    }
    for (const row of this._rows.values()) row.el.hass = hass;
    requestAnimationFrame(() => this._patch());
  }

  getCardSize() {
    return 2;
  }

  // The health: [{icon, text, ok, label}] (cameras, sirens, internet, sounds off) and the problems in words.
  _health() {
    const hass = this._hass;
    const t = lang(hass);
    const ids = this._healthIds(hass);
    const count = (kind) => {
      const list = ids.filter((e) => e.startsWith(`binary_sensor.vigie_${kind}_`));
      return [list.length - list.filter((e) => hass.states[e]?.state === "on").length, list.length];
    };
    const [camOk, camAll] = count("camera");
    const [sirOk, sirAll] = count("siren");
    const lvl = hass.states[LEVEL]?.attributes || {};
    const chips = [];
    const issues = [];
    if (camAll) chips.push({ icon: "mdi:cctv", text: `${camOk}/${camAll}`, ok: camOk === camAll });
    if (camOk < camAll) issues.push(t.cam_down(camAll - camOk));
    if (sirAll) chips.push({ icon: "mdi:bullhorn", text: `${sirOk}/${sirAll}`, ok: sirOk === sirAll });
    if (sirOk < sirAll) issues.push(t.siren_down(sirAll - sirOk));
    const net = lvl.internet_up !== false;
    chips.push({ icon: net ? "mdi:web" : "mdi:web-off", ok: net });
    if (!net) issues.push(lvl.online ? t.main_link_down : t.internet_down);
    if (lvl.sounds_on === false) {
      chips.push({ icon: "mdi:volume-off", ok: false });
      issues.push(t.muted);
    }
    return { chips, issues };
  }

  // One Bubble row per zone (its icon and name, a sub-button per contact) and one for the health. Each
  // row's config is rebuilt from the states; a row whose config is unchanged is left alone.
  _renderBubble() {
    const hass = this._hass;
    const t = lang(hass);
    const zones = hass.states[this._config.entity]?.attributes?.zones || [];
    const bypassed = new Set(hass.states[ALARM]?.attributes?.bypassed_sensors || []);
    const none = { action: "none" };
    const rows = [];
    const row = (key, name, icon, entity, sub, tint, text, warn, subStyles) => rows.push({ key, text, warn, config: {
      type: "custom:bubble-card", card_type: "button", button_type: "name", scrolling_effect: false, entity, name, icon, show_state: true,
      tap_action: none, hold_action: none, double_tap_action: none,
      button_action: { tap_action: none, hold_action: none, double_tap_action: none },
      sub_button: { main: sub, bottom: [] },
      styles: [
        tint ? `.bubble-button-background { background-color: ${tint} !important; opacity: 0.5 !important; }`
          : ".bubble-button-background { opacity: 0 !important; }",
        `.bubble-icon { color: ${tint || "var(--primary-text-color)"} !important; }`,
        // on the orange row, orange text can't be read: the row's tint says it, the text stays the text colour
        ".bubble-state.vigie-warn { color: var(--primary-text-color) !important; font-weight: 600; opacity: 1 !important; }",
      ".bubble-state { display: block !important; -webkit-line-clamp: unset !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; }",
        ...subStyles,
      ].join("\n"),
    } });
    for (const h of hazardsOn(hass)) row(`hazard:${h.key}`, h.name, hazardIcon(h), HAZARD + h.key, [], "var(--error-color, #db4437)", (h.labels || []).join(", "), true, []);
    for (const z of zones) {
      const opened = [];
      const mute = [];
      const subStyles = [];
      const sub = z.contacts.map((c, i) => {
        const state = hass.states[c.entity]?.state;
        const open = state === "on";
        const bad = silentState(state);
        if (open) opened.push(c.name);
        if (bad) mute.push(c.name);
        const sel = `.bubble-sub-button-${i + 1}`;
        if (open) subStyles.push(`${sel} { background-color: var(--warning-color, #ff9800) !important; color: #fff !important; }`);
        if (bad) subStyles.push(`${sel} { color: var(--error-color, #db4437) !important; }`);
        if (bypassed.has(c.entity)) subStyles.push(`${sel} { outline: 2px dashed var(--warning-color, #ff9800); outline-offset: -2px; }`);
        return { entity: c.entity, icon: bad ? "mdi:help-circle-outline" : contactIcon(c, open), show_background: true,
          state_background: false, show_state: false, show_name: false, tap_action: { action: "more-info" } };
      });
      const warn = opened.length > 0;
      row(`zone:${z.key}`, z.name, z.icon || "mdi:home", this._config.entity, sub,
        warn ? "var(--warning-color, #ff9800)" : null, [warn ? `${t.n_open(opened.length)} ${opened.join(", ")}` : "", mute.length ? `${t.no_answer} ${mute.join(", ")}` : ""].filter(Boolean).join(" · ") || t.all_closed,
        warn || mute.length > 0, subStyles);
    }
    if (this._config.health) {
      const { chips, issues } = this._health();
      const ko = issues.length > 0;
      row("health", t.system, "mdi:shield-check-outline", LEVEL,
        chips.map((c) => ({ icon: c.icon, name: c.text || "", show_name: !!c.text, show_background: true, tap_action: none })),
        ko ? "var(--error-color, #db4437)" : null, ko ? issues.join(" · ") : t.all_ok, false,
        chips.map((c, i) => (c.ok ? "" : `.bubble-sub-button-${i + 1} { color: var(--error-color, #db4437) !important; }`)));
    }

    // the rows, in order; new ones created, gone ones removed, changed ones reconfigured
    let wrap = this.shadowRoot.querySelector(".rows");
    if (!wrap) {
      this.shadowRoot.innerHTML = "<style>:host { display: block; } .rows { display: flex; flex-direction: column; gap: 8px; }</style><div class=\"rows\"></div>";
      wrap = this.shadowRoot.querySelector(".rows");
      this._rows = new Map();
    }
    const keep = new Set(rows.map((x) => x.key));
    for (const [k, v] of this._rows) if (!keep.has(k)) { v.el.remove(); this._rows.delete(k); }
    rows.forEach((x, i) => {
      let cur = this._rows.get(x.key);
      if (!cur) {
        cur = { el: document.createElement("bubble-card"), key: "" };
        this._rows.set(x.key, cur);
      }
      if (wrap.children[i] !== cur.el) wrap.insertBefore(cur.el, wrap.children[i] || null);
      const ck = JSON.stringify(x.config);
      if (ck !== cur.key) {
        cur.key = ck;
        cur.el.setConfig(x.config);
      }
      cur.text = x.text;
      cur.warn = x.warn;
    });
  }

  // Each row's detail line, written into its .bubble-state (Bubble leaves it alone until its entity changes).
  _patch() {
    for (const row of this._rows.values()) {
      const el = row.el.shadowRoot?.querySelector(".bubble-state");
      if (!el) continue;
      if (el.textContent !== row.text) el.textContent = row.text;
      el.classList.toggle("vigie-warn", !!row.warn);
    }
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  _healthIds(hass) {
    return Object.keys(hass.states).filter((e) => /^binary_sensor\.vigie_(camera|siren)_.+_unreachable$/.test(e));
  }

  // Without Bubble Card: one compact line of icons, then the health chips and a summary.
  _render() {
    this._rows = new Map();
    const hass = this._hass;
    const t = lang(hass);
    const zones = hass.states[this._config.entity]?.attributes?.zones || [];
    const bypassed = new Set(hass.states[ALARM]?.attributes?.bypassed_sensors || []);
    const opened = [];
    const groups = zones.map((z) => {
      const dots = z.contacts.map((c) => {
        const state = hass.states[c.entity]?.state;
        const open = state === "on";
        const bad = silentState(state);
        if (open) opened.push(c.name);
        const cls = ["c", open ? "open" : "", bad ? "bad" : "", bypassed.has(c.entity) ? "byp" : "", c.main ? "main" : ""].join(" ");
        const icon = bad ? "mdi:help-circle-outline" : contactIcon(c, open);
        return `<button class="${cls}" data-entity="${esc(c.entity)}" title="${esc(c.name)}"><ha-icon icon="${icon}"></ha-icon></button>`;
      }).join("");
      return `<div class="zone" title="${esc(z.name)}">${z.icon ? `<ha-icon class="zi" icon="${esc(z.icon)}"></ha-icon>` : ""}${dots}</div>`;
    }).join("");

    let health = "";
    if (this._config.health) {
      const ids = this._healthIds(hass);
      const chip = (icon, label, ok, text = "") =>
        `<span class="chip ${ok ? "" : "ko"}" title="${esc(label)}"><ha-icon icon="${icon}"></ha-icon>${esc(text)}</span>`;
      const count = (kind) => {
        const list = ids.filter((e) => e.startsWith(`binary_sensor.vigie_${kind}_`));
        const down = list.filter((e) => hass.states[e]?.state === "on").length;
        return [list.length - down, list.length];
      };
      const [camOk, camAll] = count("camera");
      const [sirOk, sirAll] = count("siren");
      const lvl = hass.states[LEVEL]?.attributes || {};
      health = `<div class="health">
        ${camAll ? chip("mdi:cctv", t.cameras, camOk === camAll, `${camOk}/${camAll}`) : ""}
        ${sirAll ? chip("mdi:bullhorn", t.sirens, sirOk === sirAll, `${sirOk}/${sirAll}`) : ""}
        ${lvl.internet_up === false ? chip("mdi:web-off", lvl.online ? t.main_link_down : t.internet_down, false) : chip("mdi:web", t.internet_up, true)}
        ${lvl.sounds_on === false ? chip("mdi:volume-off", t.muted, false) : ""}
      </div>`;
    }

    const mute = silentContacts(hass, this._config.entity);
    const warn = opened.length > 0 || mute.length > 0;
    const summary = !zones.length ? t.no_zones
      : [opened.length ? `${t.open} ${opened.join(", ")}` : "", mute.length ? `${t.no_answer} ${mute.join(", ")}` : ""].filter(Boolean).join(" · ") || t.all_closed;
    this.shadowRoot.innerHTML = `
      <style>${BASE_CSS}${SENSORS_CSS}${HAZARD_CSS}</style>
      <ha-card>
        ${hazardLines(hazardsOn(hass))}
        <div class="top"><div class="zones">${groups}</div>${health}</div>
        <div class="summary ${warn ? "warn" : "muted"}">
          <ha-icon icon="${warn ? "mdi:alert-circle-outline" : "mdi:check-circle-outline"}"></ha-icon><span>${esc(summary)}</span>
        </div>
      </ha-card>`;
    this.shadowRoot.querySelectorAll("[data-entity]").forEach((b) =>
      b.addEventListener("click", () => fire(this, "hass-more-info", { entityId: b.dataset.entity })));
  }
}

const SENSORS_CSS = `
  ha-card { padding: 12px 14px; }
  .top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 14px; }
  .zones { display: flex; flex-wrap: wrap; gap: 6px 14px; }
  .zone { display: flex; align-items: center; gap: 2px; }
  .zi { --mdc-icon-size: 18px; color: var(--secondary-text-color); margin-right: 4px; }
  .c { background: none; padding: 3px; border-radius: 8px; color: var(--secondary-text-color); opacity: 0.55;
    --mdc-icon-size: 20px; display: grid; place-items: center; }
  .c.main { --mdc-icon-size: 24px; }
  .c.open { opacity: 1; color: var(--warning-color, #ff9800); background: color-mix(in srgb, var(--warning-color, #ff9800) 18%, transparent); }
  .c.bad { opacity: 1; color: var(--error-color, #db4437); }
  .c.byp { opacity: 1; outline: 2px dashed var(--warning-color, #ff9800); outline-offset: -2px; }
  .health { display: flex; gap: 6px; }
  .chip { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 999px; font-size: 13px;
    background: var(--secondary-background-color); color: var(--secondary-text-color); --mdc-icon-size: 16px; }
  .chip.ko { color: var(--error-color, #db4437); background: color-mix(in srgb, var(--error-color, #db4437) 14%, transparent); }
  .summary { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 14px; --mdc-icon-size: 18px; }
  .summary.warn { color: var(--warning-color, #ff9800); font-weight: 600; }
`;

// ---------------------------------------------------------------- row

// One line, a Bubble Card button: the state (tinted; the delays fill the line), one line of detail, and
// only the buttons the state allows. Disarmed: the arm modes and camera privacy; arming: skip the delay; a
// visit: arm again; armed, the countdown, the alarm: none, a tap opens `tap` (the pop-up with the keypad).
// Hold: the alarm's more-info.
//
// With Bubble Card installed, the line *is* a <bubble-card> (a button config built from the state), so it
// looks and behaves like the dashboard's other Bubble rows; the detail line and the fill are written into
// it (.bubble-state, .bubble-button-background), which Bubble leaves alone until its config changes.
// Without Bubble Card, it draws a lookalike itself (ROW_CSS).
//
//   type: custom:vigie-alarm-row-card
//   entity: alarm_control_panel.vigie   # optional (default)
//   modes: [armed_night, armed_away]    # optional: the arm buttons while disarmed
//   privacy: switch.vigie_privacy       # optional (default; false: no button)
//   tap: "#alarme"                      # optional: where a tap goes (a hash opens a Bubble Card pop-up; null: none)
//   buttons: false                      # optional: no buttons (the keypad card's header)
//   countdown: false                    # optional: no delay in the detail line (the keypad card shows it big)
//   hazards: false                      # optional: no fire or leak on the line (the keypad card has them above it)
//   large: true                         # optional: a taller line with a bigger title (a panel's header)
class VigieRowCard extends HTMLElement {
  static getStubConfig() {
    return { modes: [...ROW_MODES] };  // written, so the editor shows them
  }

  static getConfigForm() {
    return modesForm(ROW_MODES);
  }

  setConfig(config) {
    const modes = config.modes || ROW_MODES;
    if (!Array.isArray(modes) || modes.some((m) => !ARM_SERVICE[m])) {
      throw new Error(`vigie-alarm-row-card: modes must be among ${Object.keys(ARM_SERVICE).join(", ")}`);
    }
    this._config = { entity: ALARM, privacy: "switch.vigie_privacy", tap: "#alarme", ...config, modes };
    this._sig = "";
    this._key = "";
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    if (!customElements.get("bubble-card")) {
      customElements.whenDefined("bubble-card").then(() => {  // loaded after us: switch to it
        this._sig = "";
        if (this._hass) this.hass = this._hass;
      });
    }
  }

  set hass(hass) {
    this._hass = hass;
    const st = hass.states[this._config.entity];
    const sig = JSON.stringify([st?.state, st?.attributes, hass.states[CONTACTS]?.attributes?.labels,
      hass.states[SILENT]?.state, hass.states[SILENT]?.attributes?.visitor, hass.states[this._config.privacy]?.state, hass.states["binary_sensor.vigie_sirens"]?.state,
      silentContacts(hass), this._hazards(hass), lang(hass) === TEXT.fr]);
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    } else if (this._bubble) {
      this._bubble.hass = hass;
    }
  }

  connectedCallback() {
    this._tick = setInterval(() => this._update(), 500);
  }

  disconnectedCallback() {
    clearInterval(this._tick);
  }

  getCardSize() {
    return 1;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 1, min_rows: 1 };
  }

  _state() {
    const st = this._hass?.states[this._config.entity];
    const s = !st || st.state === "unavailable" || st.state === "unknown" ? "unavailable" : st.state;
    return { s, a: st?.attributes || {} };
  }

  _hazards(hass) {
    return this._config.hazards === false ? [] : hazardsOn(hass);
  }

  // What the line shows, whoever draws it: {s, title, icon, color, fill, hazard, buttons: [{icon, label, arm | privacy, on}]}.
  _model() {
    const t = lang(this._hass);
    const { s, a } = this._state();
    const mode = a.arm_mode && ARM_SERVICE[a.arm_mode] ? a.arm_mode : null;
    const m = { s, title: t[s] || s, icon: ICON[s] || ICON.unavailable, color: COLOR[s] || COLOR.unavailable,
      fill: s === "arming" || s === "pending", buttons: [] };
    if (s === "arming" && mode) {
      Object.assign(m, { title: `${t.arming} · ${t[mode]}`, icon: ICON[mode], color: COLOR[mode] });
    }
    const hz = this._hazards(this._hass);
    if (hz.length && !["arming", "pending", "triggered"].includes(s)) {  // a fire, a leak: its icon, in red
      Object.assign(m, { hazard: true, icon: hazardIcon(hz[0]), color: "var(--error-color, #db4437)" });
    }
    if (this._config.buttons === false) {
      m.buttons = [];
    } else if (s === "disarmed") {
      m.buttons = this._config.modes.map((x) => ({ icon: ICON[x], title: t[x], arm: x }));
      const priv = this._config.privacy && this._hass.states[this._config.privacy];
      if (priv) m.buttons.push({ icon: "mdi:eye-off", title: t.privacy, privacy: true, on: priv.state === "on" });
    } else if (s === "arming" && mode) {
      m.buttons = [{ icon: "mdi:fast-forward", label: t.now_short, arm: mode }];
    } else if (s === "armed_custom_bypass" && mode) {
      m.buttons = [{ icon: "mdi:shield-lock", label: t.rearm_short, arm: mode }];
    }
    return m;
  }

  // The detail line ({text, html, warn}) and the fill (0..1, or null).
  _detail() {
    const hass = this._hass;
    const t = lang(hass);
    const { s, a } = this._state();
    const open = hass.states[CONTACTS]?.attributes?.labels || [];
    const openText = `${t.n_open(open.length)} ${open.join(", ")}`;
    let parts = [];  // [text, bold?]
    let warn = false;
    if (s === "disarmed") {
      const mute = silentContacts(hass);
      warn = open.length > 0 || mute.length > 0;
      parts = [[[open.length ? openText : "", mute.length ? `${t.no_answer} ${mute.join(", ")}` : ""].filter(Boolean).join(" · ") || t.all_closed]];
    } else if ((s === "arming" || s === "pending" || s === "armed_custom_bypass") && this._config.countdown === false) {
      parts = [];
    } else if (s === "arming" || s === "pending" || s === "armed_custom_bypass") {
      const c = clockOf(t, s, a);
      const label = (s === "armed_custom_bypass" && !c.end ? t.visit_open : c.label).toLowerCase();
      parts = [[`${label} `], [c.end ? mmss(c.end - Date.now()) : "", true], [c.below ? ` · ${c.below}` : ""]];
    } else if (s === "triggered") {
      const sirens = hass.states["binary_sensor.vigie_sirens"]?.state === "on";
      parts = [[[sirens ? t.sirens_on : "", open.length ? openText : ""].filter(Boolean).join(" · ")]];
    } else {
      const bypassed = (a.bypassed_sensors || []).map((e) => contactName(hass, e));
      if (bypassed.length) parts = [[`${t.n_bypassed(bypassed.length)} ${bypassed.join(", ")}`]];
    }
    const silent = hass.states[SILENT];
    if (silent?.state === "on" && !silent.attributes?.visitor) parts.push([`${parts.length ? " · " : ""}${t.silent}`]);
    const hz = this._hazards(hass).map((h) => [h.name, ...(h.labels?.length ? [h.labels.join(", ")] : [])].join(": ")).join(", ");
    if (hz) {  // first: the line may be cut
      parts = [[hz], [parts.some(([x]) => x) ? " · " : ""], ...parts];
      warn = true;
    }
    const end = toMs(a.expires_at);
    const total = Number(a.delay) * 1000;
    const fill = (s === "arming" || s === "pending") && end && total > 0
      ? Math.min(1, Math.max(0, 1 - (end - Date.now()) / total)) : null;
    return { text: parts.map((p) => p[0]).join("").trim(), html: parts.map(([x, b]) => (b ? `<b>${esc(x)}</b>` : esc(x))).join(""), warn, fill };
  }

  _render() {
    if (useBubble(this._config)) this._renderBubble(this._model());
    else this._renderOwn(this._model());
    this._update();
  }

  _renderBubble(m) {
    const E = this._config.entity;
    const go = this._config.tap ? { action: "navigate", navigation_path: this._config.tap } : { action: "none" };
    const sub = m.buttons.map((b) => b.privacy
      ? { entity: this._config.privacy, icon: b.icon, show_background: true, state_background: true, tap_action: { action: "toggle" } }
      : { icon: b.icon, name: b.label || b.title, show_name: !!b.label, show_background: true,
          tap_action: { action: "perform-action", perform_action: `alarm_control_panel.${ARM_SERVICE[b.arm]}`, target: { entity_id: E } } });
    const tinted = m.hazard || (m.s !== "disarmed" && m.s !== "unavailable");
    const styles = [
      tinted ? `.bubble-button-background { background-color: ${m.color} !important; opacity: 0.5 !important; }
        .bubble-icon { color: ${m.color} !important; }` : "",
      m.fill ? ".bubble-button-background { width: 0; transition: width 0.5s linear; }" : "",
      m.s === "triggered" ? `.bubble-icon-container { animation: vigie-pulse 1s infinite; }
        @keyframes vigie-pulse { 50% { box-shadow: 0 0 0 5px ${m.color}; } }` : "",
      `.bubble-state.vigie-warn { color: ${m.hazard ? "var(--primary-text-color)" : "var(--warning-color, #ff9800)"} !important; opacity: 1 !important; }`,
      ".bubble-state { display: block !important; -webkit-line-clamp: unset !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; }",
      this._config.large ? `.bubble-button-card-container { height: 72px !important; border-radius: 36px !important; }
        .bubble-icon-container { width: 56px !important; height: 56px !important; min-width: 56px !important; }
        .bubble-icon { --mdc-icon-size: 30px !important; }
        .bubble-name { font-size: 20px !important; font-weight: 700 !important; line-height: 26px !important; }
        .bubble-state { font-size: 14px !important; line-height: 20px !important; }` : "",
    ].join("\n");
    const config = {
      type: "custom:bubble-card", card_type: "button", button_type: "name", scrolling_effect: false, entity: E, name: m.title, icon: m.icon,
      show_state: true, show_icon: true, tap_action: go, hold_action: { action: "more-info" },
      button_action: { tap_action: go, hold_action: { action: "more-info" } },
      sub_button: { main: sub, bottom: [] }, styles,
    };
    const key = JSON.stringify(config);
    if (!this._bubble || key !== this._key) {
      // A new element at each change of config: Bubble Card's setConfig keeps the previous sub-buttons (and
      // their actions) when the list changes, so after arming the stale "away" stayed and "skip" armed night.
      this._key = key;
      this.shadowRoot.innerHTML = "<style>:host { display: block; }</style>";
      this._bubble = document.createElement("bubble-card");
      this._bubble.setConfig(config);
      this.shadowRoot.append(this._bubble);
    }
    this._bubble.hass = this._hass;
    requestAnimationFrame(() => this._update());
  }

  _renderOwn(m) {
    this._bubble = null;
    this._key = "";
    const t = lang(this._hass);
    const btns = m.buttons.map((b) => b.label
      ? `<button class="p" data-arm="${b.arm}"><ha-icon icon="${b.icon}"></ha-icon>${esc(b.label)}</button>`
      : b.privacy
        ? `<button class="b ${b.on ? "on" : "off"}" data-privacy title="${esc(t.privacy)}"><ha-icon icon="${b.icon}"></ha-icon></button>`
        : `<button class="b" data-arm="${b.arm}" title="${esc(b.title)}" style="--bc:${COLOR[b.arm]}"><ha-icon icon="${b.icon}"></ha-icon></button>`).join("");
    this.shadowRoot.innerHTML = `
      <style>${BASE_CSS}${ROW_CSS}</style>
      <ha-card class="s-${esc(m.s)}${this._config.large ? " large" : ""}${m.hazard ? " hz" : ""}" style="--c:${m.color}"><div class="row">
        <div class="${m.fill ? "fill" : "tint"}" id="fill"></div>
        <div class="main" id="main">
          <div class="ic"><ha-icon icon="${m.icon}"></ha-icon></div>
          <div class="txt"><div class="n">${esc(m.title)}</div><div class="s" id="sub"></div></div>
        </div>
        <div class="btns">${btns}</div>
      </div></ha-card>`;
    const root = this.shadowRoot;
    root.querySelectorAll("[data-arm]").forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      fire(this, "haptic", "light");
      this._call("alarm_control_panel", ARM_SERVICE[b.dataset.arm], {}, this._config.entity);
    }));
    root.querySelector("[data-privacy]")?.addEventListener("click", (e) => {
      e.stopPropagation();
      fire(this, "haptic", "light");
      this._call("switch", "toggle", {}, this._config.privacy);
    });
    const main = root.getElementById("main");
    let held = false;
    let timer;
    main.addEventListener("pointerdown", () => {
      held = false;
      timer = setTimeout(() => {
        held = true;
        fire(this, "hass-more-info", { entityId: this._config.entity });
      }, 500);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => main.addEventListener(ev, () => clearTimeout(timer)));
    main.addEventListener("click", () => {
      if (held || !this._config.tap) return;
      const to = this._config.tap.startsWith("#") ? `${location.pathname}${location.search}${this._config.tap}` : this._config.tap;
      history.pushState(null, "", to);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    });
  }

  async _call(domain, service, data, entity) {
    try {
      await this._hass.callService(domain, service, data, { entity_id: entity });
    } catch (err) {
      fire(this, "hass-notification", { message: failure(this._hass, err) });
    }
  }

  // The detail line and the fill: every half second (the delays move), and after each render.
  _update() {
    if (!this._hass) return;
    const d = this._detail();
    if (this._bubble) {
      const r = this._bubble.shadowRoot;
      const sub = r?.querySelector(".bubble-state");
      if (sub) {
        if (sub.textContent !== d.text) sub.textContent = d.text;
        sub.classList.toggle("vigie-warn", d.warn);
      }
      const bg = r?.querySelector(".bubble-button-background");
      if (bg) bg.style.width = d.fill == null ? "" : `${(d.fill * 100).toFixed(1)}%`;
      return;
    }
    const root = this.shadowRoot;
    const sub = root?.getElementById("sub");
    if (!sub) return;
    if (sub.innerHTML !== d.html) sub.innerHTML = d.html;
    sub.classList.toggle("warn", d.warn);
    const fill = root.getElementById("fill");
    if (fill && fill.classList.contains("fill")) fill.style.width = `${((d.fill || 0) * 100).toFixed(1)}%`;
  }
}

// Without Bubble Card (or with bubble: false): the row's own design.
const ROW_CSS = `
  ha-card { padding: 0; height: 56px; border-radius: var(--ha-card-border-radius, 32px); overflow: hidden; }
  .row { position: relative; display: flex; align-items: center; gap: 8px; height: 56px; padding: 0 8px; box-sizing: border-box; }
  .tint, .fill { position: absolute; left: 0; top: 0; bottom: 0; background: var(--c); pointer-events: none; }
  .tint { right: 0; opacity: 0.18; }
  .s-disarmed .tint, .s-unavailable .tint { opacity: 0; }
  .fill { width: 0; opacity: 0.3; transition: width 0.5s linear; }
  .main { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; height: 100%;
    cursor: pointer; -webkit-tap-highlight-color: transparent; user-select: none; }
  .ic { width: 40px; height: 40px; flex: 0 0 40px; border-radius: 50%; display: grid; place-items: center;
    background: color-mix(in srgb, var(--c) 30%, transparent); color: var(--c); --mdc-icon-size: 22px; }
  .s-disarmed .ic { color: var(--secondary-text-color); background: var(--secondary-background-color); }
  .hz .tint { opacity: 0.18; }
  .hz .ic { color: var(--c); background: color-mix(in srgb, var(--c) 30%, transparent); }
  .s-triggered .ic { animation: pulse 1s infinite; }
  @keyframes pulse { 50% { background: var(--c); color: #fff; } }
  .txt { min-width: 0; }
  .n { font-weight: 600; font-size: 14px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .s { font-size: 12px; line-height: 1.3; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .s:empty { display: none; }
  .s b { color: var(--c); font-variant-numeric: tabular-nums; }
  .s.warn { color: var(--warning-color, #ff9800); }
  .hz .s.warn { color: var(--c); font-weight: 600; }
  .btns { position: relative; display: flex; gap: 6px; flex: 0 0 auto; }
  .b { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: var(--secondary-background-color);
    --mdc-icon-size: 20px; }
  .b[data-arm] ha-icon { color: var(--bc); }
  .b.off { color: var(--secondary-text-color); opacity: 0.6; }
  .b.on { background: var(--primary-color); color: var(--text-primary-color, #fff); }
  .p { height: 40px; padding: 0 14px; border-radius: 20px; display: flex; align-items: center; gap: 6px; background: var(--c);
    color: var(--text-primary-color, #fff); font-weight: 600; font-size: 13px; --mdc-icon-size: 18px; white-space: nowrap; }
  .b:active, .p:active { transform: scale(0.94); }  ha-card.large, ha-card.large .row { height: 72px; }
  .large .ic { width: 52px; height: 52px; flex-basis: 52px; --mdc-icon-size: 28px; }
  .large .n { font-size: 20px; font-weight: 700; line-height: 1.2; }
  .large .s { font-size: 14px; }
`;

if (!customElements.get("vigie-alarm-keypad-plain")) customElements.define("vigie-alarm-keypad-plain", VigiePlainKeypad);
if (!customElements.get("vigie-alarm-keypad-card")) customElements.define("vigie-alarm-keypad-card", VigieKeypadCard);
if (!customElements.get("vigie-alarm-row-card")) customElements.define("vigie-alarm-row-card", VigieRowCard);
if (!customElements.get("vigie-alarm-sensors-card")) customElements.define("vigie-alarm-sensors-card", VigieSensorsCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "vigie-alarm-keypad-card")) {
  window.customCards.push(
    { type: "vigie-alarm-keypad-card", name: "Vigie keypad", description: "Arm, disarm, visits and delays, Vigie's way." },
    { type: "vigie-alarm-sensors-card", name: "Vigie sensors", description: "Doors, windows and Vigie's health in one line." },
    { type: "vigie-alarm-row-card", name: "Vigie row", description: "The alarm in one line: state, delays, the buttons the state allows." },
  );
}
