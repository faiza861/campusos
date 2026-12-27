# Stage 3 security & privacy review (abuse resistance)

Branch `hardening/production-readiness`, Stage 3. Defaults keep today's
demo behaviour; every behaviour-changing hardening is behind an
environment variable Faiza sets in Vercel herself. No schema, seed,
API-shape or URL changes. Test suite: `scripts/test-abuse-hardening.mjs`.

## Rate limiting on serverless — audit result

Both limiters were process-memory `Map`s: the shared API limiter
(`lib/rate-limit.mjs:4`) and the failed-login throttle
(`app/api/auth/login/route.ts:16`). On Vercel each warm instance has
its own counters, so an attacker spread across instances gets roughly
`limit × instances` attempts, and a cold start resets the count. The
new test demonstrates this directly: two module instances (standing
in for two serverless instances) do not share a counter.

**Fix implemented (no schema change, opt-in):** `RATE_LIMIT_STORE=db`
switches both limiters to shared counters in the existing `AuditLog`
table (`lib/rate-limit-db.mjs`): action `RATE_LIMIT`/`LOGIN_FAILURE`,
detail = SHA-256 of the key (no raw IP/identifier/user id stored),
count-then-insert serialised per key (Postgres advisory transaction
lock; SQLite transaction locally). The Admin audit page and dashboard
filter these internal rows out (`app/audit/page.tsx:39`). If the DB
store errors it fails closed (429) unless `RATE_LIMIT_DB_FAIL=open`.

Honest limits of this fix: one extra DB write per allowed request;
counter rows accumulate (retention: delete `RATE_LIMIT` rows older
than a day and stale `LOGIN_FAILURE` rows in a scheduled job — not
automated here); `AuditLog` has no index on
`(action, detail, createdAt)`, so counting scans grow with the table.
**Scale-up proposal (needs approval, not implemented):** a dedicated
`RateLimitBucket` table with a unique `(key, windowStart)` and atomic
increment, or Upstash Redis with `@upstash/ratelimit` (new
dependency). Either replaces the AuditLog rows cleanly.

## Findings table

