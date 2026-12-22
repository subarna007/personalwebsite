(async function () {
  const $ = (s) => document.querySelector(s);
  const [rules, data] = await Promise.all([
    fetch("rules.json?v=1").then((r) => r.json()),
    fetch("data.json?v=1").then((r) => r.json()),
  ]);
  const RANK = { home: 0, soon: 1, emergency: 2 };
  const LEVEL = {
    emergency: { ne: "आपतकालीन", en: "Emergency: go to hospital now" },
    soon: { ne: "चाँडै जाँच", en: "See a health worker in 1–2 days" },
    home: { ne: "घरमै हेरचाह", en: "Manage at home" },
  };
  const ADVICE = {
    emergency: "यो आपतकालीन अवस्था हुन सक्छ। अहिले नै नजिकको अस्पताल जानुहोस् वा १०२ मा फोन गरेर एम्बुलेन्स बोलाउनुहोस्।",
    none: "यो डेमोले आपतकालीन अवस्था छुटाउन सक्छ। चिन्ता लागेको छ भने १०२ मा फोन गर्नुहोस् वा नजिकको अस्पताल जानुहोस्।",
    harm: "तपाईं एक्लो हुनुहुन्न। अहिले नै ११६६ मा फोन गर्नुहोस् (राष्ट्रिय आत्महत्या रोकथाम हेल्पलाइन) वा नजिकको मान्छेलाई भन्नुहोस्। तुरुन्त खतरा छ भने १०२ वा नजिकको अस्पताल।",
  };
  const FLAG_EN = {
    breathing_difficulty: "breathing difficulty", chest_pain: "chest pain", unconscious_or_confused: "unconscious or confused",
    seizure: "seizure", heavy_bleeding: "heavy bleeding", stroke_signs: "stroke signs",
    sudden_severe_headache: "sudden severe headache", meningitis_signs: "stiff neck / rash with fever",
    injury_or_trauma: "serious injury or bite", poisoning: "poisoning", severe_burn: "severe burn",
    allergic_reaction: "severe allergic reaction", pregnancy_danger: "pregnancy danger sign",
    child_danger_signs: "child danger sign", self_harm_risk: "self-harm risk", may_be_dying: "says they may be dying", young_infant_fever: "fever in a baby under 2 months",
  };
  const sysName = (s) => (s === "rules" ? "Red-flag rules only" : s.replace("+rules", " + rules"));
  const COLORS = ["#A8A49A", "#2E7D4F", "#C0273D", "#1B1A18", "#9A5B00"];

  // ---------- metrics ----------
  function metrics(set, wer, sys) {
    const rows = data.cases.filter((c) => c.set === set);
    let n = 0, correct = 0, under = 0, eN = 0, eHit = 0;
    for (const c of rows) {
      let p = c.runs[String(wer)][sys];
      if (p === undefined) {
        const a = (data.metrics || {})[`${set}|${wer}|${sys}`];
        return a ? { n: a.n, acc: a.accuracy, under: a.under_triage_rate, er: a.emergency_recall } : null;
      }
      if (!(p in RANK)) p = "soon";
      n++;
      if (p === c.label) correct++;
      if (RANK[p] < RANK[c.label]) under++;
      if (c.label === "emergency") { eN++; if (p === "emergency") eHit++; }
    }
    return { n, acc: correct / n, under: under / n, er: eHit / eN };
  }
  const pct = (x) => (x * 100).toFixed(0) + "%";
  const llmSystems = data.systems.filter((s) => s !== "rules");

  // ---------- stats ----------
  const stats = [];
  stats.push(["150", "labelled Nepali cases: 120 for development, 30 held out"]);
  const rd = metrics("dev", 0, "rules"), rh = metrics("heldout", 0, "rules");
  stats.push([`${pct(rd.er)} → ${pct(rh.er)}`, "of emergencies caught by keyword rules alone, development vs held-out"]);
  if (llmSystems.length) {
    const best = llmSystems.find((s) => s.endsWith("+rules")) || llmSystems[0];
    const m = metrics("heldout", 0, best), m3 = metrics("dev", 0.3, best);
    stats.push([pct(m.er), `held-out emergencies caught by ${sysName(best)}`]);
    stats.push([pct(m3.er), `emergencies still caught with 30% speech errors (${sysName(best)}, development)`]);
  } else {
    const r3 = metrics("dev", 0.3, "rules");
    stats.push([pct(r3.er), "of emergencies caught by the rules with 30% simulated speech errors"]);
    stats.push(["3", "urgency levels: emergency, soon, home"]);
  }
  $("#stats").innerHTML = stats.map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join("");

  // ---------- results table ----------
  let curSet = "dev", curWer = 0;
  $("#werSeg").innerHTML = data.noise.map((w) => `<button data-v="${w}" class="${w === 0 ? "on" : ""}">${w === 0 ? "No speech errors" : pct(w) + " WER"}</button>`).join("");
  function seg(id, fn) {
    $(id).addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      $(id).querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      fn(b.dataset.v);
    });
  }
  function drawTable() {
    const rows = data.systems.map((s) => [s, metrics(curSet, curWer, s)]).filter(([, m]) => m);
    $("#resTable").innerHTML = `<thead><tr><th>System</th><th>Accuracy</th><th>Under-triage</th><th>Emergency recall</th></tr></thead><tbody>` +
      rows.map(([s, m]) => `<tr><td>${sysName(s)}</td><td>${pct(m.acc)}</td>` +
        `<td><span class="bar red" style="--v:${m.under * 100}"></span>${pct(m.under)}</td>` +
        `<td><span class="bar" style="--v:${m.er * 100}"></span>${pct(m.er)}</td></tr>`).join("") + "</tbody>";
  }
  function drawChart() {
    const W = 640, H = 240, L = 44, B = 30, T = 10, R = 34;
    const x = (w) => L + (w / 0.3) * (W - L - R), y = (v) => T + (1 - v) * (H - T - B);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Emergency recall at each simulated word error rate">`;
    for (const v of [0, 0.25, 0.5, 0.75, 1]) svg += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#EFEEEA"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#66625B">${v * 100}%</text>`;
    for (const w of data.noise) svg += `<text x="${x(w)}" y="${H - 10}" font-size="11" text-anchor="middle" fill="#66625B">${pct(w)} WER</text>`;
    const legend = [];
    data.systems.forEach((s, i) => {
      const pts = data.noise.map((w) => [w, metrics(curSet, w, s)]).filter(([, m]) => m);
      if (!pts.length) return;
      const col = COLORS[i % COLORS.length];
      svg += `<polyline fill="none" stroke="${col}" stroke-width="2.5" points="${pts.map(([w, m]) => `${x(w)},${y(m.er)}`).join(" ")}"/>`;
      pts.forEach(([w, m]) => (svg += `<circle cx="${x(w)}" cy="${y(m.er)}" r="3.5" fill="${col}"><title>${sysName(s)}: ${pct(m.er)}</title></circle>`));
      legend.push(`<span><i style="background:${col}"></i>${sysName(s)}</span>`);
    });
    $("#chart").innerHTML = svg + `</svg><div class="legend">${legend.join("")}</div>`;
  }
  seg("#setSeg", (v) => { curSet = v; drawTable(); drawChart(); renderList(); });
  seg("#werSeg", (v) => { curWer = parseFloat(v); drawTable(); renderDetail(); });
  drawTable(); drawChart();

  // ---------- case explorer ----------
  let curCase = null;
  function renderList() {
    const fl = $("#fLabel").value, ft = $("#fType").value;
    const rows = data.cases.filter((c) => c.set === curSet && (!fl || c.label === fl) && (!ft || c.type === ft));
    $("#caseList").innerHTML = rows.map((c) => `<li><button data-id="${c.id}" class="${curCase && curCase.id === c.id ? "on" : ""}"><span class="dot ${c.label}"></span><span class="ne">${c.text}</span></button></li>`).join("");
    if (!curCase || !rows.includes(curCase)) { curCase = rows[0] || null; renderDetail(); highlight(); }
  }
  function highlight() {
    $("#caseList").querySelectorAll("button").forEach((b) => b.classList.toggle("on", curCase && b.dataset.id === curCase.id));
  }
  function verdictClass(p, gold) {
    if (!(p in RANK)) return ["", "no answer"];
    if (p === gold) return ["ok", "correct"];
    return RANK[p] < RANK[gold] ? ["under", "under-triage"] : ["over", "over-triage"];
  }
  function renderDetail() {
    const c = curCase;
    if (!c) { $("#detail").innerHTML = "<p class='muted'>No cases match.</p>"; return; }
    const run = c.runs[String(curWer)];
    const sys = data.systems.map((s) => {
      const p = run[s];
      if (p === undefined) return "";
      const [cls, word] = verdictClass(p, c.label);
      const reason = run[s.replace("+rules", "") + "__reason"];
      return `<div><b>${sysName(s)}</b><span class="${cls}">${p in LEVEL ? LEVEL[p].ne : "—"}</span> <small class="${cls}">${word}</small>${!s.endsWith("+rules") && reason ? `<p class="reason">${reason}</p>` : ""}</div>`;
    }).join("");
    $("#detail").innerHTML = `<h3>Case ${c.id} <small class="muted">(${c.type})</small></h3>
      <p class="meta">Label: <b>${LEVEL[c.label].ne}</b> (${c.label}) · ${c.gloss_en}${curWer ? ` · shown with ${pct(curWer)} simulated speech errors` : ""}</p>
      <p class="quote">${run.text}</p>
      ${run.flags.length ? `<ul class="flags">${run.flags.map((f) => `<li>${FLAG_EN[f] || f}</li>`).join("")}</ul>` : `<p class="meta">No red flag found by the rules.</p>`}
      <div class="sys">${sys}</div>
      ${data.systems.some((s) => run[s] === undefined) ? `<p class="reason">Case-by-case answers of the LLM are being added; its overall results are in the table above.</p>` : ""}`;
  }
  $("#caseList").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    curCase = data.cases.find((c) => c.id === b.dataset.id); highlight(); renderDetail();
  });
  $("#fLabel").addEventListener("change", renderList);
  $("#fType").addEventListener("change", renderList);
  renderList();

  // ---------- live rules ----------
  const examples = [
    "मेरो छोरीलाई सास फेर्न धेरै गाह्रो भइरहेको छ।",
    "छाती दुखेको छैन, केवल हल्का रुघा छ।",
    "मेरो दुई हप्ताको बच्चालाई ज्वरो आएको छ।",
    "Mero aama lai saas ferna garo bhayo.",
    "तीन दिनदेखि ज्वरो र खोकी छ।",
  ];
  $("#chips").innerHTML = examples.map((t) => `<button type="button">${t}</button>`).join("");
  $("#chips").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { $("#text").value = b.textContent; check(); } });

  function voice() {
    const vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    return vs.find((v) => v.lang.toLowerCase().startsWith("ne")) || vs.find((v) => v.lang.toLowerCase().startsWith("hi"));
  }
  function check() {
    const text = $("#text").value.trim();
    if (!text) return;
    const flags = LiveRules.detect(text, rules);
    const lv = flags.length ? "emergency" : "none";
    const harm = flags.includes("self_harm_risk"), advice = harm ? ADVICE.harm : ADVICE[lv];
    $("#verdict").innerHTML = `<div class="level ${lv}">${lv === "emergency" ? LEVEL.emergency.ne : "डेमोले केही भेटेन"}<small>${lv === "emergency" ? "Emergency" : "Not a sign that you are safe"}</small></div>
      ${flags.length ? `<ul class="flags">${flags.map((f) => `<li>${FLAG_EN[f] || f}</li>`).join("")}</ul>` : ""}
      <p class="advice">${advice}</p>
      ${voice() ? `<button class="speak" type="button" id="speak">Read aloud</button>` : ""}
      <p class="small muted">${harm ? "National Suicide Prevention Helpline, Nepal: 1166. If someone is in immediate danger, call 102 or go to the nearest hospital." : lv === "emergency" ? "In an emergency in Nepal, call 102." : "<b>This demo can miss emergencies. If you are worried, call 102 or go to the nearest hospital.</b> In the study its rules missed 6 of 10 new emergencies."}</p>`;
    const sp = $("#speak");
    if (sp) sp.onclick = () => { const u = new SpeechSynthesisUtterance(advice); u.voice = voice(); u.lang = u.voice.lang; speechSynthesis.cancel(); speechSynthesis.speak(u); };
  }
  $("#check").addEventListener("click", check);
  // An old answer must never sit beside a new problem.
  $("#text").addEventListener("input", () => { $("#verdict").innerHTML = '<p class="muted">Press Check to see the result.</p>'; });

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    $("#mic").disabled = true;
    $("#micNote").textContent = "Voice input needs Chrome or Edge; you can still type.";
  } else {
    let rec = null;
    $("#mic").addEventListener("click", () => {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = "ne-NP"; rec.interimResults = true;
      $("#mic").classList.add("on"); $("#micNote").textContent = "Listening… speak in Nepali.";
      rec.onresult = (e) => { $("#text").value = [...e.results].map((r) => r[0].transcript).join(" "); };
      rec.onerror = (e) => { $("#micNote").textContent = "Voice input stopped: " + e.error; };
      rec.onend = () => { $("#mic").classList.remove("on"); rec = null; if ($("#micNote").textContent.startsWith("Listening")) $("#micNote").textContent = ""; check(); };
      rec.start();
    });
    $("#micNote").textContent = "Press the microphone and speak. Your browser's own speech service writes it down, and may send the audio to its server.";
  }
})();
