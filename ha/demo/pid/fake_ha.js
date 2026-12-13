// A fake Home Assistant for the PID panel: what the panel's iframe takes from its parent (window.hassConnection and
// <home-assistant>.hass), answered from the one-off dump of the real house (dump.py). Reads replay it; the buttons
// only show a toast.
/* global DEMO */
(function () {
  const D = DEMO;
  const toast = (msg) => { const el = document.getElementById("demo-toast"); if (!el) return; el.textContent = msg; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 2500); };

  // history/history_during_period: the rows of each entity in [start, end], with the state in force before it
  function history(msg) {
    const t0 = Date.parse(msg.start_time) / 1000, t1 = msg.end_time ? Date.parse(msg.end_time) / 1000 : Infinity, out = {};
    for (const e of msg.entity_ids || []) {
      let before = null;
      const inside = [];
      for (const r of D.history[e] || []) { const t = r.lu ?? r.lc; if (t < t0) before = r; else if (t <= t1) inside.push(r); }
      out[e] = before ? [{ ...before, lu: t0, lc: undefined }, ...inside] : inside;
    }
    return out;
  }

  const handlers = {
    "climate_cruise_pid/rooms": () => ({ rooms: D.rooms }),
    "history/history_during_period": history,
    "call_service": (m) => { toast(`Demo: ${m.domain}.${m.service} isn't run`); return { context: {} }; },
  };

  const conn = {
    async sendMessagePromise(msg) {
      const h = handlers[msg.type];
      if (!h) { console.warn("[fake HA] no answer for", msg.type, msg); throw { code: "unknown_command", message: `demo: ${msg.type}` }; }
      return structuredClone(await h(msg));
    },
    // history/stream: the window once (the recorded week ends "now", on the demo's clock), then nothing new
    async subscribeMessage(cb, msg) {
      if (msg.type !== "history/stream") { console.warn("[fake HA] no subscription", msg.type); return () => {}; }
      setTimeout(() => cb({ states: history(msg) }), 0);
      return async () => {};
    },
  };
  window.hassConnection = Promise.resolve({ conn });

  const ha = document.querySelector("home-assistant") || document.body.appendChild(document.createElement("home-assistant"));
  ha.hass = { states: D.states, entities: {}, user: { is_admin: true, name: "Demo" }, language: "en" };
})();
