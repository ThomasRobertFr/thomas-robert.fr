// The docs' pictures, drawn by the real editor (loaded by index.html when the address has ?export= or ?sel=).
// Exports are posted to serve.py's /out/<name> (--export-dir), all standalone SVGs on a white card:
//   ?export=timeline.svg                         the day's timeline (no keyframe selected)
//   ?export=dimmer.svg&levels=-3,-2,-1,0,1,2,3    the day at each dimmer level, stacked
//   ?export=keyframe.svg&panel=kfPanel&sel=4      an HTML panel, with keyframe 4 selected
const Q = new URLSearchParams(location.search);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => document.getElementById("panel");
const bigSvg = () => [...frame().contentDocument.querySelectorAll("svg")]
  .sort((x, y) => y.querySelectorAll("*").length - x.querySelectorAll("*").length)[0];

function inlineSvg(src) {  // the timeline <svg>: computed presentation styles inlined
  const win = frame().contentWindow;
  const PROPS = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray",
                 "stroke-linecap", "opacity", "font-size", "font-weight", "font-family", "text-anchor", "dominant-baseline"];
  const DEF = {"fill-opacity": "1", "stroke-opacity": "1", "opacity": "1", "stroke-dasharray": "none", "stroke-linecap": "butt",
               "stroke": "none", "stroke-width": "1px", "font-weight": "400", "text-anchor": "start", "dominant-baseline": "auto"};
  const clone = src.cloneNode(true);
  const a = [src, ...src.querySelectorAll("*")], b = [clone, ...clone.querySelectorAll("*")];
  a.forEach((el, i) => {
    const cs = win.getComputedStyle(el), out = b[i], isText = el.tagName === "text" || el.tagName === "tspan";
    out.removeAttribute("style");
    for (const p of PROPS) {
      if (p.startsWith("font") && !isText) continue;
      const v = cs.getPropertyValue(p);
      if (v && DEF[p] !== v) out.style.setProperty(p, v);
    }
    out.removeAttribute("class");
  });
  for (const n of [...clone.querySelectorAll('[stroke="var(--now)"]')]) n.remove();  // the demo's "now" line
  for (const t of [...clone.querySelectorAll("text")])
    if (t.textContent === "new" || t.textContent === "+") (t.closest("g") || t).remove();
  const vb = src.getAttribute("viewBox"), [, , w, h] = vb.split(" ").map(Number);
  // ids (gradients, hatching) must stay unique once several frames share a file
  let inner = new XMLSerializer().serializeToString(clone).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  return {inner, vb, w, h};
}

