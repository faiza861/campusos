# CAMPUSOS — Testing

**Six suites, all passing** (re-verified 2026-12-27 on merged main
`cb13422`, Next.js 15.5.31, fresh local seed before each suite):
main **449**, permissions **890**, varied **17**, trends **24**,
premium-back **16**, verify-back **12** — 449 / 890 / 17 / 24 / 16 / 12,
0 failed. Live demo certificate `CMP-LMKBUF` verifies VALID;
`CMP-DEMO26` was deliberately revoked on 26 Dec 2026 during testing and
remains the local seeded fixture. The main suite is one file,
[`scripts/test.mjs`](scripts/test.mjs): it starts the built Next.js server,
signs in as every demo role, and exercises the real HTTP API and pages —
no mocks of the application itself. It prints one `PASS`/`FAIL` line per
check and exits non-zero on any failure.

## Post-competition quality round (2026-12-25)

Answering the judges' feedback — *"Broader testing and further validation
of AI responses and user permissions would improve confidence in wider
use"* — on branch `post-competition` (main/live site unchanged until the
owner approves a merge). No features were added; only tests, fixes for
real bugs those tests found, and documentation. All runs used a local
SQLite test database only; production was never seeded or tested against.

| Suite | Command | Result (2026-12-25) |
|---|---|---|
| Main suite | `npm test` | 449 passed, 0 failed |
| Permissions matrix | `npm run test:permissions` | **890 passed, 0 failed** — every role incl. logged-out × every page/API route, cross-student/department data never returned. Table: [`docs/PERMISSIONS_MATRIX.md`](docs/PERMISSIONS_MATRIX.md) |
| Varied conditions | `npm run test:varied` | **17 passed, 0 failed** — Gemini unreachable → labelled fallback, simultaneous booking (one 201, one 409), double-approval races, repeated clearance Submit ×5 (one created, four 409), large/Unicode/malformed/null inputs |
| AI validation | `npm run validate:ai` | **112 questions: offline 109/112, Gemini-on 109/112** — full rubric, failures and appendix in [`docs/ai-validation.md`](docs/ai-validation.md) |

Re-seed (`npm run seed`) before each suite; they mutate local demo data.

Bugs found and fixed in this round (each covered by the new tests):
notice-summary role bypass, legacy support-note privacy, support-cases
officer 403 consistency, fee-policy questions misrouted to personal fees,
Roman Urdu attendance action request, notices how-to plural, one-day
absence policy routing, Roman Urdu "mahina" retrieval, Gemini fetch
timeout, null-JSON 500, and concurrent duplicate clearance submissions
(check-and-create now transactional).

Role-aware assistant fix (2026-12-25, owner live-screenshot report): the
assistant's knowledge, suggested questions, greeting, clarifying question
and refusal topic lists are now scoped per signed-in role. Sample
faculty/officer/counsellor/admin policy articles live in code
(`lib/ai/role-articles.mjs`) merged with seeded KB articles visible to
that role, so **no production reseed is needed** when this merges.
"Can you tell me about the policies related to faculty?" now answers from
sample faculty policies (department-only review, support/early warning,
booking, no fee data) instead of refusing with the student topic list;
officers get only their own clearance part, counsellor only assigned
cases/private notes, admin final approvals/audit/analytics/support
status only. Covered by 9 new main-suite checks; permissions matrix
re-run 890/0 and varied conditions 17/0 after the fix. Follow-up
(2026-12-25, second owner screenshot, Urdu UI): a generic policy ask with
no role named — "kia tm mjhy policy ky barey mein bta skty ho" — now also
returns the signed-in role's sample policies (EN/Roman Urdu/Urdu, every
role; specific procedures like "attendance policy batao" still go to
retrieval, another role's policies are never substituted), Roman Urdu
short spellings are detected as Roman Urdu, and refusal topic lists are
role-scoped in the answer's language (Roman Urdu/Urdu included, badge
label included). Covered by 6 further main-suite checks (449 total);
permissions 890/0 and varied 17/0 re-run after the fix.

