import type { Metadata } from "next";

export const metadata: Metadata = { title: "AI Assistant" };

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AssistantClient from "./AssistantClient";
import { PageHeader } from "../ui";
// @ts-ignore plain JS module
import { ASSISTANT_SUGGESTIONS } from "@/lib/navigation.mjs";

export default async function Assistant() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  return (
    <div className="space-y-4">
      <PageHeader
        title="Assistant"
        intro="Ask in English, Roman Urdu or Urdu. Answers come only from sample policies or data your role may see, with the source shown."
      />
      <AssistantClient suggestions={(ASSISTANT_SUGGESTIONS as Record<string, string[]>)[user.role] || ASSISTANT_SUGGESTIONS.STUDENT} />
    </div>
  );
}
