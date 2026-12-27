import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Defence in depth for state-changing API routes (Stage B finding):
// the session cookie is SameSite=Lax, but the server previously accepted
// a cross-origin Origin header and non-JSON / oversized bodies whenever
// a cookie was presented. Reject those before any handler runs.
// Requests with no Origin (curl, tests, same-origin GET) are unaffected;
// the logout form posts urlencoded with a same-origin Origin.
const MAX_BODY_BYTES = 1_000_000;

export function middleware(req: NextRequest) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    return NextResponse.next();
  }
  const origin = req.headers.get("origin");
  if (origin) {
    let originHost = "";
    try { originHost = new URL(origin).host; } catch { /* malformed */ }
    if (!originHost || originHost !== req.headers.get("host")) {
      return NextResponse.json({ error: "Cross-origin request refused." }, { status: 403 });
    }
  }
  const length = Number(req.headers.get("content-length") || 0);
  if (length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body too large." }, { status: 413 });
  }
  const type = (req.headers.get("content-type") || "").toLowerCase();
  if (
    length > 0 &&
    !type.includes("application/json") &&
    req.nextUrl.pathname !== "/api/auth/logout"
  ) {
    return NextResponse.json({ error: "Content-Type must be application/json." }, { status: 415 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
