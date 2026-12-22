// DermAssist in the browser: ONNX Runtime Web runs the ConvNeXt-Tiny model locally.
// The exported graph (src/export_onnx.py in the skin-lesion repository) returns
// flip-averaged probabilities, an L2-normalised embedding and a Grad-CAM map per class.
"use strict";

const MODEL_URL = "model/dermassist.onnx";
const SIZE = 384, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
const CLASSES = ["MEL", "NV", "BCC", "AKIEC", "BKL", "DF", "VASC"];
const MEL_THRESHOLD = 0.21653752028942108;
const REFER = new Set(["MEL", "BCC", "AKIEC"]);
const INFO = {
  MEL: { name: "Melanoma", cat: "malignant",
    summary: "A malignant tumour of melanocytes, the pigment-producing cells of the skin. It is the most dangerous common skin cancer because it can spread early, but it is highly curable when removed at a thin stage.",
    features: "atypical pigment network, irregular dots and globules, blue-white veil, regression structures, irregular streaks at the edge",
    mgmt: "Suspected melanoma is referred for excision biopsy and histopathology. Treatment and follow-up depend on tumour thickness and stage." },
  NV: { name: "Melanocytic nevus", cat: "benign",
    summary: "A common mole: a benign collection of melanocytes. Most adults have several, and the vast majority never become malignant.",
    features: "regular pigment network, symmetric colour and structure, uniform globules",
    mgmt: "Usually no treatment. Changing, symptomatic or atypical-looking moles are reviewed and sometimes removed for histology." },
  BCC: { name: "Basal cell carcinoma", cat: "malignant",
    summary: "The most common skin cancer. It grows slowly and very rarely spreads, but can destroy surrounding tissue if left untreated.",
    features: "arborizing (branching) vessels, blue-grey ovoid nests, leaf-like areas, ulceration, spoke-wheel structures",
    mgmt: "Confirmed by biopsy and usually treated by surgical excision; superficial types may be treated with topical therapy." },
  AKIEC: { name: "Actinic keratosis / intraepithelial carcinoma", cat: "pre-malignant",
    summary: "Rough, scaly sun-damage lesions (actinic keratosis) and Bowen's disease. They can progress to invasive squamous cell carcinoma.",
    features: "strawberry pattern (red pseudo-network), surface scale, glomerular vessels, rosettes",
    mgmt: "Treated with cryotherapy, topical creams or photodynamic therapy; thick or atypical lesions are biopsied." },
  BKL: { name: "Benign keratosis", cat: "benign",
    summary: "Seborrhoeic keratosis, solar lentigo and lichen-planus-like keratosis: harmless growths that become more common with age.",
    features: "milia-like cysts, comedo-like openings, sharp demarcation, fingerprint-like structures",
    mgmt: "No treatment is needed; removal is cosmetic or for irritation." },
  DF: { name: "Dermatofibroma", cat: "benign",
    summary: "A small, firm, harmless nodule of fibrous tissue, often on the legs and sometimes after a minor injury or insect bite.",
    features: "central white scar-like patch, delicate peripheral pigment network",
    mgmt: "Usually left alone; excision if symptomatic or the diagnosis is uncertain." },
  VASC: { name: "Vascular lesion", cat: "benign",
    summary: "Lesions of blood vessels such as cherry angiomas, angiokeratomas and pyogenic granulomas.",
    features: "red, purple or blue lacunae, well-defined borders, little or no pigment network",
    mgmt: "Usually benign and left alone; treated with laser or removal if they bleed or for cosmetic reasons." },
};

const $ = (id) => document.getElementById(id);
let session = null, gallery = null, current = null, camClass = 0, waiting = null, failed = false;

// ------------------------------------------------------------------ loading
async function fetchWithProgress(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const total = +res.headers.get("content-length") || 0;
  if (!res.body || !total) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader(), chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length; onProgress(got / total);
  }
  const out = new Uint8Array(got); let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

function f16(h) {                       // IEEE half -> float
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 0x1f, f = h & 0x3ff;
  if (e === 0) return s * Math.pow(2, -14) * (f / 1024);
  if (e === 31) return f ? NaN : s * Infinity;
  return s * Math.pow(2, e - 15) * (1 + f / 1024);
}

async function loadGallery() {
  const idx = await (await fetch("gallery/index.json")).json();
  const raw = new Uint16Array(await (await fetch("gallery/embeddings.f16")).arrayBuffer());
  const emb = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) emb[i] = f16(raw[i]);
  return { ...idx, emb };
}

