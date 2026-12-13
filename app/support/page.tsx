import type { Metadata } from "next";
export const metadata: Metadata = { title: "Student Support" };
export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { visibleCases, assignableOwners } from "@/lib/support-cases-server";
// @ts-ignore plain JS
import { SUPPORT_WORDING } from "@/lib/support-cases.mjs";
import { PageHeader, ActionCard } from "../ui";
import SupportClient from "./SupportClient";

export default async function SupportPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (!["STUDENT", "FACULTY", "ADMIN", "COUNSELLOR"].includes(user.role)) redirect("/dashboard");
  const cases = await visibleCases(user);
  const owners = user.role === "ADMIN"
    ? [...await assignableOwners("Computer Science"), ...await assignableOwners("Software Engineering")]
        .filter((v, i, a) => a.findIndex((x) => x.id === v.id) === i)
    : [];
  const open = cases.filter((c: any) => c.status !== "CLOSED");
  const title = user.role === "STUDENT" ? "My support" : user.role === "COUNSELLOR" ? "My Cases" : "Student Support";
  const intro = user.role === "STUDENT"
    ? "A friendly invitation to get help early, your agreed plan, dates and contact person. You can confirm the meeting or reply here."
    : user.role === "ADMIN"
      ? "Assign each case to a teacher from that department or the counsellor; you see status and dates only."
      : user.role === "COUNSELLOR"
        ? "Cases assigned to you — record each contact, the agreed plan and the next follow-up date."
        : `Students in ${user.department} who need support, with the exact reasons.`;
  return (
    <div className="space-y-5">
      <PageHeader title={title} crumb={[title]} intro={intro} />
      {user.role !== "STUDENT" && (
        <ActionCard
          items={[
            ...(open.filter((c: any) => c.flags.noOwner).length ? [`${open.filter((c: any) => c.flags.noOwner).length} case(s) have no owner yet.`] : []),
            ...(open.filter((c: any) => c.flags.overdueFollowUp).length ? [`${open.filter((c: any) => c.flags.overdueFollowUp).length} follow-up(s) are overdue.`] : []),
            ...(open.filter((c: any) => c.flags.noContact3Days).length ? [`${open.filter((c: any) => c.flags.noContact3Days).length} case(s) have had no contact in over 3 days.`] : []),
          ]}
          buttonHref="/support"
          buttonLabel={user.role === "COUNSELLOR" ? "See my cases" : "See support cases"}
          emptyText="Nothing needs your action right now."
        />
      )}
      <p dir="auto" className="alert-info" role="note">{SUPPORT_WORDING} Sample data.</p>
      {user.role !== "STUDENT" && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="stat"><p dir="auto" className="h-page">{open.length}</p><p dir="auto" className="text-xs faint">Open cases</p></div>
          <div className="stat"><p dir="auto" className="h-page">{open.filter((c: any) => c.flags.noOwner).length}</p><p dir="auto" className="text-xs faint">No owner yet</p></div>
          <div className="stat"><p dir="auto" className="h-page">{open.filter((c: any) => c.flags.overdueFollowUp).length}</p><p dir="auto" className="text-xs faint">Overdue follow-ups</p></div>
          <div className="stat"><p dir="auto" className="h-page">{open.filter((c: any) => c.flags.noContact3Days).length}</p><p dir="auto" className="text-xs faint">No contact in over 3 days</p></div>
        </div>
      )}
      <SupportClient cases={JSON.parse(JSON.stringify(cases))} owners={owners} me={{ id: user.id, role: user.role }} />
    </div>
  );
}
