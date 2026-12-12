// CAMPUSOS v7 item 1 — office clearance (server-only).
//
// Clearance is NOT self-declared: there are no library/hostel/accounts
// checkboxes. A CLEARANCE_CERTIFICATE application creates three parallel
// ClearanceStep rows (Library, Hostel, Accounts). Each office's officer
// approves or returns only their own part, and approval is blocked
// server-side while that office's own records show an outstanding item:
//   Accounts — FeeRecord balance > 0 (or no fee record on file)
//   Library  — a book still issued / unreturned, or an unpaid fine
//   Hostel   — hostel dues outstanding (day scholars: not applicable)
// Only when all three offices have approved does the application move to
// the Department Admin / Registrar for final approval, and the Registrar
// step re-checks the records before any certificate is generated. An
// unpaid student therefore cannot obtain a clearance certificate through
// any API path; the Accounts officer records the fee payment, after which
// the Accounts step can be approved.
import { prisma } from "./prisma";
import type { Prisma, PrismaClient } from "@prisma/client";

export const CLEARANCE_OFFICES = ["LIBRARY", "HOSTEL", "ACCOUNTS"] as const;
export type ClearanceOffice = (typeof CLEARANCE_OFFICES)[number];

export const OFFICE_LABEL: Record<ClearanceOffice, string> = {
  LIBRARY: "Library",
  HOSTEL: "Hostel",
  ACCOUNTS: "Accounts",
};

export const OFFICE_ROLE: Record<ClearanceOffice, string> = {
  LIBRARY: "LIBRARY_OFFICER",
  HOSTEL: "HOSTEL_OFFICER",
  ACCOUNTS: "ACCOUNTS_OFFICER",
};

export const OFFICER_ROLES = Object.values(OFFICE_ROLE);

export function officeForRole(role: string): ClearanceOffice | null {
  const entry = (Object.entries(OFFICE_ROLE) as [ClearanceOffice, string][]).find(
    ([, r]) => r === role,
  );
  return entry ? entry[0] : null;
}

export function isClearanceOffice(v: unknown): v is ClearanceOffice {
  return typeof v === "string" && (CLEARANCE_OFFICES as readonly string[]).includes(v);
}

/** Application statuses used only by the clearance flow. */
export const CLEARANCE_PENDING = "CLEARANCE_PENDING"; // offices deciding / returned
export const CLEARANCE_OFFICES_APPROVED = "CLEARANCE_OFFICES_APPROVED"; // awaiting Registrar
export const CLEARANCE_ACTIVE_STATUSES = [CLEARANCE_PENDING, CLEARANCE_OFFICES_APPROVED];

export interface OfficeRecordSummary {
  office: ClearanceOffice;
  label: string;
  /** True when the office's records show nothing outstanding. */
  clear: boolean;
  /** Human-readable record summary shown to the student and the officer. */
  detail: string;
  /** Why approval is blocked, or null when clear. */
  blockReason: string | null;
  outstandingPkr: number;
}

export interface ClearanceSummary {
  accounts: OfficeRecordSummary & { balance: number; feeRecordCount: number };
  library: OfficeRecordSummary & { issuedCount: number; fineOutstanding: number };
  hostel: OfficeRecordSummary & { applicable: boolean; duesOutstanding: number; room: string | null };
  allClear: boolean;
}

const pkr = (n: number) => `PKR ${n.toLocaleString("en-PK")}`;

/** Record-based clearance state for one student, computed live from the DB.
 *  Pass a transaction client to re-check records inside the decision
 *  transaction (so the check and the decision commit atomically). */
