import Link from "next/link";

/**
 * Shared premium academic Back/return button used everywhere CAMPUSOS
 * offers a way back: document pages, public Verify, application detail,
 * and the 404/error return actions. One component, one look: indigo/violet
 * pill, gold accent, circular arrow chip, hover lift/glow/sheen/arrow
 * slide, active press, focus-visible ring. Arrow points in the back
 * direction (left in LTR, right in Urdu RTL) and slides that way on hover.
 */
export default function PremiumBackLink({
  href,
  label,
  ariaLabel,
  className = "",
}: {
  href: string;
  label: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel || label}
      className={`group relative isolate inline-flex min-h-[48px] max-w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-full border border-violet-300/80 bg-gradient-to-b from-white via-violet-50 to-indigo-100/80 py-2 pl-2 pr-5 text-sm font-semibold tracking-[0.01em] text-[#23235f] shadow-[0_10px_28px_-12px_rgba(35,35,95,0.55),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-amber-300/40 transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-amber-400/80 hover:shadow-[0_18px_38px_-14px_rgba(79,70,229,0.65),0_0_0_4px_rgba(245,197,66,0.14),inset_0_1px_0_rgba(255,255,255,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none dark:border-violet-500/50 dark:from-slate-900 dark:via-[#1d1d45] dark:to-[#23235f] dark:text-violet-50 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)] dark:ring-amber-400/25 dark:hover:border-amber-300/70 dark:focus-visible:ring-offset-slate-950 rtl:pl-5 rtl:pr-2 ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-0 transition-all duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:left-[110%] group-hover:opacity-100 motion-reduce:hidden dark:via-amber-100/25"
      />
      <span
        aria-hidden="true"
        className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#34348a] via-[#23235f] to-violet-700 text-amber-200 shadow-[0_6px_16px_-6px_rgba(35,35,95,0.9),inset_0_1px_0_rgba(255,255,255,0.35)] ring-1 ring-amber-300/70 transition-transform duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-x-1 motion-reduce:transform-none motion-reduce:transition-none rtl:group-hover:translate-x-1"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5" />
          <path d="m12 19-7-7 7-7" />
        </svg>
      </span>
      <span className="relative min-w-0 transition-[letter-spacing] duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:tracking-[0.02em] motion-reduce:transition-none">
        {label}
      </span>
      <span aria-hidden="true" className="relative h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400 shadow-[0_0_0_3px_rgba(245,197,66,0.18)] transition-transform duration-300 group-hover:scale-125 motion-reduce:transform-none motion-reduce:transition-none" />
    </Link>
  );
}
