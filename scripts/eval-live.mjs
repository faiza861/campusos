// Live-Gemini held-out evaluation wrapper (Stage A).
// Skips cleanly when GEMINI_API_KEY is absent. When present, the key is
// only checked for existence here — never printed, stored or committed.
// The server under test must be running with the key in ITS environment.
// Paces at ~5 requests/minute and saves raw answers via eval-heldout.
//   GEMINI_API_KEY=... node scripts/eval-live.mjs --base http://127.0.0.1:3111
import { spawnSync } from "node:child_process";
if (!process.env.GEMINI_API_KEY) {
  console.log("SKIP: GEMINI_API_KEY not set — live evaluation not run. No results claimed.");
  process.exit(0);
}
const args = process.argv.slice(2);
const outIdx = args.indexOf("--out");
const out = outIdx >= 0 ? args[outIdx + 1] : "docs/ai-validation-live-raw.json";
const baseIdx = args.indexOf("--base");
const base = baseIdx >= 0 ? args[baseIdx + 1] : "http://127.0.0.1:3111";
console.log(`Live evaluation: pacing 12000ms (~5/min), raw answers -> ${out}`);
const r = spawnSync(process.execPath, ["scripts/eval-heldout.mjs", "--base", base, "--out", out, "--pace", "12000"], { stdio: "inherit" });
process.exit(r.status ?? 1);
