import { SYSTEM_PROMPT, PROMPT_VERSION } from "./prompt";

export async function callGemini(prompt: string): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY not set");
  const primary = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const models = [...new Set([primary, "gemini-flash-latest"])]; // any HTTP error (incl. 404 model-unavailable) falls through to the next model, then callers use labelled offline fallback
  let lastErr: unknown = null;
  for (const model of models) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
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
