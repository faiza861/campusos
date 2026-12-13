// Stage 3 — shared Track My Requests status derivation.
// The /track page and the AI assistant both use deriveTrack(), so a
// status answer always matches the tracking page exactly.
import { tr } from "./i18n.mjs";
export const TRACK_PATH = "/track";
export const TRACK_REFRESH_MS = 15000;

const fmt = (d) => (d ? new Date(d).toLocaleString() : null);
const fmtDay = (d) => (d ? new Date(d).toLocaleDateString() : null);

/**
 * app: {id,type,status,createdAt,deadline,applicantName,
 *       steps:[{role,decision,comment,createdAt,approverName}],
 *       documents:[{title,verificationCode,createdAt,revokedAt}]}
 * ctx: {facultyName, adminName, officerNames:{LIBRARY,HOSTEL,ACCOUNTS},
 *       clearanceViews:[{office,label,displayStatus,comment,blockReason,
 *                        deadline,decidedAt,officerName}]}
 */
export function deriveTrack(app, ctx = {}, lang = "en") {
  const t = (en) => tr(lang, en);
  const isClearance = app.type === "CLEARANCE_CERTIFICATE";
  const facultyStep = (app.steps || []).find((s) => s.role === "FACULTY");
  const adminStep = (app.steps || []).find((s) => s.role === "ADMIN");
  const rejectStep = (app.steps || []).find((s) => s.decision === "REJECT");
  const doc = (app.documents || [])[0] || null;
  const facultyName = ctx.facultyName || "Batch Advisor / Department Faculty";
  const adminName = ctx.adminName || "Department Admin / Registrar";
  const deadline = fmtDay(app.deadline);

  const steps = [
    { label: t("Submitted by you"), who: app.applicantName || t("You"), when: fmt(app.createdAt), state: "done" },
  ];
  let stage, waitingWith, nextStep, rejectionReason = null;

  if (isClearance) {
    const views = ctx.clearanceViews || [];
    for (const v of views) {
      const officer = v.officerName || (ctx.officerNames || {})[v.office] || `${v.label} officer`;
      steps.push({
        label: `${t(v.label)} ${t("office part")}`,
        who: officer,
        when:
          v.displayStatus === "APPROVED" ? `APPROVED${v.decidedAt ? ` · ${fmt(v.decidedAt)}` : ""}`
          : v.displayStatus === "RETURNED" ? `RETURNED${v.comment ? `: ${v.comment}` : ""}${v.deadline ? ` · fix by ${fmtDay(v.deadline)}` : ""}`
          : v.displayStatus === "BLOCKED" ? `BLOCKED — ${v.blockReason || "record outstanding"}`
          : `Pending${v.deadline ? ` · decision deadline ${fmtDay(v.deadline)}` : ""}`,
        state: v.displayStatus === "APPROVED" ? "done"
          : v.displayStatus === "RETURNED" || v.displayStatus === "BLOCKED" ? "rejected"
          : app.status === "CLEARANCE_PENDING" ? "current" : "pending",
      });
    }
    steps.push({
      label: t("Department Admin / Registrar final approval"),
      who: adminStep?.approverName || adminName,
      when: adminStep ? `${adminStep.decision} · ${fmt(adminStep.createdAt)}`
        : app.status === "CLEARANCE_OFFICES_APPROVED" ? `All three offices approved${deadline ? ` · decision deadline ${deadline}` : ""}`
        : t("Only after Library, Hostel and Accounts have all approved"),
      state: adminStep ? (adminStep.decision === "REJECT" ? "rejected" : "done")
        : app.status === "CLEARANCE_OFFICES_APPROVED" ? "current" : "pending",
    });

    if (app.status === "CLEARANCE_PENDING") {
      const returned = views.filter((v) => v.displayStatus === "RETURNED");
      const blocked = views.filter((v) => v.displayStatus === "BLOCKED");
      const pending = views.filter((v) => v.displayStatus === "PENDING");
      stage = t("Clearance offices deciding (Library, Hostel, Accounts in parallel)");
      const waiting = [...pending, ...blocked].map(
        (v) => `${t(v.label)} ${t("officer")} (${v.officerName || (ctx.officerNames || {})[v.office] || v.label + " office"})`,
      );
      waitingWith = returned.length && !waiting.length
        ? t("You — a part was returned for correction")
        : waiting.join(", ") || t("Library, Hostel and Accounts officers");
      nextStep = returned.length
        ? `Fix what the ${returned.map((v) => v.label).join(", ")} officer comment says and resubmit that part from the request page.`
        : blocked.length
          ? `Clear the outstanding ${blocked.map((v) => v.label).join(", ")} record shown above; that office can then approve.`
          : t("Wait for the remaining offices to decide; then the Registrar gives final approval.");
      if (returned.length) rejectionReason = returned.map((v) => `${v.label} returned: ${v.comment || "see officer comment"}`).join("; ");
    } else if (app.status === "CLEARANCE_OFFICES_APPROVED") {
      stage = t("All offices approved — Registrar final approval");
      waitingWith = adminName;
      nextStep = lang === "ur"
        ? `رجسٹرار فیصلہ کرے گا${deadline ? `، ${deadline} تک` : ""}؛ منظوری پر آپ کا کلیئرنس سرٹیفکیٹ خود بن جائے گا۔`
        : `The Registrar decides${deadline ? ` by ${deadline}` : ""}; approval generates your clearance certificate automatically.`;
    }
  } else {
    steps.push({
      label: t("Step 1 — Batch Advisor / Department Faculty review"),
      who: facultyStep?.approverName || facultyName,
      when: facultyStep ? `${facultyStep.decision} · ${fmt(facultyStep.createdAt)}` : deadline ? `Decision deadline ${deadline}` : "Pending",
      state: facultyStep ? (facultyStep.decision === "REJECT" ? "rejected" : "done") : app.status === "SUBMITTED" ? "current" : "pending",
    });
    steps.push({
      label: t("Step 2 — Department Admin / Registrar final approval"),
      who: adminStep?.approverName || adminName,
      when: adminStep ? `${adminStep.decision} · ${fmt(adminStep.createdAt)}` : deadline ? `Decision deadline ${deadline}` : "Pending",
      state: adminStep ? (adminStep.decision === "REJECT" ? "rejected" : "done") : app.status === "FACULTY_APPROVED" ? "current" : "pending",
    });
    if (app.status === "SUBMITTED") {
      stage = t("Step 1 of 2 — Batch Advisor / Department Faculty review");
      waitingWith = facultyName;
      nextStep = lang === "ur"
        ? `آپ کا بیچ ایڈوائزر / شعبے کا استاد جائزہ لے گا${deadline ? `، ${deadline} تک` : ""}؛ منظوری کے بعد درخواست رجسٹرار کو جائے گی۔`
        : `Your Batch Advisor / Department Faculty reviews it${deadline ? ` by ${deadline}` : ""}; approval sends it to the Registrar.`;
    } else if (app.status === "FACULTY_APPROVED") {
      stage = t("Step 2 of 2 — Department Admin / Registrar final approval");
      waitingWith = adminName;
      nextStep = lang === "ur"
        ? `رجسٹرار فیصلہ کرے گا${deadline ? `، ${deadline} تک` : ""}؛ منظوری پر آپ کی دستاویز خود بن جائے گی۔`
        : `The Registrar decides${deadline ? ` by ${deadline}` : ""}; approval generates your document automatically.`;
    }
  }

  if (app.status === "APPROVED") {
    stage = t("Approved — completed");
    waitingWith = t("Nobody — final decision recorded");
    nextStep = doc ? t("Download your document below; anyone can verify it with its code or QR.") : t("Approved. Your document will appear here once generated.");
  } else if (app.status === "REJECTED") {
    stage = t("Rejected — completed");
    waitingWith = t("Nobody — final decision recorded");
    rejectionReason = rejectStep?.comment || t("No reason was recorded by the reviewer.");
    nextStep = t("You may submit a new application, or contact the department office about the reason above.");
  }
  if (doc) {
    steps.push({
      label: `${doc.title} issued`,
      who: "CAMPUSOS (automatic on final approval)",
      when: `${fmt(doc.createdAt)} · code ${doc.verificationCode}${doc.revokedAt ? " · REVOKED" : ""}`,
      state: doc.revokedAt ? "rejected" : "done",
    });
  }

  return {
    id: app.id, type: app.type, status: app.status,
    stage: stage || app.status, waitingWith: waitingWith || "—",
    nextStep: nextStep || "—", rejectionReason, deadline,
    submittedAt: fmt(app.createdAt), steps,
    download: doc ? { title: doc.title, code: doc.verificationCode, href: `/documents/${doc.verificationCode}`, revoked: !!doc.revokedAt } : null,
  };
}

/** One-line-per-request summary used by the assistant; built from the
 *  same deriveTrack() output the /track page renders. */
export function trackSummaryLine(t, typeLabel) {
  const bits = [`#${t.id} ${typeLabel} — stage: ${t.stage}; waiting with: ${t.waitingWith}; next step: ${t.nextStep}`];
  if (t.rejectionReason) bits.push(`Reason: ${t.rejectionReason}`);
  if (t.download) bits.push(`Document: ${t.download.title}, code ${t.download.code}, download at ${t.download.href}`);
  return `• ${bits.join(" ")}`;
}
