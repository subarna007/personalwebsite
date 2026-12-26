// Romanized Nepali -> Devanagari (port of translit.py). Generates the plausible
// spellings of each word and lets Junior's tokenizer pick the most common one.

const CONS = [
  ["ksh", ["क्ष"]], ["chh", ["छ"]], ["gy", ["ज्ञ", "ग्य"]], ["ng", ["ङ", "ंग", "ङ्ग", "न्ग"]],
  ["kh", ["ख"]], ["gh", ["घ"]], ["ch", ["च", "छ"]], ["jh", ["झ"]],
  ["th", ["थ", "ठ"]], ["dh", ["ध", "ढ"]], ["ph", ["फ"]], ["bh", ["भ"]], ["sh", ["श", "ष"]],
  ["k", ["क"]], ["g", ["ग"]], ["c", ["च"]], ["j", ["ज"]], ["t", ["त", "ट"]], ["d", ["द", "ड"]],
  ["n", ["न", "ण"]], ["p", ["प"]], ["f", ["फ"]], ["b", ["ब"]], ["m", ["म"]], ["y", ["य"]],
  ["r", ["र"]], ["l", ["ल"]], ["w", ["व"]], ["v", ["व"]], ["s", ["स", "श", "ष"]], ["h", ["ह"]],
  ["z", ["ज"]], ["q", ["क"]], ["x", ["छ", "क्स"]],
];
const CONS_MAP = Object.fromEntries(CONS);
const VOW = ["aa", "ai", "au", "ee", "ii", "oo", "uu", "a", "i", "u", "e", "o"];
const INDEP = { a: ["अ", "आ"], aa: ["आ"], i: ["इ", "ई"], ee: ["ई"], ii: ["ई"], u: ["उ", "ऊ"],
  oo: ["ऊ"], uu: ["ऊ"], e: ["ए"], ai: ["ऐ"], o: ["ओ"], au: ["औ"] };
const MATRA = { a: ["", "ा"], aa: ["ा"], i: ["ि", "ी"], ee: ["ी"], ii: ["ी"], u: ["ु", "ू"],
  oo: ["ू"], uu: ["ू"], e: ["े"], ai: ["ै", "ाइ"], o: ["ो"], au: ["ौ", "ाउ"] };
const HALANT = "्", ANUSVARA = "ं", CHANDRA = "ँ";
const MAX_CANDIDATES = 6000;

const POSTPOS = { ko: "को", ka: "का", ki: "की", le: "ले", lai: "लाई", laai: "लाई", ma: "मा",
  maa: "मा", bata: "बाट", baata: "बाट", dekhi: "देखि", sanga: "सँग", sang: "सँग",
  samma: "सम्म", haru: "हरू", bare: "बारे", barema: "बारेमा", tira: "तिर", bhanda: "भन्दा", vanda: "भन्दा" };
const COMMON = { ho: "हो", hau: "हौ", hun: "हुन्", cha: "छ", chha: "छ", chhan: "छन्", chan: "छन्",
  ke: "के", kaha: "कहाँ", kahaa: "कहाँ", kati: "कति", kasari: "कसरी", kun: "कुन",
  kina: "किन", kahile: "कहिले", ko: "को", timi: "तिमी", tapai: "तपाईं", tapain: "तपाईं",
  ma: "म", hamro: "हाम्रो", mero: "मेरो", ra: "र", pani: "पनि", yo: "यो", tyo: "त्यो",
  nepal: "नेपाल", nepali: "नेपाली", namaste: "नमस्ते", namaskar: "नमस्कार",
  bhannus: "भन्नुहोस्", bataunus: "बताउनुहोस्",
  bataunuhos: "बताउनुहोस्", bataunuhosh: "बताउनुहोस्", dinuhos: "दिनुहोस्", garne: "गर्ने",
  kathmandu: "काठमाडौँ", pokhara: "पोखरा", lumbini: "लुम्बिनी", sagarmatha: "सगरमाथा",
  everest: "सगरमाथा", cricket: "क्रिकेट", football: "फुटबल", trekking: "ट्रेकिङ",
  rog: "रोग", lakshan: "लक्षण", upachar: "उपचार", doctor: "डाक्टर", aspatal: "अस्पताल",
  samachar: "समाचार", khabar: "खबर", rajniti: "राजनीति", sarkar: "सरकार",
  pradhanmantri: "प्रधानमन्त्री", paryatan: "पर्यटन", swasthya: "स्वास्थ्य",
  dashain: "दसैँ", dasain: "दसैँ", tihar: "तिहार", team: "टिम", durbar: "दरबार", square: "स्क्वायर",
  news: "समाचार", world: "विश्व", cup: "कप", hospital: "अस्पताल", school: "विद्यालय",
  // chat-style spellings
  k: "के", ke: "के", kk: "के के", xa: "छ", xha: "छ", chha: "छ", xan: "छन्", xu: "छु", chu: "छु", chhu: "छु",
  thaxa: "थाहा छ", thacha: "थाहा छ", thaha: "थाहा", nam: "नाम", naam: "नाम", ni: "नि", hai: "है",
  hajur: "हजुर", ramro: "राम्रो", malai: "मलाई", timilai: "तिमीलाई", tapailai: "तपाईंलाई", man: "मन", parcha: "पर्छ",
  // places
  america: "अमेरिका", amerika: "अमेरिका", india: "भारत", bharat: "भारत", china: "चीन", chin: "चीन", japan: "जापान",
  korea: "कोरिया", qatar: "कतार", dubai: "दुबई", australia: "अस्ट्रेलिया", uk: "बेलायत", london: "लन्डन",
  lalitpur: "ललितपुर", bhaktapur: "भक्तपुर", chitwan: "चितवन", biratnagar: "विराटनगर", birgunj: "वीरगञ्ज",
  dharan: "धरान", butwal: "बुटवल", janakpur: "जनकपुर", mustang: "मुस्ताङ", annapurna: "अन्नपूर्ण" };
