// BM25 search over Nepali passages with light suffix stripping — a port of retrieval.py.
// Junior looks up the most relevant passages and reads them before answering.

const SUFFIXES = ["हरूलाई", "हरूको", "हरूका", "हरूमा", "हरूले", "हरूबाट", "हरूसँग", "हरू", "हरु",
  "द्वारा", "सँगै", "सँग", "बाट", "देखि", "सम्म", "लाई", "भन्दा", "बारे", "बारेमा", "तिर",
  "मा", "ले", "को", "का", "की", "माथि", "भित्र"];
// same order as Python's sorted(key=len, reverse=True) (stable sort keeps list order for equal lengths)
const SUF = SUFFIXES.map((s, i) => [s, i]).sort((a, b) => [...b[0]].length - [...a[0]].length || a[1] - b[1]).map(x => x[0]);
const STOP = new Set(`हो छ छन् थियो थिए र पनि के कति कहाँ कुन को कसरी किन कहिले यो त्यो यी ती भएको भएका गर्ने गरेको
गरेका गर्न गरी भने भन्ने तथा वा एक यस उक्त सो अनि त बारे बताउनुहोस् भन्नुहोस् दिनुहोस् जानकारी सम्बन्धी
छ? हो? म तिमी तपाईं मलाई हुन् हुन्छ हुने रहेको रहेका गर्छ गर्छन् लागि अनुसार`.split(/\s+/));
const WORD = /[\u0900-\u0963\u0966-\u097F\p{L}\p{N}_\p{M}]+/gu;
export const MIN_SCORE = 6.0;

function stem(w) {
  for (const s of SUF) if (w.endsWith(s) && w.length - s.length >= 2) return w.slice(0, w.length - s.length);
  return w;
}

export function terms(text) {
  const out = [];
  for (const w of (text.toLowerCase().normalize("NFC").match(WORD) || [])) {
    if (STOP.has(w)) continue;
    const s = stem(w);
    if (s && !STOP.has(s)) out.push(s);
  }
  return out;
}

export class BM25 {
  // indexTexts (optional): text to index for each passage, e.g. its example questions + the passage
  constructor(passages, k1 = 1.2, b = 0.75, indexTexts = null) {
    this.passages = passages; this.k1 = k1; this.b = b;
    this.index = new Map(); this.lens = [];
    (indexTexts || passages).forEach((p, i) => {
      const ts = terms(p); this.lens.push(ts.length);
      const tf = new Map();
      for (const t of ts) tf.set(t, (tf.get(t) || 0) + 1);
      for (const [t, c] of tf) { if (!this.index.has(t)) this.index.set(t, []); this.index.get(t).push([i, c]); }
    });
    this.n = passages.length;
    this.avg = this.lens.reduce((a, b) => a + b, 0) / Math.max(1, this.n);
    this.idf = new Map();
    for (const [t, v] of this.index) this.idf.set(t, Math.log(1 + (this.n - v.length + 0.5) / (v.length + 0.5)));
  }

  search(query, k = 3) {
    const scores = new Map();
    for (const t of new Set(terms(query))) {
      const post = this.index.get(t); if (!post) continue;
      const idf = this.idf.get(t);
      for (const [d, tf] of post) {
        const denom = tf + this.k1 * (1 - this.b + this.b * this.lens[d] / this.avg);
        scores.set(d, (scores.get(d) || 0) + idf * tf * (this.k1 + 1) / denom);
      }
    }
    return [...scores.entries()]
      .sort((a, b) => (Math.round(b[1] * 1e6) - Math.round(a[1] * 1e6)) || a[0] - b[0])
      .slice(0, k);
  }
}

export function formatPrompt(question, contexts) {
  if (!contexts.length) return question.trim();
  const ctx = contexts.map((c, i) => `[${i + 1}] ${c}`).join("\n");
  return `सन्दर्भ:\n${ctx}\n\nप्रश्न: ${question.trim()}`;
}
