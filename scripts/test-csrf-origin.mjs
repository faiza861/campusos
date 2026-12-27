// CSRF Origin middleware: x-forwarded-host acceptance and the
// CSRF_ORIGIN_CHECK=off emergency switch (Origin only — size and
// content-type checks must keep running). Local SQLite only; run a
// production build + `npm run seed` first.
import { spawn } from "node:child_process";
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

async function startServer(port, extraEnv) {
  const server = spawn(process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
    { stdio: "pipe", env: { ...process.env,
        SESSION_SECRET: dotEnv("SESSION_SECRET"),
        CERT_SECRET: dotEnv("CERT_SECRET"),
        GEMINI_API_KEY: "", ...extraEnv } });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(base + "/"); if (r.status === 200) return { server, base }; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  server.kill();
  throw new Error(`server on ${port} did not start`);
}

async function loginAttempt(base, headers, body) {
  const r = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: body ?? JSON.stringify({ identifier: "SP25-BCS-004", password: "wrong-password" }),
  });
  await r.text();
  return r.status;
}

// --- Default: Origin check ON -------------------------------------------
{
  const { server, base } = await startServer(3111, {});
  try {
    check("no Origin: reaches handler (401 wrong password)",
      (await loginAttempt(base, {})) === 401);
    check("same-origin Origin: reaches handler",
      (await loginAttempt(base, { Origin: base })) === 401);
    check("cross-origin Origin: 403",
      (await loginAttempt(base, { Origin: "https://evil.example" })) === 403);
    check("Origin matching x-forwarded-host: reaches handler",
      (await loginAttempt(base, {
        Origin: "https://campusos.example.edu",
        "x-forwarded-host": "campusos.example.edu",
      })) === 401);
    check("Origin matching first x-forwarded-host in chain: reaches handler",
      (await loginAttempt(base, {
        Origin: "https://campusos.example.edu",
        "x-forwarded-host": "campusos.example.edu, internal.local",
      })) === 401);
    check("Origin matching neither host nor x-forwarded-host: 403",
      (await loginAttempt(base, {
        Origin: "https://evil.example",
        "x-forwarded-host": "campusos.example.edu",
      })) === 403);
    check("malformed Origin: 403",
      (await loginAttempt(base, { Origin: "not a url" })) === 403);
  } finally { server.kill(); }
}

// --- CSRF_ORIGIN_CHECK=off: Origin ignored, other checks stay ------------
{
  const { server, base } = await startServer(3112, { CSRF_ORIGIN_CHECK: "off" });
  try {
    check("off: cross-origin Origin reaches handler (401, not 403)",
      (await loginAttempt(base, { Origin: "https://evil.example" })) === 401);
    check("off: malformed Origin reaches handler",
      (await loginAttempt(base, { Origin: "not a url" })) === 401);
    const big = JSON.stringify({ identifier: "x".repeat(1_100_000), password: "y" });
    check("off: oversized body still 413",
      (await loginAttempt(base, { Origin: "https://evil.example" }, big)) === 413);
    const r = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "text/plain", Origin: "https://evil.example" },
      body: "{}",
    });
    await r.text();
    check("off: non-JSON content type still 415", r.status === 415, `status=${r.status}`);
  } finally { server.kill(); }
}

console.log(`\nCSRF origin: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
