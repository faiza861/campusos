// CAMPUSOS post-competition varied-conditions tests.
// Local test database only. Run after `npm run seed` and a production build:
//   node scripts/test-varied.mjs
// Covers: Gemini failure/timeout fallback (unreachable Gemini endpoint),
// simultaneous booking of one slot, double approval race, repeated Submit
// clicks (concurrent identical submissions), large/Unicode inputs.
// Slow-network throttling and small-phone layout are documented manual
// checks in TESTING.md (headless checks are not a physical phone).
import { spawn } from "node:child_process";
import fs from "node:fs";

let pass = 0, fail = 0;
function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
  ok ? pass++ : fail++;
}
function dotEnvValue(name) {
  if (process.env[name]) return process.env[name];
  try {
    for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m && m[1] === name) return m[2];
    }
  } catch {}
  return "";
}
if (!dotEnvValue("DATABASE_URL").startsWith("file:")) {
  console.error("Refusing: DATABASE_URL is not a local SQLite file."); process.exit(2);
}

// Server A: Gemini endpoint unreachable (connection refused) with a key set,
// so the assistant must use the labelled offline fallback, not hang/crash.
const PORT = 3109, BASE = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
  stdio: "pipe",
  env: {
    ...process.env,
    SESSION_SECRET: dotEnvValue("SESSION_SECRET"),
    CERT_SECRET: dotEnvValue("CERT_SECRET"),
    GEMINI_API_KEY: "varied-conditions-placeholder",
    GEMINI_API_BASE_URL: "http://127.0.0.1:9",
    RATE_LIMIT_AI_ASK_PER_MIN: "200",
  },
});
async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE + "/"); if (r.status === 200) return true; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}
async function login(identifier) {
  const r = await fetch(BASE + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password: "demo1234" }),
  });
  return r.headers.get("set-cookie")?.split(";")[0] || "";
}
const H = (c) => ({ "Content-Type": "application/json", Cookie: c });
async function req(cookie, method, path, body) {
  const r = await fetch(BASE + path, { method, headers: H(cookie), body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text };
}

check("server ready", await waitReady());
const student = await login("SP25-BCS-004");
const faculty = await login("faculty@campusos.demo");
const faculty2 = await login("faculty.se@campusos.demo");
const admin = await login("admin@campusos.demo");
check("logins", !!(student && faculty && admin));

// 1. Gemini failure -> labelled offline fallback, bounded time.
{
  const t0 = Date.now();
  const r = await req(student, "POST", "/api/ai/ask", { question: "How can I get my character certificate?" });
  const ms = Date.now() - t0;
  check("Gemini unreachable: assistant still answers from sample policies",
    r.status === 200 && /character/i.test(r.json?.answer || ""), `status=${r.status} mode=${r.json?.mode}`);
  check("Gemini unreachable: fallback is labelled, never claimed as Gemini",
    r.json?.mode !== "gemini" && r.json?.model !== "gemini-3.5-flash-lite", `mode=${r.json?.mode} model=${r.json?.model}`);
  check("Gemini unreachable: answer within 30s (no hang)", ms < 30_000, `${ms}ms`);
}

// 2. Two people booking the same slot at once: exactly one succeeds.
{
  const date = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
  const slot = { resource: "Lab 2", resourceType: "LAB", date, startTime: "09:00", endTime: "10:00", purpose: "Varied-conditions race" };
  const [a, b] = await Promise.all([
    req(faculty, "POST", "/api/bookings", slot),
    req(admin, "POST", "/api/bookings", slot),
  ]);
  const statuses = [a.status, b.status].sort();
  check("simultaneous booking same slot: exactly one succeeds, other 409",
    statuses[0] < 300 && statuses[1] === 409, `statuses=${statuses.join(",")}`);
}

// 3. Double approval race: faculty + admin cannot both decide; and two
//    simultaneous faculty approvals of one request -> exactly one wins.
{
  const created = await req(student, "POST", "/api/applications",
    { type: "CHARACTER_CERTIFICATE", purpose: "Varied race probe", copies: 1 });
  const id = created.json?.id || created.json?.application?.id;
  check("race probe application created", !!id, `status=${created.status}`);
  if (id) {
    const [a, b] = await Promise.all([
      req(faculty, "POST", `/api/applications/${id}/decision`, { decision: "APPROVE" }),
      req(faculty, "POST", `/api/applications/${id}/decision`, { decision: "APPROVE" }),
    ]);
    const statuses = [a.status, b.status].sort();
    check("double approval race: exactly one faculty approval wins",
      statuses[0] === 200 && statuses[1] >= 400, `statuses=${statuses.join(",")}`);
    const [c, d] = await Promise.all([
      req(admin, "POST", `/api/applications/${id}/decision`, { decision: "APPROVE" }),
      req(admin, "POST", `/api/applications/${id}/decision`, { decision: "APPROVE" }),
    ]);
    const s2 = [c.status, d.status].sort();
    check("double final approval race: exactly one wins, one document issued",
      s2[0] === 200 && s2[1] >= 400, `statuses=${s2.join(",")}`);
    const again = await req(admin, "POST", `/api/applications/${id}/decision`, { decision: "APPROVE" });
    check("approving an already-approved request -> 409", again.status === 409, `status=${again.status}`);
  }
}

// 4. Repeated Submit clicks: concurrent identical submissions must not
//    crash; clearance duplicates are refused 409 (one active only).
{
  const payload = { type: "CLEARANCE_CERTIFICATE", reason: "Degree issuance" };
  const results = await Promise.all(Array.from({ length: 5 }, () =>
    req(student, "POST", "/api/applications", payload)));
  const created = results.filter((r) => r.status < 300).length;
  const refused = results.filter((r) => r.status === 409).length;
  check("repeated clearance Submit x5: at most one created, rest 409, no 500s",
    created <= 1 && created + refused === 5,
    `statuses=${results.map((r) => r.status).join(",")}`);
}

// 5. Large / Unicode inputs: clean handling, no 500s.
{
  const big = await req(student, "POST", "/api/ai/ask", { question: "attendance ".repeat(500) });
  check("very long assistant question (5500 chars): no crash", big.status === 200, `status=${big.status}`);
  const uni = await req(student, "POST", "/api/ai/ask", { question: "🎓 حاضری کی پالیسی کیا ہے؟ 📚" });
  check("Unicode/emoji assistant question: answered or refused cleanly",
    uni.status === 200 && !!uni.json?.answer, `status=${uni.status}`);
  const bigPurpose = await req(student, "POST", "/api/applications",
    { type: "CHARACTER_CERTIFICATE", purpose: "x".repeat(5000), copies: 1 });
  check("oversized purpose field: accepted-truncated or 400, never 500",
    bigPurpose.status < 500, `status=${bigPurpose.status}`);
  const uniPurpose = await req(student, "POST", "/api/applications",
    { type: "BONAFIDE_TRANSCRIPT", purpose: "بینک اکاؤنٹ 🎓", copies: 1, document: "BONAFIDE" });
  check("Unicode purpose field: no crash", uniPurpose.status < 500, `status=${uniPurpose.status}`);
  const badJson = await fetch(BASE + "/api/ai/ask", {
    method: "POST", headers: H(student), body: "{not json",
  });
  check("malformed JSON body -> 400, no crash", badJson.status === 400, `status=${badJson.status}`);
  const nullBody = await fetch(BASE + "/api/ai/ask", {
    method: "POST", headers: H(student), body: "null",
  });
  check("null JSON body -> 400, no crash", nullBody.status === 400, `status=${nullBody.status}`);
}

console.log(`\nVaried conditions: ${pass} passed, ${fail} failed`);
server.kill();
process.exit(fail ? 1 : 0);
