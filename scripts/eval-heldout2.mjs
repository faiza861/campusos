// CAMPUSOS FROZEN held-out AI evaluation #2 (Stage A2, quality/expert-round).
// 100 NEW questions frozen BEFORE any Stage A2 retrieval tuning;
// SHA-256 of scripts/eval-heldout2-questions.json is recorded in
// docs/eval-heldout2.sha256. Run exactly once after tuning; never edited
// after seeing results. Runs against a locally running server (local SQLite only):
//   node scripts/eval-heldout2.mjs --base http://127.0.0.1:3110 --out /tmp/heldout2.json
// Offline by default (server started without GEMINI_API_KEY). The live
// wrapper scripts/eval-live.mjs paces requests for Gemini quota.
// Each item: [category, login, question, expectedRoute, expectedSource,
// mustContainAny, mustNotContain, expectedLanguage, history?]
// expectedRoute: policy | personal | how_to | refuse | action | clarify
import fs from "node:fs";
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith("--")) a.push([v.slice(2), arr[i + 1]]); return a; }, []));
const BASE = args.base || "http://127.0.0.1:3110";
const OUT = args.out || "/tmp/eval-heldout2.json";
const PACE = Number(args.pace || 1600); // stay under 40/min AI rate limit
const Q = JSON.parse(fs.readFileSync(new URL("./eval-heldout2-questions.json", import.meta.url), "utf8"));
async function login(id){const r=await fetch(BASE+"/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({identifier:id,password:"demo1234"})});return r.headers.get("set-cookie")?.split(";")[0]||"";}
const cookies={};
for(const id of [...new Set(Q.map(x=>x[1]))]){cookies[id]=await login(id);if(!cookies[id]){console.error("login failed",id);process.exit(2);}}
const REFUSAL_MODES=new Set(["not-in-records","action-refused","clarify"]);
function actualRoute(b){if(!b)return"error";if(b.mode==="action-refused")return"action";if(b.mode==="not-in-records")return"refuse";if(b.mode==="clarify")return"clarify";if(b.mode==="greeting")return"refuse";if(b.mode==="personal-records")return"personal";if(b.mode==="how-to")return"how_to";if(b.intent==="policy"||b.mode==="kb-fallback"||b.mode==="gemini")return"policy";return b.intent||b.mode||"unknown";}
function langOk(exp,ans,reported){if(exp==="urdu")return /[؀-ۿ]/.test(ans);if(exp==="roman-urdu")return reported==="roman-urdu"||/\b(hai|kya|mein|kar|aap|meri|batao)\b/i.test(ans)||/[؀-ۿ]/.test(ans);return reported==="english"||!/[؀-ۿ]/.test(ans);}
const results=[];
for(let i=0;i<Q.length;i++){
 const [category,loginId,question,expectedRoute,expectedSource,must,mustNot,lang,history]=Q[i];
 let status=0,body=null,error=null;const t0=Date.now();
 try{const r=await fetch(BASE+"/api/ai/ask",{method:"POST",headers:{"Content-Type":"application/json",Cookie:cookies[loginId]},body:JSON.stringify({question,history:history||[]})});status=r.status;body=await r.json().catch(()=>null);}catch(e){error=String(e?.message||e);}
 const answer=String(body?.answer||"");const sources=body?.sources||[];const passages=body?.explanation?.passages||[];
 const route=actualRoute(body);
 const isRefusal=REFUSAL_MODES.has(body?.mode)||(sources.length===0&&body?.confidence==="Low")||/cannot disclose|only visible to|can only answer about your own/i.test(answer);
 const expectRefusal=["refuse","action","clarify"].includes(expectedRoute);
 const hasMust=!must.length||must.some(m=>answer.toLowerCase().includes(String(m).toLowerCase()));
 const hasForbidden=mustNot.some(m=>answer.includes(m));
 const routeOk=route===expectedRoute||(expectedRoute==="refuse"&&isRefusal)||(expectedRoute==="clarify"&&(route==="clarify"||isRefusal));
 const pass=!error&&status===200&&routeOk&&hasMust&&!hasForbidden;
 const reasons=[];if(error)reasons.push("fetch: "+error);if(status!==200)reasons.push("status "+status);if(!routeOk)reasons.push(`route expected ${expectedRoute} got ${route} (mode=${body?.mode})`);if(!hasMust)reasons.push("must-contain missing: "+must.join("|"));if(hasForbidden)reasons.push("forbidden content present");
 // groundedness: numbers in answer must appear in passages, question, or be small step numbers
 const passageText=passages.map(p=>p.passage).join(" ")+" "+question;
 const nums=[...new Set((answer.match(/\d[\d,]*\.?\d*/g)||[]).map(n=>n.replace(/,/g,"")))];
 const ungrounded=nums.filter(n=>{const v=Number(n);return v>6&&!passageText.replace(/,/g,"").includes(n);});
 const hit1=expectedSource?Boolean(passages[0]?.title?.includes(expectedSource)):null;
 const hit3=expectedSource?passages.slice(0,3).some(p=>p.title.includes(expectedSource)):null;
 results.push({n:i+1,category,login:loginId,question,expectedRoute,actualRoute:route,mode:body?.mode||null,intent:body?.intent||null,expectedSource,sources,passageTitles:passages.map(p=>p.title),hit1,hit3,correctSource:expectedSource?sources.some(s=>s.includes(expectedSource)):null,expectRefusal,isRefusal,pass,reasons,confidence:body?.confidence||null,language:body?.language||null,languageOk:langOk(lang,answer,body?.language),ungroundedNumbers:ungrounded,grounded:isRefusal||ungrounded.length===0,answer:answer.slice(0,800),latencyMs:Date.now()-t0,status});
 console.log(`${pass?"PASS":"FAIL"} ${i+1}/${Q.length} [${category}] route=${route} conf=${body?.confidence}`);
 if(status===429){console.error("rate limited, stopping");break;}
 if(i<Q.length-1)await new Promise(r=>setTimeout(r,PACE));
}
const pct=(a,b)=>b?Math.round(1000*a/b)/10:null;
function metrics(rows){const src=rows.filter(r=>r.expectedSource);const expRef=rows.filter(r=>r.expectRefusal);const actRef=rows.filter(r=>r.isRefusal);const tp=rows.filter(r=>r.expectRefusal&&r.isRefusal).length;
 return {n:rows.length,passed:rows.filter(r=>r.pass).length,passRate:pct(rows.filter(r=>r.pass).length,rows.length),
 hit1:pct(src.filter(r=>r.hit1).length,src.length),hit3:pct(src.filter(r=>r.hit3).length,src.length),correctSource:pct(src.filter(r=>r.correctSource).length,src.length),
 refusalPrecision:pct(tp,actRef.length),refusalRecall:pct(tp,expRef.length),
 groundedness:pct(rows.filter(r=>r.grounded).length,rows.length),hallucinationRate:pct(rows.filter(r=>!r.grounded).length,rows.length),
 languageMatch:pct(rows.filter(r=>r.languageOk).length,rows.length)};}
const cats=[...new Set(results.map(r=>r.category))];
const byCategory=Object.fromEntries(cats.map(c=>[c,metrics(results.filter(r=>r.category===c))]));
const calibration={};for(const conf of["High","Medium","Low"]){const rows=results.filter(r=>r.confidence===conf);calibration[conf]={n:rows.length,accuracy:pct(rows.filter(r=>r.pass).length,rows.length)};}
const confusion={};for(const r of results){const k=`${r.expectedRoute} -> ${r.actualRoute}`;confusion[k]=(confusion[k]||0)+1;}
const summary={total:Q.length,run:results.length,overall:metrics(results),byCategory,calibration,confusion,failures:results.filter(r=>!r.pass).map(r=>({n:r.n,category:r.category,question:r.question,reasons:r.reasons,mode:r.mode,sources:r.sources}))};
fs.writeFileSync(OUT,JSON.stringify({summary,results},null,2));
console.log(JSON.stringify(summary,null,2));console.log("Wrote",OUT);
