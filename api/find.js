// Finds like-minded LinkedIn posts from any device and any browser, using Google search through Serper (SERPER_API_KEY).
// Country is checked, not guessed: each person's LinkedIn profile location is looked up before they are shown.
import { json, whoAmI } from "../lib/shared.js";
import { kvGetJSON, kvReady, kvSetJSON } from "../lib/kv.js";
import { LOC, score } from "../lib/score.js";

const DAILY_FINDS = Number(process.env.FINDS_PER_DAY || 5);   // successful searches per person per day
const DAILY_CALLS = Number(process.env.SEARCH_CALLS_PER_DAY || 80); // Google calls per person per day (protects credits)
const VERIFY_MAX = Number(process.env.VERIFY_PER_FIND || 8);   // profile location checks per search
const ROLE_HEAD = { "HR Managers": "hr manager", Recruiters: "recruiter", "HR Consultants": "hr consultant", "Talent Acquisition": "talent acquisition", "Business Owners": "owner", Founders: "founder", "Hiring Managers": "manager" };
// Google country + the main cities people write in their LinkedIn location.
const PLACE = {
  Pakistan: { gl: "pk", names: ["Pakistan", "Karachi", "Lahore", "Islamabad"] },
  UAE: { gl: "ae", names: ["UAE", "Dubai", "Abu Dhabi"] },
  "Saudi Arabia": { gl: "sa", names: ["Saudi Arabia", "Riyadh", "Jeddah"] },
  Qatar: { gl: "qa", names: ["Qatar", "Doha"] },
  UK: { gl: "gb", names: ["UK", "London", "Manchester"] },
};
// Other countries: a profile in one of these is NOT in your chosen country.
const ELSEWHERE = ["india", "united states", "usa", "canada", "australia", "egypt", "bahrain", "kuwait", "oman", "jordan", "lebanon", "nigeria", "kenya", "south africa", "germany", "france", "ireland", "netherlands", "bangladesh", "sri lanka", "nepal", "malaysia", "singapore", "philippines", "indonesia", "turkey", "türkiye", "morocco", "spain", "italy", "new zealand"];

// Plain searches only (the free search plan blocks site:, quotes and OR).
const ROLE_PLAIN = { "HR Managers": ["HR manager", "head of HR"], Recruiters: ["recruiter"], "HR Consultants": ["HR consultant"], "Talent Acquisition": ["talent acquisition"], "Business Owners": ["business owner", "CEO"], Founders: ["founder"], "Hiring Managers": ["hiring manager"] };
const IND_PLAIN = { Pharma: "pharma", FMCG: "FMCG", Banking: "banking", Tech: "tech", Consulting: "consulting", Education: "education", Manufacturing: "manufacturing", Hotels: "hotel", Restaurants: "restaurant", Cafes: "cafe", "Food & Beverage": "food and beverage", "Travel & Tourism": "tourism" };

// Every chosen country gets its own searches (country name first, then its biggest city).
function plan(p) {
  const roles = [...new Set((p.roles || []).flatMap((k) => ROLE_PLAIN[k] || []))];
  if (!roles.length) roles.push((p.inds || []).length ? "" : "HR");
  const inds = (p.inds || []).map((k) => IND_PLAIN[k]).filter(Boolean);
  const locs = (p.locs || []).filter((k) => PLACE[k]);
  const extra = String(p.extra || "").split(/[,;]/)[0].trim();
  const steps = [];
  const add = (words, tbs, loc) => steps.push({ q: [...words.filter(Boolean), "linkedin post"].join(" "), tbs, gl: loc ? PLACE[loc].gl : undefined, ind: words.some((w) => inds.includes(w)) });
  if (!locs.length) {
    for (const r of roles.slice(0, 3)) add([r, inds[0], extra], "qdr:w");
    if (inds[1]) add([roles[0], inds[1]], "qdr:w");
    for (const r of roles.slice(0, 2)) add([r, inds[0]], "qdr:m");
  } else {
    const per = Math.max(2, Math.ceil(8 / locs.length));
    for (const loc of locs) {
      const [country, city] = PLACE[loc].names;
      const mine = [
        [roles[0], inds[0], country, extra], [roles[1] || roles[0], inds[1] || inds[0], city],
        [roles[0], inds[0], city], [roles[2] || roles[0], inds[0], country],
      ];
      for (const w of mine.slice(0, per)) add(w, "qdr:w", loc);
      add([roles[0], inds[0], country], "qdr:m", loc);
    }
  }
  const seen = new Set();
  return steps.filter((st) => !seen.has(st.q + st.tbs) && seen.add(st.q + st.tbs)).slice(0, 10);
}

