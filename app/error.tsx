"use client";
import Link from "next/link";
import PremiumBackLink from "./components/PremiumBackLink";

/** Route error state: plain explanation + retry (reset) + safe next step. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <div className="card space-y-3" role="alert">
        <h1 className="h-page">Something went wrong</h1>
        <p className="muted text-sm leading-relaxed">
          This page could not be loaded. Your data has not been changed. Please try again — if it keeps
          happening, go back to the dashboard and retry from there.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => reset()}>
            Try again
          </button>
          <PremiumBackLink href="/dashboard" label="Go to dashboard" />
        </div>
      </div>
    </div>
  );
}
