/* Vico Ad Center search: ANY product or service can be advertised.
   Type what you sell or offer. A listed job shows with its price; if it is not listed you still get a result:
   your advert is placed in the level that fits (one person selling a pen = Personal) at that level's starting price.
   Also used by search.html (VicoAdSearch.render). */
(function () {
  "use strict";
  var CSS = ".vas{width:94%;max-width:1160px;margin:14px auto}.vas form{display:flex;gap:8px}.vas input{flex:1;min-width:0;height:48px;border-radius:24px;border:1px solid #c5dcf7;padding:0 18px;font:inherit;background:#fff;color:#142b55}.vas button.go{border:0;border-radius:24px;padding:0 20px;background:linear-gradient(110deg,#087fe8,#5b3fd6);color:#fff;font-weight:800;cursor:pointer}" +
    ".vas .res{margin-top:12px;display:grid;gap:10px}.vas .card{background:#fff;border:1px solid #c5dcf7;border-radius:18px;padding:14px 16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}.vas .card.best{border:2px solid #087fe8;background:linear-gradient(160deg,#fff,#e8f2ff)}" +
    ".vas .card b{display:block;font-size:16px}.vas .card small{color:#5b6d93;font-weight:700}.vas .card .p{margin-left:auto;text-align:right;font-weight:900;color:#2a47b8}.vas .card a.pick{text-decoration:none;border-radius:14px;padding:10px 14px;background:#087fe8;color:#fff;font-weight:800;font-size:14px}" +
    ".vas h4{margin:14px 2px 2px;color:#2a47b8}.vas .lv{display:flex;flex-wrap:wrap;gap:8px}.vas .lv a{text-decoration:none;border:1px solid #c5dcf7;background:#fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:13px;color:#142b55}";
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(usd, ngn) { var usdMode = window.VicoCurrency && VicoCurrency.get() === "USD"; return usdMode ? "$" + usd : "₦" + Number(ngn).toLocaleString(); }
  function href(x) { return "ad-payment.html?level=" + encodeURIComponent(x.label) + "&category=" + encodeURIComponent(x.job) + (x.custom ? "&custom=1" : ""); }
  function render(box, d) {
    var h = "";
    if (d.suggestion) {
      var s = d.suggestion;
      h += '<div class="card best"><div><b>Advertise “' + esc(s.job) + '”</b><small>' + esc(s.label) + ' · your own product or service</small></div><div class="p">' + money(s.usd, s.ngn) + '</div><a class="pick" href="' + esc(href(s)) + '">Advertise this →</a></div>';
    }
    if (d.matches && d.matches.length) {
      h += "<h4>Jobs in the price list</h4>";
      d.matches.forEach(function (m) { h += '<div class="card"><div><b>' + esc(m.job) + '</b><small>' + esc(m.label) + ' · ' + esc(m.group) + '</small></div><div class="p">' + money(m.usd, m.ngn) + '</div><a class="pick" href="' + esc(href(m)) + '">Choose →</a></div>'; });
    }
    if (d.suggestion && d.levels) {
      h += "<h4>Not the right level? Advertise “" + esc(d.suggestion.job) + "” as…</h4><div class=\"lv\">";
      d.levels.forEach(function (l) { h += '<a href="' + esc(href({ label: l.label, job: d.suggestion.job, custom: true })) + '">' + esc(l.label) + " · from " + money(l.usd, l.ngn) + "</a>"; });
      h += "</div>";
    }
    box.innerHTML = h || '<div class="card">Type what you want to advertise.</div>';
  }
  function run(q, box) {
    q = String(q || "").trim(); if (q.length < 2) { box.innerHTML = '<div class="card">Type what you want to advertise, for example “selling pens”.</div>'; return Promise.resolve(); }
    box.innerHTML = '<div class="card">Searching…</div>';
    return fetch("/api/ads/search?q=" + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (d) { render(box, d); })
      .catch(function () { box.innerHTML = '<div class="card">Could not search right now. Please try again.</div>'; });
  }
  function mount(target, initial) {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    var w = document.createElement("section"); w.className = "vas";
    w.innerHTML = '<form><input type="search" placeholder="Search what you want to advertise (e.g. selling pens, cement, restaurant)" maxlength="80" enterkeyhint="search" aria-label="Search adverts"><button class="go" type="submit">Search</button></form><div class="res"></div>';
    target(w);
    var i = w.querySelector("input"), box = w.querySelector(".res");
    w.querySelector("form").onsubmit = function (e) { e.preventDefault(); run(i.value, box); };
    if (window.VicoCurrency) VicoCurrency.on(function () { if (i.value.trim().length > 1) run(i.value, box); });
    if (initial) { i.value = initial; run(initial, box); } else box.innerHTML = "";
    return w;
  }
  window.VicoAdSearch = { mount: mount, run: run, render: render };
  if (document.currentScript && /ad-search\.js/.test(document.currentScript.src) && !window.__vasManual) {
    var top = document.querySelector(".top, header, nav");
    mount(function (w) { if (top && top.parentNode) top.parentNode.insertBefore(w, top.nextSibling); else document.body.insertBefore(w, document.body.firstChild); });
  }
})();
