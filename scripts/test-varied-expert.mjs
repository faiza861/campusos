// Stage C varied conditions, expert level: Gemini failure injection
// (quota / malformed / empty / slow / hang), database failure, empty
// retrieval, long/empty/unicode input, Asia/Karachi clock edges, and
// parallel concurrency races (clearance, booking, payments, approvals,
// revocation). Local SQLite only — run a production build + seed first,
// and re-seed afterwards (this suite pays a fee and revokes the local
// seeded demo document CMP-DEMO26 in the LOCAL database only).
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import { pktWeekStart, buildWeeklyTrends } from "../lib/trends.mjs";

let pass = 0, fail = 0;
function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
  ok ? pass++ : fail++;
}
function dotEnv(name) {
  if (process.env[name]) return process.env[name];
  try {
    for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m && m[1] === name) return m[2].replace(/^"|"$/g, "");
    }
  } catch {}
  return "";
}
if (!dotEnv("DATABASE_URL").startsWith("file:")) {
  console.error("Refusing: DATABASE_URL is not a local SQLite file.");
  process.exit(2);
}

// ---- Fake Gemini endpoint with switchable failure modes -----------------
let geminiMode = "ok";
const VALID_REWRITE = [
  "- Faculty members review applications from their own department.",
  "- Faculty members cannot approve their own applications.",
  "- Faculty members record a decision with a comment when returning a request.",
].join("\n");
const fake = http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    const send = (status, payload, type = "application/json") => {
      if (res.destroyed) return;
      res.writeHead(status, { "Content-Type": type });
      res.end(typeof payload === "string" ? payload : JSON.stringify(payload));
    };
    const okPayload = { candidates: [{ content: { parts: [{ text: VALID_REWRITE }] } }] };
    switch (geminiMode) {
      case "quota": return send(429, { error: { message: "quota exceeded" } });
      case "malformed": return send(200, "this is not json{{{");
      case "empty": return send(200, { candidates: [] });
      case "slow": return setTimeout(() => send(200, okPayload), 3000);
      case "hang": return setTimeout(() => send(200, okPayload), 20_000);
      default: return send(200, okPayload);
    }
  });
});
await new Promise((r) => fake.listen(0, "127.0.0.1", r));
const fakeBase = `http://127.0.0.1:${fake.address().port}`;

async function startServer(port, extraEnv) {
  const server = spawn(process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
    { stdio: "pipe", env: { ...process.env,
        SESSION_SECRET: dotEnv("SESSION_SECRET"),
        CERT_SECRET: dotEnv("CERT_SECRET"),
        GEMINI_API_KEY: "test-key-not-real",
        GEMINI_API_BASE_URL: fakeBase,
        RATE_LIMIT_AI_ASK_PER_MIN: "500",
        RATE_LIMIT_LOGIN_PER_10MIN: "500",
        ...extraEnv } });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(base + "/"); if (r.status === 200) return { server, base }; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  server.kill();
  throw new Error(`server on ${port} did not start`);
}

const { server, base } = await startServer(3113, {});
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
check("logins", !!(student && faculty && accounts && admin));

const POLICY_Q = "what are the policies related to faculty of this university";
async function askPolicy() {
  const t0 = Date.now();
  const r = await req(faculty, "POST", "/api/ai/ask", { question: POLICY_Q });
  return { ...r, ms: Date.now() - t0 };
}

