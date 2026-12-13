// A fake Home Assistant for the Vigie panel: what the panel's iframe takes from its parent (window.hassConnection and
// <home-assistant>.hass), answered from the demo's data (generate.py: a week of the demo house). Reads replay it;
// writes (settings, actions) change only this page's memory, until it is reloaded.
/* global DEMO */
(function () {
  const D = DEMO;  // the moment's data (generate.py)
  const now = () => Date.now() / 1000;  // the demo's clock (clock.js)
  const CAPTURE_WINDOW = 900;  // const.py: s each side of a moment, for vigie/capture_images
  const LOG = new URLSearchParams(location.search).has("log");
  const toast = (msg) => { const el = document.getElementById("demo-toast"); if (!el) return; el.textContent = msg; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 2500); };

  // Each zone's every event (the cameras' and the zones without a camera), sorted: generate.py gives them all.
  const allHistory = {};
  for (const c of [...D.state.cameras, ...D.state.zones]) allHistory[c.room] = [...c.history].sort((a, b) => (a.t || 0) - (b.t || 0));

  // panel.py's _history: the last `count` events, plus every one between cutoff and until
  function history(room, count, cutoff, until) {
    const both = allHistory[room] || [], hi = until == null ? Infinity : until;
    const first = count > 0 ? Math.max(0, both.length - count) : both.length;
    return both.filter((e, i) => i >= first || (cutoff <= (e.t || 0) && (e.t || 0) <= hi));
  }

  const settings = { sounds_on: D.state.sounds_on, camera_loud: D.state.camera_loud, quiet: { ...D.state.quiet } };
  let config = D.config;

  function state(msg) {
    const browse = new Set(msg.browse || []), count = msg.history ?? 25;
    const cutoff = msg.since != null ? msg.since : now() - (msg.hours || D.state.config.timeline_hours) * 3600;
    const hist = (room) => history(room, Math.max(count, browse.has(room) ? 3000 : 0), cutoff, msg.until);
    const sid = msg.session_id;
    return {
      ...D.state, ...settings,
      cameras: D.state.cameras.map((c) => ({ ...c, history: hist(c.room) })),
      zones: D.state.zones.map((z) => ({ ...z, history: hist(z.room) })),
      session_detail: sid ? (D.sessions[sid] || null) : null,
    };
  }

  // The pictures: D.pool[room]["HH"] = the camera's blurred pictures of that hour of the day (house/pictures/).
  const hh = (t) => String(new Date(t * 1000).getHours()).padStart(2, "0");
  const poolAt = (room, t, i) => { const p = D.pool[room]?.[hh(t)] || []; return p.length ? p[i % p.length] : null; };
  const file = (p) => p.replace(/^\/media\//, "media/");  // as auth/sign_path answers
  // A camera unplugged (D.offline[room] = [[from, until or null]]): no capture or live picture then.
  const offline = (room, t) => (D.offline?.[room] || []).some(([a, b]) => a <= t && (b == null || t < b));
  // A capture image every CAPTURE_EVERY s since the week's start: each quarter hour shows one pool picture.
  const CAPTURE_EVERY = 10;
  const captureAt = (room, t) => ({ t, path: poolAt(room, t, Math.floor(new Date(t * 1000).getMinutes() / 15)),
    hd: Math.round(t / CAPTURE_EVERY) % 3 === 0 });
  // Live: the pictures of the moment's hour in turn (else the panel dims a camera whose pushes stop).
  const liveHour = D.now;
  const live = Object.keys(D.pool).map((room) => ({ room }));
  function liveNow(room) {
    if (offline(room, now())) return null;
    const p = poolAt(room, liveHour, Math.floor(now() / 10));
    return p ? { kind: "hd", t: now(), url: `${file(p)}?t=${Math.floor(now() / 10)}` } : null;
  }

  function historyDuring(msg) {
    const t0 = Date.parse(msg.start_time) / 1000, t1 = msg.end_time ? Date.parse(msg.end_time) / 1000 : Infinity, out = {};
    for (const e of msg.entity_ids || []) {
      const rows = D.history[e] || [];
      let before = null;
      const inside = [];
      for (const r of rows) { if (r.lu < t0) before = r; else if (r.lu <= t1) inside.push(r); }
      out[e] = before ? [{ ...before, lu: t0 }, ...inside] : inside;
    }
    return out;
  }

  function configSave(msg) {
    const changed = msg.changes ? Object.keys(msg.changes) : ["(yaml)"];
    config = { ...config, values: { ...config.values, ...(msg.changes || {}) }, ...(msg.yaml ? { yaml: msg.yaml } : {}),
      status: { ...config.status, revision: (config.status?.revision || 0) + 1 } };
    toast("Demo: settings kept in this page only");
    return { ...config, changed, applied: changed, restart: [] };
  }

  const handlers = {
    "vigie/state": state,
    "vigie/config": () => config,
    "vigie/config_check": (m) => ({ changed: m.changes ? Object.keys(m.changes) : [], applied: m.changes ? Object.keys(m.changes) : [], restart: [] }),
    "vigie/config_save": configSave,
    "vigie/setup": () => D.setup,
    "vigie/llm_calls": (m) => {
      let calls = D.llm_calls.calls;
      if (m.ids) { const w = new Set(m.ids); calls = calls.filter((c) => w.has(c.id)); } else calls = calls.slice(-(m.limit || 60));
      const prompts = {};
      for (const c of calls) if (c.prompt) prompts[c.prompt] = D.llm_calls.prompts[c.prompt] || "";
      return { calls, prompts };
    },
    "vigie/capture_images": (m) => {
      const lo = Math.max(m.at - CAPTURE_WINDOW, D.since), hi = Math.min(m.at + CAPTURE_WINDOW, now()), images = [];
      if (D.pool[m.room]) for (let t = Math.ceil(lo / CAPTURE_EVERY) * CAPTURE_EVERY; t <= hi; t += CAPTURE_EVERY) if (!offline(m.room, t)) images.push(captureAt(m.room, t));
      return { images, since: m.at - CAPTURE_WINDOW, until: m.at + CAPTURE_WINDOW };
    },
    "vigie/image": (m) => liveNow(m.room, m.want),
    "vigie/set_flag": (m) => { settings[m.flag === "sounds" ? "sounds_on" : "camera_loud"] = m.on; return settings; },
    "vigie/set_quiet": (m) => {
      settings.quiet = { mode: m.mode, until: m.mode !== "off" && m.minutes ? now() + m.minutes * 60 : null };
      return settings;
    },
    "auth/sign_path": (m) => ({ path: m.path.replace(/^\/media\/media\//, "media/") }),  // the files sit beside the page
    "history/history_during_period": historyDuring,
    "config/area_registry/list": () => D.areas,
    "config/device_registry/list": () => D.devices,
    "config/entity_registry/list_for_display": () => D.entities_display,
    "config/entity_registry/get": () => { throw { code: "demo", message: "not in the demo" }; },
    "call_service": (m) => { toast(`Demo: ${m.domain}.${m.service} isn't run`); return { context: {} }; },
  };

  const conn = {
    async sendMessagePromise(msg) {
      const h = handlers[msg.type];
      if (LOG) console.log("[fake HA]", msg.type, msg);
      if (!h) { console.warn("[fake HA] no answer for", msg.type, msg); throw { code: "unknown_command", message: `demo: ${msg.type}` }; }
      return structuredClone(await h(msg));
    },
    async subscribeMessage(cb, msg) {
      if (msg.type !== "vigie/live/subscribe") { console.warn("[fake HA] no subscription", msg.type); return () => {}; }
      const push = () => { for (const e of live) { const l = liveNow(e.room); if (l) cb({ room: e.room, ...l }); } };
      setTimeout(push, 0);
      const timer = setInterval(push, 10000);
      return async () => clearInterval(timer);
    },
    async subscribeEvents() { return async () => {}; },  // no vigie_event: the panel's 3 s poll is enough
  };
  window.hassConnection = Promise.resolve({ conn });

  // <home-assistant>.hass: the states (entity names, the settings' pickers)
  const states = {};
  for (const s of D.states) states[s.entity_id] = s;
  const ha = document.querySelector("home-assistant") || document.body.appendChild(document.createElement("home-assistant"));
  ha.hass = { states, user: { is_admin: true, name: "Demo" }, language: "en", locale: { language: "en" } };
  ha.addEventListener("hass-more-info", (ev) => toast(`Demo: ${ev.detail?.entityId} (no Home Assistant here)`));
})();
