// Post-processing guardrail for Gemini assistant answers.
//
// Gemini occasionally prefixes a correctly grounded answer (sources were
// retrieved above the relevance threshold) with a contradictory refusal
// label such as "Not in sample policies." — seen live on the Roman Urdu
// question "hazri kam ho to kya hoga?". The server, not the model, knows
// whether sources exist, so when they do we strip a leading refusal label
// and replace it with the correct grounded label in the user's language.
// Genuine refusals (no sources retrieved) are returned untouched.

const REFUSAL_PREFIXES = [
  // English label / sentence forms
  /^not in (the )?sample policies[.!:]?\s*/i,
  /^this is not in (the )?sample policies[.!:]?\s*/i,
  /^this (information )?is not (available )?in (the )?sample policies[.!:]?\s*/i,
  /^not (found|available) in (the )?sample policies[.!:]?\s*/i,
  // Roman Urdu
  /^ye (maloomat )?sample policies mein nahi hai[.!:]?\s*/i,
  /^yeh (maloomat )?sample policies mein nahi hai[.!:]?\s*/i,
  /^sample policies mein (ye |yeh )?(maloomat )?nahi hai[.!:]?\s*/i,
  // Urdu script
  /^یہ (معلومات )?نمونہ پالیسیوں میں نہیں ہے[۔.!:]?\s*/,
  /^یہ نمونہ پالیسیوں میں نہیں ہے[۔.!:]?\s*/,
];

const GROUNDED_LABEL = {
  english: "From sample policies",
  "roman-urdu": "Sample policies se",
  urdu: "نمونہ پالیسیوں سے",
};

/**
 * @param {string} text raw Gemini answer
 * @param {{ hasSources: boolean, language?: string }} opts
 * @returns {string} answer with any contradictory refusal prefix removed
 *   (only when sources were retrieved); unchanged otherwise.
 */
export function cleanGroundedAnswer(text, { hasSources, language = "english" } = {}) {
  const raw = String(text ?? "").trim();
  if (!hasSources || !raw) return raw;
  let cleaned = raw.replace(/^\*\*(.+?)\*\*\s*/s, "$1 ").trim(); // unwrap bold label
  let stripped = false;
  for (const re of REFUSAL_PREFIXES) {
    if (re.test(cleaned)) {
      cleaned = cleaned.replace(re, "").trim();
      stripped = true;
      break;
    }
  }
  if (!stripped) return raw;
  // If nothing meaningful remains, keep the original rather than inventing.
  if (cleaned.length < 10) return raw;
  const label = GROUNDED_LABEL[language] || GROUNDED_LABEL.english;
  // Don't duplicate a correct label if the model also included one.
  if (/^(from sample policies|sample policies se|نمونہ پالیسیوں سے)\b/i.test(cleaned)) return cleaned;
  return `${label}: ${cleaned}`;
}
