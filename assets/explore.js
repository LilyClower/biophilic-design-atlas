// Database page: search, filters, summary charts, list, export. Reads window.SITE_DATA (assets/data.js).
(function(){
const D = window.SITE_DATA, R = D.records, L = D.labels;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const SRC = {academic:"Academic", industry:"Industry"};
const PALETTE = ["#234233","#3f8f93","#b38a2e","#7b3b45","#8b7fa5","#8c8478","#5f7f4f"];

// country -> continent, learned from records that name exactly one continent
const contOf = {};
R.forEach(r => { if (r.continents.length === 1) r.countries.forEach(c => contOf[c] = contOf[c] || r.continents[0]); });
R.forEach(r => { r._cont = r.continents.length ? r.continents : [...new Set(r.countries.map(c => contOf[c]).filter(Boolean))];
  r._text = [r.title, r.title_orig, r.card_title, r.summary, r.city, r.author, r.journal,
    ...r.countries.map(c => L.country[c] || c), L.sector[r.sector]].join(" ").toLowerCase(); });
const YEARS = R.map(r => r.year).filter(Boolean); const YMIN = Math.min(...YEARS), YMAX = Math.max(...YEARS);

// ---------- state <-> URL hash ----------
const S = {q:"", src:"all", cont:new Set(), ctry:new Set(), dom:new Set(), sec:new Set(), scale:new Set(),
           tag:new Set(), y0:YMIN, y1:YMAX, nd:true, sort:"year_desc", view:"cards", open:new Set()};
const SETS = ["cont","ctry","dom","sec","scale","tag"];
function readHash(){
  const h = new URLSearchParams(location.hash.slice(1));
  S.q = h.get("q") || ""; S.src = h.get("src") || "all";
  SETS.forEach(k => S[k] = new Set((h.get(k) || "").split(",").filter(Boolean)));
  S.y0 = +h.get("y0") || YMIN; S.y1 = +h.get("y1") || YMAX; S.nd = h.get("nd") !== "0";
  S.sort = h.get("sort") || "year_desc"; S.view = h.get("view") || "cards";
  // ?country=XX from the globe link
  if (h.get("country")) S.ctry.add(h.get("country"));
}
function writeHash(){
  const h = new URLSearchParams();
  if (S.q) h.set("q", S.q); if (S.src !== "all") h.set("src", S.src);
  SETS.forEach(k => S[k].size && h.set(k, [...S[k]].join(",")));
  if (S.y0 !== YMIN) h.set("y0", S.y0); if (S.y1 !== YMAX) h.set("y1", S.y1); if (!S.nd) h.set("nd", "0");
  if (S.sort !== "year_desc") h.set("sort", S.sort); if (S.view !== "cards") h.set("view", S.view);
  history.replaceState(null, "", h.toString() ? "#" + h.toString().replace(/%2C/g, ",") : location.pathname);
}

// ---------- matching (skip = facet whose own filter is ignored, for its counts) ----------
function match(r, skip){
  if (S.q && !S.q.toLowerCase().split(/\s+/).every(w => r._text.includes(w))) return false;
  if (skip !== "src" && S.src !== "all" && r.src !== S.src) return false;
  if (skip !== "geo" && (S.cont.size || S.ctry.size) &&
      !(r._cont.some(c => S.cont.has(c)) || r.countries.some(c => S.ctry.has(c)))) return false;
  if (skip !== "dom" && (S.dom.size || S.sec.size) && !(S.dom.has(r.domain) || S.sec.has(r.sector))) return false;
  if (skip !== "scale" && S.scale.size && !S.scale.has(r.scale)) return false;
  if (skip !== "tag" && S.tag.size && !r.tags.some(t => S.tag.has(t) || S.tag.has(t.split(".")[0]))) return false;
  if (skip !== "year") { if (r.year) { if (r.year < S.y0 || r.year > S.y1) return false; } else if (!S.nd) return false; }
  return true;
}
const count = (arr, key) => arr.reduce((m, r) => { [].concat(key(r)).forEach(k => k != null && (m[k] = (m[k] || 0) + 1)); return m; }, {});

// ---------- facets ----------
function opt(kind, val, label, n, checked, opts = {}){
  const id = `f-${kind}-${val}`.replace(/[^\w-]/g, "_");
  return `<div class="opt${n ? "" : " zero"}">${opts.tw != null ? `<button class="tw" data-tw="${esc(val)}" aria-expanded="${opts.tw}" aria-label="Show ${esc(label)} subcategories">${opts.tw ? "▾" : "▸"}</button>` : ""}
    <input type="checkbox" id="${id}" data-k="${kind}" data-v="${esc(val)}" ${checked ? "checked" : ""} ${opts.dis ? "disabled" : ""}>
    <label for="${id}">${esc(label)}</label><span class="n">${n || 0}</span></div>`;
}
function tree(kind, parentKind, groups, nParent, nChild){
  // groups: [[parentVal, parentLabel, [[childVal, childLabel], ...]], ...]
  return groups.map(([pv, pl, kids]) => {
    const open = S.open.has(kind + pv), pc = S[parentKind].has(pv);
    return opt(parentKind, pv, pl, nParent[pv], pc, {tw: kids.length > 1 ? open : null}) +
      (open && kids.length > 1 ? `<div class="sub">${kids.filter(([cv]) => nChild[cv] || S[kind].has(cv)).map(([cv, cl]) => opt(kind, cv, cl, nChild[cv], pc || S[kind].has(cv), {dis: pc})).join("")}</div>` : "");
  }).join("");
}
function renderFacets(){
  const f = [];
  const nSrc = count(R.filter(r => match(r, "src")), r => r.src);
  const tot = Object.values(nSrc).reduce((a, b) => a + b, 0);
  f.push(`<div class="facet"><h3>Source</h3><div class="radios">${[["all","All",tot],["academic","Academic",nSrc.academic],["industry","Industry",nSrc.industry]]
    .map(([v,l,n]) => `<button data-src="${v}" aria-pressed="${S.src===v}">${l} (${n||0})</button>`).join("")}</div></div>`);

  const g = R.filter(r => match(r, "geo"));
  const nc = count(g, r => r._cont), nk = count(g, r => r.countries);
  const conts = Object.keys(L.continent).sort();
  const kidsOf = c => Object.keys(L.country).filter(k => contOf[k] === c).sort((a, b) => (nk[b]||0) - (nk[a]||0) || L.country[a].localeCompare(L.country[b])).map(k => [k, L.country[k]]);
  f.push(`<div class="facet"><h3>Region</h3>${tree("ctry", "cont", conts.map(c => [c, c, kidsOf(c)]), nc, nk)}</div>`);

  const d = R.filter(r => match(r, "dom"));
  const nd = count(d, r => r.domain), ns = count(d, r => r.sector);
  const secOf = dm => Object.keys(L.sector).filter(s => (D.domain_of[s] || "other") === dm && ns[s]).map(s => [s, L.sector[s]]);
  const doms = Object.keys(L.domain).filter(k => R.some(r => r.domain === k));
  f.push(`<div class="facet"><h3>Field</h3>${tree("sec", "dom", doms.map(k => [k, L.domain[k], secOf(k)]), nd, ns)}</div>`);

  // Scale: only the values that exist in the data. Full scale coding comes with the full-text run.
  const sc = count(R.filter(r => match(r, "scale")), r => r.scale);
  const scales = Object.keys(L.scale).filter(k => R.some(r => r.scale === k));
  if (scales.length) f.push(`<div class="facet"><h3>Scale</h3>${scales.map(k => opt("scale", k, L.scale[k], sc[k], S.scale.has(k))).join("")}</div>`);

  // Design patterns: shown only once records carry tags (Taxonomy v1.4, from the full-text coding).
  if (R.some(r => r.tags.length)) {
    const nt = count(R.filter(r => match(r, "tag")), r => [...new Set(r.tags.map(t => t.split(".")[0]))]);
    f.push(`<div class="facet"><h3>Design patterns</h3>${Object.keys(nt).sort().map(k => opt("tag", k, (L.tag||{})[k] || k, nt[k], S.tag.has(k))).join("")}</div>`);
  }

  f.push(`<div class="facet"><h3>Year</h3><div class="years">
    <input type="number" id="y0" min="${YMIN}" max="${YMAX}" value="${S.y0}" aria-label="From year"> –
    <input type="number" id="y1" min="${YMIN}" max="${YMAX}" value="${S.y1}" aria-label="To year"></div>
    <div class="opt"><input type="checkbox" id="nd" ${S.nd ? "checked" : ""}><label for="nd">Include records without a year</label></div></div>`);
  $("#facets").innerHTML = f.join("");
}

// ---------- summary strip ----------
function renderMinis(rs){
  const ny = count(rs, r => r.year || []);
  const ys = []; for (let y = YMIN; y <= YMAX; y++) ys.push(y);
  const mx = Math.max(1, ...ys.map(y => ny[y] || 0)), w = 100 / ys.length;
  const yearSvg = `<svg viewBox="0 0 100 46" preserveAspectRatio="none" role="img" aria-label="Records per year">${ys.map((y, i) => {
    const h = (ny[y] || 0) / mx * 40; return `<rect class="bar" data-year="${y}" x="${i*w+0.15}" y="${44-h}" width="${w-0.3}" height="${Math.max(h, ny[y] ? 1 : 0)}" fill="#234233"><title>${y}: ${ny[y]||0}</title></rect>`; }).join("")}
    <line x1="0" y1="44.5" x2="100" y2="44.5" stroke="#cfd4d0" stroke-width=".5"/></svg><div class="legend">${YMIN} – ${YMAX}</div>`;
  const stack = (key, labels, kind) => {
    const n = count(rs, key), keys = Object.keys(n).sort((a, b) => n[b] - n[a]), t = keys.reduce((a, k) => a + n[k], 0) || 1;
    return `<div class="stack">${keys.map((k, i) => `<span data-k="${kind}" data-v="${esc(k)}" style="width:${n[k]/t*100}%;background:${PALETTE[i%PALETTE.length]}" title="${esc(labels[k]||k)}: ${n[k]}"></span>`).join("")}</div>
      <div class="legend">${keys.map((k, i) => `<i style="background:${PALETTE[i%PALETTE.length]}"></i>${esc(labels[k]||k)} ${n[k]}`).join(" ")}</div>`;
  };
  $("#minis").innerHTML = `<div class="mini"><h4>By year</h4>${yearSvg}</div>
    <div class="mini"><h4>By field</h4>${stack(r => r.domain, L.domain, "dom")}</div>
    <div class="mini"><h4>By continent</h4>${stack(r => r._cont, L.continent, "cont")}</div>`;
}

// ---------- list ----------
let shown = 50;
const place = r => r.src === "academic" && r.city ? r.city : [r.city, r.countries.map(c => L.country[c] || c).join(", ")].filter(Boolean).join(", ");
function card(r){
  const meta = [place(r), r.year || "Year not stated", L.sector[r.sector]].filter(Boolean).map(esc).join(" · ");
  const by = r.src === "academic" ? `<div class="meta">${esc(r.author)}${r.journal ? " · <em>" + esc(r.journal) + "</em>" : ""}${r.location_basis === "affiliation" ? " · placed by author affiliation" : ""}</div>`
                                  : (r.title_orig && r.title_orig !== r.title ? `<div class="meta">Original name: ${esc(r.title_orig)}</div>` : "");
  const sum = r.summary ? `<p>${r.card_title ? "<strong>" + esc(r.card_title) + ".</strong> " : ""}${esc(r.summary)}</p>` : "";
  const links = r.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}${l.year ? " (" + esc(l.year) + ")" : ""} ↗</a>`).join("");
  return `<article class="card"><span class="src ${r.src}">${SRC[r.src]}</span>${r.case_type && r.case_type !== "built" ? ` <span class="tag">${esc(r.case_type)}</span>` : ""}
    <h2><a href="record.html?id=${encodeURIComponent(r.id)}">${esc(r.title)}</a></h2><div class="meta">${meta}</div>${by}${sum}<div class="links">${links}</div></article>`;
}
function table(rs){
  return `<table class="tbl"><thead><tr><th>Source</th><th>Title</th><th>Place</th><th>Year</th><th>Field</th><th>Link</th></tr></thead><tbody>${rs.map(r =>
    `<tr><td><span class="src ${r.src}">${SRC[r.src]}</span></td><td><a href="record.html?id=${encodeURIComponent(r.id)}">${esc(r.title)}</a></td><td>${esc(place(r))}</td><td>${r.year || ""}</td><td>${esc(L.sector[r.sector])}</td><td>${r.links[0] ? `<a href="${esc(r.links[0].url)}" target="_blank" rel="noopener">↗</a>` : ""}</td></tr>`).join("")}</tbody></table>`;
}
function sorted(rs){
  const t = (a, b) => a.title.localeCompare(b.title);
  if (S.sort === "title") return rs.sort(t);
  const dir = S.sort === "year_asc" ? 1 : -1;
  return rs.sort((a, b) => (a.year ? 0 : 1) - (b.year ? 0 : 1) || dir * ((a.year || 0) - (b.year || 0)) || t(a, b));
}
let current = [];
function render(){
  current = sorted(R.filter(r => match(r)));
  renderFacets(); renderMinis(current);
  const na = current.filter(r => r.src === "academic").length;
  $("#count").textContent = `${current.length} records · ${na} academic · ${current.length - na} industry`;
  const page = current.slice(0, shown);
  $("#list").innerHTML = !current.length ? `<div class="empty">No records match these filters.</div>` :
    (S.view === "table" ? table(page) : page.map(card).join("")) +
    (current.length > shown ? `<button class="btn more" id="more">Show more (${current.length - shown} left)</button>` : "");
  document.querySelectorAll(".seg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === S.view));
  $("#sort").value = S.sort; $("#dlRis").hidden = !na;
  writeHash();
}

// ---------- export ----------
function download(name, text, type){
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const csvCell = v => /[",\n]/.test(v = String(v ?? "")) ? `"${v.replace(/"/g, '""')}"` : v;
function exportCsv(){
  const cols = ["id","source","title","original_name","year","countries","continents","city","field","sector","author","journal","summary","links"];
  const rows = current.map(r => [r.id, r.src, r.title, r.title_orig || "", r.year || "", r.countries.map(c => L.country[c] || c).join("; "),
    r._cont.join("; "), r.city, L.domain[r.domain], L.sector[r.sector], r.author || "", r.journal || "", r.summary, r.links.map(l => l.url).join(" ")]);
  download("biophilic-design-atlas.csv", "﻿" + [cols, ...rows].map(r => r.map(csvCell).join(",")).join("\n"), "text/csv");
}
function exportRis(){
  const out = current.filter(r => r.src === "academic").map(r => {
    const doi = (r.links[0] || {}).url || "";
    return ["TY  - JOUR", `TI  - ${r.title}`, ...(r.author ? [`AU  - ${r.author}`] : []), r.year ? `PY  - ${r.year}` : "",
      r.journal ? `JO  - ${r.journal}` : "", doi.includes("doi.org/") ? `DO  - ${doi.split("doi.org/")[1]}` : "", doi ? `UR  - ${doi}` : "",
      r.summary ? `N2  - ${r.summary}` : "", `KW  - ${L.sector[r.sector]}`, "ER  - "].filter(Boolean).join("\n");
  });
  download("biophilic-design-atlas.ris", out.join("\n\n") + "\n", "application/x-research-info-systems");
}

