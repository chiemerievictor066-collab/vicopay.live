/* TikTok/Bigo-style navigation: scrolling tabs on top, five buttons at the bottom. */
(function () {
  var here = (location.pathname.split("/").pop() || "home.html").toLowerCase();
  if (here === "home.html") document.querySelectorAll('a[href="vico-studio.html"]').forEach(function (a) { a.href = "vico-watch.html"; });
  document.querySelectorAll('a[href="vico-videos.html"]').forEach(function (a) { a.href = "vico-watch.html"; });
  var TOP = [["followers.html","Following"],["home.html","For You"],["vico-marketplace.html","Marketplace"],["hosts.html","Hosts"],["gifters.html","Gifters"],["pk-battles.html","PK"],["global-market-community.html","Community"],["vico-versa.html","Vico Versa"]];
  var BOT = [["home.html","Home"],["live-room.html","Live"],["Go-Live.html","＋ Go Live"],["vico-messages.html","Chat"],["profile.html","Profile"]];
  function bar(cls, list) {
    var n = document.createElement("nav"); n.className = cls;
    list.forEach(function (p) {
      var a = document.createElement("a"); a.href = p[0]; a.textContent = p[1];
      if (p[0].toLowerCase() === here) a.className = "on";
      n.appendChild(a);
    });
    return n;
  }
  var s = document.createElement("style");
  s.textContent = ".vt-top,.vt-bot{display:flex;background:#061633;font:600 15px system-ui,sans-serif;z-index:900}" +
    ".vt-top{overflow-x:auto;scrollbar-width:none;gap:4px;padding:0 8px;position:sticky;top:0}" +
    ".vt-top a{flex:none;padding:14px 12px;color:#9fb6da;text-decoration:none;border-bottom:3px solid transparent}" +
    ".vt-top a.on{color:#fff;border-color:#22d3ee}" +
    ".vt-bot{position:fixed;left:0;right:0;bottom:0;padding-bottom:env(safe-area-inset-bottom)}" +
    ".vt-bot a{flex:1;text-align:center;padding:17px 2px;color:#9fb6da;text-decoration:none;font-size:13px}" +
    ".vt-bot a.on{color:#22d3ee}body{padding-bottom:calc(64px + env(safe-area-inset-bottom))!important}";
  document.head.appendChild(s);
  var old = document.querySelector("body > header");
  var top = bar("vt-top", TOP);
  if (old && here === "home.html") old.after(top); else document.body.prepend(top);
  if (!document.querySelector(".gm-bar")) document.body.appendChild(bar("vt-bot", BOT));
  var bell = document.createElement("a"); bell.href = "notifications.html"; bell.textContent = "🔔";
  bell.style.cssText = "position:sticky;right:0;order:99;background:#061633;margin-left:auto";
  bell.setAttribute("aria-label", "Notifications"); top.appendChild(bell);
  var token = window.VicoAuth && VicoAuth.getToken && VicoAuth.getToken();
  fetch("/api/notifications", token ? { headers: { Authorization: "Bearer " + token } } : {}).then(function (r) { return r.json(); })
    .then(function (d) { if (d && d.unread > 0) bell.textContent = "🔔 " + d.unread; }).catch(function () {});
  var on = top.querySelector(".on"); if (on) top.scrollLeft = on.offsetLeft - 80;
  // sponsor message inviting people to advertise (at most once every 10 minutes)
  var last = 0; try { last = +localStorage.getItem("vicoSponsorAt") || 0; } catch (e) {}
  if (here !== "vico-ad-center.html" && Date.now() - last > 600000) setTimeout(function () {
    try { localStorage.setItem("vicoSponsorAt", Date.now()); } catch (e) {}
    var box = document.createElement("div");
    box.style.cssText = "position:fixed;left:10px;right:10px;bottom:150px;z-index:9400;display:flex;gap:10px;align-items:center;padding:12px;border-radius:14px;background:#fff;color:#000;box-shadow:0 6px 24px #0006;font:600 14px system-ui";
    box.innerHTML = '<a href="vico-ad-center.html" style="flex:1;color:#000;text-decoration:none"><small>Sponsored</small><br>Advertise your product on VicoPay</a><button type="button" aria-label="Close" style="border:0;background:#eee;border-radius:50%;width:32px;height:32px">✕</button>';
    box.querySelector("button").onclick = function () { box.remove(); };
    document.body.appendChild(box); setTimeout(function () { box.remove(); }, 12000);
  }, 5000);
  window.addEventListener("offline", function () {
    if (here === "vico-watch.html") return;
    var a = document.createElement("a"); a.href = "vico-watch.html#offline"; a.textContent = "No data? Tap to watch your offline videos";
    a.style.cssText = "position:fixed;left:10px;right:10px;bottom:80px;z-index:9500;padding:14px;border-radius:12px;background:#ffd43b;color:#000;font:700 14px system-ui;text-align:center";
    document.body.appendChild(a); window.addEventListener("online", function () { a.remove(); }, { once: true });
  });
})();
