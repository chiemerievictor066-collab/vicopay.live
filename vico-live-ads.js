/* =====================================================
   Vico Pay Live - "Sponsored" advert cards inside live rooms
   Adverts that were verified and published automatically (vico-ad-publish.js) rotate here while people watch a live.
   A small card appears every ~45 seconds, can be closed with the X, and never covers the video controls.
   Add to a live page just before </body>:   <script src="vico-live-ads.js"></script>
   ===================================================== */
(function () {
  "use strict";
  if (window.__vicoLiveAds || window.top !== window.self) return;
  window.__vicoLiveAds = true;
  var CSS = "#vlAd{position:fixed;left:10px;bottom:calc(150px + env(safe-area-inset-bottom,0px));z-index:9300;width:min(260px,72vw);display:none;gap:10px;align-items:center;padding:9px 30px 9px 9px;background:rgba(10,16,40,.88);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:16px;box-shadow:0 8px 22px rgba(0,0,0,.45);font:13px/1.35 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;animation:vlIn .35s ease-out}" +
    "#vlAd.on{display:flex}#vlAd img{width:56px;height:56px;border-radius:12px;object-fit:cover;background:#1e2a5a;flex:none}" +
    "#vlAd .t{min-width:0}#vlAd small{display:block;color:#ffd24d;font-weight:800;font-size:10.5px;letter-spacing:.5px}#vlAd b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#vlAd span.d{display:block;color:#cfd8f5;font-size:11.5px;max-height:2.7em;overflow:hidden}" +
    "#vlAd .go{display:inline-block;margin-top:4px;margin-right:6px;padding:5px 11px;border-radius:14px;border:0;background:#2a8cff;color:#fff;font-weight:800;font-size:12px;text-decoration:none;cursor:pointer}" +
    "#vlAd .x{position:absolute;right:5px;top:4px;width:24px;height:24px;border:0;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;font-size:12px;cursor:pointer}" +
    "@keyframes vlIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){#vlAd{animation:none}}";
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  var box = null, ads = [], idx = 0, hideUntil = 0, timer = 0;
  function esc(t) { var d = document.createElement("div"); d.textContent = t == null ? "" : String(t); return d.innerHTML; }
  function url(a) { return a.listingId ? "vico-product.html?id=" + a.listingId : a.videoId ? "vico-videos.html?v=" + a.videoId : ""; }
  function show() {
    if (document.hidden || Date.now() < hideUntil || !ads.length) return;
    var a = ads[idx++ % ads.length];
    if (!box) { box = document.createElement("div"); box.id = "vlAd"; box.setAttribute("role", "complementary"); box.setAttribute("aria-label", "Sponsored advert"); document.body.appendChild(box); }
    var u = url(a), tel = String(a.phone || "").replace(/[^0-9+]/g, "");
    box.innerHTML = '<img alt="" src="' + esc(a.imageUrl) + '" onerror="this.style.visibility=\'hidden\'"><div class="t"><small>SPONSORED</small><b>' + esc(a.name) + '</b><span class="d">' + esc(a.text) + '</span>' +
      (u ? '<a class="go" href="' + esc(u) + '" target="_blank" rel="noopener">View</a>' : "") + (tel ? '<a class="go" style="background:#16a34a" href="tel:' + esc(tel) + '">Call</a>' : "") + '</div><button class="x" type="button" aria-label="Close advert">✕</button>';
    box.querySelector(".x").onclick = function () { box.classList.remove("on"); hideUntil = Date.now() + 5 * 60000; };
    box.classList.add("on"); setTimeout(function () { if (box) box.classList.remove("on"); }, 14000);   // shows for 14 seconds, then rests
  }
  function load() { fetch("/api/ads/live-slot").then(function (r) { return r.json(); }).then(function (d) { ads = (d && d.ads) || []; }).catch(function () { }); }
  load(); setInterval(load, 120000);
  setTimeout(show, 20000); timer = setInterval(show, 45000);
})();
