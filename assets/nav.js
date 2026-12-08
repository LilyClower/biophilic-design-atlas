// Site navigation, written in one place. To hide a page: delete its line below (and its .html file if you like).
(function(){
  const PAGES = [
    ["index.html",    "Globe"],
    ["explore.html",  "Database"],
    ["insights.html", "Insights"],
    ["methods.html",  "Methods"],
  ];
  const here = location.pathname.split("/").pop() || "index.html";
  const nav = document.createElement("nav"); nav.className = "nav";
  nav.innerHTML = '<a class="brand" href="index.html">Biophilic Design Atlas</a>' +
    '<span class="jbd-items">' + PAGES.map(([h,t]) => `<a class="item" href="${h}"${h===here?' aria-current="page"':''}>${t}</a>`).join("") + '</span>';
  document.body.prepend(nav);
  // JBD theme: green footer band with the same links
  const foot = document.createElement("footer"); foot.className = "jbd-foot";
  foot.innerHTML = '<div class="t">Biophilic Design Atlas</div><nav aria-label="Footer">' +
    PAGES.map(([h,t]) => `<a href="${h}">${t}</a>`).join("") + '</nav><div class="s">The Journal of Biophilic Design</div>';
  document.body.append(foot);
})();
