import Link from "next/link";

// Shared CAMPUSOS brand + status helpers.
// Roundel renders the university emblem (public/comsats-logo.png), which
// is processed as a clean round emblem with transparent corners, so it
// sits directly on navy headers, the login photo panel and certificate
// paper alike — no white square edges in either theme.
export function Roundel({ size = 44 }: { size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full shadow-md ring-1 ring-white/50"
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/comsats-logo.png"
        alt="COMSATS University Islamabad logo"
        width={512}
        height={512}
        className="h-full w-full rounded-full object-cover"
      />
    </span>
  );
}

/** Page title + breadcrumb for interior pages. */
export function PageHeader({
  title,
  crumb,
  intro,
}: {
  title: string;
  /** Breadcrumb trail after "Home", e.g. ["My Requests"] or [{label, href}, "Request #3"]. */
  crumb?: (string | { label: string; href: string })[];
  intro?: React.ReactNode;
}) {
  const trail = crumb ?? [title];
  return (
    <div>
      <nav aria-label="Breadcrumb" className="crumb mb-1.5 flex flex-wrap items-center gap-1.5">
        <Link href="/dashboard">Home</Link>
        {trail.map((c, i) => (
          <span key={i} className="flex items-center gap-1.5">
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
      <h1 className="h-page">{title}</h1>
      {intro ? <p className="muted mt-1 max-w-3xl text-sm leading-relaxed">{intro}</p> : null}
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

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge ${STATUS_BADGE[status] || "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"}`}>
      {STATUS_LABEL[status] || status}
    </span>
  );
}

export const ROLE_LABEL: Record<string, string> = {
  STUDENT: "Student",
  FACULTY: "Faculty",
  ADMIN: "Admin",
  LIBRARY_OFFICER: "Library Officer",
  HOSTEL_OFFICER: "Hostel Officer",
  ACCOUNTS_OFFICER: "Accounts Officer",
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
      <p className="empty-title">{title}</p>
      {children ? <p className="mt-1">{children}</p> : null}
      {action ? <p className="mt-3">{action}</p> : null}
    </div>
  );
}
