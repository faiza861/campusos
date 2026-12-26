// Verify-page Back button checks (standalone; no server or database needed).
// Usage: node scripts/test-verify-back.mjs
import fs from "node:fs";
import { HOME_FOR_ROLE } from "../lib/navigation.mjs";

let pass = 0, fail = 0;
function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
  ok ? pass++ : fail++;
}

const src = fs.readFileSync("app/verify/page.tsx", "utf8") + fs.readFileSync("app/components/PremiumBackLink.tsx", "utf8");

check("back button rendered near top of verify body",
  src.indexOf("backLabel") > -1 &&
  src.indexOf("<PremiumBackLink href={backHref}") < src.indexOf("Verify a certificate"));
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
check("48px touch target, pointer cursor, 300ms premium transition",
  src.includes("min-h-[48px]") && src.includes("cursor-pointer") &&
  src.includes("duration-300") && src.includes("cubic-bezier(0.22,1,0.36,1)"));
check("premium academic gradient, gold accent and circular arrow chip",
  src.includes("rounded-full") && src.includes("from-white") &&
  src.includes("ring-amber-300/40") && src.includes("from-[#34348a]") &&
  src.includes("text-amber-200"));
check("hover lift/glow, sheen sweep, arrow slide, active and focus states",
  src.includes("hover:-translate-y-0.5") && src.includes("hover:border-amber-400/80") &&
  src.includes("group-hover:left-[110%]") && src.includes("group-hover:-translate-x-1") &&
  src.includes("rtl:group-hover:translate-x-1") && src.includes("active:scale-[0.98]") &&
  src.includes("focus-visible:ring-2"));
check("reduced motion respected",
  src.includes("motion-reduce:transform-none") &&
  src.includes("motion-reduce:transition-none") && src.includes("motion-reduce:hidden"));
check("dark mode styles present",
  src.includes("dark:from-slate-900") && src.includes("dark:hover:border-amber-300/70"));
check("Urdu label and RTL-correct arrow (→ in Urdu, ← otherwise)",
  src.includes("ہوم پر واپس جائیں") && src.includes("rtl:rotate-180"));
check("accessible name on the back link", src.includes("aria-label={ariaLabel || label}"));
check("verify form, demo code and HMAC explanation untouched",
  src.includes('htmlFor="verify-code"') && src.includes("/verify?code=CMP-DEMO26") &&
  src.includes("HMAC-SHA256 signature over the printed fields"));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