async function init() {
  ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
  ort.env.wasm.numThreads = Math.min(4, navigator.hardwareConcurrency || 1);
  try {
    const bytes = await fetchWithProgress(MODEL_URL, (p) => { $("progress").style.width = `${Math.round(p * 100)}%`; });
    $("status").textContent = "Preparing the model…";
    session = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
    gallery = await loadGallery().catch(() => null);
    document.querySelector(".bar").classList.add("done");
    if (!current) $("status").textContent = "Ready. Choose an image.";
    if (waiting) { const f = waiting; waiting = null; analyse(f); }
  } catch (err) {
    failed = true;
    $("status").textContent = "The model could not be loaded in this browser. Try a recent Chrome, Edge, Firefox or Safari.";
    console.error(err);
  }
}

// ------------------------------------------------------------------ image handling
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This file could not be read as an image."));
    img.src = url;
  });
}

function qualityWarnings(img) {
  const w = [], side = Math.min(img.naturalWidth, img.naturalHeight);
  if (side < 100) return { fatal: "The image is smaller than 100 pixels on one side.", w };
  const s = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
  const cw = Math.round(img.naturalWidth * s), ch = Math.round(img.naturalHeight * s);
  const c = new OffscreenCanvas(cw, ch).getContext("2d");
  c.drawImage(img, 0, 0, cw, ch);
  const d = c.getImageData(0, 0, cw, ch).data, g = new Float32Array(cw * ch);
  let sum = 0;
  for (let i = 0; i < cw * ch; i++) { g[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]; sum += g[i]; }
  let m = 0, m2 = 0, n = 0;                      // variance of the Laplacian
  for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) {
    const i = y * cw + x, l = g[i - 1] + g[i + 1] + g[i - cw] + g[i + cw] - 4 * g[i];
    m += l; m2 += l * l; n++;
  }
  const lapVar = m2 / n - (m / n) ** 2, bright = sum / (cw * ch);
  if (lapVar < 20) w.push("The image looks blurry; the result may be unreliable.");
  if (bright < 40) w.push("The image is very dark.");
  else if (bright > 235) w.push("The image is very bright or overexposed.");
  return { fatal: null, w };
}

function toTensor(img) {
  const c = new OffscreenCanvas(SIZE, SIZE).getContext("2d");
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
  c.drawImage(img, 0, 0, SIZE, SIZE);                      // squash to 384x384, like Resize((384, 384))
  const px = c.getImageData(0, 0, SIZE, SIZE);
  const t = new Float32Array(3 * SIZE * SIZE), n = SIZE * SIZE;
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++) t[k * n + i] = (px.data[4 * i + k] / 255 - MEAN[k]) / STD[k];
  return { tensor: new ort.Tensor("float32", t, [1, 3, SIZE, SIZE]), pixels: px };
}

// ------------------------------------------------------------------ Grad-CAM drawing
function jet(v) {                                   // 0..1 -> [r,g,b]
  const r = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * v - 3)));
  const g = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * v - 2)));
  const b = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * v - 1)));
  return [r * 255, g * 255, b * 255];
}

function draw() {
  if (!current) return;
  const view = $("view"), ctx = view.getContext("2d");
  ctx.putImageData(current.pixels, 0, 0);
  if (!$("camOn").checked) return;
  const [, , h, w] = current.camDims, off = camClass * h * w, cam = current.cams.subarray(off, off + h * w);
  let lo = Infinity, hi = -Infinity;
  for (const v of cam) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const small = new OffscreenCanvas(w, h), sc = small.getContext("2d"), id = sc.createImageData(w, h);
  for (let i = 0; i < h * w; i++) { id.data[4 * i] = Math.round(255 * (cam[i] - lo) / (hi - lo + 1e-8)); id.data[4 * i + 3] = 255; }
  sc.putImageData(id, 0, 0);
  const big = new OffscreenCanvas(SIZE, SIZE), bc = big.getContext("2d");
  bc.imageSmoothingEnabled = true; bc.imageSmoothingQuality = "high";
  bc.drawImage(small, 0, 0, SIZE, SIZE);                     // smooth upsampling of the 12x12 map
  const up = bc.getImageData(0, 0, SIZE, SIZE).data, out = ctx.getImageData(0, 0, SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const v = up[4 * i] / 255, [r, g, b] = jet(v), a = 0.5;
    out.data[4 * i] = (1 - a) * out.data[4 * i] + a * r;
    out.data[4 * i + 1] = (1 - a) * out.data[4 * i + 1] + a * g;
    out.data[4 * i + 2] = (1 - a) * out.data[4 * i + 2] + a * b;
  }
  ctx.putImageData(out, 0, 0);
}

