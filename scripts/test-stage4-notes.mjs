// Stage 4 notes regression: RATE_LIMIT_STORE stays opt-in/OFF by
// default, audit filter dropdowns hide internal counter values, docs
// state the production recommendation and the default COOP/CORP
// headers, and the Postgres concurrency script refuses non-localhost
// databases. No server, no database, no network.
import fs from "node:fs";
import { spawnSync } from "node:child_process";

let pass = 0, fail = 0;
function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
  ok ? pass++ : fail++;
}
const read = (f) => fs.readFileSync(f, "utf8");

// 1. Rate-limit store opt-in, off by default.
delete process.env.RATE_LIMIT_STORE;
const { rateLimitStoreIsDb } = await import("../lib/rate-limit-db.mjs");
check("RATE_LIMIT_STORE unset: db store OFF (memory default)",
  rateLimitStoreIsDb() === false);
process.env.RATE_LIMIT_STORE = "memory";
check("RATE_LIMIT_STORE=memory: db store OFF", rateLimitStoreIsDb() === false);
process.env.RATE_LIMIT_STORE = "db";
check("RATE_LIMIT_STORE=db: db store ON (explicit opt-in)",
  rateLimitStoreIsDb() === true);
delete process.env.RATE_LIMIT_STORE;

// 2. Audit dropdown distinct lists exclude internal counter values.
const audit = read("app/audit/page.tsx");
for (const field of ["actorName", "action", "entity"]) {
  const re = new RegExp(
    `where: \\{ action: \\{ notIn: \\["RATE_LIMIT", "LOGIN_FAILURE"\\] \\} \\}, distinct: \\["${field}"\\]`);
  check(`audit ${field} dropdown excludes RATE_LIMIT/LOGIN_FAILURE`, re.test(audit));
}
check("audit rows stay hidden even with explicit ?action=RATE_LIMIT",
  /AND: \[\s*\{ action: \{ notIn: \["RATE_LIMIT", "LOGIN_FAILURE"\] \} \}/.test(audit));

// 3. Docs: production recommendation + default headers stated clearly.
const ops = read("docs/OPERATIONS.md");
check("OPERATIONS: RATE_LIMIT_STORE=db opt-in and OFF by default",
  /RATE_LIMIT_STORE=db` is \*\*opt-in and OFF by default\*\*/.test(ops));
check("OPERATIONS: production recommendation is dedicated table or Redis/Upstash, not AuditLog",
  /dedicated rate-limit\s+table/.test(ops) && /Redis\/Upstash/.test(ops) &&
  /not\*\* the production\s+recommendation/.test(ops));
check("OPERATIONS: COOP and CORP same-origin on by default",
  /Cross-Origin-Opener-Policy: same-origin/.test(ops) &&
  /Cross-Origin-Resource-Policy: same-origin/.test(ops) &&
  /on by default/.test(ops));
const cfg = read("next.config.mjs");
check("next.config: COOP/CORP same-origin headers present",
  cfg.includes('"Cross-Origin-Opener-Policy", value: "same-origin"') &&
  cfg.includes('"Cross-Origin-Resource-Policy", value: "same-origin"'));

// 4. Postgres concurrency script refuses non-localhost (fake URLs only;
//    the guard must fire before any connection is attempted).
for (const [label, url] of [
  ["hosted host", "postgresql://user:pass@ep-fake-example.neon.tech/db"],
  ["missing DATABASE_URL", ""],
  ["sqlite file URL", "file:./prisma/dev.db"],
  ["lookalike host", "postgresql://user:pass@localhost.evil.example/db"],
]) {
  const r = spawnSync(process.execPath,
    ["scripts/test-postgres-concurrency.mjs"],
    { env: { ...process.env, DATABASE_URL: url,
             SESSION_SECRET: "x".repeat(40), CERT_SECRET: "y".repeat(40) },
      encoding: "utf8", timeout: 30_000 });
  check(`postgres script refuses ${label}`,
    r.status === 2 && /REFUSED/.test(r.stderr + r.stdout),
    `exit=${r.status}`);
}

console.log(`\ntest-stage4-notes: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
