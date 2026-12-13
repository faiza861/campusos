export default function Loading() {
  return (
    <div aria-busy="true" role="status" aria-label="Loading page" className="space-y-4">
      <span className="sr-only">Loading…</span>
      <div className="skeleton h-8 w-56" />
      <div className="skeleton h-4 w-80 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (<div key={i} className="skeleton h-24" />))}
      </div>
      <div className="skeleton h-64" />
    </div>
  );
}
