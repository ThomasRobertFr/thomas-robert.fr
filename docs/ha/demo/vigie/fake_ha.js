// A fake Home Assistant for the Vigie panel: what the panel's iframe takes from its parent (window.hassConnection and
// <home-assistant>.hass), answered from the demo's data (generate.py: a week of the demo house). Reads replay it;
// writes (settings, actions) change only this page's memory, until it is reloaded.
/* global DEMO */
(function () {
  let ha = null;  // <home-assistant>, made last
  const D = DEMO;  // the moment's data (generate.py)
  const now = () => Date.now() / 1000;  // the demo's clock (clock.js)
  const CAPTURE_WINDOW = 900;  // const.py: s each side of a moment, for vigie_alarm/capture_images
  const LOG = new URLSearchParams(location.search).has("log");
  const toast = (msg) => { const el = document.getElementById("demo-toast"); if (!el) return; el.textContent = msg; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 2500); };

  // Each zone's every event (the cameras' and the zones without a camera), sorted: generate.py gives them all.
  const allHistory = {};
  for (const c of [...D.state.cameras, ...D.state.zones]) allHistory[c.room] = [...c.history].sort((a, b) => (a.t || 0) - (b.t || 0));

  // panel.py's _history: the last `count` events, plus every one between cutoff and until
  function history(room, count, cutoff, until) {
    const both = allHistory[room] || [], hi = until == null ? Infinity : until;
    const first = count > 0 ? Math.max(0, both.length - count) : both.length;
    return both.filter((e, i) => i >= first || (cutoff <= Math.max(e.t || 0, e.clip?.[1] || 0) && (e.t || 0) <= hi));
  }

  const settings = { test_mode: { ...D.state.test_mode }, quiet: { ...D.state.quiet } };
  let config = D.config;

  // ?cameras=7 (up to 12), Vigie tools only: the Monitoring tab of a bigger house. The kitchen's and the garden's cameras
  // again, under other names, their history shifted; the doorbell's signal is weak.
  const MORE = ["Bedroom", "Office", "Entrance", "Doorbell", "Garage", "Attic", "Terrace", "Cellar", "Workshop"]
    .slice(0, location.search.includes("view=tools") ? Math.max(0, (+new URLSearchParams(location.search).get("cameras") || 0) - D.state.cameras.length) : 0)
    .map((name, k) => ({ name, key: `demo_${name.toLowerCase()}`, src: ["kitchen", "garden"][k % 2], shift: (k + 1) * 7, weak: name === "Doorbell" }));
  function moreHealth(r) {
    const weak = (m, b) => b && m.weak ? { ...b, r: { "-82": b.n || 1 } } : b;
    for (const m of MORE) {
      const bins = r.rooms[m.src] || [];
      r.rooms[m.key] = bins.map((_, i) => weak(m, bins[(i + m.shift) % bins.length]));
      r.total[m.key] = weak(m, r.total[m.src]);
    }
    return r;
  }
  function moreCameras(s) {
    return { ...s, zone_info: [...s.zone_info, ...MORE.map((m) => ({ key: m.key, name: m.name }))],
      cameras: [...s.cameras, ...MORE.map((m) => ({ ...s.cameras.find((c) => c.room === m.src), room: m.key, ...(m.weak ? { signal: { state: "-82" } } : {}) }))] };
  }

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
    const changed = msg.changes ? [...Object.keys(msg.changes), ...Object.keys(msg.parts || {})] : ["(yaml)"];
    Object.assign(D.config_parts, msg.parts);
    const here = Object.entries(msg.changes || {}), section = (p) => !config.schema.some((n) => n.path === p && n.kind !== "section");
    const on = here.filter(([p, v]) => v && typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length && section(p)).map(([p]) => p);
    const present = [...new Set([...(config.present || []).filter((p) => msg.changes?.[p] !== null), ...on])];
    config = { ...config, present, values: { ...config.values, ...(msg.changes || {}) }, ...(msg.yaml ? { yaml: msg.yaml } : {}),
      status: { ...config.status, revision: (config.status?.revision || 0) + 1, pending: [...new Set([...(config.status?.pending || []), ...changed])] } };
    toast("Demo: settings kept in this page only");
    return { ...config, changed };
  }

  // vigie_alarm/camera_health (core/cam_metrics.py read_health): made up minute by minute from D.health (the capture's
  // pace, a flaky night) and D.offline (unplugged: every request times out, the ping is down), the same for a
  // minute at every request (a hash of the camera and the minute).
  const H = D.health;
  function rnd(room, t) { let h = 2166136261; for (const ch of room + t) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
  // Frigate's footage: a 10-s segment is there unless the camera was unplugged or Frigate dropped it (D.health's `dropped`)
  const segmentThere = (room, t) => !offline(room, t)
    && !(H.rooms[room]?.dropped || []).some(([a, b, share]) => a <= t && t < b && rnd(room, Math.floor(t / 10)) < share);
  function footageBucket(room, t) {  // s recorded and missing in the minute, measured a little later as Vigie does
    if (!H.rooms[room]?.dropped || t + 60 > now() - 20) return {};
    const got = [0, 10, 20, 30, 40, 50].filter((s) => segmentThere(room, t + s)).length * 10;
    return { f: [got, 60 - got] };
  }
  function hist(into, edges, v) {
    let i = edges.findIndex((e) => v <= e);
    if (i < 0) i = edges.length;
    while (into.length <= i) into.push(0);
    into[i]++;
  }
  function minuteBucket(room, t) {
    const R = H.rooms[room];
    if (!R || !R.capture) return null;
    const slots = Math.round(60 / H.every), k = R.hd ? Math.max(1, Math.round(H.hd_every / H.every)) : 0;
    const hd = k ? Math.floor(slots / k) : 0, direct = slots - hd, r = rnd(room, t);
    const f = footageBucket(room, t);
    if (offline(room, t)) return { d: [0, direct], h: [0, hd], e: { timeout: direct + hd }, g: [0, 12], x: 1, ...f };
    const flaky = R.flaky.find(([a, b]) => a <= t && t < b);
    // Vigie's 12 pings a minute: around the camera's usual time, longer in the evening and on a flaky Wi-Fi; its signal
    const hour = new Date(t * 1000).getHours(), busy = (hour >= 18 && hour < 23 ? 1.6 : 1) * (flaky ? 8 : 1);
    const lost = flaky ? Math.floor(4 * rnd(room, t + 2)) : rnd(room, t + 2) < 0.01 ? 1 : 0, gt = [];
    for (let k = 0; k < 12 - lost; k++) hist(gt, H.ping_edges, R.ping * busy * (0.6 + 0.8 * rnd(room, t + k) + (rnd(room, t - k) < 0.05 ? 5 : 0)));
    Object.assign(f, { g: [12 - lost, lost], gt }, R.signal ? { r: { [R.signal - (flaky ? 9 : 0) + Math.round(4 * r) - 2]: 1 } } : {});
    const fail = flaky ? (r < flaky[2] ? Math.ceil(direct * (0.3 + r)) : 0) : r < 0.002 ? 1 : 0;
    const dt = [], ht = [];
    for (let k = 0; k < direct; k++) hist(dt, H.edges, (R.slow ? 0.24 : 0.12) * (0.7 + 0.7 * rnd(room, t + 20 + k)));
    const b = { d: [direct - Math.min(fail, direct), Math.min(fail, direct)], dt, ...f };
    for (let k = 0; k < hd; k++) { const x = rnd(room, t + 40 + k); hist(ht, H.edges, 2.1 + 0.8 * x + (x > 0.9 ? 40 * (x - 0.9) : 0)); }
    if (hd) b.h = [hd, 0], b.ht = ht;
    if (fail) b.e = { timeout: Math.min(fail, direct) }, b.s = flaky ? 1 : 0;
    if (!b.s) delete b.s;
    return b;
  }
  function merge(into, b) {
    for (const [k, v] of Object.entries(b)) {
      if (Array.isArray(v)) { const a = into[k] || (into[k] = []); v.forEach((x, i) => { a[i] = (a[i] || 0) + x; }); }
      else if (typeof v === "object") { const o = into[k] || (into[k] = {}); for (const [c, n] of Object.entries(v)) o[c] = (o[c] || 0) + n; }
      else into[k] = (into[k] || 0) + v;
    }
  }
  function cameraHealth(m) {
    const n = Math.ceil((m.until - m.since) / m.step);
    if (m.step < 60 || m.step % 60 || n < 1 || n > 1500) throw new Error("invalid_format");
    const run = new Array(n).fill(0), rooms = {}, total = {}, end = Math.min(m.until, now());
    for (let t = Math.max(m.since, Math.ceil(H.start / 60) * 60); t < end; t += 60) {
      const i = Math.floor((t - m.since) / m.step);
      run[i]++;
      for (const room of Object.keys(H.rooms)) {
        const b = minuteBucket(room, t);
        if (!b) continue;
        const bins = rooms[room] || (rooms[room] = new Array(n).fill(null));
        merge(bins[i] || (bins[i] = {}), { ...b, n: 1 });
        merge(total[room] || (total[room] = {}), { ...b, n: 1 });
      }
    }
    return { since: m.since, step: m.step, edges: H.edges, ping_edges: H.ping_edges, run, rooms, total };
  }

  // Frigate (camera.frigate): footage of the last FOOTAGE_KEEP s (as Frigate's own retention keeps it) in 10-s segments,
  // none while the camera was unplugged; its still at a second is the capture's picture of that moment.
  const FOOTAGE_KEEP = 86400;
  const frigateRoom = (cam) => D.state.cameras.find((c) => c.frigate?.camera === cam)?.room;
  const footageAt = (room, t) => t >= now() - FOOTAGE_KEEP && t <= now() - 10 && segmentThere(room, t);
  function frigateRecordings(m) {  // a JSON text, as Frigate's integration answers it
    const room = frigateRoom(m.camera), out = [];
    if (room) for (let t = Math.floor(Math.max(m.after, now() - FOOTAGE_KEEP) / 10) * 10; t < Math.min(m.before, now() - 10); t += 10) {
      if (footageAt(room, t)) out.push({ id: `${t}.0-demo`, start_time: t, end_time: t + 10, duration: 10, motion: 0, objects: 0 });
    }
    return JSON.stringify(out);
  }
  function frigateStill(m) {
    if (!footageAt(m.room, m.t) || !D.pool[m.room]) return null;
    return { url: file(captureAt(m.room, m.t).path) };
  }

  // A camera's live video (camera.live; the demo house sets none, `live: image` on its living room tries it): offered
  // as HLS only (no WebRTC in the demo), its fake footage played as the stream; it ends after 40 s and the panel opens
  // it again, as when Home Assistant's stream stops.
  const liveCam = (entity) => D.state.cameras.find((c) => c.live === entity);
  // The alarm and a leak, played in this page (the keypad and the bands): arm, skip the delay, disarm with any code of 4 digits,
  // "I've seen it". ?leak: the kitchen's leak detector is on.
  const ALARM = "alarm_control_panel.vigie";
  let armTimer = 0;
  function setAlarm(state, mode, delay) {
    const t = now();
    D.state.alarm = { ...D.state.alarm, state, since: t, delay: delay || null, changed_by: "Demo", bypassed_sensors: [] };
    D.state.engine = { ...D.state.engine, arm_mode: mode, ...(state === "disarmed" ? { level: 0, incident: null, sirens_on: false, capture: null, lost: [] } : {}) };
    hassAlarm();
  }
  function hassAlarm() {
    const a = D.state.alarm, st = { ...ha.hass.states }, on = (D.state.hazards || [])[0];
    st[ALARM] = { ...st[ALARM], entity_id: ALARM, state: a.state, attributes: { ...st[ALARM]?.attributes, arm_mode: D.state.engine.arm_mode, delay: a.delay,
      expires_at: a.delay ? a.since + a.delay : null, bypassed_sensors: a.bypassed_sensors, trigger_reason: a.state === "triggered" ? "Kitchen window 1" : null } };
    st["binary_sensor.vigie_hazard_leak"] = { state: on ? "on" : "off", attributes: on ? { name: on.name, labels: on.labels, warning: on.warning } : {} };
    ha.hass = { ...ha.hass, states: st };
  }
  function houseService(domain, service, data) {
    if (domain === "button" && data.entity_id === "button.vigie_hazard_seen") {
      D.state.hazards = D.state.hazards.map((h) => ({ ...h, warning: false }));
      hassAlarm();
      return true;
    }
    if (domain !== "alarm_control_panel") return false;
    clearTimeout(armTimer);
    if (service === "alarm_disarm") {
      if (!/^\d{4,}$/.test(data.code || "")) throw { code: "service_validation_error", message: "Wrong code", translation_domain: "vigie_alarm", translation_key: "code_wrong" };
      setAlarm("disarmed", null);
      return true;
    }
    const mode = service.replace("alarm_arm_", "armed_"), again = D.state.alarm.state === "arming" && D.state.engine.arm_mode === mode;
    if (again) setAlarm(mode, mode);
    else { setAlarm("arming", mode, 60); armTimer = setTimeout(() => setAlarm(mode, mode), 60000); }
    return true;
  }
  const handlers = {
    "camera/capabilities": (m) => ({ frontend_stream_types: liveCam(m.entity_id)?.frigate ? ["hls"] : [], two_way_audio: false }),
    "camera/stream": (m) => {
      const c = liveCam(m.entity_id);
      if (!c?.frigate) throw { code: "start_stream_failed", message: "demo: no stream" };
      return { url: `media/footage/${c.room}/footage.m3u8` };
    },
    // no WebRTC in the demo (camera/capabilities offers HLS only): refused, as Home Assistant does for a camera without it
    "camera/webrtc/get_client_config": () => { throw { code: "webrtc_get_client_config_failed", message: "demo: no WebRTC" }; },
    "camera/webrtc/offer": () => { throw { code: "webrtc_offer_failed", message: "demo: no WebRTC" }; },
    "camera/webrtc/candidate": () => { throw { code: "webrtc_candidate_failed", message: "demo: no WebRTC" }; },
    "frigate/recordings/get": frigateRecordings,
    "vigie_alarm/frigate_still": frigateStill,
    // the player: always the same 40 s of fake footage (house/footage/<room>/), from any moment
    "vigie_alarm/frigate_vod": (m) => (D.state.cameras.find((c) => c.room === m.room)?.frigate
      ? { url: `media/footage/${m.room}/footage.m3u8` } : null),
    "vigie_alarm/state": (m) => moreCameras(state(m)),
    "vigie_alarm/config": () => config,
    "vigie_alarm/config_yaml": (m) => ({ yaml: m.parts?.[m.path] ?? D.config_parts[m.path] ?? `${m.path.split(".").pop()}:\n` }),
    "vigie_alarm/config_check": (m) => ({ changed: m.changes ? Object.keys(m.changes) : [] }),
    "vigie_alarm/config_apply": (m) => {
      if (D.state.alarm.state !== "disarmed" && !m.armed) throw { code: "armed", message: "demo: armed" };
      return (config = { ...config, status: { ...config.status, pending: [] } });
    },
    "vigie_alarm/config_save": configSave,
    "vigie_alarm/setup": () => D.setup,
    "vigie_alarm/llm_calls": (m) => {
      let calls = D.llm_calls.calls;
      if (m.ids) { const w = new Set(m.ids); calls = calls.filter((c) => w.has(c.id)); } else calls = calls.slice(-(m.limit || 60));
      const prompts = {};
      for (const c of calls) if (c.prompt) prompts[c.prompt] = D.llm_calls.prompts[c.prompt] || "";
      return { calls, prompts };
    },
    "vigie_alarm/events": (m) => ({ events: D.vigie_events.filter((e) => e.t <= now()).slice(-(m.limit || 100)) }),
    "vigie_alarm/capture_images": (m) => {
      const lo = Math.max(m.at - CAPTURE_WINDOW, D.since), hi = Math.min(m.at + CAPTURE_WINDOW, now()), images = [];
      if (D.pool[m.room]) for (let t = Math.ceil(lo / CAPTURE_EVERY) * CAPTURE_EVERY; t <= hi; t += CAPTURE_EVERY) if (!offline(m.room, t)) images.push(captureAt(m.room, t));
      return { images, since: m.at - CAPTURE_WINDOW, until: m.at + CAPTURE_WINDOW };
    },
    "vigie_alarm/image": (m) => liveNow(m.room),
    "vigie_alarm/camera_health": (m) => moreHealth(cameraHealth(m)),
    "vigie_alarm/set_test_mode": (m) => { settings.test_mode = { on: m.on, noise: m.noise || settings.test_mode.noise }; return settings; },
    "vigie_alarm/set_quiet": (m) => {
      settings.quiet = { mode: m.mode, until: m.mode !== "off" && m.minutes ? now() + m.minutes * 60 : null };
      return settings;
    },
    "auth/sign_path": (m) => ({ path: m.path.replace(/^\/media\/media\//, "media/") }),  // the files sit beside the page
    "history/history_during_period": historyDuring,
    "config/area_registry/list": () => D.areas,
    "config/device_registry/list": () => D.devices,
    "config/entity_registry/list_for_display": () => D.entities_display,
    "config/entity_registry/get": (m) => ({ entity_id: m.entity_id, device_id: null }),
    "call_service": (m) => {
      if (houseService(m.domain, m.service, m.service_data || {})) return { context: {} }; toast(`Demo: ${m.domain}.${m.service} isn't run`); return { context: {} }; },
  };

  const conn = {
    async sendMessagePromise(msg) {
      const h = handlers[msg.type];
      if (LOG) console.log("[fake HA]", msg.type, msg);
      if (!h) { console.warn("[fake HA] no answer for", msg.type, msg); throw { code: "unknown_command", message: `demo: ${msg.type}` }; }
      return structuredClone(await h(msg));
    },
    async subscribeMessage(cb, msg) {
      if (msg.type !== "vigie_alarm/live/subscribe") { console.warn("[fake HA] no subscription", msg.type); return () => {}; }
      const push = () => { for (const e of live) { const l = liveNow(e.room); if (l) cb({ room: e.room, ...l }); } };
      setTimeout(push, 0);
      const timer = setInterval(push, 10000);
      return async () => clearInterval(timer);
    },
    async subscribeEvents() { return async () => {}; },  // no vigie_alarm_event: the panel's 3 s poll is enough
  };
  window.hassConnection = Promise.resolve({ conn });

  // <home-assistant>.hass: the states (entity names, the settings' pickers)
  const states = {};
  for (const s of D.states) states[s.entity_id] = s;
  ha = document.querySelector("home-assistant") || document.body.appendChild(document.createElement("home-assistant"));
  const language = new URLSearchParams(location.search).get("lang") || "en";
  ha.hass = { states, user: { is_admin: true, name: "Demo" }, language, locale: { language },
    callService: async (domain, service, data, target) => { if (!houseService(domain, service, { ...data, ...target })) toast(`Demo: ${domain}.${service} isn't run`); } };
  if (new URLSearchParams(location.search).has("leak")) {
    const z = [...D.state.cameras, ...D.state.zones].find((x) => (x.detectors || []).some((d) => d.hazard === "leak")), d = z?.detectors.find((x) => x.hazard === "leak");
    if (d) { d.state = "on"; d.since = now() - 40; D.state.hazards = [{ key: "leak", name: "Water leak", labels: [d.name || z.room], warning: true }]; }
  }
  hassAlarm();
  ha.addEventListener("hass-more-info", (ev) => toast(`Demo: ${ev.detail?.entityId} (no Home Assistant here)`));
})();
