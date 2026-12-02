/* VicoPay ringtone + matching deep vibration. Used by the incoming-call screens.
   The ringtone is 8 seconds: two bursts (0-2.0 s and 2.3-4.5 s), then a quiet gap, and it repeats.
   The vibration below is the same rhythm, so the phone buzzes with the pulses you hear.
   People can switch sound or vibration off in call-settings.html (saved on their phone). */
(function () {
  "use strict";
  var PATTERN = [450, 60, 450, 60, 450, 60, 450, 360, 480, 60, 480, 60, 480, 60, 480, 3560];   // adds up to 8000 ms = one ringtone cycle
  var CYCLE = 8000, audio = null, vibT = null, on = false, retry = null;
  function pref(k) { try { return localStorage.getItem(k) !== "off"; } catch (e) { return true; } }
  function buzz() { try { if (navigator.vibrate && pref("vicoCallVibrate")) navigator.vibrate(PATTERN); } catch (e) { } }
  function start() {
    stop(); on = true;
    if (pref("vicoCallSound")) {
      try {
        audio = new Audio("vicopay-ringtone.mp3"); audio.loop = true; audio.preload = "auto"; audio.volume = 1;
        audio.addEventListener("error", function () { if (audio && audio.src.indexOf(".wav") < 0) { audio.src = "vicopay-ringtone.wav"; audio.play().catch(function () { }); } });
        var p = audio.play();
        if (p && p.catch) p.catch(function () {   // the browser wants one touch before it allows sound: start it on the first touch
          retry = function () { document.removeEventListener("pointerdown", retry); retry = null; if (on && audio) audio.play().catch(function () { }); };
          document.addEventListener("pointerdown", retry);
        });
      } catch (e) { }
    }
    buzz(); vibT = setInterval(buzz, CYCLE);
  }
  function stop() {
    on = false; try { if (audio) { audio.pause(); audio.currentTime = 0; } } catch (e) { } audio = null;
    clearInterval(vibT); vibT = null; try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) { }
    if (retry) { document.removeEventListener("pointerdown", retry); retry = null; }
  }
  // a 3-second try-out for the settings page
  function preview() { stop(); var a = new Audio("vicopay-ringtone.mp3"); a.volume = 1; a.play().catch(function () { }); setTimeout(function () { try { a.pause(); } catch (e) { } }, 3200); if (navigator.vibrate) try { navigator.vibrate(PATTERN.slice(0, 4)); } catch (e) { } }
  window.VicoRing = { start: start, stop: stop, preview: preview, pattern: PATTERN.slice(), pref: pref };
})();
