/* Pictures: any signed-in person can share a photo; everyone can view. */
module.exports = function ({ app, db, requireAuth }) {
  const ready = db.run("CREATE TABLE IF NOT EXISTS photos (id SERIAL PRIMARY KEY, owner TEXT NOT NULL, data TEXT NOT NULL, created_at BIGINT NOT NULL)");
  ready.catch((e) => console.error("photos table", e.message));
  const fail = (res, e) => { console.error(e); res.status(500).json({ success: false, message: "Please try again." }); };
  app.get("/api/photos", async (req, res) => {
    try { await ready; const rows = await db.all("SELECT id FROM photos ORDER BY id DESC LIMIT 60", []); res.json({ success: true, ids: rows.map((r) => Number(r.id)) }); } catch (e) { fail(res, e); }
  });
  app.get("/api/photos/:id/file", async (req, res) => {
    try { await ready; const r = await db.get("SELECT data FROM photos WHERE id = ?", [Math.floor(Number(req.params.id)) || 0]); const m = r && /^data:(image\/jpeg);base64,(.+)$/.exec(r.data);
      if (!m) return res.sendStatus(404); res.set({ "Content-Type": m[1], "X-Content-Type-Options": "nosniff" }).send(Buffer.from(m[2], "base64")); } catch (e) { fail(res, e); }
  });
  app.post("/api/photos", requireAuth, async (req, res) => {
    try { await ready; const d = String((req.body || {}).data || "");
      if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d) || d.length > 3000000) return res.status(400).json({ success: false, message: "Choose a smaller picture." });
      const n = await db.get("SELECT COUNT(*) AS n FROM photos WHERE owner = ? AND created_at > ?", [req.userEmail, Date.now() - 86400000]);
      if (Number(n.n) >= 20) return res.status(429).json({ success: false, message: "You can post 20 pictures a day." });
      await db.run("INSERT INTO photos (owner, data, created_at) VALUES (?,?,?)", [req.userEmail, d, Date.now()]); res.json({ success: true });
    } catch (e) { fail(res, e); }
  });
};
