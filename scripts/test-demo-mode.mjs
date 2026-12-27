// DEMO_MODE control (Stage 1 hardening) + prod-hardening-check script.
// DEMO_MODE=true (default) shows the demonstration accounts box exactly
// as before; DEMO_MODE=false renders no demo box, password hint or demo
// identifier in English or Urdu, ships none in the login JS chunks, and
// the assistant's sign-in how-to stops mentioning demo accounts.
// Local SQLite only; run a production build + `npm run seed` first.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";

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
const SECRETS = {
  SESSION_SECRET: dotEnv("SESSION_SECRET"),
  CERT_SECRET: dotEnv("CERT_SECRET"),
  DATABASE_URL: dotEnv("DATABASE_URL"),
  GEMINI_API_KEY: "",
};

async function startServer(port, demoMode) {
  const env = { ...process.env, ...SECRETS };
  if (demoMode === undefined) delete env.DEMO_MODE; else env.DEMO_MODE = demoMode;
  const server = spawn(process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
    { stdio: "pipe", env });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(base + "/"); if (r.status === 200) return { server, base }; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  server.kill();
  throw new Error(`server on ${port} did not start`);
}

const DEMO_STRINGS = ["demo1234", "admin@campusos.demo", "faculty@campusos.demo",
  "library@campusos.demo", "Demonstration accounts", "نمونہ اکاؤنٹس"];

// --- DEMO_MODE=true: box shown exactly as before -----------------------
{
  const { server, base } = await startServer(3141, "true");
  try {
    const html = await (await fetch(base + "/")).text();
    check("DEMO_MODE=true shows demonstration box (EN)",
      html.includes("Demonstration accounts") && html.includes("demo1234") && html.includes("SP25-BCS-004"));
    const ur = await (await fetch(base + "/", { headers: { cookie: "campusos-lang=ur" } })).text();
    check("DEMO_MODE=true shows demonstration box (Urdu)", ur.includes("نمونہ اکاؤنٹس"));
  } finally { server.kill(); }
}

// --- DEMO_MODE unset: same as true (default keeps today's behaviour) --
{
  const { server, base } = await startServer(3142, undefined);
  try {
    const html = await (await fetch(base + "/")).text();
    check("DEMO_MODE unset shows demonstration box (default)",
      html.includes("Demonstration accounts") && html.includes("demo1234"));
  } finally { server.kill(); }
}

// --- DEMO_MODE=false: nothing demo anywhere ----------------------------
{
  const { server, base } = await startServer(3143, "false");
  try {
    const html = await (await fetch(base + "/")).text();
    check("DEMO_MODE=false hides box + credentials (EN)",
      DEMO_STRINGS.every((s) => !html.includes(s)) && html.includes("Sign in to CampusOS"));
    const ur = await (await fetch(base + "/", { headers: { cookie: "campusos-lang=ur" } })).text();
    check("DEMO_MODE=false hides box + credentials (Urdu)",
      DEMO_STRINGS.every((s) => !ur.includes(s)));
    // The login JS chunks must not carry the credentials either.
    const chunks = [...html.matchAll(/src="(\/_next\/static\/[^"]+\.js)"/g)].map((m) => m[1]);
    let bundle = "";
    for (const c of chunks) bundle += await (await fetch(base + c)).text();
    check("DEMO_MODE=false login JS chunks contain no demo credentials",
      chunks.length > 0 && !bundle.includes("demo1234") && !bundle.includes("admin@campusos.demo"),
      `${chunks.length} chunks scanned`);
    // Assistant sign-in how-to (Roman Urdu question) must not mention
    // demo accounts when demo mode is off.
    const login = await fetch(base + "/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "SP25-BCS-004", password: "demo1234" }),
    });
    const cookie = login.headers.get("set-cookie")?.split(";")[0] || "";
    const ask = await fetch(base + "/api/ai/ask", {
      method: "POST", headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ question: "login kaise karun, password kahan likhun?" }),
    });
    const answer = JSON.stringify(await ask.json().catch(() => ({})));
    check("DEMO_MODE=false assistant how-to mentions no demo accounts (Roman Urdu)",
      ask.status === 200 && !/demo accounts/i.test(answer) && !answer.includes("demo1234"));
  } finally { server.kill(); }
}

// --- prod-hardening-check.mjs on the seeded local DB -------------------
{
  const run = spawnSync(process.execPath, ["scripts/prod-hardening-check.mjs"],
    { encoding: "utf8", env: { ...process.env, ...SECRETS } });
  check("hardening check exits non-zero on seeded demo DB", run.status === 1, `exit=${run.status}`);
  check("hardening check flags demo-password users incl. admin",
    /admin@campusos\.demo \(ADMIN\) still uses the known demo password/.test(run.stdout));
  check("hardening check reports demo certificate row",
    run.stdout.includes("CMP-DEMO26"));
  check("hardening check secret report is yes/no only (no values)",
    run.stdout.includes("SESSION_SECRET: set=yes") &&
    !run.stdout.includes(SECRETS.SESSION_SECRET) && !run.stdout.includes(SECRETS.CERT_SECRET));
  const refused = spawnSync(process.execPath, ["scripts/prod-hardening-check.mjs"],
    { encoding: "utf8", env: { ...process.env, DATABASE_URL: "" } });
  check("hardening check refuses without DATABASE_URL",
    refused.status === 2 && /REFUSED/.test(refused.stderr));
}

console.log(`demo-mode: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
