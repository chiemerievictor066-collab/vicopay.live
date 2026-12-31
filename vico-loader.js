/* VicoPay loading sign: the spinning logo while anything is loading or being sent. */
(function () {
  if (window.VicoLoading) return;
  var box, img, label, count = 0, guard, lastTap = 0;
  new Image().src = "/vico-loading.gif";
  function build() {
    box = document.createElement("div");
    box.setAttribute("role", "status");
    box.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(3,12,32,.6);color:#fff;font:700 18px system-ui";
    img = document.createElement("img"); img.src = "/vico-loading.gif"; img.alt = "";
    img.style.cssText = "width:160px;height:160px;border-radius:50%;object-fit:cover";
    label = document.createElement("div"); box.appendChild(img); box.appendChild(label);
    document.body.appendChild(box);
  }
  function show(text) {
    if (!document.body) return;
    if (!box) build();
    img.style.display = ""; label.textContent = text || "Loading…"; box.style.display = "flex";
    clearTimeout(guard); guard = setTimeout(reset, 180000);
  }
  function reset() { count = 0; if (box) box.style.display = "none"; }
  function done(success) {
    count = Math.max(0, count - 1);
    if (count || !box) return;
    if (!success) return reset();
    img.style.display = "none"; label.textContent = "✅ Successful";
    setTimeout(function () { if (!count) reset(); }, 1200);
  }
  window.VicoLoading = { show: show, hide: reset };
  document.addEventListener("click", function () { lastTap = Date.now(); }, true);
  document.addEventListener("change", function () { lastTap = Date.now(); }, true);

  // Only things the person just asked for; background requests stay silent.
  function watch(method, url) {
    if (/^(GET|HEAD)$/i.test(method) || Date.now() - lastTap > 8000) return null;
    url = String(url);
    if (/(view|like|read|heartbeat|presence|typing|comment|ping|follow|reaction|seen)/i.test(url)) return null;
    var job = { upload: /(video|photo|media|upload|market|product|listing|promot|\/ads?\b)/i.test(url), shown: false };
    job.timer = setTimeout(function () { job.shown = true; count++; show(); }, 300);
    return job;
  }
  function finish(job, ok) {
    if (!job) return;
    clearTimeout(job.timer);
    if (job.shown) done(ok && job.upload);
  }
  var realFetch = window.fetch;
  window.fetch = function (input, init) {
    var job = watch((init && init.method) || (input && input.method) || "GET", (input && input.url) || input);
    return realFetch.apply(this, arguments).then(function (r) {
      if (job) r.clone().json().then(function (d) { finish(job, r.ok && d.success !== false); }, function () { finish(job, r.ok); });
      return r;
    }, function (e) { finish(job, false); throw e; });
  };
  var open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) { this._vl = [m, u]; return open.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function () {
    var x = this, job = x._vl && watch(x._vl[0], x._vl[1]);
    if (job) x.addEventListener("loadend", function () { var ok = x.status >= 200 && x.status < 300; try { if (JSON.parse(x.responseText).success === false) ok = false; } catch (e) {} finish(job, ok); });
    return send.apply(this, arguments);
  };
  // Opening another page
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target || a.hasAttribute("download") || e.metaKey || e.ctrlKey) return;
    setTimeout(function () {
      if (!e.defaultPrevented && a.origin === location.origin && a.pathname !== location.pathname) show();
    }, 0);
  });
  window.addEventListener("pageshow", reset);
  // Start Live: the logo replaces the "Connecting..." dots
  document.addEventListener("DOMContentLoaded", function () {
    if (typeof window.vicoConnecting === "function") window.vicoConnecting = function (on) { on ? show("Starting your live…") : reset(); };
  });
})();
