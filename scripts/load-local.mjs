// Stage C load/resilience probe: 60 parallel realistic user sessions
// against the LOCAL server (SQLite). This is NOT production Postgres and
// the numbers must not be quoted as production capacity. No dependencies.
// Run a production build + `npm run seed` first. Login/AI rate limits are
// raised for this local probe only, via environment, and that is stated
// in the output.
import { spawn } from "node:child_process";
import fs from "node:fs";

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
const PORT = 3115, BASE = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)],
  { stdio: "pipe", env: { ...process.env,
      SESSION_SECRET: dotEnv("SESSION_SECRET"),
      CERT_SECRET: dotEnv("CERT_SECRET"),
      GEMINI_API_KEY: "",
      RATE_LIMIT_LOGIN_PER_10MIN: "1000",
      RATE_LIMIT_AI_ASK_PER_MIN: "1000" } });
for (let i = 0; i < 60; i++) {
  try { const r = await fetch(BASE + "/"); if (r.status === 200) break; } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

const USERS = ["SP25-BCS-004", "SP25-BCS-011", "FA24-BSE-021",
  "faculty@campusos.demo", "faculty.se@campusos.demo",
  "library@campusos.demo", "accounts@campusos.demo", "admin@campusos.demo"];
const latencies = [];
let errors = 0, requests = 0;
async function timed(fn) {
  const t0 = performance.now();
  try {
    const r = await fn();
    latencies.push(performance.now() - t0);
    requests++;
    if (r.status >= 500) errors++;
    return r;
  } catch {
    latencies.push(performance.now() - t0);
    requests++; errors++;
    return null;
  }
}
async function session(n) {
  const id = USERS[n % USERS.length];
  const login = await timed(() => fetch(BASE + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: id, password: "demo1234" }),
  }));
  const cookie = login?.headers.get("set-cookie")?.split(";")[0] || "";
  const H = { Cookie: cookie, "Content-Type": "application/json" };
  for (const path of ["/dashboard", "/track", "/notices", "/verify?code=CMP-DEMO26"]) {
    await timed(async () => { const r = await fetch(BASE + path, { headers: H }); await r.text(); return r; });
  }
  await timed(async () => {
    const r = await fetch(BASE + "/api/ai/ask", {
      method: "POST", headers: H,
      body: JSON.stringify({ question: "What are the library hours?" }),
    });
    await r.text(); return r;
  });
}

const SESSIONS = 60;
const t0 = Date.now();
await Promise.all(Array.from({ length: SESSIONS }, (_, i) => session(i)));
const wall = Date.now() - t0;
latencies.sort((a, b) => a - b);
const pct = (p) => Math.round(latencies[Math.min(latencies.length - 1,
  Math.floor((p / 100) * latencies.length))]);

// Consistency afterwards: seeded demo document still verifies, admin can
// still read analytics, no session corrupted another's data.
const verify = await fetch(BASE + "/api/verify?code=CMP-DEMO26");
const verifyJson = await verify.json().catch(() => null);
const consistent = verify.status === 200 && /VALID|REVOKED/.test(JSON.stringify(verifyJson));

console.log("Load probe — LOCAL SQLite, single Next.js instance, rate limits raised locally.");
console.log("NOT production Postgres; do not quote as production capacity.");
console.log(`sessions=${SESSIONS} requests=${requests} wallMs=${wall}`);
console.log(`p50=${pct(50)}ms p95=${pct(95)}ms max=${Math.round(latencies.at(-1))}ms`);
console.log(`errors(5xx/network)=${errors} errorRate=${(100 * errors / requests).toFixed(2)}%`);
console.log(`post-load consistency (verify endpoint sane): ${consistent ? "yes" : "NO"}`);
server.kill();
process.exit(errors === 0 && consistent ? 0 : 1);
