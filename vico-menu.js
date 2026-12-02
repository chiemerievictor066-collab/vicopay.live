/* =====================================================
   VicoPay Live — Dashboard menu (the "three dashes" at the top right)
   Tap the three dashes and a panel slides in from the right (about a quarter of the screen on a
   computer) listing every page of the website BY NAME. Tap a name and that page opens.
   The server adds this script to every page automatically (see server.js), so a new page only needs
   one line in the PAGES list below.

   The small lock at the bottom corner of the panel is the private door to Vehicle Admin:
     - a normal tap only shows "This section is restricted."
     - owner's secret: PRESS AND HOLD the lock for about 2 seconds (or tap it 5 times quickly)
       and Vehicle Admin opens, where the admin password is asked.
   ===================================================== */
(function () {
  "use strict";
  if (window.__vicoMenu) return;
  window.__vicoMenu = true;

  var here = (location.pathname.split("/").pop() || "home.html").toLowerCase();

  // No menu button inside admin pages, inside the Vehicle Admin frames, or on broadcasting / calling screens
  // (the button would sit on top of their own End / Stop buttons).
  var NO_BUTTON = ["vehicle-admin.html", "go-live.html", "vip-go-live.html", "vip-stage.html", "product-live.html",
    "active-call.html", "incoming-call.html", "sms-test.html", "404.html", "commerce-return.html", "payment-success.html",
    "promotion-return.html", "verify-email.html", "reset-password.html", "forgot-password.html"];
  if (window.top !== window.self) return;
  if (/^(admin|super-admin)/.test(here) || /-admin\.html$/.test(here) || NO_BUTTON.indexOf(here) !== -1) return;

  // [file, name shown]. Grouped. Admin pages are NOT here on purpose: they live inside Vehicle Admin.
  var PAGES = [
    ["Main", [
      ["home.html", "Home"], ["live-room.html", "Live Room"], ["watch-live.html", "Watch Live"], ["Go-Live.html", "Go Live"],
      ["search.html", "Search"], ["followers.html", "Following"], ["profile.html", "My Profile"], ["vico-profile.html", "Vico Pay Profile"],
      ["live-room-dashboard.html", "Creator Dashboard"], ["settings.html", "Settings"]
    ]],
    ["Live & Creators", [
      ["hosts.html", "Host Ranking"], ["gifters.html", "Gifter Ranking"], ["pk-battles.html", "PK Battles"], ["fan-club.html", "Fan Club"],
      ["animal-filters.html", "Animal Filters"], ["product-live.html", "Go Live with a Product"], ["creator-partnership.html", "Creator Partnership"],
      ["host-wallet.html", "Live Room Wallet"], ["creator-withdrawal.html", "Withdrawal"], ["payout-setup.html", "Payout Account"]
    ]],
    ["VIP", [
      ["vip-watch.html", "VIP Watch Live"], ["vip-go-live.html", "VIP Go Live"], ["vip-profile.html", "My VIP"],
      ["vip-upgrade.html", "Upgrade to VIP"], ["vip-gift-shop.html", "VIP Gift Shop"]
    ]],
    ["Wallet & Coins", [
      ["wallet.html", "Wallet"], ["vico-wallet.html", "Vico Wallet"], ["gifters-wallet.html", "Gifter Wallet"], ["buy-coin.html", "Buy Coins"],
      ["coin-history.html", "Coin History"], ["gift-shop.html", "Gift Shop"], ["my-gifts.html", "My Gifts"]
    ]],
    ["Global Market", [
      ["global-market-community.html", "Global Market Community"], ["vico-versa.html", "Vico Versa"], ["vico-marketplace.html", "Marketplace"],
      ["vico-videos.html", "Videos"], ["vico-studio.html", "Vico Studio"], ["vico-messages.html", "Messages"], ["calls.html", "Calls"],
      ["call-history.html", "Call History"], ["call-settings.html", "Call Settings"], ["vico-business-center.html", "Business Center"],
      ["vico-trusted-business.html", "Trusted Business"], ["global-enquiry.html", "Make an Enquiry"]
    ]],
    ["Advertising", [
      ["vico-ad-center.html", "Vico Ad Center"], ["ad-sense-home.html", "Ad Center Home"], ["personal-ads.html", "Personal Ads"],
      ["small-business-ads.html", "Small Business Ads"], ["company-ads.html", "Company Ads"], ["big-business-ads.html", "Big Business Ads"],
      ["national-ads.html", "National Ads"]
    ]],
    ["Competitions & Rewards", [
      ["campaigns.html", "Competitions"], ["campaign-apply.html", "Apply for a Competition"], ["appreciation.html", "Appreciation Rewards"],
      ["invite-friends.html", "Invite Friends"], ["forex.html", "Forex Academy"], ["motivational-page.html", "Your Moment"]
    ]],
    ["Help & Information", [
      ["help-center.html", "Help Center"], ["contact.html", "Contact"], ["about.html", "About Us"],
      ["community-guidelines.html", "Community Guidelines"], ["terms.html", "Terms of Service"], ["privacy.html", "Privacy Policy"]
    ]],
    ["Account", [
      ["welcome-page.html", "Welcome"], ["join-now.html", "Sign In"], ["signup.html", "Create Account"]
    ]]
  ];

  function esc(t) { var d = document.createElement("div"); d.textContent = t == null ? "" : String(t); return d.innerHTML; }

  var css = document.createElement("style");
  css.textContent =
    "#vmBtn{position:fixed;top:calc(env(safe-area-inset-top,0px) + 6px);right:8px;z-index:9500;width:38px;height:38px;display:grid;place-items:center;padding:0;border:1px solid #ffffff66;border-radius:12px;" +
    "background:linear-gradient(135deg,#6d28d9,#2b5cff);color:#fff;box-shadow:0 4px 14px rgba(30,20,100,.4);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .15s}" +
    "#vmBtn:hover,#vmBtn:focus-visible{transform:scale(1.07)}#vmBtn svg{width:22px;height:22px}" +
    "#vmShade{position:fixed;inset:0;z-index:9600;background:rgba(8,6,30,.45);opacity:0;pointer-events:none;transition:opacity .22s}" +
    "#vmShade.open{opacity:1;pointer-events:auto}" +
    "#vmPanel{position:fixed;top:0;right:0;bottom:0;z-index:9700;width:max(300px,25vw);max-width:92vw;background:#fff;color:#14224d;display:flex;flex-direction:column;" +
    "box-shadow:-10px 0 34px rgba(20,10,80,.3);transform:translateX(104%);transition:transform .25s ease;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;visibility:hidden}" +
    "#vmPanel.open{transform:none;visibility:visible}" +
    "#vmPanel .vm-head{display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 12px) 14px 12px;background:linear-gradient(135deg,#4c1d95,#2b5cff);color:#fff}" +
    "#vmPanel .vm-title{font-weight:900;font-size:18px;margin-right:auto;letter-spacing:.2px}" +
    "#vmPanel .vm-x{width:34px;height:34px;border:0;border-radius:10px;background:#ffffff26;color:#fff;font-size:20px;line-height:1;cursor:pointer}" +
    "#vmPanel .vm-find{margin:10px 12px 4px;padding:10px 12px;border:1px solid #d9e1f7;border-radius:12px;font:inherit;font-size:14px;color:#14224d;background:#f6f8ff;outline:none}" +
    "#vmPanel .vm-find:focus{border-color:#6d28d9}" +
    "#vmPanel .vm-list{flex:1;overflow-y:auto;padding:2px 8px 18px;-webkit-overflow-scrolling:touch}" +
    "#vmPanel .vm-g{margin:14px 8px 4px;font-size:11px;font-weight:900;letter-spacing:1.2px;text-transform:uppercase;color:#7a6bb8}" +
    "#vmPanel .vm-list a{display:block;padding:10px 12px;border-radius:10px;color:#14224d;text-decoration:none;font-weight:700;font-size:15px}" +
    "#vmPanel .vm-list a:hover,#vmPanel .vm-list a:focus-visible{background:#efeaff;color:#4c1d95;outline:none}" +
    "#vmPanel .vm-list a.on{background:#6d28d9;color:#fff}" +
    "#vmPanel .vm-none{padding:22px 14px;color:#5d7096;font-weight:700;text-align:center}" +
    "#vmPanel .vm-foot{position:relative;display:flex;align-items:center;justify-content:space-between;min-height:34px;padding:4px 10px calc(env(safe-area-inset-bottom,0px) + 4px);border-top:1px solid #e8ecf8}" +
    "#vmPanel .vm-note{flex:1;font-size:12px;font-weight:700;color:#b42318;padding-left:4px;opacity:0;transition:opacity .2s}#vmPanel .vm-note.show{opacity:1}" +
    "#vmLock{width:26px;height:26px;display:grid;place-items:center;border:0;background:transparent;color:#14224d;opacity:.28;cursor:pointer;border-radius:8px;padding:0;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}" +
    "#vmLock:hover{opacity:.5}#vmLock svg{width:14px;height:14px}" +
    "body.vm-lock{overflow:hidden}" +
    "@media print{#vmBtn,#vmShade,#vmPanel{display:none!important}}";
  document.head.appendChild(css);

  var btn, shade, panel, find, list, note;

  function listHtml(q) {
    q = (q || "").trim().toLowerCase();
    var out = "", n = 0;
    PAGES.forEach(function (g) {
      var items = g[1].filter(function (p) { return !q || p[1].toLowerCase().indexOf(q) !== -1 || g[0].toLowerCase().indexOf(q) !== -1; });
      if (!items.length) return;
      out += '<div class="vm-g">' + esc(g[0]) + "</div>";
      items.forEach(function (p) {
        n++;
        out += '<a href="' + esc(p[0]) + '"' + (p[0].toLowerCase() === here ? ' class="on" aria-current="page"' : "") + ">" + esc(p[1]) + "</a>";
      });
    });
    return n ? out : '<div class="vm-none">No page with that name.</div>';
  }

  function open() {
    panel.classList.add("open"); shade.classList.add("open"); document.body.classList.add("vm-lock");
    btn.setAttribute("aria-expanded", "true");
    var on = list.querySelector("a.on"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "center" });
  }
  function close() {
    panel.classList.remove("open"); shade.classList.remove("open"); document.body.classList.remove("vm-lock");
    btn.setAttribute("aria-expanded", "false"); note.classList.remove("show");
  }

  function build() {
    if (document.getElementById("vmBtn")) return;
    btn = document.createElement("button");
    btn.id = "vmBtn"; btn.type = "button"; btn.title = "Menu"; btn.setAttribute("aria-label", "Open menu"); btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    shade = document.createElement("div"); shade.id = "vmShade";
    panel = document.createElement("aside"); panel.id = "vmPanel"; panel.setAttribute("aria-label", "Pages menu");
    panel.innerHTML =
      '<div class="vm-head"><div class="vm-title">VicoPay Menu</div><button type="button" class="vm-x" aria-label="Close menu">✕</button></div>' +
      '<input class="vm-find" type="search" placeholder="Find a page…" aria-label="Find a page" autocomplete="off">' +
      '<nav class="vm-list"></nav>' +
      '<div class="vm-foot"><span class="vm-note" role="status"></span>' +
      '<button type="button" id="vmLock" aria-label="Restricted" title="Restricted"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg></button></div>';
    document.body.appendChild(btn); document.body.appendChild(shade); document.body.appendChild(panel);
    find = panel.querySelector(".vm-find"); list = panel.querySelector(".vm-list"); note = panel.querySelector(".vm-note");
    list.innerHTML = listHtml("");

    btn.addEventListener("click", function () { panel.classList.contains("open") ? close() : open(); });
    shade.addEventListener("click", close);
    panel.querySelector(".vm-x").addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel.classList.contains("open")) close(); });
    find.addEventListener("input", function () { list.innerHTML = listHtml(find.value); });
    list.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (a && a.getAttribute("href") === here) { e.preventDefault(); close(); }   // already on this page
    });

    // ----- the private door: normal tap = "restricted"; hold ~2 s or tap 5 times = Vehicle Admin -----
    var lock = document.getElementById("vmLock"), timer = null, held = false, taps = [], noteTimer = null;
    function goAdmin() { location.href = "vehicle-admin.html"; }
    function start() { held = false; clearTimeout(timer); timer = setTimeout(function () { held = true; goAdmin(); }, 1900); }
    function stop() { clearTimeout(timer); }
    lock.addEventListener("pointerdown", start);
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { lock.addEventListener(ev, stop); });
    lock.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    lock.addEventListener("click", function () {
      if (held) return;
      var now = Date.now(); taps = taps.filter(function (t) { return now - t < 4000; }); taps.push(now);
      if (taps.length >= 5) { taps = []; goAdmin(); return; }
      note.textContent = "This section is restricted."; note.classList.add("show");
      clearTimeout(noteTimer); noteTimer = setTimeout(function () { note.classList.remove("show"); }, 2600);
    });

    place(); setTimeout(place, 700); setTimeout(place, 2200); window.addEventListener("resize", place);
  }

  // If one of the page's own buttons already sits in the top-right corner, slide the menu button to the left of it
  // so nothing is covered.
  function place() {
    if (!btn) return;
    btn.style.right = "8px";
    function blocker() {
      var r = btn.getBoundingClientRect(), pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 4, r.top + r.height / 2], [r.right - 4, r.top + r.height / 2], [r.left + r.width / 2, r.top + 4], [r.left + r.width / 2, r.bottom - 4]];
      for (var i = 0; i < pts.length; i++) {
        var stack = document.elementsFromPoint ? document.elementsFromPoint(pts[i][0], pts[i][1]) : [];
        for (var j = 0; j < stack.length; j++) {
          var el = stack[j];
          if (el === btn || el === shade || panel.contains(el) || el === document.body || el === document.documentElement) continue;
          var hit = el.closest && el.closest("a,button,input,select,textarea,[onclick],[role=button]");
          if (hit && hit !== btn && !panel.contains(hit)) return hit;
        }
      }
      return null;
    }
    for (var k = 0; k < 8; k++) {
      var h = blocker(); if (!h) return;
      var hr = h.getBoundingClientRect(), right = window.innerWidth - hr.left + 6;
      if (right > window.innerWidth * 0.6) { btn.style.right = "8px"; return; }   // not a small corner button: leave it be
      btn.style.right = right + "px";
    }
  }

  if (document.body) build(); else document.addEventListener("DOMContentLoaded", build);
})();
