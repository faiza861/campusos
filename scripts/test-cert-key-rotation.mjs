// Stage 2 hardening: certificate key rotation without a schema change.
// Signing always uses the current CERT_SECRET; verification also accepts
// one previous key (CERT_SECRET_PREVIOUS) while it is set, so existing
// certificates stay VALID across a rotation. Dummy secrets only; no
// database, no server.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OLD = "old-dummy-cert-secret-for-tests-0123456789abcdef";
const NEW = "new-dummy-cert-secret-for-tests-0123456789abcdef";

const code = `
  import { signDocument, evaluateDocument } from "./lib/document-signing.ts";
  const fields = {
    verificationCode: "CMP-TEST01", printedName: "Test Student",
    printedRegNo: "SP25-BCS-999", printedDepartment: "Computer Science",
    title: "Clearance Certificate", body: "Test body.",
    issuedAt: new Date("2026-12-27T00:00:00.000Z"),
  };
  const results = {};
  // Issued under the OLD key.
  process.env.CERT_SECRET = ${JSON.stringify(OLD)};
  delete process.env.CERT_SECRET_PREVIOUS;
  const oldDoc = { ...fields, ...signDocument(fields), revokedAt: null };
  results.validBeforeRotation = evaluateDocument(oldDoc);
  // Rotate: new current key, old kept as previous -> still VALID.
  process.env.CERT_SECRET = ${JSON.stringify(NEW)};
  process.env.CERT_SECRET_PREVIOUS = ${JSON.stringify(OLD)};
  results.validDuringRotation = evaluateDocument(oldDoc);
  // New documents are signed with the NEW key and verify without previous.
  const newDoc = { ...fields, verificationCode: "CMP-TEST02", ...signDocument({ ...fields, verificationCode: "CMP-TEST02" }), revokedAt: null };
  delete process.env.CERT_SECRET_PREVIOUS;
  results.newDocValidAfterPreviousRemoved = evaluateDocument(newDoc);
  // Old-key document after previous is removed -> TAMPERED (documented).
  results.oldDocTamperedAfterPreviousRemoved = evaluateDocument(oldDoc);
  // Tampered printed field is TAMPERED even while previous key is set.
  process.env.CERT_SECRET_PREVIOUS = ${JSON.stringify(OLD)};
  results.tamperedField = evaluateDocument({ ...oldDoc, printedName: "Someone Else" });
  // Revocation still takes precedence over a valid old-key signature.
  results.revokedPrecedence = evaluateDocument({ ...oldDoc, revokedAt: new Date() });
  // An invalid previous value is a loud configuration error.
  process.env.CERT_SECRET_PREVIOUS = "short";
  try { evaluateDocument(oldDoc); results.invalidPreviousThrows = false; }
  catch { results.invalidPreviousThrows = true; }
  console.log(JSON.stringify(results));
`;
const r = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "-e", code],
  { cwd: root, encoding: "utf8", env: { ...process.env, CERT_SECRET: OLD } });
let res = {};
try { res = JSON.parse((r.stdout || "").trim().split("\n").pop()); } catch {}
let passed = 0, failed = 0;
const check = (name, ok) => { if (ok) { passed++; console.log(`  ok ${name}`); } else { failed++; console.log(`  FAIL ${name}`); } };
check("document VALID before rotation", res.validBeforeRotation === "VALID");
check("existing document stays VALID during rotation (CERT_SECRET_PREVIOUS set)", res.validDuringRotation === "VALID");
check("new document signed with new key verifies after previous removed", res.newDocValidAfterPreviousRemoved === "VALID");
check("old-key document TAMPERED after previous removed (documented behaviour)", res.oldDocTamperedAfterPreviousRemoved === "TAMPERED");
check("tampered printed field TAMPERED even with previous key", res.tamperedField === "TAMPERED");
check("revoked takes precedence over old-key signature", res.revokedPrecedence === "REVOKED");
check("invalid CERT_SECRET_PREVIOUS throws instead of being ignored", res.invalidPreviousThrows === true);
if (failed) console.log((r.stdout || "") + (r.stderr || ""));
console.log(`\ncert-key-rotation: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
