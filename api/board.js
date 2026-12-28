// Your shared list of like-minded people and what you did with each, so phone and laptop show the same thing.
import { allowedKey, json, whoAmI } from "../lib/shared.js";
import { kvGetJSON, kvReady, kvSetJSON } from "../lib/kv.js";

// Each LinkedIn account has its own list. The old single list (before accounts) moves to the owner once, using APP_KEY.
const OLD_KEY = "engage:board";
const keyFor = (id) => "engage:board:" + id;
const empty = () => ({ people: [], status: {}, below: {}, profile: null, updatedAt: null });

async function load(req, me) {
  let b = await kvGetJSON(keyFor(me.id));
  if (!b && allowedKey(req)) {
    const old = await kvGetJSON(OLD_KEY);
    if (old && !old.movedTo) {
      b = { ...empty(), ...old };
      await kvSetJSON(keyFor(me.id), b);
      await kvSetJSON(OLD_KEY, { movedTo: me.id, at: new Date().toISOString() });
    }
  }
  return { ...empty(), ...(b || {}) };
}

export async function GET(req) {
  const me = await whoAmI(req);
  if (!me) return json({ error: "Connect LinkedIn first" }, 401);
  if (!kvReady()) return json({ error: "Storage is not set up yet" }, 501);
  return json(await load(req, me));
}

export async function POST(req) {
  const me = await whoAmI(req);
  if (!me) return json({ error: "Connect LinkedIn first" }, 401);
  if (!kvReady()) return json({ error: "Storage is not set up yet" }, 501);
  const body = await req.json().catch(() => ({}));
  const b = await load(req, me);

  if (body.op === "add") {
    const have = new Set(b.people.map((p) => p.id));
    for (const p of body.people || []) {
      if (!p || !/^urn:li:(share|ugcPost|activity):\d+$/.test(p.id || "") || have.has(p.id)) continue;
      b.people.push(clean(p));
      have.add(p.id);
    }
    if (body.day && Array.isArray(body.below)) b.below[body.day] = body.below.slice(0, 15).map(cleanBelow);
    b.people = b.people.slice(-300);
    const days = Object.keys(b.below).sort();
    while (days.length > 60) delete b.below[days.shift()];
  } else if (body.op === "status" && typeof body.id === "string") {
    if (body.value == null) delete b.status[body.id];
    else b.status[body.id] = { ...body.value, at: body.value.at || new Date().toISOString() };
  } else if (body.op === "profile" && body.profile && typeof body.profile === "object") {
    b.profile = cleanProfile(body.profile);
  } else if (body.op === "comments" && typeof body.id === "string") {
    const p = b.people.find((x) => x.id === body.id);
    if (p) p.comments = (body.comments || []).map((c) => String(c).slice(0, 600)).slice(0, 4);
  } else {
    return json({ error: "Unknown change" }, 400);
  }
  b.updatedAt = new Date().toISOString();
  await kvSetJSON(keyFor(me.id), b);
  return json(b);
}

const s = (v, n) => String(v || "").slice(0, n);
function clean(p) {
  return {
    id: p.id, urn: p.id, found: s(p.found, 10), name: s(p.name, 120), headline: s(p.headline, 200), profile: s(p.profile, 300),
    post: s(p.post, 400), about: s(p.about, 700), age: s(p.age, 20), score: Math.max(0, Math.min(100, Number(p.score) || 0)),
    reason: s(p.reason, 200), comments: (p.comments || []).map((c) => s(c, 600)).slice(0, 4),
  };
}
const list = (a, n) => (Array.isArray(a) ? a : []).slice(0, 20).map((v) => s(v, n));
function cleanProfile(p) {
  return {
    name: s(p.name, 60), roles: list(p.roles, 60), inds: list(p.inds, 60), locs: list(p.locs, 60), extra: s(p.extra, 200),
    level: [70, 80, 90].includes(Number(p.level)) ? Number(p.level) : 80, cap: Math.max(1, Math.min(3, Number(p.cap) || 2)),
    tone: ["friendly", "professional", "curious"].includes(p.tone) ? p.tone : "friendly", at: s(p.at, 30),
  };
}
function cleanBelow(b) { return { name: s(b.name, 120), headline: s(b.headline, 160), profile: s(b.profile, 300), score: Number(b.score) || 0, why: s(b.why, 120) }; }
