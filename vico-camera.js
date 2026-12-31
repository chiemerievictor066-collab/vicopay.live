/* In-page camera: take a photo or record a video (flip front/back). VicoCamera.open("photo"|"video", function (file) {}) */
window.VicoCamera = { open: function (mode, done) {
  var md = navigator.mediaDevices, stream, rec, facing = "user", closed = false, stopTimer;
  if (!md || !md.getUserMedia || (mode === "video" && !window.MediaRecorder)) return alert("This browser cannot open the camera. Use Upload instead.");
  var box = document.createElement("div"), v = document.createElement("video"), row = document.createElement("div");
  box.style.cssText = "position:fixed;inset:0;z-index:2147482000;background:#000;display:flex;flex-direction:column";
  v.muted = v.playsInline = v.autoplay = true; v.style.cssText = "flex:1;min-height:0;width:100%;object-fit:contain";
  row.style.cssText = "display:flex;gap:10px;padding:14px";
  function button(t, fn) { var b = document.createElement("button"); b.type = "button"; b.textContent = t; b.style.cssText = "flex:1;padding:16px;border:0;border-radius:14px;background:#fff;color:#000;font:700 16px system-ui"; b.onclick = fn; row.appendChild(b); return b; }
  function stop() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); }
  function close() { closed = true; clearTimeout(stopTimer); if (rec && rec.state !== "inactive") { rec.onstop = null; rec.stop(); } stop(); box.remove(); }
  function start() {
    stop();
    md.getUserMedia({ video: { facingMode: facing }, audio: mode === "video" }).then(function (s) {
      if (closed) return s.getTracks().forEach(function (t) { t.stop(); });
      stream = s; v.srcObject = s;
    }, function () { close(); alert("Allow camera (and microphone) for this site, then try again."); });
  }
  button("✕ Close", close);
  var shoot = button(mode === "video" ? "⏺ Record" : "📸 Snap", function () {
    if (!v.videoWidth) return;
    if (mode === "photo") {
      var c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d").drawImage(v, 0, 0);
      return c.toBlob(function (b) { close(); done(new File([b], "photo.jpg", { type: "image/jpeg" })); }, "image/jpeg", 0.9);
    }
    if (rec) return rec.stop();
    var type = MediaRecorder.isTypeSupported("video/mp4") ? "video/mp4" : "video/webm", parts = [];
    rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2000000 });
    rec.ondataavailable = function (e) { parts.push(e.data); };
    rec.onstop = function () { var f = new File(parts, "recorded." + type.split("/")[1], { type: type }); close(); done(f); };
    rec.start(); shoot.textContent = "⏹ Stop"; flip.disabled = true;
    stopTimer = setTimeout(function () { if (rec.state !== "inactive") rec.stop(); }, 60000);
  });
  var flip = button("🔄 Flip", function () { facing = facing === "user" ? "environment" : "user"; start(); });
  box.appendChild(v); box.appendChild(row); document.body.appendChild(box); start();
} };
