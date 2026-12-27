# CampusOS operations notes

## CSRF Origin check (`middleware.ts`)

Every state-changing API request (`POST`/`PUT`/`PATCH`/`DELETE` under
`/api/`) passes through `middleware.ts`, which rejects:

1. **Cross-origin requests** — if an `Origin` header is present, its host
   must match the request `host` header **or** the first value of
   `x-forwarded-host` (the public host a proxy such as Vercel forwards).
   Otherwise the request is refused with `403`.
2. **Oversized bodies** — `content-length` over 1 MB is refused with `413`.
3. **Non-JSON bodies** — a body whose content type is not
   `application/json` is refused with `415` (the logout form is exempt).

Requests with no `Origin` header (curl, server-to-server, tests) are not
affected by check 1. The session cookie is also `SameSite=Lax`; this
middleware is defence in depth, not the only CSRF control.

### Emergency switch: `CSRF_ORIGIN_CHECK`

- Default (unset, or any value other than `off`): Origin check **on**.
- `CSRF_ORIGIN_CHECK=off`: disables **only** the Origin comparison.
  The 1 MB size limit and the JSON content-type check still run.

> **Warning:** if the host headers reaching the app are wrong (for
> example a proxy rewrites `host` and does not send a correct
> `x-forwarded-host`), the Origin check will refuse **every**
> state-changing request — on Vercel that means **all logins break**
> (login is a `POST`), along with every form submission, while pages
> still load normally. If that happens after a deployment or proxy
> change, first check the forwarded host configuration; as a temporary
> measure set `CSRF_ORIGIN_CHECK=off` in the host environment and
> redeploy, then fix the host headers and remove the switch. Do not
> leave it off permanently: it removes one CSRF defence layer.

## Known low-severity item: existence oracle (accepted, not fixed)

Some id-based handlers look the entity up before the role/ownership
check, so a signed-in user can distinguish "id does not exist" (`404`)
from "id exists but belongs to someone else" (`403`). This lets an
authenticated user infer that an application/document id exists, but
no content, owner, or status is disclosed. Reviewed in Stage B
(`docs/permissions-expert.md`) and deliberately left as is
(low severity, accepted 2026-12-27). If it is ever revisited, the fix
is to return `404` for both cases in the id handlers.

## Demo mode and moving to a hardened deployment (Stage 1)

The public demo login page lists demonstration accounts and their shared
password, including an Admin account. That is controlled server-side by
`DEMO_MODE`:

- Unset or `DEMO_MODE=true` (default): today's behaviour exactly — the
  demonstration accounts box is shown.
- `DEMO_MODE=false`: the box, the demo password hint and every demo
  identifier are not rendered (English, Roman Urdu assistant answers and
  Urdu), and the account list is never sent to the browser. The accounts
  themselves still exist in the database and can still sign in with the
  demo password until they are re-passworded or deleted — hiding the box
  is not a substitute for the steps below.

### Check first (read-only)

```bash
DATABASE_URL=<the database to inspect> \
SESSION_SECRET=... CERT_SECRET=... \
node scripts/prod-hardening-check.mjs
```

It only reads (SELECT queries), never prints secret values or password
hashes, refuses to run without `DATABASE_URL`, and exits non-zero when
problems exist: users still on the known demo password, unknown/default
role setups, demo certificate rows, and `SESSION_SECRET`/`CERT_SECRET`
that are missing, under 32 characters, example values, or equal to each
other (reported yes/no only). Run it against production from a machine
whose Prisma client was generated for Postgres (`npm run build:prod`
does that); never paste the production `DATABASE_URL` into chat, issues
or commits.

### Order of operations: demo → hardened

1. **Back up first** (Neon point-in-time restore / branch; see Stage 2
   backup plan). Do not start without a restore point.
2. **Create your real Admin account** with a strong unique password and
   sign in with it once to prove it works. Never delete the last admin
   before its replacement is verified.
3. **Re-password or delete every demo account**, in this order:
   Admin (`admin@campusos.demo`) first, then the clearance officers
   (library/hostel/accounts), counsellor, faculty, and finally the demo
   students. Deleting a user also removes their applications, documents
   and records (foreign keys cascade through the schema relations), so
   for accounts whose records must stay, change the password instead of
   deleting.
4. **Protect the demo certificate**: `CMP-LMKBUF` belongs to the demo
   student Ayesha Khan. Deleting that student deletes the certificate
   row and the public Verify page will answer NOT FOUND. To keep
   `CMP-LMKBUF` working, keep that student row and only change its
   password; delete it only if losing the demo certificate is intended.
   `CMP-DEMO26` is a seeded fixture row: outside a demo deployment it
   should not exist (the hardening check flags it).
5. **Set `DEMO_MODE=false`** in Vercel (Settings → Environment
   Variables) and redeploy. Confirm the login page shows no
   demonstration box in English and Urdu.
6. **Re-run the hardening check** against the production database. It
   should report 0 problems (a warning for a deliberately kept
   `CMP-LMKBUF` / demo-domain account is acceptable and expected).
7. Only then share the hardened URL. Keep `DEMO_MODE` unset/`true` only
   on deployments that are intentionally public demos.