// ------------------------------------------------------------------ analysis
async function analyse(file) {
  let img;
  try { img = await loadImage(file); } catch (e) { $("status").textContent = e.message; return; }
  if (!session) {                              // show the picture now, analyse it once the model is here
    waiting = file;
    const v = $("view"); v.getContext("2d").drawImage(img, 0, 0, SIZE, SIZE);
    $("dropEmpty").hidden = true; v.hidden = false; $("drop").classList.add("has");
    if (!failed) $("status").textContent = "Got it. The result appears as soon as the model has loaded (about 56 MB, once).";
    return;
  }
  const q = qualityWarnings(img);
  if (q.fatal) { $("status").textContent = q.fatal; return; }
  $("status").textContent = "Analysing…";
  const { tensor, pixels } = toTensor(img);
  const t0 = performance.now();
  const out = await session.run({ image: tensor });
  const ms = Math.round(performance.now() - t0);
  const probs = Array.from(out.probs.data), emb = out.emb.data;
  current = { pixels, cams: out.cams.data, camDims: out.cams.dims };
  const order = probs.map((p, i) => i).sort((a, b) => probs[b] - probs[a]);
  camClass = order[0];

  $("dropEmpty").hidden = true; $("view").hidden = false; $("drop").classList.add("has");
  $("status").textContent = `Done in ${(ms / 1000).toFixed(1)} s, on your device. Choose another image to try again.`;
  $("result").hidden = false; $("more").hidden = false;

  const top = CLASSES[order[0]], info = INFO[top];
  $("topName").textContent = info.name;
  $("topCat").textContent = info.cat; $("topCat").className = `cat ${info.cat}`;

  const mel = probs[0], flagged = mel >= MEL_THRESHOLD, reasons = [];
  if (REFER.has(top)) reasons.push(`the most likely class, ${info.name.toLowerCase()}, is ${info.cat}`);
  if (flagged) reasons.push(`the melanoma probability (${(100 * mel).toFixed(1)}%) is above the screening threshold of ${(100 * MEL_THRESHOLD).toFixed(1)}%`);
  const tri = $("triage");
  tri.className = `triage ${reasons.length ? "refer" : "routine"}`;
  tri.innerHTML = reasons.length
    ? `<b>Would be flagged for specialist review</b> in the paper's triage rule: ${reasons.join("; ")}.`
    : `<b>Not flagged</b> by the paper's triage rule: no malignant class is most likely and the melanoma probability (${(100 * mel).toFixed(1)}%) is below the screening threshold.`;

  $("probs").innerHTML = order.map((i) =>
    `<li class="${CLASSES[i] === "MEL" ? "mel" : ""}"><span>${INFO[CLASSES[i]].name}</span><span class="pv">${(100 * probs[i]).toFixed(1)}%</span>` +
    `<span class="pb"><span style="width:${(100 * probs[i]).toFixed(1)}%"></span></span></li>`).join("");

  $("camBtns").innerHTML = order.slice(0, 3).map((i) =>
    `<button type="button" data-c="${i}" class="${i === camClass ? "on" : ""}">${CLASSES[i]}</button>`).join("");
  $("warns").innerHTML = q.w.map((s) => `<li>${s}</li>`).join("");

  $("infoName").textContent = `About: ${info.name}`;
  $("infoSummary").textContent = info.summary;
  $("infoFeatures").textContent = info.features;
  $("infoMgmt").textContent = info.mgmt;

  if (gallery) {
    const sims = new Float32Array(gallery.n);
    for (let j = 0; j < gallery.n; j++) {
      let s = 0; const o = j * gallery.dim;
      for (let k = 0; k < gallery.dim; k++) s += gallery.emb[o + k] * emb[k];
      sims[j] = s;
    }
    const best = Array.from(sims.keys()).sort((a, b) => sims[b] - sims[a]).slice(0, 6);
    $("similar").innerHTML = best.map((j) =>
      `<figure><img src="gallery/thumbs/${gallery.images[j]}.jpg" alt="${INFO[CLASSES[gallery.labels[j]]].name}" loading="lazy">` +
      `<figcaption><b>${INFO[CLASSES[gallery.labels[j]]].name}</b><br>similarity ${sims[j].toFixed(2)}</figcaption></figure>`).join("");
  }
  draw();
}

// ------------------------------------------------------------------ events
const drop = $("drop"), input = $("file");
$("samples").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#samples button").forEach((x) => x.classList.toggle("on", x === b));
  try { analyse(await (await fetch(b.dataset.src)).blob()); } catch { $("status").textContent = "That sample could not be loaded."; }
});
drop.addEventListener("click", () => input.click());
drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
input.addEventListener("change", () => { if (input.files[0]) analyse(input.files[0]); input.value = ""; });
["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", (e) => { const f = e.dataTransfer.files[0]; if (f) analyse(f); });
$("camBtns").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  camClass = +b.dataset.c;
  document.querySelectorAll("#camBtns button").forEach((x) => x.classList.toggle("on", x === b));
  draw();
});
$("camOn").addEventListener("change", draw);
init();
