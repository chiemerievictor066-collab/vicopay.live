/* =====================================================
   Vico Pay Live - "Vico Chat" button for live, video and picture pages
   Tap it and the Vico chat page opens in the lower part of the screen, but ONLY the messaging page is shown
   (no Message / Chat / Call tabs and no call buttons). The live or video keeps playing above it.
   Paid from the VicoPay wallet like every message (see vico-messages.js). The full Vico Chat page (vico-messages.html) is unchanged:
   that is where people chat freely and make calls.

   Add to any page, just before </body>:   <script src="vico-chat-button.js"></script>
   The page can say who the button messages:  window.VicoChatHandle = "username"   or   window.VicoChatHandle = function(){ return "username"; }
   (the live feeds already do this for the live being watched). With no name, the person types the username they want to message.
   Also replaces window.openLiveChat(handle), so the older chat buttons on the live pages open the same messaging-only window.
   ===================================================== */
(function () {
  "use strict";
  if (window.__vicoChatButton) return;
  if (window.top !== window.self) return;            // never inside another page's frame (e.g. the messaging window itself)
  window.__vicoChatButton = true;

  var css = document.createElement("style");
  css.textContent =
    "#lcFloat{display:none!important}" +             // the older small round chat button: replaced by this one
    "#vcBtn{position:fixed;left:12px;bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:9400;display:inline-flex;align-items:center;gap:7px;border:2px solid #fff;border-radius:26px;padding:10px 15px;font:800 14px/1 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#fff;cursor:pointer;background:linear-gradient(135deg,#2a8cff,#0b5fe0);box-shadow:0 6px 18px rgba(0,0,0,.45);-webkit-tap-highlight-color:transparent}" +
    "#vcBtn:active{transform:scale(.97)}" +
    "#vcSheet{position:fixed;left:0;right:0;bottom:0;z-index:9600;height:82dvh;max-height:calc(100dvh - 40px);display:none;flex-direction:column;background:#fff;border-radius:18px 18px 0 0;overflow:hidden;box-shadow:0 -10px 40px rgba(0,0,0,.5)}" +
    "#vcSheet.on{display:flex}" +
    "#vcSheet .vch{flex:none;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;background:linear-gradient(135deg,#0b5fe0,#062a75);color:#fff;font:800 15px system-ui,Arial,sans-serif}" +
    "#vcSheet .vch button{width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.22);color:#fff;font-size:16px;cursor:pointer}" +
    "#vcSheet iframe{flex:1;min-height:0;border:0;width:100%;background:#fff}" +
    "@media(min-width:700px){#vcSheet{left:auto;right:16px;width:420px;border-radius:18px 18px 0 0}}";
  document.head.appendChild(css);

  var sheet = null, frame = null, lastUrl = "";

  function handleNow() {
    var h = window.VicoChatHandle;
    try {
      if (typeof h === "function") h = h();
      if (!h && typeof cur !== "undefined" && cur && cur.room && cur.room.handle) h = cur.room.handle;   // live feeds: the live on screen
    } catch (e) { h = ""; }
    h = String(h || "").trim().replace(/^@/, "");
    return /^[A-Za-z0-9_.-]{1,40}$/.test(h) ? h : "";
  }
  function build() {
    sheet = document.createElement("div"); sheet.id = "vcSheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-label", "Vico Chat messages");
    sheet.innerHTML = '<div class="vch"><span>💬 Vico Chat · Message</span><button type="button" aria-label="Close messages">✕</button></div><iframe title="Vico Chat messages"></iframe>';
    document.body.appendChild(sheet); frame = sheet.querySelector("iframe");
    sheet.querySelector("button").onclick = function () { sheet.classList.remove("on"); };
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") sheet.classList.remove("on"); });
  }
  function open(handle) {
    if (!sheet) build();
    var h = String(handle || "").trim().replace(/^@/, "") || handleNow();
    var u = "vico-messages.html?only=message" + (h ? "&to=" + encodeURIComponent(h) : "");
    if (u !== lastUrl) { frame.src = u; lastUrl = u; }
    sheet.classList.add("on");
  }
  window.openLiveChat = open;                         // the old chat buttons on the live pages now open the messaging-only window too
  window.openVicoMessage = open;

  function addButton() {
    if (document.getElementById("vcBtn")) return;
    var b = document.createElement("button"); b.id = "vcBtn"; b.type = "button"; b.setAttribute("aria-label", "Open Vico Chat to send a message");
    b.innerHTML = "<span aria-hidden=\"true\">💬</span>Vico Chat"; b.onclick = function () { open(); };
    document.body.appendChild(b);
  }
  if (document.body) addButton(); else document.addEventListener("DOMContentLoaded", addButton);
})();
