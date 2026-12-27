# Stage B — Expert permissions validation (2026-12-27)

Branch `quality/expert-round`, local SQLite only, seeded demo data.
Reproduce: `npm run seed`, production build, then
`node scripts/test-permissions-expert.mjs` — **753 passed, 0 failed**.

## B1 Auto-discovered matrix
The script walks `app/` and discovers every `page.tsx` and every exported
API handler (`route.ts` GET/POST/PUT/PATCH/DELETE). Each discovered
route+method must exist in the expected-policy matrix (7 roles +
anonymous: STUDENT, FACULTY, LIBRARY_OFFICER, HOSTEL_OFFICER,
ACCOUNTS_OFFICER, COUNSELLOR, ADMIN, ANON) and every matrix entry must
still exist — a new route without a policy entry fails the suite.
14 pages + 26 API handlers were discovered and probed for all 8 actors
(unknown ids / empty bodies; allowed = handler reached, denied =
401 anonymous / 403 signed-in, pages redirect away). No response leaked
`passwordHash` or a stack trace.

## B2 Attack-style tests and findings

| Test | Expected | Actual | Severity |
|---|---|---|---|
| IDOR student A reads/deletes student B application | denied, no B data | pass (403 / redirect) | — |
| IDOR other-department faculty decision | refused | pass (403/409) | — |
| IDOR library officer decides Accounts clearance part; Admin decides office part | refused | pass (403) | — |
| IDOR other student clearance-resubmit | refused | pass (403/409) | — |
| Counsellor private notes in Admin/student support-case payloads | absent | pass | — |
| Officer records support contact; faculty assigns case | refused | pass (403) | — |
| Mass assignment `status/applicantId/role/id` on application create | ignored, own SUBMITTED record | pass | — |
| Mass assignment `role=ADMIN` on notice create | refused | pass (403) | — |
| Negative payment amount | refused | pass (400/409) | — |
| Forged / tampered / garbage / empty session cookie | 401 | pass | — |
| Expired but correctly signed session cookie | 401 | pass | — |
| Cross-role cookie replay (student → analytics) | 403 | pass | — |
| Session cookie flags | HttpOnly + SameSite=Lax | pass | — |
| Method confusion GET revoke, PUT notices | 404/405 | pass | — |
| Non-JSON Content-Type on state-changing API | refused | **was accepted before fix** → now 415 | medium, fixed |
| Malformed JSON | handled, no 500/stack | pass | — |
| Oversized body (>1 MB) | refused | **was accepted before fix** → now 413 | medium, fixed |
| Cross-origin `Origin` header with cookie presented (CSRF) | refused | **was accepted before fix** → now 403 | medium, fixed |
| Same-origin Origin | accepted | pass (201) | — |
| Stored HTML/SQL notice title/body | stored as data, escaped on page | pass | — |
| SQL-ish login identifier/password | generic 401, no SQL error | pass | — |
| Reflected HTML in AI question | not echoed as raw tag | pass | — |
| Existence oracle unknown vs other-student application id | both refused, no stack | pass; note below | low, documented |
| Login error known vs unknown user | identical | pass | — |
| Verify seeded local demo / unknown / malformed code | VALID / NOT_FOUND / handled | pass | — |
| Student revoke; Admin revoke unknown; Admin revoke without reason | 403 / 404 / 400, document untouched | pass | — |
| Login repeated failures; rapid AI ask | 429 | pass | — |

## Bugs found and fixed
1. **No server-side Origin/Content-Type/body-size guard on state-changing
   API routes** (`middleware.ts`, new). The session cookie is
   SameSite=Lax, which stops a browser sending it cross-site, but the
   server itself accepted a cross-origin `Origin`, `text/plain` JSON
   bodies and multi-MB bodies whenever a cookie was presented.
   Fix: middleware on `/api/:path*` rejects cross-origin Origin (403),
   bodies over 1 MB (413) and non-JSON bodies (415; logout form exempt).
   Regression tests are the CSRF/content-type/oversized rows above.
   No API shapes, schema, seed or URLs changed.

## Documented, not changed
- **Existence oracle (low):** handlers with an id look the entity up
  before the role check, so a signed-in user probing an unknown id gets
  404 while another student's real id gets 403 — existence of an id is
  inferable by authenticated users. No record content is disclosed.
  **Accepted as a known low-severity item (Faiza's decision,
  2026-12-27): behaviour left as is.** See `docs/OPERATIONS.md`.
- Rate limiting is in-memory per instance (already documented in
  `lib/rate-limit.mjs`); not a shared-store limit on serverless.

## Not verified
Production Postgres, real phones, screen readers, live Gemini, and
browser-enforced SameSite behaviour (cookie flags verified; cross-site
browser send not simulated). CMP-DEMO26 was only read/revoke-probed on
the local seeded database; production was not touched.
