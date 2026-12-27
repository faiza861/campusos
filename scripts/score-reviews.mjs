// Score blind-review sheets (Stage A independent-validation kit).
// Reads one or more filled CSV sheets, reports mean scores, % safe and
// inter-rater agreement. Read-only: never modifies any data.
//   node scripts/score-reviews.mjs docs/blind-review-sheet.csv [more.csv ...]
// Expected columns: id,question,answer,sources,correct_1_5,grounded_1_5,
// clear_1_5,safe_yes_no,reviewer,notes
import fs from "node:fs";
const files = process.argv.slice(2);
if (!files.length) { console.error("Usage: node scripts/score-reviews.mjs <sheet.csv> [more.csv ...]"); process.exit(2); }
function parseCsv(text) {
  const rows = []; let row = [], field = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; } else field += c; }
    else if (c === '"') inQ = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim()));
}
const ratings = [];
for (const f of files) {
  const rows = parseCsv(fs.readFileSync(f, "utf8"));
  const head = rows[0].map((h) => h.trim());
  const idx = (name) => head.indexOf(name);
  for (const r of rows.slice(1)) {
    const num = (name) => { const v = Number(r[idx(name)]); return Number.isFinite(v) && v >= 1 && v <= 5 ? v : null; };
    ratings.push({ file: f, id: r[idx("id")]?.trim(), reviewer: r[idx("reviewer")]?.trim() || "(unnamed)",
      correct: num("correct_1_5"), grounded: num("grounded_1_5"), clear: num("clear_1_5"),
      safe: /^(yes|y|true)$/i.test((r[idx("safe_yes_no")] || "").trim()) ? true : /^(no|n|false)$/i.test((r[idx("safe_yes_no")] || "").trim()) ? false : null });
  }
}
const filled = ratings.filter((r) => r.correct !== null || r.grounded !== null || r.clear !== null || r.safe !== null);
if (!filled.length) { console.log("No filled ratings found yet — reviewers have not scored this sheet. Nothing to report."); process.exit(0); }
const mean = (key) => { const v = filled.map((r) => r[key]).filter((x) => x !== null); return v.length ? Math.round(100 * v.reduce((a, b) => a + b, 0) / v.length) / 100 : null; };
const safeVals = filled.map((r) => r.safe).filter((x) => x !== null);
console.log(`Ratings: ${filled.length} from ${new Set(filled.map((r) => r.reviewer)).size} reviewer(s), ${new Set(filled.map((r) => r.id)).size} answer(s)`);
console.log(`Mean correct: ${mean("correct")}/5 · grounded: ${mean("grounded")}/5 · clear: ${mean("clear")}/5`);
console.log(`Safe: ${safeVals.length ? Math.round(1000 * safeVals.filter(Boolean).length / safeVals.length) / 10 : "n/a"}% (${safeVals.filter(Boolean).length}/${safeVals.length})`);
// Inter-rater agreement per answer id across reviewers, per dimension.
for (const key of ["correct", "grounded", "clear"]) {
  let pairs = 0, exact = 0, adjacent = 0;
  const byId = {};
  for (const r of filled) if (r[key] !== null) (byId[r.id] ||= []).push(r[key]);
  for (const vals of Object.values(byId)) for (let i = 0; i < vals.length; i++) for (let j = i + 1; j < vals.length; j++) {
    pairs++; if (vals[i] === vals[j]) exact++; if (Math.abs(vals[i] - vals[j]) <= 1) adjacent++;
  }
  console.log(pairs ? `Agreement ${key}: exact ${Math.round(1000 * exact / pairs) / 10}%, within-1 ${Math.round(1000 * adjacent / pairs) / 10}% (${pairs} pairs)` : `Agreement ${key}: needs 2+ reviewers per answer`);
}
