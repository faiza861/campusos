// Verify-page Back button checks (standalone; no server or database needed).
// Usage: node scripts/test-verify-back.mjs
import fs from "node:fs";
import { HOME_FOR_ROLE } from "../lib/navigation.mjs";

let pass = 0, fail = 0;
function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
  ok ? pass++ : fail++;
}

const src = fs.readFileSync("app/verify/page.tsx", "utf8");

check("back button rendered near top of verify body",
  src.indexOf("backLabel") > -1 &&
  src.indexOf("href={backHref}") < src.indexOf("Verify a certificate"));
check("logged-out destination is sign-in (/) with clear label",
  src.includes('urdu\n      ? "لاگ اِن پر واپس جائیں"\n      : "Back to sign in"') &&
  /: "\/";/.test(src));
check("signed-in destination is role home, not browser history",
  src.includes("HOME_FOR_ROLE") && !/router\.back|history\.back/.test(src));
check("every role has a home destination",
  ["STUDENT", "FACULTY", "LIBRARY_OFFICER", "HOSTEL_OFFICER",
   "ACCOUNTS_OFFICER", "COUNSELLOR", "ADMIN"]
    .every((r) => typeof HOME_FOR_ROLE[r] === "string" && HOME_FOR_ROLE[r].startsWith("/")),
  JSON.stringify(HOME_FOR_ROLE));
check("44px touch target, pointer cursor, 200ms transition",
  src.includes("min-h-[44px]") && src.includes("cursor-pointer") &&
  src.includes("duration-200"));
check("hover, active/pressed and focus-visible ring states",
  src.includes("hover:bg-violet-50") && src.includes("active:scale-[0.98]") &&
  src.includes("focus-visible:ring-2"));
check("reduced motion respected",
  src.includes("motion-reduce:transform-none") &&
  src.includes("motion-reduce:transition-none"));
check("dark mode styles present",
  src.includes("dark:bg-slate-900") && src.includes("dark:hover:bg-slate-800"));
check("Urdu label and RTL-correct arrow (→ in Urdu, ← otherwise)",
  src.includes("ہوم پر واپس جائیں") && src.includes('urdu ? "→" : "←"'));
check("accessible name on the back link", src.includes("aria-label={backLabel}"));
check("verify form, demo code and HMAC explanation untouched",
  src.includes('htmlFor="verify-code"') && src.includes("/verify?code=CMP-DEMO26") &&
  src.includes("HMAC-SHA256 signature over the printed fields"));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
