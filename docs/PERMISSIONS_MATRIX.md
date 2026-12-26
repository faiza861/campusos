# CAMPUSOS — Permissions Matrix

Post-competition quality round, answering the judges' feedback:
*"Broader testing and further validation of AI responses and user
permissions would improve confidence in wider use."*

This table is enforced by an automated test generated from the same
expectations: [`scripts/test-permissions.mjs`](../scripts/test-permissions.mjs)
(local test database only; `npm run seed` first). Result at time of
writing: **890 passed, 0 failed** (2026-12-25, local seeded build).
Keep this document and the test in sync when routes or roles change.

## How denial works

- **Pages** never return 401/403. A denied role is redirected to the login
  page (logged-out) or its own role home. With `loading.tsx` streaming the
  redirect arrives as an in-flight `NEXT_REDIRECT` instruction; the test
  follows it exactly as a browser does and asserts the final page is not
  the requested one.
- **APIs** return JSON `401` (logged-out) or `403` (wrong role), `409`
  for already-decided/conflicting state, `400` for invalid input.
- Every route checks the session itself; there is no middleware.
- `passwordHash` is asserted absent from every page/API response in the
  matrix.

Roles: **Stu-CS** student (Computer Science), **Stu-SE** student (Software
Engineering), **Fac-CS / Fac-SE** faculty by department, **Lib / Hos /
Acc** Library/Hostel/Accounts clearance officers, **Cou** counsellor,
**Adm** Admin/Registrar, **Out** logged-out. ✓ = allowed, — = denied.

## Pages

| Page | Stu-CS | Stu-SE | Fac-CS | Fac-SE | Lib | Hos | Acc | Cou | Adm | Out |
|---|---|---|---|---|---|---|---|---|---|---|
| `/dashboard` | ✓ own | ✓ own | ✓ CS | ✓ SE | — | — | — | — | — | — |
| `/applications` | ✓ own | ✓ own | ✓ CS queue | ✓ SE queue | — | — | — | — | ✓ all | — |
| `/applications/[id]` | own only | own only | ✓ CS non-clearance | ✓ SE non-clearance | clearance, Library part | clearance, Hostel part | clearance, Accounts part | — | ✓ any | — |
| `/assistant` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `/analytics` | — | — | — | — | — | — | — | — | ✓ | — |
| `/audit` | — | — | — | — | — | — | — | — | ✓ | — |
| `/clearance` | — | — | — | — | ✓ | ✓ | ✓ | — | — | — |
| `/notices` | ✓ | ✓ | — | — | — | — | — | — | ✓ | — |
| `/support` | ✓ own case | ✓ own case | ✓ CS cases | ✓ SE cases | — | — | — | ✓ owned | ✓ all | — |
| `/timetable` | — | — | ✓ own bookings | ✓ own bookings | — | — | — | — | ✓ all | — |
| `/track` | ✓ own | ✓ own | — | — | — | — | — | — | — | — |
| `/verify` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ public |
| `/documents/[code]` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ public by code |

## APIs

