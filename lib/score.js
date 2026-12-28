// Rates a LinkedIn post author against your Engage settings (0-100). Same rules as the Chrome helper.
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
  Hotels: ["hotel", "hospitality", "resort", "hotelier", "front office", "housekeeping"],
  Restaurants: ["restaurant", "dining", "chef", "culinary", "kitchen", "food service"],
  Cafes: ["cafe", "café", "coffee", "bakery", "barista", "tea house"],
  "Food & Beverage": ["f&b", "food and beverage", "food & beverage", "beverage", "catering", "fnb"],
  "Travel & Tourism": ["travel", "tourism", "airline", "tour operator", "destination"],
};
export const LOC = {
  Pakistan: ["pakistan", "karachi", "lahore", "islamabad", "rawalpindi", "faisalabad", "multan", "peshawar", "sialkot", "hyderabad, sindh"],
  UAE: ["uae", "u.a.e", "united arab emirates", "dubai", "abu dhabi", "sharjah", "ajman", "al ain", "ras al khaimah", "fujairah"],
  "Saudi Arabia": ["saudi", "ksa", "riyadh", "jeddah", "dammam", "khobar", "makkah", "mecca", "madinah", "medina", "neom"],
  Qatar: ["qatar", "doha", "lusail", "al rayyan", "al wakrah", "al khor"],
  UK: ["united kingdom", " uk ", " uk,", " uk.", "(uk)", "england", "scotland", "wales", "london", "manchester", "birmingham", "leeds", "glasgow", "edinburgh", "bristol", "liverpool"],
};
const TOPIC = ["guest", "customer", "service", "growth", "business", "hospitality", "hiring", "interview", "candidate", "employee", "culture", "retention", "talent", "leadership", "recruit", "salary", "onboarding", "performance", "workplace", "manager", "team", "career", "hr", "people", "engagement", "training", "learning"];
const JOB_AD = /(\bis hiring\b|\bnow hiring\b|\bhiring!|position\s*:|qualifications?\s*(&|and|:)|requirements\s*:|job (description|type|location)|years of (relevant )?experience|interested candidates|careers@|hr@|cv at|resume at|we'?re hiring|we are hiring|#hiring|job opening|vacanc|apply now|apply online|send (your )?(cv|resume)|share your cv|job alert|walk-?in|whatsapp group|immediate joiner|salary package|\bjobs?\b.*\bapply\b)/i;
const JOB_SEEK = /(open to work|#opentowork|looking for (a )?(job|new role|opportunit)|seeking (an? )?(job|opportunit|role)|unemployed|please (refer|help me)|kindly consider my)/i;

const has = (txt, terms) => terms.some((t) => txt.includes(t));
const pick = (map, keys) => keys.flatMap((k) => map[k] || []);

export function score(item, s) {
  const head = (" " + (item.headline || "") + " ").toLowerCase();
  const text = (" " + (item.text || "") + " ").toLowerCase();
  const both = head + text;
  const why = [];
  let pts = 0;

  const roleTerms = pick(ROLE, s.roles || []);
  if (roleTerms.length && has(head, roleTerms)) { pts += 40; why.push("role matches"); }
else if (roleTerms.length && !item.headline && has(text, roleTerms)) { pts += 34; why.push("role matches"); }
  else if (roleTerms.length && has(text, roleTerms)) { pts += 18; why.push("role mentioned in post"); }
  else if (!roleTerms.length) pts += 20;

  const indTerms = pick(IND, s.inds || []);
  if (!indTerms.length) pts += 15;
  else if (has(both, indTerms)) { pts += 25; why.push((s.inds || []).filter((k) => has(both, IND[k])).join(", ") + " industry"); }

  const extra = (s.extra || "").toLowerCase().split(/[,;]+/).map((x) => x.trim()).filter((x) => x.length > 2);
  const topicHits = TOPIC.filter((t) => text.includes(t)).length + (extra.some((x) => both.includes(x)) ? 3 : 0);
  const tp = Math.min(20, topicHits * 4);
  pts += tp;
  if (tp >= 12) why.push("posts about your topics");

  const locTerms = pick(LOC, s.locs || []);
  if (!locTerms.length) pts += 10;
  else if (has(both, locTerms)) { pts += 15; why.push((s.locs || []).filter((k) => has(both, LOC[k])).join(", ")); }
  else pts += 4;

  let cap = 100, flag = null;
  if (/\b(jobs?|careers|vacanc(y|ies)|hiring|recruitment agency|placement)\b/i.test(item.name || "")) { cap = 40; flag = "jobs page"; }
  if (JOB_AD.test(item.text || "")) { cap = Math.min(cap, 55); flag = flag || "job ad"; }
  if (JOB_SEEK.test(both)) { cap = 50; flag = "asking for a job"; }
  if ((item.text || "").trim().length < 60) { cap = Math.min(cap, 60); flag = flag || "very short post"; }
  const finalScore = Math.max(0, Math.min(cap, Math.round(pts)));
  const reason = flag ? "Skipped: " + flag : why.length ? why.join(" · ") : "weak match";
  return { score: finalScore, reason, flag };
}

