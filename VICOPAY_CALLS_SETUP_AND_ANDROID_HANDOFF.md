# VicoPay Calls: what is built, what you must provide, and the Android hand-off

## A. Already built (nothing more for me to do)

| Stage | Built |
|---|---|
| 1. Online users | `calls.html` shows who is online and free; `/api/presence/online` |
| 2. Voice calls | `active-call.html` (Calling, Ringing, Connected, Ended), incoming screen on every page (`vico-call-ui.js`) |
| 3. Video calls | same screen: camera on/off, flip camera |
| 4. Ringing when VicoPay is closed (browser) | Web Push call notification with Accept / Reject buttons and vibration (`vico-sw.js`, `incoming-call.html`); the notification stops when the caller hangs up or someone answers; a "Missed call" notification is left |
| 4. Ringing when the Android app is closed | The SERVER side is finished: it sends a high-priority Firebase data message (details in section D). The Android app that receives it is yours to build |
| 5. Call history | `call-history.html` (All / Missed / Received / Outgoing, by day, call back, load older) |
| 5. Call settings | `call-settings.html` (show me online, call notifications on this phone, ringtone sound, deep vibration, blocked people / unblock) |
| Ringtone | `vicopay-ringtone.wav / .mp3 / .ogg` (your deep-pulse tone, cleaned: no click at the start, louder, limited so it never distorts). `vico-ring.js` buzzes the phone in the same rhythm as the ringtone |

Calls are still charged per minute from the VicoPay wallet, as before (not an advert or a subscription).

## B. Things only you can set up (nothing works without them)

Add these in the Render **Environment** screen:

1. **Browser phone notifications (Web Push)**. Run once on your computer: `node vico-push.js keys`. Put the three lines it prints into Render:
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:you@yourdomain.com`
2. **LiveKit** (the actual voice/video): `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (you already use LiveKit for lives; the same ones work).
3. **Android notifications (Firebase)**:
   - create a Firebase project (console.firebase.google.com) and add an Android app with your package name (example `live.vicopay.app`);
   - Project settings > Service accounts > Generate new private key. Paste that JSON file as ONE line into `FIREBASE_SERVICE_ACCOUNT_JSON` (or its base64). Optional: `FIREBASE_PROJECT_ID`.
4. **HTTPS** on vicopay.live (you have it). Calls and notifications do not work without it.

## C. Things you must provide to build the Android app

- Your Google Play Console account (one-time fee, about 25 USD) and the final package name.
- Firebase: the `google-services.json` file for that Android app.
- A signing key (keystore) for the release build, and its SHA-256 fingerprint (add the fingerprint in Firebase).
- App name, icon (512 x 512) and splash image.
- Decide how the app opens VicoPay: a native shell with a WebView (recommended, because a plain browser wrapper cannot run Firebase calls in the background), or Capacitor.
- **iPhone**: proper background ringing needs Apple's PushKit and CallKit. That requires an Apple Developer account (99 USD per year), a VoIP push certificate, and a native iOS app. A website or PWA cannot do this on iPhone.

## D. What the Android app must do (the server already sends this)

1. After the person logs in, get the Firebase token and send it to the server:
   `POST /api/vm/push/fcm` with header `Authorization: Bearer <the VicoPay login token>` and body `{ "token": "<firebase token>" }`.
   To stop calls on that phone, `POST /api/vm/push/unsubscribe` with `{ "token": "..." }`.
2. The server sends a **data-only, high-priority** Firebase message (no notification block, so your app always wakes up). `data` fields:
   - `type` = `call_incoming` or `call_end`
   - `callId`, `kind` (`voice` or `video`), `fromName`, `fromHandle`, `fromAvatar`
   - for `call_end`: `status` = `missed`, `cancelled`, `declined` or `answered`
   - `title`, `body` (ready-made text)
3. On `call_incoming` (inside `FirebaseMessagingService.onMessageReceived`):
   - show a notification on a channel with importance HIGH and `CATEGORY_CALL`;
   - use a full-screen intent (needs the `USE_FULL_SCREEN_INTENT` permission) so the call screen opens over the lock screen;
   - sound: put `vicopay-ringtone.ogg` in `res/raw/vicopay_ringtone.ogg` and set it on the channel (loop it with a `MediaPlayer` while ringing);
   - vibration pattern: `{0, 450, 60, 450, 60, 450, 60, 450, 360, 480, 60, 480, 60, 480, 60, 480, 3560}` (same rhythm as the ringtone, repeat);
   - buttons: **Accept** opens `https://vicopay.live/incoming-call.html?call=<callId>&kind=<kind>&action=accept` in the WebView; **Reject** opens the same address with `&action=reject`.
4. On `call_end`: cancel the call notification (id from `callId`), stop the ringtone and vibration. If `status` is `missed` or `cancelled`, show a "Missed call" notification that opens `calls.html`.
5. Android 13 and newer: ask for the `POST_NOTIFICATIONS` permission. Android 14 and newer: check `NotificationManager.canUseFullScreenIntent()` and send the person to settings if it is off.
6. A call rings for 45 seconds, then the server marks it missed.

## E. Test checklist (two phones, two different VicoPay accounts)

1. Both log in. Phone B opens `calls.html`: A should appear in the Online list.
2. A taps the phone icon on B. B (on any VicoPay page) sees the full-screen call with ringtone and vibration. Accept: both connect. Reject: A sees "Call declined".
3. B closes VicoPay completely, A calls again: B should get a phone notification (after turning it on in `call-settings.html`). Tap Accept.
4. A calls and hangs up before B answers: B's notification disappears and a "Missed call" appears; it also shows in `call-history.html`.
5. B turns "Show me as online" off in `call-settings.html`: B no longer appears in A's Online list.
