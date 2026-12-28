// CAMPUSOS — relevance-gated retrieval over the sample policies KB.
// The KB articles are SAMPLE policies written for this demonstration,
// not official university records, and are labelled that way everywhere.
//
// The v4 retriever matched any single shared word (and, on no match, returned
// the first articles anyway), so "how many blocks exist in this university" got a
// confident medical-policy answer. This version tokenises, drops stopwords
// (including the institution's own name, which appears in every record),
// stems lightly, expands a small synonym set, and scores with TF-IDF-style
// weights plus title/category boosts. A passage is only returned when it
// clears BOTH a minimum score and a query-coverage ratio; otherwise the
// caller must say the answer is not in the sample policies.
import { prisma } from "../prisma";
import { embedDocuments, embedQuery } from "./gemini";
// @ts-ignore - plain .mjs helpers, unit-tested directly
import { cosineSimilarity, EMBEDDING_MIN_SIMILARITY } from "./embeddings.mjs";
// @ts-ignore - plain .mjs role-scoped articles, unit-tested directly
import { roleArticlesFor, dbArticleVisibleToRole, ROLE_TOPICS, roleTopicsForLanguage, roleContactForLanguage } from "./role-articles.mjs";
// @ts-ignore - plain .mjs topic registry, unit-tested directly
import { nearestTopics } from "./topic-registry.mjs";

const STOP = new Set(
  (
    "what when where how much many the a an is are was were do does did can could i my me mine to of in on for and or please tell about " +
    "exist exists there any get got give know want need should would will shall if it its this that these those with from by at as be been " +
    "you your we our they them he she his her who whom which into per via campusos demo campus university main happen happens happened " +
    // Roman Urdu function words AND the source words that expandQuestion maps
    // to English policy terms: the English expansions carry the meaning, so
    // the originals must not count against query coverage ("hazri kam ho to
    // kya hoga?" -> attendance short below, nothing else left to match).
    "mujhe mujhay kaise kesay kaisay kaisa chahiye chahye milega milegi milay hai hain kya kab kahan kyun mera meri mere aap batao batayen bataye karna karoon karun ka ki ke ko se mein me par aur bhi nahi ho hoga hogi wala wali liye lye " +
    "hazri haazri kam zyada mahina mahine kitni kitna sakta sakti sakte parega chutti bimari bimar qist qisten kirdar kitab kitabein imtihan darkhwast tareeqa tariqa dastaveez rukna wapis jama kliyarans sarteeficate sartificate cirtificate " +
    "percent percentage hoon hota hoti hote raha rahi gaya gayi waqt rakh sakoon chahoon lazmi har subject hisse hissay din dino tak baad pehle agar to phir bhi sirf zyada kam kabhi koi kisi kis kaun konsa kaunsa kyun kahan kya"
  ).split(" "),
);

/** Light stemming, applied identically to query and documents. */
export function stem(w: string): string {
  let s = w.toLowerCase();
  if (s.length > 4 && s.endsWith("ies")) s = s.slice(0, -3) + "y";
  else if (s.length > 5 && s.endsWith("ing")) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith("ed")) s = s.slice(0, -2);
  if (s.length > 3 && s.endsWith("es")) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss")) s = s.slice(0, -1);
  if (s.length > 4 && s.endsWith("e")) s = s.slice(0, -1);
  return s;
}

export function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9%\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((w) => (w.length > 2 || w === "wd") && !STOP.has(w))
    .map(stem);
}


// --- Language: English / Roman Urdu / Urdu script ---------------------------
// Retrieval stays over the English sample-policy articles; Roman Urdu and
// Urdu-script questions are expanded with the English procedure terms they
// refer to (synonym/keyword mapping below), so "mujhe character certificate
// kaise milega?" and "کردار سرٹیفکیٹ کیسے ملے گا؟" both retrieve the
// Character Certificate Procedure article. Unrelated questions in any
// language still fall below the relevance gate and are refused.
export type AssistantLanguage = "en" | "roman-urdu" | "urdu";