function card(W, H, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`
    + `<rect width="${W}" height="${H}" rx="12" fill="#ffffff"/>${body}</svg>`;
}

async function timeline() {
  const win = frame().contentWindow;
  win.eval("S.sel = -1; drawTimeline();");
  const t = inlineSvg(bigSvg()), pad = 16, W = Math.ceil(t.w + 2 * pad), H = Math.ceil(t.h + 2 * pad);
  return card(W, H, `<svg x="${pad}" y="${pad}" width="${t.w}" height="${t.h}" viewBox="${t.vb}" overflow="visible">${t.inner}</svg>`);
}

async function dimmer(levels) {
  // One block per lamp: its day at each dimmer level, brightest on top, auto outlined.
  // Lanes come from the page's own laneSvg(), fed with a preview at each level.
  const win = frame().contentWindow, doc = frame().contentDocument;
  const G = win.eval("G"), X = win.eval("X"), laneSvg = win.eval("laneSvg");
  const pv = {};
  for (const lv of levels)
    pv[lv] = await win.eval(`api("/api/preview", {room: S.room, body: room(), date: S.date, level: ${lv}})`);
  const d0 = pv[0] ?? pv[levels[0]], lamps = Object.keys(d0.lanes);
  const order = [...levels].sort((a, b) => b - a), laneH = 22, gap = 3, titleH = 24, blockGap = 22;
  const laneH0 = G.laneH;
  G.laneH = laneH;  // laneSvg() draws to the page's lane height
  const font = 'font-family="system-ui, -apple-system, sans-serif"';
  const lvText = (lv) => lv === 0 ? "auto" : (lv > 0 ? "+" : "−") + Math.abs(lv);
  let y = 74, bg = "", defs = "", body = "";
  const top = y;
  lamps.forEach((lamp, i) => {
    const by = y;
    body += `<text x="${G.L}" y="${y + 16}" ${font} font-size="15" font-weight="700" fill="#222">${win.eval(`lampName(${JSON.stringify(lamp)})`)}</text>`;
    y += titleH;
    order.forEach((lv, j) => {
      const base = y + laneH, ln = laneSvg(pv[lv].lanes[lamp], (k) => X(k * pv[lv].step), G.L, G.R, base, `d${i}_${j}`, false);  // no effect names: too thin
      defs += ln.defs; body += ln.body;
      body += `<line x1="${G.L}" x2="${G.R}" y1="${base}" y2="${base}" stroke="#e3e3e3"/>`;
      body += `<text x="${G.L - 10}" y="${base - laneH / 2 + 5}" text-anchor="end" ${font} font-size="13" font-weight="${lv === 0 ? 700 : 500}" fill="${lv === 0 ? "#2f6fdb" : "#666"}">${lvText(lv)}</text>`;
      if (lv === 0) body += `<rect x="${G.L - 2}" y="${y - 1}" width="${G.R - G.L + 4}" height="${laneH + 2}" rx="3" fill="none" stroke="#2f6fdb" stroke-width="1.5"/>`;
      y += laneH + gap;
    });
    bg += `<rect x="${G.L - 56}" y="${by - 4}" width="${G.R - G.L + 66}" height="${y - by + 4}" rx="8" fill="url(#dimbg)"/>`;
    y += blockGap;
  });
  G.laneH = laneH0;
  const bottom = y - blockGap;
  let marks = "";
  for (let h = 0; h <= 24; h += 2)
    marks += `<line x1="${X(h * 60)}" x2="${X(h * 60)}" y1="${top}" y2="${bottom}" stroke="#ddd" stroke-opacity=".7"/>`
      + `<text x="${X(h * 60)}" y="${bottom + 18}" text-anchor="middle" ${font} font-size="12" fill="#777">${String(h).padStart(2, "0")}h</text>`;
  d0.keyframes.forEach((k, i) => {
    marks += `<line x1="${X(k.minute)}" x2="${X(k.minute)}" y1="${top - 6}" y2="${bottom}" stroke="#2f6fdb" stroke-dasharray="3 3" stroke-opacity=".6"/>`;
    body += `<text x="${X(k.minute)}" y="${i % 2 ? top - 24 : top - 10}" text-anchor="middle" ${font} font-size="12" fill="#2f6fdb">${k.name}</text>`;
  });
  const legend = `<text x="12" y="20" ${font} font-size="13" fill="#555">Each block is one lamp's day at every dimmer level: <tspan font-weight="700" fill="#2f6fdb">auto</tspan> in the middle, brighter steps above, darker steps below.</text>`;
  const W = G.R + 16, H = bottom + 32;
  // Drawn inside the page so the lanes' CSS resolves, then inlined like the timeline.
  const holder = doc.createElement("div");
  const hatch = (doc.getElementById("hatch")?.outerHTML || "")  // effects' hatching
    // block backgrounds: warm and light at +3, cool and darker at -3, like the dimmer itself
    + `<linearGradient id="dimbg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff3d6"/>`
    + `<stop offset=".5" stop-color="#f3f4f6"/><stop offset="1" stop-color="#cdd4e0"/></linearGradient>`;
  holder.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><defs>${hatch}${defs}</defs>${bg}${marks}${body}${legend}</svg>`;
  doc.body.append(holder);
  const t = inlineSvg(holder.firstChild);
  holder.remove();
  return card(Math.ceil(W), Math.ceil(H), `<svg width="${W}" height="${H}" viewBox="${t.vb}">${t.inner}</svg>`);
}

async function panel(id, sel) {  // an HTML panel as SVG <foreignObject>, computed styles inlined
  const win = frame().contentWindow, doc = frame().contentDocument;
  if (sel != null) win.eval(`S.sel = ${+sel}; S.selRung = null; S.selPreset = null; renderPanels(); drawTimeline();`);
  await wait(500);
  const src = doc.getElementById(id);
  src.style.alignSelf = "start"; src.style.height = "auto";  // its own height, not its grid row's
  const r = src.getBoundingClientRect();
  const box = document.createElement("iframe"); box.style.display = "none"; document.body.append(box);
  const ref = {};  // default computed style per tag, to keep only what differs
  const base = (tag) => ref[tag] ??= (() => { const e = box.contentDocument.createElement(tag);
    box.contentDocument.body.append(e); const cs = box.contentWindow.getComputedStyle(e);
    const o = {}; for (const p of cs) o[p] = cs.getPropertyValue(p); return o; })();
  const clone = src.cloneNode(true);
  const a = [src, ...src.querySelectorAll("*")], b = [clone, ...clone.querySelectorAll("*")];
  a.forEach((el, i) => {
    const out = b[i], cs = win.getComputedStyle(el), d = base(el.tagName.toLowerCase());
    let st = "";
    for (const p of cs) { const v = cs.getPropertyValue(p); if (v !== d[p] && !p.startsWith("transition") && !p.startsWith("animation")) st += `${p}:${v};`; }
    out.setAttribute("style", st); out.removeAttribute("class");
    if (el.tagName === "INPUT") { out.setAttribute("value", el.value); if (el.checked) out.setAttribute("checked", ""); }
    if (el.tagName === "SELECT") [...out.options].forEach((o, j) => o.toggleAttribute("selected", j === el.selectedIndex));
  });
  box.remove();
  const html = new XMLSerializer().serializeToString(clone);
  const pad = 16, W = Math.ceil(r.width + 2 * pad), H = Math.ceil(r.height + 2 * pad);
  return card(W, H, `<foreignObject x="${pad}" y="${pad}" width="${Math.ceil(r.width)}" height="${Math.ceil(r.height)}">${html}</foreignObject>`);
}

async function runExport(name) {
  for (let i = 0; i < 100 && !frame().contentDocument?.querySelector("svg text"); i++) await wait(100);
  await wait(800);
  const out = Q.get("levels") ? await dimmer(Q.get("levels").split(",").map(Number))
    : Q.get("panel") ? await panel(Q.get("panel"), Q.get("sel")) : await timeline();
  await fetch("out/" + name, {method: "POST", body: out});
  document.title = "exported " + name;
}
if (Q.get("export")) runExport(Q.get("export"));
else if (Q.get("sel")) (async () => {  // ?sel=4: open with keyframe 4 selected
  for (let i = 0; i < 100 && !frame().contentDocument?.querySelector("svg text"); i++) await wait(100);
  await wait(500);
  frame().contentWindow.eval(`S.sel = ${+Q.get("sel")}; renderPanels(); drawTimeline();`);
})();
