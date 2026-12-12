// Server-only secret validation. There is NO fallback secret anywhere:
// a missing, short, example, or previously-shipped fallback value is a
// configuration error and the app refuses to run (in production via
// instrumentation.ts at startup, and in dev/test on first use) rather
// than silently signing sessions/certificates with a known string.

export const SESSION_SECRET_EXAMPLE =
  "change-me-example-session-secret-replace-with-random-value";
export const CERT_SECRET_EXAMPLE =
  "change-me-example-cert-secret-replace-with-random-value";

// Values that must never be accepted, however long they are: the
// .env.example placeholders above, the old hard-coded session fallback
// that shipped before v7, and the old .env.example session value.
const KNOWN_PLACEHOLDERS = new Set([
  SESSION_SECRET_EXAMPLE,
  CERT_SECRET_EXAMPLE,
  "dev-only-change-me-in-production",
]);

export type SecretName = "SESSION_SECRET" | "CERT_SECRET";

/**
 * Returns an error message when `value` is not usable as `name`, or
 * null when it is acceptable. Pure function (no process.env access) so
 * it can be unit-tested directly. Rules, in every environment and
 * strictly enforced in production: present, at least 32 characters,
 * and not an example/placeholder/old-fallback value.
 */
export function validateSecret(
  name: SecretName,
  value: string | undefined | null,
): string | null {
  if (!value)
    return `${name} is not set. Generate one with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))" and put it in .env locally (see .env.example) or in your host's environment variables (e.g. Vercel) in production. CAMPUSOS refuses to run without it — there is no fallback secret.`;
  if (KNOWN_PLACEHOLDERS.has(value) || value.startsWith("change-me-example-") || value.startsWith("dev-only-change-me"))
    return `${name} is still set to an example/placeholder value. Generate a real one with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))" and replace it in .env (locally) or your host's environment variables (production). CAMPUSOS refuses to run with a known placeholder secret.`;
  if (value.length < 32)
    return `${name} is too short (${value.length} characters; at least 32 required). Generate one with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))". CAMPUSOS refuses to run with a short secret.`;
  return null;
}

/** The validated secret, or throw a clear configuration error. */
export function requireSecret(name: SecretName): string {
  const value = process.env[name];
  const error = validateSecret(name, value);
  if (error) throw new Error(error);
  return value as string;
}

/**
 * Startup check (instrumentation.ts): in production both secrets must
 * be valid or the server refuses to start. In dev/test the same rules
 * apply on first use via requireSecret, with the same message.
 */
export function assertProductionSecrets(): void {
  if (process.env.NODE_ENV !== "production") return;
  // `next build` also runs with NODE_ENV=production; secrets are a
  // runtime requirement, so only refuse when actually serving.
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const errors = (["SESSION_SECRET", "CERT_SECRET"] as SecretName[])
    .map((name) => validateSecret(name, process.env[name]))
    .filter(Boolean);
  if (errors.length)
    throw new Error(
      `CAMPUSOS refuses to start in production:\n- ${errors.join("\n- ")}`,
    );
}
