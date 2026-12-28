// "Write one now" in Post Studio: the signed-in user asks the AI for one post right away (up to 3 a day).
import { json, whoAmI } from "../lib/shared.js";
import { kvReady } from "../lib/kv.js";
import { loadPosts, savePosts } from "../lib/autopost.js";
import { AI_TARGET, MANUAL_PER_DAY, aiOf, aiReady, makeDraftFor, pendingCount } from "../lib/aiwriter.js";

export async function POST(req) {
  const me = await whoAmI(req);
  if (!me) return json({ error: "Connect LinkedIn first" }, 401);
  if (!kvReady()) return json({ error: "Storage is not set up yet" }, 501);
  if (!aiReady()) return json({ error: "The AI writer is not set up yet (GEMINI_API_KEY missing on Vercel)." }, 501);

  const body = await req.json().catch(() => ({}));
  const auto = body.auto === true; // Studio tops up quietly when it opens and fewer than 2 posts are ready
  const d = await loadPosts(me.id);
  const ai = aiOf(d);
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