// ---------- events ----------
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.k) { const set = S[t.dataset.k]; t.checked ? set.add(t.dataset.v) : set.delete(t.dataset.v); }
  else if (t.id === "y0" || t.id === "y1") { S[t.id] = Math.min(YMAX, Math.max(YMIN, +t.value || (t.id === "y0" ? YMIN : YMAX))); if (S.y0 > S.y1) [S.y0, S.y1] = [S.y1, S.y0]; }
  else if (t.id === "nd") S.nd = t.checked;
  else if (t.id === "sort") S.sort = t.value;
  else return;
  shown = 50; render();
});
document.addEventListener("click", e => {
  const t = e.target.closest("button,[data-year],[data-k]"); if (!t) return;
  if (t.dataset.src) S.src = t.dataset.src;
  else if (t.dataset.tw) { const k = (t.closest(".facet").querySelector("h3").textContent === "Region" ? "ctry" : "sec") + t.dataset.tw; S.open.has(k) ? S.open.delete(k) : S.open.add(k); }
  else if (t.dataset.year) { const y = +t.dataset.year; if (S.y0 === y && S.y1 === y) { S.y0 = YMIN; S.y1 = YMAX; } else { S.y0 = S.y1 = y; } }
  else if (t.tagName === "SPAN" && t.dataset.k) { const set = S[t.dataset.k]; set.has(t.dataset.v) ? set.delete(t.dataset.v) : set.add(t.dataset.v); }
  else if (t.dataset.view) S.view = t.dataset.view;
  else if (t.id === "more") { shown += 50; }
  else if (t.id === "reset") { S.q = ""; $("#q").value = ""; S.src = "all"; SETS.forEach(k => S[k].clear()); S.y0 = YMIN; S.y1 = YMAX; S.nd = true; }
  else if (t.id === "toggleStrip") { const h = $("#minis").classList.toggle("hidden"); t.textContent = h ? "Show charts" : "Hide charts"; t.setAttribute("aria-expanded", !h); return; }
  else if (t.id === "dlCsv") return exportCsv();
  else if (t.id === "dlRis") return exportRis();
  else if (t.id === "openSide") { const o = $("#side").classList.toggle("open"); t.textContent = o ? "Show results" : "Filters"; return; }
  else return;
  if (t.id !== "more") shown = 50;
  render();
});
let qt; $("#q").addEventListener("input", e => { clearTimeout(qt); qt = setTimeout(() => { S.q = e.target.value.trim(); shown = 50; render(); }, 150); });

readHash(); $("#q").value = S.q;
// on small screens start with the charts folded away
if (matchMedia("(max-width:860px)").matches) { $("#minis").classList.add("hidden"); $("#toggleStrip").textContent = "Show charts"; $("#toggleStrip").setAttribute("aria-expanded", "false"); }
// open the tree branches that hold a selected child, so the choice is visible
S.ctry.forEach(c => contOf[c] && S.open.add("ctry" + contOf[c]));
S.sec.forEach(s => S.open.add("sec" + (D.domain_of[s] || "other")));
render();
})();