Still **not** done / not claimed: independent validation by external
testers (kit ready in [`docs/USER_TESTING.md`](docs/USER_TESTING.md),
results blank until real students run it), physical-phone testing,
slow-network throttling on a real connection, screen-reader testing, . Small-phone layout was previously
checked in headless Chromium at 360–390 px (not a physical device).

## How to run

```bash
npm install
cp .env.example .env   # set SESSION_SECRET and CERT_SECRET (32+ chars, different)
npx prisma db push
npm run build
npm run seed           # always re-seed first: deterministic demo state
npm test               # expect: 449 passed, 0 failed
```

Notes:

- The suite runs **without a Gemini key** on purpose: it verifies the
  honestly-labelled offline/KB fallback paths, so results are deterministic
  and free. Live Gemini behaviour is verified separately against the
  deployed site.
- Re-seed before every run — several checks (clearance blocking, booking
  conflict, certificate tamper/revoke) mutate demo data.
- `demo:tamper` / `demo:restore` checks run against the local SQLite demo
  database only; the scripts refuse non-local database URLs.

## What the 449 checks cover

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
| **Docs honesty** | Short build note present and detailed disclosure files removed; "sample policies" wording; demo-script scene order; no stale claims |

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

## Next.js current status (2026-12-27)

The app now runs **Next.js 15.5.31** (upgraded post-competition on
`upgrade/next-15`, merged to main; React kept at 18.3.1). Async
`cookies()`/`headers()`/`params`/`searchParams` are in place. All six
suites pass at 449 / 890 / 17 / 24 / 16 / 12. `npm audit` still cannot
run in the build environment (registry audit endpoint blocked), so no
clean-audit claim is made; `npm audit fix --force` has not been run.
The section below is the historical 2026-12-13 record, kept honest.

## Next.js / npm audit (checked 2026-12-13, historical)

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
endpoint returned **403 policy_denied** (re-run 2026-12-13, same result).
No clean-audit claim is made. `npm audit fix --force` was **not** run.

**Laptop audit result (user-reported, run on her laptop 2026-12-13):**
`npm audit` reported **1 critical (next)** and **1 high (postcss)**.
This is her laptop's result, recorded as reported; it was not re-run in
this environment (endpoint denied above) and no audit fix was run. The
critical `next` finding is the unsupported-14.x exposure documented
below; the fix remains upgrading to a supported Next.js after the
competition, not `npm audit fix --force` before the deadline.

### Which Next.js advisories apply to this app (checked 2026-12-13)

Official sources: Next.js support policy (14.x is listed under
"Unsupported Versions"; 15.x Maintenance LTS, 16.x Active LTS),
November 2026 security release (patched 15.5.29 / 16.4.5), and the
advance notice of a security release scheduled **15 Dec 2026**
(eight high, one medium, one low in Next.js, patch on the 16.5.x line).
That release has not happened yet (today is 13 Dec), so its CVE IDs,
affected features and exact patched version **cannot be checked yet**;
no 14.x patch is expected because the line is unsupported. Latest
stable today: 16.5.1; latest patched 15.x: 15.5.29. There is no
patched 14.x to move to.

This app's exposure was checked against the code: App Router, **no
Server Actions** (no `"use server"`), **no `next/image`** or image
optimizer configuration (plain `<img>` + local SVG logo), **no
middleware**, **no rewrites/redirects config**, no custom server
(standard Vercel hosting), React 18.3.1.

Advisories in the 14.2.35 range that **do apply** (at least in part):

- **CVE-2026-23864 (high, RSC denial of service, App Router, no fix on
  13.x/14.x):** applies — this is an App Router app. Mitigations today:
  rate limiting on AI/login routes and Vercel's platform protections;
  the real fix is upgrading to a supported Next.js.
