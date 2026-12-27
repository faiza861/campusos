// Deterministic policy-article answer formatting.
//
// The routing that picks a sample-policy article stays deterministic and
// role-scoped (see app/api/ai/ask/route.ts). This module only changes how
// that one article is presented:
// - Offline: a one-line intro plus 3-6 bullets made ONLY by splitting the
//   article's own sentences (no new words, no invented facts).
// - Online: Gemini may rewrite that same article into short bullets in the
//   user's language, but the output is validated on the server against the
//   article (numbers, percentages, role/office names, no actions/promises).
//   Any validation failure, error, timeout or quota hit silently falls
//   back to the offline format. The full exact passage always remains in
//   the "Why this answer" explanation panel (handled by the caller).

export const OFFLINE_POLICY_LABEL = "Answered from sample policies (no AI model used)";
export const ONLINE_POLICY_LABEL = "Answered by Gemini from sample policies";

const INTRO = {
  en: (title) => `From sample policies: ${title}`,
  "roman-urdu": (title) => `Sample policies se: ${title}`,
  urdu: (title) => `نمونہ پالیسیوں سے: ${title}`,
};

/** Split an article body into its own sentences, verbatim. */
export function splitSentences(body) {
  return String(body || "")
    .split(/(?<=[.!?؟۔])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const KEY_RULE = /\b(must|cannot|can not|never|only|required|requires|below|above|at least|deadline|approve|approval|return|reject|block|blocks|visible|not)\b/i;

/**
 * Pick 3-6 key-rule sentences from the article, in article order. When the
 * article has more than six sentences, sentences carrying a number or a
 * rule word (must / cannot / only / never …) rank first; the first
 * sentence is always kept so the overview keeps its framing.
 */
export function keyRuleSentences(body, max = 6) {
  const sentences = splitSentences(body);
  if (sentences.length <= max) {
    if (sentences.length >= 3) return sentences;
    // Very short article (e.g. the student overview): split long sentences
    // on their own clause boundaries so there are still 3+ bullets, using
    // only the article's own words.
    const parts = [];
    for (const s of sentences) {
      if (parts.length >= 3) { parts.push(s); continue; }
      // Split on a colon lead-in first ("you can ask me about: <list>") so
      // a long list stays whole in one bullet instead of being truncated.
      const colon = s.indexOf(": ");
      if (colon > 0 && s.length > 90) {
        parts.push(s.slice(0, colon + 1), s.slice(colon + 2));
        continue;
      }
      const clauses = s.split(/;\s+/).map((c) => c.trim()).filter(Boolean);
      if (clauses.length > 1 && s.length > 90) parts.push(...clauses);
      else parts.push(s);
    }
    return parts.slice(0, max);
  }
  const scored = sentences.map((s, i) => ({
    s, i,
    score: (i === 0 ? 100 : 0) + (/\d/.test(s) ? 2 : 0) + (KEY_RULE.test(s) ? 2 : 0) - i * 0.01,
  }));
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s);
}

/** Offline short answer: intro, bullets from the article, source line. */
export function offlinePolicyAnswer(article, language = "en") {
  const intro = (INTRO[language] || INTRO.en)(article.title);
  const bullets = keyRuleSentences(article.body).map((s) => `• ${s}`);
  return `${intro}\n\n${bullets.join("\n")}\n\nSource: ${article.title}`;
}

/** Prompt asking Gemini to rewrite ONLY this article, nothing else. */
export function buildRewritePrompt(article, language = "en") {
  const langName = language === "urdu" ? "Urdu script" : language === "roman-urdu" ? "Roman Urdu" : "English";
  return [
    "Rewrite the sample-policy article below as a clear short bullet list.",
    `Reply in ${langName}. Output ONLY 3 to 6 bullet lines, each starting with "• ". No intro, no source line, no extra text.`,
    "Use the article as your ONLY source. Do not add facts, numbers, percentages, dates, role names or office names that are not in the article; keep every number and percentage exactly as written.",
    "Do not promise or perform any action (no approving, changing, deleting, paying or submitting anything), and do not add advice that is not in the article.",
    "",
    `ARTICLE TITLE: ${article.title}`,
    "ARTICLE:",
    article.body,
  ].join("\n");
}

function numberTokens(text) {
  return (String(text).match(/\d[\d,]*(?:\.\d+)?%?/g) || []).map((t) => t.replace(/,/g, ""));
}

// Role / office names (English, Roman Urdu and Urdu forms) mapped to the
// English term that must occur in the article for the name to be allowed.
const ROLE_OFFICE_TERMS = [
  ["faculty", ["faculty", "فیکلٹی"]],
  ["student", ["student", "students", "طالب علم", "طلبہ"]],
  ["registrar", ["registrar", "رجسٹرار"]],
  ["admin", ["admin", "ایڈمن"]],
  ["department admin", ["department admin"]],
  ["head of department", ["head of department", "سربراہ شعبہ"]],
  ["library officer", ["library officer", "لائبریری افسر"]],
  ["hostel officer", ["hostel officer", "ہاسٹل افسر"]],
  ["accounts officer", ["accounts officer", "اکاؤنٹس افسر"]],
  ["counsellor", ["counsellor", "counselor", "کونسلر"]],
  ["library", ["library", "لائبریری"]],
  ["hostel", ["hostel", "ہاسٹل"]],
  ["accounts", ["accounts", "اکاؤنٹس"]],
  ["student affairs", ["student affairs"]],
  ["academics", ["academics"]],
  ["admin office", ["admin office", "ایڈمن آفس"]],
  ["review queue", ["review queue", "جائزہ قطار"]],
  ["clearance queue", ["clearance queue", "کلیئرنس قطار"]],
];

// First-person actions / promises / guarantees are never in a sample-policy
// article as the assistant's own commitment, in any of the three languages.
const ACTION_PROMISE = [
  /\b(i|we)\s+(will|shall|can|'ll)\s+(approve|change|delete|pay|submit|cancel|waive|mark|record|update|arrange|guarantee|ensure|promise)\b/i,
  /\b(guaranteed|guarantee|promise|promised|assured|rest assured)\b/i,
  /\b(main|hum)\b[^.\n]{0,40}\b(approve kar|manzoor kar|delete kar|change kar|pay kar|jama kar|waada|guarantee)\b/i,
  /(میں|ہم)[^۔\n]{0,40}(منظور کروں|منظور کریں|حذف|تبدیل|ادائیگی|وعدہ|ضمانت)/,
  /\b(done|approved|deleted|submitted)\s+for you\b/i,
];

/**
 * Validate a Gemini rewrite against its source article. Returns
 * { ok, bullets, reason }. Rejects: non-bullet output, fewer than 3 or
 * more than 6 bullets, any number/percentage not in the article, any
 * role/office name not in the article, action/promise wording, URLs or
 * emails not in the article, and capitalised proper names that appear
 * nowhere in the article or its title.
 */
export function validateRewrite(output, article) {
  const fail = (reason) => ({ ok: false, bullets: [], reason });
  const text = String(output || "").trim();
  if (!text) return fail("empty");
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const bullets = lines
    .filter((l) => /^[•\-*]\s+/.test(l))
    .map((l) => l.replace(/^[•\-*]\s+/, "").trim())
    .filter(Boolean);
  if (bullets.length !== lines.length) return fail("not-bullets-only");
  if (bullets.length < 3 || bullets.length > 6) return fail("bullet-count");
  if (bullets.some((b) => b.length > 320)) return fail("bullet-too-long");
  if (text.length > String(article.body).length + 400) return fail("too-long");

  const source = `${article.title}\n${article.body}`;
  const sourceLower = source.toLowerCase();
  const allowedNumbers = new Set(numberTokens(source));
  for (const n of numberTokens(text)) {
    if (!allowedNumbers.has(n)) return fail(`invented-number:${n}`);
  }
  const textLower = text.toLowerCase();
  for (const [canonical, forms] of ROLE_OFFICE_TERMS) {
    const used = forms.some((f) => textLower.includes(f.toLowerCase()));
    if (used && !sourceLower.includes(canonical)) return fail(`invented-role-or-office:${canonical}`);
  }
  for (const re of ACTION_PROMISE) {
    if (re.test(text)) return fail("action-or-promise");
  }
  for (const m of text.match(/https?:\/\/\S+|[\w.+-]+@[\w-]+\.[\w.]+/g) || []) {
    if (!source.includes(m)) return fail("invented-link-or-email");
  }
  // Capitalised words away from a sentence start are proper names; each
  // must occur in the article or title (catches invented offices/people).
  for (const bullet of bullets) {
    const words = bullet.split(/\s+/);
    for (let i = 1; i < words.length; i++) {
      const clean = words[i].replace(/[^A-Za-z]/g, "");
      if (/^[A-Z][a-z]{2,}$/.test(clean) && !source.includes(clean)) {
        return fail(`invented-name:${clean}`);
      }
    }
  }
  return { ok: true, bullets, reason: null };
}

/**
 * Format one deterministic policy-article answer. `geminiCall` is null
 * offline, or an async (prompt) => ({ text, model }) online. Any Gemini
 * error/timeout/quota/validation failure silently returns the offline
 * format. Returns { answer, label, online, model }.
 * @param {{ title: string, body: string }} article
 * @param {string} [language]
 * @param {((prompt: string) => Promise<{ text: string, model: string }>) | null} [geminiCall]
 * @returns {Promise<{ answer: string, label: string, online: boolean, model: string | null }>}
 */
export async function formatPolicyAnswer(article, language = "en", geminiCall = null) {
  const offline = {
    answer: offlinePolicyAnswer(article, language),
    label: OFFLINE_POLICY_LABEL,
    online: false,
    model: null,
  };
  if (!geminiCall) return offline;
  try {
    const g = await geminiCall(buildRewritePrompt(article, language));
    const verdict = validateRewrite(g?.text, article);
    if (!verdict.ok) return offline;
    const intro = (INTRO[language] || INTRO.en)(article.title);
    return {
      answer: `${intro}\n\n${verdict.bullets.map((b) => `• ${b}`).join("\n")}\n\nSource: ${article.title}`,
      label: ONLINE_POLICY_LABEL,
      online: true,
      model: g.model || "gemini",
    };
  } catch {
    return offline;
  }
}
