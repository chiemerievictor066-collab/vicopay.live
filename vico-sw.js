// VicoPay service worker.
//   1) shows Vico Chat verification codes sent by Web Push (even when the page is closed);
//   2) INCOMING CALLS: rings the phone with a "VicoPay voice/video call" notification (Accept / Reject, vibration) when VicoPay is
//      closed or in the background, and clears it when the caller hangs up or someone answers. If VicoPay is open and visible, the page
//      shows its own full-screen call screen, so no second notification is shown.
// It stores nothing. (Installing VicoPay on the device is what lets the phone ring for calls while the app is closed.)
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
// A fetch listener is required by some browsers before they offer "Install app". It does not touch the request, so pages and APIs always come straight from the network.
// Network first; the saved copy of the video screen is used only when there is no connection.
self.addEventListener("fetch", function (e) {
  var p = new URL(e.request.url).pathname;
  if (e.request.method === "GET" && /\/(vico-watch\.html|auth\.js|vico-tabs\.js)$/.test(p))
    e.respondWith(fetch(e.request).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});

var ICON = "/vico-app-icon-192.png", BADGE = "/favicon-32x32.png";
var VIBE = [450, 60, 450, 60, 450, 60, 450, 360, 480, 60, 480, 60, 480, 60, 480];   // same rhythm as vicopay-ringtone

function closeTag(tag) { return self.registration.getNotifications({ tag: tag }).then(function (l) { l.forEach(function (n) { n.close(); }); }); }
function anyVisible() { return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (l) { return l.some(function (c) { return c.visibilityState === "visible"; }); }); }

self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = {}; }
  var info = d.data || {}, type = info.type || "";

  if (type === "call_incoming") {
    e.waitUntil(anyVisible().then(function (seen) {
      if (seen) return;   // VicoPay is open on screen: its own call screen is already ringing
      return self.registration.showNotification(d.title || "Incoming VicoPay call", {
        body: d.body || "VicoPay call", tag: d.tag || ("call-" + info.callId), renotify: true, requireInteraction: true, silent: false,
        vibrate: VIBE, icon: info.fromAvatar || ICON, badge: BADGE, timestamp: Date.now(),
        actions: [{ action: "reject", title: "Reject" }, { action: "accept", title: "Accept" }],
        data: { type: type, callId: info.callId, kind: info.kind, url: d.url || "incoming-call.html?call=" + encodeURIComponent(info.callId) }
      });
    }));
    return;
  }

  if (type === "call_end") {
    var tag = d.tag || ("call-" + info.callId), missed = info.status === "missed" || info.status === "cancelled";
    e.waitUntil(closeTag(tag).then(function () {
      if (missed) return self.registration.showNotification(d.title || "Missed call", { body: d.body || "", tag: "missed-" + info.callId, icon: info.fromAvatar || ICON, badge: BADGE, vibrate: [200, 100, 200], data: { url: "calls.html" } });
      // answered / declined elsewhere: nothing to show, but a push must never end silently, so show and remove at once
      return self.registration.showNotification("VicoPay", { tag: tag, silent: true }).then(function () { return closeTag(tag); });
    }));
    return;
  }

  var code = info.code ? String(info.code) : (d.code ? String(d.code) : "");
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      list.forEach(function (c) { if (code) c.postMessage({ type: "vm_code", code: code }); });
      return self.registration.showNotification(d.title || "VicoPay", {
        body: d.body || "", tag: d.tag || "vm", renotify: true, icon: ICON, badge: BADGE,
        data: { url: d.url || info.url || "vico-messages.html" }
      });
    })
  );
});

self.addEventListener("notificationclick", function (e) {
  var n = e.notification, d = n.data || {}; n.close();
  var url = d.url || "vico-messages.html";
  if (d.type === "call_incoming") {   // Accept / Reject buttons, or a tap on the notification itself
    var base = "incoming-call.html?call=" + encodeURIComponent(d.callId || "") + "&kind=" + encodeURIComponent(d.kind || "voice");
    url = e.action === "accept" ? base + "&action=accept" : e.action === "reject" ? base + "&action=reject" : base;
  }
  url = new URL(url, self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) if (list[i].url.split("#")[0] === url.split("#")[0] && "focus" in list[i]) return list[i].focus();
      return self.clients.openWindow(url);
    })
  );
});
