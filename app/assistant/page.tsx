import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/lang";
import AssistantClient from "./AssistantClient";
import { PageHeader } from "../ui";
// @ts-ignore plain JS module
import { ASSISTANT_SUGGESTIONS } from "@/lib/navigation.mjs";
// @ts-ignore plain JS module
import { tr } from "@/lib/i18n.mjs";

const ROLE_LABELS: Record<string, string> = {
  STUDENT: "Student",
  FACULTY: "Faculty",
  LIBRARY_OFFICER: "Library Officer",
  HOSTEL_OFFICER: "Hostel Officer",
  ACCOUNTS_OFFICER: "Accounts Officer",
  COUNSELLOR: "Counsellor",
  ADMIN: "Admin",
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: tr(await getLang(), "AI Assistant") };
}

export default async function Assistant() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  const lang = await getLang();
  const t = (en: string) => tr(lang, en);
  return (
    <div className="space-y-4">
      <PageHeader
        lang={lang}
        title={t("Assistant")}
        intro={t("Ask in English, Roman Urdu or Urdu. Answers come only from sample policies or data your role may see, with the source shown.")}
      />
      <AssistantClient
        suggestions={(ASSISTANT_SUGGESTIONS as Record<string, string[]>)[user.role] || ASSISTANT_SUGGESTIONS.STUDENT}
        roleLabel={ROLE_LABELS[user.role] || "Student"}
      />
    </div>
  );
}
