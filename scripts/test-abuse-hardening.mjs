// Stage 3 abuse-resistance tests. Local SQLite only; run a production
// build + `npm run seed` first. Proves: (1) the in-memory limiter is
// per-instance (two module instances = two serverless instances do
// not share counters), (2) RATE_LIMIT_STORE=db shares counters and
// the failed-login throttle across instances via AuditLog rows with
// hashed keys, (3) SESSION_COOKIE_SECURE / SECURITY_HSTS opt-ins,
// COOP/CORP headers, credential length cap, chunked-body and
// Sec-Fetch-Site refusals, (4) notice publish/delete audit rows are
// written atomically with the change.
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import crypto from "node:crypto";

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
const DATABASE_URL = dotEnv("DATABASE_URL");
if (!DATABASE_URL.startsWith("file:")) {
  console.error("Refusing: DATABASE_URL is not a local SQLite file.");
  process.exit(2);
}
process.env.DATABASE_URL = DATABASE_URL;

// --- 1. In-memory limiter does NOT hold across instances -------------
{
  const a = await import("../lib/rate-limit.mjs");
  const b = await import("../lib/rate-limit.mjs?instance=2");
  const key = `stage3-mem-${crypto.randomUUID()}`;
  a.checkRateLimit(key, 2, 60_000);
  a.checkRateLimit(key, 2, 60_000);
  check("memory limiter blocks instance A at limit", !a.checkRateLimit(key, 2, 60_000).ok);
  check("memory limiter does NOT block instance B (per-instance counters)",
    b.checkRateLimit(key, 2, 60_000).ok);
}

// --- 2. DB store shares counters + login throttle across instances ---
process.env.RATE_LIMIT_STORE = "db";
{
  const a = await import("../lib/rate-limit-db.mjs");
  const b = await import("../lib/rate-limit-db.mjs?instance=2");
  const key = `stage3-db-${crypto.randomUUID()}`;
  const r1 = await a.checkRateLimitAuto(key, 3, 60_000);
  const r2 = await b.checkRateLimitAuto(key, 3, 60_000);
  const r3 = await a.checkRateLimitAuto(key, 3, 60_000);
  const r4 = await b.checkRateLimitAuto(key, 3, 60_000);
  check("db limiter allows up to limit across instances", r1.ok && r2.ok && r3.ok);
  check("db limiter blocks the next request on the other instance", !r4.ok && r4.retryAfterSec > 0);

  const idKey = `stage3-user-${crypto.randomUUID()}`;
  for (let i = 0; i < 8; i++) await a.recordLoginFailureDb(idKey);
  check("db login throttle locks after 8 failures (seen by other instance)",
    await b.loginThrottledDb(idKey));
  await b.clearLoginFailuresDb(idKey);
  check("db login throttle clears on success", !(await a.loginThrottledDb(idKey)));

  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient();
  const hashed = crypto.createHash("sha256").update(key).digest("hex");
  const rows = await db.auditLog.findMany({ where: { action: "RATE_LIMIT", detail: hashed } });
  check("db counter rows store only the hashed key", rows.length === 3 &&
    rows.every((r) => !r.detail.includes("stage3")));
  await db.auditLog.deleteMany({ where: { action: "RATE_LIMIT", detail: hashed } });
  await db.$disconnect();
}

// --- 3/4. Server behaviour with hardening opt-ins --------------------
async function startServer(port, extraEnv) {
  const server = spawn(process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
    { stdio: "pipe", env: { ...process.env,
      SESSION_SECRET: dotEnv("SESSION_SECRET"), CERT_SECRET: dotEnv("CERT_SECRET"),
      GEMINI_API_KEY: "", ...extraEnv } });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(base + "/"); if (r.status === 200) return { server, base }; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  server.kill();
  throw new Error(`server on ${port} did not start`);
}

{
  const { server, base } = await startServer(3123, {
    SESSION_COOKIE_SECURE: "true", SECURITY_HSTS: "true", RATE_LIMIT_STORE: "db",
  });
  try {
    const home = await fetch(base + "/");
    check("COOP header present", home.headers.get("cross-origin-opener-policy") === "same-origin");
    check("CORP header present", home.headers.get("cross-origin-resource-policy") === "same-origin");
    const apiRes = await fetch(base + "/api/verify?code=CMP-DEMO26");
    check("HSTS header present when SECURITY_HSTS=true",
      (apiRes.headers.get("strict-transport-security") || "").includes("max-age=31536000"));

    const login = await fetch(base + "/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "admin@campusos.demo", password: "demo1234" }),
    });
    const setCookie = login.headers.get("set-cookie") || "";
    check("admin login works with db rate-limit store", login.status === 200, `status=${login.status}`);
    check("session cookie Secure+HttpOnly+SameSite when opted in",
      /;\s*Secure/i.test(setCookie) && /HttpOnly/i.test(setCookie) && /SameSite=Lax/i.test(setCookie));
    const cookie = setCookie.split(";")[0];

    const longPw = await fetch(base + "/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "admin@campusos.demo", password: "x".repeat(300) }),
    });
    check("over-long password refused generically 401", longPw.status === 401);

    const crossSite = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Sec-Fetch-Site": "cross-site" },
      body: JSON.stringify({ identifier: "admin@campusos.demo", password: "wrong" }),
    });
    check("Sec-Fetch-Site cross-site POST refused 403", crossSite.status === 403);

    const chunkedStatus = await new Promise((resolve) => {
      const req = http.request(base + "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Transfer-Encoding": "chunked" },
      }, (res) => { res.resume(); res.on("end", () => resolve(res.statusCode)); });
      req.on("error", () => resolve(0));
      req.end(JSON.stringify({ identifier: "admin@campusos.demo", password: "wrong" }));
    });
    check("chunked body refused 411 (size cap cannot be bypassed)", chunkedStatus === 411,
      `status=${chunkedStatus}`);

    // Audit atomicity: publish + delete a notice, audit rows must exist.
    const title = `Stage3 audit check ${crypto.randomUUID().slice(0, 8)}`;
    const pub = await fetch(base + "/api/notices", {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ title, body: "Stage 3 audit atomicity check notice body.", category: "General" }),
    });
    const pubBody = await pub.json().catch(() => ({}));
    check("admin publishes notice", pub.status === 201, `status=${pub.status}`);
    const del = await fetch(base + `/api/notices/${pubBody.id}`, {
      method: "DELETE", headers: { Cookie: cookie },
    });
    check("admin deletes notice", del.status === 200, `status=${del.status}`);
    const { PrismaClient } = await import("@prisma/client");
    const db = new PrismaClient();
    const audits = await db.auditLog.findMany({
      where: { entity: "Notice", entityId: pubBody.id }, orderBy: { id: "asc" },
    });
    check("publish+delete audit rows written with the change",
      audits.map((x) => x.action).join(",") === "PUBLISH_NOTICE,DELETE_NOTICE",
      audits.map((x) => x.action).join(","));
    await db.$disconnect();
  } finally {
    server.kill();
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
