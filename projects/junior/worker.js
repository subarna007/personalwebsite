// Runs Junior off the main thread so the page stays smooth while it thinks.
import * as ort from "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.wasm.min.mjs";
import { Tokenizer } from "./tokenizer.js";
import { Transliterator, needsTranslit, looksEnglish } from "./translit.js";
import { Engine } from "./engine.js";
import { BM25, MIN_SCORE } from "./retrieval.js";

ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

let CACHE = "junior-model-v1";
let engine = null, translit = null, search = null, stopFlag = false;

async function fetchCached(url, onBytes) {
  let cache = null;
  try { cache = await caches.open(CACHE); const hit = await cache.match(url); if (hit) { const b = await hit.arrayBuffer(); onBytes(b.byteLength); return b; } } catch (e) { cache = null; }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed: ${url} (${res.status})`);
  const reader = res.body.getReader(), chunks = [];
  let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onBytes(value.length); }
  const buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
  try { if (cache) await cache.put(url, new Response(buf)); } catch (e) { /* storage full or blocked: fine */ }
  return buf.buffer;
}

async function load() {
  const meta = await (await fetch("model/model.json")).json();
  CACHE = "junior-model-" + (meta.version || "v1");
  try { for (const k of await caches.keys()) if (k.startsWith("junior-model-") && k !== CACHE) await caches.delete(k); } catch (e) { /* no cache api */ }
  const tok = new Tokenizer(await (await fetch("tokenizer.json")).json());
  let loaded = 0;
  const report = n => { loaded += n; postMessage({ type: "progress", loaded, total: meta.bytes }); };
  const parts = [];
  for (let i = 0; i < meta.parts; i++) parts.push(new Uint8Array(await fetchCached(`model/junior_int8.part${i}`, report)));
  const all = new Uint8Array(meta.bytes); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  postMessage({ type: "status", text: "starting" });
  const session = await ort.InferenceSession.create(all, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
  engine = new Engine(ort, session, tok, meta);
  let freq = null;
  try { freq = new Uint8Array(await (await fetch("token_freq.bin")).arrayBuffer()); } catch (e) { /* optional */ }
  translit = new Transliterator(tok, freq);
  if (meta.retrieval) {  // v2 reads retrieved passages before answering
    try {
      const c = await (await fetch(meta.retrieval)).json();
      search = { bm: new BM25(c.passages, 1.2, 0.75, c.index), nKb: c.n_kb };
    } catch (e) { search = null; }
  }
  await engine.reply("नमस्ते", null, { maxNewTokens: 1 }); // warm-up
  postMessage({ type: "ready" });
}

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "stop") { stopFlag = true; return; }
  if (m.type !== "ask") return;
  stopFlag = false;
  try {
    let q = m.text, converted = null;
    if (needsTranslit(q) && looksEnglish(q)) {
      const msg = "माफ गर्नुहोस्, म नेपाली मात्र बुझ्छु। कृपया नेपालीमा वा रोमनमा (जस्तै: nepal ko rajdhani kaha ho?) सोध्नुहोस्।\n\nSorry, I only understand Nepali. Please ask in Nepali or romanized Nepali.";
      postMessage({ type: "start", id: m.id, converted: null });
      postMessage({ type: "done", id: m.id, text: msg, tps: 0 });
      return;
    }
    if (needsTranslit(q)) { q = translit.sentence(q); converted = q; }
    let prompt = q, sources = [];
    if (search) {
      const hits = search.bm.search(q, 3);
      if (hits.length && hits[0][1] >= MIN_SCORE) {
        sources = hits.filter(([, s]) => s >= MIN_SCORE * 0.5)
          .map(([d]) => ({ text: search.bm.passages[d], kind: d < search.nKb ? "fact" : "news" }));
      }
      // v2 answers from what it learned; the passages are shown as related reading, not fed to the model
      // (a 110M model reads passages less reliably than it recalls facts: see the paper)
    }
    postMessage({ type: "start", id: m.id, converted, sources });
    const t0 = performance.now(); let n = 0;
    const answer = await engine.reply(prompt, (text) => { n++; postMessage({ type: "token", id: m.id, text }); },
      { shouldStop: () => stopFlag, healthFor: q });
    postMessage({ type: "done", id: m.id, text: answer, tps: n / ((performance.now() - t0) / 1000) });
  } catch (err) {
    postMessage({ type: "error", id: m.id, text: String(err && err.message || err) });
  }
};

load().catch(err => postMessage({ type: "fatal", text: String(err && err.message || err) }));
