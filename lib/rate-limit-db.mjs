// Stage 3 hardening: optional shared (database-backed) rate limiting.
//
// Default behaviour is unchanged: RATE_LIMIT_STORE unset (or anything
// other than "db") keeps the in-memory limiter in lib/rate-limit.mjs,
// whose counters are per serverless instance. Setting
// RATE_LIMIT_STORE=db in Vercel makes every instance count against the
// same rows, so the limit holds across instances.
//
// No schema change: counter rows live in the existing AuditLog table
// with action "RATE_LIMIT" / "LOGIN_FAILURE", entity "RateLimit" and
// detail = SHA-256 of the limiter key (never a raw IP, identifier or
// user id). The Admin audit page filters these internal rows out.
// Trade-offs, honestly: one extra DB write per allowed request, rows
// accumulate until cleaned (see docs/OPERATIONS.md retention note),
// and AuditLog has no index on (action, detail, createdAt), so this
// suits demo/small scale; a dedicated table or Redis/Upstash is the
// scale-up proposal in docs/OPERATIONS.md.
import crypto from "crypto";
import { checkRateLimit } from "./rate-limit.mjs";

export const RATE_LIMIT_ACTIONS = ["RATE_LIMIT", "LOGIN_FAILURE"];

export function rateLimitStoreIsDb() {
  return process.env.RATE_LIMIT_STORE === "db";
}

function hashKey(key) {
  return crypto.createHash("sha256").update(String(key)).digest("hex");
}

let client = null;
async function prisma() {
  if (!client) {
    const { PrismaClient } = await import("@prisma/client");
    client = globalThis.__campusosRateLimitPrisma || new PrismaClient();
    globalThis.__campusosRateLimitPrisma = client;
  }
  return client;
}

// Serialise the count-then-insert per key. On Postgres an advisory
// transaction lock makes concurrent instances queue on the same key;
// on SQLite the interactive transaction itself serialises writers.
async function lockKey(tx, hashed) {
  const url = process.env.DATABASE_URL || "";
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    await tx.$executeRawUnsafe("SELECT pg_advisory_xact_lock(hashtext($1))", hashed);
  }
}

async function checkDb(key, limit, windowMs, now = Date.now()) {
  const db = await prisma();
  const hashed = hashKey(key);
  const since = new Date(now - windowMs);
  return db.$transaction(async (tx) => {
    await lockKey(tx, hashed);
    const rows = await tx.auditLog.findMany({
      where: { action: "RATE_LIMIT", entity: "RateLimit", detail: hashed, createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
      take: limit,
    });
    if (rows.length >= limit) {
      const resetAt = rows[0].createdAt.getTime() + windowMs;
      return {
        ok: false, limit, remaining: 0, resetAt,
        retryAfterSec: Math.max(1, Math.ceil((resetAt - now) / 1000)),
      };
    }
    await tx.auditLog.create({
      data: { actorId: null, actorName: "rate-limit", action: "RATE_LIMIT", entity: "RateLimit", detail: hashed },
    });
    const resetAt = (rows[0]?.createdAt.getTime() ?? now) + windowMs;
    return { ok: true, limit, remaining: limit - rows.length - 1, resetAt, retryAfterSec: 0 };
  }, { timeout: 10_000 });
}

/**
 * Drop-in replacement for checkRateLimit: memory by default, shared DB
 * counters when RATE_LIMIT_STORE=db. If the DB store errors, fail
 * closed (429) unless RATE_LIMIT_DB_FAIL=open is set, in which case
 * the per-instance memory limiter is used for that request.
 */
export async function checkRateLimitAuto(key, limit, windowMs) {
  if (!rateLimitStoreIsDb()) return checkRateLimit(key, limit, windowMs);
  try {
    return await checkDb(key, limit, windowMs);
  } catch {
    if (process.env.RATE_LIMIT_DB_FAIL === "open") return checkRateLimit(key, limit, windowMs);
    const now = Date.now();
    return { ok: false, limit, remaining: 0, resetAt: now + 60_000, retryAfterSec: 60 };
  }
}

// --- Shared failed-login throttle (same semantics as the in-memory
// version in app/api/auth/login/route.ts: 8 failures within 10
// minutes lock the identifier for 5 minutes). ---
const MAX_FAILURES = 8, WINDOW_MS = 10 * 60_000, LOCK_MS = 5 * 60_000;

export async function loginThrottledDb(identifierKey) {
  const db = await prisma();
  const hashed = hashKey(`login-failure:${identifierKey}`);
  const rows = await db.auditLog.findMany({
    where: { action: "LOGIN_FAILURE", entity: "RateLimit", detail: hashed },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
    take: MAX_FAILURES,
  });
  if (rows.length < MAX_FAILURES) return false;
  const latest = rows[0].createdAt.getTime();
  const eighth = rows[MAX_FAILURES - 1].createdAt.getTime();
  return latest - eighth <= WINDOW_MS && Date.now() - latest < LOCK_MS;
}

export async function recordLoginFailureDb(identifierKey) {
  const db = await prisma();
  await db.auditLog.create({
    data: {
      actorId: null, actorName: "rate-limit", action: "LOGIN_FAILURE",
      entity: "RateLimit", detail: hashKey(`login-failure:${identifierKey}`),
    },
  });
}

export async function clearLoginFailuresDb(identifierKey) {
  const db = await prisma();
  await db.auditLog.deleteMany({
    where: {
      action: "LOGIN_FAILURE", entity: "RateLimit",
      detail: hashKey(`login-failure:${identifierKey}`),
    },
  });
}
