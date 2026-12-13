import Link from "next/link";
import { BRANDING } from "@/lib/branding.mjs";
// @ts-ignore plain JS module
import { tr, STATUS_UR, TYPE_UR } from "@/lib/i18n.mjs";

// Shared CAMPUSOS brand + status helpers.
// Logo renders the original CampusOS Demo University emblem (classic
// shield with an open book and a small gold star; public/logo.svg,
// public/logo-dark.svg and public/logo-mono.svg from lib/branding.mjs).
// It is simple geometric shapes and stays clear at 32px.
export function Logo({
  size = 44,
  variant = "auto",
}: {
  size?: number;
  /** auto follows the theme; dark/light force a version (e.g. sidebar). */
  variant?: "auto" | "dark" | "light";
}) {
  const img = (src: string, cls: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={BRANDING.logoAlt} width={size} height={size} className={cls} style={{ width: size, height: size }} />
  );
  if (variant === "dark") return <span className="inline-flex shrink-0">{img(BRANDING.logoDarkPath, "object-contain")}</span>;
  if (variant === "light") return <span className="inline-flex shrink-0">{img(BRANDING.logoPath, "object-contain")}</span>;
  return (
    <span className="inline-flex shrink-0">
      {img(BRANDING.logoPath, "object-contain dark:hidden")}
      {img(BRANDING.logoDarkPath, "hidden object-contain dark:block")}
    </span>
  );
}

/** Backwards-compatible name used by pages not yet redesigned. */
export function Roundel({ size = 44 }: { size?: number }) {
  return <Logo size={size} />;
}

/** Wordmark: "CampusOS" in Source Serif 4, "Demo University" beneath. */
export function Wordmark({ onDark = false, compact = false }: { onDark?: boolean; compact?: boolean }) {
  return (
    <span className="leading-none">
      <span className={`font-display block font-bold tracking-tight ${compact ? "text-xl" : "text-2xl"} ${onDark ? "text-white" : "text-[var(--heading)]"}`}>
        {BRANDING.wordmark}
      </span>
      <span className={`mt-1 block text-[11px] font-semibold uppercase tracking-[0.18em] ${onDark ? "text-indigo-200/80" : "text-[var(--faint)]"}`}>
        {BRANDING.wordmarkSub}
      </span>
    </span>
  );
}

/** Page title + breadcrumb for interior pages. */
export function PageHeader({
  title,
  crumb,
  intro,
  lang = "en",
}: {
  title: string;
  lang?: string;
  /** Breadcrumb trail after "Home", e.g. ["My Requests"] or [{label, href}, "Request #3"]. */
  crumb?: (string | { label: string; href: string })[];
  intro?: React.ReactNode;
}) {
  const trail = crumb ?? [title];
  return (
    <div>
      <nav aria-label="Breadcrumb" className="crumb mb-1.5 flex flex-wrap items-center gap-1.5">
        <Link href="/dashboard">{tr(lang, "Home")}</Link>
        {trail.map((c, i) => (
          <span key={i} dir="auto" className="flex items-center gap-1.5">
            <span aria-hidden="true">›</span>
            {typeof c === "string" ? (
              <span aria-current={i === trail.length - 1 ? "page" : undefined} className={i === trail.length - 1 ? "font-semibold" : undefined}>
                {c}
              </span>
            ) : (
              <Link href={c.href}>{c.label}</Link>
            )}
          </span>
        ))}
      </nav>
      <h1 dir="auto" className="h-page">{title}</h1>
      {intro ? <p dir="auto" className="muted mt-1 max-w-3xl text-sm leading-relaxed">{intro}</p> : null}
    </div>
  );
}