export async function clearanceSummary(
  userId: number,
  db: PrismaClient | Prisma.TransactionClient = prisma,
): Promise<ClearanceSummary> {
  const [fees, library, hostel] = await Promise.all([
    db.feeRecord.findMany({ where: { userId }, orderBy: { id: "desc" } }),
    db.libraryRecord.findMany({ where: { userId }, orderBy: { id: "asc" } }),
    db.hostelRecord.findMany({ where: { userId }, orderBy: { id: "desc" } }),
  ]);

  const balance = fees.reduce((s, f) => s + (f.amountDue - f.amountPaid), 0);
  const accountsClear = fees.length > 0 && balance <= 0;
  const accounts: ClearanceSummary["accounts"] = {
    office: "ACCOUNTS",
    label: OFFICE_LABEL.ACCOUNTS,
    clear: accountsClear,
    balance,
    feeRecordCount: fees.length,
    outstandingPkr: Math.max(0, balance),
    detail:
      fees.length === 0
        ? "No fee record on file — the Accounts office must create/confirm the fee record before clearance."
        : balance <= 0
          ? `Fee balance ${pkr(0)} (${fees.map((f) => `${f.semester}: paid ${pkr(f.amountPaid)} of ${pkr(f.amountDue)}`).join("; ")}).`
          : `Unpaid fee balance ${pkr(balance)} (${fees
              .filter((f) => f.amountDue - f.amountPaid > 0)
              .map((f) => `${f.semester}: paid ${pkr(f.amountPaid)} of ${pkr(f.amountDue)}, due ${f.dueDate}, ${f.status}`)
              .join("; ")}).`,
    blockReason: accountsClear
      ? null
      : fees.length === 0
        ? "Accounts clearance is BLOCKED: no fee record is on file for this student."
        : `Accounts clearance is BLOCKED: an unpaid fee balance of ${pkr(balance)} is recorded. The Accounts officer must record the fee payment before this part can be approved, and no clearance certificate can be issued while the balance is unpaid.`,
  };

  const issued = library.filter((r) => r.status === "ISSUED" && !r.returnedAt);
  const fineOutstanding = library.reduce(
    (s, r) => s + Math.max(0, r.fineAmount - r.finePaidAmount),
    0,
  );
  const libraryClear = issued.length === 0 && fineOutstanding <= 0;
  const librarySummary: ClearanceSummary["library"] = {
    office: "LIBRARY",
    label: OFFICE_LABEL.LIBRARY,
    clear: libraryClear,
    issuedCount: issued.length,
    fineOutstanding,
    outstandingPkr: fineOutstanding,
    detail:
      library.length === 0
        ? "No library borrowing record on file; nothing issued."
        : `${library.filter((r) => r.status === "RETURNED" || r.returnedAt).length} book(s) returned, ${issued.length} still issued${
            issued.length ? ` (${issued.map((r) => `“${r.bookTitle}”`).join(", ")})` : ""
          }; library fines outstanding ${pkr(fineOutstanding)}.`,
    blockReason: libraryClear
      ? null
      : `Library clearance is BLOCKED: ${[
          issued.length ? `${issued.length} book(s) still issued (${issued.map((r) => `“${r.bookTitle}”`).join(", ")})` : "",
          fineOutstanding > 0 ? `unpaid library fine of ${pkr(fineOutstanding)}` : "",
        ]
          .filter(Boolean)
          .join(" and ")}. Return the book(s) / pay the fine at the library first.`,
  };

  const hostelRecord = hostel[0] ?? null;
  const applicable = !!hostelRecord && hostelRecord.status !== "NOT_APPLICABLE";
  const duesOutstanding = hostel.reduce(
    (s, r) => s + (r.status === "NOT_APPLICABLE" ? 0 : Math.max(0, r.duesAmount - r.duesPaid)),
    0,
  );
  const hostelClear = duesOutstanding <= 0;
  const hostelSummary: ClearanceSummary["hostel"] = {
    office: "HOSTEL",
    label: OFFICE_LABEL.HOSTEL,
    clear: hostelClear,
    applicable,
    duesOutstanding,
    room: hostelRecord?.room ?? null,
    outstandingPkr: duesOutstanding,
    detail: !applicable
      ? "Hostel not applicable (day scholar) — no hostel dues recorded."
      : `Room ${hostelRecord?.room || "on record"}${hostelRecord?.block ? `, ${hostelRecord.block}` : ""} (${(hostelRecord?.status || "").toLowerCase()}); hostel dues outstanding ${pkr(duesOutstanding)} of ${pkr(hostelRecord?.duesAmount ?? 0)}.`,
    blockReason: hostelClear
      ? null
      : `Hostel clearance is BLOCKED: hostel dues of ${pkr(duesOutstanding)} are outstanding${hostelRecord?.room ? ` for room ${hostelRecord.room}` : ""}. Clear the dues with the hostel office first.`,
  };

  return {
    accounts,
    library: librarySummary,
    hostel: hostelSummary,
    allClear: accountsClear && libraryClear && hostelClear,
  };
}

export function officeSummary(summary: ClearanceSummary, office: ClearanceOffice): OfficeRecordSummary {
  return office === "ACCOUNTS" ? summary.accounts : office === "LIBRARY" ? summary.library : summary.hostel;
}

/** Serialisable view of one ClearanceStep, with live BLOCKED state. */
export function clearanceStepView(
  step: {
    office: string;
    status: string;
    comment: string | null;
    deadline: Date | null;
    decidedAt: Date | null;
    resubmittedAt: Date | null;
    officer?: { name: string } | null;
  },
  summary: ClearanceSummary,
) {
  const office = step.office as ClearanceOffice;
  const rec = officeSummary(summary, office);
  const blocked = step.status === "PENDING" && !rec.clear;
  return {
    office,
    label: OFFICE_LABEL[office] || office,
    status: step.status,
    displayStatus: blocked ? "BLOCKED" : step.status,
    blocked,
    blockReason: blocked ? rec.blockReason : null,
    recordDetail: rec.detail,
    clear: rec.clear,
    comment: step.comment,
    deadline: step.deadline ? step.deadline.toISOString() : null,
    decidedAt: step.decidedAt ? step.decidedAt.toISOString() : null,
    resubmittedAt: step.resubmittedAt ? step.resubmittedAt.toISOString() : null,
    officerName: step.officer?.name ?? null,
  };
}
