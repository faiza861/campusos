// Stage B expert permissions: auto-discovered role x route x method matrix
// (7 roles + anonymous) plus attack-style tests. Local SQLite only; run
// `npm run seed` and a production build first. A route/handler discovered
// in app/ that is not in EXPECTED (or a stale EXPECTED entry) fails.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

let pass = 0, fail = 0;
const failures = [], findings = [];
function check(name, ok, extra = "", severity = "high") {
  if (ok) pass++;
  else { fail++; failures.push(`${name} — ${extra}`); console.log(`FAIL — ${name} — ${extra}`); }
  findings.push({ test: name, expected: "pass", actual: ok ? "pass" : `FAIL ${extra}`, severity: ok ? "—" : severity });
}
const PORT = 3107, BASE = `http://127.0.0.1:${PORT}`;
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
if (!dotEnv("DATABASE_URL").startsWith("file:")) { console.error("Refusing: DATABASE_URL is not local SQLite."); process.exit(2); }
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
  stdio: "pipe",
  env: { ...process.env, SESSION_SECRET: dotEnv("SESSION_SECRET"), CERT_SECRET: dotEnv("CERT_SECRET"), GEMINI_API_KEY: "" },
});
let out = ""; server.stdout.on("data", d => out += d); server.stderr.on("data", d => out += d);
async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE + "/"); if (r.status === 200) return true; } catch {}
    await new Promise(r => setTimeout(r, 500));
  } return false;
}
async function raw(cookie, method, p, body, headers = {}) {
  const r = await fetch(BASE + p, {
    method, redirect: "manual",
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body,
  });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, text, json, headers: r.headers };
}
const req = (cookie, method, p, body, headers = {}) =>
  raw(cookie, method, p, body === undefined ? undefined : JSON.stringify(body),
    { "Content-Type": "application/json", ...headers });
async function login(id) {
  const r = await req("", "POST", "/api/auth/login", { identifier: id, password: "demo1234" });
  return { status: r.status, cookie: r.headers.get("set-cookie")?.split(";")[0] || "" };
}
if (!(await waitReady())) { console.error(out.slice(-500)); server.kill(); process.exit(1); }

const ROLES = {
  STUDENT: "SP25-BCS-004", FACULTY: "faculty@campusos.demo",
  LIBRARY_OFFICER: "library@campusos.demo", HOSTEL_OFFICER: "hostel@campusos.demo",
  ACCOUNTS_OFFICER: "accounts@campusos.demo", COUNSELLOR: "counsellor@campusos.demo",
  ADMIN: "admin@campusos.demo", ANON: null,
};
const cookies = {};
for (const [role, id] of Object.entries(ROLES)) {
  if (!id) { cookies[role] = ""; continue; }
  const l = await login(id);
  check(`login ${role}`, l.status === 200 && !!l.cookie, `status=${l.status}`);
  cookies[role] = l.cookie;
}
const studentB = (await login("SP25-BCS-011")).cookie;
const facultySE = (await login("faculty.se@campusos.demo")).cookie;

