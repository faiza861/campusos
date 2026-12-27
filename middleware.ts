import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Defence in depth for state-changing API routes (Stage B finding):
// the session cookie is SameSite=Lax, but the server previously accepted
// a cross-origin Origin header and non-JSON / oversized bodies whenever
// a cookie was presented. Reject those before any handler runs.
// Requests with no Origin (curl, tests, same-origin GET) are unaffected;
// the logout form posts urlencoded with a same-origin Origin.
const MAX_BODY_BYTES = 1_000_000;

// Stage 3: HSTS read at request time (next.config headers are baked
// at build time, so the env switch would otherwise need a rebuild
// with the variable already set; Vercel builds do see it, this makes
// the switch behave the same everywhere).
function withHsts(res: NextResponse): NextResponse {
  if (process.env.SECURITY_HSTS === "true")
    res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  return res;
}

export function middleware(req: NextRequest) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    return withHsts(NextResponse.next());
  }
  const origin = req.headers.get("origin");
  // CSRF_ORIGIN_CHECK=off disables ONLY this Origin comparison (emergency
  // switch if a proxy/host misconfiguration blocks logins); the body-size
  // and content-type checks below always run. See docs/OPERATIONS.md.
  if (origin && process.env.CSRF_ORIGIN_CHECK !== "off") {
    let originHost = "";
    try { originHost = new URL(origin).host; } catch { /* malformed */ }
    // Behind a proxy (Vercel) the public host arrives in x-forwarded-host
    // (first value if a chain is present) while `host` may be internal.
    const forwardedHost = (req.headers.get("x-forwarded-host") || "")
      .split(",")[0].trim();
    if (
      !originHost ||
      (originHost !== req.headers.get("host") && originHost !== forwardedHost)
    ) {
      return withHsts(NextResponse.json({ error: "Cross-origin request refused." }, { status: 403 }));
    }
  }
  // Stage 3: a chunked body has no Content-Length, which previously
  // skipped both the size cap and the content-type check below.
  // Browsers/fetch always send Content-Length for the JSON bodies this
  // API accepts, so refuse chunked state-changing requests outright.
  if ((req.headers.get("transfer-encoding") || "").toLowerCase().includes("chunked")) {
    return withHsts(NextResponse.json({ error: "Chunked request bodies are not accepted." }, { status: 411 }));
  }
  // Stage 3: browsers label cross-site form/fetch posts; refuse those
  // even if Origin is absent (same emergency switch as Origin check).
  if (
    req.headers.get("sec-fetch-site") === "cross-site" &&
    process.env.CSRF_ORIGIN_CHECK !== "off"
  ) {
    return withHsts(NextResponse.json({ error: "Cross-origin request refused." }, { status: 403 }));
  }
  const length = Number(req.headers.get("content-length") || 0);
  if (length > MAX_BODY_BYTES) {
    return withHsts(NextResponse.json({ error: "Request body too large." }, { status: 413 }));
  }
  const type = (req.headers.get("content-type") || "").toLowerCase();
  if (
    length > 0 &&
    !type.includes("application/json") &&
    req.nextUrl.pathname !== "/api/auth/logout"
  ) {
    return withHsts(NextResponse.json({ error: "Content-Type must be application/json." }, { status: 415 }));
  }
  return withHsts(NextResponse.next());
}

export const config = { matcher: "/api/:path*" };
