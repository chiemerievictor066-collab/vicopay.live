// =====================================================
// Vico OTP client - sends and checks phone-verification codes through YOUR Vico Internet Messaging service (hosted on Oracle).
// =====================================================
// VicoPay is a customer of Vico: it calls Vico from the SERVER only, so the API key never reaches a browser.
//   VICO_OTP_URL         https://otp.yourdomain.com   (must be https in production)
//   VICO_OTP_PROJECT_ID  vp_...   (from the Vico dashboard)
//   VICO_OTP_API_KEY     vico_... (from the Vico dashboard)
//   VICO_OTP_BRAND       VicoPay  (name shown in the notification)
// Vico must use the SAME VAPID key pair as VicoPay (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY), because the browser subscription
// VicoPay already stores was created with that key.
// The code is made, sent, expired (5 min), limited (5 tries) and single-use inside Vico. VicoPay never sees the code.
const base = (env) => {
  const u = String((env || process.env).VICO_OTP_URL || "").trim().replace(/\/+$/, "").replace(/\/(v1\/otp|v1|api)$/i, "");  // accept the dashboard's "OTP URL" too
  if (!/^https?:\/\//i.test(u)) return "";
  if ((env || process.env).NODE_ENV === "production" && !/^https:\/\//i.test(u)) return "";
  return u;
};
const projectId = (env) => String((env || process.env).VICO_OTP_PROJECT_ID || "").trim();
const apiKey = (env) => String((env || process.env).VICO_OTP_API_KEY || "").trim();
const ready = (env) => !!(base(env) && projectId(env) && apiKey(env));

const fail = (status, userMessage, extra) => { const e = new Error(userMessage); e.status = status; e.userMessage = userMessage; e.extra = extra; return e; };
const headers = (env) => ({ "Content-Type": "application/json", "X-Vico-API-Key": apiKey(env) });
const post = (axios, env, path, data) =>
  (axios || require("axios")).post(base(env) + path, data, { headers: headers(env), timeout: 10000, validateStatus: () => true });

// devices = rows { endpoint, p256dh, auth }, newest first. Sends ONE code to the newest working device.
async function sendCode({ devices, country, axios, env }) {
  env = env || process.env;
  if (!ready(env)) throw fail(503, "Phone verification is not switched on yet.", { notConfigured: true });
  let lastDelivery = false;
  for (const d of (devices || []).slice(0, 3)) {
    let sub, otp;
    try {
      sub = await post(axios, env, "/api/push/subscribe", { projectId: projectId(env), subscription: { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } } });
      if (sub.status === 401 || sub.status === 404 || !sub.data || !sub.data.subscriptionId) {
        console.error("VICO OTP subscribe refused:", sub.status, JSON.stringify(sub.data || {}).slice(0, 200));
        throw fail(503, "The code service is not set up correctly. Please try again later.");
      }
      otp = await post(axios, env, "/api/otp/request", { subscriptionId: sub.data.subscriptionId, purpose: "phone verification", brand: env.VICO_OTP_BRAND || "VicoPay", country: country || "NG" });
    } catch (e) {
      if (e.userMessage) throw e;
      console.error("VICO OTP network error:", e.message);
      throw fail(502, "We could not reach the code service. Please try again in a moment.");
    }
    if (otp.status === 200 && otp.data && otp.data.requestId) return { requestId: otp.data.requestId, subscriptionId: sub.data.subscriptionId };
    if (otp.status === 429) throw fail(429, "Too many codes were requested. Please wait a few minutes and try again.");
    if (otp.status === 401 || otp.status === 402 || otp.status === 503) {
      console.error("VICO OTP request refused:", otp.status, JSON.stringify(otp.data || {}).slice(0, 200));
      throw fail(503, "The code service is not available right now. Please try again later.");
    }
    lastDelivery = true;   // 404 / 502: this browser is gone or offline, try the next one
  }
  throw fail(lastDelivery ? 502 : 409, lastDelivery ? "We could not reach this browser. Open VicoPay again, allow notifications, and retry." : "Allow notifications on this browser first.", { noPushDevice: !lastDelivery });
}

// Returns { verified: true } or { verified: false, status, error, attemptsRemaining }. Throws only when Vico cannot be reached.
async function verifyCode({ requestId, code, axios, env }) {
  env = env || process.env;
  if (!ready(env) || !requestId) return { verified: false, status: 404, error: "Request a new code." };
  const r = await post(axios, env, "/api/otp/verify", { requestId, code });
  if (r.status === 200 && r.data && r.data.verified) return { verified: true };
  if (r.status === 401 || r.status >= 500) { console.error("VICO OTP verify failed:", r.status); throw new Error("verify unavailable"); }
  return { verified: false, status: r.status, error: (r.data && r.data.error) || "That code is not correct.", attemptsRemaining: r.data && r.data.attemptsRemaining };
}

module.exports = { ready, sendCode, verifyCode };
