"use strict";
/* =====================================================================
   Vico Pay Live - AUTOMATIC ADVERT PUBLISHING
   As soon as an advert is verified (the admin approves the person's ID, or an organisation is verified) the SITE publishes it,
   nobody at Vico has to do it by hand:
     * Marketplace   -> a product page (market_listings + gallery pictures), buyers contact the advertiser directly
     * Short Videos  -> the promotional video goes into the video feed, linked to the product page
     * Live rooms    -> a "Sponsored" card that rotates inside live rooms (served by GET /api/ads/live-slot, shown by vico-live-ads.js)
     * TikTok        -> outside Vico, still arranged by the Vico team (the status page says so)
   A rejected ID is never published. Everything is idempotent: running it twice never creates a second listing.
   It runs (1) immediately when the admin approves, (2) when the advertiser opens the "publishing" page, (3) every 20 seconds as a safety net,
   so an advert that was verified before this feature existed is published on the next start-up.
   New table only: ad_job_published. See ad-publishing.html (the progress page the advertiser sees).
   ===================================================================== */
const now = () => Date.now();
const DAY = 86400000, KEEP_DAYS = 60, MARKET_IMG_MAX = 420000, THUMB_MAX = 150000;
const ORG_TIERS = ["big-business", "company", "national"];
const MARKET_CATEGORIES = ["Electronics", "Fashion", "Home & Living", "Beauty", "Sports", "Health", "Books", "Food & Beverage", "Vehicles", "Services", "Other"];
const CAT_WORDS = [
  ["Electronics", /phone|laptop|computer|tv|television|speaker|camera|gadget|electronic|charger|earphone|headphone|solar|inverter|generator|printer|tablet/i],
  ["Fashion", /cloth|fashion|shoe|sneaker|bag|wear|dress|shirt|jean|ankara|fabric|wig|jewel|watch|cap|sandal|suit|lace/i],
  ["Beauty", /beauty|cosmetic|makeup|skin|hair|perfume|nail|lotion|cream|spa|salon/i],
  ["Health", /health|herbal|supplement|medical|pharmacy|drug|fitness|vitamin|clinic/i],
  ["Food & Beverage", /food|drink|snack|cake|bake|restaurant|catering|juice|water|chop|grill|rice|meat|fruit|provision/i],
  ["Home & Living", /furniture|home|house|kitchen|bed|sofa|curtain|decor|tile|paint|bathroom|fan|cooker|fridge|mattress/i],
  ["Vehicles", /car\b|cars\b|vehicle|bike|motor|tyre|tire|truck|spare part|auto/i],
  ["Books", /book|stationery|school|education|course|training|tutor/i],
  ["Sports", /sport|football|gym|boot|jersey|ball\b/i],
  ["Services", /service|repair|install|consult|design|photograph|delivery|cleaning|agency|software|web|logistic|transport|plumb|electrician|event/i]
];
function guessCategory(t) { for (const [c, re] of CAT_WORDS) if (re.test(t)) return c; return "Other"; }
function parsePrice(t) {
  const found = []; const re = /(?:₦|\bngn\b|\bn\b)\s?([0-9][0-9,]*(?:\.[0-9]+)?)\s?(k|m)?|([0-9][0-9,]*)\s?(k)?\s?naira/gi; let m;
  while ((m = re.exec(String(t || "")))) { let n = Number(String(m[1] || m[3]).replace(/,/g, "")); const u = String(m[2] || m[4] || "").toLowerCase(); if (u === "k") n *= 1e3; if (u === "m") n *= 1e6; if (n >= 50 && n <= 1e9) found.push(Math.round(n)); }
  return found.length ? Math.min.apply(null, found) : 0;
}
function mp4Seconds(buf) {   // read the length of an MP4 / MOV from its "mvhd" header, so the video shows its real duration
  try {
    for (const part of [buf.slice(0, Math.min(buf.length, 2097152)), buf.slice(Math.max(0, buf.length - 2097152))]) {
      const i = part.indexOf("mvhd"); if (i < 0 || i + 36 > part.length) continue;
      const v = part[i + 4]; let ts, du;
      if (v === 1) { ts = part.readUInt32BE(i + 24); du = Number(part.readBigUInt64BE(i + 28)); } else { ts = part.readUInt32BE(i + 16); du = part.readUInt32BE(i + 20); }
      if (ts > 0 && du > 0) return Math.max(1, Math.min(90, Math.round(du / ts)));
    }
  } catch (_) { /* fall through */ }
  return 0;
}
let sharp = null; try { sharp = require("sharp"); } catch (_) { sharp = null; }   // optional: shrinks big pictures so they fit the marketplace

