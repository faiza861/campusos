import Link from "next/link";
import PremiumBackLink from "./components/PremiumBackLink";

/** 404 state with a helpful next step instead of a dead end. */
export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <div className="card space-y-3">
        <h1 className="h-page">Page not found</h1>
        <p className="muted text-sm leading-relaxed">
          The page you asked for does not exist or may have moved. Check the address, or return to your
          dashboard. To check a certificate, use the public verification page.
        </p>
        <div className="flex flex-wrap gap-2">
          <PremiumBackLink href="/dashboard" label="Go to dashboard" />
          <Link className="btn-secondary" href="/verify">
            Verify a certificate
          </Link>
        </div>
      </div>
    </div>
  );
}
