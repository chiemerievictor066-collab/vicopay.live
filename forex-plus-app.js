/* VicoPay Forex Academy Plus - the app. Free tools work for everybody; AI, journal, live class and Q&A need the Academy membership (paid in forex.html). Education only. */
(function () {
  "use strict";
  var D = window.FXD, C = window.FXC;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var today = function () { return new Date().toISOString().slice(0, 10); };
  var DAYMS = 86400000;

  /* ---------- saved state (this phone) + cloud copy for members ---------- */
  var KEY = "fxp_v2", ST;
  try { ST = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { ST = {}; }
  ["path", "quiz", "exam", "days"].forEach(function (k) { if (!Array.isArray(ST[k])) ST[k] = []; });
  ["boxes", "checks", "mins"].forEach(function (k) { if (!ST[k] || typeof ST[k] !== "object") ST[k] = {}; });
  ST.goal = ST.goal || 20; ST.notes = ST.notes || ""; ST.flags = ST.flags || {}; ST.plan = ST.plan || {};
  var cloudTimer = 0, S = { signedIn: false, member: false, status: null, plans: null, aiHistory: [], usage: null, glossary: null, contact: null };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { } if (S.member) { clearTimeout(cloudTimer); cloudTimer = setTimeout(function () { api("/api/forex/plus/progress/learn-state", { method: "PUT", body: JSON.stringify({ data: ST }) }).catch(function () { }); }, 2500); } }
  function api(url, opts) {
    opts = opts || {}; opts.headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    return fetch(url, opts).then(function (r) { return r.json().catch(function () { return { success: false, message: "The server sent an unreadable answer." }; }).then(function (d) { if (!r.ok || d.success === false) { var e = new Error(d.message || "Something went wrong."); e.status = r.status; e.code = d.code; e.upgradeUrl = d.upgradeUrl; throw e; } return d; }); });
  }
  function note(id, msg, good) { var e = $(id); if (e) { e.textContent = msg; e.style.color = good ? "var(--green)" : "var(--red)"; } }
  function markDay(min) { var t = today(); if (ST.days.indexOf(t) < 0) ST.days.push(t); ST.mins[t] = (ST.mins[t] || 0) + (min || 0); ST.days = ST.days.slice(-400); save(); }
  function streak() { var s = 0, d = new Date(); if (ST.days.indexOf(d.toISOString().slice(0, 10)) < 0) d = new Date(d - DAYMS); while (ST.days.indexOf(d.toISOString().slice(0, 10)) >= 0) { s++; d = new Date(d - DAYMS); } return s; }

  /* ---------- tabs ---------- */
  var TABS = [["home", "🏠 Home"], ["calc", "🧮 Calculators"], ["learn", "🎓 Learn"], ["lib", "📚 Library"], ["ai", "🤖 AI Tutor"], ["journal", "📓 Journal"], ["live", "🔴 Live class"], ["contact", "📞 Contact director"], ["feat", "✅ All tools"]];
  var built = {};
  function showTab(name) {
    document.querySelectorAll(".tabpage").forEach(function (x) { x.classList.toggle("hidden", x.id !== "t-" + name); });
    document.querySelectorAll(".tab").forEach(function (x) { x.classList.toggle("active", x.dataset.tab === name); });
    if (!built[name] && BUILD[name]) { built[name] = 1; BUILD[name](); } else if (REFRESH[name]) REFRESH[name]();
    try { history.replaceState(null, "", "#" + name); } catch (e) { }
    window.scrollTo({ top: 0 });
  }
  function priceText() { var p = S.plans || {}; return (p.base ? "₦" + Number(p.base.ngn).toLocaleString() + " or $" + p.base.usd : (p.ngn ? "₦" + Number(p.ngn).toLocaleString() + " or $" + p.usd : "one payment")); }
  function gate(name, why) {
    if (!S.signedIn) return '<div class="panel"><h2>🔒 ' + esc(why) + '</h2><p class="muted">Reading the lesson notes and the library is free. Anything with AI, practice or tools needs the one-time Academy payment (' + priceText() + '). Sign in first.</p><a class="btn primary" href="join-now.html?next=forex-plus.html">Sign in</a></div>';
    return '<div class="panel"><h2>🔒 ' + esc(why) + '</h2><p class="muted">Reading the lesson notes and the library is free. Anything with AI, practice or tools needs the one-time Academy payment (<b>' + priceText() + '</b>). After it you get 25 AI questions a day, and you can add an AI plan any time.</p><div class="row"><button class="primary" data-join="NGN">Pay in Naira</button><button data-join="USD">Pay in Dollars</button><a class="btn" href="ai-upgrade.html?reason=join">See the plans</a></div><div class="small" id="joinMsg2"></div></div>';
  }
  var BUILD = {}, REFRESH = {};

  /* ---------- membership ---------- */
  function loadMembership() {
    return Promise.all([api("/api/forex/status").catch(function () { return {}; }), api("/api/forex/plans").catch(function () { return {}; })]).then(function (r) {
      S.status = r[0] || {}; S.plans = r[1] || {}; S.signedIn = !!S.status.signedIn; S.member = !!S.status.member;
      renderMember();
      if (S.member) { api("/api/forex/plus/progress/learn-state").then(function (d) { if (d.data && typeof d.data === "object") { ["path", "quiz", "exam", "days"].forEach(function (k) { var a = d.data[k] || []; ST[k] = k === "days" ? Array.from(new Set(ST[k].concat(a))).sort() : (a.length >= ST[k].length ? a : ST[k]); }); ["boxes", "checks", "mins"].forEach(function (k) { ST[k] = Object.assign({}, d.data[k] || {}, ST[k]); }); ST.notes = ST.notes || d.data.notes || ""; ST.plan = Object.keys(ST.plan).length ? ST.plan : (d.data.plan || {}); try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { } if (built.home) BUILD.home(); } }).catch(function () { }); }
    });
  }
  function renderMember() {
    var p = S.plans || {}, b = $("memberBar"); p = { ngn: p.ngn || (p.base && p.base.ngn), usd: p.usd || (p.base && p.base.usd) };
    if (S.member) b.innerHTML = '<span class="pill ok">Member ✓</span> <span class="small">Your membership is active: AI tutor, tools, journal, live class and Q&amp;A are open.</span> <a class="btn" href="ai-upgrade.html">AI plans</a>';
    else b.innerHTML = '<div><b>' + (S.signedIn ? "Join the Academy to unlock the AI tutor, journal, live class and Q&A" : "Sign in to save your progress and join the Academy") + '</b><div class="small">Calculators, lessons, quizzes and the library are free for everyone.</div></div><div class="row">' +
      (S.signedIn ? '<button class="primary" data-join="NGN">Pay ' + (p.ngn ? "₦" + Number(p.ngn).toLocaleString() : "in Naira") + '</button><button data-join="USD">Pay ' + (p.usd ? "$" + p.usd : "in USD") + '</button>' : '<a class="btn primary" href="join-now.html?next=forex-plus.html">Sign in</a>') + '</div><div class="small" id="joinMsg"></div>';
  }
  document.addEventListener("click", function (e) {
    var j = e.target.closest("[data-join]"); if (!j) return;
    var cur = j.dataset.join || "NGN"; j.disabled = true;
    api("/api/forex/checkout", { method: "POST", body: JSON.stringify({ currency: cur }) }).then(function (d) { if (d.authorization_url) location.href = d.authorization_url; else throw new Error("Payment link missing."); })
      .catch(function (er) { j.disabled = false; ["joinMsg", "joinMsg2"].forEach(function (id) { note(id, er.message); }); });
  });

  /* ================= HOME ================= */
  BUILD.home = function () {
    var done = ST.path.length, total = D.PATH.length, tip = D.TIPS[Math.floor(Date.now() / DAYMS) % D.TIPS.length], ref = D.PSYCH[Math.floor(Date.now() / DAYMS) % D.PSYCH.length];
    var mastered = Object.keys(ST.boxes).filter(function (k) { return ST.boxes[k].b >= 5; }).length, best = ST.quiz.reduce(function (a, q) { return Math.max(a, q.score / q.total); }, 0);
    var ach = achievements(), got = ach.filter(function (a) { return a.got; }).length;
    $("t-home").innerHTML =
      '<div class="grid3"><div class="panel"><div class="muted">🔥 Study streak</div><div class="stat">' + streak() + ' day' + (streak() === 1 ? "" : "s") + '</div></div>' +
      '<div class="panel"><div class="muted">Lessons done</div><div class="stat">' + done + ' / ' + total + '</div><div class="bar"><i style="width:' + Math.round(done / total * 100) + '%"></i></div></div>' +
      '<div class="panel"><div class="muted">Best quiz score</div><div class="stat">' + (ST.quiz.length ? Math.round(best * 100) + "%" : "-") + '</div></div></div>' +
      '<div class="grid"><div class="panel"><div class="eyebrow">Tip of the day</div><p style="font-size:17px">' + esc(tip) + '</p></div><div class="panel"><div class="eyebrow">Today\'s reflection</div><p style="font-size:17px">' + esc(ref) + '</p><button data-go="journal">Write it in my journal</button></div></div>' +
      '<div class="panel"><h2>Where to start</h2><div class="grid3">' + [["calc", "🧮", "50 calculators", "Position size, pip value, margin, risk of ruin..."], ["learn", "🎓", "Learning path", D.PATH.length + " lessons, flashcards, quizzes and an exam"], ["lib", "📚", "Library", "Candles, patterns, indicators, pairs, sessions, safety"], ["ai", "🤖", "AI tutor", "12 study modes (members)"], ["journal", "📓", "Trade journal", "Stats and reviews (members)"], ["contact", "📞", "Talk to the director", "Call, WhatsApp or message"]].map(function (x) { return '<button class="card-btn" data-go="' + x[0] + '"><span style="font-size:26px">' + x[1] + '</span><b>' + x[2] + '</b><span class="small">' + x[3] + '</span></button>'; }).join("") + '</div></div>' +
      '<div class="panel"><h2>Achievements <span class="small">(' + got + ' of ' + ach.length + ')</span></h2><div class="ach">' + ach.map(function (a) { return '<div class="a ' + (a.got ? "on" : "") + '" title="' + esc(a.how) + '"><span>' + a.icon + '</span><b>' + esc(a.name) + '</b><small>' + esc(a.how) + '</small></div>'; }).join("") + '</div></div>' +
      '<div class="panel"><h2>Market sessions now</h2><div id="homeSessions"></div></div>';
    drawSessions("homeSessions");
  };
  REFRESH.home = function () { BUILD.home(); };
  document.addEventListener("click", function (e) { var g = e.target.closest("[data-go]"); if (g) showTab(g.dataset.go); });
  function achievements() {
    var mastered = Object.keys(ST.boxes).filter(function (k) { return ST.boxes[k].b >= 5; }).length, q = ST.quiz, perfect = q.some(function (x) { return x.score === x.total; });
    var begin = D.PATH.map(function (p, i) { return p[0] === "Beginner" ? i : -1; }).filter(function (i) { return i >= 0; });
    return [
      { icon: "🌱", name: "First lesson", how: "Finish 1 lesson", got: ST.path.length >= 1 }, { icon: "📘", name: "Ten lessons", how: "Finish 10 lessons", got: ST.path.length >= 10 },
      { icon: "🎓", name: "Beginner graduate", how: "Finish all beginner lessons", got: begin.every(function (i) { return ST.path.indexOf(i) >= 0; }) }, { icon: "🏆", name: "Whole path", how: "Finish every lesson", got: ST.path.length >= D.PATH.length },
      { icon: "🔥", name: "3-day streak", how: "Study 3 days in a row", got: streak() >= 3 }, { icon: "⚡", name: "7-day streak", how: "Study 7 days in a row", got: streak() >= 7 }, { icon: "💎", name: "30-day streak", how: "Study 30 days in a row", got: streak() >= 30 },
      { icon: "❓", name: "First quiz", how: "Finish a quiz", got: q.length >= 1 }, { icon: "🧠", name: "Quiz regular", how: "Finish 5 quizzes", got: q.length >= 5 }, { icon: "🎯", name: "Perfect score", how: "Get 100% in a quiz", got: perfect },
      { icon: "📝", name: "Exam passed", how: "Pass the exam (70%)", got: ST.exam.some(function (x) { return x.pass; }) }, { icon: "🃏", name: "Card master", how: "Master 10 flashcards", got: mastered >= 10 },
      { icon: "✅", name: "Checklist habit", how: "Tick 10 checklist items", got: Object.keys(ST.checks).reduce(function (a, k) { return a + Object.keys(ST.checks[k]).length; }, 0) >= 10 }, { icon: "📋", name: "Plan builder", how: "Save a trading plan", got: !!ST.plan.saved },
      { icon: "🤖", name: "Asked the AI", how: "Use the AI tutor once", got: !!ST.flags.ai }, { icon: "📓", name: "Journal keeper", how: "Save a journal trade", got: !!ST.flags.journal }
    ];
  }

  /* ================= CALCULATORS ================= */
  BUILD.calc = function () {
    if (!S.member) { $("t-calc").innerHTML = gate("calc", "The calculators are for members"); return; }
    var cats = ["All"].concat(Array.from(new Set(C.LIST.map(function (x) { return x.cat; })))), cat = "All";
    $("t-calc").innerHTML = '<div class="panel"><h2>' + C.LIST.length + ' forex calculators</h2><p class="muted">Free. They run on your phone, nothing is sent anywhere. Results are for learning: check your broker\'s contract size and fees.</p><input id="cq" class="search" placeholder="Search calculators (e.g. margin, pip, risk)"><div class="chips" id="cchips">' + cats.map(function (c, i) { return '<button class="chip' + (i ? "" : " on") + '" data-c="' + esc(c) + '">' + esc(c) + '</button>'; }).join("") + '</div></div><div id="clist"></div>';
    function draw() {
      var q = $("cq").value.trim().toLowerCase(), l = C.LIST.filter(function (x) { return (cat === "All" || x.cat === cat) && (!q || (x.name + " " + x.desc).toLowerCase().indexOf(q) >= 0); });
      $("clist").innerHTML = l.map(function (x) { return '<details class="panel calc" data-id="' + x.id + '"><summary><b>' + esc(x.name) + '</b><span class="small"> · ' + esc(x.cat) + '</span><div class="small">' + esc(x.desc) + '</div></summary><div class="cbody"></div></details>'; }).join("") || '<div class="panel muted">No calculator matches that search.</div>';
    }
    $("cq").oninput = draw; $("cchips").onclick = function (e) { var b = e.target.closest(".chip"); if (!b) return; cat = b.dataset.c; document.querySelectorAll("#cchips .chip").forEach(function (x) { x.classList.toggle("on", x === b); }); draw(); };
    $("clist").addEventListener("toggle", function (e) {
      var d = e.target; if (!d.open || d.dataset.ready) return; d.dataset.ready = 1; var def = C.LIST.filter(function (x) { return x.id === d.dataset.id; })[0], body = d.querySelector(".cbody");
      body.innerHTML = def.fields.map(function (f, i) { return '<div class="field"><label>' + esc(f[1]) + '</label><input data-k="' + f[0] + '" type="number" inputmode="decimal" step="any" value="' + f[2] + '"></div>'; }).join("") + '<button class="primary go">Calculate</button><div class="result"></div>';
      var run = function () { var v = {}; body.querySelectorAll("input").forEach(function (i) { v[i.dataset.k] = i.value; }); var out; try { out = def.run(v); } catch (er) { out = { error: "Please check the numbers." }; } var r = body.querySelector(".result"); if (out && out.error) { r.innerHTML = '<span style="color:var(--red)">' + esc(out.error) + '</span>'; return; } r.innerHTML = out.map(function (x) { return '<div class="rrow"><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join(""); markDay(0); };
      body.querySelector(".go").onclick = run; body.querySelectorAll("input").forEach(function (i) { i.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); }); }); run();
    }, true);
    draw();
  };

  /* ================= LEARN ================= */
  var learnSub = "path";
  BUILD.learn = function () {
    var subs = [["path", "Learning path"], ["cards", "Flashcards"], ["quiz", "Quiz"], ["exam", "Exam"], ["goals", "Goals & notes"]];
    $("t-learn").innerHTML = '<div class="chips" id="lsubs">' + subs.map(function (s) { return '<button class="chip' + (s[0] === learnSub ? " on" : "") + '" data-s="' + s[0] + '">' + s[1] + '</button>'; }).join("") + '</div><div id="lbody"></div>';
    $("lsubs").onclick = function (e) { var b = e.target.closest(".chip"); if (!b) return; learnSub = b.dataset.s; document.querySelectorAll("#lsubs .chip").forEach(function (x) { x.classList.toggle("on", x === b); }); drawLearn(); };
    drawLearn();
  };
  function drawLearn() { if (!S.member && learnSub !== "path") { $("lbody").innerHTML = gate("learn", "Flashcards, quizzes, the exam and goals are for members"); return; } ({ path: lPath, cards: lCards, quiz: lQuiz, exam: lExam, goals: lGoals })[learnSub](); }
  function lPath() {
    var lv = ["Beginner", "Intermediate", "Advanced"], h = '<div class="panel">' + (S.member ? '' : '<div class="note">You can read the whole list for free. Ticking lessons, tracking progress and the AI explainer are for members.</div>') + '<b>' + ST.path.length + ' of ' + D.PATH.length + ' lessons done</b><div class="bar"><i style="width:' + Math.round(ST.path.length / D.PATH.length * 100) + '%"></i></div><p class="small">Tick a lesson when you finish it. The AI tutor (members) can explain any topic in simple words. The full video lessons are in the main <a href="forex.html">Forex Academy</a>.</p></div>';
    lv.forEach(function (L) { h += '<div class="panel"><h3>' + L + '</h3>' + D.PATH.map(function (p, i) { return p[0] === L ? '<label class="chk"><input type="checkbox" data-i="' + i + '"' + (ST.path.indexOf(i) >= 0 ? " checked" : "") + (S.member ? "" : " disabled") + '> <span>' + (i + 1) + '. ' + esc(p[1]) + ' <small class="muted">· ' + p[2] + ' min</small></span>' + (S.member ? ' <button class="mini" data-ask="' + esc(p[1]) + '">Explain</button>' : '') + '</label>' : ""; }).join("") + '</div>'; });
    $("lbody").innerHTML = h;
    $("lbody").onchange = function (e) { var c = e.target.closest("input[data-i]"); if (!c) return; var i = +c.dataset.i, k = ST.path.indexOf(i); if (c.checked && k < 0) { ST.path.push(i); markDay(D.PATH[i][2]); } if (!c.checked && k >= 0) ST.path.splice(k, 1); save(); lPath(); };
  }
  document.addEventListener("click", function (e) { var a = e.target.closest("[data-ask]"); if (!a) return; showTab("ai"); setTimeout(function () { $("aiMode").value = "explain"; $("aiQ").value = a.dataset.ask; $("aiQ").focus(); }, 50); });
  // flashcards (Leitner boxes: a known card comes back later and later)
  var CARDS = null, cardCur = null, INTERVAL = [0, 1, 3, 7, 14, 30];
  function buildCards() { if (CARDS) return CARDS; CARDS = D.EXTRA_GLOSSARY.map(function (g) { return [g[0], g[1]]; }).concat(D.CANDLES.map(function (c) { return [c[0] + " (candle)", c[2] + " " + c[1]]; }), D.INDICATORS.map(function (c) { return [c[0], c[1] + " " + c[2]]; }), D.ORDERS.map(function (o) { return [o[0], o[1]]; })); return CARDS; }
  function lCards() {
    var all = buildCards(), t = Date.now(), due = all.filter(function (c) { var b = ST.boxes[c[0]]; return !b || b.due <= t; }), mastered = all.filter(function (c) { return ST.boxes[c[0]] && ST.boxes[c[0]].b >= 5; }).length;
    var h = '<div class="panel"><b>Flashcards</b><div class="small">' + all.length + ' cards · ' + due.length + ' due now · ' + mastered + ' mastered</div><div class="bar"><i style="width:' + Math.round(mastered / all.length * 100) + '%"></i></div></div>';
    if (!due.length) { $("lbody").innerHTML = h + '<div class="panel"><h3>All done for now 🎉</h3><p class="muted">Come back later. Cards you know return after 1, 3, 7, 14 and 30 days.</p></div>'; return; }
    cardCur = due[Math.floor(Math.random() * Math.min(due.length, 30))];
    $("lbody").innerHTML = h + '<div class="panel flash"><div class="small">What does this mean?</div><div class="front">' + esc(cardCur[0]) + '</div><div class="back hidden" id="cBack">' + esc(cardCur[1]) + '</div><div class="row" style="justify-content:center;margin-top:12px"><button class="primary" id="cShow">Show answer</button><button id="cNo" class="hidden">Not yet</button><button id="cYes" class="primary hidden">I knew it</button></div></div>';
    $("cShow").onclick = function () { $("cBack").classList.remove("hidden"); $("cShow").classList.add("hidden"); $("cNo").classList.remove("hidden"); $("cYes").classList.remove("hidden"); };
    var grade = function (ok) { var b = ST.boxes[cardCur[0]] || { b: 0 }, nb = ok ? Math.min(5, b.b + 1) : 0; ST.boxes[cardCur[0]] = { b: nb, due: Date.now() + INTERVAL[nb] * DAYMS + (ok ? 0 : 60000) }; markDay(1); save(); lCards(); };
    $("cNo").onclick = function () { grade(false); }; $("cYes").onclick = function () { grade(true); };
  }
  // quiz & exam
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var qz = null;
  function lQuiz() {
    var topics = ["All topics"].concat(Array.from(new Set(D.QUIZ.map(function (q) { return q[0]; }))));
    $("lbody").innerHTML = '<div class="panel"><h3>Quiz</h3><p class="muted">' + D.QUIZ.length + ' questions in the bank. You get an explanation after each answer.</p><div class="field"><label>Topic</label><select id="qTopic">' + topics.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join("") + '</select></div><button class="primary" id="qStart">Start 10 questions</button></div>' + (ST.quiz.length ? '<div class="panel"><b>Your last quizzes</b>' + ST.quiz.slice(-5).reverse().map(function (x) { return '<div class="item">' + esc(x.topic) + ' · <b>' + x.score + '/' + x.total + '</b> <span class="small">' + new Date(x.t).toLocaleDateString() + '</span></div>'; }).join("") + '</div>' : "");
    $("qStart").onclick = function () { var t = $("qTopic").value, pool = D.QUIZ.filter(function (q) { return t === "All topics" || q[0] === t; }); qz = { topic: t, qs: shuffle(pool).slice(0, 10), i: 0, score: 0, exam: false }; qzDraw(); };
  }
  function qzDraw() {
    var q = qz.qs[qz.i]; if (!q) return qzEnd();
    $("lbody").innerHTML = '<div class="panel"><div class="small">' + (qz.exam ? "EXAM · " : "") + 'Question ' + (qz.i + 1) + ' of ' + qz.qs.length + (qz.exam ? ' · <span id="exTimer"></span>' : "") + '</div><h3>' + esc(q[1]) + '</h3>' + q[2].map(function (o, i) { return '<button class="opt" data-o="' + i + '">' + esc(o) + '</button>'; }).join("") + '<div id="qFb"></div></div>';
    $("lbody").querySelectorAll(".opt").forEach(function (b) { b.onclick = function () {
      var pick = +b.dataset.o, ok = pick === q[3]; if (ok) qz.score++; qz.log = qz.log || []; qz.log.push({ q: q[1], ok: ok, ans: q[2][q[3]], why: q[4] });
      if (qz.exam) { qz.i++; qzDraw(); return; }
      $("lbody").querySelectorAll(".opt").forEach(function (x, i) { x.disabled = true; if (i === q[3]) x.classList.add("good"); else if (i === pick) x.classList.add("wrong"); });
      $("qFb").innerHTML = '<p><b>' + (ok ? "Correct ✅" : "Not quite ❌") + '</b> ' + esc(q[4]) + '</p><button class="primary" id="qNext">' + (qz.i + 1 >= qz.qs.length ? "See my score" : "Next") + '</button>'; $("qNext").onclick = function () { qz.i++; qzDraw(); }; }; });
  }
  function qzEnd() {
    clearInterval(qz.tm); var pc = Math.round(qz.score / qz.qs.length * 100), rec = { t: Date.now(), topic: qz.topic, score: qz.score, total: qz.qs.length };
    if (qz.exam) { rec.pass = pc >= 70; ST.exam.push(rec); ST.exam = ST.exam.slice(-20); } else { ST.quiz.push(rec); ST.quiz = ST.quiz.slice(-40); } markDay(qz.exam ? 20 : 8); save();
    $("lbody").innerHTML = '<div class="panel" style="text-align:center"><div class="stat">' + qz.score + ' / ' + qz.qs.length + '</div><h3>' + pc + '% ' + (qz.exam ? (rec.pass ? "· PASSED 🎓" : "· not yet, you need 70%") : "") + '</h3><p class="muted">' + (pc >= 80 ? "Strong work. Keep practising on demo." : pc >= 50 ? "Good start. Review the explanations below." : "Keep going. Re-read the lessons, then try again.") + '</p></div><div class="panel"><h3>Review</h3>' + (qz.log || []).map(function (l) { return '<div class="item">' + (l.ok ? "✅" : "❌") + ' ' + esc(l.q) + (l.ok ? "" : '<div class="small">Answer: <b>' + esc(l.ans) + '</b>. ' + esc(l.why) + '</div>') + '</div>'; }).join("") + '</div><button class="primary" id="qAgain">Back</button>';
    $("qAgain").onclick = function () { (qz.exam ? lExam : lQuiz)(); };
  }
  function lExam() {
    $("lbody").innerHTML = '<div class="panel"><h3>Exam simulator</h3><p class="muted">30 questions from all topics, 30 minutes, no hints. You need 70% to pass. Answers and explanations come at the end.</p><button class="primary" id="exStart">Start the exam</button></div>' + (ST.exam.length ? '<div class="panel"><b>Previous exams</b>' + ST.exam.slice(-5).reverse().map(function (x) { return '<div class="item">' + x.score + '/' + x.total + ' · ' + (x.pass ? "Passed" : "Not passed") + ' <span class="small">' + new Date(x.t).toLocaleDateString() + '</span></div>'; }).join("") + '</div>' : "");
    $("exStart").onclick = function () { qz = { topic: "Exam", qs: shuffle(D.QUIZ).slice(0, 30), i: 0, score: 0, exam: true, end: Date.now() + 30 * 60000 }; qzDraw(); qz.tm = setInterval(function () { var left = qz.end - Date.now(), e = $("exTimer"); if (left <= 0) { qz.i = qz.qs.length; qzDraw(); return; } if (e) e.textContent = Math.floor(left / 60000) + ":" + ("0" + Math.floor(left % 60000 / 1000)).slice(-2) + " left"; }, 1000); };
  }
  function lGoals() {
    var w = []; for (var i = 6; i >= 0; i--) { var d = new Date(Date.now() - i * DAYMS).toISOString().slice(0, 10); w.push([d.slice(5), ST.mins[d] || 0]); } var mx = Math.max(ST.goal, Math.max.apply(null, w.map(function (x) { return x[1]; })));
    $("lbody").innerHTML = '<div class="panel"><h3>Daily study goal</h3><div class="field"><label>Minutes a day</label><input id="gMin" type="number" min="5" max="480" value="' + ST.goal + '"></div><div class="row"><button class="mini" data-add="10">+10 min studied</button><button class="mini" data-add="20">+20 min</button><button class="mini" data-add="30">+30 min</button></div><p class="small">Today: <b>' + (ST.mins[today()] || 0) + '</b> of ' + ST.goal + ' minutes · streak <b>' + streak() + '</b> days</p><div class="week">' + w.map(function (x) { return '<div><i style="height:' + Math.round(x[1] / mx * 80) + 'px;background:' + (x[1] >= ST.goal ? "var(--green)" : "var(--blue)") + '"></i><small>' + x[0] + '</small></div>'; }).join("") + '</div></div><div class="panel"><h3>My notes</h3><textarea id="gNotes" maxlength="3000" placeholder="Write rules, lessons, levels...">' + esc(ST.notes) + '</textarea><div class="small">Saved automatically.</div></div>';
    $("gMin").onchange = function () { ST.goal = Math.max(5, Math.min(480, +this.value || 20)); save(); lGoals(); };
    $("lbody").onclick = function (e) { var a = e.target.closest("[data-add]"); if (a) { markDay(+a.dataset.add); lGoals(); } };
    $("gNotes").oninput = function () { ST.notes = this.value; save(); };
  }

  /* ================= LIBRARY ================= */
  var LIBS = [
    ["Candlestick patterns", D.CANDLES.length, function () { return list(D.CANDLES, function (c) { return [c[0], "<b>Looks like:</b> " + esc(c[1]) + "<br><b>Means:</b> " + esc(c[2]) + "<br><b>Tip:</b> " + esc(c[3])]; }); }],
    ["Chart patterns", D.CHART_PATTERNS.length, function () { return list(D.CHART_PATTERNS, function (c) { return [c[0], esc(c[1]) + "<br><b>Idea:</b> " + esc(c[2])]; }); }],
    ["Indicators", D.INDICATORS.length, function () { return list(D.INDICATORS, function (c) { return [c[0], esc(c[1]) + "<br><b>Use:</b> " + esc(c[2]) + "<br><b>Weakness:</b> " + esc(c[3])]; }); }],
    ["Currency pairs", D.PAIRS.length, function () { return list(D.PAIRS, function (c) { return [c[0] + " · " + c[2], "<b>" + esc(c[1]) + "</b><br>" + esc(c[3])]; }); }],
    ["Trading sessions (live)", 4, function () { return '<div id="sessBox"></div><p class="small">Times are UTC-based and shift one hour with summer time in London and New York.</p>'; }, function () { drawSessions("sessBox"); }],
    ["Economic events", D.EVENTS.length, function () { return list(D.EVENTS, function (c) { return [c[0], esc(c[1]) + "<br><b>Why it matters:</b> " + esc(c[2])]; }); }],
    ["Strategy ideas", D.STRATEGIES.length, function () { return '<div class="note">These are teaching ideas to TEST on a demo account. None is a guaranteed method.</div>' + list(D.STRATEGIES, function (c) { return [c[0], esc(c[1]) + "<br><b>Best in:</b> " + esc(c[2]) + "<br><b>Danger:</b> " + esc(c[3])]; }); }],
    ["Order types", D.ORDERS.length, function () { return list(D.ORDERS, function (c) { return [c[0], esc(c[1])]; }); }],
    ["Risk rules", D.RISK_RULES.length, function () { return '<ol class="rules">' + D.RISK_RULES.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ol>"; }],
    ["Common mistakes", D.MISTAKES.length, function () { return '<ol class="rules">' + D.MISTAKES.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ol>"; }],
    ["Forex myths", D.MYTHS.length, function () { return list(D.MYTHS, function (c) { return ["Myth: " + c[0], "<b>Reality:</b> " + esc(c[1])]; }); }],
    ["Broker safety check", D.BROKER_CHECK.length, function () { return '<div class="note">Never send money to a person. Check the regulator on its own website.</div><ol class="rules">' + D.BROKER_CHECK.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ol>"; }],
    ["Glossary", D.EXTRA_GLOSSARY.length, function () { return '<input class="search" id="gq" placeholder="Search a word"><div id="gl"></div>'; }, function () { drawGlossary(); }],
    ["Psychology prompts", D.PSYCH.length, function () { return '<ol class="rules">' + D.PSYCH.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ol>"; }],
    ["Trading tips", D.TIPS.length, function () { return '<ol class="rules">' + D.TIPS.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ol>"; }],
    ["Checklists", Object.keys(D.CHECKLISTS).length, function () { if (!S.member) return gate("lib", "The tickable checklists are for members"); return Object.keys(D.CHECKLISTS).map(function (k) { return '<div class="panel"><h3>' + esc(k) + '</h3>' + D.CHECKLISTS[k].map(function (t, i) { var on = ST.checks[k] && ST.checks[k][i]; return '<label class="chk"><input type="checkbox" data-ck="' + esc(k) + '" data-i="' + i + '"' + (on ? " checked" : "") + '> <span>' + esc(t) + '</span></label>'; }).join("") + '<button class="mini" data-reset="' + esc(k) + '">Clear ticks</button></div>'; }).join(""); }],
    ["Trading plan builder", 1, function () { return S.member ? planHtml() : gate("lib", "The plan builder is for members"); }, function () { if (S.member) planWire(); }]
  ];
  var libIdx = 0;
  function list(rows, fn) { return rows.map(function (r) { var x = fn(r); return '<details class="panel"><summary><b>' + esc(x[0]) + '</b></summary><div style="margin-top:8px">' + x[1] + '</div></details>'; }).join(""); }
  BUILD.lib = function () {
    $("t-lib").innerHTML = '<div class="chips" id="lchips">' + LIBS.map(function (l, i) { return '<button class="chip' + (i === libIdx ? " on" : "") + '" data-i="' + i + '">' + esc(l[0]) + (l[1] > 1 ? " (" + l[1] + ")" : "") + '</button>'; }).join("") + '</div><div id="lib"></div>';
    $("lchips").onclick = function (e) { var b = e.target.closest(".chip"); if (!b) return; libIdx = +b.dataset.i; document.querySelectorAll("#lchips .chip").forEach(function (x) { x.classList.toggle("on", x === b); }); drawLib(); };
    $("lib").addEventListener("change", function (e) { var c = e.target.closest("input[data-ck]"); if (!c) return; var k = c.dataset.ck; ST.checks[k] = ST.checks[k] || {}; if (c.checked) ST.checks[k][c.dataset.i] = 1; else delete ST.checks[k][c.dataset.i]; markDay(0); save(); });
    $("lib").addEventListener("click", function (e) { var r = e.target.closest("[data-reset]"); if (r) { delete ST.checks[r.dataset.reset]; save(); drawLib(); } });
    drawLib();
  };
  function drawLib() { var l = LIBS[libIdx]; $("lib").innerHTML = l[2](); if (l[3]) l[3](); }
  function drawGlossary() {
    var draw = function () { var q = ($("gq").value || "").toLowerCase(), all = D.EXTRA_GLOSSARY.map(function (g) { return [g[0], g[1]]; }); (S.glossary || []).forEach(function (g) { var t = g.term || g.t || g[0], d = g.def || g.d || g.meaning || g[1]; if (t && d && !all.some(function (x) { return x[0].toLowerCase() === String(t).toLowerCase(); })) all.push([t, d]); }); all.sort(function (a, b) { return a[0].localeCompare(b[0]); });
      $("gl").innerHTML = all.filter(function (g) { return !q || (g[0] + g[1]).toLowerCase().indexOf(q) >= 0; }).map(function (g) { return '<div class="item"><b>' + esc(g[0]) + '</b> <span class="muted">' + esc(g[1]) + '</span> ' + (S.member ? '<button class="mini" data-ask="' + esc("Explain the Forex term: " + g[0]) + '">Explain more</button>' : '') + '</div>'; }).join(""); };
    $("gq").oninput = draw; if (S.glossary === null) { S.glossary = []; api("/api/forex/glossary").then(function (d) { S.glossary = d.terms || []; draw(); }).catch(function () { }); } draw();
  }
  function drawSessions(id) {
    var el = $(id); if (!el) return; var h = new Date().getUTCHours() + new Date().getUTCMinutes() / 60, wd = new Date().getUTCDay(), weekend = wd === 6 || (wd === 5 && h >= 22) || (wd === 0 && h < 22);
    var open = D.SESSIONS.map(function (s) { var o = s[1] > s[2] ? (h >= s[1] || h < s[2]) : (h >= s[1] && h < s[2]); return { n: s[0], o: o && !weekend, t: s[3], h: s[1] + ":00 to " + s[2] + ":00 UTC" }; });
    var ov = !weekend && h >= 12 && h < 16;
    el.innerHTML = (weekend ? '<div class="note">The Forex market is closed for the weekend (it reopens Sunday evening UTC).</div>' : "") + open.map(function (s) { return '<div class="item"><span class="pill ' + (s.o ? "ok" : "") + '">' + (s.o ? "OPEN" : "closed") + '</span> <b>' + s.n + '</b> <span class="small">' + s.h + '</span><div class="small">' + esc(s.t) + '</div></div>'; }).join("") + (ov ? '<div class="note">🔥 London and New York are both open now. This is usually the most active time.</div>' : "") + '<div class="small">Your time: ' + new Date().toLocaleTimeString() + ' · UTC: ' + new Date().toUTCString().slice(17, 25) + '</div>';
    clearTimeout(drawSessions["t" + id]); drawSessions["t" + id] = setTimeout(function () { drawSessions(id); }, 30000);
  }
  var PLAN = [["goal", "My goal (be realistic)", "e.g. learn on demo for 3 months"], ["pairs", "Pairs I trade (1 to 3)", "e.g. EURUSD"], ["tf", "Time-frames", "e.g. Daily for trend, 1H for entry"], ["setup", "My setup (the exact rules)", "e.g. pullback to support in an uptrend with a bullish candle"], ["risk", "Risk per trade", "1%"], ["daily", "Daily loss limit", "3%"], ["weekly", "Weekly loss limit", "6%"], ["rr", "Minimum risk-reward", "1:2"], ["hours", "Hours I trade", "e.g. 14:00 to 17:00 WAT"], ["news", "News rule", "No trades 30 minutes around high-impact news"], ["stop", "When I stop for the day", "After 2 losses in a row or the daily limit"], ["review", "My review routine", "Journal after each trade, review every Sunday"]];
  function planHtml() { return '<div class="panel"><h3>Trading plan builder</h3><p class="muted">A plan written before you trade protects you from emotion. Fill it, save it, copy it.</p>' + PLAN.map(function (p) { return '<div class="field"><label>' + esc(p[1]) + '</label><input data-p="' + p[0] + '" placeholder="' + esc(p[2]) + '" value="' + esc(ST.plan[p[0]] || "") + '" maxlength="200"></div>'; }).join("") + '<div class="row"><button class="primary" id="plSave">Save plan</button><button id="plCopy">Copy as text</button><button id="plPrint">Print</button></div><div class="small" id="plMsg"></div></div>'; }
  function planWire() {
    var read = function () { document.querySelectorAll("[data-p]").forEach(function (i) { ST.plan[i.dataset.p] = i.value; }); };
    var text = function () { return "MY TRADING PLAN\n\n" + PLAN.map(function (p) { return p[1] + ": " + (ST.plan[p[0]] || "-"); }).join("\n") + "\n\nEducation and demo practice. No profit is guaranteed."; };
    $("plSave").onclick = function () { read(); ST.plan.saved = 1; save(); note("plMsg", "Plan saved ✓", true); };
    $("plCopy").onclick = function () { read(); (navigator.clipboard ? navigator.clipboard.writeText(text()) : Promise.reject()).then(function () { note("plMsg", "Copied ✓", true); }).catch(function () { note("plMsg", "Select and copy manually."); }); };
    $("plPrint").onclick = function () { read(); var w = window.open("", "_blank"); if (w) { w.document.write("<pre style='font:16px/1.6 Arial;white-space:pre-wrap'>" + esc(text()) + "</pre>"); w.document.close(); w.print(); } };
  }

  /* ================= AI TUTOR ================= */
  var AIMODES = [["tutor", "Tutor: ask anything"], ["explain", "Lesson explainer"], ["glossary", "Glossary helper"], ["quiz", "Quiz maker"], ["plan", "Study plan builder"], ["journal", "Journal reviewer (reads your trades)"], ["psychology", "Trading psychology coach"], ["mistakes", "Mistake finder"], ["risk", "Risk explainer"], ["event", "News and event explainer"], ["chart", "Chart-reading guide"], ["strategy", "Strategy reviewer"]];
  BUILD.ai = function () {
    if (!S.member) { $("t-ai").innerHTML = gate("ai", "The AI tutor is for members"); return; }
    $("t-ai").innerHTML = '<div class="panel"><div class="eyebrow">Groq AI · education assistant</div><h2>Ask your Forex tutor</h2><div class="field"><label>Study mode</label><select id="aiMode">' + AIMODES.map(function (m) { return '<option value="' + m[0] + '">' + m[1] + '</option>'; }).join("") + '</select></div><div class="field"><label>Your question or topic</label><textarea id="aiQ" maxlength="2500" placeholder="Example: Explain position sizing with a ₦100,000 account."></textarea></div><div class="field"><label>About you (optional)</label><input id="aiCtx" maxlength="400" placeholder="e.g. beginner, demo account, 1 hour a day"></div><div class="row"><button class="primary" id="aiSend">Ask</button><button id="aiClear">New chat</button><span class="small" id="aiLeft"></span></div><div class="small" id="aiMsg"></div></div><div id="aiChat"></div><p class="small">The AI teaches. It does not know live prices, cannot place trades and never gives guaranteed signals.</p>';
    api("/api/forex/plus/ai/usage").then(function (u) { S.usage = u; aiLeft(); }).catch(function () { });
    $("aiSend").onclick = aiAsk; $("aiClear").onclick = function () { S.aiHistory = []; $("aiChat").innerHTML = ""; }; $("aiQ").addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) aiAsk(); });
  };
  function aiLeft() { var e = $("aiLeft"); if (S.usage && e) { e.innerHTML = esc(S.usage.remaining + " of " + S.usage.limit + " questions left today") + (S.usage.remaining <= 5 ? ' · <a href="ai-upgrade.html?reason=limit">Get more AI →</a>' : ""); } }
  function aiAsk() {
    var q = $("aiQ").value.trim(); if (q.length < 3) return note("aiMsg", "Type your question first."); var mode = $("aiMode").value; $("aiSend").disabled = true; note("aiMsg", "Your tutor is thinking…", true);
    api("/api/forex/plus/ai", { method: "POST", body: JSON.stringify({ question: q, mode: mode, context: $("aiCtx").value, history: S.aiHistory.slice(-6) }) }).then(function (d) {
      S.aiHistory.push({ role: "user", content: q }, { role: "assistant", content: d.answer }); S.aiHistory = S.aiHistory.slice(-8); ST.flags.ai = 1; markDay(3); save();
      $("aiChat").insertAdjacentHTML("afterbegin", '<div class="panel"><div class="small">' + esc(AIMODES.filter(function (m) { return m[0] === mode; })[0][1]) + '</div><div class="small"><b>You:</b> ' + esc(q) + '</div><div class="result">' + esc(d.answer) + '</div><button class="mini" data-copy>Copy answer</button></div>');
      $("aiQ").value = ""; note("aiMsg", "", true); if (S.usage) { S.usage.remaining = d.remainingToday; aiLeft(); }
    }).catch(function (e) { note("aiMsg", e.message); if (e.upgradeUrl && $("aiMsg")) { var a = document.createElement("a"); a.href = e.upgradeUrl; a.textContent = " Upgrade →"; a.style.fontWeight = "800"; $("aiMsg").appendChild(a); if (e.code === "AI_LIMIT" && S.usage) { S.usage.remaining = 0; aiLeft(); } } }).then(function () { $("aiSend").disabled = false; });
  }
  document.addEventListener("click", function (e) { var c = e.target.closest("[data-copy]"); if (!c) return; var t = c.parentNode.querySelector(".result").textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { c.textContent = "Copied ✓"; }).catch(function () { c.textContent = "Select and copy"; }); });

  /* ================= JOURNAL ================= */
  var trades = [];
  BUILD.journal = function () {
    if (!S.member) { $("t-journal").innerHTML = gate("journal", "The trade journal is for members"); return; }
    $("t-journal").innerHTML = '<div class="panel"><div class="grid3" id="jStats"></div><div id="jCurve"></div></div><div class="grid"><div class="panel"><h2>Record a demo trade</h2>' +
      [["jSymbol", "Pair / symbol", "EURUSD", "text"], ["jEntry", "Entry price", "", "number"], ["jStop", "Stop-loss", "", "number"], ["jTarget", "Target", "", "number"], ["jPnl", "Result (money, when closed)", "", "number"], ["jTags", "Tags (e.g. breakout, news)", "", "text"]].map(function (f) { return '<div class="field"><label>' + f[1] + '</label><input id="' + f[0] + '" type="' + f[3] + '" step="any" value="' + f[2] + '"></div>'; }).join("") +
      '<div class="grid"><div class="field"><label>Side</label><select id="jSide"><option value="buy">Buy</option><option value="sell">Sell</option></select></div><div class="field"><label>Status</label><select id="jStatus"><option value="planned">Planned</option><option value="closed">Closed</option></select></div></div>' +
      '<div class="field"><label>Why did I take it? (setup)</label><textarea id="jSetup" maxlength="800"></textarea></div><div class="field"><label>Emotion</label><input id="jEmotion" maxlength="100" placeholder="calm, afraid, excited..."></div><div class="field"><label>Lesson</label><textarea id="jLesson" maxlength="800"></textarea></div><div class="field"><label>Did I follow my plan? (0 to 5)</label><input id="jRating" type="number" min="0" max="5" value="3"></div><button class="primary" id="jSave">Save trade</button><div class="small" id="jMsg"></div></div>' +
      '<div class="panel"><h2>My trades</h2><div class="row"><button class="mini" id="jCsv">Download CSV</button><button class="mini" id="jAi">Ask AI to review my journal</button></div><div id="jList"></div><h3 style="margin-top:18px">Watchlist</h3><div class="row"><input id="wSym" class="search" placeholder="EURUSD" style="max-width:160px"><button class="mini" id="wAdd">Add</button></div><div id="wList"></div></div></div>';
    $("jSave").onclick = jSave; $("jCsv").onclick = jCsv; $("jAi").onclick = function () { showTab("ai"); setTimeout(function () { $("aiMode").value = "journal"; $("aiQ").value = "Please review my demo trading journal."; }, 50); };
    $("jList").onclick = function (e) { var d = e.target.closest("[data-del]"); if (!d || !confirm("Delete this trade?")) return; api("/api/forex/plus/journal/" + d.dataset.del, { method: "DELETE" }).then(jLoad).catch(function (er) { note("jMsg", er.message); }); };
    $("wAdd").onclick = function () { api("/api/forex/plus/watchlist", { method: "POST", body: JSON.stringify({ symbol: $("wSym").value }) }).then(function () { $("wSym").value = ""; wLoad(); }).catch(function (e) { note("jMsg", e.message); }); };
    $("wList").onclick = function (e) { var d = e.target.closest("[data-w]"); if (d) api("/api/forex/plus/watchlist/" + encodeURIComponent(d.dataset.w), { method: "DELETE" }).then(wLoad); };
    jLoad(); wLoad();
  };
  REFRESH.journal = function () { if (S.member && built.journal) { jLoad(); } };
  function jSave() {
    var v = function (i) { return $(i).value; };
    api("/api/forex/plus/journal", { method: "POST", body: JSON.stringify({ symbol: v("jSymbol"), side: v("jSide"), status: v("jStatus"), entry: v("jEntry"), stop: v("jStop"), target: v("jTarget"), pnl: v("jPnl"), setup: v("jSetup"), emotion: v("jEmotion"), lesson: v("jLesson"), tags: v("jTags"), rating: v("jRating") }) }).then(function () { ST.flags.journal = 1; markDay(5); save(); note("jMsg", "Saved ✓", true); ["jSetup", "jLesson", "jEmotion", "jEntry", "jStop", "jTarget", "jPnl"].forEach(function (i) { $(i).value = ""; }); jLoad(); }).catch(function (e) { note("jMsg", e.message); });
  }
  function jLoad() {
    api("/api/forex/plus/journal").then(function (d) { trades = d.trades || []; $("jList").innerHTML = trades.length ? trades.slice(0, 40).map(function (t) { return '<div class="item"><b>' + esc(t.symbol) + ' · ' + esc(String(t.side).toUpperCase()) + '</b> <span class="pill">' + esc(t.status) + '</span>' + (t.status === "closed" ? ' <b style="color:' + (t.pnl >= 0 ? "var(--green)" : "var(--red)") + '">' + (t.pnl >= 0 ? "+" : "") + t.pnl + '</b>' : "") + ' <button class="mini" data-del="' + t.id + '">Delete</button><div class="small">' + new Date(t.createdAt).toLocaleString() + (t.tags ? " · " + esc(t.tags) : "") + (t.emotion ? " · feeling " + esc(t.emotion) : "") + '</div>' + (t.setup ? '<div>' + esc(t.setup) + '</div>' : "") + (t.lesson ? '<div class="small">Lesson: ' + esc(t.lesson) + '</div>' : "") + '</div>'; }).join("") : '<p class="muted">No trades yet. Record your first demo trade.</p>'; }).catch(function (e) { $("jList").innerHTML = '<p class="muted">' + esc(e.message) + '</p>'; });
    api("/api/forex/plus/dashboard").then(function (d) {
      $("jStats").innerHTML = [["Win rate", d.winRate + "%"], ["Net result", d.netPnl], ["Profit factor", d.profitFactor], ["Average win", d.avgWin], ["Average loss", d.avgLoss], ["Max drawdown", d.maxDrawdown]].map(function (s) { return '<div><div class="muted">' + s[0] + '</div><div class="stat" style="font-size:22px">' + s[1] + '</div></div>'; }).join("");
      var closed = trades.filter(function (t) { return t.status === "closed"; }).reverse(), run = 0, pts = closed.map(function (t) { run += +t.pnl || 0; return run; });
      $("jCurve").innerHTML = pts.length > 1 ? curve(pts) : '<p class="small">Your equity curve appears after 2 closed trades.</p>';
    }).catch(function () { });
  }
  function curve(p) { var w = 600, h = 120, mn = Math.min.apply(null, p.concat(0)), mx = Math.max.apply(null, p.concat(0)), r = (mx - mn) || 1, pts = p.map(function (y, i) { return (i / (p.length - 1) * w).toFixed(1) + "," + (h - (y - mn) / r * (h - 10) - 5).toFixed(1); }).join(" "); return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:120px;background:#091526;border-radius:10px;margin-top:10px"><polyline fill="none" stroke="#36d3e8" stroke-width="2.5" points="' + pts + '"/></svg><div class="small">Equity curve of closed trades (demo)</div>'; }
  function jCsv() { var rows = [["date", "symbol", "side", "status", "entry", "stop", "target", "result", "emotion", "tags", "setup", "lesson"]].concat(trades.map(function (t) { return [new Date(t.createdAt).toISOString(), t.symbol, t.side, t.status, t.entry, t.stop, t.target, t.pnl, t.emotion, t.tags, t.setup, t.lesson]; })); var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? "" : c).replace(/"/g, '""') + '"'; }).join(","); }).join("\n"), a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "my-forex-journal.csv"; a.click(); }
  function wLoad() { api("/api/forex/plus/watchlist").then(function (d) { $("wList").innerHTML = (d.symbols || []).map(function (s) { return '<span class="pill">' + esc(s) + ' <a href="#" data-w="' + esc(s) + '" onclick="return false" style="color:#ff9b9b">✕</a></span> '; }).join("") || '<span class="small">Empty</span>'; }).catch(function () { }); }

  /* ================= LIVE CLASS + Q&A ================= */
  BUILD.live = function () {
    if (!S.member) { $("t-live").innerHTML = gate("live", "The live classroom is for members"); return; }
    $("t-live").innerHTML = '<div class="grid"><div class="panel"><h2>Upcoming live classes</h2><div id="evList" class="muted">Loading…</div></div><div class="panel"><h2>Announcements</h2><div id="anList" class="muted">Loading…</div></div></div><div class="panel"><h2>Ask the instructor</h2><div class="field"><label>Your name (shown to others)</label><input id="qName" maxlength="40" placeholder="Student"></div><div class="field"><label>Your question</label><textarea id="qText" maxlength="600"></textarea></div><button class="primary" id="qPost">Post question</button><div class="small" id="qMsg"></div><div id="qList"></div></div>';
    api("/api/forex/plus/live").then(function (d) {
      $("evList").innerHTML = (d.events || []).length ? d.events.map(function (e) { var s = new Date(+e.startsAt), g = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(e.title) + "&dates=" + s.toISOString().replace(/[-:]|\.\d{3}/g, "") + "/" + new Date(+e.startsAt + 3600000).toISOString().replace(/[-:]|\.\d{3}/g, "") + "&details=" + encodeURIComponent(e.details || ""); return '<div class="item"><b>' + esc(e.title) + '</b><div class="small">' + s.toLocaleString() + '</div>' + (e.details ? '<div>' + esc(e.details) + '</div>' : "") + '<div class="row">' + (/^https:\/\//.test(e.link || "") ? '<a class="btn primary" href="' + esc(e.link) + '" target="_blank" rel="noopener">Join live</a>' : "") + '<a class="btn" href="' + esc(g) + '" target="_blank" rel="noopener">Add to calendar</a></div></div>'; }).join("") : '<p class="muted">No live class is scheduled yet. Check again soon, or message the director.</p>';
      $("anList").innerHTML = (d.announcements || []).length ? d.announcements.map(function (a) { return '<div class="item"><b>' + esc(a.title) + '</b><div>' + esc(a.body) + '</div><div class="small">' + new Date(+a.createdAt).toLocaleDateString() + '</div></div>'; }).join("") : '<p class="muted">No announcements yet.</p>';
    }).catch(function (e) { $("evList").textContent = e.message; $("anList").textContent = ""; });
    qLoad(); $("qPost").onclick = function () { api("/api/forex/plus/questions", { method: "POST", body: JSON.stringify({ question: $("qText").value, name: $("qName").value }) }).then(function () { $("qText").value = ""; note("qMsg", "Posted ✓", true); qLoad(); }).catch(function (e) { note("qMsg", e.message); }); };
  };
  function qLoad() { api("/api/forex/plus/questions").then(function (d) { $("qList").innerHTML = (d.questions || []).map(function (q) { return '<div class="item"><b>' + esc(q.name || "Student") + ':</b> ' + esc(q.question) + (q.answer ? '<div class="ans">👨‍🏫 ' + esc(q.answer) + '</div>' : '<div class="small">Waiting for an answer</div>') + '</div>'; }).join("") || '<p class="muted">No questions yet. Be the first.</p>'; }).catch(function () { }); }

  /* ================= CONTACT THE DIRECTOR ================= */
  BUILD.contact = function () {
    var fb = { phoneDisplay: "0812 697 7572", tel: "tel:+2348126977572", sms: "sms:+2348126977572", whatsapp: "https://wa.me/2348126977572", email: "", mailto: "" };
    $("t-contact").innerHTML = '<div class="panel"><div class="eyebrow">Direct line</div><h2>Contact the director</h2><p class="muted">Have a question about the Academy, your membership, a payment, or you want to work with him? Reach him directly.</p><div class="big-phone" id="cPhone"></div><div class="row" id="cBtns"></div></div><div class="panel"><h3>Or send a message here</h3><div class="field"><label>Your name</label><input id="cName" maxlength="60"></div><div class="grid"><div class="field"><label>Phone / WhatsApp</label><input id="cPh" maxlength="25" inputmode="tel"></div><div class="field"><label>Email (optional)</label><input id="cEm" maxlength="120" type="email"></div></div><div class="field"><label>Topic</label><select id="cTopic"><option>Membership or payment</option><option>Lessons and learning</option><option>Business or partnership</option><option>Complaint</option><option>Other</option></select></div><div class="field"><label>Your message</label><textarea id="cMsg" maxlength="1500"></textarea></div><button class="primary" id="cSend">Send message</button><div class="small" id="cNote"></div></div><div class="panel"><b>More help</b><div class="row" style="margin-top:8px"><a class="btn" href="help-center.html">Help Center</a><a class="btn" href="contact.html">Vico contact page</a></div></div>';
    var paint = function (c) { $("cPhone").textContent = c.phoneDisplay; $("cBtns").innerHTML = '<a class="btn primary" href="' + esc(c.tel) + '">📞 Call</a><a class="btn wa" href="' + esc(c.whatsapp) + '?text=' + encodeURIComponent("Hello, I am contacting you from the VicoPay Forex Academy.") + '" target="_blank" rel="noopener">💬 WhatsApp</a><a class="btn" href="' + esc(c.sms) + '">✉️ SMS</a>' + (c.mailto ? '<a class="btn" href="' + esc(c.mailto) + '">📧 Email</a>' : ""); }; paint(fb);
    api("/api/forex/plus/contact-info").then(paint).catch(function () { });
    $("cSend").onclick = function () { $("cSend").disabled = true; api("/api/forex/plus/contact", { method: "POST", body: JSON.stringify({ name: $("cName").value, phone: $("cPh").value, email: $("cEm").value, topic: $("cTopic").value, message: $("cMsg").value, accountEmail: (S.status && S.status.email) || "" }) }).then(function (d) { note("cNote", d.message, true); $("cMsg").value = ""; }).catch(function (e) { note("cNote", e.message); }).then(function () { $("cSend").disabled = false; }); };
  };

  /* ================= ALL TOOLS (the honest catalogue) ================= */
  BUILD.feat = function () {
    var groups = [["Calculators", C.LIST.map(function (x) { return x.name; })], ["Library", LIBS.map(function (l) { return l[0]; })], ["Learning", ["Learning path (" + D.PATH.length + " lessons)", "Flashcards with spaced repetition", "Quiz (" + D.QUIZ.length + " questions)", "Exam simulator (30 minutes)", "Daily goal and streak", "Study notes", "Achievements (16)", "Tip of the day", "Daily reflection"]],
      ["AI tutor modes (members)", AIMODES.map(function (m) { return m[1]; })], ["Journal & live (members)", ["Demo trade journal", "Win rate, profit factor, drawdown", "Equity curve", "CSV download", "Watchlist", "AI journal review", "Live class calendar + add to phone calendar", "Announcements", "Instructor Q&A board"]],
      ["Access & contact", ["Membership status + Paystack payment (Naira or USD)", "Progress saved to your account", "Call, WhatsApp, SMS the director", "Message form to the director"]]];
    var total = groups.reduce(function (a, g) { return a + g[1].length; }, 0);
    $("t-feat").innerHTML = '<div class="panel"><h2>' + total + ' working tools</h2><p class="muted">Every item below is built and running, not a promise. The glossary also holds ' + D.EXTRA_GLOSSARY.length + '+ terms, and the quiz bank ' + D.QUIZ.length + ' questions.</p></div>' + groups.map(function (g) { return '<details class="panel"' + (g[0] === "Calculators" ? "" : "") + '><summary><b>' + esc(g[0]) + '</b> <span class="pill ok">' + g[1].length + '</span></summary><div class="feature-list" style="margin-top:10px">' + g[1].map(function (x, i) { return '<div class="feature"><span>' + (i + 1) + '. ' + esc(x) + '</span><span class="pill ok">live</span></div>'; }).join("") + '</div></details>'; }).join("");
    window.__fxTotal = total;
  };

  /* ---------- start ---------- */
  function start() {
    $("tabs").innerHTML = TABS.map(function (t) { return '<button class="tab" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join("");
    $("tabs").onclick = function (e) { var b = e.target.closest(".tab"); if (b) showTab(b.dataset.tab); };
    TABS.forEach(function (t) { var d = document.createElement("section"); d.id = "t-" + t[0]; d.className = "tabpage hidden"; $("pages").appendChild(d); });
    var first = (location.hash || "#home").slice(1); if (!TABS.some(function (t) { return t[0] === first; })) first = "home";
    loadMembership().then(function () { BUILD.feat(); built.feat = 1; showTab(first); }).catch(function () { showTab(first); });
  }
  window.FXP = { ST: ST, showTab: showTab };
  start();
})();
