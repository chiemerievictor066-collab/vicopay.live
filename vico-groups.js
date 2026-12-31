/* Vico Chat groups: family, class and friends chat. Only members can read or write. */
module.exports = function ({ app, db, requireAuth, store, wallet }) {
  const { users, publicHandle } = store, MAX = 256;
  const lc = (e) => String(e || "").toLowerCase();
  const ready = (async () => {
    await db.run("CREATE TABLE IF NOT EXISTS chat_groups (id SERIAL PRIMARY KEY, name TEXT NOT NULL, owner TEXT NOT NULL)");
    await db.run("CREATE TABLE IF NOT EXISTS chat_group_members (group_id INTEGER NOT NULL, email TEXT NOT NULL, PRIMARY KEY (group_id, email))");
    await db.run("CREATE TABLE IF NOT EXISTS chat_group_messages (id SERIAL PRIMARY KEY, group_id INTEGER NOT NULL, sender TEXT NOT NULL, body TEXT NOT NULL, created_at BIGINT NOT NULL)");
  })();
  ready.catch((e) => console.error("groups tables", e.message));
  const name = (e) => { const u = users.peek(e) || {}; return u.username || store.displayNameOf(e) || "Member"; };
  const no = (res, code, message) => res.status(code).json({ success: false, message });
  const route = (fn) => async (req, res) => { try { await ready; await fn(req, res, lc(req.userEmail), Math.floor(Number(req.params.id)) || 0); } catch (e) { console.error("GROUPS:", e); no(res, 500, "Please try again."); } };
  const member = (id, me) => db.get("SELECT g.id, g.owner FROM chat_groups g JOIN chat_group_members m ON m.group_id = g.id WHERE g.id = ? AND m.email = ?", [id, me]);
  async function findUser(handle) { const e = await users.resolveHandle(String(handle || "").trim().replace(/^@/, "")); return e ? lc(e) : null; }

  app.get("/api/groups", requireAuth, route(async (req, res, me) => {
    const rows = await db.all("SELECT g.id, g.name, g.owner, (SELECT COUNT(*) FROM chat_group_members x WHERE x.group_id = g.id) AS members FROM chat_groups g JOIN chat_group_members m ON m.group_id = g.id WHERE m.email = ? ORDER BY g.id DESC", [me]);
    res.json({ success: true, groups: rows.map((g) => ({ id: g.id, name: g.name, members: Number(g.members), mine: g.owner === me })) });
  }));
  app.post("/api/groups", requireAuth, route(async (req, res, me) => {
    const title = String((req.body || {}).name || "").trim().slice(0, 60);
    if (!title) return no(res, 400, "Give the group a name.");
    const n = await db.get("SELECT COUNT(*) AS n FROM chat_groups WHERE owner = ?", [me]);
    if (Number(n.n) >= 20) return no(res, 429, "You can create 20 groups.");
    const g = await db.get("INSERT INTO chat_groups (name, owner) VALUES (?,?) RETURNING id", [title, me]);
    await db.run("INSERT INTO chat_group_members (group_id, email) VALUES (?,?)", [g.id, me]);
    res.json({ success: true, id: g.id });
  }));
  app.post("/api/groups/:id/members", requireAuth, route(async (req, res, me, id) => {
    const g = await member(id, me);
    if (!g || g.owner !== me) return no(res, 403, "Only the group creator can add people.");
    const email = await findUser((req.body || {}).handle);
    if (!email) return no(res, 404, "That username was not found.");
    const blocked = await db.get("SELECT 1 AS x FROM vm_blocks WHERE (blocker = ? AND blocked = ?) OR (blocker = ? AND blocked = ?)", [me, email, email, me]);
    if (blocked) return no(res, 403, "This person cannot be added.");
    const n = await db.get("SELECT COUNT(*) AS n FROM chat_group_members WHERE group_id = ?", [id]);
    if (Number(n.n) >= MAX) return no(res, 400, "This group is full.");
    await db.run("INSERT INTO chat_group_members (group_id, email) VALUES (?,?) ON CONFLICT DO NOTHING", [id, email]);
    res.json({ success: true });
  }));
  app.get("/api/groups/:id/members", requireAuth, route(async (req, res, me, id) => {
    const g = await member(id, me);
    if (!g || g.owner !== me) return no(res, 403, "Only the group creator can manage people.");
    const rows = await db.all("SELECT email FROM chat_group_members WHERE group_id = ? AND email <> ?", [id, me]);
    await users.warm(rows.map((r) => r.email));
    res.json({ success: true, members: rows.map((r) => name(r.email)) });
  }));
  app.post("/api/groups/:id/remove", requireAuth, route(async (req, res, me, id) => {
    const g = await member(id, me);
    if (!g || g.owner !== me) return no(res, 403, "Only the group creator can remove people.");
    const email = await findUser((req.body || {}).handle);
    if (!email || email === me) return no(res, 404, "That person was not found.");
    await db.run("DELETE FROM chat_group_members WHERE group_id = ? AND email = ?", [id, email]);
    res.json({ success: true });
  }));
  // invite a VicoPay user (for example someone who is live) to come and chat
  app.post("/api/invite", requireAuth, route(async (req, res, me) => {
    const to = await findUser((req.body || {}).handle);
    if (!to || to === me) return no(res, 404, "That username was not found.");
    await users.warm([me]);
    const text = name(me) + " invites you to chat in Vico Chat", link = "vico-messages.html?to=" + encodeURIComponent(publicHandle(me));
    const sent = await db.get("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND text = ? AND created_at > ?", [to, text, Date.now() - 600000]);
    if (Number(sent.n)) return no(res, 429, "You already invited this person. Try again later.");
    const blocked = await db.get("SELECT 1 AS x FROM vm_blocks WHERE (blocker = ? AND blocked = ?) OR (blocker = ? AND blocked = ?)", [me, to, to, me]);
    if (!blocked) await db.run("INSERT INTO notifications (user_id, text, link, created_at) VALUES (?,?,?,?)", [to, text, link, Date.now()]);
    res.json({ success: true });
  }));
  const places = db.run("CREATE TABLE IF NOT EXISTS user_places (email TEXT PRIMARY KEY, place TEXT NOT NULL)");
  places.catch((e) => console.error("places table", e.message));
  app.get("/api/place/:handle", route(async (req, res) => {
    await places; const e = await findUser(req.params.handle);
    const r = e && await db.get("SELECT place FROM user_places WHERE email = ?", [e]);
    res.json({ success: true, place: r ? r.place : "" });
  }));
  app.post("/api/place", requireAuth, route(async (req, res, me) => {
    await places; const place = String((req.body || {}).place || "").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 60);
    await db.run("INSERT INTO user_places (email, place) VALUES (?,?) ON CONFLICT (email) DO UPDATE SET place = EXCLUDED.place", [me, place]);
    res.json({ success: true, place });
  }));
  app.post("/api/groups/:id/leave", requireAuth, route(async (req, res, me, id) => {
    await db.run("DELETE FROM chat_group_members WHERE group_id = ? AND email = ?", [id, me]);
    res.json({ success: true });
  }));
  app.get("/api/groups/:id/messages", requireAuth, route(async (req, res, me, id) => {
    if (!(await member(id, me))) return no(res, 403, "You are not in this group.");
    const rows = await db.all("SELECT sender, body, created_at FROM chat_group_messages WHERE group_id = ? ORDER BY id DESC LIMIT 100", [id]);
    await users.warm([...new Set(rows.map((r) => r.sender))]);
    res.json({ success: true, messages: rows.reverse().map((r) => ({ from: name(r.sender), mine: r.sender === me, body: r.body, ts: Number(r.created_at) })) });
  }));
  app.post("/api/groups/:id/messages", requireAuth, route(async (req, res, me, id) => {
    if (!(await member(id, me))) return no(res, 403, "You are not in this group.");
    const body = String((req.body || {}).body || "").trim().slice(0, 1000);
    if (!body) return no(res, 400, "Write a message.");
    const n = await db.get("SELECT COUNT(*) AS n FROM chat_group_messages WHERE sender = ? AND created_at > ?", [me, Date.now() - 60000]);
    if (Number(n.n) >= 30) return no(res, 429, "You are sending too fast.");
    // same price as a one-to-one message, paid once by the sender; the charge and the message are saved together
    const cost = wallet.RATES.message;
    const out = await db.tx(async (t) => {
      const ch = await wallet.charge({ email: me, amount: cost, kind: "message", ref: "grp:" + require("crypto").randomUUID(), memo: "Group message" }, t);
      if (!ch.ok) return ch;
      await t.run("INSERT INTO chat_group_messages (group_id, sender, body, created_at) VALUES (?,?,?,?)", [id, me, body, Date.now()]);
      return ch;
    });
    if (!out.ok) return no(res, 402, "Not enough money in your Vico Wallet. A group message costs ₦" + cost + ".");
    res.json({ success: true });
  }));
};
