// AI writer, one file (the Hobby plan allows 12 server files).
// GET  = the daily run (Vercel Cron, see vercel.json): keeps about 2 posts ready for everyone who switched the AI writer on.
// POST = "Write one now" in Post Studio (up to 3 a day), or a quiet top-up when Studio opens ({ auto: true }).
//        { fill: true } fills the Create page's Details form (up to 30 a day).
import { json, whoAmI } from "../lib/shared.js";
import { kvGetJSON, kvReady, kvSetJSON } from "../lib/kv.js";
import { loadPosts, savePosts } from "../lib/autopost.js";
import { AI_CURSOR, AI_TARGET, AI_USERS, MANUAL_PER_DAY, aiOf, aiReady, makeDraftFor, pendingCount, setAiRegistered, fillDetails } from "../lib/aiwriter.js";

const AI_LASTRUN = "engage:ai:lastrun";

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret) return json({ error: "Not allowed" }, 401);
  if (!kvReady()) return json({ error: "Storage is not set up yet" }, 501);
  if (!aiReady()) return json({ error: "GEMINI_API_KEY is not set" }, 501);

  const started = Date.now();
  const users = (await kvGetJSON(AI_USERS)) || [];
  const start = Math.max(0, users.indexOf(await kvGetJSON(AI_CURSOR)) + 1);
  const order = users.slice(start).concat(users.slice(0, start));
  let made = 0, full = 0, failed = 0, last = null, next = 0;
  const outcome = {};   // what happened for each person, shown on their AI writer page
  const switchedOff = [];
  const LIMIT = 57_000, WORKERS = 4;

  async function worker() {
    while (next < order.length) {
      const left = LIMIT - (Date.now() - started);
      if (left < 35_000) return;            // not enough time for another post
      const id = order[next++];
      last = id;
      const d = await loadPosts(id);
      if (!aiOf(d).on) { switchedOff.push(id); continue; }
      if (pendingCount(d) >= AI_TARGET) { full++; outcome[id] = { r: 'full' }; continue; }
      try { await makeDraftFor(id, LIMIT - (Date.now() - started) - 1000); made++; outcome[id] = { r: 'made' }; }
      catch (e) { failed++; outcome[id] = { r: 'failed', err: String((e && e.message) || e).slice(0, 160) }; }
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, worker));
  for (const id of switchedOff) await setAiRegistered(id, false); // one at a time, so no update is lost
  if (last) await kvSetJSON(AI_CURSOR, last);
  const at = new Date().toISOString();
  for (const [id, o] of Object.entries(outcome)) { const d = await loadPosts(id); d.aiRun = { at, ...o }; await savePosts(id, d); }
  const result = { ok: true, users: users.length, made, full, failed, ms: Date.now() - started };
  await kvSetJSON(AI_LASTRUN, { at, ...result });
  return json(result);
}

export async function POST(req) {
  const me = await whoAmI(req);
  if (!me) return json({ error: "Connect LinkedIn first" }, 401);
  if (!kvReady()) return json({ error: "Storage is not set up yet" }, 501);
  if (!aiReady()) return json({ error: "The AI writer is not set up yet (GEMINI_API_KEY missing on Vercel)." }, 501);

  const body = await req.json().catch(() => ({}));
  const auto = body.auto === true; // Studio tops up quietly when it opens and fewer than 2 posts are ready
  const d = await loadPosts(me.id);
  const ai = aiOf(d);
  if (body.fill === true) {
    const day = new Date().toISOString().slice(0, 10);
    const n = d.aiFill && d.aiFill.date === day ? d.aiFill.count : 0;
    if (n >= 30) return json({ error: "You used today's 30 AI fills. Try again tomorrow." }, 429);
    const s = (v, m) => String(v || "").slice(0, m);
    try {
      const fields = await fillDetails({ goal: s(body.goal, 20), topic: s(body.topic, 160), tone: s(body.tone, 20), industry: s(body.industry, 60) || ai.industry, role: s(body.role, 60) || ai.role }, 25000);
      d.aiFill = { date: day, count: n + 1 };
      await savePosts(me.id, d);
      return json({ ok: true, fields });
    } catch (e) {
      return json({ error: "The AI could not fill the form right now. Try again in a minute.", detail: String(e.message || e).slice(0, 200) }, 502);
    }
  }
  if (!ai.industry) return json({ error: "Add your industry in AI writer first." }, 400);
  const today = new Date().toISOString().slice(0, 10);
  if (auto) {
    if (!ai.on || pendingCount(d) >= AI_TARGET) return json({ ok: true, made: null });
    if (d.aiAuto === today) return json({ ok: true, made: null });   // at most one quiet top-up a day
  }
  const used = d.aiManual && d.aiManual.date === today ? d.aiManual.count : 0;
  if (!auto && used >= MANUAL_PER_DAY) return json({ error: `You can ask for ${MANUAL_PER_DAY} AI posts a day. Try again tomorrow.` }, 429);

  try {
    const it = await makeDraftFor(me.id, 55000);
    const d2 = await loadPosts(me.id);
    if (auto) d2.aiAuto = today; else d2.aiManual = { date: today, count: used + 1 };
    await savePosts(me.id, d2);
    return json({ ok: true, made: it.id, hasImage: !!it.hasImage, items: d2.items, settings: d2.settings, ai: aiOf(d2) });
  } catch (e) {
    return json({ error: "The AI could not write a post right now. Try again in a few minutes.", detail: String(e.message || e).slice(0, 200) }, 502);
  }
}
