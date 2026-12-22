// JavaScript port of triage/redflags.py (nepali-voice-triage).
// The patterns themselves are loaded from rules.json, exported from Python,
// so both implementations use exactly the same rules.
(function (global) {
  const DIGITS = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };
  const CLAUSE_SPLIT = /[।॥.?!,;\n]+|\s+तर\s+|\s+but\s+/;
  const INFANT = /(\d+|[^\s\d]+)\s*(दिन|हप्ता|महिना)(को|का)\s*(बच्चा|शिशु|छोरा|छोरी|नानी)/g;

  function normalize(text) {
    return text.replace(/[०-९]/g, (d) => DIGITS[d]).toLowerCase().replace(/\s+/g, " ").trim();
  }

  function clauseMatches(clause, alt, negations) {
    let end = 0;
    for (const stem of alt.stems) {
      const idx = clause.indexOf(stem);
      if (idx < 0) return false;
      end = Math.max(end, idx + stem.length);
    }
    if (alt.neg_ok) return true;
    const tail = clause.slice(end);
    return !negations.some((n) => tail.includes(n));
  }

  function youngInfantWithFever(text, numberWords) {
    if (!text.includes("ज्वरो") && !text.includes("fever") && !text.includes("jwaro")) return false;
    for (const m of text.matchAll(INFANT)) {
      const raw = m[1], unit = m[2];
      const num = /^\d+$/.test(raw) ? parseInt(raw, 10) : numberWords[raw];
      if (num === undefined) continue;
      if (unit === "दिन" || unit === "हप्ता" || (unit === "महिना" && num < 2)) return true;
    }
    return false;
  }

  function detect(text, rules) {
    const norm = normalize(text);
    const clauses = norm.split(CLAUSE_SPLIT).map((c) => c.trim()).filter(Boolean);
    const found = new Set();
    for (const [name, alts] of Object.entries(rules.flags)) {
      for (const alt of alts) {
        const scopes = alt.whole_text ? [norm] : clauses;
        if (scopes.some((c) => clauseMatches(c, alt, rules.negations))) { found.add(name); break; }
      }
    }
    if (youngInfantWithFever(norm, rules.number_words)) found.add("young_infant_fever");
    return [...found].sort();
  }

  global.RedFlags = { detect, normalize };
  if (typeof module !== "undefined") module.exports = global.RedFlags;
})(typeof window !== "undefined" ? window : globalThis);
