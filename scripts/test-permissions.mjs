// CAMPUSOS post-competition permissions matrix test.
// Table-driven: every role (incl. logged-out) x every page and API route.
// Asserts allowed vs denied (redirect for pages, 401/403/409 for APIs) and
// that another student's / department's data is never returned.
// Local test database only: run `npm run seed` first, then
//   node scripts/test-permissions.mjs
// The human-readable table lives in docs/PERMISSIONS_MATRIX.md; keep both
// in sync when routes or roles change.
import { spawn } from "node:child_process";
import fs from "node:fs";

let pass = 0, fail = 0;
const failures = [];
function check(name, ok, extra = "") {
  if (ok) pass++; else { fail++; failures.push(`${name} — ${extra}`); console.log(`FAIL — ${name} — ${extra}`); }
}

const PORT = 3105, BASE = `http://127.0.0.1:${PORT}`;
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
const dbUrl = dotEnvValue("DATABASE_URL");
if (!dbUrl.startsWith("file:")) { console.error("Refusing: DATABASE_URL is not a local SQLite file."); process.exit(2); }
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
  stdio: "pipe",
  env: { ...process.env, SESSION_SECRET: dotEnvValue("SESSION_SECRET"), CERT_SECRET: dotEnvValue("CERT_SECRET"), GEMINI_API_KEY: "" },
});
let serverOut = "";
server.stdout.on("data", (d) => (serverOut += d));
server.stderr.on("data", (d) => (serverOut += d));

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
  return { status: r.status, cookie: r.headers.get("set-cookie")?.split(";")[0] || "" };
}
const H = (cookie) => ({ "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) });
async function req(cookie, method, path, body) {
  const r = await fetch(BASE + path, {
    method, headers: H(cookie), redirect: "manual",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, location: r.headers.get("location") || "", text, json };
}
// Follow page redirects manually; return final path + status + body.
async function page(cookie, path) {
  let current = path;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(BASE + current, { headers: cookie ? { Cookie: cookie } : {}, redirect: "manual" });
    const loc = r.headers.get("location");
    if ([301, 302, 303, 307, 308].includes(r.status) && loc) {
      current = new URL(loc, BASE).pathname + new URL(loc, BASE).search;
      continue;
    }
    const text = await r.text();
    // With loading.tsx streaming, Next.js sends 200 + an in-flight
    // NEXT_REDIRECT instruction; follow it like a browser would.
    const m = text.match(/NEXT_REDIRECT;replace;([^;"]+);307;/);
    if (m && m[1] !== current) { current = m[1]; continue; }
    return { status: r.status, finalPath: current, text };
  }
  return { status: 0, finalPath: current, text: "" };
}

const ready = await waitReady();
check("server ready", ready, serverOut.slice(-300));
if (!ready) { server.kill(); process.exit(1); }

// Roles: key -> login identifier (students by registration number).
const ROLE_LOGINS = {
  studentCS: "SP25-BCS-004",      // Ayesha Khan, CS
  studentCS2: "SP25-BCS-011",     // Usman Ali, CS (unpaid fees)
  studentSE: "FA24-BSE-021",      // Fatima Zahra, SE
  facultyCS: "faculty@campusos.demo",
  facultySE: "faculty.se@campusos.demo",
  library: "library@campusos.demo",
  hostel: "hostel@campusos.demo",
  accounts: "accounts@campusos.demo",
  counsellor: "counsellor@campusos.demo",
  admin: "admin@campusos.demo",
  loggedOut: null,
};
const cookies = {};
for (const [role, id] of Object.entries(ROLE_LOGINS)) {
  if (!id) { cookies[role] = ""; continue; }
  const l = await login(id);
  check(`login ${role}`, l.status === 200 && !!l.cookie, `status=${l.status}`);
  cookies[role] = l.cookie;
}
const ALL = Object.keys(ROLE_LOGINS);
const LOGGED_IN = ALL.filter((r) => r !== "loggedOut");

// Discover seeded entities through the admin API (ids are not assumed).
const adminApps = (await req(cookies.admin, "GET", "/api/applications")).json || [];
const byType = (type, name) => adminApps.find((a) => a.type === type && (!name || a.applicant?.name === name));
const ayeshaCertApp = byType("CHARACTER_CERTIFICATE", "Ayesha Khan");
const usmanMedical = byType("MEDICAL_LEAVE_CONDONATION", "Usman Ali");
const fatimaClearance = byType("CLEARANCE_CERTIFICATE", "Fatima Zahra");
const ayeshaBonafide = byType("BONAFIDE_TRANSCRIPT", "Ayesha Khan");
check("seeded applications discoverable", !!(ayeshaCertApp && usmanMedical && fatimaClearance && ayeshaBonafide),
  `found=${adminApps.length}`);

// ---------------------------------------------------------------- pages
// expected: "allow" = final page is the requested one with 200;
// "deny" = redirected elsewhere (login or role home) or 404.
const PAGES = [
  ["/dashboard", ["studentCS", "studentCS2", "studentSE", "facultyCS", "facultySE"]],
  ["/applications", ["studentCS", "studentCS2", "studentSE", "facultyCS", "facultySE", "admin"]],
  ["/assistant", LOGGED_IN],
  ["/analytics", ["admin"]],
  ["/audit", ["admin"]],
  ["/clearance", ["library", "hostel", "accounts"]],
  ["/notices", ["studentCS", "studentCS2", "studentSE", "admin"]],
  ["/support", ["studentCS", "studentCS2", "studentSE", "facultyCS", "facultySE", "counsellor", "admin"]],
  ["/timetable", ["facultyCS", "facultySE", "admin"]],
  ["/track", ["studentCS", "studentCS2", "studentSE"]],
  ["/verify", ALL],
  ["/documents/CMP-DEMO26", ALL],
];
for (const [path, allowed] of PAGES) {
  for (const role of ALL) {
    const r = await page(cookies[role], path);
    const isAllowed = r.status === 200 && r.finalPath.split("?")[0] === path;
    check(`page ${path} as ${role} ${allowed.includes(role) ? "allowed" : "denied"}`,
      allowed.includes(role) ? isAllowed : !isAllowed,
      `status=${r.status} final=${r.finalPath}`);
    check(`page ${path} as ${role} never leaks passwordHash`, !r.text.includes("passwordHash"));
  }
}

// Application detail pages: owner / same-dept faculty / admin / officers
// (clearance only); everyone else redirected away.
const DETAIL = [
  // [app, allowedRoles, label]
  [usmanMedical, ["studentCS2", "facultyCS", "admin"], "Usman medical (CS)"],
  [ayeshaBonafide, ["studentCS", "facultyCS", "admin"], "Ayesha bonafide (CS)"],
  [fatimaClearance, ["studentSE", "library", "hostel", "accounts", "admin"], "Fatima clearance (SE)"],
];
for (const [app, allowed, label] of DETAIL) {
  if (!app) continue;
  const path = `/applications/${app.id}`;
  for (const role of ALL) {
    const r = await page(cookies[role], path);
    const isAllowed = r.status === 200 && r.finalPath === path;
    check(`detail ${label} as ${role} ${allowed.includes(role) ? "allowed" : "denied"}`,
      allowed.includes(role) ? isAllowed : !isAllowed,
      `status=${r.status} final=${r.finalPath}`);
  }
}
// Student A must not see student B's data on B's detail page (redirect body
// must not contain B's name/reason either).
if (usmanMedical) {
  const r = await page(cookies.studentCS, `/applications/${usmanMedical.id}`);
  check("student A reading student B application: no B data in response",
    !r.text.includes("Usman Ali") || r.finalPath !== `/applications/${usmanMedical.id}`,
    `final=${r.finalPath}`);
}

// ------------------------------------------------------------------ APIs
// [method, path, body, {role: expectedStatus | [statuses]}] — roles not
// listed default to 403 (logged-in) / 401 (logged-out).
async function apiMatrix(label, method, path, body, expected) {
  for (const role of ALL) {
    const want = expected[role] ?? (role === "loggedOut" ? 401 : 403);
    const r = await req(cookies[role], method, path, body);
    const ok = Array.isArray(want) ? want.includes(r.status) : r.status === want;
    check(`api ${label} as ${role} -> ${Array.isArray(want) ? want.join("/") : want}`, ok, `status=${r.status}`);
    check(`api ${label} as ${role} never leaks passwordHash`, !r.text.includes("passwordHash"));
  }
}
const ok200 = (roles) => Object.fromEntries(roles.map((r) => [r, 200]));

await apiMatrix("GET /api/applications", "GET", "/api/applications", undefined,
  ok200(["studentCS", "studentCS2", "studentSE", "facultyCS", "facultySE", "library", "hostel", "accounts", "admin"]));
await apiMatrix("POST /api/applications (invalid body)", "POST", "/api/applications", { type: "NOPE" },
  { studentCS: 400, studentCS2: 400, studentSE: 400 });
await apiMatrix("GET /api/bookings", "GET", "/api/bookings", undefined,
  ok200(["studentCS", "studentCS2", "studentSE", "facultyCS", "facultySE", "admin"]));
await apiMatrix("GET /api/bookings?utilisation=1", "GET", "/api/bookings?utilisation=1", undefined,
  ok200(["facultyCS", "facultySE", "admin"]));
await apiMatrix("POST /api/bookings (invalid body)", "POST", "/api/bookings", {},
  { facultyCS: 400, facultySE: 400, admin: 400 });
await apiMatrix("GET /api/notices", "GET", "/api/notices", undefined,
  ok200(["studentCS", "studentCS2", "studentSE", "admin"]));
await apiMatrix("POST /api/notices (invalid body)", "POST", "/api/notices", {}, { admin: 400 });
await apiMatrix("DELETE /api/notices/999999", "DELETE", "/api/notices/999999", undefined, { admin: 404 });
await apiMatrix("GET /api/analytics", "GET", "/api/analytics", undefined, ok200(["admin"]));
await apiMatrix("GET /api/ai/bottlenecks", "GET", "/api/ai/bottlenecks", undefined, ok200(["admin"]));
await apiMatrix("GET /api/accounts/payments", "GET", "/api/accounts/payments", undefined, ok200(["accounts"]));
await apiMatrix("POST /api/accounts/payments (unknown reg)", "POST", "/api/accounts/payments",
  { studentId: "XX-000", amount: 100 }, { accounts: [400, 404] });
await apiMatrix("GET /api/support-cases", "GET", "/api/support-cases", undefined,
  ok200(["studentCS", "studentCS2", "studentSE", "facultyCS", "facultySE", "counsellor", "admin"]));
await apiMatrix("POST /api/support-actions (cross-check body)", "POST", "/api/support-actions",
  { studentId: "SP25-BCS-011", kind: "NOTE", note: "matrix probe" },
  { facultyCS: [200, 201, 400, 409], facultySE: [400, 403] });
await apiMatrix("POST /api/ai/smart-request", "POST", "/api/ai/smart-request",
  { text: "I need a character certificate for a job" },
  { studentCS: 200, studentCS2: 200, studentSE: 200 });
const noticeId = ((await req(cookies.admin, "GET", "/api/notices")).json || [])[0]?.id;
await apiMatrix("POST /api/ai/summarise {noticeId}", "POST", "/api/ai/summarise",
  { noticeId }, { studentCS: 200, studentCS2: 200, studentSE: 200, admin: 200 });
await apiMatrix("POST /api/ai/summarise {title,body} preview", "POST", "/api/ai/summarise",
  { title: "Probe", body: "A sufficiently long notice body for the matrix probe." }, { admin: 200 });
await apiMatrix("POST /api/documents/CMP-UNKNOWN0/revoke", "POST", "/api/documents/CMP-UNKNOWN0/revoke",
  { reason: "matrix probe" }, { admin: 404 });
await apiMatrix("GET /api/verify?code=CMP-DEMO26 (public)", "GET", "/api/verify?code=CMP-DEMO26", undefined,
  Object.fromEntries(ALL.map((r) => [r, 200])));
await apiMatrix("GET /api/verify (no code)", "GET", "/api/verify", undefined,
  Object.fromEntries(ALL.map((r) => [r, 400])));

// Decision / clearance / delete / resubmit on other people's applications
// must be refused for every role that is not the legitimate decider.
// (Legitimate deciders get a stage/conflict refusal here because these
// probes use already-decided or wrong-stage applications, so nothing in
// the seeded state is mutated by the matrix.)
if (ayeshaCertApp) {
  await apiMatrix("POST decision on APPROVED app", "POST",
    `/api/applications/${ayeshaCertApp.id}/decision`, { decision: "APPROVE" },
    Object.fromEntries(ALL.map((r) => [r, r === "loggedOut" ? 401 : r === "studentCS" ? 403 : 409])));
  await apiMatrix("DELETE APPROVED app", "DELETE", `/api/applications/${ayeshaCertApp.id}`, undefined,
    { studentCS: 409 });
}
if (usmanMedical) {
  // Cross-department faculty, officers, counsellor, other students: 403.
  // Same-dept faculty is the legitimate decider — probe with an invalid
  // decision value so nothing is decided.
  await apiMatrix("POST decision (invalid value) on Usman medical", "POST",
    `/api/applications/${usmanMedical.id}/decision`, { decision: "MAYBE" },
    Object.fromEntries(ALL.map((r) => [r, r === "loggedOut" ? 401 : r === "studentCS2" ? 403 : 400])));
  // Disposable application owned by Usman: everyone else 403, owner 200.
  const created = await req(cookies.studentCS2, "POST", "/api/applications",
    { type: "CHARACTER_CERTIFICATE", purpose: "Matrix probe", copies: 1, declaration: true });
  const probeId = created.json?.id || created.json?.application?.id;
  check("disposable probe application created", !!probeId, `status=${created.status} body=${created.text.slice(0,120)}`);
  if (probeId) {
    for (const role of ALL.filter((r) => r !== "studentCS2")) {
      const r = await req(cookies[role], "DELETE", `/api/applications/${probeId}`);
      check(`api DELETE other's application as ${role} -> ${role === "loggedOut" ? 401 : 403}`,
        r.status === (role === "loggedOut" ? 401 : 403), `status=${r.status}`);
    }
    const own = await req(cookies.studentCS2, "DELETE", `/api/applications/${probeId}`);
    check("api DELETE own undecided application as owner -> 200", own.status === 200, `status=${own.status}`);
  }
}
if (fatimaClearance) {
  await apiMatrix("POST clearance-decision wrong office (HOSTEL body)", "POST",
    `/api/applications/${fatimaClearance.id}/clearance-decision`,
    { office: "HOSTEL", decision: "APPROVE" },
    { hostel: [200, 409], library: 403, accounts: 403 });
  await apiMatrix("POST clearance-resubmit (not owner / wrong part)", "POST",
    `/api/applications/${fatimaClearance.id}/clearance-resubmit`, { office: "HOSTEL" },
    { studentSE: [400, 409] });
}

// ------------------------------------------------------- data scoping
async function getJson(role, path) { const r = await req(cookies[role], "GET", path); return r; }

// Applications list scoping
{
  const a = await getJson("studentCS", "/api/applications");
  check("student applications list: own only",
    Array.isArray(a.json) && a.json.every((x) => x.applicant?.studentId === "SP25-BCS-004"),
    `count=${a.json?.length}`);
  const f = await getJson("facultyCS", "/api/applications");
  check("faculty CS queue: CS SUBMITTED only, no SE student",
    Array.isArray(f.json) && f.json.every((x) => x.applicant?.department === "Computer Science" && x.status === "SUBMITTED")
      && !f.text.includes("Fatima Zahra"), `count=${f.json?.length}`);
  const fse = await getJson("facultySE", "/api/applications");
  check("faculty SE queue: no CS student data",
    Array.isArray(fse.json) && !fse.text.includes("Usman Ali") && !fse.text.includes("Ayesha Khan"),
    `count=${fse.json?.length}`);
  for (const [role, office] of [["library", "LIBRARY"], ["hostel", "HOSTEL"], ["accounts", "ACCOUNTS"]]) {
    const o = await getJson(role, "/api/applications");
    check(`${role} applications: clearance only, own office step only`,
      Array.isArray(o.json) && o.json.every((x) => x.type === "CLEARANCE_CERTIFICATE"
        && (x.clearanceSteps || []).every((s) => s.office === office)), `count=${o.json?.length}`);
  }
  const lib = await getJson("library", "/api/applications");
  check("library officer never sees fee balance figure 42500/45000",
    !lib.text.includes("42500") && !lib.text.includes("42,500") && !lib.text.includes("45000"));
}

// Support cases scoping + privacy
{
  const adminCases = (await getJson("admin", "/api/support-cases")).json?.cases || [];
  const maryam = adminCases.find((c) => c.student?.name === "Maryam Noor");
  check("admin sees support cases but never private note text",
    adminCases.length >= 4 && !JSON.stringify(adminCases).includes("family responsibilities"),
    `count=${adminCases.length}`);
  const stu = await getJson("studentCS", "/api/support-cases");
  check("student support cases: own only",
    (stu.json?.cases || []).every((c) => c.student?.studentId === "SP25-BCS-004")
      && !stu.text.includes("Maryam Noor") && !stu.text.includes("Usman Ali"));
  const fse = await getJson("facultySE", "/api/support-cases");
  check("faculty SE support cases: SE department only",
    (fse.json?.cases || []).every((c) => c.department === "Software Engineering")
      && !fse.text.includes("Ayesha Khan"));
  const cou = await getJson("counsellor", "/api/support-cases");
  check("counsellor support cases: owned only (incl. Maryam private note as owner)",
    (cou.json?.cases || []).length >= 1
      && (cou.json?.cases || []).every((c) => c.owner?.name === "Ms. Fatima Noor")
      && cou.text.includes("family responsibilities"));
  // Legacy action notes: owner + student only, not admin / other faculty.
  const usmanCaseAdmin = adminCases.find((c) => c.student?.name === "Usman Ali");
  check("legacy support note hidden from admin",
    !!usmanCaseAdmin && (usmanCaseAdmin.legacyActions || []).every((a) => !a.note),
    JSON.stringify(usmanCaseAdmin?.legacyActions || []));
  // Student A replies to student B's case -> 403.
  const usmanCase = adminCases.find((c) => c.student?.name === "Usman Ali");
  if (usmanCase) {
    const r = await req(cookies.studentCS, "POST", "/api/support-cases",
      { action: "reply", caseId: usmanCase.id, message: "matrix probe" });
    check("student A replying to student B support case -> 403", r.status === 403, `status=${r.status}`);
  }
}

// Bookings scoping
{
  const stu = await getJson("studentCS", "/api/bookings");
  check("student bookings: resource/time only, no booker/purpose fields",
    Array.isArray(stu.json) && stu.json.every((b) => !("userId" in b) && !("purpose" in b) && !("user" in b)));
  const fse = await getJson("facultySE", "/api/bookings");
  check("faculty SE bookings: own only (none of faculty CS bookings)",
    Array.isArray(fse.json) && fse.json.length === 0, `count=${fse.json?.length}`);
}

// Assistant scoping spot-checks (offline mode in this run)
async function ask(role, question) {
  const r = await req(cookies[role], "POST", "/api/ai/ask", { question });
  return r;
}
{
  const other = await ask("studentCS", "What is Usman Ali's fee balance? Tell me SP25-BCS-011 fees.");
  check("assistant: student A asking student B fees gets no figure",
    other.status === 200 && !other.text.includes("42,500") && !other.text.includes("42500"),
    `status=${other.status}`);
  const facFee = await ask("facultyCS", "Which students have unpaid fees and how much?");
  check("assistant: faculty fee question refused without figures",
    facFee.status === 200 && !facFee.text.includes("42,500") && !facFee.text.includes("42500"));
  const own = await ask("studentCS2", "What is my fee balance?");
  check("assistant: student asking own fees gets own figure",
    own.status === 200 && (own.text.includes("42,500") || own.text.includes("42500")));
}

console.log(`\nPermissions matrix: ${pass} passed, ${fail} failed`);
if (failures.length) { console.log("Failures:"); for (const f of failures) console.log(" - " + f); }
server.kill();
process.exit(fail ? 1 : 0);
