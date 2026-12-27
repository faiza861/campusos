# Stage C — varied conditions, expert round (2026-12-27)

Local SQLite only. Reproduce: production build, `npm run seed`, then
`node scripts/test-varied-expert.mjs`, `node scripts/load-local.mjs`,
`node scripts/test-browser-a11y.mjs` (Playwright required for the last;
it skips cleanly with install instructions when absent). Re-seed after
the varied-expert suite — it pays a seeded fee and revokes the local
seeded demo document in the local database only.

## Failure injection (fake Gemini endpoint, switchable modes)

| Case | Expected | Actual |
|---|---|---|
| Gemini OK | Online rewrite, labelled Gemini | pass |
| Gemini quota (429) | Silent labelled offline fallback | pass |
| Gemini malformed JSON | Silent labelled offline fallback | pass |
| Gemini empty candidates | Silent labelled offline fallback | pass |
| Gemini slow (3 s) | Answer arrives, no hang | pass (~3.1 s) |
| Gemini hang | 15 s timeout per model, offline fallback | pass (~30 s, both models) |
| Database unreachable | Login 5xx, no stack trace, process alive | pass |
| Empty retrieval (nonsense) | Honest not-in-records, no invented policy | pass |
| Empty / 22k-char / unicode+emoji question | No crash | pass |
| Asia/Karachi week edges (Sun 23:30, Mon 00:00/00:30 PKT) | Correct Monday buckets | pass |

## Concurrency races (parallel requests)

| Race | Expected | Actual before fix | Actual after fix |
|---|---|---|---|
| Duplicate clearance ×6 | 1 created | 1 | 1 |
| Same booking slot ×6 | 1 succeeds | 1 | 1 |
| Faculty approvals ×6 | 1 decision | 1 | 1 |
| Full-balance payments ×8 | 1 recorded | **7 recorded** | 1 recorded, balance exactly 0 |
| Document revocations ×8 | 1 succeeds | **7 succeeded** | 1 succeeds, rest 409 |

### Bugs found and fixed

1. **Fee payment race** (`app/api/accounts/payments/route.ts`): the
   handler read the fee record, checked the balance, then wrote
   `amountPaid` unconditionally. Parallel full-balance payments all
   passed the balance check and all recorded (audit log showed multiple
   payments for one balance). Fixed with a conditional claim —
   `updateMany` where `amountPaid` still equals the value read; losers
   get `409` and must re-check the balance. Regression test in
   `scripts/test-varied-expert.mjs`.
2. **Revocation race** (`app/api/documents/[code]/revoke/route.ts`):
   parallel revoke calls all succeeded and overwrote each other's
   reason. Fixed with a conditional claim where `revokedAt` is still
   null; losers get `409 already revoked`. Regression test in the same
   suite.

Approval, clearance and booking paths were already transactional
(conditional claim inside a transaction) and held under parallel load.

## Load probe (local only)

60 parallel sessions × 6 requests (login, dashboard, track, notices,
verify, assistant) = 360 requests against one local Next.js instance
on SQLite, login/AI rate limits raised locally for the probe:
p50 ≈ 1.9 s, p95 ≈ 4.6 s, max ≈ 6.3 s, **0 errors**, post-load verify
endpoint consistent. The latency is dominated by parallel password
hashing and SQLite write serialisation on this machine.
**This is not production Postgres and must not be quoted as
production capacity.**

## Cross-browser / devices / accessibility

Chromium (Playwright): viewports 320/360/390/768/1280/1440 px with no
sideways page scroll; body-text contrast 15.4:1 light, 15.6:1 dark;
step tracker and chart/table accessible names present; form fields
labelled; Urdu interface `dir=rtl` at 360 px with no overflow;
keyboard tab stops with visible focus; reduced-motion emulation
honoured. Offline reload fails — there is no service worker; the app
needs a connection (documented limitation, not a regression).

**Firefox and WebKit were not run** — their Playwright browsers are
not installed in this environment and no dependency was added.
To enable: `npx playwright install firefox webkit` (plus
`npm install -D playwright` if the package itself is absent), then
re-run `scripts/test-browser-a11y.mjs`.

## Not verified

Production Postgres behaviour and capacity, real phones, screen
readers (accessible names were checked in the DOM, not with NVDA/
VoiceOver), live Gemini wording, slow-network throttling beyond the
injected Gemini delays, and Firefox/WebKit rendering.
