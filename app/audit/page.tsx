import type { Metadata } from "next";

export const metadata: Metadata = { title: "Audit Log" };

import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader, EmptyState } from "../ui";

const PAGE_SIZE = 200;

function parseDate(value: string | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export default async function Audit({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ q?: string; actor?: string; action?: string; entity?: string; from?: string; to?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const q = (searchParams.q || "").trim().slice(0, 120);
  const actor = (searchParams.actor || "").trim().slice(0, 120);
  const action = (searchParams.action || "").trim().slice(0, 80);
  const entity = (searchParams.entity || "").trim().slice(0, 80);
  const from = parseDate(searchParams.from);
  const to = parseDate(searchParams.to);
  const filtering = Boolean(q || actor || action || entity || from || to);

  const where = {
    // Stage 3/4: internal rate-limit counter rows are not audit events;
    // they stay hidden even if requested explicitly via ?action=.
    AND: [
      { action: { notIn: ["RATE_LIMIT", "LOGIN_FAILURE"] } },
      ...(action ? [{ action }] : []),
    ],
    ...(q
      ? {
          OR: [
            { action: { contains: q } },
            { entity: { contains: q } },
            { actorName: { contains: q } },
            { detail: { contains: q } },
          ],
        }
      : {}),
    ...(actor ? { actorName: actor } : {}),
    ...(entity ? { entity } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: from } : {}),
            // `to` is inclusive: everything before the following midnight.
            ...(to ? { lt: new Date(to.getTime() + 24 * 3600 * 1000) } : {}),
          },
        }
      : {}),
  };

  const [logs, totalMatching, actorRows, actionRows, entityRows] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE_SIZE }),
    prisma.auditLog.count({ where }),
    // Stage 4: filter dropdowns must not offer the internal
    // RATE_LIMIT / LOGIN_FAILURE counter values (or their actor/entity).
    prisma.auditLog.findMany({ where: { action: { notIn: ["RATE_LIMIT", "LOGIN_FAILURE"] } }, distinct: ["actorName"], select: { actorName: true }, orderBy: { actorName: "asc" } }),
    prisma.auditLog.findMany({ where: { action: { notIn: ["RATE_LIMIT", "LOGIN_FAILURE"] } }, distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    prisma.auditLog.findMany({ where: { action: { notIn: ["RATE_LIMIT", "LOGIN_FAILURE"] } }, distinct: ["entity"], select: { entity: true }, orderBy: { entity: "asc" } }),
  ]);

  const selectClass = "input";
  return (
    <div className="space-y-4">
      <PageHeader
        title="Audit Log"
        intro="A searchable record of every request, decision, booking, notice and certificate."
      />

      <form method="get" action="/audit" className="card space-y-3 print:hidden" role="search">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="label" htmlFor="audit-q">Search text</label>
            <input
              id="audit-q"
              className="input"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search action, entity, actor or detail…"
            />
          </div>
          <div>
            <label className="label" htmlFor="audit-actor">Actor</label>
            <select id="audit-actor" className={selectClass} name="actor" defaultValue={actor}>
              <option value="">All actors</option>
              {actorRows.map((r) => (
                <option key={r.actorName} value={r.actorName}>{r.actorName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="audit-action">Action</label>
            <select id="audit-action" className={selectClass} name="action" defaultValue={action}>
              <option value="">All actions</option>
              {actionRows.map((r) => (
                <option key={r.action} value={r.action}>{r.action}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="audit-entity">Entity</label>
            <select id="audit-entity" className={selectClass} name="entity" defaultValue={entity}>
              <option value="">All entities</option>
              {entityRows.map((r) => (
                <option key={r.entity} value={r.entity}>{r.entity}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="audit-from">From date</label>
            <input id="audit-from" className="input" type="date" name="from" defaultValue={searchParams.from || ""} />
          </div>
          <div>
            <label className="label" htmlFor="audit-to">To date</label>
            <input id="audit-to" className="input" type="date" name="to" defaultValue={searchParams.to || ""} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" type="submit">
            Search &amp; filter
          </button>
          {filtering && (
            <Link className="btn-secondary" href="/audit">
              Clear all filters
            </Link>
          )}
        </div>
      </form>

      <p className="faint text-xs" aria-live="polite">
        {filtering
          ? `${totalMatching} entr${totalMatching === 1 ? "y" : "ies"} match the current filters`
          : `${totalMatching} audit entries in total`}
        {totalMatching > logs.length ? ` — showing the ${logs.length} most recent.` : " — most recent first."}
      </p>

      <div className="card">
        {logs.length === 0 ? (
          <EmptyState
            title="No audit entries match the current filters"
            action={filtering ? <Link href="/audit">Show all entries</Link> : undefined}
          >
            Try a different action or date filter, or show every recorded action.
          </EmptyState>
        ) : (
          <div className="table-scroll overflow-x-auto" tabIndex={0}>
            <table className="tbl min-w-[720px]">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap">
                      {new Date(l.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Karachi" })}
                    </td>
                    <td>{l.actorName}</td>
                    <td>
                      <span className="badge bg-violet-100 text-violet-900 dark:bg-violet-500/25 dark:text-violet-100">
                        {l.action}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      {l.entity}
                      {l.entityId ? ` #${l.entityId}` : ""}
                    </td>
                    <td className="muted">{l.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