| Area | Finding | Severity | File:line | Fixed / proposed |
|---|---|---|---|---|
| Rate limits | In-memory counters per serverless instance (login throttle + AI/API limits) | Medium | `lib/rate-limit.mjs:4`, `app/api/auth/login/route.ts:16` | Fixed opt-in: `RATE_LIMIT_STORE=db` shared counters, `lib/rate-limit-db.mjs` |
| Cookie flags | Session cookie had HttpOnly + SameSite=Lax but no `Secure`; clear-cookie lacked SameSite | Medium | `lib/auth.ts:59,62` | Fixed opt-in: `SESSION_COOKIE_SECURE=true` adds Secure; clear-cookie now SameSite=Lax always |
| CSRF/origin | Middleware covers all 17 state-changing API handlers (matcher `/api/:path*`); Origin vs host/x-forwarded-host checked; no-Origin requests allowed (browsers always send Origin on POST) | Low | `middleware.ts` | Reviewed; added Sec-Fetch-Site cross-site refusal (`middleware.ts:44`, same emergency switch) |
| Body size | Chunked bodies have no Content-Length and skipped the 1 MB cap + content-type check | Medium | `middleware.ts:38` | Fixed: chunked state-changing requests refused 411 |
| Error leaks | Login errors generic; unknown identifier skipped scrypt, so timing revealed account existence | Low | `app/api/auth/login/route.ts:69` | Fixed: dummy-hash scrypt run for unknown identifiers |
| Error leaks | Existence oracle (404 unknown id vs 403 other student's id) | Low | `docs/OPERATIONS.md:37` | Accepted known item (Faiza's Stage B decision), unchanged |
| Error leaks | Wrong-department faculty error names the applicant's department | Low | `app/api/applications/[id]/decision/route.ts:53` | Proposed only: generic wording (message is user-facing guidance; change needs Faiza's OK) |
| Input lengths | Login identifier/password unbounded before scrypt (hashing-cost amplifier up to the 1 MB body cap) | Medium | `app/api/auth/login/route.ts:41` | Fixed: identifier ≤254, password ≤256, generic 401 |
| Input lengths | Other text fields capped/sliced (notices, comments, support notes, AI question/history, revoke reason, booking purpose) | — | route files | Reviewed, no change |
| Unsafe HTML | Only `dangerouslySetInnerHTML` uses are the constant theme-init script; user text renders as React text | — | `app/layout.tsx:86,96` | Reviewed, no change |
| SSRF / open redirect | Only server-side fetch target is the Gemini base URL from env (operator-controlled, key in header); redirects are fixed internal paths; logout redirects to `/` on own origin | Low | `lib/ai/gemini.ts:5,40` | Reviewed; note: whoever can set `GEMINI_API_BASE_URL` can point the key at another host — treat env access as secret access |
| Audit completeness | Revoke / notice publish+delete / fee payment wrote audit rows after the change via error-swallowing `audit()` — action could exist without its record | Medium | `app/api/documents/[code]/revoke/route.ts:41`, `app/api/notices/route.ts:50`, `app/api/notices/[id]/route.ts:24`, `app/api/accounts/payments/route.ts:111` | Fixed: change + `auditTx` in one transaction |
| Audit completeness | Approvals, clearance decisions, bookings, submissions already audit inside transactions; login/logout and failed logins are not audit-logged | Low | `lib/concurrency.ts` (`auditTx`) | Proposed: audit admin login/logout if Faiza wants it (adds rows per login; failed-login rows exist only in db rate-limit mode, hashed) |
| Headers | CSP (unsafe-inline script/style required by Next hydration + theme script), frame-ancestors none, nosniff, referrer, permissions-policy present; no HSTS/COOP/CORP | Low | `next.config.mjs:9,25,30` | Fixed: COOP/CORP same-origin always; HSTS opt-in `SECURITY_HSTS=true` |
| Session token | HMAC-signed, 8 h expiry inside payload, no server-side revocation list — a stolen cookie works until expiry; rotating SESSION_SECRET ends all sessions | Low | `lib/auth.ts` | Proposed only (revocation needs schema/store) |

## Privacy review (report only, no data changed)

**Stored personal data** (Postgres/Neon in production, SQLite
locally): user name, email, registration number, department,
semester, scrypt password hash; applications with reason/details and
approval comments; issued documents with printed name/reg-no/
department and revocation reason; attendance, marks, fee, library
and hostel records; bookings; support cases with reasons, snapshots,
plans, contact summaries, **counsellor private notes**, student
replies; audit log (actor, action, entity, free-text detail that can
include names/reg-nos, e.g. fee payments and document issue);
AI call log (model, latency, SHA-256 of the question — never the
question text, `app/api/ai/ask/route.ts:96`).

**Who can read what** is server-enforced per role (permissions matrix
+ expert suite): students only their own records; faculty only their
department and never fees; officers only their clearance office;
counsellor only assigned cases; Admin sees support status/dates but
not private notes/contact summaries/plans/replies. Private notes are
only serialised for the case owner
(`lib/support-cases-server.ts:94`) — they never reach the student,
Admin or other faculty in API responses. Public certificate
verification exposes only the printed fields of a code the visitor
already holds.

**Logged:** audit rows above; AI call hashes; public verification
attempts (code prefix + result). No passwords, session tokens or API
keys are logged. Rate-limit rows (db mode) store hashed keys only.

**Gaps / recommendations (proposed, none implemented):**
1. No retention/deletion policy: audit, AI-call and (db mode)
   rate-limit rows grow forever; support-case notes have no
   delete/anonymise path. Decide retention before real student data.
2. Audit detail free text embeds names/reg-nos — fine for a demo,
   minimise if real data arrives.
3. No data-export or account-deletion flow for a student.
4. Backups/exports (Stage 2) contain all of the above — treat dumps
   as personal data, encrypt at rest, limit who can download them.
5. Gemini receives question text + retrieved passages server-side
   when a key is set; personal-record answers are computed from the
   database. Disclose this in any real deployment privacy notice.
6. Demo accounts share one public password until Stage 1's hardened
   order is carried out — the single biggest privacy risk today.
