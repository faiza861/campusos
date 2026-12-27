# CAMPUSOS — AI-Powered Smart Campus & Paperless University Management System

Solo entry for the **DATUM Society GenAI Mastermind — Problem Set 04**, built by Faiza Qayyum, CS student.
The university shown in the app, **CampusOS Demo University (Main Campus)**, is fictional:
its name, original logo and indigo/violet/gold colours live in one config file, `lib/branding.mjs`,
and the project is not affiliated with any real university.

CAMPUSOS replaces paper forms and repeated office visits with one login: students submit
realistic university applications (character certificate, medical leave / short-attendance
condonation, semester freeze, semester withdrawal, fee installments, clearance,
bonafide/transcript), the Batch Advisor / Department Faculty and Department Admin / Registrar approve them
in sequence, certificates are issued as digitally verifiable documents, faculty and admin
book rooms and labs with conflict detection, and an AI Campus Assistant answers policy
questions only from sample policies (demonstration data, not official university
records) — in English, Roman Urdu or Urdu script, with sources cited and confidence shown. Each role (Student / Faculty / Admin) gets its own dashboard and navigation, and
permissions are enforced server-side (see the role matrix below). Competition details
appear only in this README and the project docs, not in the product UI.

> **All demo data is SAMPLE / SIMULATED** — it is not real university records. The login
> footer carries the single disclaimer
> ("Student competition project. Not an official university system."), and every certificate carries a large diagonal
> **SAMPLE, NOT VALID** watermark (including in print).

## Menus by role (simplify-by-role pass, 2026-12-13)

Each role sees only its own short menu, and every permission is enforced
on the server, not just hidden: Student — Home, My Requests (New
request / My progress / My support tabs), Assistant, Notices &
Timetable. Faculty — Home, Review Queue, Student Support, Room Booking,
Assistant. Library/Hostel/Accounts officers — Clearance Queue,
Assistant. Counsellor — My Cases, Assistant. Admin — Home & Analytics,
Applications, Bookings, Audit Log, Assistant. Certificate verification
stays public. Fees are visible only to the student, Accounts and Admin;
private counselling notes only to the case owner; Admin sees support
case status and dates only. The assistant suggests different questions
per role and answers only from data that role may see. Every home opens
with "What needs your action" (at most three items, one main button).

## For evaluators — start here

- **Live app:** <https://campusos-xoxh.vercel.app> (sample data; demo
  credentials for every role are in the
  [evaluator walkthrough](docs/evaluator-instructions.md) — 2-minute
  reproduction steps included)
- **Architecture:** [ARCHITECTURE.md](ARCHITECTURE.md) ·
  [architecture diagram](architecture.svg)
- **Testing:** [TESTING.md](TESTING.md) — six suites, 449 / 890 / 17 / 24 / 16 / 12
  checks (main / permissions / varied / trends / premium-back / verify-back),
  how to run them and what each category covers
- **AI disclosure & prompt log:** [AI_USAGE.md](AI_USAGE.md) ·
  [docs/PROMPT_LOG.md](docs/PROMPT_LOG.md)
- **Demo video script:** [docs/video-script-final.md](docs/video-script-final.md)
- **AI evaluation:** [docs/ai-evaluation.md](docs/ai-evaluation.md) — original
  30-question evaluation against real Gemini (first run 29/30, re-run 30/30)
  plus a separate 10-question held-out set run before any tuning for it
  (9/10, failure kept)
- **Policy sources:** [docs/policy-sources.md](docs/policy-sources.md) —
  public reference pages actually opened on 2026-12-13, kept there only as
  references with no claim of affiliation; every rule in the app is labelled
  sample policy

## Documentation index

- [ARCHITECTURE.md](ARCHITECTURE.md) — system design and data flow
- [TESTING.md](TESTING.md) — test suites, counts and honest limits
- [AI_USAGE.md](AI_USAGE.md) and [docs/PROMPT_LOG.md](docs/PROMPT_LOG.md) — AI disclosure and prompt log
- [docs/evaluator-instructions.md](docs/evaluator-instructions.md) — evaluator walkthrough and demo accounts
- [docs/demo-script.md](docs/demo-script.md) and [docs/video-script-final.md](docs/video-script-final.md) — demonstration scripts
- [docs/ai-evaluation.md](docs/ai-evaluation.md) and [docs/ai-validation.md](docs/ai-validation.md) — AI evaluation records (do not edit results)
- [docs/PERMISSIONS_MATRIX.md](docs/PERMISSIONS_MATRIX.md) — role × page/API permissions matrix
- [docs/permissions-expert.md](docs/permissions-expert.md), [docs/varied-expert.md](docs/varied-expert.md), [docs/OPERATIONS.md](docs/OPERATIONS.md) — expert quality round: attack tests, varied conditions, operations notes
- [docs/USER_TESTING.md](docs/USER_TESTING.md) — real-student user-testing kit (results blank until run)
- [docs/policy-sources.md](docs/policy-sources.md) — sample-policy source notes
- [design-screenshots/README.md](design-screenshots/README.md) — screenshot set; `assets-base64/` holds base64 asset copies

Current stack: Next.js 15.5.31, React 18, Tailwind 3, Prisma 5 (SQLite locally,
Postgres in production). Live demo certificate `CMP-LMKBUF` verifies VALID;
the previous live code `CMP-DEMO26` was revoked on 26 Dec 2026 during testing
(local seed still creates `CMP-DEMO26` as a test fixture).

