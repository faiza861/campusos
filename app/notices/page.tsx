import type { Metadata } from "next";

export const metadata: Metadata = { title: "Notices & Timetable" };

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { summaryLabel } from "@/lib/ai/summarise";
import NoticeForm from "./NoticeForm";
import NoticeList from "./NoticeList";
import { PageHeader, Tabs, EmptyState } from "../ui";

export default async function Notices({ searchParams: searchParamsPromise }: { searchParams?: Promise<{ tab?: string }> }) {
  const searchParams = await searchParamsPromise;
  const user = await getSessionUser();
  if (!user) redirect("/");
  // Notices are for students (and Admin publishing); other roles use
  // only the pages in their menu.
  if (!["STUDENT", "ADMIN"].includes(user.role)) redirect("/assistant");
  const tab = searchParams?.tab === "timetable" ? "timetable" : "notices";
  const notices = await prisma.notice.findMany({ orderBy: { createdAt: "desc" } });
  const entries = tab === "timetable"
    ? await prisma.timetableEntry.findMany({ orderBy: [{ day: "asc" }, { startTime: "asc" }] })
    : [];
  const dayOrder = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const sorted = [...entries].sort((a, b) => dayOrder.indexOf(a.day) - dayOrder.indexOf(b.day) || a.startTime.localeCompare(b.startTime));
  return (
    <div className="space-y-4">
      <PageHeader
        title="Notices & Timetable"
        intro={user.role === "ADMIN" ? "Publish notices for students, and check the weekly timetable." : "Campus notices and your weekly class timetable, in one place."}
      />
      <Tabs
        active={`/notices?tab=${tab}`}
        tabs={[["/notices?tab=notices", "Notices"], ["/notices?tab=timetable", "Timetable"]]}
      />
      {tab === "timetable" ? (
        <div className="card">
          <h2 dir="auto" className="mb-3 h-card">Weekly timetable — Spring 2027</h2>
          {sorted.length === 0 ? (
            <EmptyState title="No classes scheduled">The weekly timetable will appear here once classes are scheduled.</EmptyState>
          ) : (
            <div className="table-scroll overflow-x-auto" tabIndex={0}>
              <table className="tbl min-w-[560px]">
                <thead><tr><th>Day</th><th>Time</th><th>Course</th><th>Room</th><th>Teacher</th></tr></thead>
                <tbody>
                  {sorted.map((e) => (
                    <tr key={e.id}>
                      <td dir="auto" className="whitespace-nowrap font-medium">{e.day}</td><td dir="auto" className="whitespace-nowrap">{e.startTime}–{e.endTime}</td>
                      <td dir="auto">{e.course}</td><td dir="auto" className="whitespace-nowrap">{e.room}</td><td dir="auto">{e.teacher}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <>
      {user.role === "ADMIN" && (
        <div className="card">
          <h2 dir="auto" className="mb-3 h-card">Publish a notice</h2>
          <NoticeForm />
        </div>
      )}
      <NoticeList
        canDelete={user.role === "ADMIN"}
        notices={notices.map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          category: n.category,
          aiSummary: n.aiSummary,
          summaryMode: n.summaryMode,
          summaryLabel: summaryLabel(n.summaryMode),
          createdAt: n.createdAt.toISOString(),
        }))}
      />
        </>
      )}
    </div>
  );
}
