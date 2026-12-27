# CAMPUSOS — Architecture

See `architecture.svg` for the diagram.

## Flow
```
Browser (mobile-first, low-bandwidth)
  → Next.js App Router (server components for pages, client components only for forms/chat)
  → API routes under app/api/* (auth, applications, bookings, notices, ai/*, verify, analytics) — RBAC checked server-side
  → Prisma Client → SQLite locally (dev.db) / Postgres on Vercel (DATABASE_URL)
  → Gemini REST API — server-side only, from /api/ai/* (never from the browser)
```

## Key decisions
- **Auth:** signed session cookie (httpOnly): base64url JSON `{sub, iat, exp}` (8-hour expiry inside the signed payload) + HMAC-SHA256 via `SESSION_SECRET`; expired or forged tokens are rejected. **No fallback secrets:** `SESSION_SECRET` and `CERT_SECRET` must each be 32+ characters and not an example/placeholder value (`lib/secrets.ts`); production refuses to start otherwise (`instrumentation.ts`), dev/test fail with a clear setup error. Passwords hashed with Node `crypto.scrypt` (no extra dependency). No auth library — fewer moving parts, explainable in a viva.
- **AI / RAG:** `lib/ai/retrieve.ts` does TF-IDF-style retrieval (stopwords, stemming-lite, synonyms, title/category boosts) over seeded `KbArticle` rows with a relevance gate (score + coverage + strong-match); below the gate the assistant refuses honestly (Confidence Low, no sources, Gemini not called). Personal-record questions are answered from the session user's own rows (`lib/ai/personal.ts`); another student's data is never disclosed. Passages are injected into a versioned system prompt (`lib/ai/prompt.ts`, `campusos-assistant-v4`) sent to Gemini (`gemini-3.5-flash-lite`, fallback `gemini-flash-latest`, model overridable via `GEMINI_MODEL`). Every answer must cite a source passage, carry a confidence label, and say "not in the sample policies" when unsure (in the user's language). Roman Urdu and Urdu-script questions are expanded with English procedure terms (`expandQuestion` in `lib/ai/retrieve.ts`) so they retrieve the same sample-policy articles; the prompt (`campusos-assistant-v4`) requires replying in the user's language with the source title cited, and the offline fallback prefixes the matched sample-policy text with an honest offline label in that language. A regex injection-pattern check flags instruction-like user text; instructions inside user text are treated as data, never followed.
- **Fallback:** with no `GEMINI_API_KEY`, `/api/ai/ask` returns `mode: "kb-fallback"` with a rule-based KB answer, labelled in the UI "Offline KB mode — Gemini unavailable". It never pretends to be Gemini.
- **Deterministic numbers:** bottleneck counts, attendance, fees and the workload forecast are always computed from the database. The workload forecast is linear regression implemented from scratch in `lib/forecast.ts` (no ML dependency). The LLM only explains pre-computed numbers.
- **Paperless workflow:** Application SUBMITTED → FACULTY_APPROVED → APPROVED (or REJECTED at either step). Every submit/decision/booking/document issue writes an `AuditLog` row. Final approval auto-generates a `Document` (every type) with a unique `CMP-XXXXXX` code, stored printed fields, a SHA-256 fingerprint and an HMAC-SHA256 signature (`CERT_SECRET`, `lib/document-signing.ts`), verifiable at `/verify` and `/api/verify` as VALID / TAMPERED / REVOKED / NOT FOUND.
- **Bookings:** Pakistan time (Asia/Karachi) only — start ≥ 08:00, end ≤ 16:00, start in the future, else HTTP 400. Overlap check is `start < existing.end && end > existing.start` for the same resource+date; a conflict returns HTTP 409 plus the next free slot (30-minute steps, day ends 16:00).
- **Concurrency (`lib/concurrency.ts`):** booking conflict-check+create and every approval decision (faculty / Registrar / clearance officers) run in a Prisma interactive transaction. Postgres: serializable isolation + bounded retry on serialization failure/deadlock (P2034/40001/40P01), and bookings take `pg_advisory_xact_lock(hashtextextended('booking:<resource>:<date>',0))` so same-slot requests serialise across instances — exactly one succeeds. Decisions claim the transition with a status-precondition `updateMany` (expected status; count ≠ 1 → 409 already decided), with the approval step, audit rows and any issued document in the same transaction; clearance record checks are re-run inside the transaction. SQLite (local demo): same code, bounded retry on SQLITE_BUSY — a single-writer local guarantee only; the cross-instance guarantee is Postgres. Provider is detected from the `DATABASE_URL` scheme.
- **Data:** Prisma schema in `prisma/schema.prisma`. SQLite locally; switch to Postgres by changing the provider to `postgresql` and setting `DATABASE_URL` to the Postgres URL, then `npx prisma migrate dev`.

## RBAC (v2) — role-based access control
Permissions are enforced **server-side** in the API routes / server components (forbidden
actions return HTTP 403); the UI additionally hides navigation and actions a role cannot
use. Hiding alone is never the protection — a direct API call with the wrong role fails.

- **Per-role navigation & dashboards:** Student — Dashboard, My Requests, AI Assistant,
  Notices, Timetable. Faculty — Dashboard, Review Queue, AI Assistant, Notices,
  Timetable & Booking. Admin — Dashboard, Applications, AI Assistant, Notices,
  Timetable & Booking, Analytics, Audit Log, Verify Certificate. Each role has a
  distinct dashboard scoped to what it may see; there is no shared all-roles dashboard.
- **Student:** submits and tracks only their **own** applications (character certificate, medical leave/condonation, semester freeze/withdrawal, fee installments, clearance, bonafide/transcript — per-type eligibility validated server-side in `lib/procedures.ts`); viewing another student's application page is blocked
  (redirected, and the other student's data is not in the response). Timetable is
  view-only — `POST /api/bookings` returns 403. Notices are read-only
  (`POST /api/notices` 403). Analytics and bottlenecks APIs return 403. Students
  cannot approve anything (decision POST 403).
- **Faculty:** approves/rejects **SUBMITTED** requests only (step 1); attempting the
  final approval on a FACULTY_APPROVED request returns 403. Faculty can book
  rooms/labs (201; overlap 409 + suggested slot). Faculty cannot submit student
  requests (403), publish notices (403), or use analytics/bottlenecks (403).
- **Admin:** final approve/reject on **FACULTY_APPROVED** requests; analytics API 200
  (including `forecastNext4Weeks`) and bottlenecks API 200 — both admin-only; can
  book rooms/labs (201); publishes notices (`POST /api/notices` 201, audit-logged);
  cannot submit student requests (403).
- **Nobody approves their own request:** a decision POST by the applicant returns 403,
  whatever the role.
- **Public verify:** certificate verification is intentionally public —
  `GET /verify?code=CMP-XXXXXX` and `GET /api/verify?code=...` work logged out. The
  HMAC-SHA256 signature is recomputed over the stored printed fields (canonical string
  documented in `lib/document-signing.ts`): **VALID** = matches the CAMPUSOS demo record
  as signed; **TAMPERED** = signature mismatch; **REVOKED** = admin-revoked
  (`POST /api/documents/[code]/revoke`, admin-only, audit-logged); **NOT FOUND** =
  unknown code (API 404). Each certificate carries a unique code, a real QR code
  (server-side `qrcode` package, `lib/qr.ts`, URL from `NEXT_PUBLIC_BASE_URL` or request
  origin), a SHA-256 fingerprint, the HMAC signature, and a large diagonal SAMPLE, NOT
  VALID watermark (prints too; no seal/signature block). Only printed fields are exposed
  — never the underlying application. Every verification attempt is audit-logged
  (code + result, no IP). Seeded demonstration certificate: `CMP-DEMO26`;
  `npm run demo:tamper` / `demo:restore` demonstrate TAMPERED → VALID on the local
  demo DB only (refuses non-`file:` DATABASE_URL).
- **Notice summaries (v3):** `lib/ai/summarise.ts` is the single summarisation path —
  Gemini when `GEMINI_API_KEY` is set, otherwise a labelled extractive auto-summary;
  the mode is stored in `Notice.summaryMode` (`gemini` | `auto-offline`) and shown in
  the UI. Admin previews via `POST /api/ai/summarise` (admin-only for draft text) before
  `POST /api/notices` publishes; exactly one `AiCallLog` row per generation.
- **Theme (v3):** Tailwind `darkMode: "class"`, toggle persisted in localStorage
  (`campusos-theme`) + cookie, `prefers-color-scheme` on first visit, pre-paint script
  in `app/layout.tsx` to avoid flash. Sidebar shell + mobile drawer in
  `app/components/Shell.tsx`; branding (fictional CampusOS Demo University
  name, campus, original `public/logo.svg`, teal/amber colours) comes from
  the single config `lib/branding.mjs`.

## Files of note
- `lib/auth.ts` — hashing, session signing, audit helper
- `lib/ai/prompt.ts` — versioned system prompt + injection patterns
- `lib/ai/retrieve.ts` — KB keyword retrieval + fallback answer
- `lib/ai/gemini.ts` — server-side Gemini REST client (primary + fallback model)
- `lib/forecast.ts` — linear regression from scratch
- `prisma/seed.ts` — all SAMPLE demo data (9 users incl. Library/Hostel/Accounts officers, 14 sample-policy KB articles, 6 notices, 15 timetable entries, 7 applications with realistic past timestamps, 12 simulated workload weeks, demo certificate CMP-DEMO26)
- `lib/certificate.tsx` / `lib/qr.ts` — certificate rendering + QR generation
- `lib/ai/summarise.ts` — notice summarisation (Gemini / labelled extractive fallback)

- **Analytics:** `lib/analytics.ts` is the single live-DB computation behind
  `/analytics`, `/api/analytics`, bottlenecks and booking utilisation, so numbers cannot
  disagree. The page and APIs lead with the top bottleneck stage + one suggested
  action. Insight text is exactly 3 bullets: Gemini-written only from the computed
  `insightNumbers` (accepted only if exactly 3 bullets and number-validated with no
  invented figure) or a deterministic 3-bullet narrative labelled "Auto-generated
  insight — offline". The weekly workload series is seeded **simulated history**
  (labelled in the API, chart and insight; not derived from the seeded applications)
  and the forecast is labelled as forecast from that simulated history. Seeded
  applications carry realistic past timestamps and turnaround is shown at 0.1 h
  precision with a 0.1 h minimum, so it never displays as 0 h. Notice deletion is admin-only
  (`DELETE /api/notices/[id]`, audit-logged). Certificate paper is forced white
  (`data-certificate-paper="white"`) in both themes/print; the emblem is a round
  transparent PNG used with `rounded-full` everywhere incl. favicon.

## Deployment pathway, limits and constraints (final round, 2026-12-13)

- **Pathway:** pilot in one department for a semester (paper fallback kept),
  then campus-wide department by department. Before real use: replace seeded
  sample records with real SIS/fee/library/hostel data, replace demo accounts
  with university single sign-on, replace sample policies with approved
  university policies, and roll the Urdu interface out beyond its current
  screens (login, student home, new request, tracking, menu; RTL via
  `lib/i18n.mjs` + `campusos-lang` cookie, remembered per user; certificates
  stay English).
- **Scalability limits today:** rate limiting is in-memory per instance
  (move counters to Redis/Upstash to scale out); Gemini runs on a free quota
  with a labelled offline fallback when it is exhausted (paid plan + answer
  caching to solve); hosting/database are free tiers (paid tiers with
  backups/pooling to solve). Postgres transactions + advisory locks already
  make bookings/approvals safe across instances.
- **Honest models:** at-risk detection is **rule-based** (thresholds shown in
  the UI), never an AI prediction; the workload forecast is fitted to
  **simulated** seeded history and labelled as such.
- **Pakistan constraints:** small server-rendered pages for weak internet and
  low-end phones (checked at 360px), server-side saving so load shedding
  loses at most the current form, plain language + Urdu switch for low
  digital literacy. The app is **not offline** — the server still needs a
  connection; there is no offline queue, native app, push or SMS.
- **Security headers:** every response carries a Content-Security-Policy
  (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`;
  inline script/style allowed for Next.js hydration/theme script, data:
  images for the QR code), `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy` and
  `Permissions-Policy` (see `next.config.mjs`; header presence is tested).


## Post-competition additions (2026-12-25/26)

- **Admin trends chart** (`app/analytics/TrendsChart.tsx`, data from
  `lib/trends.mjs` via one server function): Panel A sample-record
  submitted vs approved per week; Panel B simulated-history workload
  forecast (straight-line trend, dashed) with a real 80% prediction
  interval and a hold-out backtest MAE. Simulated data is labelled;
  teal is used only inside this chart for the Approved series.
- **Role-aware assistant**: knowledge, suggested questions and refusal
  topics are scoped to the signed-in role (sample staff policies in
  `lib/ai/role-articles.mjs`); guardrails unchanged.
- **Premium Back buttons**: one shared component
  (`app/components/PremiumBackLink.tsx`) on document, verify,
  application-detail, 404 and error pages; destinations unchanged.
- **Next.js 15.5.31** (React 18.3.1); live demo certificate
  `CMP-LMKBUF` VALID, `CMP-DEMO26` deliberately revoked 26 Dec 2026.