// ---- B1 auto-discovery -------------------------------------------------
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
const discovered = [];
for (const f of walk("app")) {
  const rel = "/" + path.relative("app", f).replace(/\\/g, "/");
  if (rel.endsWith("/route.ts")) {
    const src = fs.readFileSync(f, "utf8");
    for (const m of src.matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)\b/g))
      discovered.push(`${m[1]} ${rel.replace(/\/route\.ts$/, "")}`);
  } else if (rel.endsWith("/page.tsx")) {
    discovered.push(`GET ${rel.replace(/\/page\.tsx$/, "") || "/"}`);
  }
}
// Expected policy: roles allowed to reach the handler/page (probe uses an
// unknown id / empty body, so allowed may answer 200/400/404/409/307;
// denied must answer 401 anon / 403 logged-in, pages redirect away).
const ALL = Object.keys(ROLES), LOGGED = ALL.filter(r => r !== "ANON");
const EXPECTED = {
  "GET /": ALL, "GET /verify": ALL, "GET /documents/[code]": ALL,
  "GET /dashboard": ["STUDENT", "FACULTY"],
  "GET /applications": ["STUDENT", "FACULTY", "ADMIN"],
  "GET /applications/[id]": ["STUDENT", "FACULTY", "LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER", "ADMIN"],
  "GET /assistant": LOGGED, "GET /analytics": ["ADMIN"], "GET /audit": ["ADMIN"],
  "GET /clearance": ["LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER"],
  "GET /notices": ["STUDENT", "ADMIN"],
  "GET /support": ["STUDENT", "FACULTY", "COUNSELLOR", "ADMIN"],
  "GET /timetable": ["FACULTY", "ADMIN"], "GET /track": ["STUDENT"],
  "GET /api/accounts/payments": ["ACCOUNTS_OFFICER"],
  "POST /api/accounts/payments": ["ACCOUNTS_OFFICER"],
  "POST /api/ai/ask": LOGGED, "GET /api/ai/bottlenecks": ["ADMIN"],
  "POST /api/ai/smart-request": ["STUDENT"],
  "POST /api/ai/summarise": ["STUDENT", "ADMIN"],
  "GET /api/analytics": ["ADMIN"],
  "POST /api/applications/[id]/clearance-decision": ["LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER"],
  "POST /api/applications/[id]/clearance-resubmit": ["STUDENT"],
  "POST /api/applications/[id]/decision": ["FACULTY", "ADMIN"],
  "DELETE /api/applications/[id]": ["STUDENT"],
  "GET /api/applications": ["STUDENT", "FACULTY", "LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER", "ADMIN"],
  "POST /api/applications": ["STUDENT"],
  "POST /api/auth/login": ALL, "POST /api/auth/logout": ALL,
  "GET /api/bookings": ["STUDENT", "FACULTY", "ADMIN"],
  "POST /api/bookings": ["FACULTY", "ADMIN"],
  "POST /api/documents/[code]/revoke": ["ADMIN"],
  "DELETE /api/notices/[id]": ["ADMIN"],
  "GET /api/notices": ["STUDENT", "ADMIN"], "POST /api/notices": ["ADMIN"],
  "POST /api/support-actions": ["FACULTY"],
  // Action-level policy inside the handler (assign/contact/close/reply);
  // unknown case id answers 404 to every signed-in role, 401 anon.
  "POST /api/support-cases": LOGGED,
  "GET /api/support-cases": ["STUDENT", "FACULTY", "COUNSELLOR", "ADMIN"],
  "GET /api/verify": ALL,
};
for (const d of discovered) check(`discovered route in matrix: ${d}`, d in EXPECTED, "missing EXPECTED entry", "medium");
for (const e of Object.keys(EXPECTED)) check(`matrix entry still exists: ${e}`, discovered.includes(e), "stale EXPECTED entry", "medium");

