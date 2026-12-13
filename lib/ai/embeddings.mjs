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
// 0.68 chosen from the 2026-12-13 live evaluation: an unrelated question
// (an unrelated "how many blocks" question) scored 0.648 against Hostel and
// Transport and slipped the gate at 0.62; related questions the keyword
// gate misses score higher, and keyword retrieval still covers the rest.
export const EMBEDDING_MIN_SIMILARITY = 0.68;
