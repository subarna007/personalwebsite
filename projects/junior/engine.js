// Junior generation engine — shared by the browser worker and the Node test.
// `ort` is onnxruntime (web or node); the model has a KV cache, so each new token
// costs one small forward pass.

export const HEALTH_NOTE = "\n\nध्यान दिनुहोस्: यो सामान्य जानकारी मात्र हो। रोगको पहिचान र उपचारका लागि " +
  "नजिकको स्वास्थ्य संस्था वा डाक्टरसँग सम्पर्क गर्नुहोस्।";
const HEALTH_WORDS = ["रोग", "स्वास्थ्य", "लक्षण", "उपचार", "औषधि", "ज्वरो", "दुख", "बिरामी", "डाक्टर",
  "संक्रमण", "डेंगु", "हैजा", "टाइफाइड", "क्षयरोग", "मलेरिया", "मधुमेह", "प्रेसर", "छाला", "लुतो", "दाद", "जन्डिस"];

// The weights were fine-tuned with the working name HimalGPT; the product is called Junior.
export function brand(text) {
  return text.replace(/हिमालजीपीटी\s*\(HimalGPT\)/g, "जुनियर (Junior)")
    .replace(/हिमालजीपीटी/g, "जुनियर").replace(/HimalGPT/g, "Junior")
    .replace(/जुनियर\s*\(\s*J[a-z]*\s*\)/g, "जुनियर (Junior)");  // the model sometimes misspells the English name
}

export function healthNote(question, text) {
  if (HEALTH_WORDS.some(w => question.includes(w)) && !text.slice(-120).includes("डाक्टर")) return text + HEALTH_NOTE;
  return text;
}

function sample(logits, recent, opt, rand) {
  const V = logits.length;
  const l = Float32Array.from(logits);
  if (opt.repetitionPenalty !== 1) for (const t of recent) l[t] = l[t] > 0 ? l[t] / opt.repetitionPenalty : l[t] * opt.repetitionPenalty;
  if (opt.temperature <= 0) { let b = 0; for (let i = 1; i < V; i++) if (l[i] > l[b]) b = i; return b; }
  // top-k
  const idx = Array.from({ length: V }, (_, i) => i).sort((a, b) => l[b] - l[a]).slice(0, opt.topK);
  let mx = l[idx[0]];
  let probs = idx.map(i => Math.exp((l[i] - mx) / opt.temperature));
  let s = probs.reduce((a, b) => a + b, 0);
  probs = probs.map(p => p / s);
  // top-p (nucleus)
  let cum = 0, cut = probs.length;
  for (let i = 0; i < probs.length; i++) { if (cum > opt.topP) { cut = i; break; } cum += probs[i]; }
  probs = probs.slice(0, cut); s = probs.reduce((a, b) => a + b, 0);
  let r = rand() * s;
  for (let i = 0; i < probs.length; i++) { r -= probs[i]; if (r <= 0) return idx[i]; }
  return idx[probs.length - 1];
}

export class Engine {
  constructor(ort, session, tok, meta) {
    this.ort = ort; this.session = session; this.tok = tok; this.meta = meta;
    this.U = tok.id("<|user|>"); this.A = tok.id("<|assistant|>"); this.E = tok.id("<|endoftext|>");
  }

  async step(ids, pk, pv) {
    const { ort, meta } = this;
    const P = pk ? pk.dims[3] : 0;
    const empty = () => new ort.Tensor("float32", new Float32Array(0), [meta.n_layer, 1, meta.n_head, 0, meta.head_dim]);
    const feeds = {
      input_ids: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
      past_k: pk || empty(), past_v: pv || empty(),
    };
    const out = await this.session.run(feeds);
    return { logits: out.logits.data, pk: out.present_k, pv: out.present_v, P: P + ids.length };
  }

  // Streams text through onToken(textSoFar); returns the final answer.
  async reply(question, onToken, opt = {}) {
    opt = { maxNewTokens: 220, temperature: 0.6, topK: 50, topP: 0.9, repetitionPenalty: 1.15,
      rand: Math.random, shouldStop: () => false, ...opt };
    const B = this.meta.block_size;
    opt.maxNewTokens = Math.min(opt.maxNewTokens, Math.floor(B / 2));
    let body = this.tok.encode(question.trim());
    body = body.slice(Math.max(0, body.length - (B - opt.maxNewTokens - 2)));  // keep the end if very long
    const prompt = [this.U, ...body, this.A];
    let { logits, pk, pv, P } = await this.step(prompt, null, null);
    const ctx = prompt.slice(), gen = [];
    for (let i = 0; i < opt.maxNewTokens && P < this.meta.block_size; i++) {
      const recent = new Set(ctx.slice(-256));
      const next = sample(logits, recent, opt, opt.rand);
      if (next === this.E || next === this.U) break;
      gen.push(next); ctx.push(next);
      if (onToken) onToken(brand(this.tok.decode(gen)));
      if (opt.shouldStop()) break;
      ({ logits, pk, pv, P } = await this.step([next], pk, pv));
    }
    return healthNote(opt.healthFor || question, brand(this.tok.decode(gen)).trim());
  }
}
