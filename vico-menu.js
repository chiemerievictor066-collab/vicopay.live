/* =====================================================
   VicoPay Live — permanent Dashboard rail (green strip on the LEFT edge with the three dashes)
   Only the green three-dash button is shown (no strip).
   Tap the three dashes on the strip and a panel opens (about a quarter of the screen on a computer) listing every page of the website BY NAME. Tap a name and that page opens.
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
    "promotion-return.html", "verify-email.html", "verify-phone.html", "reset-password.html", "forgot-password.html"];
  if (window.top !== window.self) return;
  if (/^(admin|super-admin)/.test(here) || /-admin\.html$/.test(here) || NO_BUTTON.indexOf(here) !== -1) return;

  // [file, name shown]. Grouped. Admin pages are NOT here on purpose: they live inside Vehicle Admin.
  var PAGES = [
    ["Main", [
      ["home.html", "Home"], ["live-room.html", "Live Room"], ["watch-live.html", "Watch Live"], ["Go-Live.html", "Go Live"],
      ["followers.html", "Following"], ["profile.html", "My Profile"]
    ]],
    ["Live & Creators", [
      ["hosts.html", "Host Ranking"], ["gifters.html", "Gifter Ranking"], ["pk-battles.html", "PK Battles"], ["fan-club.html", "Fan Club"],
      ["product-live.html", "Go Live with a Product"], ["creator-partnership.html", "Creator Partnership"],
      ["host-wallet.html", "Host Wallet"]
    ]],
    ["VIP", [
      ["vip-watch.html", "VIP Watch Live"], ["vip-go-live.html", "VIP Go Live"], ["vip-profile.html", "My VIP"],
      ["vip-upgrade.html", "Upgrade to VIP"]
    ]],
    ["Wallet & Coins", [
      ["wallet.html", "Wallet"], ["vico-wallet.html", "Vico Wallet"], ["gifters-wallet.html", "Gifter Wallet"], ["buy-coin.html", "Buy Coins"],
      ["coin-history.html", "Coin History"], ["my-gifts.html", "My Gifts"]
    ]],
    ["Global Market", [
      ["global-market-community.html", "Global Market Community"], ["vico-versa.html", "Vico Versa"], ["vico-marketplace.html", "Marketplace"],
      ["vico-videos.html", "Videos"], ["vico-studio.html", "Vico Studio"], ["message.html", "Message"], ["vico-messages.html", "Chat"], ["calls.html", "Calls"],
      ["call-history.html", "Call History"], ["call-settings.html", "Call Settings"], ["vico-business-center.html", "Business Center"],
      ["global-enquiry.html", "Make an Enquiry"]
    ]],
    ["Advertising", [
      ["vico-ad-center.html", "Vico Ad Center"], ["ad-sense-home.html", "Ad Center Home"], ["personal-ads.html", "Personal Ads"],
      ["small-business-ads.html", "Small Business Ads"], ["company-ads.html", "Company Ads"], ["big-business-ads.html", "Big Business Ads"],
      ["national-ads.html", "National Ads"]
    ]],
    ["Competitions & Rewards", [
      ["campaigns.html", "Competitions"], ["campaign-apply.html", "Apply for a Competition"],       ["invite-friends.html", "Invite Friends"], ["forex.html", "Forex Academy"]
    ]],
    ["Help & Information", [
      ["help-center.html", "Help Center"], ["contact.html", "Contact"], ["about.html", "About Us"],
      ["community-guidelines.html", "Community Guidelines"], ["terms.html", "Terms of Service"], ["privacy.html", "Privacy Policy"]
    ]]

  ];

  function esc(t) { var d = document.createElement("div"); d.textContent = t == null ? "" : String(t); return d.innerHTML; }

  var RAIL = 0;   // width of the permanent green strip, in px

  var css = document.createElement("style");
  css.textContent =
    "html{padding-left:" + RAIL + "px!important;box-sizing:border-box;overflow-x:hidden}" +
    "#vmRail{position:fixed;top:0;left:0;bottom:0;width:" + RAIL + "px;z-index:9500;background:linear-gradient(180deg,#16a34a,#15803d);box-shadow:2px 0 10px rgba(0,60,20,.35);display:flex;flex-direction:column;align-items:center}" +
    "#vmBtn{width:" + RAIL + "px;height:54px;display:grid;place-items:center;padding:0;border:0;background:transparent;color:#fff;cursor:pointer;-webkit-tap-highlight-color:transparent;flex:none;margin-top:env(safe-area-inset-top,0px)}" +
    "#vmBtn:hover,#vmBtn:focus-visible{background:#ffffff26;outline:none}#vmBtn svg{width:26px;height:26px}" +
    "#vmShade{position:fixed;top:0;bottom:0;left:" + RAIL + "px;right:0;z-index:9600;background:rgba(8,6,30,.45);opacity:0;pointer-events:none;transition:opacity .22s}" +
    "#vmShade.open{opacity:1;pointer-events:auto}" +
    "#vmPanel{position:fixed;top:0;left:" + RAIL + "px;bottom:0;z-index:9700;width:max(300px,25vw);max-width:calc(100vw - " + RAIL + "px);background:#fff;color:#14224d;display:flex;flex-direction:column;" +
    "box-shadow:10px 0 34px rgba(20,10,80,.3);transform:translateX(-110%);transition:transform .25s ease;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;visibility:hidden}" +
    "#vmPanel.open{transform:none;visibility:visible}" +
    "#vmPanel .vm-head{display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 12px) 14px 12px;background:linear-gradient(135deg,#15803d,#16a34a);color:#fff}" +
    "#vmPanel .vm-title{font-weight:900;font-size:18px;margin-right:auto;letter-spacing:.2px}" +
    "#vmPanel .vm-x{width:34px;height:34px;border:0;border-radius:10px;background:#ffffff33;color:#fff;font-size:20px;line-height:1;cursor:pointer}" +
    "#vmPanel .vm-find{margin:10px 12px 4px;padding:10px 12px;border:1px solid #cfe9d8;border-radius:12px;font:inherit;font-size:14px;color:#14224d;background:#f4fbf6;outline:none}" +
    "#vmPanel .vm-find:focus{border-color:#16a34a}" +
    "#vmPanel .vm-list{flex:1;overflow-y:auto;padding:2px 8px 18px;-webkit-overflow-scrolling:touch}" +
    "#vmPanel .vm-g{margin:14px 8px 4px;font-size:11px;font-weight:900;letter-spacing:1.2px;text-transform:uppercase;color:#2f855a}" +
    "#vmPanel .vm-list a{display:block;padding:10px 12px;border-radius:10px;color:#14224d;text-decoration:none;font-weight:700;font-size:15px}" +
    "#vmPanel .vm-list a:hover,#vmPanel .vm-list a:focus-visible{background:#e6f6ec;color:#166534;outline:none}" +
    "#vmPanel .vm-list a.on{background:#16a34a;color:#fff}" +
    "#vmPanel .vm-none{padding:22px 14px;color:#5d7096;font-weight:700;text-align:center}" +
    "#vmPanel .vm-foot{position:relative;display:flex;align-items:center;justify-content:space-between;min-height:34px;padding:4px 10px calc(env(safe-area-inset-bottom,0px) + 4px);border-top:1px solid #e3efe7}" +
    "#vmPanel .vm-note{flex:1;font-size:12px;font-weight:700;color:#b42318;padding-left:4px;opacity:0;transition:opacity .2s}#vmPanel .vm-note.show{opacity:1}" +
    "#vmLock{width:26px;height:26px;display:grid;place-items:center;border:0;background:transparent;color:#14224d;opacity:.28;cursor:pointer;border-radius:8px;padding:0;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}" +
    "#vmLock:hover{opacity:.5}#vmLock svg{width:14px;height:14px}" +
    "#vmPanel .vm-acct{border-top:1px solid #e3efe7;padding:6px 8px;display:flex;flex-direction:column;gap:2px}#vmPanel .vm-acct a,#vmPanel .vm-acct button{display:block;text-align:left;width:100%;box-sizing:border-box;padding:10px 12px;border:0;border-radius:10px;background:transparent;color:#14224d;text-decoration:none;font:700 15px system-ui,sans-serif;cursor:pointer}#vmPanel .vm-acct a:hover,#vmPanel .vm-acct button:hover{background:#e6f6ec}#vmPanel .vm-acct .out{color:#b42318}" +
    "#vmPanel .vm-lockmsg{padding:26px 16px;text-align:center;color:#14224d;font-weight:700;line-height:1.5}#vmPanel .vm-lockmsg a{display:inline-block;margin-top:12px;background:#16a34a;color:#fff;text-decoration:none;font-weight:800;padding:11px 18px;border-radius:12px}" +
    "body.vm-lock{overflow:hidden}" +
    "@media print{#vmRail,#vmShade,#vmPanel{display:none!important}html{padding-left:0!important}}";
  document.head.appendChild(css);
  var ov = document.createElement("style");   // no green strip: only the green three-dash button is left
  ov.textContent = "#vmRail{background:none!important;box-shadow:none!important;width:0!important;pointer-events:none!important;overflow:visible!important}" +
    "#vmBtn{pointer-events:auto;position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:8px;width:44px;height:44px;margin:0!important;border-radius:12px;color:#16a34a!important;background:transparent!important;filter:drop-shadow(0 0 3px rgba(255,255,255,.95))}" +
    "#vmBtn:hover,#vmBtn:focus-visible{background:rgba(22,163,74,.15)!important}";
  document.head.appendChild(ov);

  var rail, btn, shade, panel, find, list, note, acct;

  // Who may use the menu: only someone signed in (email or Google sign-in).
  var gate = { state: "checking" };   // checking | ok | signin | verify
  function lockedHtml() {
    if (gate.state === "checking") return '<div class="vm-lockmsg">Checking your account…</div>';
    if (gate.state === "signin") return '<div class="vm-lockmsg">Please sign in to open the pages.<br><a href="join-now.html">Sign in</a></div>';
    return '<div class="vm-lockmsg">Please sign in again to open the pages.<br><a href="join-now.html">Sign in</a></div>';
  }
  function checkGate() {
    function go() {
      if (!window.VicoAuth || !VicoAuth.isSignedIn()) { gate.state = "signin"; return draw(); }
      var c = null; try { c = sessionStorage.getItem("vmGateOk"); } catch (e) { /* ignore */ }
      if (c === "1") { gate.state = "ok"; return draw(); }
      fetch("/api/vm/status").then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (d) {
        if (d && d.success) { gate.state = "ok"; try { sessionStorage.setItem("vmGateOk", "1"); } catch (e) { /* ignore */ } }
        else gate.state = (d && d.success) ? "verify" : "signin";
        draw();
      }).catch(function () { gate.state = "verify"; draw(); });
    }
    if (window.VicoAuth) return go();
    var sc = document.createElement("script"); sc.src = "auth.js"; sc.onload = go; sc.onerror = function () { gate.state = "signin"; draw(); }; document.head.appendChild(sc);
  }
  function draw() {
    if (!list) return;
    list.innerHTML = gate.state === "ok" ? listHtml(find ? find.value : "") : lockedHtml();
    if (find) find.style.display = gate.state === "ok" ? "" : "none";
    if (acct) acct.style.display = gate.state === "ok" ? "" : "none";
  }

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

  // Anything the page pins to the left edge of the screen (fixed headers, bottom bars, side buttons) would sit under the
  // green strip, so each one is moved over by the strip's width.
  function shift() {
    var all = document.body ? document.body.getElementsByTagName("*") : [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.__vmShifted || el === rail || (rail && rail.contains(el)) || el === shade || el === panel || (panel && panel.contains(el))) continue;
      var cs = getComputedStyle(el);
      if (cs.position !== "fixed") continue;
      var r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.left >= RAIL - 1) continue;
      el.__vmShifted = true;
      if (r.width >= window.innerWidth - 2) { el.style.left = RAIL + "px"; el.style.right = "0"; el.style.width = "auto"; el.style.maxWidth = "none"; }
      else { el.style.left = (r.left + RAIL) + "px"; el.style.right = "auto"; }
    }
  }

  function build() {
    if (document.getElementById("vmRail")) return;
    rail = document.createElement("nav"); rail.id = "vmRail"; rail.setAttribute("aria-label", "Dashboard");
    btn = document.createElement("button");
    btn.id = "vmBtn"; btn.type = "button"; btn.title = "Menu"; btn.setAttribute("aria-label", "Open menu"); btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    rail.appendChild(btn);
    shade = document.createElement("div"); shade.id = "vmShade";
    panel = document.createElement("aside"); panel.id = "vmPanel"; panel.setAttribute("aria-label", "Pages menu");
    panel.innerHTML =
      '<div class="vm-head"><div class="vm-title">VicoPay Menu</div><button type="button" class="vm-x" aria-label="Close menu">✕</button></div>' +
      '<input class="vm-find" type="search" placeholder="Find a page…" aria-label="Find a page" autocomplete="off">' +
      '<nav class="vm-list"></nav>' +
      '<div class="vm-acct"><a href="settings.html">⚙️ Settings</a><button type="button" class="out" id="vmOut">Sign out</button></div>' +
      '<div class="vm-foot"><span class="vm-note" role="status"></span>' +
      '<button type="button" id="vmLock" aria-label="Restricted" title="Restricted"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg></button></div>';
    document.body.appendChild(rail); document.body.appendChild(shade); document.body.appendChild(panel);
    find = panel.querySelector(".vm-find"); list = panel.querySelector(".vm-list"); note = panel.querySelector(".vm-note");
    acct = panel.querySelector(".vm-acct");
    draw(); checkGate();
    document.getElementById("vmOut").addEventListener("click", function () { try { sessionStorage.removeItem("vmGateOk"); } catch (e) { /* ignore */ } if (window.VicoAuth && VicoAuth.signOut) VicoAuth.signOut(); else location.href = "join-now.html"; });

    btn.addEventListener("click", function () { panel.classList.contains("open") ? close() : open(); });
    shade.addEventListener("click", close);
    panel.querySelector(".vm-x").addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel.classList.contains("open")) close(); });
    find.addEventListener("input", function () { draw(); });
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

    shift(); setTimeout(shift, 500); setTimeout(shift, 1500); setTimeout(shift, 3500);
    if (window.MutationObserver) {
      var t = null;
      new MutationObserver(function () { clearTimeout(t); t = setTimeout(shift, 250); }).observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.body) build(); else document.addEventListener("DOMContentLoaded", build);
})();
