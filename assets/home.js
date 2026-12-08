// Home page extras on top of the globe: headline numbers and an optional link into the database.
(function(){
  const D = window.SITE_DATA, R = D.records;
  const na = R.filter(r => r.src === "academic").length, ys = R.map(r => r.year).filter(Boolean);
  const nc = new Set(R.flatMap(r => r.countries)).size;
  const hero = document.createElement("div"); hero.className = "home-hero";
  hero.innerHTML = [[na, "academic papers"], [R.length - na, "industry projects"], [nc, "countries and regions"], [Math.min(...ys) + "–" + Math.max(...ys), "years covered"]]
    .map(([n, l]) => `<div class="s"><b>${n}</b>${l}</div>`).join("") + '<a class="go" href="explore.html">Search the database</a>';
  document.querySelector(".nav").after(hero);
  // The globe writes its selection to the address (#country=XX or #city=cNN). Offer, not force, a link.
  const a = document.createElement("a"); a.className = "home-deeplink"; a.hidden = true; document.body.appendChild(a);
  let last;
  const check = () => {
    const h = new URLSearchParams(location.hash.slice(1));
    const code = h.get("country") || (D.city_country || {})[h.get("city")] || null;
    if (code === last) return; last = code;
    const n = code ? R.filter(r => r.countries.includes(code)).length : 0;
    a.hidden = !n; if (!n) return;
    a.href = "explore.html#ctry=" + code;
    a.textContent = `See all ${n} records for ${D.labels.country[code] || code} in the database →`;
  };
  setInterval(check, 300);
})();
// Move the globe's filters into the right-hand column, above the country panel.
(function(){
  const f = document.getElementById("filters"), wrap = document.querySelector(".panelwrap"), panel = document.getElementById("panel");
  if (!f || !wrap || !panel) return;
  const box = document.createElement("div"); box.className = "panelbox";
  panel.before(box); box.appendChild(panel); wrap.prepend(f);
})();
// Search box at the top of the right column: suggests countries (shown on the globe) and records (detail page);
// Enter opens the full result in the database.
(function(){
  const D = window.SITE_DATA, R = D.records, L = D.labels, wrap = document.querySelector(".panelwrap");
  if (!wrap) return;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const box = document.createElement("div"); box.className = "home-search";
  box.innerHTML = '<input type="search" placeholder="Search countries, projects, papers…" aria-label="Search" autocomplete="off"><div class="sugg" hidden></div>';
  wrap.prepend(box);
  const inp = box.querySelector("input"), sg = box.querySelector(".sugg");
  R.forEach(r => r._t = r._t || [r.title, r.title_orig, r.card_title, r.summary, r.city, r.author, ...r.countries.map(c => L.country[c] || c)].join(" ").toLowerCase());
  const run = () => {
    const q = inp.value.trim().toLowerCase(); if (!q) { sg.hidden = true; return; }
    const ws = q.split(/\s+/), hits = R.filter(r => ws.every(w => r._t.includes(w)));
    const cs = Object.keys(L.country).filter(c => L.country[c].toLowerCase().includes(q)).slice(0, 3);
    sg.innerHTML = cs.map(c => `<a href="#country=${c}" data-c="${c}">◎ ${esc(L.country[c])} <small>show on globe</small></a>`).join("") +
      hits.slice(0, 6).map(r => `<a href="record.html?id=${encodeURIComponent(r.id)}"><span class="src ${r.src}">${r.src}</span> ${esc(r.title)}</a>`).join("") +
      `<a class="all" href="explore.html#q=${encodeURIComponent(inp.value.trim())}">See all ${hits.length} results in the database →</a>`;
    sg.hidden = false;
  };
  inp.addEventListener("input", run);
  inp.addEventListener("keydown", e => { if (e.key === "Enter") location.href = "explore.html#q=" + encodeURIComponent(inp.value.trim()); if (e.key === "Escape") sg.hidden = true; });
  sg.addEventListener("click", e => { const a = e.target.closest("a[data-c]"); if (!a) return; e.preventDefault(); location.hash = "country=" + a.dataset.c; location.reload(); });
  document.addEventListener("click", e => { if (!box.contains(e.target)) sg.hidden = true; });
})();