const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());
function parse(r) {
  const link = String(r.link || "");
  const m = /activity[-:](\d{15,20})/.exec(link) || /(ugcPost|share)[-:](\d{15,20})/.exec(link);
  if (!m) return null;
  const urn = m[2] ? `urn:li:${m[1]}:${m[2]}` : `urn:li:activity:${m[1]}`;
  const slug = (/linkedin\.com\/posts\/([^_/?]+)_/.exec(link) || [])[1] || "";
  const title = String(r.title || "");
  let name = (/^(.+?) on LinkedIn:/.exec(title) || /^(.+?)['’]s Post/.exec(title) || /\|\s*([^|]+?)\s*(?:\|[^|]*)?(?:- LinkedIn)?$/.exec(title) || [])[1] || "";
  name = name.replace(/\s*-\s*LinkedIn$/i, "").trim();
  if (!name || name.length > 60 || /comments?$/i.test(name)) name = titleCase(slug.replace(/-[a-z0-9]*\d[a-z0-9]*$/i, "").replace(/-/g, " "));
  const text = [title.replace(/^.+? on LinkedIn:\s*/, "").replace(/\s*\|.*$/, ""), String(r.snippet || "")].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  return { urn, name, slug, headline: "", profile: slug ? "https://www.linkedin.com/in/" + slug + "/" : "", post: "https://www.linkedin.com/feed/update/" + urn + "/", text, age: String(r.date || "") };
}

// Which of your countries a piece of text points to ("" = none, "other" = a different country).
function countryOf(text, wanted) {
  const t = " " + String(text || "").toLowerCase().replace(/\s+/g, " ") + " ";
  for (const k of wanted) if ((LOC[k] || []).some((w) => t.includes(w))) return k;
  for (const k of Object.keys(LOC)) if (!wanted.includes(k) && LOC[k].some((w) => t.includes(w))) return "other";
  if (ELSEWHERE.some((w) => t.includes(" " + w))) return "other";
  return "";
}

export async function POST(req) {
  const me = await whoAmI(req);
  if (!me) return json({ error: "Connect LinkedIn first" }, 401);
  const key = String(process.env.SERPER_API_KEY || "").trim().replace(/^["']|["']$/g, "");
  if (!key) return json({ error: "Search is not set up yet (SERPER_API_KEY)." }, 501);
  const { profile = {}, seen = [], level = 80, max = 6 } = await req.json().catch(() => ({}));

  // Keeps free search credits safe. Only searches that find someone count towards the daily limit.
  const day = new Date().toISOString().slice(0, 10);
  const findsKey = `engage:finds2:${me.id}:${day}`, callsKey = `engage:calls:${me.id}:${day}`;
  let finds = 0, calls = 0;
  if (kvReady()) {
    finds = Number((await kvGetJSON(findsKey)) || 0);
    calls = Number((await kvGetJSON(callsKey)) || 0);
    if (finds >= DAILY_FINDS || calls >= DAILY_CALLS) return json({ error: "That's enough searching for today. New matches tomorrow." }, 429);
  }
  const settings = { roles: profile.roles || [], inds: profile.inds || [], locs: (profile.locs || []).filter((k) => LOC[k]), extra: profile.extra || "" };
  const wantLoc = settings.locs.length > 0;
  const seenSet = new Set(seen);
  const found = new Map();
  let read = 0, used = 0, failed = 0, why = null;
  const google = async (body) => {
    used++;
    try {
      const r = await fetch("https://google.serper.dev/search", { method: "POST", headers: { "X-API-KEY": key, "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) { failed++; why = { status: r.status, msg: (await r.text().catch(() => "")).slice(0, 160) }; return null; }
      return await r.json();
    } catch (e) { failed++; why = { status: 0, msg: String((e && e.message) || e).slice(0, 160) }; return null; }
  };
  const stopped = () => why && [400, 401, 402, 403].includes(why.status);

  // 1. Search for posts.
  const steps = plan(settings);
  for (const step of steps) {
    if (found.size >= max * 4 || calls + used >= DAILY_CALLS - VERIFY_MAX || stopped()) break;
    const data = await google({ q: step.q, num: 10, tbs: step.tbs, ...(step.gl ? { gl: step.gl } : {}) });
    for (const res of (data && data.organic) || []) {
      const it = parse(res);
      if (!it || found.has(it.urn) || seenSet.has(it.urn) || (it.profile && seenSet.has(it.profile))) continue;
      read++;
      const head = [...settings.roles.map((k) => ROLE_HEAD[k]).filter(Boolean), ...(step.ind ? settings.inds.map((k) => k.toLowerCase()) : [])].join(" ");
      const where = wantLoc ? countryOf(it.text, settings.locs) : "";
      found.set(it.urn, { ...it, guessHead: head, where, whereFrom: where && where !== "other" ? "post" : "" });
    }
  }
  if (failed && failed === used) {
    const st = why ? why.status : 0;
    const msg = st === 401 || st === 403 ? "The search key was not accepted. Check SERPER_API_KEY on Vercel (no spaces), then redeploy."
      : st === 402 || /credit/i.test((why && why.msg) || "") ? "The free search credits are used up."
      : st === 429 ? "Too many searches at once. Try again in a minute."
      : "The search service said: " + (why && why.status ? why.status + " " : "") + ((why && why.msg) || "no answer") + ".";
    return json({ error: msg, detail: why }, 502);
  }

  // 2. Score on what the post says (location is NOT assumed from the search words).
  const rate = (x) => {
    const headline = x.title ? x.title + (x.place ? " " + x.place : "") : x.guessHead + (x.where && x.where !== "other" ? " " + x.where.toLowerCase() : "");
    const sc = score({ headline, text: x.text, name: x.name }, settings);
    x.score = sc.score; x.reason = sc.reason;
  };
  for (const x of found.values()) rate(x);

  // 3. Check where the best ones really are, from their LinkedIn profile (cached for 30 days).
  if (wantLoc) {
    const order = [...found.values()].filter((x) => x.slug && x.where !== "other").sort((a, b) => b.score - a.score);
    let checks = 0;
    for (const x of order) {
      if (checks >= VERIFY_MAX || calls + used >= DAILY_CALLS || stopped()) break;
      const ck = "engage:prof:" + x.slug.toLowerCase();
      let prof = kvReady() ? await kvGetJSON(ck).catch(() => null) : null;
      if (!prof || Date.now() - (prof.at || 0) > 30 * 86400000) {
        checks++;
        const data = await google({ q: "linkedin.com/in/" + x.slug, num: 5 });
        const hit = ((data && data.organic) || []).find((r) => String(r.link || "").toLowerCase().includes("/in/" + x.slug.toLowerCase()));
        prof = { at: Date.now(), title: "", place: "" };
        if (hit) {
          const t = String(hit.title || "").replace(/\s*\|\s*LinkedIn\s*$/i, "");
          const parts = t.split(/\s+[-–]\s+/);
          prof.title = parts.slice(1).join(" - ").slice(0, 140);
          const sn = String(hit.snippet || "");
          prof.place = ((/Location:\s*([^·\n]+)/i.exec(sn) || [])[1] || "").trim().slice(0, 80);
          prof.all = (t + " " + sn).slice(0, 600);
        }
        if (kvReady()) await kvSetJSON(ck, prof).catch(() => {});
      }
      const fromProfile = countryOf(prof.place || "", settings.locs) || countryOf(prof.all || "", settings.locs);
      if (fromProfile) { x.where = fromProfile; x.whereFrom = "profile"; }
      if (prof.title) x.title = prof.title;
      if (prof.place) x.place = prof.place;
      rate(x);
    }
  }

  // 4. Keep only people confirmed in your countries (when you chose any), one post per person.
  const all = [...found.values()].sort((a, b) => (b.whereFrom === "profile") - (a.whereFrom === "profile") || b.score - a.score);
  const byPerson = new Set();
  const items = [], below = [];
  for (const x of all) {
    const locOk = !wantLoc || (x.where && x.where !== "other");
    const headline = [x.title, x.place ? "📍 " + x.place : x.where && x.where !== "other" ? "📍 " + x.where : ""].filter(Boolean).join(" · ");
    if (x.score < level || !locOk || items.length >= max || (x.profile && byPerson.has(x.profile))) {
      if (below.length < 12) below.push({ name: x.name, headline, profile: x.profile, score: x.score, why: !locOk ? (x.where === "other" ? "Skipped: based in another country" : "Skipped: country not confirmed") : x.reason });
      continue;
    }
    byPerson.add(x.profile);
    items.push({ urn: x.urn, name: x.name, headline, profile: x.profile, post: x.post, text: x.text, about: x.text, age: x.age, score: x.score, reason: x.reason + (x.whereFrom === "profile" ? " · location checked" : "") });
  }
  if (kvReady()) {
    await kvSetJSON(callsKey, calls + used);
    if (items.length) await kvSetJSON(findsKey, finds + 1);
  }
  const best = below.filter((b) => !/country/.test(b.why)).sort((a, b) => b.score - a.score)[0];
  return json({ ok: true, items, below, read, best: best ? best.score : null, checkedCountry: wantLoc });
}