export const STATUS_LABEL: Record<string, string> = {
  SUBMITTED: "Awaiting Batch Advisor / Department Faculty review",
  FACULTY_APPROVED: "Awaiting Department Admin / Registrar final approval",
  CLEARANCE_PENDING: "With Library, Hostel and Accounts officers",
  CLEARANCE_OFFICES_APPROVED: "Offices cleared — awaiting Registrar final approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export const STATUS_BADGE: Record<string, string> = {
  SUBMITTED: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200",
  FACULTY_APPROVED: "bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200",
  CLEARANCE_PENDING: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200",
  CLEARANCE_OFFICES_APPROVED: "bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200",
  APPROVED: "bg-green-100 text-green-900 dark:bg-green-500/20 dark:text-green-200",
  REJECTED: "bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200",
};

export const TYPE_LABEL: Record<string, string> = {
  CHARACTER_CERTIFICATE: "Character certificate",
  MEDICAL_LEAVE_CONDONATION: "Medical leave / condonation",
  SEMESTER_FREEZE: "Semester freeze",
  SEMESTER_WITHDRAWAL: "Semester withdrawal",
  FEE_INSTALLMENT: "Fee installment",
  CLEARANCE_CERTIFICATE: "Clearance certificate",
  BONAFIDE_TRANSCRIPT: "Bonafide / transcript",
};

export function StatusBadge({ status, lang = "en" }: { status: string; lang?: string }) {
  return (
    <span className={`badge ${STATUS_BADGE[status] || "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"}`}>
      {(lang === "ur" && (STATUS_UR as Record<string,string>)[status]) || STATUS_LABEL[status] || status}
    </span>
  );
}

/** Request-type label in the chosen interface language. */
export function typeLabel(lang: string, type: string): string {
  return (lang === "ur" && (TYPE_UR as Record<string,string>)[type]) || TYPE_LABEL[type] || type;
}

export const ROLE_LABEL: Record<string, string> = {
  STUDENT: "Student",
  FACULTY: "Faculty",
  ADMIN: "Admin",
  LIBRARY_OFFICER: "Library Officer",
  HOSTEL_OFFICER: "Hostel Officer",
  ACCOUNTS_OFFICER: "Accounts Officer",
  COUNSELLOR: "Counsellor",
};

/** Small inline spinner for busy buttons; the button label announces state. */
export function Spinner() {
  return <span className="spinner" aria-hidden="true" />;
}

/** Helpful empty state: what is empty, why, and the next step. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state" role="status">
      <p dir="auto" className="empty-title">{title}</p>
      {children ? <p dir="auto" className="mt-1">{children}</p> : null}
      {action ? <p dir="auto" className="mt-3">{action}</p> : null}
    </div>
  );
}

/** Simple tab bar (links, so tabs work without JavaScript and are shareable). */
export function Tabs({ tabs, active }: { tabs: [string, string][]; active: string }) {
  return (
    <nav aria-label="Sections" className="flex flex-wrap gap-2">
      {tabs.map(([href, label]) => {
        const isActive = href === active;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={
              "inline-flex min-h-[44px] items-center rounded-full border px-4 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 " +
              (isActive
                ? "border-transparent bg-navy-800 font-bold text-white dark:bg-violet-700"
                : "border-[var(--border-strong)] font-medium hover:bg-[var(--info-bg)] active:bg-[var(--border)]")
            }
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * "What needs your action" — at most three items, one main button.
 * Shown first on every home page so a first-time user knows the next step.
 */
export function ActionCard({
  items,
  buttonHref,
  buttonLabel,
  emptyText,
  lang = "en",
}: {
  items: string[];
  buttonHref: string;
  buttonLabel: string;
  emptyText: string;
  lang?: string;
}) {
  const shown = items.slice(0, 3);
  return (
    <section className="card border-l-4 border-l-violet-600" aria-label={tr(lang, "What needs your action")}>
      <h2 dir="auto" className="h-card">{tr(lang, "What needs your action")}</h2>
      {shown.length === 0 ? (
        <p dir="auto" className="muted mt-2 text-sm">{emptyText}</p>
      ) : (
        <ul dir="auto" className="mt-2 list-disc space-y-1 px-5 text-sm leading-relaxed">
          {shown.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <p dir="auto" className="mt-3">
        <Link className="btn" href={buttonHref}>{buttonLabel}</Link>
      </p>
    </section>
  );
}
