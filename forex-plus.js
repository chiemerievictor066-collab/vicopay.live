'use strict';

// VicoPay Forex Academy Plus: Groq AI tutor, personal learning data, live classroom, Q&A board and a direct line to the director.
// Additive module: it does not replace forex.js (membership + Paystack payment), auth, or the main server.
//   Membership + payment: forex.js (/api/forex/status, /api/forex/plans, /api/forex/checkout). Plus only READS that membership.
//   AI:        POST /api/forex/plus/ai          (members; FOREX_AI_DAILY_LIMIT calls per member per day; refunded when the AI fails)
//   Live:      GET  /api/forex/plus/live        announcements + upcoming live classes (members); admin posts them
//   Q&A:       GET/POST /api/forex/plus/questions
//   Director:  GET  /api/forex/plus/contact-info (public), POST /api/forex/plus/contact (public, rate limited)
module.exports = function registerForexPlus({ app, db, axios, requireAuth, requireAdmin }) {
  // Groq retired llama-3.3-70b-versatile on 16 Aug 2026 for developer accounts, so the default is openai/gpt-oss-120b.
  // If the model in GROQ_MODEL is ever retired, the next ones are tried automatically (GROQ_FALLBACK_MODELS, comma separated).
  const MODELS = [...new Set([process.env.GROQ_MODEL || 'openai/gpt-oss-120b']
    .concat(String(process.env.GROQ_FALLBACK_MODELS || 'openai/gpt-oss-120b,openai/gpt-oss-20b').split(',')).map(s => s.trim()).filter(Boolean))];
  const DAILY_LIMIT = () => Math.max(1, Number(process.env.FOREX_AI_DAILY_LIMIT || 25));
  const DIRECTOR_PHONE = String(process.env.DIRECTOR_PHONE || '08126977572').replace(/[^0-9+]/g, '');
  const intl = DIRECTOR_PHONE.startsWith('+') ? DIRECTOR_PHONE.slice(1) : DIRECTOR_PHONE.replace(/^0/, '234');
  const ok = (res, data = {}) => res.json({ success: true, ...data });
  const fail = (res, code, message) => res.status(code).json({ success: false, message });
  const clean = (v, max = 500) => String(v == null ? '' : v).trim().slice(0, max);
  const emailOf = req => String(req.userEmail || '').toLowerCase();
  const now = () => Date.now();

  // ---------- the feature list shown in the app (only things that really work are marked "live") ----------
  const SERVER_FEATURES = ['Groq AI tutor (12 study modes)', 'Daily AI limit + remaining counter', 'AI journal reviewer (reads your last trades)', 'Cloud-saved progress', 'Demo trading journal', 'Win-rate / profit analytics', 'Watchlist', 'Live class calendar', 'Announcements', 'Member Q&A board', 'Message the director', 'Membership + Paystack payment (existing)'];

  async function isMember(email) {
    const row = await db.get('SELECT expires_at, lifetime FROM forex_members WHERE email = ?', [email]);
    if (!row) return false;
    return Number(row.lifetime) === 1 || Number(row.expires_at) > Date.now();
  }
  async function requireMember(req, res, next) {
    await requireAuth(req, res, async () => {
      try {
        if (!(await isMember(emailOf(req)))) return fail(res, 403, 'Forex Academy membership is required for this feature. Open the main Academy page to join.');
        next();
      } catch (e) { console.error('Forex Plus membership check:', e.message); fail(res, 500, 'Could not verify Academy access.'); }
    });
  }

  async function migrate() {
    await db.run(`CREATE TABLE IF NOT EXISTS forex_plus_records (id BIGSERIAL PRIMARY KEY, email TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL)`);
    await db.run('CREATE INDEX IF NOT EXISTS idx_forex_plus_records_user_kind ON forex_plus_records(email, kind, created_at DESC)');
    await db.run(`CREATE TABLE IF NOT EXISTS forex_plus_progress (email TEXT NOT NULL, feature TEXT NOT NULL, payload TEXT NOT NULL, updated_at BIGINT NOT NULL, PRIMARY KEY(email, feature))`);
    await db.run(`CREATE TABLE IF NOT EXISTS forex_plus_ai_usage (email TEXT NOT NULL, usage_day TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(email, usage_day))`);
    await db.run(`CREATE TABLE IF NOT EXISTS forex_plus_watchlist (email TEXT NOT NULL, symbol TEXT NOT NULL, created_at BIGINT NOT NULL, PRIMARY KEY(email, symbol))`);
    await db.run(`CREATE TABLE IF NOT EXISTS forex_plus_contact (id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, phone TEXT, email TEXT, topic TEXT, message TEXT NOT NULL, account_email TEXT, status TEXT NOT NULL DEFAULT 'new', created_at BIGINT NOT NULL)`);
    await db.run(`CREATE TABLE IF NOT EXISTS forex_plus_announcements (id BIGSERIAL PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, created_at BIGINT NOT NULL)`);
    await db.run(`CREATE TABLE IF NOT EXISTS forex_plus_events (id BIGSERIAL PRIMARY KEY, title TEXT NOT NULL, details TEXT, starts_at BIGINT NOT NULL, link TEXT, created_at BIGINT NOT NULL)`);
    await db.run(`CREATE TABLE IF NOT EXISTS forex_plus_questions (id BIGSERIAL PRIMARY KEY, email TEXT NOT NULL, name TEXT, question TEXT NOT NULL, answer TEXT, answered_at BIGINT, created_at BIGINT NOT NULL)`);
  }

  // ---------- catalogue: the app sends its own list of working tools; the server adds the server-side ones ----------
  app.get('/api/forex/plus/catalog', (_req, res) => ok(res, { server: SERVER_FEATURES, models: MODELS.length, dailyLimit: DAILY_LIMIT() }));

  app.get('/api/forex/plus/dashboard', requireMember, async (req, res) => {
    try {
      const email = emailOf(req);
      const [journal, progress, watchlist] = await Promise.all([
        db.all('SELECT payload, created_at FROM forex_plus_records WHERE email = ? AND kind = ? ORDER BY created_at DESC LIMIT 200', [email, 'journal']),
        db.all('SELECT feature, payload, updated_at FROM forex_plus_progress WHERE email = ?', [email]),
        db.all('SELECT symbol, created_at FROM forex_plus_watchlist WHERE email = ? ORDER BY created_at DESC', [email])
      ]);
      const trades = journal.map(x => { try { return JSON.parse(x.payload); } catch (_) { return {}; } });
      const closed = trades.filter(t => t.status === 'closed' && Number.isFinite(Number(t.pnl)));
      const wins = closed.filter(t => Number(t.pnl) > 0), losses = closed.filter(t => Number(t.pnl) < 0);
      const gp = wins.reduce((a, t) => a + Number(t.pnl), 0), gl = Math.abs(losses.reduce((a, t) => a + Number(t.pnl), 0));
      let peak = 0, run = 0, maxDd = 0; closed.slice().reverse().forEach(t => { run += Number(t.pnl); peak = Math.max(peak, run); maxDd = Math.max(maxDd, peak - run); });
      const used = await db.get('SELECT calls FROM forex_plus_ai_usage WHERE email = ? AND usage_day = ?', [email, new Date().toISOString().slice(0, 10)]);
      ok(res, {
        journalCount: journal.length, closedTrades: closed.length, wins: wins.length, losses: losses.length,
        winRate: closed.length ? Math.round(wins.length / closed.length * 100) : 0,
        netPnl: Number(closed.reduce((a, t) => a + Number(t.pnl || 0), 0).toFixed(2)),
        avgWin: wins.length ? Number((gp / wins.length).toFixed(2)) : 0, avgLoss: losses.length ? Number((gl / losses.length).toFixed(2)) : 0,
        profitFactor: gl ? Number((gp / gl).toFixed(2)) : (gp ? 99 : 0), maxDrawdown: Number(maxDd.toFixed(2)),
        aiUsedToday: Number(used && used.calls || 0), aiLimit: DAILY_LIMIT(),
        progress: progress.map(x => ({ feature: x.feature, data: safeJson(x.payload), updatedAt: x.updated_at })), watchlist: watchlist.map(x => x.symbol)
      });
    } catch (e) { console.error('Forex Plus dashboard:', e.message); fail(res, 500, 'Could not load your dashboard.'); }
  });
  function safeJson(s) { try { return JSON.parse(s); } catch (_) { return null; } }

  // ---------- AI (Groq). 12 study modes, each a short teaching instruction on top of the same safety rules ----------
  const SAFETY = 'You are the VicoPay Forex Academy assistant. You teach Forex for education and DEMO practice only. Be clear, step by step, friendly and use simple English with short examples (Nigerian Naira examples are welcome). Always explain risk and uncertainty. Never promise profits, never give guaranteed buy/sell signals, never claim to know live prices or the future, and never ask for broker passwords or money. If asked for signals, teach how to analyse and manage risk instead. Keep answers under 450 words unless asked for more.';
  const MODES = {
    tutor: 'Answer the student question as a patient Forex tutor.',
    explain: 'Explain the lesson topic like a teacher: a plain definition, why it matters, a worked example with numbers, 3 common mistakes, and a 3-question self-check.',
    glossary: 'Define the Forex term simply, give one example in a sentence and one related term to study next.',
    quiz: 'Create a 5-question multiple-choice quiz on the topic. Give options A-D, then an answer key with one-line explanations.',
    plan: 'Build a realistic week-by-week study plan from the student goal, level and daily minutes. Use a short table-like list. Include revision and demo-practice days.',
    journal: 'Review the student demo-trade journal. Point out patterns (risk, emotion, setups), what is good, 3 specific mistakes and 3 practical rules to improve. Be kind and honest.',
    psychology: 'Act as a trading-psychology coach: help with fear, greed, revenge trading and discipline using practical exercises. If the student seems distressed about money, encourage speaking to a trusted person.',
    mistakes: 'Find the likely mistakes in the described trading plan or trade (risk too high, no stop, overtrading, etc.) and explain how to fix each.',
    risk: 'Explain the risk in the described trade or settings using position size, stop distance, risk-reward and drawdown. Show the maths.',
    event: 'Explain the economic event or news term (e.g. NFP, CPI, rate decision) for a beginner: what it is, why price can move, and how to stay safe around it. Do not predict the outcome.',
    chart: 'Teach how to read the described chart situation (trend, support/resistance, candles, indicators) as a checklist. Do not predict the next move.',
    strategy: 'Review the described strategy: its logic, market conditions where it works or fails, how to backtest it on demo, and risk rules. Never call a strategy guaranteed.'
  };
  async function groqChat(messages, maxTokens) {
    const key = process.env.GROQ_API_KEY; let lastErr = null;
    for (const model of MODELS) {
      try {
        const r = await axios.post('https://api.groq.com/openai/v1/chat/completions', { model, temperature: 0.25, max_tokens: maxTokens, messages }, { headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, timeout: 40000 });
        const a = r.data && r.data.choices && r.data.choices[0] && r.data.choices[0].message && r.data.choices[0].message.content;
        if (a) return { answer: a, model };
        lastErr = new Error('empty answer');
      } catch (e) {
        lastErr = e; const st = e.response && e.response.status, code = e.response && e.response.data && e.response.data.error && e.response.data.error.code;
        if (!(st === 404 || code === 'model_not_found' || code === 'model_decommissioned' || st === 400)) break;   // only a missing/retired model moves to the next one
      }
    }
    throw lastErr || new Error('AI unavailable');
  }
  app.get('/api/forex/plus/ai/usage', requireMember, async (req, res) => {
    try { const u = await db.get('SELECT calls FROM forex_plus_ai_usage WHERE email = ? AND usage_day = ?', [emailOf(req), new Date().toISOString().slice(0, 10)]); const used = Number(u && u.calls || 0); ok(res, { used, limit: DAILY_LIMIT(), remaining: Math.max(0, DAILY_LIMIT() - used), modes: Object.keys(MODES) }); }
    catch (e) { fail(res, 500, 'Could not read AI usage.'); }
  });
  app.post('/api/forex/plus/ai', requireMember, async (req, res) => {
    const email = emailOf(req), today = new Date().toISOString().slice(0, 10); let reserved = false;
    try {
      if (!process.env.GROQ_API_KEY) return fail(res, 503, 'The AI tutor is not switched on yet. The site owner must add GROQ_API_KEY on the server.');
      const b = req.body || {}, mode = MODES[b.mode] ? b.mode : 'tutor', question = clean(b.question, 2500);
      if (question.length < 3) return fail(res, 400, 'Please type your question first.');
      const taken = await db.get(`INSERT INTO forex_plus_ai_usage(email, usage_day, calls) VALUES(?,?,1)
        ON CONFLICT(email, usage_day) DO UPDATE SET calls = forex_plus_ai_usage.calls + 1 WHERE forex_plus_ai_usage.calls < ? RETURNING calls`, [email, today, DAILY_LIMIT()]);
      if (!taken) return fail(res, 429, `You have used today's ${DAILY_LIMIT()} AI questions. They reset tomorrow. Meanwhile every calculator, lesson and tool still works.`);
      reserved = true;
      const msgs = [{ role: 'system', content: SAFETY + ' ' + MODES[mode] }];
      let context = clean(b.context, 1200);
      if (mode === 'journal') {
        const rows = await db.all('SELECT payload FROM forex_plus_records WHERE email = ? AND kind = ? ORDER BY created_at DESC LIMIT 15', [email, 'journal']);
        context = (context + '\nLast demo trades (newest first): ' + rows.map(r => r.payload).join(' | ')).slice(0, 5000);
      }
      (Array.isArray(b.history) ? b.history.slice(-6) : []).forEach(h => { if (h && ['user', 'assistant'].includes(h.role)) msgs.push({ role: h.role, content: clean(h.content, 1500) }); });
      msgs.push({ role: 'user', content: (context ? 'Student context: ' + context + '\n\n' : '') + question });
      const out = await groqChat(msgs, 1000);
      ok(res, { answer: out.answer, model: out.model, mode, remainingToday: Math.max(0, DAILY_LIMIT() - Number(taken.calls)) });
    } catch (e) {
      if (reserved) await db.run('UPDATE forex_plus_ai_usage SET calls = GREATEST(0, calls - 1) WHERE email = ? AND usage_day = ?', [email, today]).catch(() => {});   // a failed answer never costs the student a question
      console.error('Groq Forex tutor:', e.response && e.response.data || e.message);
      fail(res, 502, 'The AI tutor is busy right now. Your question was not counted. Please try again in a moment.');
    }
  });

  app.post('/api/forex/plus/risk', requireMember, (req, res) => {
    const b = req.body || {};
    const balance = Number(b.balance), riskPct = Number(b.riskPct), entry = Number(b.entry), stop = Number(b.stop), pipValue = Number(b.pipValue || 10);
    if (!(balance > 0 && riskPct > 0 && riskPct <= 5 && Number.isFinite(entry) && Number.isFinite(stop) && entry !== stop && pipValue > 0))
      return fail(res, 400, 'Enter a positive account balance, risk from 0.01% to 5%, different entry/stop prices, and a positive pip value.');
    const riskMoney = balance * riskPct / 100, distance = Math.abs(entry - stop), units = riskMoney / (distance * pipValue);
    ok(res, { riskMoney: Number(riskMoney.toFixed(2)), stopDistance: Number(distance.toFixed(5)), estimatedUnits: Number(units.toFixed(4)), riskPct, warning: riskPct > 2 ? 'This is a high practice-risk setting. Consider studying lower risk levels.' : 'Calculated for education. Check your broker contract size before using any number.' });
  });

  // ---------- journal ----------
  app.get('/api/forex/plus/journal', requireMember, async (req, res) => {
    try { const rows = await db.all('SELECT id, payload, created_at FROM forex_plus_records WHERE email = ? AND kind = ? ORDER BY created_at DESC LIMIT 300', [emailOf(req), 'journal']); ok(res, { trades: rows.map(r => ({ id: r.id, ...safeJson(r.payload), createdAt: r.created_at })) }); }
    catch (e) { console.error(e.message); fail(res, 500, 'Could not load journal.'); }
  });
  app.post('/api/forex/plus/journal', requireMember, async (req, res) => {
    try {
      const b = req.body || {}, symbol = clean(b.symbol, 20).toUpperCase(), side = clean(b.side, 8).toLowerCase(), status = clean(b.status || 'planned', 12).toLowerCase();
      if (!/^[A-Z0-9/_-]{3,20}$/.test(symbol) || !['buy', 'sell'].includes(side) || !['planned', 'closed'].includes(status)) return fail(res, 400, 'Enter a valid pair, buy/sell side and planned/closed status.');
      const payload = { symbol, side, status, entry: Number(b.entry) || null, stop: Number(b.stop) || null, target: Number(b.target) || null, pnl: status === 'closed' ? Number(b.pnl || 0) : null, setup: clean(b.setup, 800), emotion: clean(b.emotion, 100), lesson: clean(b.lesson, 800), tags: clean(b.tags, 120), rating: Math.max(0, Math.min(5, Number(b.rating) || 0)) };
      const t = now(); const saved = await db.get('INSERT INTO forex_plus_records(email,kind,payload,created_at,updated_at) VALUES(?,?,?,?,?) RETURNING id', [emailOf(req), 'journal', JSON.stringify(payload), t, t]);
      ok(res, { id: saved.id, trade: payload });
    } catch (e) { console.error('Forex journal save:', e.message); fail(res, 500, 'Could not save this journal entry.'); }
  });
  app.delete('/api/forex/plus/journal/:id', requireMember, async (req, res) => {
    try { await db.run('DELETE FROM forex_plus_records WHERE id = ? AND email = ? AND kind = ?', [Math.floor(Number(req.params.id)) || 0, emailOf(req), 'journal']); ok(res); }
    catch (e) { fail(res, 500, 'Could not delete this entry.'); }
  });

  // ---------- cloud-saved progress (lessons done, flashcards, quiz scores, checklists, goals ...) ----------
  app.get('/api/forex/plus/progress/:feature', requireMember, async (req, res) => {
    const feature = clean(req.params.feature, 40); if (!/^[a-z0-9-]+$/.test(feature)) return fail(res, 400, 'Invalid progress key.');
    try { const row = await db.get('SELECT payload, updated_at FROM forex_plus_progress WHERE email = ? AND feature = ?', [emailOf(req), feature]); ok(res, { data: row ? safeJson(row.payload) : null, updatedAt: row && row.updated_at }); }
    catch (e) { console.error(e.message); fail(res, 500, 'Could not load progress.'); }
  });
  app.put('/api/forex/plus/progress/:feature', requireMember, async (req, res) => {
    const feature = clean(req.params.feature, 40); if (!/^[a-z0-9-]+$/.test(feature)) return fail(res, 400, 'Invalid progress key.');
    const payload = JSON.stringify(req.body && req.body.data !== undefined ? req.body.data : null);
    if (payload.length > 60000) return fail(res, 413, 'Progress data is too large.');
    try { await db.run(`INSERT INTO forex_plus_progress(email,feature,payload,updated_at) VALUES(?,?,?,?) ON CONFLICT(email,feature) DO UPDATE SET payload=EXCLUDED.payload, updated_at=EXCLUDED.updated_at`, [emailOf(req), feature, payload, now()]); ok(res); }
    catch (e) { console.error(e.message); fail(res, 500, 'Could not save progress.'); }
  });

  // ---------- watchlist ----------
  app.get('/api/forex/plus/watchlist', requireMember, async (req, res) => {
    try { const rows = await db.all('SELECT symbol FROM forex_plus_watchlist WHERE email = ? ORDER BY created_at DESC', [emailOf(req)]); ok(res, { symbols: rows.map(x => x.symbol) }); }
    catch (e) { fail(res, 500, 'Could not load watchlist.'); }
  });
  app.post('/api/forex/plus/watchlist', requireMember, async (req, res) => {
    const symbol = clean(req.body && req.body.symbol, 20).toUpperCase(); if (!/^[A-Z0-9/_-]{3,20}$/.test(symbol)) return fail(res, 400, 'Enter a valid market symbol.');
    try { await db.run('INSERT INTO forex_plus_watchlist(email,symbol,created_at) VALUES(?,?,?) ON CONFLICT(email,symbol) DO NOTHING', [emailOf(req), symbol, now()]); ok(res, { symbol }); }
    catch (e) { fail(res, 500, 'Could not add symbol.'); }
  });
  app.delete('/api/forex/plus/watchlist/:symbol', requireMember, async (req, res) => {
    try { await db.run('DELETE FROM forex_plus_watchlist WHERE email = ? AND symbol = ?', [emailOf(req), clean(req.params.symbol, 20).toUpperCase()]); ok(res); }
    catch (e) { fail(res, 500, 'Could not remove symbol.'); }
  });

  // ---------- live classroom: announcements + upcoming classes (members read, the director/admin posts) ----------
  app.get('/api/forex/plus/live', requireMember, async (_req, res) => {
    try {
      const [ann, ev] = await Promise.all([db.all('SELECT id, title, body, created_at AS "createdAt" FROM forex_plus_announcements ORDER BY id DESC LIMIT 15'), db.all('SELECT id, title, details, starts_at AS "startsAt", link FROM forex_plus_events WHERE starts_at > ? ORDER BY starts_at LIMIT 20', [now() - 3600000])]);
      ok(res, { announcements: ann, events: ev });
    } catch (e) { fail(res, 500, 'Could not load the live classroom.'); }
  });
  const linkOk = l => !l || /^https:\/\/[^\s]{4,300}$/.test(l);
  app.post('/api/admin/forex/plus/announcements', requireAdmin, async (req, res) => {
    const title = clean(req.body && req.body.title, 120), body = clean(req.body && req.body.body, 1500); if (title.length < 3 || body.length < 3) return fail(res, 400, 'Write a title and a message.');
    try { const r = await db.get('INSERT INTO forex_plus_announcements(title, body, created_at) VALUES(?,?,?) RETURNING id', [title, body, now()]); ok(res, { id: r.id }); } catch (e) { fail(res, 500, 'Could not post.'); } });
  app.post('/api/admin/forex/plus/events', requireAdmin, async (req, res) => {
    const b = req.body || {}, title = clean(b.title, 120), startsAt = Number(b.startsAt), link = clean(b.link, 300);
    if (title.length < 3 || !(startsAt > now() - 86400000) || !linkOk(link)) return fail(res, 400, 'Give a title, a start time and (optional) an https:// link.');
    try { const r = await db.get('INSERT INTO forex_plus_events(title, details, starts_at, link, created_at) VALUES(?,?,?,?,?) RETURNING id', [title, clean(b.details, 600), startsAt, link, now()]); ok(res, { id: r.id }); } catch (e) { fail(res, 500, 'Could not post.'); } });
  app.delete('/api/admin/forex/plus/:kind(announcements|events)/:id', requireAdmin, async (req, res) => {
    try { await db.run(`DELETE FROM forex_plus_${req.params.kind} WHERE id = ?`, [Math.floor(Number(req.params.id)) || 0]); ok(res); } catch (e) { fail(res, 500, 'Could not delete.'); } });

  // ---------- member Q&A board ----------
  app.get('/api/forex/plus/questions', requireMember, async (_req, res) => {
    try { ok(res, { questions: await db.all('SELECT id, name, question, answer, created_at AS "createdAt", answered_at AS "answeredAt" FROM forex_plus_questions ORDER BY id DESC LIMIT 50') }); } catch (e) { fail(res, 500, 'Could not load questions.'); } });
  app.post('/api/forex/plus/questions', requireMember, async (req, res) => {
    const q = clean(req.body && req.body.question, 600), name = clean(req.body && req.body.name, 40) || 'Student';
    if (q.length < 8) return fail(res, 400, 'Write your question (at least 8 letters).');
    try { const n = await db.get('SELECT COUNT(*) AS n FROM forex_plus_questions WHERE email = ? AND created_at > ?', [emailOf(req), now() - 86400000]); if (Number(n.n) >= 5) return fail(res, 429, 'You can post 5 questions a day.');
      const r = await db.get('INSERT INTO forex_plus_questions(email, name, question, created_at) VALUES(?,?,?,?) RETURNING id', [emailOf(req), name, q, now()]); ok(res, { id: r.id }); } catch (e) { fail(res, 500, 'Could not post your question.'); } });
  app.post('/api/admin/forex/plus/questions/:id/answer', requireAdmin, async (req, res) => {
    const a = clean(req.body && req.body.answer, 1500); if (a.length < 2) return fail(res, 400, 'Write the answer.');
    try { await db.run('UPDATE forex_plus_questions SET answer = ?, answered_at = ? WHERE id = ?', [a, now(), Math.floor(Number(req.params.id)) || 0]); ok(res); } catch (e) { fail(res, 500, 'Could not save the answer.'); } });

  // ---------- contact the director (public: anyone can reach him) ----------
  app.get('/api/forex/plus/contact-info', (_req, res) => {
    const email = clean(process.env.DIRECTOR_EMAIL, 120);
    ok(res, { phoneDisplay: DIRECTOR_PHONE.replace(/^\+?234/, '0').replace(/(\d{4})(\d{3})(\d{4})/, '$1 $2 $3'), tel: 'tel:+' + intl, sms: 'sms:+' + intl, whatsapp: 'https://wa.me/' + intl, email: email || '', mailto: email ? 'mailto:' + email : '' });
  });
  const hits = new Map();
  app.post('/api/forex/plus/contact', async (req, res) => {
    try {
      const ip = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim(), t = now(), list = (hits.get(ip) || []).filter(x => t - x < 3600000);
      if (list.length >= 5) return fail(res, 429, 'Too many messages from this device. Please try again in an hour, or call or WhatsApp directly.');
      const b = req.body || {}, name = clean(b.name, 60), message = clean(b.message, 1500), phone = clean(b.phone, 25), email = clean(b.email, 120);
      if (name.length < 2) return fail(res, 400, 'Please enter your name.'); if (message.length < 5) return fail(res, 400, 'Please write your message.');
      if (!phone && !email) return fail(res, 400, 'Add a phone number or email so he can reply you.'); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 400, 'That email does not look right.');
      list.push(t); hits.set(ip, list);
      await db.run('INSERT INTO forex_plus_contact(name, phone, email, topic, message, account_email, created_at) VALUES(?,?,?,?,?,?,?)', [name, phone, email, clean(b.topic, 40), message, clean(b.accountEmail, 120).toLowerCase(), t]);
      ok(res, { message: 'Your message has been received. The director will reply you. For urgent matters, call or WhatsApp him.' });
    } catch (e) { console.error('forex contact:', e.message); fail(res, 500, 'Could not send your message. Please call or WhatsApp instead.'); }
  });
  app.get('/api/admin/forex/plus/contacts', requireAdmin, async (_req, res) => {
    try { ok(res, { messages: await db.all('SELECT id, name, phone, email, topic, message, status, created_at AS "createdAt" FROM forex_plus_contact ORDER BY id DESC LIMIT 200') }); } catch (e) { fail(res, 500, 'Could not load messages.'); } });
  app.post('/api/admin/forex/plus/contacts/:id/done', requireAdmin, async (req, res) => {
    try { await db.run("UPDATE forex_plus_contact SET status = 'done' WHERE id = ?", [Math.floor(Number(req.params.id)) || 0]); ok(res); } catch (e) { fail(res, 500, 'Could not update.'); } });

  return { migrate, MODES: Object.keys(MODES), MODELS };
};
