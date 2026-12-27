// Stage 4: concurrency races against REAL Postgres (throwaway CI
// service container), using prisma/schema.production.prisma.
//
// SAFETY: this suite pays a fee and revokes the seeded demo document,
// so it REFUSES to run unless DATABASE_URL is a Postgres URL whose
// host is exactly localhost or 127.0.0.1. It can never be pointed at
// Neon or any hosted/production database. The refusal happens before
// anything is spawned or connected to.
//
// Prerequisites (CI does this; locally only against your own throwaway
// Postgres): prisma generate --schema prisma/schema.production.prisma,
// prisma db push --schema prisma/schema.production.prisma, seed, and
// a production build (next build). Dummy SESSION_SECRET/CERT_SECRET
// must be set in the environment (generated inside CI).
import { spawn } from "node:child_process";

let pass = 0, fail = 0;
function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
  ok ? pass++ : fail++;
}

// ---- Host guard (runs first, before any connection) -------------------
const rawUrl = process.env.DATABASE_URL || "";
let host = "";
try { host = new URL(rawUrl).hostname; } catch {}
const isPostgres = /^postgres(ql)?:\/\//.test(rawUrl);
if (!isPostgres || (host !== "localhost" && host !== "127.0.0.1")) {
  console.error(
    "REFUSED: test-postgres-concurrency only runs against a throwaway " +
    "Postgres on localhost/127.0.0.1 (CI service container). " +
    `DATABASE_URL host is ${host ? `"${host}"` : "missing/unparseable"} — ` +
    "never point this at a hosted or production database.");
  process.exit(2);
}
if (!process.env.SESSION_SECRET || !process.env.CERT_SECRET) {
  console.error("REFUSED: SESSION_SECRET and CERT_SECRET must be set (dummy values in CI).");
  process.exit(2);
}

// ---- Server ------------------------------------------------------------
const PORT = 3121;
const base = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)],
  { stdio: "pipe", env: { ...process.env,
      RATE_LIMIT_AI_ASK_PER_MIN: "500",
      RATE_LIMIT_LOGIN_PER_10MIN: "500" } });
let up = false;
for (let i = 0; i < 60 && !up; i++) {
  try { const r = await fetch(base + "/"); up = r.status === 200; } catch {}
  if (!up) await new Promise((r) => setTimeout(r, 500));
}
if (!up) { server.kill(); console.error("server did not start"); process.exit(1); }

async function req(cookie, method, path, body) {
  const r = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text, headers: r.headers };
}
async function login(id) {
  const r = await req("", "POST", "/api/auth/login", { identifier: id, password: "demo1234" });
  return r.headers.get("set-cookie")?.split(";")[0] || "";
}
const student = await login("SP25-BCS-004");
const faculty = await login("faculty@campusos.demo");
const accounts = await login("accounts@campusos.demo");
const admin = await login("admin@campusos.demo");
check("logins on Postgres", !!(student && faculty && accounts && admin));

// Clearance double-submit / lock: exactly one created.
{
  const body = { type: "CLEARANCE_CERTIFICATE", reason: "Stage 4 PG race" };
  const rs = await Promise.all(Array.from({ length: 6 }, () =>
    req(student, "POST", "/api/applications", body)));
  const created = rs.filter((r) => r.status < 300).length;
  check("PG parallel duplicate clearance x6: exactly one created",
    created === 1, `statuses=${rs.map((r) => r.status).join(",")}`);
}
// Booking conflict: exactly one wins the slot.
{
  const date = new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10);
  const slot = { resource: "Lab 3", resourceType: "LAB", date,
    startTime: "11:00", endTime: "12:00", purpose: "Stage 4 PG booking race" };
  const rs = await Promise.all(Array.from({ length: 6 }, () =>
    req(faculty, "POST", "/api/bookings", slot)));
  const won = rs.filter((r) => r.status < 300).length;
  check("PG parallel booking same slot x6: exactly one succeeds",
    won === 1, `statuses=${rs.map((r) => r.status).join(",")}`);
}
// Approval race: exactly one decision.
{
  const created = await req(student, "POST", "/api/applications",
    { type: "CHARACTER_CERTIFICATE", purpose: "Stage 4 PG approval race", copies: 1 });
  const id = created.json?.application?.id ?? created.json?.id;
  check("PG approval-race application created", !!id, `status=${created.status}`);
  if (id) {
    const rs = await Promise.all(Array.from({ length: 6 }, () =>
      req(faculty, "POST", `/api/applications/${id}/decision`, { decision: "APPROVE" })));
    const won = rs.filter((r) => r.status < 300).length;
    check("PG parallel approvals x6: exactly one decision wins",
      won === 1, `statuses=${rs.map((r) => r.status).join(",")}`);
  }
}
// Payment race: exactly one recorded, balance exactly zero.
{
  const fees = await req(accounts, "GET", "/api/accounts/payments");
  const open = (fees.json || []).find((f) => f.balance > 0);
  check("PG payment-race fee record with balance exists", !!open,
    open ? `balance=${open.balance}` : "none");
  if (open) {
    const rs = await Promise.all(Array.from({ length: 8 }, () =>
      req(accounts, "POST", "/api/accounts/payments",
        { feeRecordId: open.id, amount: open.balance, reference: "Stage 4 PG race" })));
    const won = rs.filter((r) => r.status < 300).length;
    const after = await req(accounts, "GET", "/api/accounts/payments");
    const rec = (after.json || []).find((f) => f.id === open.id);
    check("PG parallel full-balance payments x8: exactly one recorded",
      won === 1, `statuses=${rs.map((r) => r.status).join(",")}`);
    check("PG payment race final balance exactly 0",
      rec && rec.balance === 0 && rec.amountPaid === rec.amountDue,
      rec ? `paid=${rec.amountPaid} due=${rec.amountDue}` : "record missing");
  }
}
// Revocation race on the seeded demo document in the THROWAWAY database.
{
  const rs = await Promise.all(Array.from({ length: 8 }, () =>
    req(admin, "POST", "/api/documents/CMP-DEMO26/revoke",
      { reason: "Stage 4 PG revocation race (throwaway CI database)" })));
  const won = rs.filter((r) => r.status < 300).length;
  const verify = await req("", "GET", "/api/verify?code=CMP-DEMO26");
  check("PG parallel revocations x8: exactly one succeeds, rest conflict",
    won === 1, `statuses=${rs.map((r) => r.status).join(",")}`);
  check("PG throwaway demo document verifies REVOKED after race",
    /REVOKED/.test(JSON.stringify(verify.json)), `status=${verify.status}`);
}
server.kill();
console.log(`\ntest-postgres-concurrency: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