// ---- C1: Gemini failure injection ---------------------------------------
geminiMode = "ok";
{
  const r = await askPolicy();
  check("Gemini ok: online rewrite used and labelled",
    r.status === 200 && r.json?.mode === "gemini", `mode=${r.json?.mode}`);
}
for (const mode of ["quota", "malformed", "empty"]) {
  geminiMode = mode;
  const r = await askPolicy();
  check(`Gemini ${mode}: silent offline fallback, labelled, still answers`,
    r.status === 200 && r.json?.mode !== "gemini" &&
      /no AI model used/i.test(JSON.stringify(r.json)) &&
      (r.json?.answer || "").length > 40,
    `status=${r.status} mode=${r.json?.mode} ms=${r.ms}`);
}
geminiMode = "slow";
{
  const r = await askPolicy();
  check("Gemini slow (3s): answer arrives, no hang",
    r.status === 200 && r.ms >= 2500 && r.ms < 20_000, `ms=${r.ms} mode=${r.json?.mode}`);
}
geminiMode = "hang";
{
  const r = await askPolicy();
  check("Gemini hang: 15s timeout reaches offline fallback (<40s, both models)",
    r.status === 200 && r.json?.mode !== "gemini" && r.ms < 40_000,
    `ms=${r.ms} mode=${r.json?.mode}`);
}
geminiMode = "quota"; // keep offline-deterministic for the rest

// ---- C1: empty retrieval / odd input ------------------------------------
{
  const r = await req(student, "POST", "/api/ai/ask",
    { question: "zxqvbnm asdfghjkl qwertyuiop nonsense blorp" });
  check("empty retrieval: honest refusal/clarify, no invented policy",
    r.status === 200 && /not-in-records|clarify|refus/i.test(r.json?.mode || "") && !/35,000|PKR 20/.test(r.json?.answer || ""),
    `mode=${r.json?.mode}`);
}
{
  const r = await req(student, "POST", "/api/ai/ask", { question: "" });
  check("empty question: clean 4xx or clarify, no crash", r.status < 500, `status=${r.status}`);
}
{
  const r = await req(student, "POST", "/api/ai/ask",
    { question: "attendance ".repeat(2000) });
  check("very long question (22k chars): no crash", r.status < 500, `status=${r.status}`);
}
{
  const r = await req(student, "POST", "/api/ai/ask",
    { question: "میری حاضری کتنی ہے؟ 🎓📚 ñoël — attendance?" });
  check("unicode/emoji question: answers, no crash",
    r.status === 200 && (r.json?.answer || "").length > 0, `status=${r.status}`);
}

// ---- C1: clock / timezone edges (unit, Asia/Karachi Monday weeks) -------
check("Sun 23:30 PKT belongs to previous Monday week",
  pktWeekStart("2026-12-27T18:30:00Z") === "2026-12-21",
  pktWeekStart("2026-12-27T18:30:00Z"));
check("Mon 00:30 PKT belongs to new Monday week",
  pktWeekStart("2026-12-27T19:30:00Z") === "2026-12-28",
  pktWeekStart("2026-12-27T19:30:00Z"));
check("exactly midnight PKT Monday starts new week",
  pktWeekStart("2026-12-27T19:00:00Z") === "2026-12-28");
check("invalid date -> null, no throw", pktWeekStart("not-a-date") === null);
{
  const t = buildWeeklyTrends({
    submittedAt: ["2026-12-27T18:30:00Z", "2026-12-27T19:30:00Z"],
    approvedAt: [], forecast: [], now: "2026-12-28T10:00:00Z",
  });
  const total = (t.weeks || t.actual || []).reduce((s, w) => s + (w.applications ?? 0), 0);
  check("week-boundary submissions counted once each across buckets",
    total === 2, `total=${total}`);
}

