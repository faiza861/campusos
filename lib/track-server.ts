// Stage 3 — server fetch for Track My Requests. Always scoped to the
// signed-in student's own applications; used by /track and the assistant.
import { prisma } from "./prisma";
import { clearanceSummary, clearanceStepView, OFFICE_ROLE } from "./clearance";
// @ts-ignore - plain JS module
import { deriveTrack } from "./track.mjs";

export async function trackForStudent(user: { id: number; name: string; department: string }, lang: string = "en") {
  const apps = await prisma.application.findMany({
    where: { applicantId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      steps: { include: { approver: { select: { name: true } } }, orderBy: { createdAt: "asc" } },
      clearanceSteps: { include: { officer: { select: { name: true } } }, orderBy: { id: "asc" } },
      documents: true,
    },
  });
  const [faculty, admin, officers] = await Promise.all([
    prisma.user.findFirst({ where: { role: "FACULTY", department: user.department }, select: { name: true } }),
    prisma.user.findFirst({ where: { role: "ADMIN" }, select: { name: true } }),
    prisma.user.findMany({ where: { role: { in: Object.values(OFFICE_ROLE) } }, select: { name: true, role: true } }),
  ]);
  const officerNames: Record<string, string> = {};
  for (const o of officers) officerNames[o.role.replace("_OFFICER", "")] = o.name;
  const summary = apps.some((a) => a.type === "CLEARANCE_CERTIFICATE")
    ? await clearanceSummary(user.id)
    : null;

  return apps.map((a) =>
    deriveTrack(
      {
        id: a.id, type: a.type, status: a.status, createdAt: a.createdAt,
        deadline: a.deadline, applicantName: user.name,
        steps: a.steps.map((s) => ({ role: s.role, decision: s.decision, comment: s.comment, createdAt: s.createdAt, approverName: s.approver.name })),
        documents: a.documents.map((d) => ({ title: d.title, verificationCode: d.verificationCode, createdAt: d.createdAt, revokedAt: d.revokedAt })),
      },
      {
        facultyName: faculty ? `${faculty.name} (Batch Advisor / Department Faculty)` : undefined,
        adminName: admin ? `${admin.name} (Department Admin / Registrar)` : undefined,
        officerNames,
        clearanceViews: summary ? a.clearanceSteps.map((s) => clearanceStepView(s, summary)) : [],
      },
      lang,
    ),
  );
}
