"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "../components/Toast";
import { Spinner, typeLabel } from "../ui";
// @ts-ignore plain JS module
import { tr } from "@/lib/i18n.mjs";
import {
  ATTENDANCE_THRESHOLD,
  PROCEDURE_META,
  PROCEDURE_TYPES,
  type ProcedureType,
} from "@/lib/procedures";

export interface ChecklistItemView {
  label: string;
  ok: boolean;
  detail: string;
}

export interface ClearanceRecordView {
  accounts: string;
  accountsRecordClear: boolean;
  library: string;
  libraryRecordClear: boolean;
  hostel: string;
  hostelRecordClear: boolean;
}

export default function NewForm({
  attendance,
  semester,
  checklist,
  clearance,
  lang = "en",
}: {
  lang?: string;
  attendance: { pct: number | null; warnings: { course: string; kind: string; pctExact: number; classesNeeded: number }[] };
  semester: number;
  checklist: ChecklistItemView[];
  clearance: ClearanceRecordView;
}) {
  const router = useRouter();
  const t = (en: string, vars?: Record<string, unknown>) => tr(lang, en, vars);
  const [type, setType] = useState<ProcedureType>("CHARACTER_CERTIFICATE");
  const [fields, setFields] = useState<Record<string, string | boolean>>({});
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [smartText, setSmartText] = useState("");
  const [smartBusy, setSmartBusy] = useState(false);
  const [smartMsg, setSmartMsg] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);

  // Smart Request: AI only fills the form. Nothing is submitted here —
  // the student reviews/edits, ticks declarations personally, and presses
  // Submit themselves.
  async function smartFill() {
    if (!smartText.trim() || smartBusy) return;
    setSmartBusy(true);
    setSmartMsg(null);
    try {
      const r = await fetch("/api/ai/smart-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: smartText }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.type) {
        setType(d.type as ProcedureType);
        setFields({ ...(d.fields || {}) });
        setMsg(null);
        setSmartMsg(
          `${d.mode === "gemini" ? "Gemini" : "Suggested from your sentence"} suggested: ${d.label} (confidence ${d.confidence}). ` +
            `Nothing has been submitted — please review every field below, tick any declarations yourself, then press Submit.`,
        );
      } else {
        setSmartMsg(d.error || "Could not match that to a request type. Please choose the type manually below.");
      }
    } catch {
      setSmartMsg("Could not reach the server. Please choose the type manually below.");
    } finally {
      setSmartBusy(false);
    }
  }
  const meta = PROCEDURE_META[type];
  const set = (k: string, v: string | boolean) => setFields((f) => ({ ...f, [k]: v }));
  const fieldError = (k: string, required?: boolean) =>
    attempted && required && !val(k).trim() ? t("This field is required.") : undefined;
  const val = (k: string) => (typeof fields[k] === "string" ? (fields[k] as string) : "");
  const checked = (k: string) => fields[k] === true;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setAttempted(true);
    // Required-field check mirrors the rendered form; input is kept so the
    // student only fills the highlighted fields (errors sit beside them).
    const requiredKeys: Record<string, string[]> = {
      CHARACTER_CERTIFICATE: ["purpose"],
      MEDICAL_LEAVE_CONDONATION: ["startDate", "endDate", "reason", "medicalCertificateRef"],
      SEMESTER_FREEZE: ["reason"],
      SEMESTER_WITHDRAWAL: ["reason"],
      FEE_INSTALLMENT: ["amount", "reason"],
      CLEARANCE_CERTIFICATE: ["purpose"],
      BONAFIDE_TRANSCRIPT: ["purpose"],
    };
    const missing = (requiredKeys[type] || []).filter((k) => !val(k).trim());
    const missingChecks = (
      type === "SEMESTER_FREEZE"
        ? ["beforeCommencementDeclared", "duesRolloverAcknowledged"]
        : type === "SEMESTER_WITHDRAWAL"
          ? ["beforeMidtermDeclared", "wdAcknowledged"]
          : []
    ).filter((k) => !checked(k));
    if (missing.length || missingChecks.length) {
      setMsg({ kind: "error", text: t("Please complete the highlighted required fields — your entries are kept.") });
      document.getElementById(`req-${missing[0] || missingChecks[0]}`)?.focus();
      return;
    }
    if (
      type === "SEMESTER_WITHDRAWAL" &&
      !window.confirm(
        "Withdraw from this semester?\n\n• A “WD” (withdrawn) grade will appear on your transcript for every course this semester.\n• The semester fee will NOT be rolled over or refunded.\n• This is different from a semester freeze, which holds your seat and rolls dues over.\n\nContinue with withdrawal?",
      )
    ) {
      return;
    }
    setMsg(null);
    setBusy(true);
    try {
      const details: Record<string, string | number | boolean> = { ...fields };
      for (const k of ["amount", "installments", "copies", "semesterToFreeze"]) {
        if (details[k] !== undefined && details[k] !== "") details[k] = Number(details[k]);
      }
      if (type === "SEMESTER_WITHDRAWAL") details.confirmWithdrawal = true;
      const r = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          reason: val("reason") || val("purpose"),
          startDate: val("startDate") || undefined,
          endDate: val("endDate") || undefined,
          details,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        const text =
          type === "CLEARANCE_CERTIFICATE"
            ? `Submitted — Clearance certificate application #${d.id}. The Library, Hostel and Accounts officers now decide their own parts in parallel from their records; open it below to see each office's status.`
            : `Submitted — ${meta.label} application #${d.id}. It is now with ${meta.chain[0]} (step 1 of 2); track it below.`;
        setMsg({ kind: "success", text });
        toast(text);
        setFields({});
        setAttempted(false);
        router.refresh();
      } else {
        const text = d.error || t("Submission failed. Please try again.");
        setMsg({ kind: "error", text });
        toast(text, "error");
      }
    } catch {
      const text = t("Could not reach the server. Please try again.");
      setMsg({ kind: "error", text });
      toast(text, "error");
    } finally {
      setBusy(false);
    }
  }

  const text = (
    k: string,
    label: string,
    opts: { required?: boolean; placeholder?: string; type?: string; min?: number; max?: number } = {},
  ) => (
    <div>
      <label className="label" htmlFor={`req-${k}`}>{t(label)}</label>
      <input
        id={`req-${k}`}
        className="input"
        type={opts.type ?? "text"}
        min={opts.min}
        max={opts.max}
        value={val(k)}
        onChange={(e) => set(k, e.target.value)}
        disabled={busy}
        placeholder={opts.placeholder}
        aria-invalid={fieldError(k, opts.required) ? true : undefined}
        aria-describedby={fieldError(k, opts.required) ? `req-${k}-error` : undefined}
      />
      {fieldError(k, opts.required) && (
        <p dir="auto" id={`req-${k}-error`} className="field-error" role="alert">{fieldError(k, opts.required)}</p>
      )}
    </div>
  );
  const area = (k: string, label: string, placeholder: string) => (
    <div>
      <label className="label" htmlFor={`req-${k}`}>{t(label)}</label>
      <textarea
        id={`req-${k}`}
        className="input"
        rows={3}
        value={val(k)}
        onChange={(e) => set(k, e.target.value)}
        disabled={busy}
        placeholder={placeholder}
        aria-invalid={fieldError(k, true) ? true : undefined}
        aria-describedby={fieldError(k, true) ? `req-${k}-error` : undefined}
      />
      {fieldError(k, true) && (
        <p dir="auto" id={`req-${k}-error`} className="field-error" role="alert">{fieldError(k, true)}</p>
      )}
    </div>
  );
  const check = (k: string, label: string) => (
    <div>
      <label className="flex min-h-[40px] items-start gap-2 text-sm">
        <input
          id={`req-${k}`}
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0"
          checked={checked(k)}
          onChange={(e) => set(k, e.target.checked)}
          disabled={busy}
          aria-invalid={attempted && !checked(k) ? true : undefined}
          aria-describedby={attempted && !checked(k) ? `req-${k}-error` : undefined}
        />
        <span>{t(label)}</span>
      </label>
      {attempted && !checked(k) && (
        <p dir="auto" id={`req-${k}-error`} className="field-error" role="alert">{t("Please tick this declaration yourself to continue.")}</p>
      )}
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div className="card space-y-2">
        <label className="label" htmlFor="smart-request">{t("Smart Request — describe it in one sentence")}</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="smart-request"
            className="input"
            value={smartText}
            onChange={(e) => setSmartText(e.target.value)}
            placeholder="e.g. mujhe job ke liye character certificate chahiye"
            dir="auto"
            disabled={smartBusy || busy}
          />
          <button type="button" className="btn-secondary shrink-0" onClick={smartFill} disabled={smartBusy || busy || !smartText.trim()}>
            {smartBusy ? <><Spinner /> {t("Filling…")}</> : t("Fill form with AI")}
          </button>
        </div>
        <p dir="auto" className="faint text-xs">
          {t("English, Urdu or Roman Urdu. AI only fills the form — it never submits or approves anything. You review and submit.")}
        </p>
        {smartMsg && <p dir="auto" role="status" className="alert-info">{smartMsg}</p>}
      </div>
      <div>
        <label className="label" htmlFor="req-type">{t("Application type")}</label>
        <select
          id="req-type"
          className="input"
          value={type}
          onChange={(e) => { setType(e.target.value as ProcedureType); setFields({}); setMsg(null); }}
          disabled={busy}
        >
          {PROCEDURE_TYPES.map((t) => (
            <option key={t} value={t}>{typeLabel(lang, t)}</option>
          ))}
        </select>
        <p dir="auto" className="muted mt-1.5 text-sm">{t(meta.description)}</p>
        <p dir="auto" className="faint mt-1 text-xs">
          {t("Approval chain")}: {t("You submit")} → {t(meta.chain[0])} → {t(meta.chain[1])}. {t("Decision deadline: {days} working days.", { days: meta.deadlineDays })}
        </p>
        <ul dir="auto" className="muted mt-1 list-disc space-y-0.5 px-5 text-xs">
          {meta.guidance.map((g) => <li key={g}>{t(g)}</li>)}
        </ul>
      </div>

      {type === "CHARACTER_CERTIFICATE" && (
        <>
          <div className="card space-y-1.5 text-sm" aria-label="Required information verification checklist">
            <p dir="auto" className="font-medium">{t("Required-information verification (checked from your record)")}</p>
            {checklist.map((c) => (
              <p dir="auto" key={c.label}>
                <span aria-hidden="true">{c.ok ? "✓" : "✕"}</span> <b>{c.label}:</b>{" "}
                <span className="muted">{c.detail}</span>
              </p>
            ))}
          </div>
          {area("purpose", "Purpose of the certificate", "e.g. Job application at a software house")}
          {text("copies", "Copies requested (1–5)", { type: "number", min: 1, max: 5, placeholder: "1" })}
        </>
      )}

      {type === "MEDICAL_LEAVE_CONDONATION" && (
        <>
          {attendance.pct !== null && (
            <p dir="auto" className={attendance.warnings.length ? "alert-error" : "alert-info"} role="status">
              Your attendance overall average is <b>{attendance.pct}%</b>.{" "}
              {attendance.warnings.length
                ? `Below the ${ATTENDANCE_THRESHOLD}% required in every lecture and lab: ${attendance.warnings.map((w) => `${w.course} ${w.kind} ${w.pctExact}% (attend the next ${w.classesNeeded} in a row to reach ${ATTENDANCE_THRESHOLD}%)`).join(", ")}. This application asks the HOD to condone the shortfall on medical grounds.`
                : `Every lecture and lab is at or above the ${ATTENDANCE_THRESHOLD}% credit threshold; this application records a long medical break as authorised absence.`}
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {text("startDate", "Medical break starts", { type: "date", required: true })}
            {text("endDate", "Medical break ends", { type: "date", required: true })}
          </div>
          {area("reason", "Medical reason", "e.g. Hospitalised with dengue fever; advised two weeks' rest")}
          {text("medicalCertificateRef", "Medical certificate reference", {
            required: true,
            placeholder: "e.g. City Hospital, cert. no. 1234, dated 10 Dec 2026",
          })}
          {text("coursesAffected", "Course(s) affected (optional)", { placeholder: "e.g. CS-201, CS-203" })}
          <p dir="auto" className="faint text-xs">{t("A short absence of a day or two needs no application — attendance simply drops. Bring the original medical certificate to the department office.")}</p>
        </>
      )}

      {type === "SEMESTER_FREEZE" && (
        <>
          {semester < 2 ? (
            <p dir="auto" className="alert-error" role="alert">
              Your record shows semester {semester}. Semester freeze is available from the 2nd semester onwards, so you
              are not eligible yet — please contact your Batch Advisor / Department Faculty if this record is wrong.
            </p>
          ) : (
            <p dir="auto" className="alert-info" role="status">Your record shows semester {semester} — you meet the “2nd semester onwards” eligibility rule.</p>
          )}
          {area("reason", "Reason for freezing", "e.g. Family circumstances; will rejoin next semester")}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {text("semesterToFreeze", "Semester to freeze", { type: "number", min: 2, max: 12, placeholder: String(semester) })}
            {text("intendedReturnSemester", "Intended return (optional)", { placeholder: "e.g. Fall 2027" })}
          </div>
          {check("beforeCommencementDeclared", "I am applying before the commencement of the semester I want to freeze.")}
          {check("duesRolloverAcknowledged", "I understand dues already paid will be rolled over to my returning semester, not refunded.")}
        </>
      )}

      {type === "SEMESTER_WITHDRAWAL" && (
        <>
          <p dir="auto" className="alert-error" role="alert">
            <b>Warning:</b> withdrawal records a “WD” grade on your transcript for every course this semester and the
            semester fee is <b>not</b> rolled over or refunded. If you only need to pause, a semester freeze holds your
            seat and rolls dues over instead.
          </p>
          {area("reason", "Reason for withdrawal", "e.g. Unable to continue this semester due to a family emergency")}
          {check("beforeMidtermDeclared", "I am applying before the Mid examinations (the last date for withdrawal).")}
          {check("wdAcknowledged", "I understand the WD transcript grade and that the fee will not be rolled over or refunded.")}
        </>
      )}

      {type === "FEE_INSTALLMENT" && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {text("amount", "Amount to spread (PKR)", { type: "number", min: 1, required: true, placeholder: "e.g. 42500" })}
            {text("installments", "Installments requested (2–4)", { type: "number", min: 2, max: 4, placeholder: "2" })}
          </div>
          {area("reason", "Reason", "e.g. Father's salary delayed; request two installments")}
          {text("proposedPaymentDate", "Proposed first payment date (optional)", { type: "date" })}
        </>
      )}

      {type === "CLEARANCE_CERTIFICATE" && (
        <>
          {area("purpose", "Purpose", "e.g. Degree issuance on completion of BCS")}
          <div className="card space-y-1.5 text-sm" aria-label="Clearance records checked by each office">
            <p dir="auto" className="font-medium">{t("Decided from office records — nothing to self-declare")}</p>
            <p dir="auto" className="muted text-xs">
              {t("There are no library/hostel/accounts checkboxes. Each officer checks their own records and approves or returns only their part; the Registrar then gives final approval.")}
            </p>
            <p dir="auto">
              <span aria-hidden="true">{clearance.libraryRecordClear ? "✓" : "✕"}</span> <b>{t("Library record")}:</b>{" "}
              <span className="muted">{clearance.library}</span>
            </p>
            <p dir="auto">
              <span aria-hidden="true">{clearance.hostelRecordClear ? "✓" : "✕"}</span> <b>{t("Hostel record")}:</b>{" "}
              <span className="muted">{clearance.hostel}</span>
            </p>
            <p dir="auto">
              <span aria-hidden="true">{clearance.accountsRecordClear ? "✓" : "✕"}</span> <b>{t("Accounts record")}:</b>{" "}
              <span className="muted">{clearance.accounts}</span>
            </p>
            {!clearance.accountsRecordClear && (
              <p dir="auto" className="alert-error" role="alert">
                Your Accounts part will show <b>BLOCKED</b> while a fee balance is unpaid, and no
                clearance certificate can be issued until the Accounts officer records the payment.
                You can still submit now and track each office&apos;s status.
              </p>
            )}
          </div>
        </>
      )}

      {type === "BONAFIDE_TRANSCRIPT" && (
        <>
          <div>
            <label className="label" htmlFor="req-documentKind">{t("Document requested")}</label>
            <select
              id="req-documentKind"
              className="input"
              value={val("documentKind") || "BONAFIDE"}
              onChange={(e) => set("documentKind", e.target.value)}
              disabled={busy}
            >
              <option value="BONAFIDE">{t("Bonafide certificate (proof of enrolment)")}</option>
              <option value="TRANSCRIPT">{t("Official transcript")}</option>
              <option value="BOTH">{t("Both")}</option>
            </select>
          </div>
          {area("purpose", "Purpose", "e.g. Scholarship application / bank account opening")}
          {text("copies", "Copies requested (1–5)", { type: "number", min: 1, max: 5, placeholder: "1" })}
        </>
      )}

      <button className="btn" type="submit" disabled={busy || (type === "SEMESTER_FREEZE" && semester < 2)} aria-busy={busy}>
        {busy ? <><Spinner /> {t("Submitting…")}</> : lang === "ur" ? `${typeLabel(lang, type)} — ${t("application")} جمع کریں` : `Submit ${meta.short.toLowerCase()} application`}
      </button>
      {msg && (
        <p dir="auto" role={msg.kind === "error" ? "alert" : "status"} className={msg.kind === "success" ? "alert-success" : "alert-error"}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
