import type { Metadata } from "next";

export const metadata: Metadata = { title: "Notices" };

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { summaryLabel } from "@/lib/ai/summarise";
import NoticeForm from "./NoticeForm";
import NoticeList from "./NoticeList";

export default async function Notices() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  const notices = await prisma.notice.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Campus notices
        </p>
        <h1 className="mt-0.5 text-2xl font-bold text-navy-900 dark:text-slate-50">Notices &amp; reminders</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Official campus notices with a short summary for quick reading — expand any notice to read the full text.
          {user.role === "ADMIN"
            ? " As Admin Office, you can publish new notices below and delete any notice from the list."
            : " Notices are published by the Admin Office."}
        </p>
      </div>
      {user.role === "ADMIN" && (
        <div className="card dark:border-slate-700 dark:bg-slate-900">
          <h2 className="mb-3 font-semibold text-navy-900 dark:text-slate-50">Publish a notice</h2>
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
    </div>
  );
}
