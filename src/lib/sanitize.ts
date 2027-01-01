/**
 * Strips ASCII control characters, collapses excessive whitespace,
 * and removes raw HTML angle brackets to prevent XSS/malformed titles.
 */
export function sanitizeText(value: string, maxLength = 200): string {
  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

const GREEK_TRANSLIT: Record<string, string> = {
  α: "a",
  ά: "a",
  β: "v",
  γ: "g",
  δ: "d",
  ε: "e",
  έ: "e",
  ζ: "z",
  η: "i",
  ή: "i",
  θ: "th",
  ι: "i",
  ί: "i",
  ϊ: "i",
  ΐ: "i",
  κ: "k",
  λ: "l",
  μ: "m",
  ν: "n",
  ξ: "x",
  ο: "o",
  ό: "o",
  π: "p",
  ρ: "r",
  σ: "s",
  ς: "s",
  τ: "t",
  υ: "y",
  ύ: "y",
  ϋ: "y",
  ΰ: "y",
  φ: "f",
  χ: "ch",
  ψ: "ps",
  ω: "o",
  ώ: "o",
};

/**
 * Generates a URL-safe Latin slug from a Greek or Latin comic series title.
 */
export function slugifyGreek(input: string): string {
  const lower = sanitizeText(input, 100).toLowerCase();
  let transliterated = "";
  for (const ch of lower) {
    transliterated += GREEK_TRANSLIT[ch] ?? ch;
  }

  return transliterated
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}
