# Forex Academy Plus + automatic advert publishing: setup

## Environment variables (Render > Environment)
| Name | Value |
|---|---|
| GROQ_API_KEY | your Groq key |
| GROQ_MODEL | openai/gpt-oss-120b  (do NOT use llama-3.3-70b-versatile: Groq shut it down for developer accounts on 16 Aug 2026) |
| GROQ_FALLBACK_MODELS | openai/gpt-oss-120b,openai/gpt-oss-20b  (optional: tried automatically if the main model is ever retired) |
| FOREX_AI_DAILY_LIMIT | 25  (AI questions per member per day; a failed answer is not counted) |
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
