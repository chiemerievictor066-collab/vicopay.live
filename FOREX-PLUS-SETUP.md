# Forex Academy Plus + automatic advert publishing: setup

## Environment variables (Render > Environment)
| Name | Value |
|---|---|
| GROQ_API_KEY | your Groq key |
| GROQ_MODEL | openai/gpt-oss-120b  (do NOT use llama-3.3-70b-versatile: Groq shut it down for developer accounts on 16 Aug 2026) |
| GROQ_FALLBACK_MODELS | openai/gpt-oss-120b,openai/gpt-oss-20b  (optional: tried automatically if the main model is ever retired) |
| FOREX_AI_DAILY_LIMIT | 25  (AI questions per member per day; a failed answer is not counted) |
| FOREX_PRICE_USD / NGN_PER_USD | 9.99 and 1500 (these give the 15,000 Naira membership price already in use) |
| FOREX_AI_PASS_DAILY_LIMIT | 200  (AI questions a day while an AI plan is active) |
| FOREX_AI_USD_2D / _1W / _1M / _1Y | 2 / 7 / 28 / 336  (AI plan prices in dollars; Naira = dollars x NGN_PER_USD, or set FOREX_AI_NGN_2D etc.) |
| DIRECTOR_PHONE | 08126977572  (already the default) |
| DIRECTOR_EMAIL | optional: shows an Email button on the contact tab |

## After copying the files
1. Run `npm install` once (adds the optional `sharp` package, which shrinks big product pictures for the Marketplace).
2. Restart the server. New tables are created automatically (ad_job_published, forex_plus_*).
3. Any advert that was already verified is published within about 20 seconds of the restart.

## Director tools (admin)
- Post a live class:   POST /api/admin/forex/plus/events         { title, startsAt (ms), link (https), details }
- Post an announcement: POST /api/admin/forex/plus/announcements { title, body }
- Answer a question:    POST /api/admin/forex/plus/questions/:id/answer { answer }
- Read contact messages: GET /api/admin/forex/plus/contacts

## Payment rules (one rule for every AI feature)
- Reading the lesson notes and the library is free for everybody.
- AI help (Forex AI tutor, Vico AI), practice trading, calculators, quizzes, journal, live class: the one Academy payment (15,000 Naira or $9.99).
- Members get 25 AI questions a day, shared by the Forex tutor and Vico AI together. A failed AI answer is not counted.
- At the limit people are sent to ai-upgrade.html: 2 days $2, 1 week $7, 1 month $28, 1 year $336 (or Naira), with a Naira/Dollar switch. Plans stack when bought again.
- Calculators and other browser-only tools are locked in the page for non-members; the AI and saved-data features are locked on the server.

## Live AI video instructor (LiveAvatar)
Add these in Render > Environment (get the three IDs from your LiveAvatar workspace at app.liveavatar.com):
| Name | Value |
|---|---|
| LIVEAVATAR_API_KEY | your LiveAvatar API key (stays on the server, never sent to the browser) |
| LIVEAVATAR_AVATAR_ID | the avatar you picked |
| LIVEAVATAR_CONTEXT_ID | the teaching context you configured |
| LIVEAVATAR_SANDBOX | true while testing, false only when you are ready to use real credits |
| LIVEAVATAR_DAILY_SESSIONS | 5  (live sessions a member can start per day; each real session costs provider credits) |
| LIVEAVATAR_PASS_DAILY_SESSIONS | 20  (same, while an AI plan is active) |
Same payment rule as all AI: only paid Academy members can start it. A start that fails is not counted. Until the three IDs are added the panel says it is not configured.
