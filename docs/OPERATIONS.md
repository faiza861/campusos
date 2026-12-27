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

## Dangerous scripts guard (Stage 2)

`scripts/prod.mjs` (behind `npm run db:push:prod` and `npm run seed:prod`)
is **dry-run by default**. Running either command with no extra flags only
prints the target host, what would be erased/changed, and the exact
command for a real run — nothing is executed. A real run requires ALL
THREE, every time:

1. the explicit flag `--execute-destructive`,
2. the typed confirmation `--confirm-host=<database hostname>` matching
   the host inside `DATABASE_URL`, and
3. `PROD_DESTRUCTIVE_ALLOWED=yes` in the **shell** environment. Putting
   it in `.env.production` does not count (the script ignores it there),
   so permission can never be left saved in a file.

```bash
# Dry run (safe, prints the plan):
npm run seed:prod

# Real run (only after a backup, see below):
PROD_DESTRUCTIVE_ALLOWED=yes npm run seed:prod -- \
  --execute-destructive --confirm-host=<your-neon-host>
```

`seed:prod` deletes every row in every app table (users, applications,
documents/certificates including `CMP-LMKBUF`, bookings, notices, audit
log, support cases, …) and replaces them with demo data. `db:push:prod`
syncs tables to `prisma/schema.production.prisma`; it never passes
`--accept-data-loss`, so Prisma itself refuses a push that would drop
data. The guard is covered by `scripts/test-prod-guard.mjs` (fake host,
nothing destructive ever runs in tests).

## Backup and restore (Neon)

- **Point-in-time restore / branching (primary plan):** Neon keeps a
  history of the database; from the Neon console you can create a branch
  from an earlier point in time, or restore the branch to a timestamp
  before a mistake. Before any destructive operation, note the current
  time (Asia/Karachi) and create a named branch (e.g.
  `backup-2026-12-27-before-seed`) so the pre-change state is pinned.
  How far back restore reaches depends on the Neon plan's history
  retention — check it in the console; do not assume it is unlimited.
- **Manual export (secondary, portable):** with the production
  `DATABASE_URL` in a local shell (never in chat or a commit):
  `pg_dump "$DATABASE_URL" -Fc -f campusos-backup.dump` and restore with
  `pg_restore --clean --if-exists -d "$DATABASE_URL" campusos-backup.dump`.
  Store the dump somewhere private — it contains personal records and
  password hashes. Take one before schema changes and before any seed.
- **After an accidental reset/seed:** stop — do not seed again, do not
  let users keep writing to the reset database if you can avoid it.
  1. Note the exact time the destructive command ran.
  2. In Neon, create a branch from just before that time and verify its
     contents (user count, latest application, `CMP-LMKBUF` present).
  3. Either restore the production branch to that point, or point
     Vercel's `DATABASE_URL` at the recovered branch and redeploy.
  4. Re-run `scripts/prod-hardening-check.mjs` and verify `CMP-LMKBUF`
     on the public Verify page before announcing recovery.
  5. Anything written after the restore point is lost; say so honestly
     to affected users instead of silently continuing.
- **Restore drill:** a backup that has never been restored is a hope,
  not a plan. Once, restore a branch/export into a throwaway Neon
  branch and run the hardening check against it. (Not yet done for this
  deployment — recorded honestly.)

## Migration policy

- `db:push:prod` (guarded, above) is acceptable **only** while this is a
  demo/single-operator deployment and the change is additive (new table,
  new nullable column, new index). Always: backup branch first, dry-run
  first, then the real guarded run, then redeploy code that matches.
- Move to **Prisma migrations** (`prisma migrate dev` locally,
  `prisma migrate deploy` in production) as soon as any of these become
  true: real (non-demo) users depend on the data; a change renames or
  drops a column/table; more than one person deploys; or a schema
  change must be reviewed/rolled back. Migrations give a versioned,
  reviewable history that `db push` does not.
- Never edit `prisma/schema.prisma` and `prisma/schema.production.prisma`
  out of sync: they differ only in datasource provider. A schema change
  is not done until both files match and the tests pass on SQLite.

## Incident checklist

### Leaked secret (SESSION_SECRET, CERT_SECRET, DATABASE_URL, API key)
1. Assume it is compromised from the moment it appeared in chat, a
   screenshot, a commit or a log. Do not paste it anywhere to "check".
2. Rotate it (procedure below for SESSION/CERT; for `DATABASE_URL`,
   reset the Neon role password and update Vercel; for the Gemini key,
   create a new key, update Vercel, redeploy, then delete the old key).
3. Redeploy and confirm the app works; check the audit log for actions
   you do not recognise around the leak window.

### Wrongly revoked certificate
1. Revocation is one-way in the UI; there is no un-revoke button.
2. Check the audit log for who revoked it and the recorded reason.
3. Recovery options, in order: (a) if the revocation was a mistake and
   the document must be VALID again, restore the `Document` row from a
   Neon branch/export taken before the revocation (clears
   `revokedAt`/reason) — a database operation, so backup first and
   record it in the audit trail manually; (b) otherwise issue a fresh
   certificate through the normal approval flow and tell the holder the
   old code stays REVOKED. Never edit printed fields to "fix" a
   document — that makes it TAMPERED.

### Unexplained admin action
1. Read the audit log (Admin → Audit Log) for the action, actor and time.
2. If the actor is a demo account, someone used the public demo login:
   re-password/delete demo accounts and set `DEMO_MODE=false`
   (Stage 1 procedure) immediately.
3. If the actor is your real admin and you did not do it: rotate
   `SESSION_SECRET` (ends every session), change the admin password,
   and review recent notices/revocations/approvals for further damage.
