// Rates a LinkedIn post author against your Engage settings (0-100). No AI needed.
(function () {
  const ROLE = {
    "HR Managers": ["hr manager", "human resource", "hr business partner", "hrbp", "head of hr", "hr lead", "people & culture", "people and culture", "hr executive", "hr officer", "hr generalist"],
    "Recruiters": ["recruit", "headhunt", "talent sourc", "sourcer"],
    "HR Consultants": ["hr consultant", "hr advisor", "hr advisory", "consultant"],
    "Talent Acquisition": ["talent acquisition", "ta lead", "ta manager", "talent partner"],
    "Business Owners": ["owner", "managing director", "ceo", "proprietor"],
    "Founders": ["founder", "co-founder", "cofounder"],
    "Hiring Managers": ["manager", "head of", "director", "team lead"],
  };
  const IND = {
    Pharma: ["pharma", "healthcare", "life science", "biotech", "medical", "hospital"],
    FMCG: ["fmcg", "consumer goods", "foods", "beverage", "cpg", "retail"],
    Banking: ["bank", "finance", "fintech", "insurance", "financial"],
    Tech: ["software", "tech", "saas", "it ", "digital", "ai "],
    Consulting: ["consult", "advisory"],
    Education: ["education", "university", "school", "teacher", "academic", "edtech"],
    Manufacturing: ["manufactur", "factory", "industrial", "plant", "textile"],
  };
  const LOC = {
    Pakistan: ["pakistan", "karachi", "lahore", "islamabad", "rawalpindi", "faisalabad"],
    UAE: ["uae", "dubai", "abu dhabi", "sharjah", "emirates"],
    "Saudi Arabia": ["saudi", "riyadh", "jeddah", "ksa", "dammam"],
    Qatar: ["qatar", "doha"],
    UK: ["united kingdom", " uk", "london", "manchester", "birmingham"],
  };
  const TOPIC = ["hiring", "interview", "candidate", "employee", "culture", "retention", "talent", "leadership", "recruit", "salary", "onboarding", "performance", "workplace", "manager", "team", "career", "hr", "people", "engagement", "training", "learning"];
  const JOB_AD = /(we'?re hiring|we are hiring|#hiring|job opening|vacanc|apply now|apply online|send (your )?(cv|resume)|share your cv|job alert|walk-?in|whatsapp group|immediate joiner|salary package|\bjobs?\b.*\bapply\b)/i;
  const JOB_SEEK = /(open to work|#opentowork|looking for (a )?(job|new role|opportunit)|seeking (an? )?(job|opportunit|role)|unemployed|please (refer|help me)|kindly consider my)/i;

  const has = (txt, terms) => terms.some((t) => txt.includes(t));
  const pick = (map, keys) => keys.flatMap((k) => map[k] || []);

  function score(item, s) {
    const head = (" " + (item.headline || "") + " ").toLowerCase();
    const text = (" " + (item.text || "") + " ").toLowerCase();
    const both = head + text;
    const why = [];
    let pts = 0;

    const roleTerms = pick(ROLE, s.roles || []);
    if (roleTerms.length && has(head, roleTerms)) { pts += 40; why.push("role matches"); }
    else if (roleTerms.length && has(text, roleTerms)) { pts += 18; why.push("role mentioned in post"); }
    else if (!roleTerms.length) pts += 20;

    const indTerms = pick(IND, s.inds || []);
    if (!indTerms.length) pts += 15;
    else if (has(both, indTerms)) { pts += 25; why.push((s.inds || []).filter((k) => has(both, IND[k])).join(", ") + " industry"); }

    const extra = (s.extra || "").toLowerCase().split(/[,;]+/).map((x) => x.trim()).filter((x) => x.length > 2);
    const topicHits = TOPIC.filter((t) => text.includes(t)).length + (extra.some((x) => both.includes(x)) ? 3 : 0);
    const tp = Math.min(20, topicHits * 4);
    pts += tp;
    if (tp >= 12) why.push("posts about HR topics");

    const locTerms = pick(LOC, s.locs || []);
    if (!locTerms.length) pts += 10;
    else if (has(both, locTerms)) { pts += 15; why.push((s.locs || []).filter((k) => has(both, LOC[k])).join(", ")); }
    else pts += 4;

    let cap = 100, flag = null;
    if (/\b(jobs?|careers|vacanc(y|ies)|hiring|recruitment agency|placement|professionals|stories|faces|news|media|official|group|ltd|limited|pvt|inc|llc|company|network|hub|academy|institute|solutions|services|consultancy|agency|magazine|tv|daily|times|community|club|association|foundation|society|council|board|forum|digital|global|international|pakistan|london|dubai)\b/i.test(item.name || "")) { cap = 40; flag = "a page, not a person"; }
    if (JOB_AD.test(item.text || "")) { cap = 55; flag = "job ad"; }
    if (JOB_SEEK.test(both)) { cap = 50; flag = "asking for a job"; }
    if ((item.text || "").trim().length < 60) { cap = Math.min(cap, 60); flag = flag || "very short post"; }
    const finalScore = Math.max(0, Math.min(cap, Math.round(pts)));
    const reason = flag ? "Skipped: " + flag : why.length ? why.join(" · ") : "weak match";
    return { score: finalScore, reason, flag };
  }

  // Builds the LinkedIn search words from your settings.
  function query(s) {
    const roleWords = { "HR Managers": "HR", Recruiters: "recruitment", "HR Consultants": "\"HR consultant\"", "Talent Acquisition": "\"talent acquisition\"", "Business Owners": "\"business owner\"", Founders: "founder", "Hiring Managers": "\"hiring manager\"" };
    const r = [...new Set((s.roles || []).map((k) => roleWords[k]).filter(Boolean))];
    const i = (s.inds || []).map((k) => k.toLowerCase());
    const parts = [];
    if (r.length) parts.push(r.length > 1 ? "(" + r.join(" OR ") + ")" : r[0]);
    if (i.length) parts.push(i.length > 1 ? "(" + i.join(" OR ") + ")" : i[0]);
    if (s.extra && s.extra.trim()) parts.push(s.extra.trim().split(/[,;]/)[0].trim());
    return parts.join(" ") || "HR";
  }

  (typeof window !== "undefined" ? window : globalThis).EAScore = { score, query };
})();
