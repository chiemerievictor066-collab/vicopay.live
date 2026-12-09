/* VicoPay ringtone + matching deep vibration. Used by the incoming-call screens.
   The ringtone is 8 seconds: two bursts (0-2.0 s and 2.3-4.5 s), then a quiet gap, and it repeats.
   The vibration below is the same rhythm, so the phone buzzes with the pulses you hear.
   People can switch sound or vibration off in call-settings.html (saved on their phone).
   WHY IT WAS SILENT: phones and browsers refuse to play sound on a page until the person has touched that page once.
   A call arrives without a touch, so only the vibration worked. Now ONE audio element is prepared and "unlocked" by the first touch
   anywhere on any VicoPay page, and the call screen reuses it, so the ringtone plays as soon as a call comes in.
   If no touch has happened yet (for example the page was just opened from a notification), the screen says "tap to hear the ringtone"
   and the ringtone starts at the very first touch. */
(function () {
  "use strict";
  if (window.VicoRing) return;
  var PATTERN = [450, 60, 450, 60, 450, 60, 450, 360, 480, 60, 480, 60, 480, 60, 480, 3560];   // adds up to 8000 ms = one ringtone cycle
  var CYCLE = 8000, SRC = ["/vicopay-ringtone.mp3", "/vicopay-ringtone.ogg", "/vicopay-ringtone.wav"];
  var el = null, srcIx = 0, vibT = null, on = false, unlocked = false, pending = false;
  function pref(k) { try { return localStorage.getItem(k) !== "off"; } catch (e) { return true; } }
  function buzz() { try { if (navigator.vibrate && pref("vicoCallVibrate")) navigator.vibrate(PATTERN); } catch (e) { } }
  function make() {
    if (el) return el;
    el = new Audio(); el.preload = "auto"; el.loop = true; el.volume = 1; el.setAttribute("playsinline", "");
    el.addEventListener("error", function () { if (srcIx < SRC.length - 1) { srcIx++; el.src = SRC[srcIx]; el.load(); if (on) tryPlay(); } });
    el.src = SRC[0]; try { el.load(); } catch (e) { }
    return el;
  }
  function tryPlay() {
    var a = make(); a.muted = false;
    var p; try { p = a.play(); } catch (e) { p = null; }
    if (p && p.then) p.then(function () { pending = false; }).catch(function () {
      if (!on) return; pending = true;
      try { window.dispatchEvent(new CustomEvent("vicoringblocked")); } catch (e) { }
    });
  }
  // The first touch anywhere unlocks sound for the rest of the visit (and starts the ringtone if a call is already waiting).
  function unlock() {
    if (unlocked) return;
    var a = make();
    if (on) { unlocked = true; clean(); tryPlay(); return; }
    a.muted = true;
    var p; try { p = a.play(); } catch (e) { p = null; }
    if (p && p.then) p.then(function () { a.pause(); a.currentTime = 0; a.muted = false; unlocked = true; clean(); if (on) tryPlay(); }).catch(function () { a.muted = false; });
  }
  var EV = ["pointerdown", "touchstart", "mousedown", "keydown", "click"];
  function clean() { EV.forEach(function (n) { document.removeEventListener(n, unlock, true); }); }
  EV.forEach(function (n) { document.addEventListener(n, unlock, true); });
  if (document.readyState !== "loading") make(); else document.addEventListener("DOMContentLoaded", make);

  function start() {
    stop(); on = true;
    if (pref("vicoCallSound")) tryPlay();
    buzz(); vibT = setInterval(buzz, CYCLE);
  }
  function stop() {
    on = false; pending = false;
    try { if (el) { el.pause(); el.currentTime = 0; } } catch (e) { }
    clearInterval(vibT); vibT = null; try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) { }
  }
  // a 3-second try-out for the settings page (the tap on the button itself unlocks sound)
  function preview() {
    stop(); var a = new Audio(SRC[0]); a.volume = 1;
    a.addEventListener("error", function () { a.src = SRC[2]; a.play().catch(function () { }); });
    a.play().catch(function () { });
    setTimeout(function () { try { a.pause(); } catch (e) { } }, 3200);
    if (navigator.vibrate) try { navigator.vibrate(PATTERN.slice(0, 8)); } catch (e) { }
  }
  window.VicoRing = { start: start, stop: stop, preview: preview, pattern: PATTERN.slice(), pref: pref };
})();
