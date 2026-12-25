import { SYSTEM_PROMPT, PROMPT_VERSION } from "./prompt";

export async function callGemini(prompt: string): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  const base = (process.env.GEMINI_API_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "");
  if (!key) throw new Error("GEMINI_API_KEY not set");
  const primary = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const models = [...new Set([primary, "gemini-flash-latest"])]; // any HTTP error (incl. 404 model-unavailable) falls through to the next model, then callers use labelled offline fallback
  let lastErr: unknown = null;
  for (const model of models) {
    try {
      const res = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
        // Bounded wait: a hung Gemini call must reach the labelled offline
        // fallback instead of hanging the assistant request.
        signal: AbortSignal.timeout(15_000),
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ system_instruction: { parts: [{ text: SYSTEM_PROMPT }] }, contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 600 } }),
      });
      if (!res.ok) { lastErr = new Error(`Gemini ${model} HTTP ${res.status}`); continue; }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
      if (!text) { lastErr = new Error("Empty Gemini response"); continue; }
      return { text, model };
    } catch (e) { lastErr = e; }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Gemini call failed");
}
export { PROMPT_VERSION };

// --- Gemini embeddings (semantic retrieval) ---------------------------------
// Model: gemini-embedding-001 (current stable embedding model), falling back
// to text-embedding-004 if unavailable to the key. Any failure throws and
// callers fall back to keyword retrieval, labelled as such.
const EMBED_MODELS = () => [
  ...new Set([process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001", "text-embedding-004"]),
];

async function embedBatch(texts: string[], taskType: string): Promise<{ vectors: number[][]; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  const base = (process.env.GEMINI_API_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "");
  if (!key) throw new Error("GEMINI_API_KEY not set");
  let lastErr: unknown = null;
  for (const model of EMBED_MODELS()) {
    try {
      const res = await fetch(
        `${base}/v1beta/models/${model}:batchEmbedContents`,
        {
          signal: AbortSignal.timeout(10_000),
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            requests: texts.map((text) => ({
              model: `models/${model}`,
              content: { parts: [{ text: text.slice(0, 4000) }] },
              taskType,
              outputDimensionality: 768,
            })),
          }),
        },
      );
      if (!res.ok) { lastErr = new Error(`Gemini embedding ${model} HTTP ${res.status}`); continue; }
      const data = await res.json();
      const vectors = (data?.embeddings || []).map((e: { values?: number[] }) => e.values || []);
      if (vectors.length !== texts.length || vectors.some((v: number[]) => !v.length)) {
        lastErr = new Error("Empty embedding response");
        continue;
      }
      return { vectors, model };
    } catch (e) { lastErr = e; }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Gemini embedding failed");
}

// In-memory document-embedding cache keyed by article text hash; the KB is
// small (14 sample-policy articles) so this avoids re-embedding per question.
// Serverless instances each build their own cache — acceptable and honest.
const docCache = new Map<string, number[]>();
function hashText(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return `${s.length}:${h}`;
}

export async function embedDocuments(texts: string[]): Promise<{ vectors: number[][]; model: string }> {
  const missing: number[] = [];
  const vectors: (number[] | null)[] = texts.map((t, i) => {
    const v = docCache.get(hashText(t));
    if (!v) missing.push(i);
    return v ?? null;
  });
  let model = EMBED_MODELS()[0];
  if (missing.length) {
    const r = await embedBatch(missing.map((i) => texts[i]), "RETRIEVAL_DOCUMENT");
    model = r.model;
    missing.forEach((idx, j) => {
      docCache.set(hashText(texts[idx]), r.vectors[j]);
      vectors[idx] = r.vectors[j];
    });
  }
  return { vectors: vectors as number[][], model };
}

export async function embedQuery(text: string): Promise<{ vector: number[]; model: string }> {
  const r = await embedBatch([text], "RETRIEVAL_QUERY");
  return { vector: r.vectors[0], model: r.model };
}
