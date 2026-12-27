import { cookies } from "next/headers";
// @ts-ignore plain JS module
import { LANG_COOKIE } from "./i18n.mjs";

/** Interface language from the campusos-lang cookie ("en" | "ur"). */
export async function getLang(): Promise<"en" | "ur"> {
  return (await cookies()).get(LANG_COOKIE)?.value === "ur" ? "ur" : "en";
}