// ---- C1: concurrency races ----------------------------------------------
// Clearance duplicate submissions in parallel: exactly one created.
{
  const body = { type: "CLEARANCE_CERTIFICATE", reason: "Stage C race" };
  const rs = await Promise.all(Array.from({ length: 6 }, () =>
    req(student, "POST", "/api/applications", body)));
  const created = rs.filter((r) => r.status < 300).length;
  check("parallel duplicate clearance x6: exactly one created",
    created === 1, `statuses=${rs.map((r) => r.status).join(",")}`);
}
// Booking race: exactly one wins the slot.
{
  const date = new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10);
  const slot = { resource: "Lab 3", resourceType: "LAB", date,
    startTime: "11:00", endTime: "12:00", purpose: "Stage C booking race" };
  const rs = await Promise.all(Array.from({ length: 6 }, () =>
    req(faculty, "POST", "/api/bookings", slot)));
  const won = rs.filter((r) => r.status < 300).length;
  check("parallel booking same slot x6: exactly one succeeds",
    won === 1, `statuses=${rs.map((r) => r.status).join(",")}`);
}
// Approval race: parallel faculty approvals, exactly one decision.
{
  const created = await req(student, "POST", "/api/applications",
    { type: "CHARACTER_CERTIFICATE", purpose: "Stage C approval race", copies: 1 });
  const id = created.json?.application?.id ?? created.json?.id;
  check("approval-race application created", !!id, `status=${created.status}`);
  if (id) {
    const rs = await Promise.all(Array.from({ length: 6 }, () =>
      req(faculty, "POST", `/api/applications/${id}/decision`, { decision: "APPROVE" })));
    const won = rs.filter((r) => r.status < 300).length;
    check("parallel approvals x6: exactly one decision wins",
      won === 1, `statuses=${rs.map((r) => r.status).join(",")}`);
  }
}
// Payment race: parallel full-balance payments, exactly one recorded and
// the final balance is exactly zero (never negative / double-counted).
{
  const fees = await req(accounts, "GET", "/api/accounts/payments");
  const open = (fees.json || []).find((f) => f.balance > 0);
  check("payment-race fee record with balance exists", !!open,
    open ? `balance=${open.balance}` : "none");
  if (open) {
    const rs = await Promise.all(Array.from({ length: 8 }, () =>
      req(accounts, "POST", "/api/accounts/payments",
        { feeRecordId: open.id, amount: open.balance, reference: "Stage C race" })));
    const won = rs.filter((r) => r.status < 300).length;
    const after = await req(accounts, "GET", "/api/accounts/payments");
    const rec = (after.json || []).find((f) => f.id === open.id);
    check("parallel full-balance payments x8: exactly one recorded",
      won === 1, `statuses=${rs.map((r) => r.status).join(",")}`);
    check("payment race final balance exactly 0, paid never exceeds due",
      rec && rec.balance === 0 && rec.amountPaid === rec.amountDue,
      rec ? `paid=${rec.amountPaid} due=${rec.amountDue}` : "record missing");
  }
}
// Revocation race on the LOCAL seeded demo document: exactly one wins.
{
  const rs = await Promise.all(Array.from({ length: 8 }, () =>
    req(admin, "POST", "/api/documents/CMP-DEMO26/revoke",
      { reason: "Stage C revocation race (local test database)" })));
  const won = rs.filter((r) => r.status < 300).length;
  const verify = await req("", "GET", "/api/verify?code=CMP-DEMO26");
  check("parallel revocations x8: exactly one succeeds, rest conflict",
    won === 1, `statuses=${rs.map((r) => r.status).join(",")}`);
  check("local demo document verifies REVOKED after race",
    /REVOKED/.test(JSON.stringify(verify.json)), `status=${verify.status}`);
}
server.kill();

// ---- C1: database failure ------------------------------------------------
{
  const bad = await startServer(3114, {
    DATABASE_URL: "file:/nonexistent-dir-stage-c/db.sqlite", GEMINI_API_KEY: "",
  }).catch(() => null);
  if (!bad) {
    check("database failure: server refuses to start rather than serving broken pages", true);
  } else {
    const r = await req2(bad.base, "POST", "/api/auth/login",
      { identifier: "SP25-BCS-004", password: "demo1234" });
    check("database failure: login fails with 5xx, no stack trace leaked",
      r.status >= 500 && !/at Object\.|node_modules|PrismaClientKnown/.test(r.text),
      `status=${r.status}`);
    const home = await fetch(bad.base + "/");
    check("database failure: public page still responds (no process crash)",
      home.status < 600, `status=${home.status}`);
    bad.server.kill();
  }
}
async function req2(base, method, path, body) {
  const r = await fetch(base + path, {
    method, headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, text: await r.text() };
}

fake.close();
console.log(`\nVaried expert: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
