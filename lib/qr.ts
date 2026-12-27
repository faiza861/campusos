// Server-side QR + verification-URL helpers for issued certificates.
//
// The QR code printed on a certificate encodes the public verification URL
// (/verify?code=CMP-XXXXXX), so an employer can scan it and check the
// certificate against the server record without an account — the same
// pattern as HEC e-attestation (QR + unique ID + hash checked server-side).
//
// Absolute URL resolution, in order:
//   1. NEXT_PUBLIC_BASE_URL, when set (set this to the deployed origin).
//   2. The current request's host header, with x-forwarded-proto when a
//      proxy provides it (http for localhost, https otherwise).
//   3. A relative path, if neither is available (QR still encodes the path;
//      the printed code can always be typed in manually).
import QRCode from "qrcode";
import { headers } from "next/headers";

type HeaderGetter = { get(name: string): string | null };

const HOST_PATTERN = /^[A-Za-z0-9.\-:\[\]]+$/;

/** Build the verification URL for a code, absolute when possible. */
export function buildVerifyUrl(code: string, hdrs?: HeaderGetter | null): string {
  const path = `/verify?code=${encodeURIComponent(code)}`;

  const configured = (process.env.NEXT_PUBLIC_BASE_URL || "").trim().replace(/\/+$/, "");
  if (configured) return `${configured}${path}`;

  const host = hdrs?.get("host")?.trim();
  if (host && HOST_PATTERN.test(host)) {
    const forwarded = hdrs?.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
    const proto =
      forwarded === "http" || forwarded === "https" ? forwarded : isLocal ? "http" : "https";
    return `${proto}://${host}${path}`;
  }

  return path;
}

/** Verification URL for the current request (falls back to a relative path). */
export async function verifyUrlFor(code: string): Promise<string> {
  try {
    return buildVerifyUrl(code, await headers());
  } catch {
    return buildVerifyUrl(code, null);
  }
}

/**
 * QR code (PNG data URL) linking to the public verification page for `code`.
 * Returns a null qrDataUrl if generation fails, so pages can still render
 * the certificate with its printed code instead of erroring.
 */
export async function certificateQr(
  code: string,
): Promise<{ verifyUrl: string; qrDataUrl: string | null }> {
  const verifyUrl = await verifyUrlFor(code);
  try {
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#23235f", light: "#ffffff" },
    });
    return { verifyUrl, qrDataUrl };
  } catch {
    return { verifyUrl, qrDataUrl: null };
  }
}