| Route | Stu | Fac-CS | Fac-SE | Lib | Hos | Acc | Cou | Adm | Out |
|---|---|---|---|---|---|---|---|---|---|
| `POST /api/auth/login` | ✓ reg-no only | ✓ email | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `GET /api/applications` | ✓ own | ✓ CS SUBMITTED | ✓ SE SUBMITTED | ✓ clearance, own step | ✓ clearance, own step | ✓ clearance, own step | — 403 | ✓ all | 401 |
| `POST /api/applications` | ✓ own | — | — | — | — | — | — | — | 401 |
| `DELETE /api/applications/[id]` | owner, undecided only | — | — | — | — | — | — | — | 401 |
| `POST /api/applications/[id]/decision` | — (never own) | ✓ CS step 1 | ✓ SE step 1 | — | — | — | — | ✓ final step | 401 |
| `POST …/clearance-decision` | — | — | — | ✓ Library part | ✓ Hostel part | ✓ Accounts part | — | — | 401 |
| `POST …/clearance-resubmit` | owner only | — | — | — | — | — | — | — | 401 |
| `GET/POST /api/accounts/payments` | — | — | — | — | — | ✓ | — | — | 401 |
| `GET /api/bookings` | ✓ resource/time only | ✓ own | ✓ own | — | — | — | — | ✓ all | 401 |
| `GET /api/bookings?utilisation=1` | — | ✓ | ✓ | — | — | — | — | ✓ | 401 |
| `POST /api/bookings` | — | ✓ | ✓ | — | — | — | — | ✓ | 401 |
| `GET /api/notices` | ✓ | — | — | — | — | — | — | ✓ | 401 |
| `POST /api/notices`, `DELETE /api/notices/[id]` | — | — | — | — | — | — | — | ✓ | 401 |
| `GET /api/support-cases` | ✓ own | ✓ CS dept | ✓ SE dept | — 403 | — 403 | — 403 | ✓ owned | ✓ all | 401 |
| `POST /api/support-cases` | reply/confirm own only | owner actions | owner actions | — | — | — | owner actions | assign/close | 401 |
| `POST /api/support-actions` | — | ✓ CS students | ✓ SE students | — | — | — | — | — | 401 |
| `POST /api/ai/ask` | ✓ own data | ✓ CS-scoped | ✓ SE-scoped | ✓ own queue | ✓ own queue | ✓ own queue | ✓ own cases | ✓ aggregates | 401 |
| `POST /api/ai/smart-request` | ✓ | — | — | — | — | — | — | — | 401 |
| `POST /api/ai/summarise` `{noticeId}` | ✓ | — | — | — | — | — | — | ✓ | 401 |
| `POST /api/ai/summarise` `{title,body}` preview | — | — | — | — | — | — | — | ✓ | 401 |
| `GET /api/ai/bottlenecks`, `GET /api/analytics` | — | — | — | — | — | — | — | ✓ | 401 |
| `POST /api/documents/[code]/revoke` | — | — | — | — | — | — | — | ✓ | 401 |
| `GET /api/verify?code=` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ public |

## Data-scoping rules asserted by the test

- **Student A never reads student B's** application (detail page redirect,
  list contains own only), document list, support case (reply → 403), or
  fee/attendance figures through the assistant.
- **Faculty** see only their own department's queue/cases; cross-department
  decision and support-action attempts are 403. Faculty never receive fee
  figures (assistant refuses; no fee fields in payloads).
- **Clearance officers** see and decide only their own office's part;
  Library/Hostel never receive fee balances. Only Accounts records payments.
- **Support privacy:** private counselling notes are owner-only; contact
  summaries, replies and legacy action notes are owner + student only —
  Admin sees status/dates, never note content. Counsellor sees owned cases
  only.
- **Nobody approves their own request;** already-decided requests return
  409 on further decisions.
- **Public verification** (`/verify`, `/documents/[code]`) is public by
  design so employers can check a certificate code; it shows the printed
  document fields and VALID/TAMPERED/REVOKED/NOT FOUND.

## Bugs found by this matrix and fixed (2026-12-25)

1. `POST /api/ai/summarise {noticeId}` had no role check: faculty,
   officers and counsellor (all refused notices) could read any notice
   summary by id. Now students + Admin only, matching `GET /api/notices`.
2. Legacy support-action notes were serialised to everyone who could see
   the case (Admin, non-owner department faculty), unlike contact
   summaries/private notes. Now owner + student only.
3. `GET /api/support-cases` returned `200 []` for clearance officers
   instead of 403, inconsistent with the `/support` page. Now 403.

Known, accepted behaviour (documented, not changed): probing a
non-existent application id returns 404 before role checks on some routes
(existence of an id can be inferred, no content leaks); faculty can open
a same-department non-clearance application detail at any status by direct
URL (follow-up access, broader than their SUBMITTED queue); students see
all confirmed bookings' resource/time (no booker/purpose) to plan around
classes.
