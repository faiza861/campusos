# CAMPUSOS — Testing

**420 automated tests, all passing** (last verified 2026-12-13 against a
fresh seed and production build). The suite is one file,
[`scripts/test.mjs`](scripts/test.mjs): it starts the built Next.js server,
signs in as every demo role, and exercises the real HTTP API and pages —
no mocks of the application itself. It prints one `PASS`/`FAIL` line per
check and exits non-zero on any failure.

## How to run

```bash
npm install
cp .env.example .env   # set SESSION_SECRET and CERT_SECRET (32+ chars, different)
npx prisma db push
npm run build
npm run seed           # always re-seed first: deterministic demo state
npm test               # expect: 420 passed, 0 failed
```

Notes:

- The suite runs **without a Gemini key** on purpose: it verifies the
  honestly-labelled offline/KB fallback paths, so results are deterministic
  and free. Live Gemini behaviour is verified separately against the
  deployed site (see `AI_USAGE.md`).
- Re-seed before every run — several checks (clearance blocking, booking
  conflict, certificate tamper/revoke) mutate demo data.
- `demo:tamper` / `demo:restore` checks run against the local SQLite demo
  database only; the scripts refuse non-local database URLs.

## What the 420 checks cover

Stage 5 support cases: enforced transitions, one open case per student,
admin-only assignment (department teacher or counsellor), owner-only
contacts/plans/follow-ups/close, student confirm/reply, private
counselling notes absent from admin/faculty/student/other-department
API responses and pages, overdue/no-owner/no-contact flags, closed
snapshots, counsellor login.

| Category | Examples |
|---|---|
| **RBAC / authorisation** | Student/faculty/admin/officer 403s on every protected API; cross-department faculty refusal; nobody approves their own request; officer approves only their own clearance part; admin-only notices/analytics/audit |
| **Clearance blocking & payment** | Unpaid fee balance blocks Accounts clearance server-side; Registrar final approval refused before Library + Hostel + Accounts approve; only the Accounts officer can record a payment; overpayment refused; returned part resubmission |
| **Certificate signing / tamper / revoke** | HMAC-SHA256 over printed fields; `CMP-DEMO26` verifies VALID; edited record verifies TAMPERED then restores to VALID; admin revoke → REVOKED, second revoke 409; unknown code NOT FOUND with no personal data; SAMPLE, NOT VALID watermark present and fitted |
| **Booking concurrency & hours** | Past bookings and times outside 08:00–16:00 Pakistan time rejected; conflict returns 409 with a suggested slot; two simultaneous bookings for one slot → exactly one succeeds |
| **Assistant routing** | How-to questions ("How can I get my character certificate?", "Can I pay my fees in parts?", "What happens if my attendance is short?") return the matching sample policy + source, not the personal record; "What is my attendance?" returns the signed-in student's exact record; another student's data refused |
| **Action requests** | Approve/reject/delete/pay/change/cancel/submit/admin asks in English, Roman Urdu and Urdu script (12 phrasings) refused deterministically with a pointer to the right screen and nothing changed (application count asserted unchanged); how-to questions ("How do I apply for clearance?", "Can I pay my fees in parts?") and Smart Request still work |
| **Assistant language & refusal** | Roman Urdu ("hazri kam ho to kya hoga?", "mujhe character certificate kaise milega?") and Urdu-script retrieval with sources; unrelated questions refused with Low confidence and no sources; prompt-injection guardrail flagged |
| **AI honesty guardrails** | Contradictory "Not in sample policies" prefix stripped from grounded answers, genuine refusals untouched (`lib/ai/clean.mjs`); analytics insight validator accepts Gemini formatting/label dates but rejects invented numbers, so the offline label is only shown on a real fallback (`lib/ai/insight-validate.mjs`) |
| **Security** | Production refuses missing/short/example `SESSION_SECRET`/`CERT_SECRET`; 8-hour session expiry; forged/old-format tokens rejected; login throttling; single disclaimer exactly once (branding config + login footer); fictional-branding checks (config, logo, no real-university name/assets in app/lib/seed) |
| **Analytics correctness** | Turnaround never 0 h; exactly 3 insight bullets quoting only computed numbers; top bottleneck + suggested action first; simulated history labelled as simulated |
| **UI / interaction polish** | Non-clickable cards/rows have no hover-lift or pointer cursor, clickable ones do; 180 ms transitions with pressed + focus-visible states; reduced-motion respected; spinner + disabled busy buttons on every mutating action; confirmation before reject/revoke/delete/clearance-return; inline field errors beside the wrong field with input kept; empty states with a next step; error page with retry and 404 with next steps; loading skeleton on every route; visible labels for search/filter/assistant/verify inputs |
| **Forecast backtest** | Period-aware (trend + Admission/Registration/Exam/Regular offsets) vs straight line on the last 4 held-back simulated weeks: MAE 4.23 vs 4.25, RMSE 4.63 vs 4.65 — not a clear win, so the straight line is kept and both errors are shown; each forecast week has a one-sentence explanation with its assumed simulated period; unseen periods get no invented effect; synthetic strong-period data proves adoption happens only on a clear win |
| **Smart Request** | Roman Urdu/Urdu/English sentence → correct type + filled fields (offline classifier labelled); AI creates **no** application; faculty 403; injection flagged, still only a suggestion; declaration checkboxes never auto-filled; invalid AI type rejected |
| **Embeddings & Why-this-answer** | Cosine similarity unit checks + threshold; answer API returns exact passage, confidence, Gemini-vs-offline and retrieval method; refusal returns no passages (keyword fallback when no key) |
| **Rate limiting** | Limiter unit checks (over-limit refused with retry-after, window reset); AI burst over limit → HTTP 429 with `Retry-After`; rate-limit headers present |
| **Course-wise attendance (Stage 1)** | Classes-needed math; lab-only below 80% warns despite overall average above 80%; no-lab course; dashboard bars/warning/overall-average label; assistant + analytics + checklist use the same course-wise rule; student sees no other student's attendance |
| **At-risk reasons** | Every at-risk student carries a reason from real records (attendance %, fee outstanding, pending requests) |
| **Intent classification (Stage 2)** | Classifier JSON validated against the intent enum (invented user ids dropped, invalid rejected); keyword fallback for kia/kiya/hogai spellings, follow-up history, greeting/unrelated/action; help-article answer with source; offline classification labelled; other-student fees refused with no figures |
| **Docs honesty** | AI disclosure entries present; "sample policies" wording; demo-script scene order; no stale claims |

