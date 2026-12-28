# CAMPUSOS — AI-Powered Smart Campus & Paperless University Management System

<div align="center">

**Turning paper forms and repeated office visits into one transparent, role-based digital workflow.**

*My solo, award-winning smart-campus prototype — built around real student, faculty and Registrar journeys in Pakistan.*

[![CI](https://github.com/faiza861/campusos/actions/workflows/ci.yml/badge.svg)](https://github.com/faiza861/campusos/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/Live%20demo-campusos--mauve.vercel.app-23235f)](https://campusos-mauve.vercel.app/)
[![Champion](https://img.shields.io/badge/GenAI%20Mastermind%202026-Champion%2085.15%2F100-c9a227)](https://campusos-mauve.vercel.app/)
[![Frontend](https://img.shields.io/badge/Frontend-Next.js%2015.5.31%20%2B%20React%2018.3.1-6d28d9)](#technology-stack)
[![Backend](https://img.shields.io/badge/Backend-Next.js%20Route%20Handlers-23235f)](#technology-stack)
[![AI](https://img.shields.io/badge/AI-Gemini%20%7C%20Grounded%20%26%20Advisory-0e7c86)](#ai-assistant)
[![Database](https://img.shields.io/badge/Database-PostgreSQL%20%2B%20Prisma%205.22-336791)](#technology-stack)
[![Deployment](https://img.shields.io/badge/Deployment-Vercel-000000)](https://campusos-mauve.vercel.app/)

</div>

## Overview

**CAMPUSOS** is my paperless university-management system for the everyday journeys
students usually complete through paper forms, queues and repeated office visits.
I designed it so a student can submit an application once, follow exactly where it
is, and receive a digitally signed, QR-verifiable document after the named staff
and Registrar approvals are complete. Department faculty, Library, Hostel and
Accounts officers, a counsellor and the Admin/Registrar each work from a short,
role-specific dashboard, while my grounded AI Campus Assistant answers policy and
personal-record questions in **English, Roman Urdu and Urdu** — only from labelled
**sample policies** and the signed-in user's own records, with sources and
confidence shown.

**🏆 GenAI Mastermind 2026 Champion — 85.15/100.** I entered CAMPUSOS as my solo
entry for the DATUM Society competition (Problem Set 04). I am **Faiza Qayyum**, a
Computer Science student at CUI Sahiwal, and the project was cited for real-world
AI architecture, functional completeness and the 3-minute demonstration.

> **Project status and scope.** CAMPUSOS is a student competition project and a
> working prototype, not an official university system. The university in the app,
> **CampusOS Demo University**, is fictional; every record and policy is
> sample/simulated data, and every certificate carries a **SAMPLE, NOT VALID**
> watermark. The login page carries the disclaimer *"Student competition project.
> Not an official university system."* This project is not affiliated with any
> real university, and a real deployment would need that institution's own records,
> approved policies and single sign-on.

**Live demo:** <https://campusos-mauve.vercel.app/> ·
**Verify a certificate:** <https://campusos-mauve.vercel.app/verify> (try `CMP-LMKBUF`) ·
**Evaluator walkthrough:** [docs/evaluator-instructions.md](docs/evaluator-instructions.md)

---

## Contents

- [Overview](#overview)
- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Demo accounts](#demo-accounts)
- [Roles and permissions](#roles-and-permissions)
- [AI assistant](#ai-assistant)
- [Certificate verification](#certificate-verification)
- [Architecture and stack](#architecture-and-stack)
  - [Technology stack](#technology-stack)
  - [Security design principles](#security-design-principles)
- [Validation and testing](#validation-and-testing)
- [Security and hardening](#security-and-hardening)
- [Run it locally](#run-it-locally)
- [Environment variables](#environment-variables)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [How I built it](#how-i-built-it)
- [Limitations](#limitations)
- [License](#license)
- [Author](#author)

---

## What it does

| Module | What it covers |
|---|---|
| **Digital administrative workflows** | Seven request types — character certificate, medical leave / attendance condonation, semester freeze, semester withdrawal, fee installment/concession, clearance, bonafide/transcript — each with per-type fields, server-side eligibility checks, a named approval chain (department faculty → Registrar), status timeline with deadlines, and a searchable audit history. |
| **Clearance from real office records** | Library, Hostel and Accounts officers each decide only their own part, from seeded office records — no self-declared checkboxes. An unpaid fee balance blocks the Accounts part and the Registrar's final approval until the Accounts officer records the payment. Returned parts can be resubmitted. |
| **Smart academic support** | Course-wise attendance (any lecture/lab component below 80% warns, even if the overall average is higher), rule-based early-warning lists, and student support cases (department queue → assigned teacher/counsellor → contact → plan → follow-up → closed) with private notes visible only to the case owner. |
| **Rooms, timetable and notices** | Weekly timetable, notices with labelled AI/offline summaries, and room/lab/equipment booking inside campus hours (08:00–16:00 Asia/Karachi) with conflict detection and a suggested free slot. |
| **Admin analytics** | Database-computed counts, turnaround, pending aging, attendance/fee risk and booking utilisation, plus an honest two-panel trends chart: sample-record requests on one axis, and a clearly labelled simulated-history workload forecast (straight-line trend, real 80% prediction interval, backtest MAE 4.25 requests/week) on the other. The forecast is **not** machine learning, and at-risk detection is **rule-based**, not AI prediction. |
| **English / اردو interface** | Language switch remembered per user, right-to-left layout for login, student home, new request, tracking and menu. Certificates stay in English; some dynamic sentences remain English in Urdu mode. |

Every role gets its own short menu and dashboard, and every home page opens with
"What needs your action" (at most three items). Permissions are enforced on the
server, not just hidden in the UI.

## Screenshots

Sample data, fictional branding. Full set in
[design-screenshots/](design-screenshots/README.md).

| Student dashboard | AI Assistant (Roman Urdu) | Admin analytics |
| --- | --- | --- |
| ![Student dashboard](design-screenshots/03-student-dashboard.png) | ![AI Assistant](design-screenshots/05-ai-assistant-roman-urdu.png) | ![Admin analytics](design-screenshots/08-admin-analytics.png) |

| My Requests + Smart Request | Clearance detail | Verify VALID |
| --- | --- | --- |
| ![My Requests](design-screenshots/04-my-requests.png) | ![Clearance detail](design-screenshots/06-clearance-detail.png) | ![Verify VALID](design-screenshots/10-verify-valid.png) |

## Demo accounts

Password for every demo account: `demo1234`. Students sign in with their registration
number; staff sign in with email.

| Role | Sign in with | Sample person |
|---|---|---|
| Student | `SP25-BCS-004` | Ayesha Khan, Computer Science |
| Faculty | `faculty@campusos.demo` | Dr. Bilal Ahmed, Computer Science |
| Faculty (SE) | `faculty.se@campusos.demo` | Dr. Sara Malik, Software Engineering |
| Library Officer | `library@campusos.demo` | Ms. Amina Tariq |
| Hostel Officer | `hostel@campusos.demo` | Mr. Imran Sheikh |
| Accounts Officer | `accounts@campusos.demo` | Ms. Nadia Aslam |
| Counsellor | `counsellor@campusos.demo` | Ms. Fatima Noor |
| Admin (Registrar) | `admin@campusos.demo` | Admin Office |

Two extra seeded students make the clearance flow easy to try: **Usman Ali**
(`SP25-BCS-011`) has an unpaid balance of PKR 42,500, so his Accounts clearance is
blocked until payment is recorded; **Fatima Zahra** (`FA24-BSE-021`) has a clearance in
progress with the Library part returned.

> ⚠️ **These demo accounts are public by design** so evaluators can try every role,
> including Admin. Before any real deployment they must be re-passworded or deleted and
> `DEMO_MODE=false` set — the exact order is in [docs/OPERATIONS.md](docs/OPERATIONS.md).
> Hiding the demo box alone does not stop demo logins.

The live demonstration certificate is **`CMP-LMKBUF`** (verifies VALID). The earlier
code `CMP-DEMO26` was deliberately revoked on 26 Dec 2026 and verifies REVOKED; it
remains only as a local seed/test fixture.

## Roles and permissions

Seven roles plus anonymous, enforced server-side on every page and API route
(full matrix: [docs/PERMISSIONS_MATRIX.md](docs/PERMISSIONS_MATRIX.md)).

- **Student** — own requests, progress, support case, assistant, notices/timetable.
  Cannot see another student's data, including through the assistant.
- **Faculty** — own-department review queue, student support, room booking, assistant.
  No fee data, no other departments.
- **Library / Hostel / Accounts officers** — only their own clearance part.
  Fee records reach only the student, Accounts and Admin.
- **Counsellor** — assigned cases only; private notes are owner-only.
- **Admin (Registrar)** — applications, bookings, analytics, audit log, assistant.
  Sees support-case status and dates only, never private notes.
- **Anonymous** — certificate verification only.
- Nobody can approve their own request.

## AI assistant

The assistant (`/assistant`) answers in **English, Roman Urdu and Urdu**, scoped to the
signed-in role, and never approves, changes or deletes anything.

- **Grounded answers.** Policy answers come only from labelled sample policies and
  role-scoped staff articles, with the source cited, one confidence value, and a
  "Why this answer" panel showing the exact passage used. Below the relevance
  threshold it honestly says the answer is not in the sample policies.
- **Two honest modes.** Offline, answers are an intro plus 3–6 bullets split only from
  the article's own sentences, labelled *"Answered from sample policies (no AI model
  used)"*. Online, Google Gemini may only rewrite that same article into bullets in the
  user's language; the server rejects any invented number, percentage, role, office,
  action or promise and silently falls back to the offline format. Online answers are
  labelled *"Answered by Gemini from sample policies"*. Gemini is never faked.
- **Personal answers** (attendance, fees, request status) are computed from the
  signed-in user's own records only; asking about another student is refused.
- **Smart Request.** One sentence in English, Urdu or Roman Urdu suggests a request
  type and fills form fields for the student to review. It writes nothing, never
  submits or approves, and never ticks declaration checkboxes.
- **Guardrails.** Action requests ("Will you approve my application?", including
  compound question-plus-imperative forms) are refused in all three languages;
  prompt-injection and out-of-scope questions are refused without leaking data.
- **Privacy.** Chat is kept only in the browser tab for the visit and is not saved on
  the server. Per question the server stores only a one-way hash with model, latency
  and fallback flag — never the question or answer text. When Gemini is enabled, the
  question and cited passages are sent to Google Gemini. Details:
  [docs/PRIVACY_NOTE.md](docs/PRIVACY_NOTE.md).

Gemini runs server-side only (`gemini-3.5-flash-lite`, fallback `gemini-flash-latest`;
embeddings for retrieval with keyword fallback). The app works with no key at all in
the labelled offline mode.

## Certificate verification

On final approval the **system** — not the AI — automatically generates the document
(certificate or approval letter) and signs it server-side: an unkeyed SHA-256
fingerprint plus an HMAC-SHA256 signature over the printed fields, with a QR code
linking to the public `/verify` page. Verification recomputes both digests and reports
exactly one of **VALID**, **TAMPERED**, **REVOKED** or **NOT FOUND**, disclosing only
the printed fields. Admin revocation is audit-logged. Keep `CERT_SECRET` stable —
rotating it without the `CERT_SECRET_PREVIOUS` window makes existing documents verify
as TAMPERED (rotation procedure in [docs/OPERATIONS.md](docs/OPERATIONS.md)).

## Architecture and stack

I use two diagrams together for a clear and complete understanding of the
project: the **overview diagram** shows the whole project at a glance, and the
**layered diagram** below it shows the detailed system architecture, layer by
layer.

### Project overview — the whole project at a glance

![CAMPUSOS project overview diagram. A mobile-first browser client in English, Roman Urdu and Urdu with light and dark themes connects over HTTPS to a Next.js 15 App Router application with server-enforced role-based access control, approval workflows and HMAC-signed QR documents. A grounded AI layer retrieves from labelled sample policies and uses Google Gemini server-side only with validated rewrites and a labelled offline fallback. Prisma 5 connects to SQLite locally and PostgreSQL on Neon in production. Vercel auto-deploys the main branch and GitHub Actions runs CI.](docs/assets/campusos-overview-architecture.svg)

*Overview: how the browser, the Next.js application, the grounded AI layer,
the database and deployment fit together.*

### Detailed system architecture — layer by layer

![CAMPUSOS system architecture. Six layers: users and role-based access for students, faculty, Library, Hostel and Accounts officers, counsellor, Admin/Registrar and public certificate verifiers; a mobile-first Next.js 15 and React client with English, Roman Urdu and Urdu RTL interfaces; a Next.js backend with server-enforced role-based access control, approval workflows, clearance offices, booking conflict detection, HMAC-signed QR documents, audit and analytics; a grounded AI layer with a topic registry, retrieval over labelled sample policies, server-side-only validated Gemini rewrites, labelled offline fallback and privacy guardrails; Prisma 5 data access with SQLite locally and PostgreSQL on Neon in production; and delivery through Vercel and GitHub Actions CI, with Google Gemini as the only external AI service.](docs/assets/campusos-architecture.svg)

*Detailed view: the same system split into its six layers — users, client,
backend, grounded AI, data, and delivery & external services.*

*Latest deployment: <https://campusos-mauve.vercel.app/> — Vercel auto-deploys the
`main` branch; GitHub Actions runs CI on every push and pull request.*

### Separate architecture files

- [Project overview diagram (SVG)](docs/assets/campusos-overview-architecture.svg) — the whole project at a glance.
- [Detailed system architecture diagram (SVG)](docs/assets/campusos-architecture.svg) — the layered, layer-by-layer view.
- [Architecture notes and editable Mermaid source](docs/architecture-notes.md) — component responsibilities, data flow, trust boundaries, and workflow diagram.

### Technology stack

Versions below are the ones actually resolved in `package.json` /
`package-lock.json` (Node 20 from `.nvmrc`) — nothing here is aspirational.
There is deliberately no separate frontend/backend repository, no auth
library, no chart library and no test framework: the Next.js application,
hand-written SVG/CSS and custom Node test suites cover those layers, which
keeps the dependency surface small (five runtime dependencies).

| Layer | Technology (verified version) | Purpose in CampusOS |
|---|---|---|
| **Frontend** | Next.js 15.5.31 App Router, React 18.3.1, React DOM 18.3.1, TypeScript 5.9.3 | Server-rendered pages plus interactive client components for every role dashboard; one codebase serves UI and API |
| **Frontend styling** | Tailwind CSS 3.4.19, PostCSS 8.5.34, Autoprefixer 10.7.1, hand-written CSS/SVG | Mobile-first responsive design, light/dark themes, English/اردو RTL layouts, premium back buttons, step trackers and the admin trends chart (no chart library) |
| **Frontend typography** | `next/font` — Inter, Source Serif 4, Noto Nastaliq Urdu | Self-hosted fonts with `display: swap`: Inter for UI text, Source Serif 4 for headings/certificates, Noto Nastaliq Urdu for Urdu script |
| **Backend** | Node.js 20, Next.js route handlers (`app/api/**`), middleware | JSON APIs, server-enforced role-based access control, transactional approval/booking decisions, rate limiting and request guards (origin, content-type, 1 MB body cap) |
| **AI / GenAI** | Google Gemini API, server-side only — `gemini-3.5-flash-lite` (primary), `gemini-flash-latest` (fallback); `gemini-embedding-001` embeddings with `text-embedding-004` fallback | Grounded assistant answers from labelled sample policies, Smart Request classification and validated answer rewrites; every Gemini failure falls back to a labelled offline answer, never a faked one |
| **AI retrieval & safety** | Hybrid keyword + embedding retrieval with cosine similarity, deterministic routing and action-request guardrails (hand-written, in `lib/ai/`) | Role-scoped sources and confidence on every answer, refusal of action/injection/other-student requests, hash-only question logging (see [docs/PRIVACY_NOTE.md](docs/PRIVACY_NOTE.md)) |
| **Database** | Prisma ORM 5.22.0 (`@prisma/client` + `prisma`), SQLite locally, PostgreSQL on Neon in production | One data model with two synced schemas (`prisma/schema.prisma`, `prisma/schema.production.prisma`); serializable transactions and advisory locks on Postgres so simultaneous decisions produce exactly one winner |
| **Authentication** | Node `crypto` — scrypt password hashing, HMAC-signed session cookie | No auth library: `httpOnly`, `SameSite=Lax` cookie with 8-hour expiry inside the signed payload; production refuses missing/short/example secrets |
| **Security** | Middleware + security headers (CSP, `X-Frame-Options: DENY`, COOP/CORP `same-origin`, opt-in HSTS/Secure cookie) | CSRF origin checks, login/AI rate limits, audit logging and the opt-in hardening switches in [docs/OPERATIONS.md](docs/OPERATIONS.md) |
| **Documents** | HMAC-SHA256 signing (Node `crypto`), `qrcode` 1.5.4, print CSS | Digitally signed certificates/letters with QR verification (VALID / TAMPERED / REVOKED / NOT FOUND) and a print-clean full-A4 layout |
| **Tooling** | `tsx` 4.23.15, TypeScript compiler, npm | Database seeding (`prisma/seed.ts`), type checking and script running; `npm run build` generates the Prisma client then builds Next.js |
| **Testing** | Custom Node.js suites in `scripts/test-*.mjs` (no Jest/Vitest), optional Playwright/Chromium browser checks | 19 suites / 2,459 checks: permissions matrix, AI validation, concurrency races, failure injection, hardening guards; browser-a11y checks run locally and skip cleanly in CI, so CI does not verify rendering |
| **CI** | GitHub Actions (`.github/workflows/ci.yml`, `actions/checkout@v6`, `actions/setup-node@v4`, `npm ci`, informational `npm audit`) | Two jobs on every push/PR: build + all suites on SQLite, and concurrency races against a throwaway Postgres 16 service container; dummy in-job secrets only, no production access |
| **Deployment** | Vercel (framework preset `nextjs`, production Prisma schema at build), Neon PostgreSQL | Latest deployment <https://campusos-mauve.vercel.app/> auto-deploys the `main` branch; I set the environment variables in Vercel; they are never committed |

Design detail: [ARCHITECTURE.md](ARCHITECTURE.md) ·
[architecture notes and Mermaid source](docs/architecture-notes.md) ·
[architecture diagram (SVG)](docs/assets/campusos-architecture.svg). Booking and approval decisions run in
transactions (serializable isolation and advisory locks on Postgres), so simultaneous
requests for the same slot or decision produce exactly one winner.

### Security design principles

- I keep every secret server-side: the Gemini key, session secret and certificate
  signing secret never reach browser code, and production refuses missing, short
  or example secrets.
- I enforce authorisation on the server for every page and API route — hiding a
  menu item is never the protection. Fee records reach only the student, Accounts
  and Admin, and private counselling notes are visible only to their case owner.
- I treat AI output as advisory and grounded: the assistant answers only from
  labelled sample policies or the signed-in user's own records, cites its source,
  and never approves, changes or deletes anything. Final approvals are human
  decisions, and the **system** — not the AI — generates and signs the document.
- I do not store chat text on the server: each question leaves only a one-way hash
  with model, latency and fallback flag (see
  [docs/PRIVACY_NOTE.md](docs/PRIVACY_NOTE.md)).
- I keep demo and sample data clearly identified, and I never present simulated
  figures as real university records. The workload forecast is labelled simulated
  history, and early-warning detection is rule-based, not AI prediction.
- I make destructive production actions hard to run by accident: the production
  script is dry-run by default and refuses without an explicit flag, typed host
  confirmation and an environment opt-in.


## Validation and testing

Judges asked for broader validation of AI responses, permissions and varied
conditions. That work was done after the competition and merged; the numbers below are
real runs, with failures kept in the linked docs.

- **Test suites:** 19 suites, **2,459 checks passed / 0 failed** locally (SQLite,
  re-seeded before each suite), and CI on `main` is green on both jobs — every suite
  on SQLite, plus clearance/booking/payment/revocation races against a throwaway
  Postgres container. See [TESTING.md](TESTING.md).
- **AI responses:** a 160-question development set scores 137/160 (85.6%, optimistic —
  tuning used it). A frozen 100-question held-out set, committed with its SHA-256
  before tuning and run exactly once, scores **66/100** with 99% groundedness, 1%
  hallucination and no other student's data disclosed. The frozen set must not be
  used for tuning again. Detail: [docs/ai-validation.md](docs/ai-validation.md).
  Earlier evaluations (30-question live-Gemini run, held-out sets, failures kept) are
  in [docs/ai-evaluation.md](docs/ai-evaluation.md).
- **Permissions:** auto-discovered role × route × method matrix plus attack tests
  (IDOR, mass assignment, forged/expired cookies, CSRF origin, malformed/oversized
  bodies, rate limits, certificate flows) — 753 checks. Real bugs found and fixed are
  listed in [docs/permissions-expert.md](docs/permissions-expert.md).
- **Varied conditions:** Gemini failure injection (quota, malformed, empty, slow,
  hang), database failure, Asia/Karachi timezone edges, parallel races (two real race
  bugs found and fixed: fee payments and document revocation), and a local load probe
  (60 parallel sessions, 360 requests, 0 errors — local SQLite, **not** production
  capacity). Detail: [docs/varied-expert.md](docs/varied-expert.md).
- **Independent review:** a blind-review kit and a real-student user-testing kit are
  ready ([docs/USER_TESTING.md](docs/USER_TESTING.md)), but **no external reviewer or
  student results exist yet** — validation so far is by me, not independent.

## Security and hardening

Default behaviour is the public demo. Every hardening that changes what visitors see
or can do is an opt-in environment variable that I set in Vercel:

- `DEMO_MODE=false` — demo accounts/password hints are not rendered anywhere
  (including login JS chunks). Re-password/delete demo accounts first; see
  [docs/OPERATIONS.md](docs/OPERATIONS.md).
- `SESSION_COOKIE_SECURE=true`, `SECURITY_HSTS=true` — Secure cookie and HSTS.
  COOP/CORP `same-origin` headers are on by default.
- `RATE_LIMIT_STORE=db` — shared rate-limit counters (opt-in stopgap, OFF by
  default; production recommendation is a dedicated table or Redis/Upstash).
- `CSRF_ORIGIN_CHECK=off` — emergency switch only if logins break; disables only the
  Origin comparison, never the body-size/content-type checks.
- `CERT_SECRET_PREVIOUS` — certificate key-rotation window.

Also in place: middleware rejects cross-origin, non-JSON and >1 MB state-changing
requests; `scripts/prod.mjs` is dry-run by default and refuses destructive runs
without an explicit flag, typed host confirmation and `PROD_DESTRUCTIVE_ALLOWED=yes`;
`scripts/prod-hardening-check.mjs` is a read-only audit for demo-password users and
secret strength (yes/no only, never values). Security review:
[docs/security-review-stage3.md](docs/security-review-stage3.md). One known
low-severity item is documented and accepted: an authenticated user can infer whether
an application id exists (404 vs 403); no content is disclosed.

## Run it locally

Requires Node 20 (see `.nvmrc`).

```bash
npm install
cp .env.example .env
# In .env, replace BOTH SESSION_SECRET and CERT_SECRET placeholders with fresh
# random values (32+ characters, different from each other):
#   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# There is no fallback secret — the app refuses to run with a missing, short
# or example secret. GEMINI_API_KEY may stay empty (labelled offline mode).
npx prisma db push     # create the local SQLite tables
npm run seed           # load sample demo data and demo accounts
npm run dev            # http://localhost:3000
```

Verify your setup:

```bash
npm run build          # production build must pass
npm run seed && npm test   # main suite — always re-seed before a suite
```

## Environment variables

Names only — never commit real values. `.env.example` documents each one.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLite file locally; Postgres connection string in production |
| `SESSION_SECRET` | Session-cookie signing (32+ chars, required) |
| `CERT_SECRET` | Certificate HMAC signing (32+ chars, required, keep stable) |
| `CERT_SECRET_PREVIOUS` | Optional previous certificate key during rotation |
| `GEMINI_API_KEY` | Optional; empty means labelled offline assistant mode |
| `GEMINI_MODEL` | Optional model override |
| `NEXT_PUBLIC_BASE_URL` | Deployed origin so certificate QR codes are absolute |
| `DEMO_MODE` | Unset/`true` shows demo accounts; `false` hides them |
| `SESSION_COOKIE_SECURE` / `SECURITY_HSTS` | Opt-in Secure cookie / HSTS |
| `RATE_LIMIT_STORE` | `db` enables shared counters; default per-instance memory |
| `CSRF_ORIGIN_CHECK` | `off` disables only the Origin comparison (emergency) |

Production deployment (Vercel + Neon), backup/restore, secret rotation and incident
checklists: [docs/OPERATIONS.md](docs/OPERATIONS.md).

## Project structure

| Path | What lives there |
|---|---|
| `app/` | App Router pages, `app/api/` route handlers, shared components |
| `lib/` | Server logic: auth, navigation, i18n, branding, signing, analytics, AI (`lib/ai/`) |
| `prisma/` | Schemas (SQLite local, Postgres production) and seed |
| `scripts/` | Test suites, AI evaluation, hardening and demo scripts |
| `docs/` | Evaluator, validation, permissions, operations and privacy documents |
| `design-screenshots/` | Screenshot set |
| `.github/workflows/ci.yml` | CI: SQLite suites + Postgres concurrency (no secrets, no deploy) |

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — system design and data flow
- [docs/architecture-notes.md](docs/architecture-notes.md) — layered architecture, trust boundaries and editable Mermaid source
- [docs/assets/campusos-overview-architecture.svg](docs/assets/campusos-overview-architecture.svg) — project overview diagram (whole project at a glance)
- [docs/assets/campusos-architecture.svg](docs/assets/campusos-architecture.svg) — detailed layered system architecture diagram
- [TESTING.md](TESTING.md) — suites, counts and honest limits
- [docs/evaluator-instructions.md](docs/evaluator-instructions.md) — evaluator walkthrough
- [docs/ai-validation.md](docs/ai-validation.md) — held-out evaluation, incl. "What the 66% means"
- [docs/ai-evaluation.md](docs/ai-evaluation.md) — earlier AI evaluation records
- [docs/PERMISSIONS_MATRIX.md](docs/PERMISSIONS_MATRIX.md) — role × page/API matrix
- [docs/permissions-expert.md](docs/permissions-expert.md) · [docs/varied-expert.md](docs/varied-expert.md) — attack and varied-conditions reports
- [docs/OPERATIONS.md](docs/OPERATIONS.md) — deployment, hardening order, backup, incidents
- [docs/PRIVACY_NOTE.md](docs/PRIVACY_NOTE.md) — assistant data handling, code-verified
- [docs/USER_TESTING.md](docs/USER_TESTING.md) — real-student testing kit (results blank)
- [docs/policy-sources.md](docs/policy-sources.md) — sample-policy source notes
- [docs/demo-script.md](docs/demo-script.md) · [docs/video-script-final.md](docs/video-script-final.md) — demonstration scripts

## How I built it

I built CampusOS through AI-assisted development and vibe coding under my
direction, and it won the DATUM Society GenAI Mastermind 2026 (Problem Set 04)
with **85.15/100**. I led the problem choice, direction, scope, quality/UX
judgement, laptop testing and presentation decisions. **Google Gemini** is the
runtime model inside the product.

## Limitations

- Sample data and sample policies throughout; a real deployment needs the
  university's own records, approved policies and single sign-on.
- Not an offline app: sign-in, records and approvals need a server connection.
  When Gemini is unreachable the assistant falls back to labelled offline search.
- Urdu interface covers login, student home, new request, tracking and menu;
  not every staff screen is translated, and there is no voice input.
- Not verified: physical phone, printer and screen reader; Firefox/WebKit rendering
  (browser checks run in Chromium and are skipped in CI); live Gemini wording in the
  latest test rounds (mocked); production Postgres capacity.
- Demo accounts remain public until I complete the hardening order in
  [docs/OPERATIONS.md](docs/OPERATIONS.md).

## Author

**Faiza Qayyum** — I am a Computer Science student at COMSATS University
Islamabad (CUI), Sahiwal Campus.

CampusOS was my solo entry for the DATUM Society GenAI Mastermind 2026
(Problem Set 04), where it was crowned champion with **85.15/100**. I led the
problem choice, product direction, scope, quality and UX judgement, laptop
testing and presentation decisions. I built CampusOS through AI-assisted
development and vibe coding under my direction.

- Live deployment: <https://campusos-mauve.vercel.app/>
- GitHub: [@faiza861](https://github.com/faiza861)

---

<p align="center"><sub><em>I built this independent student prototype to explore AI-assisted, paperless university management for Pakistan.</em></sub></p>