4. Preserve evidence (export the audit log / Neon branch) before
   cleaning up.

## Secret rotation

### SESSION_SECRET
Rotating it (new value in Vercel → redeploy) **ends every login session
immediately**: existing cookies fail signature verification and every
user must sign in again. Nothing else breaks; no data is affected. This
is the correct first move after a suspected session/admin compromise.

### CERT_SECRET (with key versioning — implemented, no schema change)
Certificates are signed `HMAC-SHA256(CERT_SECRET, printed fields)` and
the stored signature is bare hex with no key-id column, so rotation uses
a two-key verification window instead of a schema change:

1. Generate the new secret. In Vercel, in the **same** change set
   `CERT_SECRET_PREVIOUS` = the current (old) value and `CERT_SECRET` =
   the new value, then redeploy.
2. Existing certificates keep verifying **VALID** (checked against the
   previous key); every newly issued document is signed with the new
   key. Nothing visible changes for visitors.
3. Keep `CERT_SECRET_PREVIOUS` set until every document signed with the
   old key has expired or been reissued. Then remove it and redeploy —
   from that moment old-key documents report **TAMPERED**.
4. If the old key leaked, step 3 is urgent: while it is set, anyone
   holding it can forge a VALID-looking signature. Reissue live
   documents under the new key, then remove the previous key.
5. Rotating `CERT_SECRET` **without** setting `CERT_SECRET_PREVIOUS`
   makes every existing certificate (including `CMP-LMKBUF`) verify as
   TAMPERED immediately. Only do that deliberately.

Covered by `scripts/test-cert-key-rotation.mjs`. A future schema change
could store a key id per document for multi-key history; it is not
needed for a single rotation window and was deliberately not done.

## Abuse resistance (Stage 3)

Full review: `docs/security-review-stage3.md`. Environment switches
(all default to today's behaviour; set in Vercel, then redeploy):

| Variable | Effect |
|---|---|
| `RATE_LIMIT_STORE=db` | Login throttle + AI/API rate limits count in the shared database (AuditLog rows, hashed keys) instead of per-instance memory, so limits hold across serverless instances. |
| `RATE_LIMIT_DB_FAIL=open` | Only with the above: if the DB counter errors, fall back to memory instead of refusing (429). Default is fail-closed. |
| `SESSION_COOKIE_SECURE=true` | Adds the `Secure` flag to the session cookie. Set on the HTTPS deployment only. |
| `SECURITY_HSTS=true` | Sends `Strict-Transport-Security` (1 year, includeSubDomains). Set only once the domain is permanently HTTPS. |

Two headers are **on by default** (no variable needed, set in
`next.config.mjs`): `Cross-Origin-Opener-Policy: same-origin` (COOP)
and `Cross-Origin-Resource-Policy: same-origin` (CORP). They stop
other sites from opening/embedding CampusOS windows and resources;
they do not affect normal visitors. HSTS and the cookie `Secure`
flag remain opt-in via the variables above.

`RATE_LIMIT_STORE=db` is **opt-in and OFF by default** — leave it
unset for the public demo. It is a stopgap that reuses `AuditLog`
rows as shared counters; that is **not** the production
recommendation. For a real deployment use a dedicated rate-limit
table (with an index and a retention job) or Redis/Upstash, so
counters do not pollute the audit log or add a write to the audit
table per request. Only enable `db` mode if per-instance memory
limits are being abused before that store exists.

Suggested order on Vercel: `SESSION_COOKIE_SECURE=true` and
`SECURITY_HSTS=true` first (verify login still works), then — only
if needed — `RATE_LIMIT_STORE=db` (verify login + assistant still
work; the Admin audit page and its filter dropdowns hide the
internal `RATE_LIMIT` / `LOGIN_FAILURE` counter rows). Retention if
`db` mode is ever on: delete `AuditLog` rows with action
`RATE_LIMIT` older than a day (and stale `LOGIN_FAILURE` rows) in a
scheduled job; they are counters, not audit history.


## Continuous checks (Stage 4)

`.github/workflows/ci.yml` runs on every push and pull request with
**no production access and no real secrets** (dummy secrets are
generated inside the workflow and die with the runner):

1. **SQLite job** — install, generate the Prisma client, build, seed,
   then run every test script (re-seeding before each suite, because
   some suites pay fees / revoke the local seeded demo document).
   `npm audit` runs as an informational step: it prints its result
   and never fails the build.
2. **Postgres job** — a throwaway Postgres service container on the
   runner; `prisma/schema.production.prisma` is pushed to it, seeded,
   and `scripts/test-postgres-concurrency.mjs` runs the clearance
   double-submit, booking-conflict, payment and revocation races
   against real Postgres. That script **refuses to run unless the
   database host is `localhost` or `127.0.0.1`** — it can never be
   pointed at Neon or any hosted database.

`npm audit` result: it could not be run in the Stage 4 authoring
environment (the package registry audit endpoint is blocked there,
`403 policy_denied`, as recorded in earlier stages), so no local
audit numbers are claimed here. The CI informational step is where
the current result is printed on every run; check the workflow log.
Known from the installed tree (Stage: Next 15 upgrade): Next
15.5.31 bundles `postcss@8.4.31`, which public advisories flag; the
project's own postcss is newer. Do not run `npm audit fix --force`.

What CI does **not** prove: production Neon behaviour/capacity,
Vercel env-var effects, real phones, screen readers, Firefox/WebKit
rendering (Playwright browsers are not installed in CI, so
`test-browser-a11y.mjs` skips there), or live Gemini wording.