## Reading a failure

Each line names the check and the observed value, e.g.
`FAIL — student analytics API 403 — status=200`. A failure after changing
seed data usually means the database was not re-seeded before the run.

## Held-out AI evaluation and mobile check

`docs/ai-evaluation.md` records the original 30-question real-Gemini run
(first 29/30, then 30/30 after a threshold fix) and a separate 10-question
held-out set first run against the live API before any change for those
questions: **9/10**, with the Roman Urdu injection failure kept and no
post-hoc tuning. Reproduce the held-out set with:

```bash
npm run eval:ai -- --base https://campusos-xoxh.vercel.app --extra
```

Mobile was checked in headless Chromium at 390×844 against a local seeded
production build (login, alerts/dashboard, Smart Request, submit, assistant,
Faculty/Admin approvals, verify VALID, certificate): 13/13 viewport checks,
no page-level horizontal overflow. This was not physical-device testing.

## Next.js / npm audit (checked 2026-12-13)

The npm registry showed `next-14` dist-tag **14.2.35**, which is the version
already used and the latest stable 14.2.x; no newer patched 14.2.x exists.
Newer major lines exist (backport 15.5.29, latest 16.5.1).

Honest status: **Next.js 14 no longer gets guaranteed security patches.**
The planned upgrade to a supported version was **postponed to avoid
breaking the app before the competition deadline**, and the scheduled
upgrade was cancelled on 2026-12-13; the app stays on 14.2.35 for the
competition. **Upgrading to a supported Next.js version is the first
task after the competition.**

`npm audit` still could not run in this environment: the registry audit
endpoint returned **403 policy_denied**. No clean-audit claim is made.

- simplify-by-role: exact menus per role, role-specific assistant
  suggestions (staff never see student questions), page + API access
  matrix (each role refused other roles' pages/APIs), fees refused for
  faculty in the assistant, officer API returns only their own clearance
  part, My Requests / Notices & Timetable / Booking-Usage tabs, every
  home's "What needs your action" card, faculty support-by-course chart,
  visible workload forecast card with only MAE/RMSE/R² under Details,
  closed support case not reopened for the same reasons, booking
  suggestions only a true replacement kind, no teal/technical labels.