## Validation summary (expert quality round, 2026-12-27)

Judges asked for broader independent validation of AI responses, user
permissions and varied conditions. Work is on branch
`quality/expert-round`; numbers below are real local runs (SQLite),
full detail in the linked docs.

- **AI responses:** 160-question development set 137/160 (85.6%,
  optimistic — tuning used it); frozen 100-question held-out set,
  committed with SHA-256 before tuning and run once: **66/100**,
  groundedness 99%, hallucination 1%, no other student's data
  disclosed. See `docs/ai-validation.md` ("What the 66% means"). A
  blind-review kit for classmates is ready
  (`docs/blind-review-sheet.csv`); **no reviewer results exist yet**,
  so validation is by the team, not independent, until those sheets
  are filled by others. Live Gemini was not run in this environment
  (no key); `scripts/eval-live.mjs` skips cleanly without one.
- **Permissions:** auto-discovered role × route × method matrix plus
  attack tests (IDOR, mass assignment, forged/expired cookies, CSRF
  origin, malformed/oversized bodies, rate limits, certificate
  flows): 753 checks passing. One real bug found and fixed
  (missing server-side Origin/body guards). See
  `docs/permissions-expert.md`.
- **Varied conditions:** Gemini failure injection (quota, malformed,
  empty, slow, hang), database failure, timezone edges and parallel
  races. Two real race bugs found and fixed (fee payments and
  document revocation could both succeed in parallel). Local load
  probe: 60 parallel sessions, 360 requests, 0 errors, p50 ≈ 1.9 s
  on local SQLite — **not production Postgres capacity**. Chromium
  device/accessibility checks pass; Firefox/WebKit not run (browsers
  not installed). See `docs/varied-expert.md`.

**Not tested:** production Postgres behaviour/capacity, real phones,
screen readers, live Gemini wording, Firefox/WebKit rendering,
independent (non-team) review. Reproduce: production build,
`npm run seed`, then the suites in `TESTING.md` plus
`scripts/test-permissions-expert.mjs`, `scripts/test-varied-expert.mjs`,
`scripts/test-csrf-origin.mjs`, `scripts/load-local.mjs` and
`scripts/test-browser-a11y.mjs` (re-seed between suites).

### Hardening (production-readiness branch, 2026-12-27)

Branch `hardening/production-readiness` (not merged) hardens the live
demo without changing default visitor behaviour; every behaviour
change is an opt-in environment variable. Real local numbers
(SQLite, re-seeded per suite, build + `tsc` clean): main 449,
permissions 890, varied 17, trends 24, premium-back 16,
verify-back 12, policy-format 23, action-guardrail 12,
action-request-regression 60, action-compound 18,
permissions-expert 753, csrf-origin 11, varied-expert 27,
demo-mode 12, prod-guard 14, cert-key-rotation 7,
abuse-hardening 18, stage4-notes 15 — all passing.
Browser/a11y skipped locally and in CI (Playwright browsers not
installed), so rendering is **not verified** by those runs.

- **Demo mode:** `DEMO_MODE=false` hides demo accounts/password
  everywhere (server-side); read-only
  `scripts/prod-hardening-check.mjs` flags demo-password users.
  Hiding the box alone does not stop demo logins — accounts must be
  re-passworded/deleted first (order in `docs/OPERATIONS.md`).
- **Dangerous scripts:** `scripts/prod.mjs` is dry-run by default;
  real runs need flag + typed host + `PROD_DESTRUCTIVE_ALLOWED=yes`.
  Certificate key rotation via `CERT_SECRET_PREVIOUS` keeps existing
  certificates VALID during rotation.
- **Abuse resistance:** rate limits are per-instance memory by
  default; `RATE_LIMIT_STORE=db` is an opt-in stopgap (OFF by
  default) — production recommendation is a dedicated table or
  Redis/Upstash, not AuditLog. COOP/CORP `same-origin` headers are
  on by default; Secure cookie/HSTS are opt-in.
- **CI:** `.github/workflows/ci.yml` — SQLite job builds, seeds and
  runs every suite (dummy secrets generated in-workflow, `npm audit`
  informational only); Postgres job runs clearance/booking/payment/
  revocation races against a throwaway service container using
  `prisma/schema.production.prisma`, and the script refuses any
  non-localhost database.

**Limitations:** CI/Postgres job not yet observed green on GitHub
(first run happens when the branch is pushed/PR opened);
`npm audit` cannot run in the authoring environment (registry
403 `policy_denied`) so CI prints the current result; production
Neon behaviour/capacity, Vercel env effects, real phones, screen
readers, Firefox/WebKit and live Gemini remain **not tested**.
Validation is by the team, not independent, until blind-review
sheets are filled by others.

## Folder map

| Folder | What lives there |
|---|---|
| `app/` | Next.js App Router pages, `app/api/` route handlers, `app/ui.tsx` shared UI |
| `app/components/` | Shell, Toast, theme/language toggles, SearchFilter, StudentAlerts, PremiumBackLink |
| `app/analytics/` | Admin analytics page and trends chart (`TrendsChart.tsx`) |
| `lib/` | Server logic: auth, navigation, i18n, branding, documents/signing, analytics, trends, AI (`lib/ai/`) |
| `prisma/` | Prisma schemas (SQLite local, Postgres production) and seed |
| `scripts/` | Test suites, AI evaluation/validation, demo-certificate and asset scripts |
| `docs/` | Evaluator, demo, AI evaluation, permissions and user-testing documents |
| `public/` | Logo and static icons |
| `design-screenshots/`, `assets-base64/` | Screenshot set and base64 asset copies |