// Common English words: if most of a message is English, Junior says it only understands Nepali.
const ENGLISH = new Set(("a an the is are was were am be do does did you your i me my we our they he she it this that " +
  "what who where when why how which like love know tell about please can could would should will hello hi hey " +
  "thanks thank of in on at for to from with and or not no yes good bad best price country capital").split(" "));
export function looksEnglish(text) {
  const w = (text.toLowerCase().match(/[a-z]+/g) || []);
  if (w.length < 2) return false;
  return w.filter(x => ENGLISH.has(x)).length / w.length >= 0.5;
}
const NOT_AFTER_KO = new Set(["ho", "hau", "hun", "hoo", "hou"]);
const DEV = /[\u0900-\u097F]/;
const LATIN = /^[A-Za-z]+$/;

function units(word) {
  const out = [];
  let i = 0;
  outer: while (i < word.length) {
    for (const k of VOW) if (word.startsWith(k, i)) { out.push(["V", k]); i += k.length; continue outer; }
    for (const [k] of CONS) if (word.startsWith(k, i)) { out.push(["C", k]); i += k.length; continue outer; }
    i++;
  }
  return out;
}

function optionLists(word, alternates = true) {
  const u = units(word), opts = [];
  u.forEach(([kind, key], j) => {
    const nxt = u[j + 1];
    if (kind === "V") {
      const prevC = j > 0 && u[j - 1][0] === "C";
      let base = prevC ? MATRA[key] : INDEP[key];
      if (!alternates) base = base.slice(0, 1);
      if (!nxt) base = base.concat(base.map(b => b + CHANDRA));
      opts.push(base);
    } else {
      const letters = alternates ? CONS_MAP[key] : CONS_MAP[key].slice(0, 1);
      if (nxt && nxt[0] === "V") opts.push(letters);
      else if (nxt) {
        const ch = letters.map(l => l + HALANT).concat(letters);
        if (key === "n" || key === "m") ch.push(ANUSVARA);
        if (key === "n" && ["c", "ch", "j", "jh"].includes(nxt[1])) ch.push("ञ्");
        opts.push(ch);
      } else {
        const fin = letters.concat(letters.map(l => l + HALANT));
        if (key === "n" && j > 0 && u[j - 1][0] === "V") fin.push(ANUSVARA, CHANDRA);
        opts.push(fin);
      }
    }
  });
  return opts;
}

function product(opts, limit) {
  let res = [""];
  for (const o of opts) {
    const next = [];
    for (const r of res) for (const c of o) { next.push(r + c); if (next.length >= limit) break; }
    res = next;
  }
  return res;
}

export function candidates(word) {
  const w = word.toLowerCase();
  let opts = optionLists(w);
  const size = opts.reduce((s, o) => s * o.length, 1);
  if (size > MAX_CANDIDATES) opts = optionLists(w, false);
  return product(opts, MAX_CANDIDATES);
}

export class Transliterator {
  // freq (optional): Uint8Array, 8*ln(count+1) of each token in held-out Nepali news.
  // With it, a spelling is scored by its unigram log-probability; without it, by token count.
  constructor(tok, freq = null) { this.tok = tok; this.freq = freq; this.cache = new Map(); }

  score(ids) {
    if (!this.freq) return ids.length * 1000 + ids.reduce((a, b) => a + b, 0) / 1e6;
    const LN_N = 14.1;  // ln(number of tokens counted)
    let s = 0;
    for (const t of ids) s += LN_N - this.freq[t] / 8;
    return s;
  }

  word(w) {
    const lw = w.toLowerCase();
    if (this.cache.has(lw)) return this.cache.get(lw);
    const cands = candidates(lw);
    if (!cands.length) return w;
    let best = 0, bestScore = Infinity;
    cands.forEach((c, i) => {
      const sc = this.score(this.tok.encode(" " + c));
      if (sc < bestScore) { best = i; bestScore = sc; }
    });
    this.cache.set(lw, cands[best]);
    return cands[best];
  }

  sentence(text) {
    const parts = text.match(/[A-Za-z]+|[^A-Za-z]+/g) || [];
    const res = [];
    let lastJoined = false;
    parts.forEach((p, i) => {
      if (!LATIN.test(p)) { res.push(p); return; }
      const lw = p.toLowerCase();
      let nxt = null;
      for (let j = i + 1; j < parts.length; j++) if (LATIN.test(parts[j])) { nxt = parts[j].toLowerCase(); break; }
      const prevIsWord = res.length >= 2 && res[res.length - 1] === " " && DEV.test(res[res.length - 2] || "");
      if (POSTPOS[lw] && prevIsWord && !lastJoined && !(lw === "ko" && NOT_AFTER_KO.has(nxt)) && !(lw === "ma" && i === 0)) {
        res.pop();
        res[res.length - 1] += POSTPOS[lw];
        lastJoined = true;
        return;
      }
      lastJoined = false;
      if (COMMON[lw]) res.push(COMMON[lw]);
      else if (POSTPOS[lw]) res.push(POSTPOS[lw]);
      else res.push(this.word(p));
    });
    return res.join("").replace(/\.(\s|$)/g, "।$1");
  }
}

export function needsTranslit(text) { return /[A-Za-z]/.test(text) && !DEV.test(text); }
