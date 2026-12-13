import { cookies } from "next/headers";
// @ts-ignore plain JS module
import { LANG_COOKIE } from "./i18n.mjs";

/** Interface language from the campusos-lang cookie ("en" | "ur"). */
export function getLang(): "en" | "ur" {
  return cookies().get(LANG_COOKIE)?.value === "ur" ? "ur" : "en";
}
