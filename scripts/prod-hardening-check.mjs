// Read-only production hardening check (Stage 1).
//
// Usage:
//   DATABASE_URL=<url> SESSION_SECRET=... CERT_SECRET=... \
//     node scripts/prod-hardening-check.mjs
//
// It ONLY reads: every query is a SELECT (Prisma findMany with a field
// list); it never writes, updates or deletes anything, and it never
// prints a secret value or a password hash. It refuses to run when
// DATABASE_URL is missing. Exit code: 0 = no problems, 1 = problems
// found, 2 = refused / could not run.
//
// The Prisma client must have been generated for the same provider as
// DATABASE_URL (SQLite locally via `prisma generate`, Postgres in a
// production build via `prisma generate --schema
// prisma/schema.production.prisma`, which `npm run build:prod` does).
import crypto from "node:crypto";

const DEMO_PASSWORD = "demo1234";
const KNOWN_ROLES = new Set([
  "STUDENT", "FACULTY", "LIBRARY_OFFICER", "HOSTEL_OFFICER",
  "ACCOUNTS_OFFICER", "COUNSELLOR", "ADMIN",
]);
const DEMO_CERT_CODES = ["CMP-DEMO26", "CMP-LMKBUF"];
const PLACEHOLDER_PREFIXES = ["change-me-example-", "dev-only-change-me"];

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("REFUSED: DATABASE_URL is not set. Pass the database to inspect explicitly, e.g. DATABASE_URL=<url> node scripts/prod-hardening-check.mjs");
  process.exit(2);
}

function verifyDemoPassword(stored) {
  try {
    const [, salt, hash] = String(stored).split(":");
    const check = crypto.scryptSync(DEMO_PASSWORD, salt, 64).toString("hex");
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(check, "hex"));
  } catch { return false; }
}

function secretReport(name, value, other) {
  const set = Boolean(value);
  const longEnough = set && value.length >= 32;
  const example = set && PLACEHOLDER_PREFIXES.some((p) => value.startsWith(p));
  const different = set && Boolean(other) && value !== other;
  console.log(`  ${name}: set=${set ? "yes" : "no"} 32+chars=${longEnough ? "yes" : "no"} example-value=${example ? "yes" : "no"} differs-from-other=${different ? "yes" : "no"}`);
  return set && longEnough && !example && different;
}

let problems = 0;
let warnings = 0;
const problem = (msg) => { problems++; console.log(`PROBLEM: ${msg}`); };
const warn = (msg) => { warnings++; console.log(`WARNING: ${msg}`); };

console.log("CampusOS production hardening check (read-only)");
console.log(`Database: ${url.startsWith("file:") ? "SQLite file" : "hosted database (host not printed)"}`);

console.log("Secrets (values never printed):");
const sessionOk = secretReport("SESSION_SECRET", process.env.SESSION_SECRET, process.env.CERT_SECRET);
const certOk = secretReport("CERT_SECRET", process.env.CERT_SECRET, process.env.SESSION_SECRET);
if (!sessionOk) problem("SESSION_SECRET is missing, short, an example value, or equal to CERT_SECRET");
if (!certOk) problem("CERT_SECRET is missing, short, an example value, or equal to SESSION_SECRET");

let prisma;
try {
  const { PrismaClient } = await import("@prisma/client");
  prisma = new PrismaClient({ datasourceUrl: url });
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, studentId: true, passwordHash: true },
    orderBy: { id: "asc" },
  });
  console.log(`Users: ${users.length}`);
  let admins = 0;
  for (const u of users) {
    const who = `#${u.id} ${u.email} (${u.role})`;
    if (verifyDemoPassword(u.passwordHash))
      problem(`${who} still uses the known demo password`);
    if (!KNOWN_ROLES.has(u.role))
      problem(`${who} has an unknown/default role setup`);
    if (u.role === "ADMIN") admins++;
    if (u.role === "STUDENT" && !u.studentId)
      problem(`${who} is a STUDENT with no registration number (cannot sign in as a student)`);
    if (u.role !== "STUDENT" && u.studentId)
      warn(`${who} is staff but carries a student registration number`);
    if (u.email.endsWith("@campusos.demo") && !verifyDemoPassword(u.passwordHash))
      warn(`${who} is a demo-domain account (password changed; delete it if it is not a real person)`);
  }
  if (admins === 0) problem("no ADMIN user exists (nobody can do final approvals or revocations)");
  if (admins > 1) warn(`${admins} ADMIN users exist; keep only named, trusted admins`);

  const docs = await prisma.document.findMany({
    where: { verificationCode: { in: DEMO_CERT_CODES } },
    select: { verificationCode: true, revokedAt: true, printedName: true },
  });
  for (const code of DEMO_CERT_CODES) {
    const d = docs.find((x) => x.verificationCode === code);
    if (!d) { console.log(`Demo certificate ${code}: not present`); continue; }
    const state = d.revokedAt ? "REVOKED" : "active";
    if (code === "CMP-DEMO26")
      problem(`demo certificate ${code} row is present (${state}); it is a seeded fixture, remove it outside a demo deployment`);
    else
      warn(`demo certificate ${code} row is present (${state}); keep it only if the public demo certificate is wanted`);
  }
} catch (e) {
  console.error(`REFUSED: could not read the database (${e?.code || e?.name || "error"}). Check DATABASE_URL and that the Prisma client was generated for its provider.`);
  process.exit(2);
} finally {
  await prisma?.$disconnect().catch(() => {});
}

console.log(`Result: ${problems} problem(s), ${warnings} warning(s)`);
process.exit(problems > 0 ? 1 : 0);
