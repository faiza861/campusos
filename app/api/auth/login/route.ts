import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword, setSessionCookie } from "@/lib/auth";
// @ts-ignore - plain .mjs limiter
import { rateLimitHeaders, clientIp, LIMITS } from "@/lib/rate-limit.mjs";
// @ts-ignore - plain .mjs shared limiter (Stage 3: RATE_LIMIT_STORE=db)
import { checkRateLimitAuto, rateLimitStoreIsDb, loginThrottledDb, recordLoginFailureDb, clearLoginFailuresDb } from "@/lib/rate-limit-db.mjs";

// Students sign in with their unique registration number (e.g.
// SP25-BCS-004) + password. Faculty/Admin sign in with their campus email.
// Generic errors only (no account enumeration). Simple in-memory failed
// login throttling per identifier: after 8 failures in 10 minutes the
// identifier is locked for 5 minutes. Note: in-memory means per server
// instance (honest limit on serverless; a shared store is the production
// upgrade) — it still stops casual credential guessing in the demo.
const attempts = new Map<string, { count: number; first: number; lockedUntil: number }>();
const MAX_FAILURES = 8, WINDOW_MS = 10 * 60_000, LOCK_MS = 5 * 60_000;

function throttled(key: string): boolean {
  const a = attempts.get(key);
  return !!a && a.lockedUntil > Date.now();
}
function recordFailure(key: string) {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || now - a.first > WINDOW_MS) attempts.set(key, { count: 1, first: now, lockedUntil: 0 });
  else {
    a.count += 1;
    if (a.count >= MAX_FAILURES) a.lockedUntil = now + LOCK_MS;
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const identifier = String(body.identifier ?? body.registrationNo ?? body.email ?? "").trim();
  const password = String(body.password ?? "");
  if (!identifier || !password)
    return NextResponse.json({ error: "Registration number / email and password required" }, { status: 400 });
  // Stage 3: bound credential sizes before scrypt verification so a
  // near-1 MB "password" cannot be used as a hashing-cost amplifier.
  if (identifier.length > 254 || password.length > 256)
    return NextResponse.json({ error: "Invalid registration number / email or password" }, { status: 401 });
  const key = identifier.toLowerCase();
  const { limit, windowMs } = LIMITS.login();
  const rl = await checkRateLimitAuto(`login:${clientIp(req)}:${key}`, limit, windowMs);
  if (!rl.ok)
    return NextResponse.json(
      { error: `Too many sign-in attempts. Please wait ${rl.retryAfterSec} seconds and try again.` },
      { status: 429, headers: rateLimitHeaders(rl) },
    );
  const locked = rateLimitStoreIsDb()
    ? await loginThrottledDb(key).catch(() => throttled(key))
    : throttled(key);
  if (locked)
    return NextResponse.json({ error: "Too many failed sign-in attempts. Please wait a few minutes and try again." }, { status: 429 });

  let user = null;
  if (identifier.includes("@")) {
    user = await prisma.user.findUnique({ where: { email: key } });
    // Students must use their registration number, not email.
    if (user && user.role === "STUDENT") user = null;
  } else {
    // Registration number, case-insensitive (stored upper-case).
    user = await prisma.user.findFirst({
      where: { studentId: identifier.toUpperCase(), role: "STUDENT" },
    });
  }
  // Stage 3: run scrypt even for an unknown identifier (against a
  // fixed dummy hash) so response timing does not reveal whether the
  // account exists.
  const passwordOk = verifyPassword(
    password,
    user?.passwordHash ??
      "scrypt:00000000000000000000000000000000:" +
        "0".repeat(128),
  );
  if (!user || !passwordOk) {
    if (rateLimitStoreIsDb()) await recordLoginFailureDb(key).catch(() => recordFailure(key));
    else recordFailure(key);
    return NextResponse.json({ error: "Invalid registration number / email or password" }, { status: 401 });
  }
  attempts.delete(key);
  if (rateLimitStoreIsDb()) await clearLoginFailuresDb(key).catch(() => {});
  await setSessionCookie(user.id);
  return NextResponse.json({ ok: true, role: user.role, name: user.name }, { headers: rateLimitHeaders(rl) });
}