- **Image-optimizer advisories** (CVE-2026-96889 SVG RCE, GHSA-2xp9-vwfh-vxw4
  AVIF RCE, CVE-2025-59471 optimizer DoS): the version range includes
  14.2.35, but the app never calls the optimizer (no `next/image`, no
  `images.formats`/`remotePatterns`, no user-uploaded images, no sharp),
  so there is no known reachable path in this app. They would matter
  immediately if `next/image` were adopted before upgrading.

Advisories that **do not apply** to this app, and why:

- Server Actions DoS/SSRF/disclosure (CVE-2026-94482, CVE-2026-64641,
  CVE-2026-64649, CVE-2026-64643): the app has no Server Actions;
  official wording limits these to apps with at least one.
- Windows-hosted RCE (CVE-2026-75604): production hosting is
  Vercel/Linux, not a Windows server.
- Middleware bypass / WebSocket SSRF / rewrite SSRF and smuggling
  (CVE-2026-44573, CVE-2026-44578, CVE-2026-64645, CVE-2026-29057):
  no middleware, no rewrites, no self-hosted custom server. The older
  middleware bypass CVE-2025-29927 was fixed in 14.2.25, before 14.2.35.
- React2Shell (CVE-2025-55182): affected 15.x/16.x and 14.3 canaries;
  stable 14.2.35 is not in range (14.2.35 was itself the Dec 2025
  out-of-policy patch for CVE-2025-55184 / CVE-2025-67779).
- November 2026 Cache Components / Edge advisories: scoped to
  15.0+/16.x ranges that exclude 14.2.35.

**Upgrade decision (branch attempt, 2026-12-13):** in a separate copy
of the app, `next@16.5.1` + `react@19.2.0` installed successfully
(`--ignore-scripts`, because this machine cannot download Prisma
engines), but `next build` **failed type checking**: async `params`
in dynamic pages/route handlers, synchronous `cookies()` in
`lib/auth.ts`/`lib/lang.ts`, and synchronous `headers()` in
`lib/qr.ts` — exactly the documented Next 15/16 breaking changes.
Fixing those across every route and re-verifying build + all tests +
every role is a migration, not a patch, and it was not completed in
this round. Per the rule "merge only if everything passes", the app
stays on **14.2.35** for the competition; nothing from the branch was
merged.
Upgrading to a supported Next.js (16.5.x, then the 15 Dec patch) is
the first task after the competition. Known breaking changes for that
upgrade: React 19, async `cookies()`/`params`/`searchParams`
(synchronous access removed in 16 — this codebase uses synchronous
`cookies()` and `searchParams`), caching defaults, Turbopack by
default, `middleware` → `proxy`, `next lint` removed.

- simplify-by-role: exact menus per role, role-specific assistant
  suggestions (staff never see student questions), page + API access
  matrix (each role refused other roles' pages/APIs), fees refused for
  faculty in the assistant, officer API returns only their own clearance
  part, My Requests / Notices & Timetable / Booking-Usage tabs, every
  home's "What needs your action" card, faculty support-by-course chart,
  visible workload forecast card with only MAE/RMSE/R² under Details,
  closed support case not reopened for the same reasons, booking
  suggestions only a true replacement kind, no teal/technical labels.

- final round (2026-12-13): security headers present on every response
  (CSP with frame-ancestors, X-Frame-Options, nosniff, Referrer-Policy,
  Permissions-Policy) and public verify still 200/VALID; Urdu interface
  (login, student home, new request incl. character certificate,
  tracking/status words, menu) renders `lang="ur" dir="rtl"` from the
  `campusos-lang` cookie, English unchanged, certificate paper stays
  English LTR, switch remembered per user (cookie + per-user
  localStorage). Urdu screens also screenshot-checked at 360px in
  headless Chromium (login, home, menu drawer, new request, progress,
  track): no sideways scroll. Not a physical phone.
