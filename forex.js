// =====================================================
// VicoPay Forex Academy — paid membership (Paystack) + members-only content
//   Public:   GET  /api/forex/plans, /api/forex/status, /api/forex/preview, /api/forex/glossary
//   Signed in: POST /api/forex/checkout        -> starts a Paystack payment ($9.99 or the Naira price)
//              GET  /api/forex/verify          -> confirms the payment and unlocks the Academy
//   Members:  GET  /api/forex/academy          -> all lessons
//             GET/POST /api/forex/state        -> saved lesson progress, practice-trading account, journal
//   Admin:    POST /api/admin/forex/grant      -> give someone access (x-admin-key header)
// A Paystack payment only counts as a membership when OUR server started it (metadata.type = "forex_membership"),
// so it can never be mixed up with a coin purchase, and a reference can only unlock access once.
// =====================================================
const { LESSONS, GLOSSARY, VIDEOS } = require("./forex-content");

module.exports = function (ctx) {
  const { app, db, axios, getAuthEmail, requireAuth, requireAdmin } = ctx;
  const lc = (v) => String(v || "").toLowerCase();
  const DAY = 86400000;

  // ---------- price & access length (change with environment variables on Render) ----------
  const PRICE_USD = Number(process.env.FOREX_PRICE_USD || 9.99);
  const NGN_PER_USD = Number(process.env.NGN_PER_USD || 1500);
  const PRICE_NGN = Number(process.env.FOREX_PRICE_NGN) || Math.ceil((PRICE_USD * NGN_PER_USD) / 100) * 100;
  // days of access per payment. 0 = lifetime access.
  const DAYS = process.env.FOREX_ACCESS_DAYS !== undefined && process.env.FOREX_ACCESS_DAYS !== "" ? Number(process.env.FOREX_ACCESS_DAYS) : 30;
  const minorFor = (cur) => (cur === "USD" ? Math.round(PRICE_USD * 100) : Math.round(PRICE_NGN * 100));

  const ok = (res, extra) => res.json({ success: true, ...extra });
  const fail = (res, code, message) => res.status(code).json({ success: false, message });

  // ---------- membership ----------
  async function memberRow(email) {
    return db.get("SELECT email, expires_at, lifetime FROM forex_members WHERE email = ?", [lc(email)]);
  }
  function describe(row) {
    if (!row) return { member: false };
    if (Number(row.lifetime) === 1) return { member: true, lifetime: true, expiresAt: null, daysLeft: null };
    const left = Number(row.expires_at) - Date.now();
    if (left <= 0) return { member: false, expired: true };
    return { member: true, lifetime: false, expiresAt: Number(row.expires_at), daysLeft: Math.ceil(left / DAY) };
  }
  async function isMember(email) { return describe(await memberRow(email)).member === true; }

  async function requireMember(req, res, next) {
    await requireAuth(req, res, async () => {
      try {
        if (!(await isMember(req.userEmail))) return fail(res, 403, "This is for Forex Academy members. Join to unlock it.");
        next();
      } catch (e) { console.error("forex member check:", e.message); fail(res, 500, "Could not check your membership."); }
    });
  }

  // ---------- AI ACCESS (one rule for EVERY AI feature on the site) ----------
  //   1. Reading the lesson notes is free. Anything with AI, practice trading, calculators, quizzes, journal needs the Academy payment (15,000 Naira / $9.99).
  //   2. A paid member gets FOREX_AI_DAILY_LIMIT AI questions a day (25). It is one shared count: Forex tutor + Vico AI together.
  //   3. At the limit the person is sent to ai-upgrade.html and can buy an AI plan: 2 days $2, 1 week $7, 1 month $28, 1 year $336 (or the Naira price).
  //      An active plan lifts the daily limit to FOREX_AI_PASS_DAILY_LIMIT (default 200) for the days bought. Plans stack when bought again.
  const AI_LIMIT = () => Math.max(1, Math.floor(Number(process.env.FOREX_AI_DAILY_LIMIT || 25)));
  const AI_PASS_LIMIT = () => Math.max(AI_LIMIT(), Math.floor(Number(process.env.FOREX_AI_PASS_DAILY_LIMIT || 200)));
  const AI_PLANS = {
    "2d": { id: "2d", label: "2 days", days: 2, usd: Number(process.env.FOREX_AI_USD_2D || 2) },
    "1w": { id: "1w", label: "1 week", days: 7, usd: Number(process.env.FOREX_AI_USD_1W || 7) },
    "1m": { id: "1m", label: "1 month", days: 30, usd: Number(process.env.FOREX_AI_USD_1M || 28) },
    "1y": { id: "1y", label: "1 year", days: 365, usd: Number(process.env.FOREX_AI_USD_1Y || 336) }
  };
  const aiNgn = (p) => Number(process.env["FOREX_AI_NGN_" + p.id.toUpperCase()]) || Math.ceil((p.usd * NGN_PER_USD) / 100) * 100;
  const aiMinor = (p, cur) => (cur === "USD" ? Math.round(p.usd * 100) : Math.round(aiNgn(p) * 100));
  const aiPlansOut = () => Object.values(AI_PLANS).map((p) => ({ id: p.id, label: p.label, days: p.days, usd: p.usd, ngn: aiNgn(p), perDayUsd: Number((p.usd / p.days).toFixed(2)) }));
  const aiReady = (async () => {
    await db.run("CREATE TABLE IF NOT EXISTS ai_passes (reference TEXT PRIMARY KEY, email TEXT NOT NULL, plan TEXT NOT NULL, currency TEXT NOT NULL, amount_minor BIGINT NOT NULL, starts_at BIGINT NOT NULL, expires_at BIGINT NOT NULL, created_at BIGINT NOT NULL)");
    await db.run("CREATE INDEX IF NOT EXISTS idx_ai_passes_email ON ai_passes(email, expires_at)");
    await db.run("CREATE TABLE IF NOT EXISTS avatar_sessions_daily (email TEXT NOT NULL, usage_day TEXT NOT NULL, starts INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (email, usage_day))");
    await db.run("CREATE TABLE IF NOT EXISTS ai_daily_usage (email TEXT NOT NULL, usage_day TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (email, usage_day))");
  })().catch((e) => { console.error("AI ACCESS MIGRATE ERROR:", e.message); });
  const dayKey = () => new Date().toISOString().slice(0, 10);
  async function passUntil(email) {
    const r = await db.get("SELECT MAX(expires_at) AS until FROM ai_passes WHERE email = ?", [lc(email)]);
    const until = Number(r && r.until || 0); return until > Date.now() ? until : 0;
  }
  async function aiStatus(email) {
    await aiReady; email = lc(email);
    const [m, until, u] = await Promise.all([isMember(email), passUntil(email), db.get("SELECT calls FROM ai_daily_usage WHERE email = ? AND usage_day = ?", [email, dayKey()])]);
    const limit = until ? AI_PASS_LIMIT() : AI_LIMIT(), used = Number(u && u.calls || 0);
    return { member: m, passActive: !!until, passUntil: until || null, limit, used, remaining: Math.max(0, limit - used), baseLimit: AI_LIMIT() };
  }
  // Take one AI question from today's allowance. Returns {ok:true, remaining} or {ok:false, status, code, message, upgradeUrl}.
  async function aiReserve(email) {
    await aiReady; email = lc(email);
    if (!(await isMember(email))) return { ok: false, status: 402, code: "PAYMENT_REQUIRED", message: "AI help is for Forex Academy members. Pay once (" + "₦" + PRICE_NGN.toLocaleString() + " or $" + PRICE_USD + ") to unlock it. Reading the lesson notes stays free.", upgradeUrl: "ai-upgrade.html?reason=join" };
    const until = await passUntil(email), limit = until ? AI_PASS_LIMIT() : AI_LIMIT();
    const row = await db.get("INSERT INTO ai_daily_usage (email, usage_day, calls) VALUES (?,?,1) ON CONFLICT (email, usage_day) DO UPDATE SET calls = ai_daily_usage.calls + 1 WHERE ai_daily_usage.calls < ? RETURNING calls", [email, dayKey(), limit]);
    if (!row) return { ok: false, status: 429, code: "AI_LIMIT", message: "You have used today's " + limit + " AI questions. Choose an AI plan to continue now, or come back tomorrow.", upgradeUrl: "ai-upgrade.html?reason=limit" };
    return { ok: true, remaining: Math.max(0, limit - Number(row.calls)), limit };
  }
  const aiRefund = (email) => db.run("UPDATE ai_daily_usage SET calls = GREATEST(0, calls - 1) WHERE email = ? AND usage_day = ?", [lc(email), dayKey()]).catch(() => {});

  // Add access time (used by payments and by the admin grant). Safe to call inside or outside a transaction.
  async function extend(t, email, days, lifetime) {
    email = lc(email);
    const now = Date.now();
    const cur = await t.get("SELECT expires_at, lifetime FROM forex_members WHERE email = ?", [email]);
    const isLife = lifetime || Number(days) === 0 || (cur && Number(cur.lifetime) === 1);
    const base = cur ? Math.max(now, Number(cur.expires_at)) : now;
    const expires = isLife ? 0 : base + Number(days) * DAY;
    await t.run(
      "INSERT INTO forex_members (email, expires_at, lifetime, updated_at) VALUES (?,?,?,?) " +
      "ON CONFLICT (email) DO UPDATE SET expires_at = EXCLUDED.expires_at, lifetime = EXCLUDED.lifetime, updated_at = EXCLUDED.updated_at",
      [email, expires, isLife ? 1 : 0, now]);
    return { expiresAt: isLife ? null : expires, lifetime: isLife };
  }

  // Is this Paystack payment one of OUR membership payments, and was enough paid?
  function isForexPayment(payment) {
    const meta = payment && payment.metadata;
    return !!(meta && typeof meta === "object" && (meta.type === "forex_membership" || meta.type === "forex_ai_pass"));
  }
  function checkPayment(payment) {
    if (!payment || payment.status !== "success") return { ok: false, message: "Payment was not successful." };
    if (!isForexPayment(payment) || payment.metadata.type !== "forex_membership") return { ok: false, message: "This payment is not a Forex Academy membership." };
    const cur = String(payment.currency || "").toUpperCase();
    if (cur !== "USD" && cur !== "NGN") return { ok: false, message: "Unsupported payment currency." };
    const paid = Number(payment.amount);
    // Paystack may add its own fee on top, so paying MORE is fine. Paying LESS never unlocks access.
    if (!(paid >= minorFor(cur))) return { ok: false, message: "The amount paid is lower than the membership price." };
    const email = lc(payment.customer && payment.customer.email);
    if (!email) return { ok: false, message: "Paystack did not return the customer's email." };
    return { ok: true, email, currency: cur, paid };
  }

  // Called by the payment page, the verify route and the Paystack webhook. Safe to call many times for one payment.
  async function activateAiPass(payment) {
    await aiReady;
    const meta = payment.metadata || {}, plan = AI_PLANS[String(meta.plan || "")], cur = String(payment.currency || "").toUpperCase();
    if (!payment || payment.status !== "success") return { ok: false, message: "Payment was not successful." };
    if (!plan) return { ok: false, message: "Unknown AI plan." };
    if (cur !== "USD" && cur !== "NGN") return { ok: false, message: "Unsupported payment currency." };
    if (!(Number(payment.amount) >= aiMinor(plan, cur))) return { ok: false, message: "The amount paid is lower than the plan price." };
    const email = lc(payment.customer && payment.customer.email), reference = String(payment.reference || "");
    if (!email || !reference) return { ok: false, message: "Payment details are incomplete." };
    const out = await db.tx(async (t) => {
      const cur2 = await t.get("SELECT MAX(expires_at) AS until FROM ai_passes WHERE email = ?", [email]);
      const start = Math.max(Date.now(), Number(cur2 && cur2.until || 0)), exp = start + plan.days * DAY;
      const ins = await t.get("INSERT INTO ai_passes (reference, email, plan, currency, amount_minor, starts_at, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT (reference) DO NOTHING RETURNING reference", [reference, email, plan.id, cur, Number(payment.amount), start, exp, Date.now()]);
      return { first: !!ins, exp };
    });
    return { ok: true, kind: "ai_pass", email, plan: plan.id, label: plan.label, activated: out.first, passUntil: (await passUntil(email)) || out.exp };
  }
  async function activateFromPayment(payment) {
    if (payment && payment.metadata && payment.metadata.type === "forex_ai_pass") return activateAiPass(payment);
    const c = checkPayment(payment);
    if (!c.ok) return c;
    const reference = String(payment.reference || "");
    if (!reference) return { ok: false, message: "Payment reference is missing." };
    const before = describe(await memberRow(c.email));   // so we can tell "joined" from "added more time"
    const result = await db.tx(async (t) => {
      const ins = await t.get(
        "INSERT INTO forex_payments (reference, email, currency, amount_minor, days, created_at) VALUES (?,?,?,?,?,?) ON CONFLICT (reference) DO NOTHING RETURNING reference",
        [reference, c.email, c.currency, c.paid, DAYS, Date.now()]);
      if (!ins) return { first: false };
      const e = await extend(t, c.email, DAYS, DAYS === 0);
      return { first: true, ...e };
    });
    const row = await memberRow(c.email);
    return { ok: true, email: c.email, activated: result.first, wasMember: !!before.member, daysBefore: before.daysLeft, addedDays: DAYS, ...describe(row) };
  }

  // ---------- public ----------
  app.get("/api/forex/plans", (req, res) => {
    ok(res, { usd: PRICE_USD, ngn: PRICE_NGN, days: DAYS, lifetime: DAYS === 0, lessons: LESSONS.length });
  });

  // Never answers 401: the forex page is public, and this tells it what to show.
  app.get("/api/forex/status", async (req, res) => {
    try {
      const email = getAuthEmail(req);
      if (!email) return ok(res, { signedIn: false, member: false });
      ok(res, { signedIn: true, ...describe(await memberRow(email)) });
    } catch (e) { console.error("forex status:", e.message); fail(res, 500, "Could not check membership."); }
  });

  const lessonOut = (l) => ({ id: l.id, module: l.module, title: l.title, minutes: l.minutes, blocks: l.blocks, takeaway: l.takeaway, quiz: l.quiz, video: VIDEOS[l.id] || null });
  app.get("/api/forex/preview", (req, res) => {
    ok(res, {
      lesson: lessonOut(LESSONS[0]),
      outline: LESSONS.map((l) => ({ id: l.id, module: l.module, title: l.title, minutes: l.minutes }))
    });
  });
  app.get("/api/forex/glossary", (req, res) => ok(res, { terms: GLOSSARY }));

  // ---------- pay ----------
  app.post("/api/forex/checkout", requireAuth, async (req, res) => {
    try {
      const currency = String((req.body && req.body.currency) || "NGN").toUpperCase();
      if (currency !== "USD" && currency !== "NGN") return fail(res, 400, "Choose USD or NGN.");
      const key = process.env.PAYSTACK_SECRET_KEY;
      if (!key) return fail(res, 500, "Payments are not set up yet (PAYSTACK_SECRET_KEY is missing).");

      const body = {
        email: req.userEmail,
        amount: minorFor(currency),
        currency,
        metadata: { type: "forex_membership", website: "Victopay", plan: DAYS === 0 ? "lifetime" : DAYS + "-days", currency },
        callback_url: `${process.env.APP_URL || "http://localhost:3000"}/forex.html?paid=1`
      };
      let r;
      try {
        r = await axios.post("https://api.paystack.co/transaction/initialize", body, {
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }
        });
      } catch (e) {
        const msg = (e.response && e.response.data && e.response.data.message) || e.message;
        console.error("Forex checkout error:", msg);
        if (currency === "USD") return fail(res, 400, "Dollar payments are not available on this account right now. Please switch to Naira and try again.");
        return fail(res, 400, msg || "Could not start the payment.");
      }
      if (!r.data || !r.data.status) return fail(res, 400, (r.data && r.data.message) || "Could not start the payment.");
      ok(res, { authorization_url: r.data.data.authorization_url, reference: r.data.data.reference, currency, amount: currency === "USD" ? PRICE_USD : PRICE_NGN });
    } catch (e) { console.error("forex checkout:", e.message); fail(res, 500, "Could not start the payment."); }
  });

  app.get("/api/forex/verify", async (req, res) => {
    try {
      const reference = String(req.query.reference || req.query.trxref || "");
      if (!reference) return fail(res, 400, "Payment reference is missing.");
      const key = process.env.PAYSTACK_SECRET_KEY;
      if (!key) return fail(res, 500, "PAYSTACK_SECRET_KEY is not configured on the server.");
      let r;
      try {
        r = await axios.get(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${key}` } });
      } catch (e) { return fail(res, 400, "We could not confirm this payment with Paystack yet. Wait a moment and refresh."); }
      const payment = r.data && r.data.data;
      if (!r.data || !r.data.status || !payment) return fail(res, 400, "Payment could not be verified.");
      const out = await activateFromPayment(payment);
      if (!out.ok) return fail(res, 400, out.message);
      if (out.kind === "ai_pass") return ok(res, { kind: "ai_pass", message: out.activated ? "Your " + out.label + " AI plan is active. Enjoy learning!" : "This AI plan payment was already applied.", passUntil: out.passUntil, member: true });
      let message = "This payment was already applied.";
      if (out.activated && out.wasMember && !out.lifetime) message = out.addedDays + " more days were added to your remaining " + out.daysBefore + " days. You now have " + out.daysLeft + " days left.";
      else if (out.activated) message = "Welcome to the Forex Academy! Your access is now active.";
      ok(res, { message, member: out.member, lifetime: !!out.lifetime, daysLeft: out.daysLeft, expiresAt: out.expiresAt, added: !!(out.activated && out.wasMember) });
    } catch (e) { console.error("forex verify:", e.message); fail(res, 500, "Could not verify the payment."); }
  });

  // ---------- free reading: the lesson NOTES (words only). Quizzes, videos, the AI tutor and practice need the payment ----------
  app.get("/api/forex/notes", (req, res) => ok(res, { lessons: LESSONS.map((l) => ({ id: l.id, module: l.module, title: l.title, minutes: l.minutes, blocks: l.blocks, takeaway: l.takeaway, quiz: [], video: null })) }));

  // ---------- AI plans (the upgrade page) ----------
  app.get("/api/forex/ai/plans", (req, res) => ok(res, { base: { usd: PRICE_USD, ngn: PRICE_NGN, days: DAYS, lifetime: DAYS === 0 }, plans: aiPlansOut(), dailyLimit: AI_LIMIT(), passDailyLimit: AI_PASS_LIMIT(), ngnPerUsd: NGN_PER_USD }));
  app.get("/api/forex/ai/status", requireAuth, async (req, res) => {
    try { ok(res, await aiStatus(req.userEmail)); } catch (e) { console.error("forex ai status:", e.message); fail(res, 500, "Could not read your AI allowance."); }
  });
  app.post("/api/forex/ai/checkout", requireAuth, async (req, res) => {
    try {
      const plan = AI_PLANS[String((req.body && req.body.plan) || "")], currency = String((req.body && req.body.currency) || "NGN").toUpperCase();
      if (!plan) return fail(res, 400, "Choose an AI plan.");
      if (currency !== "USD" && currency !== "NGN") return fail(res, 400, "Choose USD or NGN.");
      if (!(await isMember(req.userEmail))) return res.status(402).json({ success: false, code: "PAYMENT_REQUIRED", message: "Join the Forex Academy first (" + "₦" + PRICE_NGN.toLocaleString() + " or $" + PRICE_USD + "). AI plans can be added after that.", upgradeUrl: "ai-upgrade.html?reason=join" });
      const key = process.env.PAYSTACK_SECRET_KEY; if (!key) return fail(res, 500, "Payments are not set up yet (PAYSTACK_SECRET_KEY is missing).");
      const body = { email: req.userEmail, amount: aiMinor(plan, currency), currency, metadata: { type: "forex_ai_pass", website: "Victopay", plan: plan.id, currency }, callback_url: `${process.env.APP_URL || "http://localhost:3000"}/ai-upgrade.html?paid=1` };
      let r;
      try { r = await axios.post("https://api.paystack.co/transaction/initialize", body, { headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" } }); }
      catch (e) {
        const msg = (e.response && e.response.data && e.response.data.message) || e.message; console.error("Forex AI checkout error:", msg);
        if (currency === "USD") return fail(res, 400, "Dollar payments are not available on this account right now. Please switch to Naira and try again.");
        return fail(res, 400, msg || "Could not start the payment.");
      }
      if (!r.data || !r.data.status) return fail(res, 400, (r.data && r.data.message) || "Could not start the payment.");
      ok(res, { authorization_url: r.data.data.authorization_url, reference: r.data.data.reference, currency, plan: plan.id, amount: currency === "USD" ? plan.usd : aiNgn(plan) });
    } catch (e) { console.error("forex ai checkout:", e.message); fail(res, 500, "Could not start the payment."); }
  });

  // ---------- live AI video instructor (real-time lip-synced avatar, LiveAvatar) ----------
  // The provider key stays on the server; the browser only gets a short-lived embed URL.
  // Same payment rule as every AI feature: paid Academy members only. Each session costs the provider real credits, so starting one is
  // limited per day (LIVEAVATAR_DAILY_SESSIONS, default 5; LIVEAVATAR_PASS_DAILY_SESSIONS, default 20, while an AI plan is active). A failed start is not counted.
  const AVATAR_DAILY = () => Math.max(1, Math.floor(Number(process.env.LIVEAVATAR_DAILY_SESSIONS || 5)));
  const AVATAR_PASS_DAILY = () => Math.max(AVATAR_DAILY(), Math.floor(Number(process.env.LIVEAVATAR_PASS_DAILY_SESSIONS || 20)));
  app.post("/api/forex/instructor/embed", requireAuth, async (req, res) => {
    const apiKey = String(process.env.LIVEAVATAR_API_KEY || "").trim(), avatarId = String(process.env.LIVEAVATAR_AVATAR_ID || "").trim(), contextId = String(process.env.LIVEAVATAR_CONTEXT_ID || "").trim();
    if (!apiKey || !avatarId || !contextId) return fail(res, 503, "The live video instructor is not configured yet. Add LIVEAVATAR_API_KEY, LIVEAVATAR_AVATAR_ID and LIVEAVATAR_CONTEXT_ID to the hosting environment.");
    const email = lc(req.userEmail); let taken = false;
    try {
      await aiReady;
      if (!(await isMember(email))) return res.status(402).json({ success: false, code: "PAYMENT_REQUIRED", message: "The live AI instructor is for Forex Academy members. Pay once (" + "₦" + PRICE_NGN.toLocaleString() + " or $" + PRICE_USD + ") to unlock it. The lesson notes stay free.", upgradeUrl: "ai-upgrade.html?reason=join" });
      const limit = (await passUntil(email)) ? AVATAR_PASS_DAILY() : AVATAR_DAILY();
      const row = await db.get("INSERT INTO avatar_sessions_daily (email, usage_day, starts) VALUES (?,?,1) ON CONFLICT (email, usage_day) DO UPDATE SET starts = avatar_sessions_daily.starts + 1 WHERE avatar_sessions_daily.starts < ? RETURNING starts", [email, dayKey(), limit]);
      if (!row) return res.status(429).json({ success: false, code: "AI_LIMIT", message: "You have started today's " + limit + " live instructor sessions. An AI plan gives more, or come back tomorrow.", upgradeUrl: "ai-upgrade.html?reason=limit" });
      taken = true;
      const sandbox = String(process.env.LIVEAVATAR_SANDBOX || "true").toLowerCase() !== "false";
      const r = await axios.post("https://api.liveavatar.com/v2/embeddings", { avatar_id: avatarId, context_id: contextId, is_sandbox: sandbox }, { headers: { "X-API-KEY": apiKey, "Content-Type": "application/json", accept: "application/json" }, timeout: 20000 });
      const url = r.data && r.data.data && r.data.data.url;
      if (!r.data || (r.data.code && Number(r.data.code) !== 1000) || !url || !/^https:\/\/embed\.liveavatar\.com\//.test(url)) {
        console.error("LiveAvatar returned an unexpected embed response");
        await db.run("UPDATE avatar_sessions_daily SET starts = GREATEST(0, starts - 1) WHERE email = ? AND usage_day = ?", [email, dayKey()]).catch(() => {});
        return fail(res, 502, "The live instructor service did not return a valid video session.");
      }
      return ok(res, { url, sandbox, startsLeft: Math.max(0, limit - Number(row.starts)) });
    } catch (e) {
      if (taken) await db.run("UPDATE avatar_sessions_daily SET starts = GREATEST(0, starts - 1) WHERE email = ? AND usage_day = ?", [email, dayKey()]).catch(() => {});
      const status = e.response && e.response.status;
      console.error("LiveAvatar embed error:", status || "network", e.response && e.response.data ? JSON.stringify(e.response.data).slice(0, 500) : e.message);
      return fail(res, status === 401 || status === 403 ? 502 : 503, "Could not start the live video instructor. Check the LiveAvatar API key, avatar and context settings, then try again.");
    }
  });

  // ---------- members only ----------
  app.get("/api/forex/academy", requireMember, (req, res) => ok(res, { lessons: LESSONS.map(lessonOut) }));

  app.get("/api/forex/state", requireMember, async (req, res) => {
    try {
      const row = await db.get("SELECT progress, paper, journal FROM forex_state WHERE email = ?", [req.userEmail]);
      const parse = (s) => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
      ok(res, { progress: parse(row && row.progress), paper: parse(row && row.paper), journal: parse(row && row.journal) });
    } catch (e) { console.error("forex state get:", e.message); fail(res, 500, "Could not load your saved data."); }
  });

  app.post("/api/forex/state", requireMember, async (req, res) => {
    try {
      const b = req.body || {};
      const cols = {};
      for (const k of ["progress", "paper", "journal"]) {
        if (b[k] === undefined) continue;
        const s = JSON.stringify(b[k]);
        if (s.length > 150000) return fail(res, 413, "That is too much data to save.");
        cols[k] = s;
      }
      const keys = Object.keys(cols);
      if (!keys.length) return ok(res, {});
      const now = Date.now();
      const all = ["progress", "paper", "journal"];
      // only the parts that were sent are replaced; the rest stay as they were
      await db.run(
        "INSERT INTO forex_state (email, progress, paper, journal, updated_at) VALUES (?,?,?,?,?) ON CONFLICT (email) DO UPDATE SET " +
        keys.map((k) => `${k} = EXCLUDED.${k}`).join(", ") + ", updated_at = EXCLUDED.updated_at",
        [req.userEmail, ...all.map((k) => (cols[k] !== undefined ? cols[k] : null)), now]);
      ok(res, {});
    } catch (e) { console.error("forex state save:", e.message); fail(res, 500, "Could not save."); }
  });

  // ---------- admin ----------
  app.post("/api/admin/forex/grant", requireAdmin, async (req, res) => {
    try {
      const email = lc(req.body && req.body.email);
      const days = Number(req.body && req.body.days);
      if (!email || !(days >= 0)) return fail(res, 400, "Send { email, days } (days 0 = lifetime).");
      const e = await db.tx((t) => extend(t, email, days, days === 0));
      ok(res, { email, ...e });
    } catch (e) { console.error("forex grant:", e.message); fail(res, 500, "Could not grant access."); }
  });

  return { activateFromPayment, isForexPayment, isMember, checkPayment, _minorFor: minorFor, ai: { status: aiStatus, reserve: aiReserve, refund: aiRefund, plans: aiPlansOut, ready: aiReady } };
};
