import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { requireSecret } from "./secrets";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [, salt, hash] = stored.split(":");
    const check = crypto.scryptSync(password, salt, 64).toString("hex");
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(check, "hex"));
  } catch { return false; }
}
// Session token: base64url(JSON {sub, iat, exp}) + "." + HMAC-SHA256
// hex signature over the payload, keyed by SESSION_SECRET. There is
// NO fallback secret (see lib/secrets.ts): a missing/short/example
// SESSION_SECRET is a configuration error. Expiry (8 hours) is inside
// the signed payload, so an expired token is rejected even though its
// signature is genuine; the cookie maxAge matches.
export const SESSION_TTL_SECONDS = 60 * 60 * 8;
function secret(): string { return requireSecret("SESSION_SECRET"); }
export function signSession(userId: number, nowSeconds = Math.floor(Date.now() / 1000)): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, iat: nowSeconds, exp: nowSeconds + SESSION_TTL_SECONDS }),
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", secret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}
export function parseSession(token: string | undefined | null): number | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expect = crypto.createHmac("sha256", secret()).update(payload).digest("hex");
  try { if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null; } catch { return null; }
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof claims.exp !== "number" || claims.exp <= Math.floor(Date.now() / 1000)) return null;
    const n = Number(claims.sub);
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch { return null; }
}
export async function getSessionUser() {
  const token = (await cookies()).get("campusos_session")?.value;
  const id = parseSession(token);
  if (!id) return null;
  return prisma.user.findUnique({ where: { id } });
}
// Stage 3: SESSION_COOKIE_SECURE=true adds the Secure flag (set it on
// the HTTPS deployment; default off keeps local http behaviour and
// today's demo exactly as they are).
function cookieSecure(): boolean {
  return process.env.SESSION_COOKIE_SECURE === "true";
}
export async function setSessionCookie(userId: number) {
  (await cookies()).set("campusos_session", signSession(userId), { httpOnly: true, path: "/", sameSite: "lax", secure: cookieSecure(), maxAge: SESSION_TTL_SECONDS });
}
export async function clearSessionCookie() {
  (await cookies()).set("campusos_session", "", { httpOnly: true, path: "/", sameSite: "lax", secure: cookieSecure(), maxAge: 0 });
}
export async function audit(actorId: number | null, actorName: string, action: string, entity: string, entityId?: number, detail = "") {
  try { await prisma.auditLog.create({ data: { actorId, actorName, action, entity, entityId, detail } }); } catch {}
}
export function sha256(text: string): string { return crypto.createHash("sha256").update(text).digest("hex"); }