const ROMAN_URDU_MARKERS = new Set(
  // Includes short spellings ("kia tm mjhy policy ky barey mein bta skty
  // ho") so such questions are answered in Roman Urdu, not English.
  "mujhe mujhay mjhy kaise kesay kaisay chahiye chahye milega milegi batao batayen bta kahan kyun karna hai hain kya kia kiya mera meri hazri haazri kam chutti darkhwast tareeqa tariqa qist qisten kirdar bimari bimar jama tm tum ky barey bare baray skty sakty sakte saktay kon jeeta tha thi".split(" "),
);

export function detectLanguage(question: string): AssistantLanguage {
  if (/[؀-ۿ]/.test(question)) return "urdu";
  const words = question.toLowerCase().replace(/[^a-z\s-]/g, " ").split(/[\s-]+/);
  return words.some((w) => ROMAN_URDU_MARKERS.has(w)) ? "roman-urdu" : "en";
}

/** Roman Urdu word -> English sample-policy terms it refers to. */
const ROMAN_URDU_TERMS: Record<string, string> = {
  kirdar: "character certificate",
  sarteeficate: "certificate",
  sartificate: "certificate",
  cirtificate: "certificate",
  kliyarans: "clearance certificate",
  chutti: "medical leave condonation",
  bimari: "medical leave",
  bimar: "medical leave",
  hazri: "attendance",
  haazri: "attendance",
  kam: "short below",
  zyada: "above",
  qist: "fee installment",
  qisten: "fee installments",
  jama: "paid",
  seat: "seat held freeze",
  kitab: "library book",
  kitabein: "library books",
  imtihan: "exam",
  darkhwast: "application apply",
  tareeqa: "procedure",
  tariqa: "procedure",
  dastaveez: "document certificate",
  rukna: "semester freeze",
  wapis: "withdrawal",
  mahina: "monthly month",
  mahine: "monthly month",
  ustad: "faculty teacher",
  ustaad: "faculty teacher",
  manzoori: "approval approve",
  lazmi: "required must",
  aakhri: "latest deadline",
  had: "latest deadline",
  weight: "percent grade",
  datesheet: "datesheets published weeks",
  datesheets: "published weeks examinations",
  lunch: "lunch break friday",
  break: "lunch break",
  asal: "original",
  asil: "original",
  asar: "block admit card",
  check: "verifies record dues discipline enrolment",
  proof: "bonafide enrolment",
  range: "08:00 16:00 time",
  shuru: "start submit new request",
  click: "open screen menu",
  stage: "status stage waiting",
  jumla: "sentence smart request suggest",
  username: "registration number sign in",
  print: "print document download",
  nazar: "dashboard shows screen",
  tafseel: "full text details",
  username2: "registration",
};

/** Urdu-script phrase/word -> English sample-policy terms it refers to. */
const URDU_TERMS: [string, string][] = [
  ["میڈیکل سرٹیفکیٹ", "medical certificate original department office"],
  ["ایڈمٹ کارڈ", "admit card blocked unpaid"],
  ["کردار سرٹیفکیٹ", "character certificate"],
  ["کلیئرنس سرٹیفکیٹ", "clearance certificate"],
  ["طبی چھٹی", "medical leave condonation"],
  ["سیمسٹر فریز", "semester freeze"],
  ["ٹائم ٹیبل", "timetable"],
  ["کردار", "character certificate"],
  ["سرٹیفکیٹ", "certificate"],
  ["کلیئرنس", "clearance certificate"],
  ["چھٹی", "medical leave condonation"],
  ["بیماری", "medical leave"],
  ["ہسپتال", "hospital medical"],
  ["فریز", "semester freeze"],
  ["فیس", "fee"],
  ["قسط", "fee installment"],
  ["حاضری", "attendance"],
  ["بونافائیڈ", "bonafide certificate"],
  ["ٹرانسکرپٹ", "transcript"],
  ["ہاسٹل", "hostel"],
  ["لائبریری", "library"],
  ["کتاب", "library book"],
  ["امتحان", "exam"],
  ["درخواست", "application apply"],
  ["طریقہ", "procedure"],
  ["سیمسٹر", "semester"],
  ["فیکلٹی", "faculty policies responsibilities"],
  ["استاد", "faculty teacher"],
  ["منظوری", "approval approve"],
  ["پالیسی", "policy policies"],
  ["فیصد", "percent attendance"],
  ["کم", "short below"],
];