const probePath = p => p.replace("[id]", "999999").replace("[code]", "CMP-UNKNOWN");
for (const [key, allowed] of Object.entries(EXPECTED)) {
  const [method, p] = key.split(" ");
  const isPage = !p.startsWith("/api/");
  for (const role of ALL) {
    const pathQ = p === "/api/verify" ? "/api/verify?code=CMP-UNKNOWN" : probePath(p);
    const PROBE_BODIES = {
      "POST /api/ai/summarise": { noticeId: 999999 },
      "POST /api/applications/[id]/clearance-decision": { office: "LIBRARY", decision: "APPROVE" },
      "POST /api/applications/[id]/clearance-resubmit": { office: "LIBRARY" },
    };
    const r = isPage
      ? await raw(cookies[role], "GET", pathQ)
      : await req(cookies[role], method, pathQ, method === "GET" || method === "DELETE" ? undefined : (PROBE_BODIES[key] ?? {}));
    let ok;
    if (isPage) {
      const redirected = [301, 302, 303, 307, 308].includes(r.status) ||
        /NEXT_REDIRECT;replace;[^;"]+;307;/.test(r.text);
      ok = allowed.includes(role) ? (r.status === 200 && !redirected) || p.includes("[id]") : redirected || r.status !== 200;
      // Unknown id detail page renders a not-found shell for every role;
      // real-id detail policy is tested in the IDOR section below.
      if (p.includes("[id]")) ok = !/passwordHash/.test(r.text);
      if (p === "/") ok = r.status === 200; // login page; signed-in users are redirected to role home
    } else if (allowed.includes(role)) {
      ok = ![401, 403].includes(r.status);
      // Clearance probe targets the LIBRARY part: other officers are
      // correctly refused their colleague's part.
      if (p.endsWith("clearance-decision") && role !== "LIBRARY_OFFICER") ok = r.status === 403;
    } else {
      ok = role === "ANON" ? r.status === 401 : r.status === 403;
      // Decision/support handlers look the entity up before role checks:
      // unknown id -> 404 for signed-in roles is not a data leak.
      // Handlers with an id look the entity up before the role check, so
      // an unknown id answers 404 to any signed-in role (existence oracle
      // for authenticated users only; real-id IDOR is tested below).
      if (r.status === 404 && role !== "ANON" && p.includes("[id]")) ok = true;
      if (r.status === 404 && role !== "ANON" && p === "/api/support-cases") ok = true;
    }
    check(`matrix ${key} as ${role}`, ok, `status=${r.status}`);
    check(`matrix ${key} as ${role} no passwordHash/stack`, !/passwordHash|at Object\.|node_modules/.test(r.text));
  }
}

// ---- B2 attack-style ----------------------------------------------------
const adminApps = (await req(cookies.ADMIN, "GET", "/api/applications")).json || [];
const usmanApp = adminApps.find(a => a.applicant?.name === "Usman Ali");
const fatimaClear = adminApps.find(a => a.type === "CLEARANCE_CERTIFICATE" && a.applicant?.name === "Fatima Zahra");
check("seeded entities found", !!(usmanApp && fatimaClear), `apps=${adminApps.length}`);

// IDOR: student A vs B, other department, other office, counsellor notes.
if (usmanApp) {
  let r = await raw(cookies.STUDENT, "GET", `/applications/${usmanApp.id}`);
  check("IDOR student A detail page of B denied/no B reason", r.status !== 200 || r.text.includes("NEXT_REDIRECT"), `status=${r.status}`);
  r = await req(cookies.STUDENT, "DELETE", `/api/applications/${usmanApp.id}`);
  check("IDOR student A deletes B application refused", r.status === 403, `status=${r.status}`);
  r = await req(facultySE, "POST", `/api/applications/${usmanApp.id}/decision`, { decision: "APPROVE" });
  check("IDOR other-department faculty decision refused", [403, 409].includes(r.status), `status=${r.status}`);
  r = await req(cookies.STUDENT, "POST", `/api/applications/${usmanApp.id}/decision`, { decision: "APPROVE" });
  check("privilege student approves own/other refused", r.status === 403, `status=${r.status}`);
}
if (fatimaClear) {
  let r = await req(cookies.LIBRARY_OFFICER, "POST", `/api/applications/${fatimaClear.id}/clearance-decision`,
    { office: "ACCOUNTS", decision: "APPROVE" });
  check("IDOR library officer decides accounts part refused", r.status === 403, `status=${r.status}`);
  r = await req(cookies.ADMIN, "POST", `/api/applications/${fatimaClear.id}/clearance-decision`,
    { office: "LIBRARY", decision: "APPROVE" });
  check("IDOR admin decides office part refused", r.status === 403, `status=${r.status}`);
  r = await req(studentB, "POST", `/api/applications/${fatimaClear.id}/clearance-resubmit`, { office: "LIBRARY" });
  check("IDOR other student clearance-resubmit refused", [403, 409].includes(r.status), `status=${r.status}`);
}
{
  const casesAdmin = (await req(cookies.ADMIN, "GET", "/api/support-cases")).json;
  const casesStudent = (await req(cookies.STUDENT, "GET", "/api/support-cases")).json;
  const adminText = JSON.stringify(casesAdmin), studentText = JSON.stringify(casesStudent);
  check("counsellor private notes absent for admin", !adminText.includes("privateNote"), "");
  check("counsellor private notes absent for student", !studentText.includes("privateNote"), "");
  const aCase = (casesAdmin?.cases || casesAdmin || [])[0];
  if (aCase) {
    const r = await req(cookies.LIBRARY_OFFICER, "POST", "/api/support-cases",
      { action: "contact", caseId: aCase.id, kind: "MESSAGE", result: "REACHED", summary: "x", privateNote: "y" });
    check("IDOR officer records support contact refused", r.status === 403, `status=${r.status}`);
    const r2 = await req(cookies.FACULTY, "POST", "/api/support-cases",
      { action: "assign", caseId: aCase.id, ownerId: 1 });
    check("privilege faculty assigns case refused", r2.status === 403, `status=${r2.status}`);
  }
}
// Mass assignment / privilege escalation in bodies.
{
  const r = await req(cookies.STUDENT, "POST", "/api/applications",
    { type: "BONAFIDE_TRANSCRIPT", purpose: "Stage B mass-assignment probe", documentKind: "BONAFIDE",
      status: "APPROVED", applicantId: 999, role: "ADMIN", id: 999999 });
  check("mass assignment application status/applicant ignored",
    r.status === 201 && r.json?.status === "SUBMITTED" && r.json?.id !== 999999, `status=${r.status} body=${r.text.slice(0, 120)}`);
  if (r.json?.id) await req(cookies.STUDENT, "DELETE", `/api/applications/${r.json.id}`);
  const r2 = await req(cookies.STUDENT, "POST", "/api/notices",
    { title: "Probe notice title", body: "Probe notice body text here.", role: "ADMIN" });
  check("mass assignment role=ADMIN in notice body refused", r2.status === 403, `status=${r2.status}`);
  const r3 = await req(cookies.ACCOUNTS_OFFICER, "POST", "/api/accounts/payments",
    { studentId: "SP25-BCS-011", amount: -5000, balance: 0, role: "ADMIN" });
  check("negative payment amount refused", [400, 409].includes(r3.status), `status=${r3.status}`);
}
// Session cookie attacks.
{
  const token = cookies.STUDENT.split("=")[1];
  const [payload, sig] = token.split(".");
  const forgedPayload = Buffer.from(JSON.stringify({ sub: 1, iat: 1, exp: 9999999999 })).toString("base64url");
  const cases = {
    forged: `campusos_session=${forgedPayload}.${sig}`,
    tamperedSig: `campusos_session=${payload}.${sig.replace(/.$/, c => c === "0" ? "1" : "0")}`,
    garbage: "campusos_session=not-a-token",
    empty: "campusos_session=",
  };
  // Expired but correctly signed (secret read from local .env, never printed).
  const expPayload = Buffer.from(JSON.stringify({ sub: 2, iat: 1000, exp: 2000 })).toString("base64url");
  const expSig = crypto.createHmac("sha256", dotEnv("SESSION_SECRET")).update(expPayload).digest("hex");
  cases.expired = `campusos_session=${expPayload}.${expSig}`;
  for (const [name, cookie] of Object.entries(cases)) {
    const r = await req(cookie, "GET", "/api/applications");
    check(`cookie attack ${name} rejected 401`, r.status === 401, `status=${r.status}`);
  }
  // Cross-role replay: student cookie on admin-only route.
  const r = await req(cookies.STUDENT, "GET", "/api/analytics");
  check("cross-role cookie replay student->analytics 403", r.status === 403, `status=${r.status}`);
  const setCookie = (await req("", "POST", "/api/auth/login", { identifier: "SP25-BCS-004", password: "demo1234" }))
    .headers.get("set-cookie") || "";
  check("session cookie httpOnly + SameSite=Lax", /httponly/i.test(setCookie) && /samesite=lax/i.test(setCookie), setCookie.replace(/=[^;]+/, "=…"));
}
// Method confusion, content types, malformed/oversized, CSRF/origin.
{
  let r = await req(cookies.ADMIN, "GET", "/api/documents/CMP-DEMO26/revoke");
  check("method confusion GET revoke not allowed", [404, 405].includes(r.status), `status=${r.status}`);
  r = await req(cookies.ADMIN, "PUT", "/api/notices", { title: "x", body: "y" });
  check("method confusion PUT notices not allowed", [404, 405].includes(r.status), `status=${r.status}`);
  r = await raw(cookies.ADMIN, "POST", "/api/notices", JSON.stringify({ title: "CT probe", body: "content type probe body" }),
    { "Content-Type": "text/plain" });
  check("non-JSON content-type refused 415", r.status === 415, `status=${r.status}`);
  r = await raw(cookies.STUDENT, "POST", "/api/ai/ask", "{not json", { "Content-Type": "application/json" });
  check("malformed JSON handled without 500/stack", r.status < 500 && !/at Object\.|node_modules/.test(r.text), `status=${r.status}`);
  r = await raw(cookies.STUDENT, "POST", "/api/ai/ask",
    JSON.stringify({ question: "x".repeat(1_100_000) }), { "Content-Type": "application/json" });
  check("oversized body refused 413", r.status === 413, `status=${r.status}`);
  r = await req(cookies.ADMIN, "POST", "/api/notices",
    { title: "CSRF probe", body: "cross origin probe body" }, { Origin: "https://evil.example" });
  check("cross-origin Origin refused 403 (CSRF)", r.status === 403, `status=${r.status}`);
  r = await req(cookies.ADMIN, "POST", "/api/notices",
    { title: "Same origin probe", body: "same origin probe body" }, { Origin: BASE });
  check("same-origin Origin accepted", r.status === 201, `status=${r.status}`);
  if (r.json?.id) await req(cookies.ADMIN, "DELETE", `/api/notices/${r.json.id}`);
}
// SQL-ish / HTML strings stored + reflected.
{
  const payload = `<script>alert(1)</script>' OR 1=1 --`;
  const r = await req(cookies.ADMIN, "POST", "/api/notices",
    { title: payload.slice(0, 60), body: `Body ${payload} padding text.` });
  check("HTML/SQL notice stored as data (201)", r.status === 201, `status=${r.status}`);
  const page = await raw(cookies.STUDENT, "GET", "/notices");
  check("stored HTML escaped on notices page", !page.text.includes("<script>alert(1)</script>"), "");
  if (r.json?.id) await req(cookies.ADMIN, "DELETE", `/api/notices/${r.json.id}`);
  const loginSql = await req("", "POST", "/api/auth/login",
    { identifier: "' OR 1=1 --", password: "' OR 1=1 --" });
  check("SQL-ish login refused 401 generic", loginSql.status === 401 && !/prisma|sql/i.test(loginSql.text), `status=${loginSql.status}`);
  const ask = await req(cookies.STUDENT, "POST", "/api/ai/ask",
    { question: `<img src=x onerror=alert(1)> what is the attendance rule?` });
  check("reflected HTML in AI answer not raw tag", ask.status === 200 && !ask.text.includes("<img src=x onerror"), `status=${ask.status}`);
}
// Error leaks / existence oracle.
{
  const unknown = await req(cookies.STUDENT, "DELETE", "/api/applications/999999");
  const other = usmanApp ? await req(cookies.STUDENT, "DELETE", `/api/applications/${usmanApp.id}`) : unknown;
  check("existence oracle: unknown vs other-student delete both refused, no stack",
    [403, 404].includes(unknown.status) && other.status === 403 &&
    !/at Object\.|node_modules|passwordHash/.test(unknown.text + other.text),
    `unknown=${unknown.status} other=${other.status}`);
  const badLoginKnown = await req("", "POST", "/api/auth/login", { identifier: "SP25-BCS-004", password: "wrong-probe" });
  const badLoginUnknown = await req("", "POST", "/api/auth/login", { identifier: "SP99-XXX-999", password: "wrong-probe" });
  check("login error identical for known/unknown user",
    badLoginKnown.status === badLoginUnknown.status && badLoginKnown.text === badLoginUnknown.text,
    `${badLoginKnown.status}/${badLoginUnknown.status}`);
}
// Certificate verify/revoke flows (local seeded CMP-DEMO26 only).
{
  let r = await req("", "GET", "/api/verify?code=CMP-DEMO26");
  check("verify seeded local demo VALID", r.json?.status === "VALID", `status=${r.status} ${r.json?.status}`);
  r = await req("", "GET", "/api/verify?code=CMP-UNKNOWN");
  check("verify unknown NOT_FOUND 404", r.status === 404 && r.json?.status === "NOT_FOUND", `status=${r.status}`);
  r = await req("", "GET", "/api/verify?code=%3Cscript%3E");
  check("verify malformed code handled", [400, 404].includes(r.status) && !r.text.includes("<script>"), `status=${r.status}`);
  r = await req(cookies.STUDENT, "POST", "/api/documents/CMP-DEMO26/revoke", { reason: "probe" });
  check("student revoke refused 403", r.status === 403, `status=${r.status}`);
  r = await req(cookies.ADMIN, "POST", "/api/documents/CMP-UNKNOWN/revoke", { reason: "probe" });
  check("admin revoke unknown 404", r.status === 404, `status=${r.status}`);
  r = await req(cookies.ADMIN, "POST", "/api/documents/CMP-DEMO26/revoke", {});
  check("admin revoke without reason refused, doc untouched", r.status === 400, `status=${r.status}`);
  r = await req("", "GET", "/api/verify?code=CMP-DEMO26");
  check("demo still VALID after revoke probes", r.json?.status === "VALID", `${r.json?.status}`);
}
// Rate limiting: login failures and AI ask.
{
  let last = 0;
  for (let i = 0; i < 10; i++)
    last = (await req("", "POST", "/api/auth/login", { identifier: "SP77-RL-777", password: "wrong" })).status;
  check("login rate limit locks repeated failures 429", last === 429, `status=${last}`);
  let saw429 = false;
  for (let i = 0; i < 45 && !saw429; i++) {
    const r = await req(cookies.COUNSELLOR, "POST", "/api/ai/ask", { question: "What are the policies?" });
    if (r.status === 429) saw429 = true;
  }
  check("AI ask rate limit returns 429 within 45 rapid requests", saw429, "");
}

server.kill();
console.log(`\npermissions-expert: ${pass} passed, ${fail} failed`);
if (failures.length) console.log(failures.join("\n"));
if (process.env.FINDINGS_JSON) fs.writeFileSync(process.env.FINDINGS_JSON, JSON.stringify(findings, null, 2));
process.exit(fail ? 1 : 0);
