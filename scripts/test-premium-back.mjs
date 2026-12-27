// Premium Back button audit: every Back/return link uses the shared component.
import fs from "node:fs";
let pass=0,fail=0; const check=(n,ok,x="")=>{console.log(`${ok?"PASS":"FAIL"} — ${n}${x?" — "+x:""}`);ok?pass++:fail++;};
const read=f=>fs.readFileSync(f,"utf8");
const comp=read("app/components/PremiumBackLink.tsx");
check("shared premium design: gradient, gold, chip, 48px, 300ms cubic-bezier",
 ["rounded-full","from-white","ring-amber-300/40","from-[#34348a]","text-amber-200","min-h-[48px]","cursor-pointer","duration-300","cubic-bezier(0.22,1,0.36,1)"].every(x=>comp.includes(x)));
check("hover lift/glow/sheen/arrow slide, active, focus, reduced motion",
 ["hover:-translate-y-0.5","hover:border-amber-400/80","group-hover:left-[110%]","group-hover:-translate-x-1","rtl:group-hover:translate-x-1","rtl:rotate-180","active:scale-[0.98]","focus-visible:ring-2","motion-reduce:transform-none","motion-reduce:hidden"].every(x=>comp.includes(x)));
check("dark mode styles",comp.includes("dark:from-slate-900")&&comp.includes("dark:hover:border-amber-300/70"));
const pages={
 "app/verify/page.tsx":"verify Back (sign-in / role home)",
 "app/documents/[code]/page.tsx":"document Back (role lists, print-hidden)",
 "app/applications/[id]/page.tsx":"application-detail Back (queue/requests)",
 "app/not-found.tsx":"404 return to dashboard",
 "app/error.tsx":"error return to dashboard",
};
for(const [f,name] of Object.entries(pages)){
 const s=read(f);
 check(`${name} uses PremiumBackLink`,s.includes("PremiumBackLink")&&s.includes("<PremiumBackLink"));
 check(`${name}: no old plain back link left`,!/className="link text-sm" href=\{backHref\}|←<\/span> \{back\.label\}/.test(s));
}
const doc=read("app/documents/[code]/page.tsx");
check("document destinations preserved for all roles",
 ["Back to My Requests","Back to Review Queue","Back to Clearance Queue","Back to My Cases","Back to Applications","print:hidden"].every(x=>doc.includes(x)));
const ver=read("app/verify/page.tsx");
check("verify destinations/labels preserved",
 ver.includes("Back to sign in")&&ver.includes("Back to home")&&ver.includes("HOME_FOR_ROLE")&&ver.includes("لاگ اِن پر واپس جائیں")&&ver.includes("/verify?code=CMP-LMKBUF")&&ver.includes("HMAC-SHA256 signature over the printed fields"));
const app=read("app/applications/[id]/page.tsx");
check("application back labels/destinations preserved",
 ["← Clearance Queue","← My Requests","← Review Queue","← Applications",'/clearance','/applications'].every(x=>app.includes(x)));
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
