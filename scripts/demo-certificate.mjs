// Local demonstration of certificate tamper detection.
//
//   npm run demo:tamper    edit the seeded CMP-DEMO26 printed name in
//                          the LOCAL demo database, so /verify then
//                          reports TAMPERED (signature mismatch)
//   npm run demo:restore   restore the exact original printed name,
//                          so /verify reports VALID again
//
// Safety: refuses to run unless DATABASE_URL is a local SQLite file:
// URL. It never touches a production/Postgres database. It does not
// need (and never reads) CERT_SECRET: tampering only edits a printed
// field, exactly like an attacker with database access would; the
// stored HMAC-SHA256 signature then no longer matches. Restore puts
// back the original field value recorded at tamper time, so the
// original signature matches again.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const mode = process.argv[2];
if (!["tamper", "restore"].includes(mode)) {
  console.error("Usage: node scripts/demo-certificate.mjs <tamper|restore>");
  process.exit(2);
}

// DATABASE_URL from the environment wins; otherwise read .env.
function envFromDotEnv(name) {
  const file = path.join(root, ".env");
  if (!fs.existsSync(file)) return undefined;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && m[1] === name) return m[2];
  }
  return undefined;
}
const databaseUrl = process.env.DATABASE_URL || envFromDotEnv("DATABASE_URL") || "";
if (!databaseUrl.startsWith("file:")) {
  console.error(
    `Refusing to run demo:${mode}: DATABASE_URL is not a local SQLite file: URL ` +
      `(got ${databaseUrl ? databaseUrl.split(":")[0] + ":…" : "nothing"}). ` +
      "This demo only edits the local demo database and must never touch production.",
  );
  process.exit(1);
}
// Prisma resolves relative SQLite paths against the prisma/ folder.
const dbPath = databaseUrl.slice("file:".length);
const absoluteDbPath = path.isAbsolute(dbPath) ? dbPath : path.join(root, "prisma", dbPath);
if (!fs.existsSync(absoluteDbPath)) {
  console.error(`Refusing to run demo:${mode}: local database file not found at ${absoluteDbPath}. Run: npx prisma db push && npm run seed`);
  process.exit(1);
}
process.env.DATABASE_URL = `file:${absoluteDbPath}`;

const backupFile = path.join(root, "prisma", ".demo-tamper-backup.json");
const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();
try {
  const doc = await prisma.document.findUnique({ where: { verificationCode: "CMP-DEMO26" } });
  if (!doc) {
    console.error("CMP-DEMO26 not found in the local demo database. Run: npm run seed");
    process.exit(1);
  }
  if (mode === "tamper") {
    if (fs.existsSync(backupFile)) {
      console.log("CMP-DEMO26 is already tampered (backup exists). Run: npm run demo:restore");
      process.exit(0);
    }
    const altered = `${doc.printedName} — ALTERED`;
    fs.writeFileSync(
      backupFile,
      JSON.stringify({ verificationCode: doc.verificationCode, printedName: doc.printedName }, null, 2),
    );
    await prisma.document.update({
      where: { id: doc.id },
      data: { printedName: altered },
    });
    console.log(
      `Tampered CMP-DEMO26 printed name: "${doc.printedName}" -> "${altered}" (local demo DB only). ` +
        "Open /verify?code=CMP-DEMO26 — it should now report TAMPERED. Restore with: npm run demo:restore",
    );
  } else {
    let original = "Ayesha Khan"; // seeded value, if the backup was lost
    if (fs.existsSync(backupFile)) {
      try {
        original = JSON.parse(fs.readFileSync(backupFile, "utf8")).printedName || original;
      } catch {}
    }
    await prisma.document.update({
      where: { id: doc.id },
      data: { printedName: original },
    });
    if (fs.existsSync(backupFile)) fs.unlinkSync(backupFile);
    console.log(
      `Restored CMP-DEMO26 printed name to "${original}". ` +
        "Open /verify?code=CMP-DEMO26 — it should report VALID again.",
    );
  }
} finally {
  await prisma.$disconnect();
}
