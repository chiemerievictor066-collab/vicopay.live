/* VicoPay Live - "Continue with Google" button (join-now.html and signup.html).
   The server tells the page the Google client ID (GOOGLE_CLIENT_ID in .env). If it is not set, the Google button simply stays hidden.
   After Google signs the person in, the server checks the token with Google, creates the account the first time,
   and says whether the welcome questions were already answered. */
(function () {
  "use strict";
  function where(data) {
    // new account (or questions not answered yet) -> the welcome questions; returning account -> straight to the home page
    var dest = (data && data.onboarded) ? ((window.VicoAuth && VicoAuth.nextUrl) ? VicoAuth.nextUrl("home.html") : "home.html") : "welcome-page.html";
    try { sessionStorage.setItem("vicoAfterAuth", dest); } catch (e) { /* private mode */ }
    if (data && data.user && !data.user.username) return "choose-username.html?next=" + encodeURIComponent(dest);
    return dest;
  }
  window.VicoGoogle = {
    start: function (o) {
      var wrap = document.getElementById(o.wrapId), divider = o.dividerId && document.getElementById(o.dividerId);
      if (!wrap) return;
      fetch("/api/auth/google-config", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (cfg) {
        if (!cfg || !cfg.clientId) return;
        var s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.defer = true;
        s.onload = function () {
          if (!window.google || !google.accounts || !google.accounts.id) return;
          google.accounts.id.initialize({
            client_id: cfg.clientId, ux_mode: "popup", auto_select: false, cancel_on_tap_outside: true,
            callback: function (resp) {
              if (o.onBusy) o.onBusy(true);
              var ref = ""; try { ref = localStorage.getItem("vicoRef") || ""; } catch (e) { /* private mode */ }
              fetch("/api/auth/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential: resp.credential, referralCode: ref }) })
                .then(function (r) { return r.json(); })
                .then(function (data) {
                  if (!data || !data.success) throw new Error((data && data.message) || "Google sign-in failed. Please try again.");
                  try { localStorage.removeItem("vicoRef"); } catch (e) { /* ignore */ }
                  VicoAuth.setSession(data.token, data.user, true);
                  if (o.onDone) o.onDone(data);
                  setTimeout(function () { location.href = where(data); }, 400);
                })
                .catch(function (e) { if (o.onBusy) o.onBusy(false); if (o.onError) o.onError(e.message || "Google sign-in failed. Please try again."); });
            }
          });
          wrap.style.display = "flex"; if (divider) divider.style.display = "flex";
          google.accounts.id.renderButton(wrap, { type: "standard", theme: "filled_blue", size: "large", text: "continue_with", shape: "pill", logo_alignment: "left", width: Math.max(220, Math.min(360, wrap.parentNode.clientWidth || 320)) });
        };
        document.head.appendChild(s);
      }).catch(function () { /* no Google button: email sign-in still works */ });
    },
    where: where
  };
})();
