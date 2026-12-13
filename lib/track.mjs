// Stage 3 — shared Track My Requests status derivation.
// The /track page and the AI assistant both use deriveTrack(), so a
// status answer always matches the tracking page exactly.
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
export function deriveTrack(app, ctx = {}) {
  const isClearance = app.type === "CLEARANCE_CERTIFICATE";
  const facultyStep = (app.steps || []).find((s) => s.role === "FACULTY");
  const adminStep = (app.steps || []).find((s) => s.role === "ADMIN");
  const rejectStep = (app.steps || []).find((s) => s.decision === "REJECT");
  const doc = (app.documents || [])[0] || null;
  const facultyName = ctx.facultyName || "Batch Advisor / Department Faculty";
  const adminName = ctx.adminName || "Department Admin / Registrar";
  const deadline = fmtDay(app.deadline);

  const steps = [
    { label: "Submitted by you", who: app.applicantName || "You", when: fmt(app.createdAt), state: "done" },
  ];
  let stage, waitingWith, nextStep, rejectionReason = null;

  if (isClearance) {
    const views = ctx.clearanceViews || [];
    for (const v of views) {
      const officer = v.officerName || (ctx.officerNames || {})[v.office] || `${v.label} officer`;
      steps.push({
        label: `${v.label} office part`,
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
      label: "Department Admin / Registrar final approval",
      who: adminStep?.approverName || adminName,
      when: adminStep ? `${adminStep.decision} · ${fmt(adminStep.createdAt)}`
        : app.status === "CLEARANCE_OFFICES_APPROVED" ? `All three offices approved${deadline ? ` · decision deadline ${deadline}` : ""}`
        : "Only after Library, Hostel and Accounts have all approved",
      state: adminStep ? (adminStep.decision === "REJECT" ? "rejected" : "done")
        : app.status === "CLEARANCE_OFFICES_APPROVED" ? "current" : "pending",
    });

    if (app.status === "CLEARANCE_PENDING") {
      const returned = views.filter((v) => v.displayStatus === "RETURNED");
      const blocked = views.filter((v) => v.displayStatus === "BLOCKED");
      const pending = views.filter((v) => v.displayStatus === "PENDING");
      stage = "Clearance offices deciding (Library, Hostel, Accounts in parallel)";
      const waiting = [...pending, ...blocked].map(
        (v) => `${v.label} officer (${v.officerName || (ctx.officerNames || {})[v.office] || v.label + " office"})`,
      );
      waitingWith = returned.length && !waiting.length
        ? "You — a part was returned for correction"
        : waiting.join(", ") || "Library, Hostel and Accounts officers";
      nextStep = returned.length
        ? `Fix what the ${returned.map((v) => v.label).join(", ")} officer comment says and resubmit that part from the request page.`
        : blocked.length
          ? `Clear the outstanding ${blocked.map((v) => v.label).join(", ")} record shown above; that office can then approve.`
          : "Wait for the remaining offices to decide; then the Registrar gives final approval.";
      if (returned.length) rejectionReason = returned.map((v) => `${v.label} returned: ${v.comment || "see officer comment"}`).join("; ");
    } else if (app.status === "CLEARANCE_OFFICES_APPROVED") {
      stage = "All offices approved — Registrar final approval";
      waitingWith = adminName;
      nextStep = `The Registrar decides${deadline ? ` by ${deadline}` : ""}; approval generates your clearance certificate automatically.`;
    }
  } else {
    steps.push({
      label: "Step 1 — Batch Advisor / Department Faculty review",
      who: facultyStep?.approverName || facultyName,
      when: facultyStep ? `${facultyStep.decision} · ${fmt(facultyStep.createdAt)}` : deadline ? `Decision deadline ${deadline}` : "Pending",
      state: facultyStep ? (facultyStep.decision === "REJECT" ? "rejected" : "done") : app.status === "SUBMITTED" ? "current" : "pending",
    });
    steps.push({
      label: "Step 2 — Department Admin / Registrar final approval",
      who: adminStep?.approverName || adminName,
      when: adminStep ? `${adminStep.decision} · ${fmt(adminStep.createdAt)}` : deadline ? `Decision deadline ${deadline}` : "Pending",
      state: adminStep ? (adminStep.decision === "REJECT" ? "rejected" : "done") : app.status === "FACULTY_APPROVED" ? "current" : "pending",
    });
    if (app.status === "SUBMITTED") {
      stage = "Step 1 of 2 — Batch Advisor / Department Faculty review";
      waitingWith = facultyName;
      nextStep = `Your Batch Advisor / Department Faculty reviews it${deadline ? ` by ${deadline}` : ""}; approval sends it to the Registrar.`;
    } else if (app.status === "FACULTY_APPROVED") {
      stage = "Step 2 of 2 — Department Admin / Registrar final approval";
      waitingWith = adminName;
      nextStep = `The Registrar decides${deadline ? ` by ${deadline}` : ""}; approval generates your document automatically.`;
    }
  }

  if (app.status === "APPROVED") {
    stage = "Approved — completed";
    waitingWith = "Nobody — final decision recorded";
    nextStep = doc ? "Download your document below; anyone can verify it with its code or QR." : "Approved. Your document will appear here once generated.";
  } else if (app.status === "REJECTED") {
    stage = "Rejected — completed";
    waitingWith = "Nobody — final decision recorded";
    rejectionReason = rejectStep?.comment || "No reason was recorded by the reviewer.";
    nextStep = "You may submit a new application, or contact the department office about the reason above.";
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
