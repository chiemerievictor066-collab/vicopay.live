/* =====================================================
   VicoPay Live — "Install on device" floating button
   A green button that floats on the RIGHT side of every page until VicoPay is installed on the phone / tablet / computer.
   The server adds this script to every HTML page automatically (see server.js), so new pages need nothing.
   - Android / Windows / Mac / Chromebook (Chrome, Edge, Samsung Internet): one tap opens the browser's own install box.
   - iPhone / iPad (Safari) and other browsers that cannot install with one tap: the button shows the exact steps.
   - It keeps appearing on every page until VicoPay is installed. It is never shown inside the installed app,
     inside the Play Store app (TWA), or on admin / call screens.
   ===================================================== */
(function () {
  "use strict";
  if (window.__vicoInstallLoaded) return;
  window.__vicoInstallLoaded = true;

  var FLAG = "vicoInstalled";
  var here = (location.pathname.split("/").pop() || "").toLowerCase();

  // ---- 1) make sure the service worker is registered (browsers need it to treat VicoPay as an installable app,
  //         and it is what rings the phone for incoming calls when the app is closed) ----
  function registerWorker() {
    try {
      if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("/vico-sw.js", { scope: "/" }).catch(function () {});
    } catch (e) {}
  }

  // ---- 2) is VicoPay already installed / running as an app? ----
  function isStandalone() {
    try {
      if (window.matchMedia) {
        var modes = ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"];
        for (var i = 0; i < modes.length; i++) if (window.matchMedia("(display-mode: " + modes[i] + ")").matches) return true;
      }
    } catch (e) {}
    if (window.navigator.standalone === true) return true;                       // iPhone Home Screen app
    if (document.referrer && document.referrer.indexOf("android-app://") === 0) return true;   // Play Store (TWA) app
    return false;
  }
  function flagged() { try { return localStorage.getItem(FLAG) === "1"; } catch (e) { return false; } }
  function setFlag() { try { localStorage.setItem(FLAG, "1"); } catch (e) {} }
  function clearFlag() { try { localStorage.removeItem(FLAG); } catch (e) {} }

  // pages that must never be covered (admin tools, call screens)
  var HIDE = /^(admin|super-admin|vehicle-admin|campaign-.*-admin|incoming-call|active-call|sms-test)/;
  if (HIDE.test(here)) { registerWorker(); return; }

  registerWorker();
  if (isStandalone()) { setFlag(); return; }        // already the installed app: nothing to show, ever

  // ---- 3) which device is this? ----
  var ua = navigator.userAgent || "";
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var inApp = /FBAN|FBAV|Instagram|TikTok|Line\/|MicroMessenger|Snapchat|Twitter|; wv\)/i.test(ua);   // Facebook / Instagram / TikTok / WebView browsers cannot install apps
  var isSafariMac = /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua) && !isIOS;
  var isFirefox = /Firefox|FxiOS/.test(ua);

  var deferred = null, shown = false, btn = null, installedNow = false;

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();               // keep the browser's own mini-bar away; our floating button opens the same box
    deferred = e;
    clearFlag();                      // the browser says it is NOT installed (e.g. the person removed the app earlier)
    show();
  });
  window.addEventListener("appinstalled", function () {
    installedNow = true; deferred = null; setFlag(); hide(); closeSheet(); thanks();
  });
  // if the person installs and the app opens in its own window, this page may stay open in the browser: hide when mode changes
  try {
    var mq = window.matchMedia("(display-mode: standalone)");
    var onMq = function (e) { if (e.matches) { setFlag(); hide(); } };
    if (mq.addEventListener) mq.addEventListener("change", onMq); else if (mq.addListener) mq.addListener(onMq);
  } catch (e) {}

  // ---- 4) the button ----
  var css = document.createElement("style");
  css.textContent =
    "#vicoInstallBtn{position:fixed;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 88px);z-index:9500;display:inline-flex;align-items:center;gap:8px;" +
    "padding:12px 16px 12px 13px;border:2px solid #ffffffcc;border-radius:999px;background:linear-gradient(135deg,#22c55e,#15803d);color:#fff;" +
    "font:800 14px/1 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;letter-spacing:.1px;cursor:pointer;white-space:nowrap;" +
    "box-shadow:0 8px 22px rgba(21,128,61,.45),0 2px 6px rgba(0,0,0,.25);-webkit-tap-highlight-color:transparent;animation:vicoInstallPulse 2.4s ease-in-out infinite}" +
    "#vicoInstallBtn svg{width:20px;height:20px;flex:0 0 auto}" +
    "#vicoInstallBtn:hover,#vicoInstallBtn:focus-visible{filter:brightness(1.08);outline:3px solid #bbf7d0;outline-offset:2px}" +
    "#vicoInstallBtn:active{transform:scale(.97)}" +
    "@keyframes vicoInstallPulse{0%,100%{box-shadow:0 8px 22px rgba(21,128,61,.45),0 0 0 0 rgba(34,197,94,.55)}50%{box-shadow:0 8px 22px rgba(21,128,61,.45),0 0 0 11px rgba(34,197,94,0)}}" +
    "@media (prefers-reduced-motion:reduce){#vicoInstallBtn{animation:none}}" +
    "@media print{#vicoInstallBtn,#vicoInstallSheet,#vicoInstallToast{display:none!important}}" +
    "#vicoInstallSheet{position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center;background:rgba(3,10,40,.6);padding:0}" +
    "#vicoInstallSheet .box{width:100%;max-width:460px;background:#fff;color:#14224d;border-radius:22px 22px 0 0;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -10px 40px rgba(0,0,0,.35);font:500 15px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;max-height:88vh;overflow:auto}" +
    "@media(min-width:600px){#vicoInstallSheet{align-items:center}#vicoInstallSheet .box{border-radius:22px}}" +
    "#vicoInstallSheet h2{margin:0 0 4px;font-size:20px;font-weight:900;color:#0b3d91}" +
    "#vicoInstallSheet p{margin:6px 0}#vicoInstallSheet ol{margin:10px 0 4px;padding-left:22px}#vicoInstallSheet li{margin:7px 0}" +
    "#vicoInstallSheet .why{background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:9px 12px;margin:10px 0;font-size:14px;color:#065f46}" +
    "#vicoInstallSheet button{margin-top:12px;width:100%;border:0;border-radius:14px;padding:13px;font:800 16px system-ui,Arial;background:#16a34a;color:#fff;cursor:pointer}" +
    "#vicoInstallToast{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:100000;max-width:460px;margin:0 auto;background:#052e16;color:#fff;border-radius:14px;padding:13px 15px;font:600 14px/1.4 system-ui,Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4)}" +
    "#vicoInstallToast a{color:#86efac;font-weight:800}";
  document.head.appendChild(css);

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>';

  function show() {
    if (shown || installedNow || isStandalone() || flagged()) return;
    shown = true;
    var go = function () {
      if (document.getElementById("vicoInstallBtn")) return;
      btn = document.createElement("button");
      btn.id = "vicoInstallBtn"; btn.type = "button";
      btn.setAttribute("aria-label", "Install VicoPay on this device");
      btn.innerHTML = ICON + "<span>Install on device</span>";
      btn.addEventListener("click", onClick);
      document.body.appendChild(btn);
    };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
  }
  function hide() { shown = false; var b = document.getElementById("vicoInstallBtn"); if (b && b.parentNode) b.parentNode.removeChild(b); btn = null; }

  function onClick() {
    if (deferred) {
      var p = deferred; deferred = null;      // a browser prompt can only be used once
      try {
        p.prompt();
        (p.userChoice || Promise.resolve({})).then(function (c) {
          if (c && c.outcome === "accepted") { installedNow = true; setFlag(); hide(); thanks(); }
          // dismissed: the browser hands out a new prompt later (on the next page); the button stays on screen and shows the steps meanwhile
        });
      } catch (e) { openSheet(); }
      return;
    }
    openSheet();
  }

  // ---- 5) step-by-step sheet for browsers that cannot install with one tap ----
  function steps() {
    if (isIOS) {
      if (/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) return ["Open this page in <b>Safari</b> (iPhone only installs apps from Safari).", "Tap the <b>Share</b> button (square with an arrow).", "Scroll down and tap <b>Add to Home Screen</b>, then tap <b>Add</b>."];
      return ["Tap the <b>Share</b> button (square with an arrow) at the bottom of Safari.", "Scroll down and tap <b>Add to Home Screen</b>.", "Tap <b>Add</b>. VicoPay now sits on your home screen like any other app."];
    }
    if (inApp) return ["You are inside another app's browser (Facebook, Instagram, TikTok…), which cannot install apps.", "Tap the <b>⋮</b> or <b>…</b> menu and choose <b>Open in Chrome</b> / <b>Open in browser</b>.", "Then tap <b>Install on device</b> again."];
    if (isSafariMac) return ["In the Safari menu bar choose <b>File → Add to Dock…</b>.", "Click <b>Add</b>."];
    if (isFirefox) return ["Firefox cannot install web apps on this device.", "Open VicoPay in <b>Chrome</b> or <b>Edge</b> and tap <b>Install on device</b> there."];
    if (isAndroid) return ["Tap the browser menu <b>⋮</b> (top right).", "Tap <b>Install app</b> (or <b>Add to Home screen</b>).", "Tap <b>Install</b>. If you do not see it, open this page in <b>Chrome</b>."];
    return ["Click the <b>install icon</b> at the right end of the address bar (or the <b>⋮ / …</b> menu → <b>Install VicoPay</b>).", "Click <b>Install</b>. VicoPay then opens in its own window and can be pinned to your taskbar."];
  }
  function openSheet() {
    if (document.getElementById("vicoInstallSheet")) return;
    var s = document.createElement("div");
    s.id = "vicoInstallSheet"; s.setAttribute("role", "dialog"); s.setAttribute("aria-modal", "true"); s.setAttribute("aria-label", "Install VicoPay");
    s.innerHTML = '<div class="box"><h2>Install VicoPay</h2>' +
      '<p>Keep VicoPay on your device so you can open it in one tap and still hear incoming calls when the app is closed.</p>' +
      '<ol>' + steps().map(function (t) { return "<li>" + t + "</li>"; }).join("") + '</ol>' +
      '<div class="why">After installing, open VicoPay and allow <b>notifications</b> so call alerts can ring your device.</div>' +
      '<p style="font-size:13px;color:#5d7096">Already installed? Open VicoPay from your home screen or app list.</p>' +
      '<button type="button" id="vicoInstallClose">OK</button></div>';
    s.addEventListener("click", function (e) { if (e.target === s) closeSheet(); });
    document.body.appendChild(s);
    document.getElementById("vicoInstallClose").addEventListener("click", closeSheet);
    document.addEventListener("keydown", escClose);
  }
  function escClose(e) { if (e.key === "Escape") closeSheet(); }
  function closeSheet() { var s = document.getElementById("vicoInstallSheet"); if (s && s.parentNode) s.parentNode.removeChild(s); document.removeEventListener("keydown", escClose); }

  function thanks() {
    var t = document.createElement("div");
    t.id = "vicoInstallToast";
    t.innerHTML = 'VicoPay is installed. Open it from your home screen, then turn on call alerts in <a href="/call-settings.html">Call Settings</a>.';
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 9000);
  }

  // ---- 6) decide when to show ----
  // Chrome fires "beforeinstallprompt" by itself; every other browser (iPhone, Safari, Firefox, in-app browsers) gets the button straight away.
  // Chrome on Android can also tell us the app is already installed even when this page is open in a normal tab.
  function start() {
    var check = (navigator.getInstalledRelatedApps && navigator.getInstalledRelatedApps()) || Promise.resolve([]);
    check.then(function (apps) { if (apps && apps.length) setFlag(); }, function () {}).then(function () {
      if (flagged()) return;
      if ("onbeforeinstallprompt" in window) return;   // Chrome-type browsers announce it only when NOT installed
      show();           // always visible until installed; the click either opens the browser's install box or the steps sheet
    });
  }
  start();
})();
