// Byte-level BPE tokenizer for Junior — a JavaScript port of the Hugging Face
// `tokenizers` setup used in training (NFC -> regex split -> ByteLevel -> BPE).
// Must produce exactly the same ids as Python; checked by test_tokenizer.mjs.

const SPLIT_RE = /( ?[\p{L}\p{M}]+| ?\p{N}| ?[^\s\p{L}\p{M}\p{N}]+|\s+)/gu;

function bytesToUnicode() {
  const bs = [];
  for (let i = 33; i <= 126; i++) bs.push(i);
  for (let i = 161; i <= 172; i++) bs.push(i);
  for (let i = 174; i <= 255; i++) bs.push(i);
  const cs = bs.slice();
  let n = 0;
  for (let b = 0; b < 256; b++) {
    if (!bs.includes(b)) { bs.push(b); cs.push(256 + n); n++; }
  }
  const enc = {}, dec = {};
  bs.forEach((b, i) => { enc[b] = String.fromCharCode(cs[i]); dec[String.fromCharCode(cs[i])] = b; });
  return { enc, dec };
}

export class Tokenizer {
  constructor(json) {
    const m = json.model;
    this.vocab = m.vocab;                       // token string -> id
    this.inv = [];
    for (const [t, id] of Object.entries(this.vocab)) this.inv[id] = t;
    for (const a of json.added_tokens || []) { this.vocab[a.content] = a.id; this.inv[a.id] = a.content; }
    this.ranks = new Map();
    m.merges.forEach((mg, i) => {
      const pair = Array.isArray(mg) ? mg : mg.split(" ");
      this.ranks.set(pair[0] + "\u0000" + pair[1], i);
    });
    const { enc, dec } = bytesToUnicode();
    this.byteEnc = enc; this.byteDec = dec;
    this.utf8 = new TextEncoder();
    this.cache = new Map();
  }

  id(token) { return this.vocab[token]; }

  bpe(word) {
    const hit = this.cache.get(word);
    if (hit) return hit;
    let parts = Array.from(word);
    while (parts.length > 1) {
      let best = -1, bestRank = Infinity;
      for (let i = 0; i < parts.length - 1; i++) {
        const r = this.ranks.get(parts[i] + "\u0000" + parts[i + 1]);
        if (r !== undefined && r < bestRank) { bestRank = r; best = i; }
      }
      if (best < 0) break;
      parts = parts.slice(0, best).concat([parts[best] + parts[best + 1]], parts.slice(best + 2));
    }
    const ids = parts.map(p => this.vocab[p]);
    if (this.cache.size < 50000) this.cache.set(word, ids);
    return ids;
  }

  encode(text) {
    text = text.normalize("NFC");
    const ids = [];
    for (const piece of text.match(SPLIT_RE) || []) {
      let mapped = "";
      for (const b of this.utf8.encode(piece)) mapped += this.byteEnc[b];
      for (const id of this.bpe(mapped)) ids.push(id);
    }
    return ids;
  }

  decode(ids) {
    const bytes = [];
    for (const id of ids) {
      const t = this.inv[id];
      if (t === undefined || t.startsWith("<|")) continue;
      for (const ch of t) { const b = this.byteDec[ch]; if (b !== undefined) bytes.push(b); }
    }
    return new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes));
  }
}
