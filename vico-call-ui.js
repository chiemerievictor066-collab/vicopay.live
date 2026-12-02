/* VicoPay incoming calls on EVERY page.
   Loaded by auth.js for signed-in people. Keeps one quiet connection to the server; when someone calls you, a full-screen
   "VicoPay voice/video call" screen opens with the VicoPay ringtone and Accept / Reject buttons, wherever you are in VicoPay.
   (Not used on vico-messages.html and active-call.html: those pages already handle calls themselves.) */
(function () {
  "use strict";
  var page = (location.pathname.split("/").pop() || "").toLowerCase();
  var SKIP = ["vico-messages.html", "active-call.html", "incoming-call.html", "join-now.html", "signup.html", "forgot-password.html", "reset-password.html", "terms.html", "privacy.html", "welcome-page.html", "motivational-page.html"];
  if (SKIP.indexOf(page) >= 0 || window.__vicoCallUi) return;
  if (!window.VicoAuth || !VicoAuth.isSignedIn()) return;
  window.__vicoCallUi = true;
  var rs = document.createElement("script"); rs.src = "vico-ring.js"; document.head.appendChild(rs);   // ringtone + vibration

  var cur = null, ov = null, stopped = false, fails = 0, live = false, ctl = null, titleT = null, oldTitle = document.title;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function post(path) { return fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then(function (r) { return r.json().catch(function () { return {}; }); }).catch(function () { return {}; }); }

  var CSS = "#vcIn{position:fixed;inset:0;z-index:2147483000;display:none;flex-direction:column;align-items:center;justify-content:space-between;padding:calc(56px + env(safe-area-inset-top)) 24px calc(48px + env(safe-area-inset-bottom));background:radial-gradient(120% 70% at 50% 0,#1f3fd1 0,#0a1a6b 55%,#050f3d 100%);color:#fff;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;text-align:center}" +
    "#vcIn.on{display:flex}#vcIn .t{font-weight:700;opacity:.85;letter-spacing:.02em}#vcIn .av{width:150px;height:150px;border-radius:50%;margin:26px auto 18px;background:#16309a;display:grid;place-items:center;font-size:60px;font-weight:800;overflow:hidden;border:3px solid #ffffff55;animation:vcpulse 1.6s ease-out infinite}#vcIn .av img{width:100%;height:100%;object-fit:cover}" +
    "@keyframes vcpulse{0%{box-shadow:0 0 0 0 #4fa3ff99}100%{box-shadow:0 0 0 36px #4fa3ff00}}#vcIn h2{margin:0;font-size:30px}#vcIn p{margin:8px 0 0;opacity:.85;font-size:17px}" +
    "#vcIn .row{display:flex;gap:64px;justify-content:center;width:100%}#vcIn .row div{display:flex;flex-direction:column;align-items:center;gap:10px;font-weight:700}#vcIn button{width:76px;height:76px;border-radius:50%;border:0;font-size:32px;color:#fff;cursor:pointer;display:grid;place-items:center}" +
    "#vcIn .rej{background:#e5173f;box-shadow:0 10px 26px #e5173f88}#vcIn .acc{background:#19b84a;box-shadow:0 10px 26px #19b84a88;animation:vcshake 1.2s ease-in-out infinite}@keyframes vcshake{0%,100%{transform:rotate(0)}10%,30%{transform:rotate(-12deg)}20%,40%{transform:rotate(12deg)}50%{transform:rotate(0)}}" +
    "@media(prefers-reduced-motion:reduce){#vcIn .av,#vcIn .acc{animation:none}}";
  function build() {
    if (ov) return ov;
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    ov = document.createElement("div"); ov.id = "vcIn"; ov.setAttribute("role", "alertdialog"); ov.setAttribute("aria-label", "Incoming VicoPay call");
    ov.innerHTML = '<div class="t" id="vcK">VicoPay voice call…</div><div><div class="av" id="vcA"></div><h2 id="vcN"></h2><p id="vcS">is calling you</p></div>' +
      '<div class="row"><div><button class="rej" id="vcR" type="button" aria-label="Reject">✕</button>Reject</div><div><button class="acc" id="vcC" type="button" aria-label="Accept">📞</button>Accept</div></div>';
    document.body.appendChild(ov);
    ov.querySelector("#vcR").onclick = reject; ov.querySelector("#vcC").onclick = accept;
    return ov;
  }
  function ring() {
    if (window.VicoRing) VicoRing.start();
    var on = false; titleT = setInterval(function () { on = !on; document.title = on ? "📞 Incoming VicoPay call" : oldTitle; }, 900);
  }
  function hush() { if (window.VicoRing) VicoRing.stop(); clearInterval(titleT); titleT = null; document.title = oldTitle; }
  function show(d) {
    if (cur || !d || !d.callId) return;
    cur = { id: d.callId, kind: d.kind === "video" ? "video" : "voice" };
    var f = d.from || {}, o = build();
    o.querySelector("#vcK").textContent = "VicoPay " + (cur.kind === "video" ? "video" : "voice") + " call…";
    o.querySelector("#vcN").textContent = f.displayName || f.handle || "VicoPay user";
    o.querySelector("#vcA").innerHTML = f.avatar ? '<img alt="" src="' + esc(f.avatar) + '">' : esc(String(f.displayName || "?").charAt(0).toUpperCase());
    o.classList.add("on"); ring();
    setTimeout(function () { if (cur && cur.id === d.callId) dismiss(); }, Number(d.expiresInMs) > 0 ? Number(d.expiresInMs) + 1500 : 48000);
  }
  function dismiss() { cur = null; hush(); if (ov) ov.classList.remove("on"); }
  function reject() { var c = cur; if (!c) return; dismiss(); post("/api/vm/calls/" + encodeURIComponent(c.id) + "/decline"); }
  function accept() { var c = cur; if (!c) return; hush(); location.href = "active-call.html?call=" + encodeURIComponent(c.id) + "&kind=" + c.kind + "&incoming=1"; }
  function onEvent(ev, d) {
    if (ev === "call_incoming") show(d);
    else if (ev === "call_update" && cur && d && d.callId === cur.id && d.status !== "ringing") dismiss();   // caller hung up, someone else answered, or it timed out
  }

  // ---- one open connection; when it is down we ask every few seconds instead ----
  function connect() {
    if (stopped || live) return; live = true; ctl = new AbortController();
    fetch("/api/vm/stream", { signal: ctl.signal, headers: { Accept: "text/event-stream" } }).then(function (res) {
      if (res.status === 401 || res.status === 403) { stopped = true; throw new Error("not allowed"); }   // not signed in or account not active yet: stay quiet
      if (!res.ok || !res.body) throw new Error("stream " + res.status);
      fails = 0; var rd = res.body.getReader(), dec = new TextDecoder(), buf = "";
      function pump() {
        return rd.read().then(function (r) {
          if (r.done) throw new Error("closed");
          buf += dec.decode(r.value, { stream: true }); var i;
          while ((i = buf.indexOf("\n\n")) >= 0) {
            var frame = buf.slice(0, i); buf = buf.slice(i + 2); var ev = "", data = "";
            frame.split("\n").forEach(function (l) { if (l.indexOf("event:") === 0) ev = l.slice(6).trim(); else if (l.indexOf("data:") === 0) data += l.slice(5).trim(); });
            if (ev) { var d = null; try { d = data ? JSON.parse(data) : {}; } catch (e) { } onEvent(ev, d); }
          }
          return pump();
        });
      }
      return pump();
    }).catch(function () { }).then(function () { live = false; if (!stopped) setTimeout(connect, Math.min(15000, 1500 * (++fails))); });
  }
  setInterval(function () {
    if (stopped || live || cur) return;
    fetch("/api/vm/calls/incoming").then(function (r) { return r.json(); }).then(function (d) { if (d && d.success && d.calls && d.calls.length) show({ callId: d.calls[0].callId, kind: d.calls[0].kind, from: d.calls[0].from }); }).catch(function () { });
  }, 6000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && !live && !stopped) connect(); });
  connect();
})();
