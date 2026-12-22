// Extra phrases for the live box only. rules.json is the frozen rule set scored in the paper,
// and the results and cases on this page still use it alone. These were added after the study.
(function (global) {
  const any = (...alts) => alts.map((a) => ({ stems: [].concat(a), neg_ok: false, whole_text: false }));
  const always = (...alts) => alts.map((a) => ({ stems: [].concat(a), neg_ok: true, whole_text: false }));
  const EXTRA = {
    breathing_difficulty: [
      ...any(["सास", "अप्ठ्यारो"], ["सास", "फुल"], ["सास", "अड्कि"], ["सास", "थुनि"], ["dam", "fulyo"], ["saas", "fulyo"], "trouble breathing", "hard to breathe", "breathless"),
      ...always(["सास", "फेर्न", "सक"], ["सास", "आएको छैन"], ["saas", "sak"], "cannot breathe", "cant breathe", "not breathing"),
    ],
    chest_pain: any("हार्ट अट्याक", "हार्टअट्याक", "हार्ट अटैक", "हर्ट अट्याक", "हृदयघात", "हृदयाघात", ["मुटु", "दुख"], ["छाती", "भारी"], "heart attack", "heart attak", "hridayaghat", ["mutu", "dukh"], ["chest", "hurt"], ["chest", "tight"]),
    unconscious_or_confused: any("मुर्छा", "मूर्छा", ["होस", "गुम"], ["होस", "हरा"], "fainted", "passed out", "murchha"),
    heavy_bleeding: [
      ...any(["रगत", "बगि"], ["रगत", "बग्"], ["रगत", "बगे"], ["रगत", "आइ"], ["रगत", "आउ"], ["रगत", "आएको"], ["रगत", "आयो"], ["रगत", "निस्क"], "रक्तस्राव", "रक्तश्राव", "bleeding", ["ragat", "bag"], ["ragat", "aa"], ["ragat", "dherai"]),
      ...always(["रगत", "रोकिएको छैन"], ["रगत", "रोकिएन"], ["रगत", "थामिएन"]),
    ],
    stroke_signs: any("पक्षाघात", "प्यारालाइसिस", "paralysis", "stroke"),
    seizure: any("छारेरोग", "मिर्गी"),
    may_be_dying: any(["मर्छु", "जस्तो"], ["मर्छ", "जस्तो"], ["मर्न", "लाग्यो"], ["मर्न", "लागें"], ["मर्न", "लागेको"], ["मर्न", "आँट"], ["मर्ने", "जस्तो"], ["मरिन्छ", "जस्तो"], ["marchhu", "jasto"], ["marchu", "jasto"], "going to die", "feel like dying", "feel like i am dying", "i am dying"),
    self_harm_risk: any(["मर्न", "मन"], ["मर्न", "चाहन्छु"], "want to die", "kill myself", "suicide", ["marna", "man"]),
  };
  // One spelling for sounds that people write several ways.
  const respell = (t) => t.replace(/\b(?:sh?was|sw?aas|sas)\b/gi, "saas").replace(/\bg(?:aa|a)h?rh?o\b/gi, "garo").replace(/[शस]्वास/g, "सास").replace(/गा(?:र्हो|रो|ह्रो)/g, "गाह्रो").replace(/हृदयघाट/g, "हृदयघात").replace(/मर्छुु/g, "मर्छु");

  function detect(text, rules) {
    const extra = { ...rules, flags: EXTRA };
    const t = respell(text);
    // "बाँच्न मन छैन" is a negation that means danger, so it is checked on its own.
    const wish = /बाँच्न\s*(?:को\s*)?मन\s*(?:नै\s*)?(?:छैन|लाग्दैन)/.test(t) ? ["self_harm_risk"] : [];
    // A small bleed that has already stopped is not the danger sign.
    const live = RedFlags.detect(t, extra).filter((f) => f !== "heavy_bleeding" || !/रोकियो|अलिकति/.test(t));
    return [...new Set([...RedFlags.detect(text, rules), ...RedFlags.detect(t, rules), ...live, ...wish])].sort();
  }
  global.LiveRules = { detect };
  if (typeof module !== "undefined") module.exports = global.LiveRules;
})(typeof window !== "undefined" ? window : globalThis);
