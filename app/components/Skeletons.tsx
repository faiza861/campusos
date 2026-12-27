/**
 * Page-shaped loading skeletons (Batch 6 polish). Each variant mirrors
 * the layout of the page it stands in for, so content does not jump
 * when it arrives. Purely presentational: aria-hidden pieces inside a
 * single role="status" wrapper. Shimmer respects prefers-reduced-motion
 * (see .skeleton in globals.css).
 */

function Bar({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

function Header() {
  return (
    <div className="space-y-2">
      <Bar className="h-8 w-56 max-w-full" />
      <Bar className="h-4 w-80 max-w-full" />
    </div>
  );
}

function StatGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card space-y-2">
          <Bar className="h-7 w-16" />
          <Bar className="h-3 w-28 max-w-full" />
        </div>
      ))}
    </div>
  );
}

function ListRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Bar className="h-4 w-10 shrink-0" />
          <Bar className="h-4 flex-1" />
          <Bar className="h-6 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function TableShape() {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <Bar className="h-11 w-64 max-w-full" />
        <Bar className="h-11 w-44 max-w-full" />
      </div>
      <div className="card space-y-3">
        <Bar className="h-4 w-full" />
        {Array.from({ length: 6 }, (_, i) => (
          <Bar key={i} className="h-4 w-full" />
        ))}
      </div>
    </div>
  );
}

function ChartPanel() {
  return (
    <div className="card space-y-3">
      <Bar className="h-6 w-64 max-w-full" />
      <div className="flex gap-2">
        <Bar className="h-9 w-32 rounded-full" />
        <Bar className="h-9 w-32 rounded-full" />
      </div>
      <Bar className="h-60 w-full" />
    </div>
  );
}

export type SkeletonVariant =
  | "dashboard" | "analytics" | "list" | "detail"
  | "assistant" | "verify" | "document" | "cards";

export default function PageSkeleton({ variant = "dashboard", bare = false }: { variant?: SkeletonVariant; bare?: boolean }) {
  const body = (
    <>
      <span className="sr-only">Loading…</span>
      {variant === "verify" ? (
        <div className="mx-auto max-w-xl space-y-4">
          <Header />
          <div className="card space-y-3">
            <Bar className="h-4 w-40" />
            <Bar className="h-11 w-full" />
            <Bar className="h-11 w-full" />
          </div>
        </div>
      ) : variant === "document" ? (
        <div className="mx-auto max-w-3xl space-y-4">
          <Bar className="h-11 w-44 rounded-full" />
          <div className="card space-y-3 px-8 py-10">
            <Bar className="mx-auto h-10 w-64 max-w-full" />
            <Bar className="mx-auto h-5 w-80 max-w-full" />
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-full" />
            <Bar className="h-4 w-2/3" />
            <div className="flex justify-between pt-6">
              <Bar className="h-20 w-20" />
              <Bar className="h-10 w-40 self-end" />
            </div>
          </div>
        </div>
      ) : variant === "assistant" ? (
        <>
          <Header />
          <div className="card space-y-4">
            <Bar className="h-16 w-3/4" />
            <Bar className="ms-auto h-12 w-1/2" />
            <Bar className="h-20 w-4/5" />
            <div className="flex gap-2">
              <Bar className="h-11 flex-1" />
              <Bar className="h-11 w-24" />
            </div>
          </div>
        </>
      ) : variant === "analytics" ? (
        <>
          <Header />
          <Bar className="h-24 w-full" />
          <StatGrid count={3} />
          <ChartPanel />
          <ChartPanel />
        </>
      ) : variant === "detail" ? (
        <>
          <Header />
          <div className="card space-y-3">
            <Bar className="h-5 w-40" />
            <div className="flex items-center gap-2">
              {Array.from({ length: 4 }, (_, i) => (
                <Bar key={i} className="h-8 flex-1 rounded-full" />
              ))}
            </div>
            <Bar className="h-4 w-2/3" />
          </div>
          <ListRows rows={4} />
        </>
      ) : variant === "list" ? (
        <>
          <Header />
          <TableShape />
        </>
      ) : variant === "cards" ? (
        <>
          <Header />
          <div className="grid gap-4 md:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="card space-y-2">
                <Bar className="h-5 w-1/2" />
                <Bar className="h-4 w-full" />
                <Bar className="h-4 w-3/4" />
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <Header />
          <Bar className="h-20 w-full" />
          <StatGrid />
          <ListRows />
        </>
      )}
    </>
  );
  if (bare) return <div className="space-y-4">{body}</div>;
  return (
    <div aria-busy="true" role="status" aria-label="Loading page" className="space-y-4">
      {body}
    </div>
  );
}
