/* =====================================================================
   Vico Pay Live — ANIMAL FACE FILTERS  (vico-animal-filters.js)
   ---------------------------------------------------------------------
   31 kawaii animal face filters (Dog, Cat, Rabbit, Cow, Mouse, Fox, Panda, Lion, Tiger, Bear, Dolphin, Unicorn, Deer, Frog,
   Shark, Elephant, Pig, Goat, Zebra, Giraffe, Penguin, Owl, Wolf, Leopard, Koala, Sheep, Crown ...) cut from your sticker sheet
   (vico-animals.webp). They follow the face (position, size and head tilt).

   HOW VIEWERS SEE IT: this file wraps navigator.mediaDevices.getUserMedia. When the Go Live page (or LiveKit) asks for the camera,
   it receives a processed camera track (camera + filter drawn on a canvas). The host preview AND everything sent to viewers use that
   track, so no change to the page's broadcast code is needed. The server adds this script to Go-Live.html automatically.
   Face tracking (MediaPipe) is downloaded the first time a filter is chosen, so the host needs a normal internet connection.

   Page hooks (all optional):
     <button data-vico-filters>   any element with this attribute opens the filter panel (otherwise a floating "Filters" button is shown)
     VicoAnimals.open() / close() / select("lion") / select("none") / list / current
     window.VICO_HIDE_OLD_FILTERS = ["#oldFilterPanel", ".old-filter-btn"]   CSS selectors of the OLD filter picker to hide
   ===================================================================== */
