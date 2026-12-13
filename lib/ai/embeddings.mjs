// Pure vector helpers for embedding retrieval (unit-tested).
export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/** Minimum cosine similarity for an embedding match to count as relevant.
 *  Below this the passage is treated as unrelated and the refusal gate
 *  still applies (keyword retrieval remains the fallback). */
export const EMBEDDING_MIN_SIMILARITY = 0.62;
