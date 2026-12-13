// In-memory fixed-window rate limiter (honest limit: per server instance;
// on serverless each instance has its own counters — a shared store such
// as Redis/Upstash is the production upgrade). Pure module, unit-tested.
const buckets = new Map();

export function checkRateLimit(key, limit, windowMs, now = Date.now()) {
  const b = buckets.get(key);
  if (!b || now >= b.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, limit, remaining: limit - 1, resetAt: now + windowMs, retryAfterSec: 0 };
  }
  b.count += 1;
  const ok = b.count <= limit;
  return {
    ok,
    limit,
    remaining: Math.max(0, limit - b.count),
    resetAt: b.resetAt,
    retryAfterSec: ok ? 0 : Math.max(1, Math.ceil((b.resetAt - now) / 1000)),
  };
}

export function rateLimitHeaders(r) {
  return {
    "X-RateLimit-Limit": String(r.limit),
    "X-RateLimit-Remaining": String(r.remaining),
    "X-RateLimit-Reset": String(Math.ceil(r.resetAt / 1000)),
    ...(r.ok ? {} : { "Retry-After": String(r.retryAfterSec) }),
  };
}

/** Client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientIp(req) {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

const intEnv = (name, fallback) => {
  const v = Number(process.env[name]);
  return Number.isInteger(v) && v > 0 ? v : fallback;
};

/** Generous enough for the demo/evaluation, tight enough to stop abuse. */
export const LIMITS = {
  aiAsk: () => ({ limit: intEnv("RATE_LIMIT_AI_ASK_PER_MIN", 40), windowMs: 60_000 }),
  aiSmart: () => ({ limit: intEnv("RATE_LIMIT_AI_SMART_PER_MIN", 20), windowMs: 60_000 }),
  aiOther: () => ({ limit: intEnv("RATE_LIMIT_AI_OTHER_PER_MIN", 20), windowMs: 60_000 }),
  login: () => ({ limit: intEnv("RATE_LIMIT_LOGIN_PER_10MIN", 60), windowMs: 10 * 60_000 }),
};