module.exports = function makePublisher({ app, db, requireAuth, notify, audit }) {
  const bad = (res, code, msg) => res.status(code).json({ success: false, message: msg });
  let schemaP = null;
  const ensure = () => schemaP || (schemaP = (async () => {
    await db.run("CREATE TABLE IF NOT EXISTS ad_job_published (order_id BIGINT NOT NULL, place TEXT NOT NULL, status TEXT NOT NULL, ref_id BIGINT, detail TEXT, attempts INTEGER NOT NULL DEFAULT 0, expires_at BIGINT, created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL, PRIMARY KEY (order_id, place))");
    await db.run("CREATE INDEX IF NOT EXISTS idx_ad_job_published_live ON ad_job_published(place, status, expires_at)");
  })().catch((e) => { schemaP = null; throw e; }));

  async function companyTable() { try { const t = await db.get("SELECT to_regclass('company_verification_applications') AS name"); return !!(t && t.name); } catch (_) { return false; } }
  // is this advert verified? (individuals: the admin approved the ID. organisations: the company application is verified)
  async function verifiedInfo(order) {
    if (ORG_TIERS.includes(order.tier)) {
      if (!(await companyTable())) return { verified: false, why: "review" };
      const c = await db.get("SELECT status, admin_note FROM company_verification_applications WHERE order_id = ?", [order.id]);
      if (c && c.status === "verified") return { verified: true };
      return { verified: false, why: c ? (["rejected", "suspended"].includes(c.status) ? "rejected" : "review") : "identity", reason: c ? c.admin_note || "" : "" };
    }
    const i = await db.get("SELECT status, reason FROM ad_job_identity WHERE order_id = ?", [order.id]);
    if (i && i.status === "approved") return { verified: true };
    return { verified: false, why: i ? (i.status === "rejected" ? "rejected" : "review") : "identity", reason: i ? i.reason || "" : "" };
  }
  async function claim(orderId, place) {   // true only for the one run that should build this destination
    const t = now();
    const r = await db.get("INSERT INTO ad_job_published (order_id, place, status, attempts, created_at, updated_at) VALUES (?,?, 'working', 1, ?, ?) ON CONFLICT (order_id, place) DO UPDATE SET status = 'working', attempts = ad_job_published.attempts + 1, updated_at = EXCLUDED.updated_at WHERE ad_job_published.status = 'failed' AND ad_job_published.attempts < 5 RETURNING status", [orderId, place, t, t]);
    return !!r;
  }
  const finish = (orderId, place, status, refId, detail, expires) => db.run("UPDATE ad_job_published SET status = ?, ref_id = ?, detail = ?, expires_at = ?, updated_at = ? WHERE order_id = ? AND place = ?", [status, refId || null, String(detail || "").slice(0, 400), expires || null, now(), orderId, place]);
  const fail = (orderId, place, e) => { console.error("AD PUBLISH", place, "order", orderId, e && e.message); return finish(orderId, place, "failed", null, "Will retry automatically."); };

  async function shrink(buf, mime, maxW, q, maxChars) {
    const asUrl = (b, m) => "data:" + m + ";base64," + b.toString("base64");
    if (sharp) { try { const out = await sharp(buf).rotate().resize({ width: maxW, withoutEnlargement: true }).jpeg({ quality: q }).toBuffer(); const u = asUrl(out, "image/jpeg"); if (u.length <= maxChars) return u; } catch (_) { /* try as is */ } }
    if (/^image\/(jpeg|png|webp)$/.test(mime)) { const u = asUrl(buf, mime); if (u.length <= maxChars) return u; }
    return null;
  }

  async function doMarketplace(o, p, product) {
    const orderId = o.id;
    const imgs = []; for (const m of product) { const r = await db.get("SELECT data, mime FROM ad_job_media WHERE id = ?", [m.id]); if (!r) continue; const u = await shrink(r.data, r.mime, 1100, 78, MARKET_IMG_MAX); if (u) imgs.push(u); if (imgs.length >= 5) break; }
    if (!imgs.length && p.logo && /^data:image\/(jpeg|png|webp);base64,/.test(p.logo) && p.logo.length <= MARKET_IMG_MAX) imgs.push(p.logo);
    let title = String(p.business_name || "").trim().slice(0, 80); if (title.length < 3) title = (title + " shop").trim();
    const prod = String(p.products || "").trim(), text = prod + " " + String(p.description || "");
    const desc = (String(p.description || "").trim() + (prod ? "\n\nProducts / services: " + prod : "") + "\n\nCall or chat the advertiser: " + p.phone).slice(0, 1000);
    const phone = String(p.phone || "").replace(/[^0-9+ ]/g, "").trim(), t = now();
    const r = await db.get("INSERT INTO market_listings (seller, title, description, price_ngn, category, location, image, status, created_at, updated_at, sale_mode, contact_mode, contact_number, call_enabled, keep_until) VALUES (?,?,?,?,?,?,?, 'active', ?, ?, 'direct', 'phone', ?, 1, ?) RETURNING id",
      [o.user_email, title, desc, parsePrice(text), guessCategory(text), [p.city, p.country].filter(Boolean).join(", ").slice(0, 60), imgs[0] || null, t, t, phone, t + KEEP_DAYS * DAY]);
    const lid = Number(r.id);
    for (let i = 1; i < Math.min(imgs.length, 5); i++) await db.run("INSERT INTO market_images (listing_id, data, pos, created_at) VALUES (?,?,?,?)", [lid, imgs[i], i - 1, t]);
    await finish(orderId, "marketplace", "done", lid, imgs.length + " picture(s)", t + KEEP_DAYS * DAY);
    return lid;
  }
  async function doVideo(o, p, vmeta, listingId, firstImgUrlP) {
    const r = await db.get("SELECT data, mime, size FROM ad_job_media WHERE id = ?", [vmeta.id]); if (!r) throw new Error("video missing");
    const secs = mp4Seconds(r.data) || 30; let title = (String(p.business_name || "").trim() + (p.products ? ": " + String(p.products).trim() : "")).slice(0, 80); if (title.length < 3) title = "Advert video";
    const thumb = await firstImgUrlP();
    const v = await db.get("INSERT INTO videos (owner, title, hashtags, category, duration_s, thumb, mime, size, data, status, listing_id, ad_campaign_id, created_at) VALUES (?,?,?,?,?,?,?,?,?, 'active', ?, NULL, ?) RETURNING id",
      [o.user_email, title, "advert " + String(p.business_name || "").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24), "Shopping", secs, thumb || null, r.mime, r.size, r.data, listingId || null, now()]);
    await finish(o.id, "video", "done", Number(v.id), secs + " seconds");
    return Number(v.id);
  }

  const inflight = new Map();
  function publishOrder(orderId) {
    orderId = Math.floor(Number(orderId)); if (!Number.isFinite(orderId)) return Promise.resolve(null);
    if (inflight.has(orderId)) return inflight.get(orderId);
    const run = (async () => {
      await ensure();
      const o = await db.get("SELECT id, user_email, tier, job FROM ad_job_orders WHERE id = ? AND status NOT IN ('cancelled', 'pending_payment')", [orderId]); if (!o) return null;
      if (!(await verifiedInfo(o)).verified) return null;
      const p = await db.get("SELECT business_name, description, phone, city, country, products, placements, logo FROM ad_job_profiles WHERE order_id = ? AND complete = 1", [orderId]); if (!p) return null;
      const media = await db.all("SELECT id, kind FROM ad_job_media WHERE order_id = ? ORDER BY id", [orderId]);
      const product = media.filter((m) => m.kind === "product"), video = media.find((m) => m.kind === "video");
      let listingId = null, videoId = null;
      const have = async (place) => db.get("SELECT status, ref_id FROM ad_job_published WHERE order_id = ? AND place = ?", [orderId, place]);

      if (await claim(orderId, "marketplace")) { try { listingId = await doMarketplace(o, p, product); } catch (e) { await fail(orderId, "marketplace", e); } }
      else { const x = await have("marketplace"); if (x && x.status === "done") listingId = Number(x.ref_id); }

      if (video) {
        if (await claim(orderId, "video")) {
          try { videoId = await doVideo(o, p, video, listingId, async () => { for (const m of product) { const r = await db.get("SELECT data, mime FROM ad_job_media WHERE id = ?", [m.id]); const u = r && await shrink(r.data, r.mime, 480, 72, THUMB_MAX); if (u) return u; } return ""; }); }
          catch (e) { await fail(orderId, "video", e); }
        } else { const x = await have("video"); if (x && x.status === "done") videoId = Number(x.ref_id); }
      } else if (await claim(orderId, "video")) await finish(orderId, "video", "skipped", null, "No promotional video was uploaded.");

      if (await claim(orderId, "live")) { try { await finish(orderId, "live", "done", listingId || videoId, "Rotating in live rooms", now() + KEEP_DAYS * DAY); } catch (e) { await fail(orderId, "live", e); } }
      if (String(p.placements || "").split("|").includes("TikTok") && await claim(orderId, "tiktok")) await finish(orderId, "tiktok", "manual", null, "TikTok is outside Vico. The Vico team arranges it with you.");

      const rows = await db.all("SELECT place, status FROM ad_job_published WHERE order_id = ?", [orderId]);
      if (rows.length && rows.every((r) => ["done", "skipped", "manual"].includes(r.status))) {
        const first = await db.get("INSERT INTO ad_job_published (order_id, place, status, attempts, created_at, updated_at) VALUES (?, 'notified', 'done', 0, ?, ?) ON CONFLICT DO NOTHING RETURNING order_id", [orderId, now(), now()]);
        if (first) { await notify(o.user_email, "Your advert is now live in the Vico Marketplace" + (videoId ? ", Short Videos" : "") + " and live rooms.", "ad-publishing.html"); await audit(orderId, "system", "published", "listing " + listingId + " video " + videoId); }
      }
      return { listingId, videoId };
    })().catch((e) => { console.error("AD PUBLISH order", orderId, e); return null; }).finally(() => inflight.delete(orderId));
    inflight.set(orderId, run); return run;
  }

  // every verified order that is not fully published yet
  async function sweep() {
    try {
      await ensure(); const hasCo = await companyTable();
      const rows = await db.all(`SELECT o.id FROM ad_job_orders o WHERE o.status NOT IN ('cancelled','pending_payment')
        AND (NOT EXISTS (SELECT 1 FROM ad_job_published p WHERE p.order_id = o.id AND p.place = 'marketplace')
             OR EXISTS (SELECT 1 FROM ad_job_published p WHERE p.order_id = o.id AND p.status = 'failed' AND p.attempts < 5 AND p.updated_at < ?))
        AND ((o.tier NOT IN ('big-business','company','national') AND EXISTS (SELECT 1 FROM ad_job_identity i WHERE i.order_id = o.id AND i.status = 'approved'))
             ${hasCo ? "OR (o.tier IN ('big-business','company','national') AND EXISTS (SELECT 1 FROM company_verification_applications c WHERE c.order_id = o.id AND c.status = 'verified'))" : ""})
        ORDER BY o.id LIMIT 20`, [now() - 30000]);
      for (const r of rows) await publishOrder(r.id);
    } catch (e) { console.error("AD PUBLISH sweep", e && e.message); }
  }
  function start() { setTimeout(sweep, 4000).unref(); setInterval(sweep, 20000).unref(); }

  const LABELS = { marketplace: "Marketplace product page", video: "Short video feed", live: "Live rooms", tiktok: "TikTok (arranged by the Vico team)" };
  async function statusOf(order) {
    await ensure(); const info = await verifiedInfo(order);
    const prof = await db.get("SELECT complete, placements FROM ad_job_profiles WHERE order_id = ?", [order.id]);
    if (!prof || !Number(prof.complete)) return { state: "not_ready", steps: [] };
    if (!info.verified) return { state: info.why === "rejected" ? "rejected" : info.why === "identity" ? "need_id" : "waiting_review", reason: info.reason || "", steps: [] };
    let rows = await db.all("SELECT place, status, ref_id AS \"refId\", detail FROM ad_job_published WHERE order_id = ? AND place <> 'notified'", [order.id]);
    if (!rows.length) { await publishOrder(order.id); rows = await db.all("SELECT place, status, ref_id AS \"refId\", detail FROM ad_job_published WHERE order_id = ? AND place <> 'notified'", [order.id]); }
    const by = {}; rows.forEach((r) => { by[r.place] = r; });
    const wanted = ["marketplace", "video", "live"].concat(by.tiktok ? ["tiktok"] : []);
    const steps = wanted.map((k) => { const r = by[k]; const st = !r ? "pending" : r.status === "working" ? "working" : r.status === "failed" ? "retrying" : r.status; return { key: k, label: LABELS[k], state: st, detail: r ? r.detail || "" : "", url: r && r.status === "done" ? (k === "marketplace" ? "vico-product.html?id=" + r.refId : k === "video" ? "vico-videos.html?v=" + r.refId : "") : "" }; });
    const done = steps.every((s) => ["done", "skipped", "manual"].includes(s.state));
    return { state: done ? "live" : "publishing", steps };
  }

  app.get("/api/ads/orders/:id/publish-status", requireAuth, async (req, res) => {
    try { const id = Math.floor(Number(req.params.id)); const o = Number.isFinite(id) && await db.get("SELECT id, tier, user_email FROM ad_job_orders WHERE id = ? AND user_email = ? AND status <> 'cancelled'", [id, req.userEmail]);
      if (!o) return bad(res, 404, "Advert not found."); res.json({ success: true, ...(await statusOf(o)) });
    } catch (e) { console.error(e); bad(res, 500, "Could not check your advert."); } });

  // live rooms: a few adverts to show as "Sponsored" cards (public; only adverts that are really published and not expired)
  app.get("/api/ads/live-slot", async (req, res) => {
    try { await ensure();
      const rows = await db.all(`SELECT p.order_id AS id, pr.business_name AS name, pr.description AS text, pr.phone,
          (SELECT m.ref_id FROM ad_job_published m WHERE m.order_id = p.order_id AND m.place = 'marketplace' AND m.status = 'done') AS "listingId",
          (SELECT v.ref_id FROM ad_job_published v WHERE v.order_id = p.order_id AND v.place = 'video' AND v.status = 'done') AS "videoId"
        FROM ad_job_published p JOIN ad_job_profiles pr ON pr.order_id = p.order_id WHERE p.place = 'live' AND p.status = 'done' AND p.expires_at > ? ORDER BY random() LIMIT 6`, [now()]);
      res.set("Cache-Control", "public, max-age=30");
      res.json({ success: true, ads: rows.map((r) => ({ id: Number(r.id), name: r.name, text: String(r.text || "").slice(0, 110), phone: r.phone, listingId: r.listingId ? Number(r.listingId) : null, videoId: r.videoId ? Number(r.videoId) : null, imageUrl: "/api/ads/live-slot/" + r.id + "/image" })) });
    } catch (e) { res.json({ success: true, ads: [] }); } });
  app.get("/api/ads/live-slot/:id/image", async (req, res) => {
    try { await ensure(); const id = Math.floor(Number(req.params.id));
      const ok = Number.isFinite(id) && await db.get("SELECT 1 AS x FROM ad_job_published WHERE order_id = ? AND place = 'live' AND status = 'done' AND expires_at > ?", [id, now()]); if (!ok) return res.sendStatus(404);
      const m = await db.get("SELECT data, mime FROM ad_job_media WHERE order_id = ? AND kind = 'product' ORDER BY id LIMIT 1", [id]);
      if (m) return res.set({ "Content-Type": m.mime, "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" }).send(m.data);
      const pr = await db.get("SELECT logo FROM ad_job_profiles WHERE order_id = ?", [id]); const g = pr && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(pr.logo || "");
      if (!g) return res.sendStatus(404); res.set({ "Content-Type": g[1], "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" }).send(Buffer.from(g[2], "base64"));
    } catch (e) { res.sendStatus(500); } });

  return { publishOrder, sweep, start, statusOf };
};
Object.assign(module.exports, { guessCategory, parsePrice, mp4Seconds });
