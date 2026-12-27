"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { StatusBadge, STATUS_LABEL, TYPE_LABEL, typeLabel, EmptyState } from "../ui";
// @ts-ignore plain JS module
import { tr, STATUS_UR } from "@/lib/i18n.mjs";
import DeleteRequestButton from "../applications/DeleteRequestButton";

export type ApplicationRow = {
  id: number;
  type: string;
  status: string;
  reason: string;
  deadline: string | null; // pre-formatted on the server
  applicantName: string;
  applicantRef: string; // registration no. or email
  certificateCode: string | null;
  documentTitle?: string | null;
  department?: string;
  canDelete?: boolean;
};

/**
 * Client-side search + status filter over the applications table.
 * Filtering only narrows rows the server already authorised for this role.
 */
export default function SearchFilter({
  rows: initialRows,
  showApplicant,
  emptyText,
  lang = "en",
}: {
  rows: ApplicationRow[];
  showApplicant: boolean;
  emptyText: string;
  lang?: string;
}) {
  const t = (en: string) => tr(lang, en);
  const statusText = (st: string) => (lang === "ur" && (STATUS_UR as Record<string,string>)[st]) || STATUS_LABEL[st] || st;
  const [rows, setRows] = useState<ApplicationRow[]>(initialRows);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");

  const statuses = useMemo(() => Array.from(new Set(rows.map((r) => r.status))), [rows]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "ALL" && r.status !== status) return false;
      if (!q) return true;
      const haystack = [
        `#${r.id}`,
        String(r.id),
        TYPE_LABEL[r.type] || r.type,
        STATUS_LABEL[r.status] || r.status,
        r.reason,
        r.applicantName,
        r.applicantRef,
        r.certificateCode || "",
        r.department || "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, query, status]);

  if (rows.length === 0) return <EmptyState title={t("Nothing here yet")}>{emptyText}</EmptyState>;

  return (
    <div>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <label className="label" htmlFor="request-search">{t("Search requests")}</label>
          <div className="relative">
          <span aria-hidden="true" className="faint pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm">
            ⌕
          </span>
          <input
            id="request-search"
            className="input pl-8"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={showApplicant ? "Search by ID, type, student, registration no…" : "Search by ID, type or reason…"}
          />
          </div>
        </div>
        <div className="sm:w-56">
          <label className="label" htmlFor="request-status-filter">{t("Filter by status")}</label>
        <select
          id="request-status-filter"
          className="input"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="ALL">{t("All statuses")}</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {statusText(s)}
            </option>
          ))}
        </select>
        </div>
        {(query || status !== "ALL") && (
          <button
            type="button"
            className="btn-secondary shrink-0 self-end"
            onClick={() => {
              setQuery("");
              setStatus("ALL");
            }}
          >
            {t("Clear")}
          </button>
        )}
      </div>

      <p className="faint mb-2 text-xs" aria-live="polite">
        Showing {filtered.length} of {rows.length} request{rows.length === 1 ? "" : "s"}
        {status !== "ALL" ? ` · ${statusText(status)}` : ""}
        {query.trim() ? ` · matching “${query.trim()}”` : ""}
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          title={t("No requests match your search")}
          action={
            <button type="button" className="btn-secondary" onClick={() => { setQuery(""); setStatus("ALL"); }}>
              {t("Clear search and filter")}
            </button>
          }
        >
          Try a different term, or clear the search and status filter to see every request.
        </EmptyState>
      ) : (
        <div className="table-scroll overflow-x-auto" tabIndex={0}>
          <table className="tbl min-w-[560px]">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("Type")}</th>
                {showApplicant && <th>Student</th>}
                <th>{t("Status")}</th>
                <th>{t("Decision deadline")}</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap font-medium">#{a.id}</td>
                  <td className="min-w-[130px]">{typeLabel(lang, a.type)}</td>
                  {showApplicant && (
                    <td>
                      {a.applicantName}
                      <span className="faint block text-xs">{a.applicantRef}{a.department ? ` · Department of ${a.department}` : ""}</span>
                    </td>
                  )}
                  <td className="min-w-[190px]">
                    <StatusBadge status={a.status} lang={lang} />
                  </td>
                  <td className="whitespace-nowrap">{a.deadline || "—"}</td>
                  <td className="whitespace-nowrap">
                    <Link className="link link-action" href={`/applications/${a.id}`}>
                      {t("Open")}
                    </Link>
                    {a.certificateCode ? (
                      <>
                        {" · "}
                        <Link className="link link-action" href={`/documents/${a.certificateCode}`}>
                          {t("View / download document")}
                        </Link>
                      </>
                    ) : null}
                    {a.canDelete ? (
                      <span className="ml-2 inline-block align-middle">
                        <DeleteRequestButton id={a.id} label={typeLabel(lang, a.type)}
                          onDeleted={(id) => setRows((prev) => prev.filter((x) => x.id !== id))} />
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
