import type { Metadata } from "next";

export const metadata: Metadata = { title: "AI Assistant" };

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AssistantClient from "./AssistantClient";
import { PageHeader } from "../ui";

export default async function Assistant() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  return (
    <div className="space-y-4">
      <PageHeader
        title="AI Campus Assistant"
        intro="Answers come from sample policies — or your own record — with the source cited every time, in English, Roman Urdu or Urdu. If it is not in the sample policies, the assistant says so."
      />
      <AssistantClient />
    </div>
  );
}
