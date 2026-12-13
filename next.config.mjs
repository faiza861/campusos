/** @type {import('next').NextConfig} */
// Security headers on every response. The CSP allows only this
// origin plus inline script/style (Next.js hydration, the pre-paint
// theme script and inline styles need them) and data:/blob: images
// (the QR code is a data URL). No external scripts, fonts or frames:
// Gemini is called server-side only.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
];

const nextConfig = {
  experimental: {
    // instrumentation.ts refuses production startup when SESSION_SECRET
    // or CERT_SECRET is missing/short/an example value.
    instrumentationHook: true,
  },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};
export default nextConfig;