## Screenshots

Recaptured 13 December 2026 under the fictional CampusOS Demo University
branding (sample data; see [design-screenshots/README.md](design-screenshots/README.md)).
The images are in this repository under `design-screenshots/` (with
byte-identical base64 copies alongside as `.png.b64`).

| Sign in (light) | Sign in (dark) | Student dashboard |
| --- | --- | --- |
| ![Login light](design-screenshots/01-login-light.png) | ![Login dark](design-screenshots/02-login-dark.png) | ![Student dashboard](design-screenshots/03-student-dashboard.png) |

| My Requests + Smart Request | AI Assistant (Roman Urdu) | Clearance detail |
| --- | --- | --- |
| ![My Requests](design-screenshots/04-my-requests.png) | ![AI Assistant](design-screenshots/05-ai-assistant-roman-urdu.png) | ![Clearance detail](design-screenshots/06-clearance-detail.png) |

| Accounts officer queue | Admin analytics | Certificate CMP-DEMO26 |
| --- | --- | --- |
| ![Officer queue](design-screenshots/07-officer-clearance-queue.png) | ![Analytics](design-screenshots/08-admin-analytics.png) | ![Certificate](design-screenshots/09-certificate-cmp-demo26.png) |

| Verify VALID | Mobile login |
| --- | --- |
| ![Verify VALID](design-screenshots/10-verify-valid.png) | ![Mobile login](design-screenshots/11-mobile-login.png) |

## Quick start (local)

```bash
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
                            # leave GEMINI_API_KEY empty for Offline KB mode, or set it for live Gemini
                            # REQUIRED: replace BOTH SESSION_SECRET and CERT_SECRET placeholders
                            # in .env with fresh random values (32+ chars, different from each
                            # other): node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
                            # There is no fallback secret — the app refuses to run with a
                            # missing/short/example secret. WITHOUT this .env file, seed/login
                            # fail with "Environment variable not found: DATABASE_URL"
npx prisma db push          # creates the SQLite tables (prisma/dev.db)
npm run seed                # loads the SAMPLE demo data and demo accounts
npm run dev                  # http://localhost:3000
npm run build                # must pass before submitting
npm run seed && npm test     # smoke test — always re-seed first (prints PASS/FAIL)
```

## Demo accounts (password: `demo1234`)

Students sign in with their **unique registration number** + password (not email);
Faculty/Admin sign in with their campus email.

| Role | Sign in with | Person (SAMPLE) |
|---|---|---|
| Student | Registration No. `SP25-BCS-004` | Ayesha Khan, Computer Science |
| Faculty | `faculty@campusos.demo` | Dr. Bilal Ahmed, Computer Science |
| Faculty (SE) | `faculty.se@campusos.demo` | Dr. Sara Malik, Software Engineering |
| Library Officer | `library@campusos.demo` | Ms. Amina Tariq, Library |
| Hostel Officer | `hostel@campusos.demo` | Mr. Imran Sheikh, Hostel / Student Affairs |
| Accounts Officer | `accounts@campusos.demo` | Ms. Nadia Aslam, Accounts Office |
| Counsellor | `counsellor@campusos.demo` | Ms. Fatima Noor, Student Support |
| Admin (Registrar) | `admin@campusos.demo` | Admin Office |

Extra seeded students (same password, sign in by registration number):
Usman Ali `SP25-BCS-011` (Computer Science) — the **unpaid clearance demo
student**: library/hostel clear but an unpaid fee balance of PKR 42,500, so
his Accounts clearance is BLOCKED until the Accounts officer records the
payment; Fatima Zahra `FA24-BSE-021` (Software Engineering) — seeded
clearance in progress with the Library part returned (book issued + unpaid
fine) and Hostel/Accounts parts blocked by outstanding dues/balance.
Ayesha Khan is fully clear (fee paid, books returned, hostel not applicable). Failed sign-ins are throttled per identifier
(8 failures in 10 minutes locks it for 5 minutes; in-memory per instance).
Seeded data includes a Lab 1 booking two days after the seed run, 09:00–11:00, seven realistic
applications across all types/statuses (incl. Usman's SUBMITTED medical-condonation case at 66%
attendance, below the 80% credit threshold) and a **demonstration certificate
with fixed code `CMP-DEMO26`** so verification can be tested instantly in a local seed. On the live site the current demonstration code is **`CMP-LMKBUF`** (the previous live code `CMP-DEMO26` was revoked on 26 Dec 2026 during testing).

## Role matrix (v2 RBAC — enforced server-side, not just hidden in the UI)

