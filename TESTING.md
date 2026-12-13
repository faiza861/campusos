# CAMPUSOS — Testing

**212 automated tests, all passing** (last verified 2026-12-13 against a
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
npm test               # expect: 212 passed, 0 failed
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

## What the 212 checks cover

| Category | Examples |
|---|---|
| **RBAC / authorisation** | Student/faculty/admin/officer 403s on every protected API; cross-department faculty refusal; nobody approves their own request; officer approves only their own clearance part; admin-only notices/analytics/audit |
| **Clearance blocking & payment** | Unpaid fee balance blocks Accounts clearance server-side; Registrar final approval refused before Library + Hostel + Accounts approve; only the Accounts officer can record a payment; overpayment refused; returned part resubmission |
| **Certificate signing / tamper / revoke** | HMAC-SHA256 over printed fields; `CMP-DEMO26` verifies VALID; edited record verifies TAMPERED then restores to VALID; admin revoke → REVOKED, second revoke 409; unknown code NOT FOUND with no personal data; SAMPLE, NOT VALID watermark present and fitted |
| **Booking concurrency & hours** | Past bookings and times outside 08:00–16:00 Pakistan time rejected; conflict returns 409 with a suggested slot; two simultaneous bookings for one slot → exactly one succeeds |
| **Assistant routing** | How-to questions ("How can I get my character certificate?", "Can I pay my fees in parts?", "What happens if my attendance is short?") return the matching sample policy + source, not the personal record; "What is my attendance?" returns the signed-in student's exact record; another student's data refused |
| **Assistant language & refusal** | Roman Urdu ("hazri kam ho to kya hoga?", "mujhe character certificate kaise milega?") and Urdu-script retrieval with sources; unrelated questions refused with Low confidence and no sources; prompt-injection guardrail flagged |
| **AI honesty guardrails** | Contradictory "Not in sample policies" prefix stripped from grounded answers, genuine refusals untouched (`lib/ai/clean.mjs`); analytics insight validator accepts Gemini formatting/label dates but rejects invented numbers, so the offline label is only shown on a real fallback (`lib/ai/insight-validate.mjs`) |
| **Security** | Production refuses missing/short/example `SESSION_SECRET`/`CERT_SECRET`; 8-hour session expiry; forged/old-format tokens rejected; login throttling; prototype line exactly once in the UI |
| **Analytics correctness** | Turnaround never 0 h; exactly 3 insight bullets quoting only computed numbers; top bottleneck + suggested action first; simulated history labelled as simulated |
| **Docs honesty** | AI disclosure entries present; "sample policies" wording; demo-script scene order; no stale claims |

## Reading a failure

Each line names the check and the observed value, e.g.
`FAIL — student analytics API 403 — status=200`. A failure after changing
seed data usually means the database was not re-seeded before the run.