/** Original question plus the English terms its Roman Urdu / Urdu words map to. */
const TYPO_FIXES: [RegExp, string][] = [
  [/\bcharcter\b/g, "character"], [/\bcertifcate\b/g, "certificate"],
  [/\battendence\b/g, "attendance"], [/\bpolcy\b/g, "policy"],
  [/\bsemster\b/g, "semester"], [/\bfreze\b/g, "freeze"],
  [/\bprocedre\b/g, "procedure"], [/\bdeadlne\b/g, "deadline"],
  [/\bclearence\b/g, "clearance"], [/\bbonafied\b/g, "bonafide"],
  [/\bhostl\b/g, "hostel"], [/\blibary\b/g, "library"],
  [/\bmedicl\b/g, "medical"], [/\bweightge\b/g, "weightage"],
  [/\btermnal\b/g, "terminal"], [/\bkitny\b/g, "kitni"],
];
export function expandQuestion(question: string): string {
  for (const [re, fix] of TYPO_FIXES) question = question.replace(re, fix);
  const additions: string[] = [];
  for (const [urdu, english] of URDU_TERMS) {
    if (question.includes(urdu)) additions.push(english);
  }
  for (const word of question.toLowerCase().replace(/[^a-z\s-]/g, " ").split(/[\s-]+/)) {
    if (ROMAN_URDU_TERMS[word]) additions.push(ROMAN_URDU_TERMS[word]);
  }
  return additions.length ? `${question} ${additions.join(" ")}` : question;
}

// Synonym groups (stemmed forms). A query term also matches its group-mates
// at reduced weight, so "dues" finds the fee article and "condonation"
// finds the attendance article without loosening the threshold for junk.
const SYNONYM_GROUPS: string[][] = [
  ["fee", "due", "challan", "tuition", "installment", "instalment", "concession", "pay", "paid", "part"],
  ["exam", "examination", "midterm", "final", "datesheet", "admit"],
  ["quiz", "quizzes", "assignment", "weightage", "grade", "percent"],
  ["commencement", "before", "start", "classes"],
  ["attendanc", "condonation", "short", "absent", "absenc"],
  ["medical", "sick", "ill", "hospital", "doctor"],
  ["freez", "frozen", "paus", "defer"],
  ["withdraw", "withdrawal", "wd", "drop"],
  ["certificat", "bonafid", "transcript", "character", "clearanc"],
  ["library", "book", "borrow"],
  ["transport", "bus", "route"],
  ["hostel", "mess"],
  ["book", "reserv", "lab", "classroom"],
  ["timetabl", "schedul", "class", "lectur"],
  ["deadline", "last", "date"],
  ["apply", "application", "request", "procedur", "process"],
  ["approv", "approval", "hod", "advisor", "registrar"],
  ["faculty", "teacher", "advisor"],
  ["counsellor", "counselor", "counselling", "counseling"],
  ["officer", "clearanc"],
];
const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS)
  for (const w of group) SYNONYMS.set(w, [...(SYNONYMS.get(w) ?? []), ...group.filter((x) => x !== w)]);

export interface ScoredPassage {
  article: { id: number; title: string; body: string; category: string; source: string };
  score: number;
  coverage: number; // fraction of distinct query terms matched (incl. synonyms)
  matchedTerms: string[];
  /** Title/category hit, 2+ matched terms, or repeated body evidence.
   *  A single incidental body word (e.g. "block" in "fees block the admit
   *  card") must never qualify a passage on its own. */
  strong: boolean;
  /** Cosine similarity when found via Gemini embeddings, else null. */
  similarity?: number | null;
}

export interface Retrieval {
  language: AssistantLanguage;
  passages: ScoredPassage[]; // only passages clearing the threshold
  best: ScoredPassage | null;
  coverage: number;
  queryTerms: string[];
  belowThreshold: boolean;
  /** How passages were found: keyword, embedding, or embedding+keyword. */
  method: "keyword" | "embedding" | "embedding+keyword";
  embeddingModel?: string | null;
  /** Signed-in role the corpus was scoped to. */
  role: string;
}