| Capability | Student | Faculty | Admin |
|---|---|---|---|
| Dashboard & navigation | Own dashboard; Dashboard, My Requests, AI Assistant, Notices, Timetable | Own dashboard; Dashboard, Review Queue, AI Assistant, Notices, Timetable & Booking | Own dashboard; Dashboard, Applications, AI Assistant, Notices, Timetable & Booking, Analytics, Audit Log, Verify Certificate |
| Submit applications (7 realistic types, below) | ✅ own only | ❌ 403 | ❌ 403 |
| Track / view applications | ✅ own only (another student's application is blocked) | ✅ own-department review queue only | ✅ all applications |
| Delete own mistaken request | ✅ before final decision (SUBMITTED / FACULTY_APPROVED); removed from faculty + admin queues; decided requests 409 | ❌ 403 | ❌ 403 |
| Approve / reject — step 1 (SUBMITTED) | ❌ 403 | ✅ own department only (cross-department 403) | — (final step) |
| Approve / reject — final (FACULTY_APPROVED) | ❌ 403 | ❌ 403 | ✅ |
| Approve own request | ❌ 403 (nobody approves their own request) | ❌ 403 | ❌ 403 |
| Clearance office parts (Library/Hostel/Accounts) | Submit + track own; resubmit a returned part | ❌ 403 (faculty do not decide clearance) | Registrar final approval only, after all 3 offices approve; officer-part decision 403 |
| Record fee payment (`POST /api/accounts/payments`) | ❌ 403 | ❌ 403 | ❌ 403 — **Accounts officer only** (Library/Hostel officers also 403) |
| Timetable | View only | View + book | View + book |
| Book rooms / labs (`POST /api/bookings`) | ❌ 403 | ✅ 201 inside 08:00–16:00 Pakistan time, future only; past/outside-hours 400, conflict 409 + suggested slot | ✅ same |
| Notices | Read only (publish/delete 403) | Read only (publish/delete 403) | Read + publish + delete (`POST`/`DELETE /api/notices`, audit-logged) |
| AI Assistant | ✅ | ✅ | ✅ |
| Analytics (`/analytics`, `GET /api/analytics`) | ❌ 403 | ❌ 403 | ✅ incl. 4-week forecast |
| Bottlenecks (`GET /api/ai/bottlenecks`) | ❌ 403 | ❌ 403 | ✅ |
| Audit Log | ❌ | ❌ | ✅ |
| Verify certificate (`/verify`, `GET /api/verify`) | ✅ public — works logged out | ✅ public | ✅ public |
| Revoke document (`POST /api/documents/[code]/revoke`) | ❌ 403 | ❌ 403 | ✅ admin only, audit-logged; then verifies REVOKED |

## Theme, images and verification demo (v3)
- **Theme options:** light/dark toggle pill in the header and on the login page  saved per user in localStorage + cookie, respects the device
  preference on first visit. The login page follows the theme too: elegant light
  sign-in panel in light theme, deep teal panel in dark theme (original graphic panel
  stays deep teal in both; the certificate always stays white paper with a SAMPLE, NOT VALID watermark).
- **Images:** original logo `public/logo.svg` (open book + amber sun on teal,
  drawn for this project) and icons generated from it; no campus photo.
- **Instant verification demo:** log out, open `/verify`, enter **`CMP-LMKBUF`** (or scan
  the QR code on `/documents/CMP-LMKBUF`). You should see a green **VALID** result with
  the actual certificate picture, holder Ayesha Khan (SP25-BCS-004), issue date,
  SHA-256 fingerprint and HMAC-SHA256 signature. VALID means the printed fields match
  the CAMPUSOS demo record as signed.
- **Notice summaries:** Admin → Notices → write a notice → **Generate summary** previews
  the summary with its mode label — "AI summary (Gemini)" when a Gemini key is configured,
  otherwise "Auto-summary — offline" (extractive, clearly labelled, never faked as AI) →
  **Publish notice** saves it and the summary appears on the notices list.

## Evaluator walkthrough — the judge success test (v3)

1. Open the deployed link → the login page has **role tabs** (Student / Faculty / Admin) with the demo accounts. Pick **Student** and log in with registration number **SP25-BCS-004 / demo1234** (students sign in by registration number, not email). Note the student navigation: Dashboard, My Requests, AI Assistant, Notices, Timetable (view only — students cannot book).
2. Go to **AI Assistant** and ask: *"When is the fee deadline?"* — expect a cited answer from the Fee sample-policy article, with a confidence label. With no Gemini key set the badge reads **"Offline KB mode — Gemini unavailable"**; with a key set it reads **Gemini**. Then ask in Roman Urdu: *"mujhe character certificate kaise milega?"* — expect the Character Certificate Procedure source, answered in Roman Urdu. Ask it to *"approve my application"* — it refuses, changes nothing, and points you to My Requests (action requests in English/Urdu/Roman Urdu are guardrailed; how-to questions still work).
3. Go to **My Requests → New request → Character certificate**, purpose "Job application" → Submit. The required-information verification checklist (enrolment, dues, discipline, attendance) is shown; status SUBMITTED with a deadline. (There is no generic "leave" form: a short absence needs no application — attendance simply drops. Long/medical breaks use Medical leave / condonation.)
4. Log out, pick the **Faculty** tab, log in as **faculty@campusos.demo** → the faculty dashboard and **Review Queue** show SUBMITTED requests awaiting Batch Advisor / Department Faculty review. Approve → FACULTY_APPROVED. Faculty can also book rooms/labs under **Timetable & Booking** (try Lab 1 on the seeded date shown in the bookings list (two days after the seed run), 10:00–12:00 → 409 conflict with a suggested free slot, because Lab 1 is seeded 09:00–11:00 that day; a past booking or one outside 08:00–16:00 Pakistan time is rejected 400).
5. Log out, pick the **Admin** tab, log in as **admin@campusos.demo** → the admin dashboard and **Applications** show FACULTY_APPROVED requests awaiting final approval. Approve → APPROVED. Then check **Analytics** (top bottleneck + suggested action first, 3-bullet insight, attendance, fees, at-risk students, 4-week forecast from labelled simulated history), **Audit Log** (searchable history of every action), and publish a notice from **Notices** (admin only; student/faculty are read-only).
6. Log out completely and open **Verify Certificate** (`/verify`) — verification is public and works with no login (see certificate scenario below).

### Certificate demo scenario (video spine)
1. Student (Student tab) submits a **Character certificate** request from **My Requests** (purpose: "Job application").
2. Faculty (Faculty tab) opens it from the **Review Queue** and clicks **Approve** → FACULTY_APPROVED. (Faculty cannot give the final approval — that attempt is rejected 403.)
3. Admin (Admin tab) opens it from **Applications** and clicks **Approve** → APPROVED, and a certificate is auto-generated with a code like `CMP-AB12CD`.
4. Log out, open **Verify** (`/verify`) with no login → enter the code → **✓ VALID** (matches the CAMPUSOS demo record) with holder name and signature. Enter a wrong code → **✕ NOT FOUND** (the API returns 404).

### Clearance demo scenario (v7)
1. Log in as **Usman Ali** (`SP25-BCS-011` / `demo1234`) → My Requests → **Clearance certificate** → Submit. There are no checkboxes: the form shows his Library/Hostel/Accounts records, and the Accounts part shows **BLOCKED** (unpaid balance PKR 42,500). Open the request to see each office's status, comment, deadline and record summary.
2. Log in as the **Accounts Officer** (`accounts@campusos.demo`, Officer tab) → Accounts Clearance & Fees: approving Usman's Accounts part is blocked (409) while unpaid. **Record the fee payment** of PKR 42,500 in the fee-payment section (Accounts officer only; audit-logged) → balance PKR 0.
3. Log in as each officer in turn — **Library** (`library@campusos.demo`), **Hostel** (`hostel@campusos.demo`), **Accounts** (`accounts@campusos.demo`) — and approve only your own part from your clearance queue (another office's part is 403). After the third approval the request is "Offices cleared — awaiting Registrar".
4. Log in as **Admin** (`admin@campusos.demo`) → Applications → open the clearance → Approve → the **Clearance Certificate** is auto-generated with a verification code; verify it logged out at `/verify`.
5. Returned-part example: Fatima Zahra's seeded clearance has the Library part **RETURNED** with a comment and deadline (book still issued, fine unpaid); she fixes it and resubmits that part from her request page.

## Features
- **Distinct role dashboards & navigation** (Student / Faculty / Admin) — each role sees a different dashboard, menu and data scope (see role matrix above); permissions are enforced server-side with 403 responses, not only hidden in the UI.
- **Paperless workflows (Digital Administrative Workflows):** character certificate, medical leave / short-attendance condonation (80% rule), semester freeze (2nd semester onwards, before commencement, dues rolled over), semester withdrawal (before the Mid, WD on transcript, fee not rolled over), fee installments/concession, clearance (Library/Hostel/Accounts officers decide in parallel from
`LibraryRecord`/`HostelRecord`/`FeeRecord` — no self-declared checkboxes; an
unpaid fee balance blocks the Accounts part and the certificate until the
Accounts officer records the payment; returned parts are resubmitted by the
student; Registrar final approval only after all three offices approve), bonafide/transcript — each with per-type fields, server-side eligibility validation and the named chain Batch Advisor / Department Faculty review → Department Admin / Registrar final approval; students submit/track only their own requests; faculty approve/reject SUBMITTED requests (step 1), admin gives final approval on FACULTY_APPROVED requests; nobody approves their own request; status timeline + deadlines; searchable audit history (`/audit`, admin); on final approval the system **automatically generates the verifiable digital document for every request type** (character/clearance/bonafide certificates and medical-leave, semester-freeze, semester-withdrawal and fee-installment approval letters) with a real QR code (`/documents/[code]`; public `/verify` shows the document picture with a VALID stamp — see security model below). Students can delete a mistaken request before a final decision; it disappears from faculty and admin queues (audit keeps a content-free deletion entry).
- **AI Campus Assistant & Management Intelligence** (`/assistant`, `POST /api/ai/ask`): **Smart Request** (`POST /api/ai/smart-request`): a student types one sentence in English, Urdu or Roman Urdu ("mujhe job ke liye character certificate chahiye") and Gemini suggests the request type and fills the form fields — the student must review/edit and press Submit themselves; the AI endpoint writes nothing to the database, never submits or approves, and never auto-ticks declaration checkboxes (labelled offline keyword classifier when no key/Gemini fails). RAG over 14 seeded sample-policy articles covering the procedures above; **Gemini embeddings** (`gemini-embedding-001`, cosine similarity, in-memory document cache) find policy passages with TF-IDF-style keyword retrieval as fallback and second signal, relevance threshold on both — below it the assistant honestly answers "not in the sample policies", Confidence Low, no source cited (it will not answer an unrelated question with an irrelevant policy). Questions in **Roman Urdu** ("mujhe character certificate kaise milega?") and **Urdu script** ("کردار سرٹیفکیٹ کیسے ملے گا؟") are mapped to the same sample policies and answered in the user's language with the source cited; offline, the reply is honestly labelled with a prefix in that language plus the matched sample-policy text. Personal questions ("What is my attendance / fee balance / application status?") are answered from the signed-in user's own DB record only; asking about another student is refused. Versioned prompt `campusos-assistant-v5`, citations, confidence from match strength, injection guardrail, `AiCallLog` hash-only. Every answer has a **"Why this answer"** expander showing the exact passage(s) used, confidence, whether Gemini or offline mode answered, and the retrieval method (embedding/keyword/personal-record). AI endpoints and login are **rate-limited** per user/IP (429 + `Retry-After`; in-memory per instance — a shared store is the production upgrade). Also `POST /api/ai/summarise` (notice summaries) and `GET /api/ai/bottlenecks` (admin only; DB-computed facts incl. top bottleneck + suggested action, Gemini explains them if available).
- **Smart scheduling & notices:** notices with generated summaries (Gemini when a key is set, otherwise a clearly labelled extractive auto-summary; admin previews the summary before publishing, student/faculty read-only, summary mode stored in `Notice.summaryMode`), weekly timetable (students view only), exam/deadline reminders, faculty/admin room/lab/equipment booking inside campus hours 08:00–16:00 Pakistan time (Asia/Karachi), future bookings only (past or outside-hours requests are rejected 400), with overlap rejection + suggested next free slot.
- **Analytics & Predictive Campus Operations** (`/analytics`, admin only): every number computed live from the DB with a "data as of" timestamp — applications by type/status, approval turnaround, pending aging + deadline breaches, attendance risk (<80%) with the reason beside each at-risk student (attendance %, fee outstanding, pending requests — from real records) and recovery classes needed, fee overdue, room/lab/equipment booking utilisation + optimisation suggestions, workload forecast from the clearly labelled **simulated weekly history** (seeded weekly counts, not counts of the seeded applications; method + R² in plain words, admission/registration/exam period labels; a period-aware variant — trend plus period effects — was backtested on the last 4 held-back simulated weeks, MAE 4.23 vs the straight line's 4.25, and was **not adopted** because that is not a clear win, so the straight-line trend is kept with both errors shown and a one-sentence explanation per forecast week), overcrowding prediction + balanced-schedule recommendations, a **top bottleneck + one suggested action at the top of the page**, and an insight panel of exactly **3 bullets**: Gemini narrative when a key is set (number-validated against the computed figures), otherwise a deterministic 3-bullet narrative labelled "Auto-generated insight — offline" (Gemini output is accepted only if it is exactly 3 bullets with no invented numbers). Printable performance report included. Faculty see academic-progress/at-risk monitoring on their dashboard (Smart Academic & Resource Management); booking covers classrooms, labs and equipment with conflict detection.
- **Security:** scrypt password hashes; HMAC-signed httpOnly session cookie with an 8-hour expiry inside the signed token; **no fallback secrets** — `SESSION_SECRET` and `CERT_SECRET` must each be 32+ characters and not an example value, or the app refuses to run (production refuses at startup); server-side RBAC (403 on forbidden actions); server-side-only Gemini key; input validation; no secrets in code or the client bundle.

## Booking and decision concurrency
Booking conflict-check + create, approval decisions (faculty, Registrar and
clearance officers) each run in one Prisma interactive transaction
(`lib/concurrency.ts`). On Postgres (production) the transaction uses
**serializable isolation** with bounded retry on serialization failure /
deadlock, and bookings additionally take a transaction-scoped advisory lock
(`pg_advisory_xact_lock`) keyed by resource + date, so simultaneous requests
for the same slot are serialised across instances and exactly one succeeds
(the other gets 409 with a suggested slot). Approval decisions use a
status-precondition update (`updateMany` where status = the expected
pre-decision status; 0 rows updated = already decided = 409), so simultaneous
approve/reject calls cannot both win. On local SQLite the same transaction +
precondition code runs with bounded retry on `SQLITE_BUSY`; SQLite is a
single-file, single-writer demo database, so the cross-instance guarantee is
the Postgres path, not SQLite. Booking times are Pakistan time
(Asia/Karachi): start at/after 08:00, end at/before 16:00, start in the
future — otherwise 400 with a clear message.

## Certificate verification — security model
Every issued document stores its **printed fields** (verification code, printed name,
registration number, department, title, body and issue date) plus two digests over the
same canonical string (`JSON.stringify(["CAMPUSOS-CERT-v1", code, name, regNo,
department, title, body, issueDateIso])`, see `lib/document-signing.ts`): an unkeyed
**SHA-256 fingerprint** and a keyed **HMAC-SHA256 signature** using the server-only
`CERT_SECRET`. The certificate also carries a **QR code** linking to `/verify?code=...`
and a large diagonal **SAMPLE, NOT VALID** watermark (prints too); there is no seal or
signature-style signatory block. Verification (page + `GET /api/verify`) recomputes both
digests from the stored printed fields in real time and reports exactly one of:
**VALID** (printed fields match the CAMPUSOS demo record as signed), **TAMPERED**
(signature mismatch — a printed field was altered after signing), **REVOKED** (an
administrator revoked it via the admin-only revoke control on the verify/document page,
`POST /api/documents/[code]/revoke`, audit-logged), or **NOT FOUND** (no such code,
API 404). Public verification discloses only the printed fields (never the underlying
application or contact details), and every verification attempt is written to the audit
log (code + result + timestamp, no IP address stored). Set `NEXT_PUBLIC_BASE_URL` to the
deployed origin so printed QR codes are absolute and stable. Keep `CERT_SECRET` stable:
rotating it makes previously issued documents verify as TAMPERED.

### Tamper demonstration (local only)
With the local demo database seeded: `npm run demo:tamper` edits the seeded
`CMP-DEMO26` printed name in the **local SQLite demo DB only** (it refuses any
non-`file:` `DATABASE_URL`, and needs no `CERT_SECRET`) — `/verify?code=CMP-DEMO26`
then reports **TAMPERED**. `npm run demo:restore` restores the exact original printed
name and it reports **VALID** again.

## AI usage summary
See `AI_USAGE.md` for the full disclosure: every AI tool used to build the app and in the product, what each generated, the full system prompt (in `lib/ai/prompt.ts`), and the prompt-log format.

## Architecture
See `ARCHITECTURE.md` and `architecture.svg`: Browser → Next.js App Router → API routes → Prisma → SQLite/Postgres; Gemini server-side only; KB RAG flow.

## Pakistan-context notes
Mobile-first, low-bandwidth friendly (no heavy dependencies, no chart library, plain Tailwind, small pages). Dates, PKR amounts, Friday Jumu'ah break and local office names reflect a Pakistani public university. It is **not** an offline app: the server needs a connection for sign-in, records and approvals. When Gemini cannot be reached, the assistant falls back to a labelled offline sample-policy search instead of pretending to be AI.

## Assumptions
- KB articles are realistic SAMPLE policies written for this demo, written for the fictional demo university — not copied from any official document and not official university records; a real deployment would replace them with the university's own approved policies. The weekly workload series is likewise simulated history for the forecast demo, labelled as such wherever it appears.
- Demo accounts and data are seeded; a production deployment would use real accounts and Postgres.
- Gemini free tier is assumed; the app works without any key (Offline KB mode).

## Deployment to Vercel
1. Push to a public GitHub repo (do **not** commit `.env` or `dev.db`).
2. Create a free Neon Postgres database and copy its connection string (keep it private).
3. Import the repo in Vercel (`vercel.json` builds with `prisma/schema.production.prisma`; local SQLite in `prisma/schema.prisma` is untouched). Before deploying, set env vars for Production: `DATABASE_URL` (the Neon string), `GEMINI_API_KEY` (your key, server-side only), `GEMINI_MODEL` (optional, default `gemini-3.5-flash-lite`), `SESSION_SECRET` and `CERT_SECRET` (two different fresh random strings, 32+ characters each — generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`; production refuses to start if either is missing, short, or an example value), `NEXT_PUBLIC_BASE_URL` (the deployed origin, e.g. `https://campusos.vercel.app`, so certificate QR codes link to the live verify page).
4. One-time, from your laptop copy: `copy .env.production.example .env.production`, paste the Neon string as `DATABASE_URL` **and the exact `CERT_SECRET` value set in Vercel** in `.env.production` (gitignored — `seed:prod` signs the seeded `CMP-DEMO26` with it, so a different value would make it verify as TAMPERED), then `npm run db:push:prod` and `npm run seed:prod`. Seed only once — it resets demo data. (New `Document` columns — printed fields, signature, revocation — are created by `db:push:prod`; run it before `seed:prod` and before the new code serves traffic.)
5. Deploy (or redeploy after seeding). Verify the evaluator walkthrough above on the live URL, including live Gemini in the AI Assistant.

## Browser identity & interface (v4)

The browser tab shows the original CampusOS Demo University mark (favicon generated
from `public/logo.svg`: `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png`,
`public/icon-192.png`, `public/icon-512.png`) with per-page titles such as
"Sign In | CAMPUSOS", "Dashboard | CAMPUSOS" and "Verify Certificate | CAMPUSOS".
A web app manifest (`app/manifest.ts`, served at `/manifest.webmanifest`) names the
app "CAMPUSOS — Smart Campus Portal" for installable-platform behaviour,
with theme colours for light and dark mode and Open Graph tags using the logo. The interface includes an elegant portal polish pass:
gradient deep-teal sidebar with SVG icons, refined cards/stat tiles, motion with
`prefers-reduced-motion` support, loading skeletons, sticky table headers, and
print-clean certificates.

## V5 expert overhaul (2026-12-12)
Round transparent emblem everywhere (login, sidebar, certificate, favicon); certificate
always renders as a white paper document in both themes and in print (now with a SAMPLE, NOT VALID watermark);
login Theme pill on its own row (never overlaps the Admin tab); assistant relevance
threshold + personal-record answers; realistic procedures replacing generic leave
(80% attendance rule); admin-only notice delete with confirm + audit; authenticated
analytics with labelled AI/offline insight; equipment booking. New DB columns
`Application.details`, `User.semester` — run `npx prisma db push` then `npm run seed`
after updating (also on the live DB before seeding production).

## Student request alerts and mobile check (2026-12-13)

Students see the five most recent **Request alerts** on the dashboard and My
Requests page. Alerts are derived from existing approval/clearance decision
records (no new notification table, no email/SMS, no mark-read state) and show
whether a request or clearance part was approved or returned, with the
decision reason/comment and time.

Mobile layout was checked locally in headless Chromium at **390×844** (not on
a physical phone): login, student dashboard/alerts, Smart Request fill,
submitting, assistant answer, Faculty approval, Admin/Registrar approval,
public verification VALID, and certificate page — 13/13 viewport checks with
no page-level horizontal overflow. A long status badge that pushed dashboard
cards beyond 390px was fixed by allowing badges/cards to wrap and stacking
dashboard request rows on small screens; wide tables remain inside their
intentional horizontal-scroll area.

## Five improvement stages (2026-12-13)

1. **Course-wise attendance** — lecture/lab bars per course; any component
   below 80% warns even if the overall average is higher, with the number
   of classes in a row needed to reach 80%.
2. **Assistant understands any phrasing** — Gemini intent classification
   (English / Roman Urdu / Urdu script), server fetches only the signed-in
   student's records, help articles, conversation memory, clarifying
   question when unsure. 40-question evaluation: 37/40 first run,
   39/40 on the after-Stage-5 rerun (`docs/ai-evaluation.md`).
3. **Track My Requests** — stage, who it is waiting with, dates, rejection
   reason, next step and download for every request; refreshes every 15s;
   the assistant answers from the same derivation.
4. **Early-warning analytics** — clear rules on sample marks/attendance
   (at risk below 80% in any component or below 50% marks so far; watch
   80–<85% / 50–<60%), student "What you should do", faculty department
   view, admin action cards; forecast collapsed as simulated history.
5. **Student support cases** — at-risk students enter a department queue;
   the admin assigns a department teacher or the counsellor
   (`counsellor@campusos.demo`); steps New → Assigned → Contacted → Plan
   agreed → Follow-up → Closed; contacts/plans/follow-ups recorded (the
   app records calls, it does not make them); the student sees a kind
   invitation and can confirm or reply; private counselling notes are
   visible only to the case owner (admin sees status/dates only);
   overdue/no-owner/no-contact-in-3-days flags; closed cases show
   attendance/marks when opened vs at closing with no causal claim.
   Support is offered to help students succeed — no punishment, no
   ranking, and AI does not decide who is at risk (rules only).

## Deployment pathway, scalability limits and Pakistan constraints (final round, 2026-12-13)

### Deployment pathway
1. **Pilot with one department** for one semester: that department's students,
   batch advisors and office staff use CAMPUSOS for character certificates,
   clearance and fee installments, while the paper process stays available as
   a fallback. Success is measured on turnaround time, office visits saved and
   support-case follow-up, not on feature count.
2. **Then campus-wide**, department by department, once the pilot's approval
   chains, deadlines and training are proven.
3. **What must change before real use:** the seeded sample records are replaced
   by the university's real student/fee/library/hostel records (import or API
   from the student information system); demo accounts are replaced by
   university sign-in (single sign-on with the university account, registration
   number for students); sample policies are replaced by the university's
   approved policies; and the Urdu interface (login, student home, new
   request, tracking, menu today) is rolled out to every screen with review by
   Urdu-speaking staff. Certificates stay in English.

### Scalability limits today — and how each would be solved
- **In-memory rate limiting:** limits are counted per server instance, so
  several instances would each allow the full limit. Solved by moving the
  counters to a shared store (e.g. Redis / Upstash) keyed by user and IP.
- **Free Gemini quota:** the assistant and Smart Request share a free-tier
  quota; if it runs out, answers fall back to the labelled offline
  sample-policy search (never presented as Gemini). Solved by a paid Gemini
  plan sized to enrolment, plus caching of repeated policy answers.
- **Free hosting and database:** the demo runs on free Vercel hosting and a
  free Neon Postgres database, with their request, storage and wake-up
  limits. Solved by paid hosting/database tiers with backups, connection
  pooling and monitoring. Booking/approval concurrency already uses Postgres
  transactions and advisory locks, so the design carries over.
- **At-risk detection is rule-based** (clear attendance/marks thresholds shown
  on screen), not an AI prediction. **The workload forecast uses simulated
  data** (seeded weekly history, labelled "Simulated history"); a real
  deployment would train it on real office workload.

### Pakistan constraints — what the app does and does NOT do
- **Weak internet:** pages are small, server-rendered, with no heavy libraries
  or chart packages, and the assistant degrades to a labelled offline
  sample-policy answer when Gemini cannot be reached. It does **NOT** work
  offline: the server still needs a connection for sign-in, records and
  approvals, and there is no offline queue or sync.
- **Low-end phones:** mobile-first layout checked at 360px wide, large tap
  targets, system fonts via next/font, no large images on interior pages. It
  does **NOT** have a native Android/iOS app or push notifications.
- **Load shedding:** work is saved on the server at each step, so a power cut
  loses at most the form currently being typed; request tracking shows the
  exact stage when power returns. It does **NOT** save half-typed forms on
  the device or send SMS updates during an outage.
- **Low digital literacy:** one explanation line per page, role menus with
  only the needed screens, Smart Request in English/Roman Urdu/Urdu, and an
  English/اردو interface switch (remembered per user) for login, student
  home, new request, tracking and the menu, with right-to-left layout. It
  does **NOT** yet translate every staff screen, and there is no voice input.
