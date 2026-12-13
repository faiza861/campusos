// Validation/normalisation for the Gemini analytics insight.
//
// Why this exists: the previous acceptance check required the raw Gemini
// reply to be EXACTLY 3 lines and every number in it to be in the allowed
// set. In production Gemini's reply was routinely rejected — it adds an
// intro line / code fence / numbered bullets, and it quotes supplied
// LABELS such as the forecast peak week ("Week of 12 Jan") whose date
// numbers are not in the allowed-number set. The deterministic fallback
// was then shown labelled "offline" even though Gemini was configured.
//
// This module normalises first (extract bullet lines, drop fences/intro),
// then validates numbers against the allowed set AFTER removing the exact
// supplied label strings. It never invents acceptance: a reply with a
// genuinely invented figure, or fewer than 3 bullets, is still rejected
// and the honest offline fallback is used.

/** Extract bullet lines ( -, •, *, or "1." / "1)" numbering ). */
export function extractInsightBullets(text) {
  return String(text ?? "")
    .replace(/```[a-z]*\n?/gi, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^([\-•*]|\d+[.)])\s+/.test(line))
    .map((line) => line.replace(/^([\-•*]|\d+[.)])\s+/, "").replace(/\*\*/g, "").trim())
    .filter(Boolean);
}

function round1(v) { return Math.round(v * 10) / 10; }
function round2(v) { return Math.round(v * 100) / 100; }

/** Numbers in `text` that are not in the allowed set (rounding allowed). */
export function inventedInsightNumbers(text, allowed, labels = []) {
  let scrubbed = String(text ?? "");
  // Supplied labels may legitimately contain digits (e.g. a week label);
  // they were given to the model, so quoting them is not inventing.
  for (const label of labels) {
    if (typeof label === "string" && label.trim()) {
      scrubbed = scrubbed.split(label).join(" ");
    }
  }
  const allowedValues = Object.values(allowed || {});
  const matches = scrubbed.match(/-?\d[\d,]*(?:\.\d+)?/g) || [];
  const bad = [];
  for (const raw of matches) {
    const value = Number(raw.replace(/,/g, ""));
    if (!Number.isFinite(value)) continue;
    const ok = allowedValues.some(
      (v) => Math.abs(v - value) < 1e-9 || Math.round(v) === value || round1(v) === value || round2(v) === value,
    );
    if (!ok) bad.push(value);
  }
  return bad;
}

/**
 * Decide whether a Gemini insight reply may be shown as the Gemini insight.
 * Returns { accepted, bullets, text, invented } — text is the normalised
 * 3-bullet form. Rejection is honest: caller shows the offline fallback.
 */
export function validateInsight(text, allowed, labels = []) {
  const bullets = extractInsightBullets(text).slice(0, 3);
  if (bullets.length !== 3) return { accepted: false, bullets, text: "", invented: [] };
  const normalised = bullets.map((b) => `- ${b}`).join("\n");
  const invented = inventedInsightNumbers(normalised, allowed, labels);
  // Reject raw JSON field-name dumps ("pendingApplications 5, ..."): the
  // insight must read as plain English for the Admin Office.
  const keyDump = Object.keys(allowed || {}).filter((k) => /[A-Z]/.test(k) && normalised.includes(k));
  return { accepted: invented.length === 0 && keyDump.length === 0, bullets, text: normalised, invented, keyDump };
}
