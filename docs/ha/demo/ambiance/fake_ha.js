// A fake Home Assistant for the Ambiance editor: what the panel's iframe takes from its parent
// (window.hassConnection). The `ambiance/editor/*` commands are answered in this page by the integration's own engine,
// run by Pyodide (Python in the browser): boot.py. Saving and the live preview on lamps write and send nothing.
(function () {
  const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
  const note = (msg) => { const el = document.getElementById("demo-toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 2500); };

  async function boot() {
    note("Loading Python…");
    await new Promise((ok, ko) => document.head.appendChild(Object.assign(document.createElement("script"), { src: PYODIDE + "pyodide.js", onload: ok, onerror: ko })));
    const py = await loadPyodide({ indexURL: PYODIDE });
    await py.loadPackage(["micropip", "tzdata"]);
    await py.pyimport("micropip").install(["ruamel.yaml", "astral"]);
    const text = async (path) => (await fetch(path)).text();
    py.FS.mkdirTree("/demo/rooms");
    const files = ["boot.py", "answer.py", "engine.py", "yamlio.py"];
    const rooms = await (await fetch("rooms/index.json")).json();
    await Promise.all([...files.map((f) => text("py/" + f).then((t) => py.FS.writeFile("/demo/" + f, t))),
      ...rooms.map((r) => text("rooms/" + r).then((t) => py.FS.writeFile("/demo/rooms/" + r, t)))]);
    py.runPython(py.FS.readFile("/demo/boot.py", { encoding: "utf8" }));
    document.getElementById("demo-toast").classList.remove("on");
    return py.globals.get("answer_json");
  }

  const conn = {
    async sendMessagePromise(msg) {
      const answer = await ready;
      const r = JSON.parse(answer(JSON.stringify(msg)));
      if (r.error) throw r.error;
      if (msg.type === "ambiance/editor/save") note("Demo: nothing is written");
      return r.ok;
    },
  };
  const ready = boot();
  window.hassConnection = ready.then(() => ({ conn }));
})();
