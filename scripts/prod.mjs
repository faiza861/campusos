// Production database helper — runs Prisma against Neon Postgres using
// prisma/schema.production.prisma, reading DATABASE_URL from .env.production
// (gitignored; copy .env.production.example and paste the Neon string there).
//
// Usage:
//   npm run db:push:prod   create/update tables in Neon
//   npm run seed:prod      seed demo data (RESETS all app data — see warning)
//
// SAFETY GUARD (Stage 2 hardening): DRY-RUN BY DEFAULT. Nothing is
// executed unless ALL THREE conditions hold:
//   1. the explicit flag  --execute-destructive  is given, AND
//   2. the typed confirmation  --confirm-host=<database hostname>
//      exactly matches the host in DATABASE_URL, AND
//   3. PROD_DESTRUCTIVE_ALLOWED=yes is set in the shell environment
//      (a value inside .env.production does NOT count — it must be a
//      deliberate, per-shell decision, not a saved file).
// Without the flag the script only prints what WOULD happen (dry-run);
// with the flag but a missing condition it refuses. It never prints the
// DATABASE_URL or any secret value.
//
// Example (real run, after a backup — see docs/OPERATIONS.md):
//   PROD_DESTRUCTIVE_ALLOWED=yes npm run seed:prod -- \
//     --execute-destructive --confirm-host=<your-neon-host>
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const envPath = path.join(root, ".env.production");

// Captured BEFORE .env.production is loaded, and that file is never
// allowed to set it: the permission must come from the operator's shell.
const destructiveAllowed = process.env.PROD_DESTRUCTIVE_ALLOWED === "yes";

const cmd = process.argv[2];
const flags = process.argv.slice(3);
let executeFlag = false;
let confirmHost = null;
for (const flag of flags) {
  if (flag === "--execute-destructive") executeFlag = true;
  else if (flag.startsWith("--confirm-host=")) confirmHost = flag.slice("--confirm-host=".length);
  else {
    console.error(`[prod-guard] REFUSED: unknown flag "${flag}".`);
    console.error("Usage: node scripts/prod.mjs <push|seed> [--execute-destructive --confirm-host=<hostname>]");
    process.exit(1);
  }
}
if (cmd !== "push" && cmd !== "seed") {
  console.error("Usage: node scripts/prod.mjs <push|seed> [--execute-destructive --confirm-host=<hostname>]");
  process.exit(1);
}

if (!existsSync(envPath)) {
  console.error(
    "Missing .env.production — copy .env.production.example to .env.production\n" +
      "and paste your Neon DATABASE_URL into it (it is gitignored, never commit it)."
  );
  process.exit(1);
}

for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (m && !line.trim().startsWith("#")) {
    // The destructive permission can never come from a saved file.
    if (m[1] === "PROD_DESTRUCTIVE_ALLOWED") continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const url = process.env.DATABASE_URL || "";
let dbHost = "";
let dbName = "";
try {
  const parsed = new URL(url);
  if (!/^postgres(ql)?:$/.test(parsed.protocol)) throw new Error("not postgres");
  dbHost = parsed.hostname;
  dbName = parsed.pathname.replace(/^\//, "") || "(default)";
} catch {
  console.error(
    "DATABASE_URL in .env.production is not a Postgres URL. Paste the Neon\n" +
      "connection string (starts with postgresql://) and try again."
  );
  process.exit(1);
}

// --- Print exactly what would happen, before any decision ---------------
console.log(`[prod-guard] command: ${cmd === "push" ? "db:push:prod (prisma db push, production schema)" : "seed:prod (prisma/seed.ts)"}`);
console.log(`[prod-guard] target database host: ${dbHost}  database: ${dbName}`);
if (cmd === "seed") {
  console.log(
    "[prod-guard] WARNING: seeding RESETS the production database. Every row in\n" +
      "  these tables is DELETED and replaced with demo data: User, Application,\n" +
      "  ApprovalStep, ClearanceStep, LibraryRecord, HostelRecord, Document\n" +
      "  (all issued certificates, including CMP-LMKBUF), Booking, Notice,\n" +
      "  TimetableEntry, AttendanceRecord, FeeRecord, AuditLog, AiCallLog,\n" +
      "  KbArticle, WeeklyWorkload, MarksRecord, SupportCase, SupportAction,\n" +
      "  SupportContact, SupportReply."
  );
} else {
  console.log(
    "[prod-guard] db push syncs the production tables to prisma/schema.production.prisma.\n" +
      "  Additive changes are safe; a schema change that removes/renames a column\n" +
      "  or table can DROP that data (Prisma refuses data-loss changes unless\n" +
      "  --accept-data-loss is passed, which this script never does)."
  );
}

// --- The three-condition guard --------------------------------------------
const conditions = [
  ["explicit flag --execute-destructive", executeFlag],
  [`typed host confirmation --confirm-host=${dbHost}`, confirmHost !== null && confirmHost.toLowerCase() === dbHost.toLowerCase()],
  ["shell env PROD_DESTRUCTIVE_ALLOWED=yes", destructiveAllowed],
];
for (const [label, ok] of conditions) {
  console.log(`[prod-guard] ${ok ? "OK     " : "MISSING"} ${label}`);
}
if (confirmHost !== null && confirmHost.toLowerCase() !== dbHost.toLowerCase()) {
  console.log(`[prod-guard] note: --confirm-host value does not match the DATABASE_URL host (${dbHost}).`);
}

if (!executeFlag) {
  console.log("[prod-guard] DRY RUN — nothing was executed, nothing was changed.");
  console.log("[prod-guard] To run for real (after a backup, see docs/OPERATIONS.md):");
  console.log(`[prod-guard]   PROD_DESTRUCTIVE_ALLOWED=yes npm run ${cmd === "push" ? "db:push:prod" : "seed:prod"} -- --execute-destructive --confirm-host=${dbHost}`);
  process.exit(0);
}
if (!conditions.every(([, ok]) => ok)) {
  console.error("[prod-guard] REFUSED: --execute-destructive was given but not all three conditions hold. Nothing was executed.");
  process.exit(1);
}

// Seed-specific secret check (unchanged): the seed signs CMP-DEMO26 with
// CERT_SECRET; it must be the same value configured in Vercel, or the
// seeded certificate will verify as TAMPERED in production.
if (cmd === "seed") {
  const certSecret = process.env.CERT_SECRET || "";
  if (certSecret.length < 32 || certSecret.startsWith("change-me-example-")) {
    console.error(
      "CERT_SECRET in .env.production is missing, short, or still the example placeholder.\n" +
        "Paste the exact CERT_SECRET value set in Vercel's environment variables into\n" +
        ".env.production (gitignored) so the seeded CMP-DEMO26 certificate verifies as VALID."
    );
    process.exit(1);
  }
}

console.log(`[prod-guard] EXECUTING ${cmd} against host ${dbHost} — all three conditions confirmed.`);

const schema = "prisma/schema.production.prisma";
const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");

function run(args) {
  const r = spawnSync(process.execPath, args, { stdio: "inherit", cwd: root, env: process.env });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// The generated client must match the production schema before push/seed.
run([prismaCli, "generate", "--schema", schema]);

if (cmd === "push") {
  run([prismaCli, "db", "push", "--schema", schema]);
} else {
  run([tsxCli, "prisma/seed.ts"]);
}
console.log(`[prod-guard] DONE: ${cmd} completed against host ${dbHost}.`);
