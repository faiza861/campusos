// Stage 2 hardening: scripts/prod.mjs three-condition guard tests.
// Runs a COPY of prod.mjs in a temp directory against a FAKE database
// URL (fake-host.invalid — never resolves, never a real database).
// The temp copy has no node_modules, so even the guard-passing path
// could not execute Prisma; these tests never run anything destructive
// and never touch a real database. They prove the script refuses
// unless ALL THREE hold: --execute-destructive flag, typed
// --confirm-host matching the DATABASE_URL host, and shell env
// PROD_DESTRUCTIVE_ALLOWED=yes (a value in .env.production must not count).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let passed = 0, failed = 0;
const check = (name, ok, extra = "") => {
  if (ok) { passed++; console.log(`  ok ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${extra}`); }
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "campusos-prod-guard-"));
fs.mkdirSync(path.join(tmp, "scripts"));
fs.copyFileSync(path.join(root, "scripts", "prod.mjs"), path.join(tmp, "scripts", "prod.mjs"));
const FAKE_HOST = "fake-host.invalid";
const FAKE_PASSWORD = "fake-password-must-never-print";
function writeEnv(extra = "") {
  fs.writeFileSync(path.join(tmp, ".env.production"),
    `DATABASE_URL=postgresql://fakeuser:${FAKE_PASSWORD}@${FAKE_HOST}:5432/fakedb\n` +
    `CERT_SECRET=${"f".repeat(48)}\n${extra}`);
}
writeEnv();

function run(args, env = {}) {
  const clean = { ...process.env };
  delete clean.PROD_DESTRUCTIVE_ALLOWED;
  const r = spawnSync(process.execPath, [path.join(tmp, "scripts", "prod.mjs"), ...args],
    { encoding: "utf8", env: { ...clean, ...env } });
  return { status: r.status, out: `${r.stdout || ""}\n${r.stderr || ""}` };
}

let r = run(["seed"]);
check("seed with no flag is a dry run (exit 0, prints what would be erased)",
  r.status === 0 && r.out.includes("DRY RUN") && r.out.includes("Document") && r.out.includes(FAKE_HOST), r.out.slice(0, 300));
check("dry run does not execute", !r.out.includes("EXECUTING"));

r = run(["push"]);
check("push with no flag is a dry run", r.status === 0 && r.out.includes("DRY RUN") && !r.out.includes("EXECUTING"));

r = run(["seed", "--execute-destructive"]);
check("flag only (no host confirmation, no env) refuses",
  r.status !== 0 && r.out.includes("REFUSED") && !r.out.includes("EXECUTING"));

r = run(["seed", "--execute-destructive"], { PROD_DESTRUCTIVE_ALLOWED: "yes" });
check("flag + env, no host confirmation refuses",
  r.status !== 0 && r.out.includes("REFUSED") && !r.out.includes("EXECUTING"));

r = run(["seed", "--execute-destructive", `--confirm-host=${FAKE_HOST}`]);
check("flag + correct host, no env refuses",
  r.status !== 0 && r.out.includes("REFUSED") && !r.out.includes("EXECUTING"));

r = run(["seed", "--execute-destructive", "--confirm-host=some-other-host.invalid"],
  { PROD_DESTRUCTIVE_ALLOWED: "yes" });
check("flag + env + WRONG host refuses",
  r.status !== 0 && r.out.includes("REFUSED") && !r.out.includes("EXECUTING"));

r = run(["push", "--execute-destructive", `--confirm-host=${FAKE_HOST}`]);
check("push flag + host, no env refuses", r.status !== 0 && r.out.includes("REFUSED"));

writeEnv("PROD_DESTRUCTIVE_ALLOWED=yes\n");
r = run(["seed", "--execute-destructive", `--confirm-host=${FAKE_HOST}`]);
check("PROD_DESTRUCTIVE_ALLOWED inside .env.production does NOT count",
  r.status !== 0 && r.out.includes("REFUSED") && !r.out.includes("EXECUTING"));
writeEnv();

r = run(["seed", "--force"]);
check("unknown flag refuses", r.status !== 0 && r.out.includes("REFUSED"));

r = run(["destroy"]);
check("unknown command refuses", r.status !== 0);

r = run(["seed", "--execute-destructive", `--confirm-host=${FAKE_HOST}`],
  { PROD_DESTRUCTIVE_ALLOWED: "true" });
check("env value other than exactly 'yes' refuses",
  r.status !== 0 && r.out.includes("REFUSED"));

// All three conditions in the temp copy: the guard passes and the script
// tries to start Prisma — which does not exist in the temp directory, so
// it fails immediately without any database connection. This proves the
// guard itself is the only gate, using a fake host throughout.
r = run(["seed", "--execute-destructive", `--confirm-host=${FAKE_HOST}`],
  { PROD_DESTRUCTIVE_ALLOWED: "yes" });
check("all three conditions pass the guard (then fails safely: no Prisma in temp copy)",
  r.out.includes("EXECUTING") && r.status !== 0, r.out.slice(0, 300));

const all = run(["seed"]);
check("database password never printed", !all.out.includes(FAKE_PASSWORD) && !r.out.includes(FAKE_PASSWORD));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nprod-guard: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