(function () {
  "use strict";
  if (window.VicoAnimals) return;

  var ATLAS = "vico-animals.webp";
  // id, name, x, y, w, h (in the atlas), ax, ay (where the nose / eyes / mouth / forehead is inside the picture, 0-1), anchor, width as a multiple of the face width
  var RAW = [
  ["dog","Dog",0,0,315,235,0.505,0.655,"nose",1.95],
  ["cat","Cat",319,0,230,229,0.535,0.638,"nose",1.95],
  ["rabbit","Rabbit",553,0,211,242,0.488,0.678,"nose",1.95],
  ["cow","Cow",768,0,498,245,0.283,0.653,"nose",1.95],
  ["mouse","Mouse",1270,0,85,98,0.482,0.153,"nose",1.95],
  ["fox","Fox",1359,0,220,253,0.477,0.692,"nose",1.95],
  ["panda","Panda",1583,0,271,202,0.502,0.713,"nose",1.8],
  ["lion","Lion",0,257,282,267,0.518,0.667,"nose",1.85],
  ["tiger","Tiger",286,257,223,211,0.516,0.73,"nose",1.85],
  ["bear","Bear",513,257,226,211,0.496,0.621,"nose",1.85],
  ["dolphin","Dolphin",743,257,236,216,0.521,0.764,"nose",1.8],
  ["unicorn","Unicorn",983,257,212,194,0.528,0.912,"eyes",1.7],
  ["deer","Deer",1199,257,282,181,0.504,0.867,"nose",1.95],
  ["frog","Frog",1485,257,216,163,0.505,0.834,"mouth",1.8],
  ["shark","Shark",1705,257,214,163,0.505,0.626,"nose",1.8],
  ["elephant","Elephant",0,528,281,192,0.516,0.573,"nose",2.2],
  ["pig","Pig",285,528,194,140,0.495,0.743,"nose",1.95],
  ["goat","Goat",483,528,245,208,0.498,0.74,"nose",1.95],
  ["zebra","Zebra",732,528,248,180,0.508,0.778,"nose",1.9],
  ["giraffe","Giraffe",984,528,245,183,0.498,0.694,"nose",2.0],
  ["penguin","Penguin",1233,528,235,195,0.498,0.61,"nose",1.75],
  ["owl","Owl",1472,528,231,166,0.489,0.639,"eyes",1.4],
  ["spotted-cow","Spotted Cow",1707,528,248,211,0.48,0.668,"nose",1.95],
  ["wolf","Wolf",0,743,208,220,0.486,0.609,"nose",1.8],
  ["leopard","Leopard",212,743,193,151,0.497,0.795,"nose",1.95],
  ["koala","Koala",409,743,246,173,0.488,0.659,"nose",1.9],
  ["fox-cub","Fox Cub",659,743,190,159,0.484,0.849,"nose",1.95],
  ["sheep","Sheep",853,743,214,153,0.486,0.928,"nose",1.9],
  ["princess-cat","Princess Cat",1071,743,191,166,0.497,0.849,"nose",1.95],
  ["penguin-dj","Penguin DJ",1266,743,198,160,0.5,0.65,"nose",1.75],
  ["crown","Crown",1468,743,177,111,0.486,1.036,"top",1.05]
];
  var ITEMS = RAW.map(function (r) { return { id: r[0], name: r[1], x: r[2], y: r[3], w: r[4], h: r[5], ax: r[6], ay: r[7], at: r[8], k: r[9] }; });
  var BY = {}; ITEMS.forEach(function (i) { BY[i.id] = i; });
  /* ---- Bigo-style AR filters: ears sit on the forehead, nose on the nose, tongue follows the mouth. Drawn live, nothing to download. ---- */
  /* One Euro filter: steady when the head is still, instant when it moves (no shaking, no lag) */
  function OneEuro(minCut, beta) { this.mc = minCut; this.b = beta; this.x = null; this.dx = 0; this.t = 0; }
  OneEuro.prototype.f = function (v, t) {
    if (this.x === null) { this.x = v; this.t = t; return v; }
    var dt = Math.max(0.001, (t - this.t) / 1000); this.t = t;
    var al = function (c) { var r = 2 * Math.PI * c * dt; return r / (r + 1); };
    this.dx += al(1) * ((v - this.x) / dt - this.dx);
    this.x += al(this.mc + this.b * Math.abs(this.dx)) * (v - this.x);
    return this.x;
  };
  function Smooth() { this.m = {}; }
  Smooth.prototype.p = function (k, v, t, mc, b) { return (this.m[k] || (this.m[k] = new OneEuro(mc, b))).f(v, t); };
  Smooth.prototype.xy = function (k, p, t) { return { x: this.p(k + "x", p.x, t, 1.6, 0.04), y: this.p(k + "y", p.y, t, 1.6, 0.04) }; };
  var MP = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
  var MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
  var KEY = "vicoAnimalFilter";

  var cur = "none", atlasImg = null, atlasReady = false, tracker = { st: "idle", lm: null, p: null }, pipes = [], listeners = [], statusText = "";
  /* every animal is built the same way: shapes drawn live on the tracked head (ears, horns, nose, extras), nothing flat on the face.
     e = ear shape, ec = [fill, outline, inner], es = ear size, n = nose [type, colour], x = extras */
  var SPEC = [
    ["dog", "Dog", "🐶", { e: "dog", ec: ["#9a6232", "#5b3615", "#e0a971"], n: ["oval", "#1b1b1f"], x: ["tongue"] }],
    ["cat", "Cat", "🐱", { e: "cat", ec: ["#d9d4cf", "#7b746e", "#f4a3b8"], n: ["tri", "#ff8fab"], x: ["whisk"] }],
    ["rabbit", "Rabbit", "🐰", { e: "bunny", ec: ["#f7f4f2", "#b9b2ad", "#f7a8bd"], n: ["tri", "#ff8fab"], x: ["teeth", "blush"] }],
    ["cow", "Cow", "🐮", { e: "small", ec: ["#f2efe9", "#8a8580", "#f4a8b4"], n: ["snout", "#f3b6bf"], x: ["hornsm", "spots:#2b2b2b"] }],
    ["mouse", "Mouse", "🐭", { e: "biground", ec: ["#c9c9d2", "#6a6a75", "#f5a9bb"], n: ["tri", "#ff8fab"], x: ["whisk"] }],
    ["fox", "Fox", "🦊", { e: "point", ec: ["#e8742a", "#7a3511", "#fff2e0"], n: ["oval", "#1b1b1f"], x: [] }],
    ["panda", "Panda", "🐼", { e: "round", ec: ["#222226", "#000", "#555"], n: ["oval", "#1b1b1f"], x: ["eyepatch"] }],
    ["lion", "Lion", "🦁", { e: "round", ec: ["#c98a2b", "#7a4e12", "#f3d19a"], n: ["tri", "#7a4a2a"], x: ["mane", "whisk"] }],
    ["tiger", "Tiger", "🐯", { e: "round", ec: ["#f0952e", "#7a3a0c", "#fff0d6"], n: ["tri", "#ff8fab"], x: ["stripes", "whisk"] }],
    ["bear", "Bear", "🐻", { e: "round", ec: ["#8a5a3a", "#4a2c18", "#dba982"], n: ["bear", "#1b1b1f"], x: [] }],
    ["dolphin", "Dolphin", "🐬", { e: "none", ec: ["#5b9bd8", "#2d5f96", "#bcdcf5"], n: ["none"], x: ["fin", "blush"] }],
    ["unicorn", "Unicorn", "🦄", { e: "small", ec: ["#ffffff", "#c9c3d8", "#f6b6d8"], n: ["tri", "#ff9ec4"], x: ["horn", "blush"] }],
    ["deer", "Deer", "🦌", { e: "small", ec: ["#b8793f", "#6b4020", "#f0cfa0"], n: ["oval", "#3a2414"], x: ["antler"] }],
    ["frog", "Frog", "🐸", { e: "none", ec: ["#5fbf4a", "#2d6e22", "#fff"], n: ["none"], x: ["frogeyes", "blush"] }],
    ["shark", "Shark", "🦈", { e: "none", ec: ["#7b8794", "#3c4650", "#cfd6dd"], n: ["none"], x: ["fin", "teeth"] }],
    ["elephant", "Elephant", "🐘", { e: "flap", ec: ["#a7b2bd", "#5c6670", "#f1b7c4"], n: ["trunk", "#a7b2bd"], x: [] }],
    ["pig", "Pig", "🐷", { e: "small", ec: ["#f7a8b8", "#b85d74", "#ffd3dd"], n: ["pig", "#f58aa2"], x: ["blush"] }],
    ["goat", "Goat", "🐐", { e: "side", ec: ["#f0e9dd", "#8d8374", "#f2b8bb"], n: ["snout", "#e9ded0"], x: ["hornsm"] }],
    ["zebra", "Zebra", "🦓", { e: "round", ec: ["#f4f4f4", "#222", "#555"], n: ["snout", "#4a4a50"], x: ["stripes:#222"] }],
    ["giraffe", "Giraffe", "🦒", { e: "small", ec: ["#e3b23c", "#8a5a14", "#f1d18a"], n: ["snout", "#d9a85a"], x: ["ossi", "spots:#9a5f1a"] }],
    ["penguin", "Penguin", "🐧", { e: "none", ec: ["#222", "#000", "#fff"], n: ["beak", "#ff9a1f"], x: ["blush"] }],
    ["owl", "Owl", "🦉", { e: "tuft", ec: ["#8a6a4a", "#4b3822", "#cdb08a"], n: ["beak", "#ff9a1f"], x: ["owleyes"] }],
    ["spotted-cow", "Spotted Cow", "🐄", { e: "small", ec: ["#f2efe9", "#8a8580", "#f4a8b4"], n: ["snout", "#f3b6bf"], x: ["hornsm", "spots:#7a4a24"] }],
    ["wolf", "Wolf", "🐺", { e: "point", ec: ["#8b94a0", "#3d4550", "#d7dbe0"], n: ["oval", "#1b1b1f"], x: [] }],
    ["leopard", "Leopard", "🐆", { e: "round", ec: ["#e8bf55", "#8a6212", "#fff0c4"], n: ["tri", "#ff8fab"], x: ["spots:#4a3410", "whisk"] }],
    ["koala", "Koala", "🐨", { e: "biground", ec: ["#9aa2ad", "#555c66", "#f1f1f1"], n: ["koala", "#2a2a2e"], x: [] }],
    ["fox-cub", "Fox Cub", "🦊", { e: "point", es: 0.85, ec: ["#f2a55a", "#9a5420", "#fff2e0"], n: ["oval", "#1b1b1f"], x: ["blush"] }],
    ["sheep", "Sheep", "🐑", { e: "side", ec: ["#f6f2ea", "#9a9488", "#e8c9c9"], n: ["snout", "#efe2d2"], x: ["wool"] }],
    ["princess-cat", "Princess Cat", "😻", { e: "cat", ec: ["#f6d6e4", "#b9809a", "#ff9ec4"], n: ["tri", "#ff6f9e"], x: ["whisk", "blush", "crown"] }],
    ["penguin-dj", "Penguin DJ", "🎧", { e: "none", ec: ["#222", "#000", "#fff"], n: ["beak", "#ff9a1f"], x: ["phones"] }],
    ["crown", "Crown", "👑", { e: "none", ec: ["#ffd23f", "#9a6b00", "#fff"], n: ["none"], x: ["crown"] }]
  ];
  ITEMS.length = 0; Object.keys(BY).forEach(function (k) { delete BY[k]; });
  SPEC.forEach(function (a) { var it = { id: a[0], name: a[1], emoji: a[2], ar: true, spec: a[3], w: 1, h: 1 }; ITEMS.push(it); BY[it.id] = it; });
  try { var sv = localStorage.getItem(KEY); if (sv && /^ar-/.test(sv)) { sv = sv.slice(3); cur = BY[sv] ? sv : "none"; } } catch (e) { /* ignore */ }
  try { var saved = localStorage.getItem(KEY); if (saved && BY[saved]) cur = saved; } catch (e) { /* private mode */ }

  function setStatus(t) { statusText = t || ""; var el = document.getElementById("vaStatus"); if (el) el.textContent = statusText; }

  /* ---------------------------- loading ---------------------------- */
  function loadAtlas() {
    if (atlasImg) return;
    atlasImg = new Image(); atlasImg.onload = function () { atlasReady = true; }; atlasImg.onerror = function () { setStatus("Could not load the filter pictures."); }; atlasImg.src = ATLAS;
  }
  function loadTracker() {
    if (tracker.p) return tracker.p;
    tracker.st = "loading"; setStatus("Loading face tracking…");
    tracker.p = import(MP + "/vision_bundle.mjs").then(function (mod) {
      return mod.FilesetResolver.forVisionTasks(MP + "/wasm").then(function (fs) {
        function make(d) { return mod.FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL, delegate: d }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true, minFaceDetectionConfidence: 0.4, minFacePresenceConfidence: 0.4, minTrackingConfidence: 0.4 }); }
        return make("GPU").catch(function () { return make("CPU"); });
      });
    }).then(function (lm) { tracker.lm = lm; tracker.st = "ready"; setStatus("Face tracking ready. Look at the camera."); })
      .catch(function (e) { console.error("Face tracking failed:", e); tracker.st = "failed"; tracker.p = null; setStatus("Filters need an internet connection to start. Check your connection and pick the filter again."); });
    return tracker.p;
  }

  /* ---------------------- face pose from landmarks ---------------------- */
  function P(lm, i, W, H) { return { x: lm[i].x * W, y: lm[i].y * H }; }
  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  function poseFrom(lm, W, H, item) {
    var l = P(lm, 234, W, H), r = P(lm, 454, W, H), e1 = P(lm, 33, W, H), e2 = P(lm, 263, W, H);
    var faceW = Math.hypot(r.x - l.x, r.y - l.y), angle = Math.atan2(e2.y - e1.y, e2.x - e1.x), a;
    if (item.at === "eyes") a = mid(e1, e2);
    else if (item.at === "mouth") a = mid(P(lm, 13, W, H), P(lm, 14, W, H));
    else if (item.at === "top") { var t = P(lm, 10, W, H), c = P(lm, 152, W, H), dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy) || 1; a = { x: t.x + dx / d * faceW * 0.06, y: t.y + dy / d * faceW * 0.06 }; }
    else a = P(lm, 1, W, H);
    return { x: a.x, y: a.y, w: faceW * item.k, a: angle };
  }

  /* ----------------------- the camera pipeline ----------------------- */
  function makeTicker(fn, ms) {   // a Worker timer keeps running at full speed even when the tab is in the background
    try {
      var w = new Worker(URL.createObjectURL(new Blob(["var t;onmessage=function(e){clearInterval(t);if(e.data)t=setInterval(function(){postMessage(1)},e.data)}"], { type: "text/javascript" })));
      w.onmessage = fn; w.postMessage(ms); return function () { w.postMessage(0); w.terminate(); };
    } catch (e) { var t = setInterval(fn, ms); return function () { clearInterval(t); }; }
  }
  function Pipe(raw) {
    var self = this, vt = raw.getVideoTracks()[0], s = vt.getSettings();
    self.raw = raw; self.vt = vt; self.pose = null; self.fade = 0; self.seen = 0; self.frame = 0; self.dead = false;
    self.video = document.createElement("video"); self.video.muted = true; self.video.playsInline = true; self.video.autoplay = true;
    self.video.style.cssText = "position:fixed;left:0;top:0;width:160px;height:120px;opacity:0.01;pointer-events:none;z-index:-1";
    self.video.srcObject = new MediaStream([vt]); document.documentElement.appendChild(self.video);
    self.canvas = document.createElement("canvas"); self.ctx = self.canvas.getContext("2d");
    self.canvas.width = s.width || 640; self.canvas.height = s.height || 480;
  }
  Pipe.prototype.start = function () {
    var self = this;
    return self.video.play().catch(function () {}).then(function () {
      return new Promise(function (ok) { if (self.video.videoWidth) return ok(); self.video.onloadeddata = ok; setTimeout(ok, 2500); });
    }).then(function () {
      if (self.video.videoWidth) { self.canvas.width = self.video.videoWidth; self.canvas.height = self.video.videoHeight; }
      var out = self.canvas.captureStream(30), nt = out.getVideoTracks()[0], rt = self.vt;
      // keep the page / LiveKit happy: the new track behaves like the real camera track
      var gs = nt.getSettings.bind(nt); nt.getSettings = function () { var a = {}, r = rt.getSettings(), c = gs(), k; for (k in r) a[k] = r[k]; for (k in c) a[k] = c[k]; return a; };
      nt.applyConstraints = function (c) { return rt.applyConstraints(c); };
      nt.getCapabilities = function () { return rt.getCapabilities ? rt.getCapabilities() : {}; };
      try { Object.defineProperty(nt, "label", { value: rt.label }); } catch (e) { /* ignore */ }
      var stop = nt.stop.bind(nt); nt.stop = function () { stop(); self.stop(); };
      self.out = new MediaStream([nt].concat(self.raw.getAudioTracks()));
      self.cancel = makeTicker(function () { self.tick(); }, 33);
      return self.out;
    });
  };
  Pipe.prototype.stop = function () {
    if (this.dead) return; this.dead = true; if (this.cancel) this.cancel();
    try { this.raw.getTracks().forEach(function (t) { if (t.kind === "video") t.stop(); }); } catch (e) { /* ignore */ }
    try { this.video.srcObject = null; this.video.remove(); } catch (e) { /* ignore */ }
    pipes = pipes.filter(function (p) { return p !== this; }, this);
  };
  Pipe.prototype.tick = function () {
    if (this.dead || this.ticking) return; this.ticking = true;
    try {
      var v = this.video, c = this.canvas, g = this.ctx;
      if (v.videoWidth && (v.videoWidth !== c.width || v.videoHeight !== c.height)) { c.width = v.videoWidth; c.height = v.videoHeight; }
      if (v.readyState >= 2) g.drawImage(v, 0, 0, c.width, c.height);
      var item = BY[cur];
      if (item && (item.ar || atlasReady)) this.sticker(item, g, c.width, c.height);
    } finally { this.ticking = false; }
  };
  Pipe.prototype.sticker = function (item, g, W, H) {
    var now = performance.now(), lm = null, bs = null;
    if (window.VicoAnimals && VicoAnimals._fake) lm = VicoAnimals._fake(W, H);   // test hook
    else if (tracker.st === "ready") {
      try {
        var r = tracker.lm.detectForVideo(this.video, now); lm = r && r.faceLandmarks && r.faceLandmarks[0];
        bs = r && r.faceBlendshapes && r.faceBlendshapes[0] && r.faceBlendshapes[0].categories;
      } catch (e) { lm = null; }
    } else if (tracker.st === "idle") loadTracker();
    if (lm) {
      this.seen = now; this.fade = Math.min(1, this.fade + 0.34);
      if (this.noFace) { this.noFace = false; setStatus(""); }
      if (item.ar) { this.lastAR = this.arPose(lm, bs, W, H, now); }
      else {
        var p = poseFrom(lm, W, H, item), q = this.pose;
        if (q) { var al = 0.55; p.x = q.x + (p.x - q.x) * al; p.y = q.y + (p.y - q.y) * al; p.w = q.w + (p.w - q.w) * 0.4; p.a = q.a + (p.a - q.a) * 0.4; }
        this.pose = p;
      }
    } else if (now - this.seen > 350) {
      this.fade = Math.max(0, this.fade - 0.15);
      if (this.fade <= 0) { this.sm = null; if (!this.noFace && tracker.st === "ready" && this.seen) { this.noFace = true; setStatus("Move into the camera so your face can be seen."); } }
    }
    if (this.fade <= 0) return;
    g.save(); g.globalAlpha = this.fade;
    if (item.ar) { if (this.lastAR) drawAR(g, item.spec, this.lastAR); }
    else if (this.pose) {
      var p2 = this.pose, w = p2.w, h = w * item.h / item.w;
      g.translate(p2.x, p2.y); g.rotate(p2.a);
      g.drawImage(atlasImg, item.x, item.y, item.w, item.h, -item.ax * w, -item.ay * h, w, h);
    }
    g.restore();
  };
  /* head pose from the 478 face points: where the forehead is, how wide the face is, which way the head is turned and tilted */
  Pipe.prototype.arPose = function (lm, bs, W, H, now) {
    var sm = this.sm || (this.sm = new Smooth());
    function pt(i) { return { x: lm[i].x * W, y: lm[i].y * H }; }
    var L = pt(234), R = pt(454), faceW = Math.hypot(R.x - L.x, R.y - L.y) || 1;
    var e1 = pt(33), e2 = pt(263), roll = Math.atan2(e2.y - e1.y, e2.x - e1.x);
    var yaw = Math.max(-0.9, Math.min(0.9, (lm[454].z - lm[234].z) * W / faceW));          // + = right side of the picture is farther away
    var up = { x: pt(10).x - pt(152).x, y: pt(10).y - pt(152).y }, ul = Math.hypot(up.x, up.y) || 1; up.x /= ul; up.y /= ul;
    var lift = faceW * 0.02, aL = pt(103), aR = pt(332);
    aL.x += up.x * lift; aL.y += up.y * lift; aR.x += up.x * lift; aR.y += up.y * lift;
    var jaw = 0; if (bs) for (var i = 0; i < bs.length; i++) if (bs[i].categoryName === "jawOpen") { jaw = bs[i].score; break; }
    var pitch = Math.max(0.78, Math.min(1.08, ul / (faceW * 1.3)));                          // nodding makes the head look shorter
    return {
      top: sm.xy("t", pt(10), now), chin: sm.xy("c", pt(152), now), sL: sm.xy("sl", pt(234), now), sR: sm.xy("sr", pt(454), now), eL: sm.xy("el", { x: (pt(33).x + pt(133).x) / 2, y: (pt(33).y + pt(133).y) / 2 }, now), eR: sm.xy("er", { x: (pt(263).x + pt(362).x) / 2, y: (pt(263).y + pt(362).y) / 2 }, now), cL: sm.xy("cl", pt(205), now), cR: sm.xy("cr", pt(425), now),
      aL: sm.xy("aL", aL, now), aR: sm.xy("aR", aR, now), nose: sm.xy("n", pt(1), now), lip: sm.xy("l", pt(17), now), mouth: sm.xy("m", { x: (pt(13).x + pt(14).x) / 2, y: (pt(13).y + pt(14).y) / 2 }, now),
      w: sm.p("w", faceW, now, 1.2, 0.02), roll: sm.p("r", roll, now, 1.5, 1.5), yaw: sm.p("y", yaw, now, 1.2, 1.0), jaw: sm.p("j", jaw, now, 2, 2), pitch: sm.p("p", pitch, now, 1.2, 1.0)
    };
  };
  /* shapes are drawn in "face units" (1 = the width of the face). The left ear is drawn pointing outward to the left (negative x) and mirrored for the right. */
  function earPath(g, k) {
    g.beginPath();
    if (k === "dog") { g.moveTo(0.05, 0.02); g.bezierCurveTo(-0.10, -0.34, -0.42, -0.30, -0.46, 0.02); g.bezierCurveTo(-0.52, 0.32, -0.34, 0.46, -0.24, 0.32); g.bezierCurveTo(-0.16, 0.2, -0.02, 0.18, 0.05, 0.02); }
    else if (k === "cat") { g.moveTo(0.07, 0.05); g.lineTo(-0.03, -0.5); g.lineTo(-0.36, -0.1); }
    else if (k === "point") { g.moveTo(0.08, 0.05); g.lineTo(-0.05, -0.6); g.lineTo(-0.36, -0.05); }
    else if (k === "tuft") { g.moveTo(0.06, 0.04); g.lineTo(-0.04, -0.34); g.lineTo(-0.28, -0.04); }
    else if (k === "bunny") g.ellipse(-0.13, -0.5, 0.1, 0.42, -0.12, 0, Math.PI * 2);
    else if (k === "biground") g.arc(-0.24, -0.1, 0.23, 0, Math.PI * 2);
    else if (k === "flap") g.ellipse(-0.3, 0.14, 0.27, 0.33, 0.25, 0, Math.PI * 2);
    else if (k === "small") g.ellipse(-0.2, -0.06, 0.16, 0.1, -0.55, 0, Math.PI * 2);
    else if (k === "side") g.ellipse(-0.32, 0.0, 0.22, 0.075, -0.18, 0, Math.PI * 2);
    else g.arc(-0.2, -0.07, 0.17, 0, Math.PI * 2);   // round
    g.closePath();
  }
  var INNER = { cat: [-0.11, -0.12], bunny: [-0.13, -0.5], point: [-0.12, -0.1], tuft: [-0.1, -0.1], dog: [-0.22, 0.06], biground: [-0.24, -0.1], flap: [-0.3, 0.14], small: [-0.2, -0.06], side: [-0.32, 0], round: [-0.2, -0.07] };
  function drawEar(g, shape, c, S, side, k) {
    if (shape === "none") return;
    g.save(); g.scale(-side * S * k, S * k);
    earPath(g, shape); g.fillStyle = c[0]; g.fill(); g.lineWidth = 0.018; g.lineJoin = "round"; g.strokeStyle = c[1]; g.stroke();
    var c0 = INNER[shape] || INNER.round;
    g.save(); earPath(g, shape); g.clip(); g.translate(c0[0], c0[1]); g.scale(0.58, 0.58); g.translate(-c0[0], -c0[1]); earPath(g, shape); g.fillStyle = c[2]; g.fill(); g.restore();
    g.restore();
  }
  function hornPath(g, tipx, tipy, w) { g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(tipx * 0.2, tipy * 0.6, tipx, tipy); g.quadraticCurveTo(tipx * 0.9 + w, tipy * 0.5, w, 0); g.closePath(); }
  function at(g, p, roll, fn) { g.save(); g.translate(p.x, p.y); g.rotate(roll); fn(); g.restore(); }
  function dot(g, x, y, r, col, a) { g.save(); g.globalAlpha *= (a == null ? 1 : a); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.restore(); }
  function drawAR(g, sp, P) {
    var S = P.w, R = P.roll, kL = 1 + 0.4 * P.yaw, kR = 1 - 0.4 * P.yaw, ex = sp.x || [], es = sp.es || 1;
    function has(n) { for (var i = 0; i < ex.length; i++) if (ex[i].split(":")[0] === n) return ex[i].split(":")[1] || true; return false; }
    var mid = { x: (P.aL.x + P.aR.x) / 2, y: (P.aL.y + P.aR.y) / 2 };
    // lion mane first: a ring of fluffy tufts around the face
    if (has("mane")) at(g, { x: (P.top.x + P.chin.x) / 2, y: (P.top.y + P.chin.y) / 2 }, R, function () {
      for (var i = 0; i < 16; i++) { var an = i / 16 * Math.PI * 2; dot(g, Math.cos(an) * S * 0.58, Math.sin(an) * S * 0.7, S * 0.12, i % 2 ? "#a8661a" : "#c98a2b"); }
    });
    if (has("wool")) at(g, mid, R, function () { g.translate(0, -S * 0.1); [[-0.3, 0], [-0.15, -0.1], [0, -0.14], [0.15, -0.1], [0.3, 0]].forEach(function (p) { dot(g, p[0] * S, p[1] * S, S * 0.13, "#f6f2ea"); dot(g, p[0] * S, p[1] * S, S * 0.13, "rgba(140,130,120,.25)", 0.5); }); });
    // antlers / horns / ossicones sit on the ear anchors
    var sides = [[P.aL, -1, kL], [P.aR, 1, kR]];
    sides.forEach(function (e) {
      at(g, e[0], R, function () {
        g.translate(0, -S * (sp.e === "dog" ? 0.11 : 0.04)); g.scale(1, P.pitch);
        if (has("antler")) {   // brown branching antlers
          g.save(); g.scale(-e[1] * S * e[2], S * e[2]); g.strokeStyle = "#6b4020"; g.lineWidth = 0.035; g.lineCap = "round";
          g.beginPath(); g.moveTo(-0.05, -0.05); g.lineTo(-0.16, -0.5); g.moveTo(-0.12, -0.3); g.lineTo(-0.32, -0.42); g.moveTo(-0.15, -0.44); g.lineTo(-0.02, -0.62); g.stroke(); g.restore();
        }
        if (has("hornsm")) { g.save(); g.scale(-e[1] * S * e[2], S * e[2]); g.translate(0.02, -0.08); hornPath(g, -0.1, -0.3, 0.04); g.fillStyle = "#f3e9cc"; g.fill(); g.lineWidth = 0.012; g.strokeStyle = "#a89a72"; g.stroke(); g.restore(); }
        if (has("ossi")) { g.save(); g.scale(-e[1] * S * e[2], S * e[2]); g.strokeStyle = "#8a5a14"; g.lineWidth = 0.04; g.lineCap = "round"; g.beginPath(); g.moveTo(-0.06, -0.05); g.lineTo(-0.08, -0.34); g.stroke(); dot(g, -0.08, -0.36, 0.05, "#5a3a10"); g.restore(); }
        g.save(); drawEar(g, sp.e, sp.ec, S * es, e[1], e[2]); g.restore();
      });
    });
    // top-of-head pieces
    if (has("horn")) at(g, P.top, R, function () { g.translate(0, -S * 0.02); g.beginPath(); g.moveTo(-S * 0.07, 0); g.lineTo(0, -S * 0.5); g.lineTo(S * 0.07, 0); g.closePath(); g.fillStyle = "#ffe27a"; g.fill(); g.strokeStyle = "#c8962a"; g.lineWidth = S * 0.012; g.stroke(); for (var i = 1; i < 5; i++) { g.beginPath(); g.moveTo(-S * 0.07 * (1 - i / 5), -S * 0.5 * i / 5 + S * 0.01); g.lineTo(S * 0.07 * (1 - i / 5), -S * 0.5 * i / 5 - S * 0.02); g.stroke(); } });
    if (has("fin")) at(g, P.top, R, function () { g.scale(S, S * P.pitch); g.beginPath(); g.moveTo(-0.12, 0.02); g.quadraticCurveTo(-0.02, -0.3, 0.16, -0.42); g.quadraticCurveTo(0.12, -0.12, 0.15, 0.02); g.closePath(); g.fillStyle = sp.ec[0]; g.fill(); g.lineWidth = 0.016; g.strokeStyle = sp.ec[1]; g.stroke(); });
    if (has("crown")) at(g, P.top, R, function () { g.translate(0, -S * 0.04); var w = S * (sp.e === "none" && ex.length === 1 ? 0.5 : 0.3), h = w * 0.7; g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2, -h * 0.6); g.lineTo(-w / 4, -h * 0.25); g.lineTo(0, -h); g.lineTo(w / 4, -h * 0.25); g.lineTo(w / 2, -h * 0.6); g.lineTo(w / 2, 0); g.closePath(); g.fillStyle = "#ffd23f"; g.fill(); g.lineWidth = S * 0.012; g.strokeStyle = "#9a6b00"; g.stroke(); dot(g, 0, -h * 0.35, w * 0.06, "#ff4f7a"); });
    if (has("frogeyes")) [[P.aL, 1], [P.aR, 1]].forEach(function (e) { at(g, e[0], R, function () { g.translate(0, -S * 0.06); dot(g, 0, 0, S * 0.13, "#5fbf4a"); g.lineWidth = S * 0.012; g.strokeStyle = "#2d6e22"; g.stroke(); dot(g, 0, 0, S * 0.085, "#fff"); dot(g, 0, 0, S * 0.045, "#111"); }); });
    if (has("phones")) { at(g, mid, R, function () { g.translate(0, -S * 0.02); g.beginPath(); g.moveTo(P.sL.x - mid.x, P.sL.y - mid.y); g.quadraticCurveTo(0, -S * 0.5, P.sR.x - mid.x, P.sR.y - mid.y); g.lineWidth = S * 0.04; g.strokeStyle = "#2b2b33"; g.stroke(); }); [P.sL, P.sR].forEach(function (p) { at(g, p, R, function () { dot(g, 0, 0, S * 0.11, "#e63b5f"); dot(g, 0, 0, S * 0.06, "#2b2b33"); }); }); }
    // face paint: follows the cheeks and eyes
    if (has("blush")) [P.cL, P.cR].forEach(function (p) { dot(g, p.x, p.y, S * 0.07, "#ff6f9e", 0.38); });
    if (has("eyepatch")) [P.eL, P.eR].forEach(function (p, i) { at(g, p, R, function () { g.rotate(i ? -0.5 : 0.5); g.beginPath(); g.ellipse(0, 0, S * 0.07, S * 0.115, 0, 0, Math.PI * 2); g.fillStyle = "rgba(20,20,24,.72)"; g.fill(); }); });
    if (has("owleyes")) [P.eL, P.eR].forEach(function (p) { dot(g, p.x, p.y, S * 0.15, "rgba(255,255,255,.5)"); g.save(); g.beginPath(); g.arc(p.x, p.y, S * 0.15, 0, Math.PI * 2); g.lineWidth = S * 0.02; g.strokeStyle = "#7b5a38"; g.stroke(); g.restore(); });
    var sc = has("stripes"); if (sc) { var col = sc === true ? "#3b2410" : sc; [[P.cL, -1], [P.cR, 1]].forEach(function (e) { at(g, e[0], R, function () { g.strokeStyle = col; g.globalAlpha *= 0.85; g.lineWidth = S * 0.022; g.lineCap = "round"; for (var i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(e[1] * S * 0.05, i * S * 0.05); g.lineTo(e[1] * S * 0.19, i * S * 0.05 + i * S * 0.035); g.stroke(); } }); }); at(g, P.top, R, function () { g.strokeStyle = col; g.lineWidth = S * 0.022; g.lineCap = "round"; g.globalAlpha *= 0.85; g.translate(0, S * 0.1); for (var i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * S * 0.07, 0); g.lineTo(i * S * 0.07, S * 0.07); g.stroke(); } }); }
    var sp2 = has("spots"); if (sp2) { var sc2 = sp2 === true ? "#2b2b2b" : sp2; at(g, P.top, R, function () { dot(g, -S * 0.22, S * 0.1, S * 0.07, sc2, 0.9); dot(g, S * 0.18, S * 0.16, S * 0.05, sc2, 0.9); dot(g, S * 0.04, S * 0.05, S * 0.035, sc2, 0.9); }); dot(g, P.cL.x, P.cL.y, S * 0.05, sc2, 0.9); dot(g, P.cR.x, P.cR.y - S * 0.03, S * 0.065, sc2, 0.9); }
    // tongue follows the mouth
    if (has("tongue") && P.jaw > 0.22) {
      var tl = S * 0.3 * Math.min(1, P.jaw * 1.7), tw = S * 0.15;
      at(g, { x: P.lip.x, y: P.lip.y - S * 0.015 }, R, function () {
        g.beginPath(); g.moveTo(-tw / 2, 0); g.lineTo(-tw / 2, tl * 0.55); g.quadraticCurveTo(-tw / 2, tl, 0, tl); g.quadraticCurveTo(tw / 2, tl, tw / 2, tl * 0.55); g.lineTo(tw / 2, 0); g.closePath();
        g.fillStyle = "#ff6f8e"; g.fill(); g.strokeStyle = "#d44a6a"; g.lineWidth = Math.max(1, S * 0.012); g.stroke(); g.beginPath(); g.moveTo(0, tl * 0.15); g.lineTo(0, tl * 0.7); g.stroke();
      });
    }
    if (has("teeth") && P.jaw > 0.12) at(g, P.mouth, R, function () { g.fillStyle = "#fff"; g.strokeStyle = "#cfc8c4"; g.lineWidth = 1; g.fillRect(-S * 0.045, -S * 0.005, S * 0.04, S * 0.06); g.strokeRect(-S * 0.045, -S * 0.005, S * 0.04, S * 0.06); g.fillRect(S * 0.005, -S * 0.005, S * 0.04, S * 0.06); g.strokeRect(S * 0.005, -S * 0.005, S * 0.04, S * 0.06); });
    if (has("teeth") && sp.e === "none" && P.jaw > 0.1) at(g, P.mouth, R, function () { g.fillStyle = "#fff"; for (var i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * S * 0.04 - S * 0.02, 0); g.lineTo(i * S * 0.04, S * 0.045); g.lineTo(i * S * 0.04 + S * 0.02, 0); g.fill(); } });
    // nose
    var nt = sp.n || ["none"], nc = nt[1];
    at(g, P.nose, R, function () {
      var t = nt[0];
      if (t === "oval") { var w = S * 0.17; g.beginPath(); g.ellipse(0, 0, w / 2, w * 0.38, 0, 0, Math.PI * 2); g.fillStyle = nc; g.fill(); g.beginPath(); g.ellipse(-w * 0.14, -w * 0.12, w * 0.14, w * 0.07, -0.3, 0, Math.PI * 2); g.fillStyle = "rgba(255,255,255,.55)"; g.fill(); }
      else if (t === "koala") { g.beginPath(); g.ellipse(0, 0, S * 0.11, S * 0.15, 0, 0, Math.PI * 2); g.fillStyle = nc; g.fill(); }
      else if (t === "tri") { var w2 = S * 0.1; g.beginPath(); g.moveTo(-w2 / 2, -w2 * 0.3); g.lineTo(w2 / 2, -w2 * 0.3); g.lineTo(0, w2 * 0.4); g.closePath(); g.fillStyle = nc; g.fill(); }
      else if (t === "bear") { g.beginPath(); g.ellipse(0, S * 0.07, S * 0.19, S * 0.14, 0, 0, Math.PI * 2); g.fillStyle = "#dba982"; g.fill(); g.beginPath(); g.ellipse(0, 0, S * 0.085, S * 0.063, 0, 0, Math.PI * 2); g.fillStyle = nc; g.fill(); }
      else if (t === "pig" || t === "snout") { var rx = S * (t === "pig" ? 0.15 : 0.17), ry = S * (t === "pig" ? 0.11 : 0.12); g.beginPath(); g.ellipse(0, S * 0.02, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = nc; g.fill(); g.lineWidth = S * 0.01; g.strokeStyle = "rgba(0,0,0,.25)"; g.stroke(); if (t === "pig") { dot(g, -S * 0.05, S * 0.02, S * 0.02, "#a84a62"); dot(g, S * 0.05, S * 0.02, S * 0.02, "#a84a62"); } else { dot(g, -S * 0.05, S * 0.01, S * 0.018, "rgba(0,0,0,.45)"); dot(g, S * 0.05, S * 0.01, S * 0.018, "rgba(0,0,0,.45)"); } }
      else if (t === "trunk") { g.beginPath(); g.moveTo(-S * 0.08, -S * 0.04); g.lineTo(S * 0.08, -S * 0.04); g.quadraticCurveTo(S * 0.1, S * 0.3, S * 0.02, S * 0.34); g.quadraticCurveTo(-S * 0.1, S * 0.3, -S * 0.08, -S * 0.04); g.closePath(); g.fillStyle = nc; g.fill(); g.lineWidth = S * 0.012; g.strokeStyle = "#5c6670"; g.stroke(); }
      else if (t === "beak") { g.beginPath(); g.moveTo(-S * 0.09, -S * 0.04); g.lineTo(S * 0.09, -S * 0.04); g.lineTo(0, S * 0.1); g.closePath(); g.fillStyle = nc; g.fill(); g.lineWidth = S * 0.01; g.strokeStyle = "#c9700a"; g.stroke(); }
      if (has("whisk")) { g.strokeStyle = "rgba(255,255,255,.92)"; g.lineWidth = Math.max(1.5, S * 0.012); g.lineCap = "round"; [-1, 1].forEach(function (sd) { [-0.05, 0.02, 0.09].forEach(function (dy, i) { g.beginPath(); g.moveTo(sd * S * 0.1, S * dy * 0.6); g.lineTo(sd * S * 0.42, S * (dy + (i - 1) * 0.05)); g.stroke(); }); }); }
    });
  }

  /* ------------- wrap getUserMedia so the page gets the filtered camera ------------- */
  var md = navigator.mediaDevices;
  if (md && md.getUserMedia && window.HTMLCanvasElement && HTMLCanvasElement.prototype.captureStream) {
    var orig = md.getUserMedia.bind(md);
    md.getUserMedia = function (c) {
      if (!c || !c.video) return orig(c);
      return orig(c).then(function (raw) {
        if (!raw.getVideoTracks().length) return raw;
        try { var pipe = new Pipe(raw); pipes.push(pipe); return pipe.start().then(function (out) { return out; }, function () { return raw; }); } catch (e) { console.error("Filter pipeline failed:", e); return raw; }
      });
    };
  }

  /* ------------------------------- panel ------------------------------- */
  function thumb(it) {
    if (it.ar) return '<span class="va-none">' + it.emoji + "</span>";   // a picture box exactly the size of this animal, so neighbours on the sheet never show
    var box = 58, s = box / Math.max(it.w, it.h);
    return '<span class="va-th"><i style="width:' + Math.round(it.w * s) + 'px;height:' + Math.round(it.h * s) + 'px;background-image:url(' + ATLAS + ');background-repeat:no-repeat;background-size:' + (2048 * s) + 'px auto;background-position:' + (-it.x * s) + 'px ' + (-it.y * s) + 'px"></i></span>';
  }
  var built = false;
  function build() {
    if (built || !document.body) return; built = true;
    var css = document.createElement("style");
    css.textContent = [
      "#vaBtn{position:fixed;right:12px;bottom:calc(150px + env(safe-area-inset-bottom));z-index:9500;display:flex;align-items:center;gap:6px;border:0;border-radius:24px;padding:11px 16px;background:linear-gradient(135deg,#1d6fe8,#0f4bb5);color:#fff;font:800 14px system-ui,Arial,sans-serif;box-shadow:0 8px 22px rgba(15,75,181,.45);cursor:pointer}",
      "#vaPanel{position:fixed;left:0;right:0;bottom:0;z-index:9600;display:none;background:rgba(10,32,78,.96);backdrop-filter:blur(8px);color:#fff;border-radius:22px 22px 0 0;padding:14px 12px calc(14px + env(safe-area-inset-bottom));font-family:system-ui,Arial,sans-serif;box-shadow:0 -12px 40px rgba(0,0,0,.45)}",
      "#vaPanel.on{display:block}#vaPanel .hd{display:flex;align-items:center;justify-content:space-between;padding:0 6px 8px}#vaPanel .hd b{font-size:17px}#vaPanel .hd button{border:0;background:rgba(255,255,255,.14);color:#fff;width:34px;height:34px;border-radius:50%;font-size:17px;cursor:pointer}",
      "#vaStatus{min-height:18px;padding:0 6px 8px;font-size:13px;font-weight:700;color:#9fd3ff}",
      "#vaGrid{display:grid;grid-auto-flow:column;grid-template-rows:repeat(2,auto);gap:8px;overflow-x:auto;padding:2px 6px 6px;scrollbar-width:none}#vaGrid::-webkit-scrollbar{display:none}",
      "#vaGrid button{width:76px;border:2px solid transparent;border-radius:16px;background:rgba(255,255,255,.1);color:#fff;padding:6px 4px 5px;display:flex;flex-direction:column;align-items:center;gap:3px;font:700 11px system-ui,Arial,sans-serif;cursor:pointer}",
      "#vaGrid button.on{border-color:#6ec1ff;background:rgba(110,193,255,.25)}.va-th{display:flex;align-items:center;justify-content:center;width:58px;height:58px}.va-th i{display:block}.va-none{display:flex;align-items:center;justify-content:center;width:58px;height:58px;font-size:26px}"
    ].join("");
    document.head.appendChild(css);
    var panel = document.createElement("div"); panel.id = "vaPanel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Animal filters");
    panel.innerHTML = '<div class="hd"><b>🐾 Animal Filters</b><button type="button" id="vaX" aria-label="Close">✕</button></div><div id="vaStatus"></div><div id="vaGrid"><button type="button" data-id="none"><span class="va-none">🚫</span>None</button>' +
      ITEMS.map(function (it) { return '<button type="button" data-id="' + it.id + '">' + thumb(it) + it.name + "</button>"; }).join("") + "</div>";
    document.body.appendChild(panel);
    panel.querySelector("#vaX").onclick = close;
    panel.querySelector("#vaGrid").onclick = function (e) { var b = e.target.closest("button"); if (b) select(b.dataset.id); };
    if (!document.querySelector("[data-vico-filters]")) {
      var btn = document.createElement("button"); btn.id = "vaBtn"; btn.type = "button"; btn.innerHTML = "🐾 Filters"; btn.onclick = open; document.body.appendChild(btn);
    }
    document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-vico-filters]"); if (t) { e.preventDefault(); open(); } });
    paintSel();
    // hide the OLD filter picker (selectors you list in VICO_HIDE_OLD_FILTERS, plus the usual ids)
    var list = (window.VICO_HIDE_OLD_FILTERS || []).concat(["#filterPanel", "#filtersPanel", "#filterBar", "#filterList", "#filtersBtn", "#filterBtn", "#effectsPanel", "#effectsBtn", ".filter-panel", ".filters-panel", ".filter-bar", ".filter-strip"]);
    var st = document.createElement("style"); st.textContent = list.join(",") + "{display:none!important}"; document.head.appendChild(st);
  }
  function paintSel() { var g = document.getElementById("vaGrid"); if (!g) return; [].forEach.call(g.children, function (b) { b.classList.toggle("on", b.dataset.id === cur); }); }
  function open() { build(); loadAtlas(); document.getElementById("vaPanel").classList.add("on"); var b = document.getElementById("vaBtn"); if (b) b.style.display = "none"; if (cur !== "none") loadTracker(); }
  function close() { var p = document.getElementById("vaPanel"); if (p) p.classList.remove("on"); var b = document.getElementById("vaBtn"); if (b) b.style.display = ""; }
  function select(id) {
    if (id !== "none" && !BY[id]) return; cur = id; try { localStorage.setItem(KEY, id); } catch (e) { /* ignore */ }
    paintSel(); pipes.forEach(function (p) { p.pose = null; p.lastAR = null; p.sm = null; p.fade = 0; p.noFace = false; });
    if (id !== "none") { loadAtlas(); loadTracker(); if (tracker.st === "ready") setStatus(BY[id].name + " is on."); } else setStatus("Filter off.");
    listeners.forEach(function (f) { try { f(id); } catch (e) { /* ignore */ } });
  }

  window.VicoAnimals = {
    list: ITEMS.map(function (i) { return { id: i.id, name: i.name }; }), get current() { return cur; },
    open: open, close: close, select: select, preload: function () { loadAtlas(); loadTracker(); }, onChange: function (f) { listeners.push(f); }, _fake: null
  };
  loadAtlas(); if (cur !== "none") loadTracker();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
