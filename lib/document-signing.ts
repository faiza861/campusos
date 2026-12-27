// Server-only certificate/document signing (never import from client
// components — CERT_SECRET must not reach the browser bundle).
//
// Every issued document stores its printed fields (printedName,
// printedRegNo, printedDepartment, title, body, issue date =
// createdAt, verification code) plus two digests over the SAME
// canonical string:
//   hash      = SHA-256(canonical)            — unkeyed fingerprint
//   signature = HMAC-SHA256(CERT_SECRET, canonical) — keyed signature
// Verification recomputes both from the stored printed fields. Anyone
// can recompute the fingerprint, but only the server (holding
// CERT_SECRET) can produce a valid signature, so editing a printed
// field in the database makes verification report TAMPERED.
//
// Canonical string (documented, versioned): JSON.stringify of the
// array ["CAMPUSOS-CERT-v1", code, printedName, printedRegNo,
// printedDepartment, title, body, issueDateIso] — JSON encoding makes
// field boundaries unambiguous whatever the field contents are.
import crypto from "crypto";
import { requireSecret, validateSecret } from "./secrets";

export interface PrintedFields {
  verificationCode: string;
  printedName: string;
  printedRegNo: string;
  printedDepartment: string;
  title: string;
  body: string;
  /** Issue instant; stored as Document.createdAt. */
  issuedAt: Date;
}

export function canonicalDocumentString(f: PrintedFields): string {
  return JSON.stringify([
    "CAMPUSOS-CERT-v1",
    f.verificationCode,
    f.printedName,
    f.printedRegNo,
    f.printedDepartment,
    f.title,
    f.body,
    f.issuedAt.toISOString(),
  ]);
}

function hmacHex(secret: string, canonical: string): string {
  return crypto.createHmac("sha256", secret).update(canonical).digest("hex");
}

export function signDocument(f: PrintedFields): { hash: string; signature: string } {
  const canonical = canonicalDocumentString(f);
  return {
    hash: crypto.createHash("sha256").update(canonical).digest("hex"),
    // New documents are always signed with the CURRENT key only.
    signature: hmacHex(requireSecret("CERT_SECRET"), canonical),
  };
}

/**
 * Key rotation without a schema change (Stage 2 hardening): the stored
 * signature format is unchanged (bare HMAC hex, no key id column), so
 * verification accepts the current CERT_SECRET and — only while it is
 * set — one previous key, CERT_SECRET_PREVIOUS. Rotation procedure:
 * set CERT_SECRET_PREVIOUS to the old value and CERT_SECRET to the new
 * value in the same deploy; existing certificates keep verifying VALID,
 * new ones are signed with the new key. Remove CERT_SECRET_PREVIOUS
 * once every document signed with the old key has expired or been
 * reissued — from that moment old-key documents report TAMPERED.
 * An invalid previous value (short/example) is a configuration error,
 * never silently ignored. See docs/OPERATIONS.md.
 */
function previousCertSecret(): string | null {
  const value = process.env.CERT_SECRET_PREVIOUS;
  if (!value) return null;
  const error = validateSecret("CERT_SECRET", value);
  if (error) throw new Error(`CERT_SECRET_PREVIOUS is set but unusable: ${error}`);
  return value;
}

export type DocumentStatus = "VALID" | "TAMPERED" | "REVOKED";

export interface StoredDocument extends PrintedFields {
  hash: string;
  signature: string;
  revokedAt: Date | string | null;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    return ba.length === bb.length && ba.length > 0 && crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

/**
 * Recompute fingerprint + signature from the stored printed fields.
 * REVOKED (admin revocation) takes precedence; otherwise a missing or
 * mismatching signature/fingerprint is TAMPERED; else VALID, meaning
 * the printed fields match the CAMPUSOS demo record as signed.
 */
export function evaluateDocument(doc: StoredDocument): DocumentStatus {
  if (doc.revokedAt) return "REVOKED";
  if (!doc.signature) return "TAMPERED";
  const expected = signDocument(doc);
  if (!timingSafeEqualHex(doc.hash, expected.hash)) return "TAMPERED";
  if (timingSafeEqualHex(doc.signature, expected.signature)) return "VALID";
  const previous = previousCertSecret();
  if (
    previous &&
    timingSafeEqualHex(doc.signature, hmacHex(previous, canonicalDocumentString(doc)))
  )
    return "VALID";
  return "TAMPERED";
}
