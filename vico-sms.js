// Real SMS and email codes through your Vico SMS service, using a Vico token (VICO_TOKEN = vt_test_... or vt_live_...).
// Server only: the token never reaches a browser.
const token = (env) => String((env || process.env).VICO_TOKEN || "").trim().replace(/^["']|["']$/g, "");
const base = (env) => {
  const u = String((env || process.env).VICO_OTP_URL || "").trim().replace(/\/+$/, "").replace(/\/(v1\/otp|v1|api)$/i, "");
  return /^https?:\/\//i.test(u) ? u : "";
};
const ready = (env) => !!(token(env) && base(env));
const isLive = (env) => ready(env) && token(env).startsWith("vt_live_");

async function call(path, data, env, axios) {
  return (axios || require("axios")).post(base(env) + "/v1/otp/" + path, data, {
    headers: { "Content-Type": "application/json", "X-Vico-Token": token(env) }, timeout: 45000, validateStatus: () => true });
}

// channel "sms" (to = digits with country code) or "email". Returns { requestId } or throws an Error with .status and .userMessage.
async function send({ channel, to, country, env, axios }) {
  const fail = (status, userMessage) => { const e = new Error(userMessage); e.status = status; e.userMessage = userMessage; return e; };
  let r;
  try { r = await call("send", { channel, to, country, brand: (env || process.env).VICO_OTP_BRAND || "VicoPay" }, env, axios); }
  catch (e) { console.error("VICO TOKEN network error:", e.message); throw fail(502, "We could not reach the code service. Please try again."); }
  const d = r.data || {};
  if (r.status === 200 && d.requestId) {
    if (d.simulated) console.log("VICO TEST CODE (nothing was really sent) for " + to + ": " + d.testCode);
    return { requestId: d.requestId };
  }
  console.error("VICO TOKEN send refused:", r.status, JSON.stringify(d).slice(0, 300));
  if (r.status === 403 && /test token/i.test(d.error || "")) throw fail(403, d.error);
  if (r.status === 429) throw fail(429, "Too many codes were requested. Please try again later.");
  throw fail(503, "The code service is not available right now. Please try again later.");
}

async function verify({ requestId, code, env, axios }) {
  const r = await call("verify", { requestId, code }, env, axios);
  if (r.status === 200 && r.data && r.data.verified) return { verified: true };
  if (r.status === 401 || r.status >= 500) throw new Error("verify unavailable");
  return { verified: false, status: r.status, error: (r.data && r.data.error) || "That code is not correct.", attemptsRemaining: r.data && r.data.attemptsRemaining };
}
module.exports = { ready, isLive, send, verify };