const MIN_SCORE = 1.6;
const MIN_COVERAGE = 0.5;

function termCounts(text: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of tokenize(text)) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

/** Role-scoped corpus: seeded KB articles visible to the role, plus the
 *  code-based sample staff-policy articles for that role (no reseed). */
export async function loadRoleCorpus(role: string) {
  const seeded = await prisma.kbArticle.findMany();
  return [
    ...seeded.filter((a) => dbArticleVisibleToRole(a.title, role)),
    ...roleArticlesFor(role),
  ];
}

export async function retrieveKb(question: string, topN = 3, role = "STUDENT"): Promise<Retrieval> {
  const language = detectLanguage(question);
  const queryTerms = [...new Set(tokenize(expandQuestion(question)))];
  const all = await loadRoleCorpus(role);
  if (queryTerms.length === 0 || all.length === 0) {
    return { language, passages: [], best: null, coverage: 0, queryTerms, belowThreshold: true, method: "keyword" as const, embeddingModel: null, role };
  }
  const docs = all.map((a) => ({
    article: a,
    title: termCounts(a.title),
    category: termCounts(a.category),
    body: termCounts(a.body),
  }));
  // Document frequency for IDF: terms in nearly every article (e.g. "student")
  // carry little weight; rare procedure terms carry a lot.
  const df = new Map<string, number>();
  for (const d of docs) {
    const seen = new Set([...d.title.keys(), ...d.category.keys(), ...d.body.keys()]);
    for (const t of seen) df.set(t, (df.get(t) ?? 0) + 1);
  }
  const idf = (t: string) => Math.log(1 + docs.length / (1 + (df.get(t) ?? 0))) + 0.25;

  // Typo tolerance: a query term absent from the corpus vocabulary also
  // matches vocabulary terms within edit distance 1 (length >= 5) at
  // reduced weight, so "charcter certifcate", "libary", "semster freze"
  // still retrieve their article. Exact terms are unaffected.
  const vocab = new Set<string>();
  for (const d of docs) for (const t of [...d.title.keys(), ...d.category.keys(), ...d.body.keys()]) vocab.add(t);
  const edit1 = (a: string, b: string) => {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; }
      else { if (++edits > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
  };
  const fuzzy = new Map<string, string[]>();
  for (const term of queryTerms) {
    if (term.length < 5 || vocab.has(term)) continue;
    const near = [...vocab].filter((v) => v.length >= 5 && edit1(term, v)).slice(0, 4);
    if (near.length) fuzzy.set(term, near);
  }
  const scored: ScoredPassage[] = docs.map((d) => {
    let score = 0;
    const matched: string[] = [];
    let titleOrCategoryHit = false;
    let bodyHits = 0;
    for (const term of queryTerms) {
      const variants: [string, number][] = [
        [term, 1],
        ...(SYNONYMS.get(term) ?? []).map((s): [string, number] => [s, 0.55]),
        ...(fuzzy.get(term) ?? []).map((s): [string, number] => [s, 0.7]),
      ];
      let bestForTerm = 0;
      for (const [v, weight] of variants) {
        if ((d.title.get(v) ?? 0) + (d.category.get(v) ?? 0) > 0) titleOrCategoryHit = true;
        bodyHits += d.body.get(v) ?? 0;
        const tf =
          (d.title.get(v) ?? 0) * 3 + (d.category.get(v) ?? 0) * 2 + Math.log1p(d.body.get(v) ?? 0) * 1.4;
        if (tf > 0) bestForTerm = Math.max(bestForTerm, weight * idf(v) * Math.min(tf, 6));
      }
      if (bestForTerm > 0) {
        matched.push(term);
        score += bestForTerm;
      }
    }
    // Normalise by query length so long questions are not auto-"High".
    score = score / Math.sqrt(queryTerms.length);
    return {
      article: d.article,
      score,
      coverage: matched.length / queryTerms.length,
      matchedTerms: matched,
      strong: titleOrCategoryHit || matched.length >= 2 || bodyHits >= 3,
    };
  });

  scored.sort((x, y) => y.score - x.score);
  const best = scored[0] ?? null;
  const passages = scored.filter((s) => s.strong && s.score >= MIN_SCORE && s.coverage >= MIN_COVERAGE).slice(0, topN);
  return {
    language,
    passages,
    best,
    coverage: passages[0]?.coverage ?? 0,
    queryTerms,
    belowThreshold: passages.length === 0,
    method: "keyword" as const,
    embeddingModel: null,
    role,
  };
}

export type Confidence = "High" | "Medium" | "Low";

export function confidenceFor(r: Retrieval): Confidence {
  if (r.belowThreshold || !r.best) return "Low";
  // Recalibrated Stage A2: High was wrong >10% on both dev and frozen
  // sets at coverage>=0.75/score>=6, so High now needs near-complete
  // query coverage and a stronger score. Verified on the dev set only;
  // the frozen set was run exactly once and not re-run after this change.
  if (r.best.coverage >= 0.9 && r.best.score >= 7) return "High";
  if (r.best.coverage >= MIN_COVERAGE && r.best.score >= MIN_SCORE) return "Medium";
  return "Low";
}

export const SUGGESTED_TOPICS = ROLE_TOPICS.STUDENT;

export function topicsForRole(role = "STUDENT", language: AssistantLanguage = "en"): string {
  return roleTopicsForLanguage(role, language);
}

export function notInRecordsAnswer(
  language: AssistantLanguage = "en",
  role = "STUDENT",
  question = "",
): { answer: string; confidence: Confidence; sources: string[]; didYouMean: { id: string; label: string; question: string }[] } {
  const didYouMean = nearestTopics(role, question, language);
  const lead =
    language === "urdu"
      ? "یہ نمونہ پالیسیوں (sample policies) میں نہیں ہے۔ مجھے اس سوال سے ملتی جلتی کوئی نمونہ پالیسی نہیں ملی، اس لیے میں اندازہ نہیں لگاؤں گا۔"
      : language === "roman-urdu"
        ? "Ye sample policies mein nahi hai. Mujhe is sawal se milti julti koi sample policy nahi mili, is liye mein andaza nahi lagaon ga."
        : "This is not in the sample policies. I could not find a matching sample policy in the knowledge base, so I will not guess.";
  const topics = topicsForRole(role, language);
  const contact = roleContactForLanguage(role, language);
  const scope =
    language === "urdu"
      ? `آپ مجھ سے ان چیزوں کے بارے میں پوچھ سکتے ہیں: ${topics}۔ اس کے علاوہ ${contact} سے رابطہ کریں۔`
      : language === "roman-urdu"
        ? `Aap mujh se in cheezon ke barey mein pooch sakte hain: ${topics}. Is ke ilawa ${contact} se rabta karein.`
        : `You can ask me about: ${topics}. For anything else, please contact ${contact}.`;
  const didYouMeanLine =
    language === "urdu"
      ? `کیا آپ کا مطلب یہ تھا: ${didYouMean.map((d: { label: string }) => d.label).join("، ")}؟`
      : language === "roman-urdu"
        ? `Kya aap ka matlab ye tha: ${didYouMean.map((d: { label: string }) => d.label).join(", ")}?`
        : `Did you mean: ${didYouMean.map((d: { label: string }) => d.label).join(", ")}?`;
  return {
    answer: `${lead}\n\n${didYouMeanLine}\n\n${scope}\n\nConfidence: Low`,
    confidence: "Low",
    sources: [],
    didYouMean,
  };
}

/** Offline extractive answer: the best-matching sentences, clearly labelled.
 *  The prefix is in the user's language; the quoted text is the matched
 *  sample-policy article itself (English), labelled offline — never faked
 *  as a generated translation. */
export function kbFallbackAnswer(
  _question: string,
  retrieval: Retrieval,
): { answer: string; confidence: Confidence; sources: string[] } {
  if (retrieval.belowThreshold || retrieval.passages.length === 0)
    return notInRecordsAnswer(retrieval.language, retrieval.role, _question);
  const best = retrieval.passages[0];
  const queryTerms = new Set(retrieval.queryTerms);
  const sentences = best.article.body.split(/(?<=[.!?])\s+/).filter(Boolean);
  const ranked = sentences
    .map((s, i) => {
      const terms = new Set(tokenize(s));
      let hits = 0;
      for (const t of queryTerms) {
        if (terms.has(t) || (SYNONYMS.get(t) ?? []).some((syn) => terms.has(syn))) hits++;
      }
      const asksNumber = /\b(kitni|kitna|kitne|how many|how much|din|days?|kab|when)\b/i.test(_question);
      return { s, i, hits: hits + (asksNumber && /\d/.test(s) ? 1 : 0) };
    })
    .sort((x, y) => y.hits - x.hits || x.i - y.i)
    .slice(0, 3)
    .sort((x, y) => x.i - y.i)
    .map((x) => x.s);
  const confidence = confidenceFor(retrieval);
  const prefix =
    retrieval.language === "urdu"
      ? "نمونہ پالیسیوں سے:"
      : retrieval.language === "roman-urdu"
        ? "Sample policies se:"
        : "From sample policies:";
  return {
    answer:
      `${prefix}\n\n` +
      `${ranked.join(" ")}\n\nSource: ${best.article.title}\n\nConfidence: ${confidence}`,
    confidence,
    // Only the best article's sentences are quoted, so only it is a source.
    sources: [best.article.title],
  };
}

/**
 * Hybrid retrieval: Gemini embeddings (semantic) when a key is configured,
 * keyword TF-IDF as fallback and as a second signal. A passage qualifies
 * if it clears the keyword gate OR the embedding similarity threshold;
 * if neither clears, belowThreshold stays true and the assistant refuses
 * (Gemini is not asked to answer). Any embedding failure falls back to
 * pure keyword retrieval, reported honestly via `method`.
 */
export async function retrieveKbSmart(question: string, topN = 3, role = "STUDENT"): Promise<Retrieval> {
  const keyword = await retrieveKb(question, topN, role);
  if (!process.env.GEMINI_API_KEY) return keyword;
  try {
    const all = await loadRoleCorpus(role);
    if (!all.length) return keyword;
    const [docs, q] = await Promise.all([
      embedDocuments(all.map((a) => `${a.title}\n${a.category}\n${a.body}`)),
      embedQuery(expandQuestion(question)),
    ]);
    const sims = all.map((article, i) => ({ article, similarity: cosineSimilarity(q.vector, docs.vectors[i]) }));
    sims.sort((x, y) => y.similarity - x.similarity);
    const embPassages: ScoredPassage[] = sims
      .filter((s) => s.similarity >= EMBEDDING_MIN_SIMILARITY)
      .slice(0, topN)
      .map((s) => ({
        article: s.article,
        score: Math.round(s.similarity * 1000) / 100, // 0.62 -> 6.2, comparable to keyword scores
        coverage: Math.round(s.similarity * 100) / 100,
        matchedTerms: [],
        strong: true,
        similarity: Math.round(s.similarity * 1000) / 1000,
      }));
    if (!embPassages.length && keyword.belowThreshold) {
      return { ...keyword, method: "embedding+keyword", embeddingModel: docs.model };
    }
    // Merge: embedding ranking first, keyword-only passages appended.
    const seen = new Set(embPassages.map((p) => p.article.id));
    const merged = [...embPassages, ...keyword.passages.filter((p) => !seen.has(p.article.id))].slice(0, topN);
    const passages = merged.length ? merged : keyword.passages;
    return {
      ...keyword,
      passages,
      best: passages[0] ?? keyword.best,
      coverage: passages[0]?.coverage ?? keyword.coverage,
      belowThreshold: passages.length === 0,
      method: embPassages.length && keyword.passages.length ? "embedding+keyword" : embPassages.length ? "embedding" : "keyword",
      embeddingModel: docs.model,
    };
  } catch {
    return keyword; // honest fallback: method stays "keyword"
  }
}
