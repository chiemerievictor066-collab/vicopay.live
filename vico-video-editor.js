/* =====================================================
   Vico Pay Live - SIMPLE VIDEO EDITOR (used by Vico Videos before posting)
   Just three easy tools, like the TikTok basics:
     1) Cut     - choose where the video starts and ends (also lets you shorten a video that is over 90 seconds)
     2) Text    - caption, quote, or your phone number in the middle of the screen; drag it where you want it
     3) Filter  - a few looks (Warm, Cool, Black & white, Vivid, Fade, Moody)
   The edited video is saved in the browser (MediaRecorder), so nothing new is needed on the server.

   VicoEditor.supported()                      -> true when this browser can save an edited video
   VicoEditor.open(file, { needEdit }, done)   -> done({ file, durationSec, thumb })  (the original file if nothing was changed)
   ===================================================== */
(function () {
  "use strict";
  if (window.VicoEditor) return;

  var MAXS = 90, MAXMB = 30;
  var FILTERS = [
    { id: "none", name: "Normal", css: "none" },
    { id: "warm", name: "Warm", css: "sepia(.35) saturate(1.3) hue-rotate(-10deg) brightness(1.05)" },
    { id: "cool", name: "Cool", css: "saturate(1.1) hue-rotate(15deg) brightness(1.03) contrast(1.05)" },
    { id: "bw", name: "Black & white", css: "grayscale(1) contrast(1.1)" },
    { id: "vivid", name: "Vivid", css: "saturate(1.7) contrast(1.12)" },
    { id: "fade", name: "Fade", css: "contrast(.85) brightness(1.1) saturate(.8)" },
    { id: "moody", name: "Moody", css: "brightness(.85) contrast(1.2) saturate(.9)" }
  ];
  var COLORS = ["#ffffff", "#ffd93d", "#ff4d8d", "#4ade80", "#38bdf8", "#000000"];
  var FONT = "system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";

  function supported() {
    var AC = window.AudioContext || window.webkitAudioContext;
    return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && AC);
  }
  function fmt(t) { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2); }
  function esc(t) { var d = document.createElement("div"); d.textContent = t == null ? "" : String(t); return d.innerHTML; }

  /* ---- text layout shared by the preview and the saved video, so what you see is what you get ---- */
  var mctx = document.createElement("canvas").getContext("2d");
  function fontOf(px) { return "800 " + px + "px " + FONT; }
  function layout(text, px, maxW) {
    mctx.font = fontOf(px);
    var out = [];
    String(text || "").split("\n").forEach(function (para) {
      var words = para.split(" "), line = "";
      words.forEach(function (w) {
        var test = line ? line + " " + w : w;
        if (mctx.measureText(test).width <= maxW || !line) {
          if (mctx.measureText(test).width > maxW) {            // one very long word: break it by letters
            var chunk = "";
            Array.from(test).forEach(function (ch) { if (mctx.measureText(chunk + ch).width > maxW && chunk) { out.push(chunk); chunk = ch; } else chunk += ch; });
            line = chunk;
          } else line = test;
        } else { out.push(line); line = w; }
      });
      out.push(line);
    });
    return out.length ? out : [""];
  }

  function css() {
    if (document.getElementById("veCss")) return;
    var s = document.createElement("style"); s.id = "veCss";
    s.textContent =
      ".ve{position:fixed;inset:0;z-index:10000;background:#0b0b12;color:#fff;display:flex;flex-direction:column;font-family:" + FONT + ";padding-top:env(safe-area-inset-top)}" +
      ".ve button{font-family:inherit;cursor:pointer}" +
      ".ve-top{display:flex;align-items:center;gap:10px;padding:10px 12px;flex:none}" +
      ".ve-top b{flex:1;text-align:center;font-size:16px}" +
      ".ve-x{width:40px;height:40px;border-radius:50%;border:0;background:#ffffff1f;color:#fff;font-size:18px}" +
      ".ve-ok{border:0;border-radius:20px;padding:10px 20px;font-weight:800;font-size:15px;background:#fe2c55;color:#fff}" +
      ".ve-wrap{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:4px 10px}" +
      ".ve-st{position:relative;background:#000;overflow:hidden;border-radius:12px;touch-action:none}" +
      ".ve-st video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}" +
      ".ve-tx{position:absolute;inset:0}" +
      ".vt{position:absolute;transform:translate(-50%,-50%);font-weight:800;line-height:1.25;text-align:center;white-space:pre;color:#fff;text-shadow:0 .05em .12em rgba(0,0,0,.85);cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;border-radius:.35em}" +
      ".vt.bg{background:rgba(0,0,0,.55);padding:.25em .5em}" +
      ".vt.sel{outline:2px dashed #fff}" +
      ".ve-play{position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:0;background:#0009;color:#fff;font-size:26px;display:none}" +
      ".ve-st.paused .ve-play{display:block}" +
      ".ve-tabs{display:flex;gap:6px;padding:8px 10px 0;flex:none}" +
      ".ve-tabs button{flex:1;border:0;border-radius:12px 12px 0 0;padding:11px 6px;font-weight:800;font-size:14px;background:#1a1a26;color:#b8b8cc}" +
      ".ve-tabs button.on{background:#262638;color:#fff}" +
      ".ve-pane{flex:none;background:#262638;padding:12px 14px calc(14px + env(safe-area-inset-bottom));min-height:150px;max-height:40dvh;overflow:auto}" +
      ".ve-pane label{display:block;font-size:12.5px;font-weight:700;color:#b8b8cc;margin:8px 0 4px}" +
      ".ve-pane input[type=range]{width:100%}" +
      ".ve-pane textarea{width:100%;border-radius:12px;border:1px solid #44445f;background:#14141f;color:#fff;font:inherit;font-size:16px;padding:10px;resize:none}" +
      ".ve-row{display:flex;gap:8px;flex-wrap:wrap}" +
      ".ve-chip{border:1px solid #44445f;background:#14141f;color:#fff;border-radius:18px;padding:9px 14px;font-weight:700;font-size:14px}" +
      ".ve-chip.on{background:#fe2c55;border-color:#fe2c55}" +
      ".ve-sw{width:30px;height:30px;border-radius:50%;border:2px solid #fff6;padding:0}.ve-sw.on{border-color:#fff;box-shadow:0 0 0 2px #fe2c55}" +
      ".ve-hint{color:#b8b8cc;font-size:13px;margin:6px 0 0}" +
      ".ve-del{border:0;background:none;color:#ff6b81;font-weight:800;font-size:14px;padding:8px 4px}" +
      ".ve-time{display:flex;justify-content:space-between;font-weight:800;font-size:14px}" +
      ".ve-busy{position:absolute;inset:0;z-index:5;background:#0b0b12f2;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:30px;text-align:center}" +
      ".ve-busy.on{display:flex}.ve-busy b{font-size:18px}.ve-busy small{color:#b8b8cc;font-size:14px}" +
      ".ve-bar{width:min(300px,80vw);height:8px;border-radius:8px;background:#ffffff26;overflow:hidden}.ve-bar i{display:block;height:100%;width:0;background:#fe2c55}" +
      ".ve-err{color:#ff8a9b;font-weight:700;font-size:14px;min-height:18px}";
    document.head.appendChild(s);
  }

  function open(file, opts, done) {
    opts = opts || {};
    css();
    var url = URL.createObjectURL(file);
    var st = { items: [], sel: -1, filter: "none", start: 0, end: 0, dur: 0, tab: "cut", busy: false, abort: false };
    var root = document.createElement("div"); root.className = "ve"; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Edit video");
    root.innerHTML =
      '<div class="ve-top"><button class="ve-x" type="button" id="veX" aria-label="Close editor">✕</button><b>Edit video</b><button class="ve-ok" type="button" id="veOk">Done</button></div>' +
      '<div class="ve-wrap" id="veW"><div class="ve-st paused" id="veSt"><video id="veV" playsinline muted preload="auto"></video><div class="ve-tx" id="veTx"></div><button class="ve-play" id="vePl" type="button" aria-label="Play">▶</button></div></div>' +
      '<div class="ve-tabs"><button type="button" data-t="cut" class="on">✂️ Cut</button><button type="button" data-t="text">🔤 Text</button><button type="button" data-t="filter">🎨 Filter</button></div>' +
      '<div class="ve-pane" id="veP"></div>' +
      '<div class="ve-busy" id="veB"><b id="veBt">Saving your edits…</b><div class="ve-bar"><i id="veBi"></i></div><small>Keep this screen open until it finishes.</small><div class="ve-err" id="veBe"></div><button class="ve-chip" type="button" id="veBc">Cancel</button></div>';
    document.body.appendChild(root);
    var $ = function (id) { return root.querySelector("#" + id); };
    var vid = $("veV"), stage = $("veSt"), tx = $("veTx"), pane = $("veP");
    vid.src = url;

    function onResize() { fit(); }
    function close() { window.removeEventListener("resize", onResize); st.abort = true; try { vid.pause(); } catch (e) { } URL.revokeObjectURL(url); if (root.parentNode) root.parentNode.removeChild(root); }

    /* ---- stage sized to the video's own shape ---- */
    function fit() {
      var w = $("veW"), aw = w.clientWidth - 20, ah = w.clientHeight - 8, vw = vid.videoWidth || 9, vh = vid.videoHeight || 16;
      var s = Math.min(aw / vw, ah / vh); if (!(s > 0)) return;
      stage.style.width = Math.floor(vw * s) + "px"; stage.style.height = Math.floor(vh * s) + "px";
      drawTexts();
    }
    window.addEventListener("resize", onResize);

    /* ---- text on the screen ---- */
    function drawTexts() {
      var W = stage.clientWidth, H = stage.clientHeight; tx.innerHTML = "";
      st.items.forEach(function (it, i) {
        var px = it.size * H / 100, lines = layout(it.text, px, W * 0.9), d = document.createElement("div");
        d.className = "vt" + (it.bg ? " bg" : "") + (i === st.sel ? " sel" : "");
        d.style.cssText = "left:" + it.x + "%;top:" + it.y + "%;font-size:" + px + "px;color:" + it.color;
        d.textContent = lines.join("\n"); d.dataset.i = i; tx.appendChild(d);
      });
    }
    var drag = null;
    tx.addEventListener("pointerdown", function (e) {
      var t = e.target.closest(".vt"); if (!t) return; e.stopPropagation();
      var i = Number(t.dataset.i), rect = stage.getBoundingClientRect(); st.sel = i;
      drag = { i: i, rect: rect, dx: (e.clientX - rect.left) / rect.width * 100 - st.items[i].x, dy: (e.clientY - rect.top) / rect.height * 100 - st.items[i].y };
      try { t.setPointerCapture(e.pointerId); } catch (x) { }
      if (st.tab !== "text") setTab("text"); else drawPane(true); drawTexts();
    });
    tx.addEventListener("pointermove", function (e) {
      if (!drag) return; var it = st.items[drag.i], r = drag.rect;
      it.x = Math.max(5, Math.min(95, (e.clientX - r.left) / r.width * 100 - drag.dx));
      it.y = Math.max(5, Math.min(95, (e.clientY - r.top) / r.height * 100 - drag.dy)); drawTexts();
    });
    function endDrag() { drag = null; }
    tx.addEventListener("pointerup", endDrag); tx.addEventListener("pointercancel", endDrag);
    function addText(text) {
      var n = st.items.length, off = n === 0 ? 0 : (n % 2 ? 14 : -14) * Math.ceil(n / 2);
      st.items.push({ text: text, x: 50, y: Math.max(8, Math.min(92, 50 + off)), size: 7, color: "#ffffff", bg: true });
      st.sel = st.items.length - 1; drawTexts(); drawPane(); var ta = pane.querySelector("textarea"); if (ta) { ta.focus(); ta.select(); }
    }

    /* ---- playing inside the chosen cut ---- */
    function togglePlay() { if (vid.paused) { if (vid.currentTime < st.start || vid.currentTime >= st.end - 0.05) vid.currentTime = st.start; vid.play().catch(function () { }); } else vid.pause(); }
    stage.addEventListener("click", function (e) { if (e.target.closest(".vt")) return; togglePlay(); });
    vid.addEventListener("play", function () { stage.classList.remove("paused"); });
    vid.addEventListener("pause", function () { stage.classList.add("paused"); });
    vid.addEventListener("timeupdate", function () { if (!st.busy && st.end && vid.currentTime >= st.end) { vid.currentTime = st.start; } });

    /* ---- panes ---- */
    function setTab(t) {
      st.tab = t; root.querySelectorAll(".ve-tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.t === t); }); drawPane();
    }
    root.querySelectorAll(".ve-tabs button").forEach(function (b) { b.onclick = function () { setTab(b.dataset.t); }; });
    function drawPane(keepFocus) {
      if (st.tab === "cut") {
        pane.innerHTML = '<div class="ve-time"><span id="veS">Start ' + fmt(st.start) + '</span><span id="veL"></span><span id="veE">End ' + fmt(st.end) + '</span></div>' +
          '<label>Start</label><input type="range" id="veRs" min="0" max="' + st.dur + '" step="0.1" value="' + st.start + '">' +
          '<label>End</label><input type="range" id="veRe" min="0" max="' + st.dur + '" step="0.1" value="' + st.end + '">' +
          '<p class="ve-hint">' + (opts.note ? esc(opts.note) + ' ' : '') + 'Drag the sliders to cut the beginning or the end. Videos can be up to ' + MAXS + ' seconds.</p>';
        cutLabels();
        $("veRs").oninput = function () { st.start = Math.min(Number(this.value), st.end - 1); if (st.end - st.start > MAXS) st.end = st.start + MAXS; if (st.start < 0) st.start = 0; syncCut(); vid.currentTime = st.start; };
        $("veRe").oninput = function () { st.end = Math.max(Number(this.value), st.start + 1); if (st.end - st.start > MAXS) st.start = st.end - MAXS; if (st.end > st.dur) st.end = st.dur; syncCut(); vid.currentTime = Math.max(st.start, st.end - 0.6); };
      } else if (st.tab === "text") {
        var it = st.items[st.sel], h = '<div class="ve-row"><button class="ve-chip" type="button" id="veA1">＋ Caption</button><button class="ve-chip" type="button" id="veA2">📞 Phone number</button><button class="ve-chip" type="button" id="veA3">❝ Quote</button></div>';
        if (it) {
          h += '<label>Your text</label><textarea id="veT" rows="2" maxlength="140">' + esc(it.text) + '</textarea>' +
            '<label>Size</label><input type="range" id="veZ" min="3" max="14" step="0.5" value="' + it.size + '">' +
            '<label>Colour</label><div class="ve-row">' + COLORS.map(function (c) { return '<button type="button" class="ve-sw' + (c === it.color ? " on" : "") + '" data-c="' + c + '" style="background:' + c + '" aria-label="Colour ' + c + '"></button>'; }).join("") + '</div>' +
            '<div class="ve-row" style="margin-top:10px;align-items:center"><label style="margin:0;display:flex;gap:8px;align-items:center"><input type="checkbox" id="veBg"' + (it.bg ? " checked" : "") + '> Dark box behind text</label><span style="flex:1"></span><button class="ve-del" type="button" id="veD">🗑 Delete</button></div>';
        }
        h += '<p class="ve-hint">' + (st.items.length ? "Drag the text on the video to move it." : "Text appears in the middle of the screen. Add your caption, a quote, or your phone number so buyers can call you.") + '</p>';
        pane.innerHTML = h;
        $("veA1").onclick = function () { addText("Your caption"); };
        $("veA2").onclick = function () { addText("📞 Call me: "); var ta = pane.querySelector("textarea"); if (ta) { ta.focus(); var l = ta.value.length; ta.setSelectionRange(l, l); } };
        $("veA3").onclick = function () { addText("“Your quote here”"); };
        if (it) {
          $("veT").oninput = function () { it.text = this.value; drawTexts(); };
          $("veZ").oninput = function () { it.size = Number(this.value); drawTexts(); };
          pane.querySelectorAll(".ve-sw").forEach(function (b) { b.onclick = function () { it.color = b.dataset.c; drawTexts(); pane.querySelectorAll(".ve-sw").forEach(function (x) { x.classList.toggle("on", x === b); }); }; });
          $("veBg").onchange = function () { it.bg = this.checked; drawTexts(); };
          $("veD").onclick = function () { st.items.splice(st.sel, 1); st.sel = st.items.length - 1; drawTexts(); drawPane(); };
        }
      } else {
        pane.innerHTML = '<div class="ve-row">' + FILTERS.map(function (f) { return '<button type="button" class="ve-chip' + (f.id === st.filter ? " on" : "") + '" data-f="' + f.id + '">' + f.name + '</button>'; }).join("") + '</div><p class="ve-hint">Pick a look. It is applied to the whole video.</p>';
        pane.querySelectorAll(".ve-chip").forEach(function (b) { b.onclick = function () { st.filter = b.dataset.f; vid.style.filter = cssOf(st.filter); pane.querySelectorAll(".ve-chip").forEach(function (x) { x.classList.toggle("on", x === b); }); }; });
      }
    }
    function cssOf(id) { for (var i = 0; i < FILTERS.length; i++) if (FILTERS[i].id === id) return FILTERS[i].css; return "none"; }
    function cutLabels() { var s = $("veS"), e = $("veE"), l = $("veL"); if (!s) return; s.textContent = "Start " + fmt(st.start); e.textContent = "End " + fmt(st.end); l.textContent = Math.round(st.end - st.start) + " s"; }
    function syncCut() { var a = $("veRs"), b = $("veRe"); if (a) a.value = st.start; if (b) b.value = st.end; cutLabels(); }

    /* ---- finish: save the edited video ---- */
    var edited = function () { return st.items.some(function (i) { return String(i.text).trim(); }) || st.filter !== "none" || st.start > 0.05 || st.end < st.dur - 0.05 || opts.needEdit; };
    $("veX").onclick = close;
    $("veBc").onclick = function () { st.abort = true; st.busy = false; $("veB").classList.remove("on"); try { vid.pause(); } catch (e) { } };
    $("veOk").onclick = function () {
      st.items = st.items.filter(function (i) { return String(i.text).trim(); }); st.sel = -1; drawTexts();
      if (!edited()) { close(); done({ file: file, durationSec: Math.round(st.dur), thumb: null }); return; }
      if (!supported()) { alert("This browser cannot save edits. Please use the latest Chrome or Safari, or post the video without editing."); return; }
      save();
    };

    function save() {
      st.busy = true; st.abort = false; vid.pause();
      var busy = $("veB"), bar = $("veBi"), err = $("veBe"); err.textContent = ""; bar.style.width = "0"; busy.classList.add("on"); $("veBt").textContent = "Saving your edits…";
      var v = document.createElement("video"); v.src = url; v.playsInline = true; v.preload = "auto";
      var ac = null, rec = null, finished = false, failed = false, chunks = [], thumb = "", timer = 0;
      try { var AC0 = window.AudioContext || window.webkitAudioContext; ac = new AC0(); if (ac.state === "suspended") ac.resume(); } catch (e) { ac = null; }   // made inside the tap so the browser lets it run
      function fail(msg) { if (finished || failed) return; failed = true; finished = true; st.busy = false; clearTimeout(timer); try { if (rec && rec.state !== "inactive") rec.stop(); } catch (e) { } try { v.pause(); } catch (e) { } try { ac && ac.close(); } catch (e) { } err.textContent = msg; }
      v.onerror = function () { fail("This browser could not read that video. Try an MP4."); };
      v.onloadedmetadata = function () {
        var vw = v.videoWidth, vh = v.videoHeight, sc = Math.min(1, 1280 / Math.max(vw, vh)), cw = Math.max(2, Math.round(vw * sc / 2) * 2), ch = Math.max(2, Math.round(vh * sc / 2) * 2);
        var cv = document.createElement("canvas"); cv.width = cw; cv.height = ch; var ctx = cv.getContext("2d");
        var canFilter = "filter" in ctx, fcss = cssOf(st.filter), len = st.end - st.start;
        var mime = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].filter(function (m) { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } })[0] || "";
        try {
          if (!ac) throw new Error("no audio");
          var src = ac.createMediaElementSource(v), dst = ac.createMediaStreamDestination(); src.connect(dst);   // sound goes to the recording only, not the speakers
          var stream = cv.captureStream(30); dst.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
          var vbps = Math.max(600000, Math.min(2500000, Math.floor(26 * 1048576 * 8 / len) - 128000));
          rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: vbps, audioBitsPerSecond: 96000 } : { videoBitsPerSecond: vbps });
        } catch (e) { fail("This browser cannot save edits. Use the latest Chrome or Safari."); return; }
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          if (failed || st.abort) return; finished = true; clearTimeout(timer); try { ac.close(); } catch (e) { }
          var type = (rec.mimeType || mime || "video/webm").split(";")[0], blob = new Blob(chunks, { type: type });
          if (!blob.size) { st.busy = false; err.textContent = "Nothing was saved. Please try again."; return; }
          if (blob.size > MAXMB * 1048576) { st.busy = false; err.textContent = "The edited video is over " + MAXMB + " MB. Cut it shorter and try again."; return; }
          var ext = /mp4/.test(type) ? "mp4" : "webm", name = (file.name || "video").replace(/\.[^.]+$/, "") + "-edited." + ext;
          var out = new File([blob], name, { type: type }); st.busy = false; close(); done({ file: out, durationSec: Math.max(1, Math.round(len)), thumb: thumb || null });
        };
        function frame() {
          ctx.filter = canFilter ? fcss : "none"; ctx.drawImage(v, 0, 0, cw, ch); ctx.filter = "none";
          if (!canFilter && fcss !== "none") { /* browsers without canvas filters (older Safari): the look is not baked in */ }
          st.items.forEach(function (it) {
            var px = it.size * ch / 100, lines = layout(it.text, px, cw * 0.9), lh = px * 1.25, padX = it.bg ? px * .5 : 0, padY = it.bg ? px * .25 : 0, tw = 0;
            ctx.font = fontOf(px); lines.forEach(function (l) { tw = Math.max(tw, ctx.measureText(l).width); });
            var bw = tw + padX * 2, bh = lines.length * lh + padY * 2, cx = it.x / 100 * cw, cy = it.y / 100 * ch, x0 = cx - bw / 2, y0 = cy - bh / 2;
            if (it.bg) { ctx.fillStyle = "rgba(0,0,0,.55)"; var r = px * .35; ctx.beginPath(); ctx.moveTo(x0 + r, y0); ctx.arcTo(x0 + bw, y0, x0 + bw, y0 + bh, r); ctx.arcTo(x0 + bw, y0 + bh, x0, y0 + bh, r); ctx.arcTo(x0, y0 + bh, x0, y0, r); ctx.arcTo(x0, y0, x0 + bw, y0, r); ctx.closePath(); ctx.fill(); }
            ctx.fillStyle = it.color; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.shadowColor = "rgba(0,0,0,.85)"; ctx.shadowBlur = px * .12; ctx.shadowOffsetY = px * .05;
            lines.forEach(function (l, i) { ctx.fillText(l, cx, y0 + padY + lh * (i + .5)); });
            ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
          });
        }
        function snap() {
          try { var s = Math.min(1, 480 / Math.max(cw, ch)), c = document.createElement("canvas"); c.width = Math.round(cw * s); c.height = Math.round(ch * s); c.getContext("2d").drawImage(cv, 0, 0, c.width, c.height);
            var q = .8, d = c.toDataURL("image/jpeg", q); while (d.length > 140000 && q > .3) { q -= .1; d = c.toDataURL("image/jpeg", q); } thumb = d.length > 140000 ? "" : d; } catch (e) { thumb = ""; }
        }
        var drewFirst = false;
        function loop() {
          if (finished || failed || st.abort || rec.state === "inactive") { if (st.abort) { finished = true; try { v.pause(); rec.state !== "inactive" && rec.stop(); ac.close(); } catch (e) { } } return; }
          frame(); if (!drewFirst) { drewFirst = true; snap(); }
          var p = Math.max(0, Math.min(1, (v.currentTime - st.start) / len)); bar.style.width = Math.round(p * 100) + "%";
          if (v.currentTime >= st.end - 0.04 || v.ended) { v.pause(); setTimeout(function () { try { rec.stop(); } catch (e) { } }, 250); return; }
          requestAnimationFrame(loop);
        }
        v.onseeked = function () {
          v.onseeked = null; if (st.abort) return;
          try { rec.start(500); } catch (e) { fail("Could not start saving. Please try again."); return; }
          v.play().then(function () { timer = setTimeout(function () { try { v.pause(); rec.stop(); } catch (e) { } }, len * 1000 + 8000); requestAnimationFrame(loop); })
            .catch(function () { fail("Could not play the video to save it. Please try again."); });
        };
        v.currentTime = Math.max(st.start, 0.01);
      };
    }

    /* ---- start ---- */
    vid.addEventListener("loadedmetadata", function () {
      st.dur = vid.duration || 0; st.start = 0; st.end = Math.min(st.dur, MAXS);
      fit(); drawPane(); vid.currentTime = 0.01;
    });
    vid.addEventListener("error", function () { alert("This browser cannot open that video for editing."); close(); });
    $("vePl").onclick = function (e) { e.stopPropagation(); togglePlay(); };
    drawPane();
  }

  window.VicoEditor = { supported: supported, open: open, FILTERS: FILTERS };
})();
