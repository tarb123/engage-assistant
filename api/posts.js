// "My posts" / Post Studio: your own LinkedIn posts, written in the app and published on the days you choose.
import { getLinkedIn, json, sealLinkedIn, whoAmI } from "../lib/shared.js";
import { kvGetJSON, kvReady } from "../lib/kv.js";
import { DAYS, dropImage, getImage, imageBytes, loadPosts, publish, savePosts, setImage, setRegistered } from "../lib/autopost.js";
import { AI_USERS, aiOf, aiReady, pictureReady, setAiRegistered } from "../lib/aiwriter.js";

const MAX_ITEMS = 60, MAX_IMAGES = 30, MAX_LEN = 2900, MAX_IMG = 1_600_000; // picture: about 1.2 MB
const view = (d, li) => ({
  ok: true,
  settings: d.settings,
  items: d.items,
  lastDay: d.lastDay,
  scheduled: !!d.token && d.settings.on,
  signInEnds: li ? li.expiresAt : null,
  ai: aiOf(d),
  aiReady: aiReady(),
  pictureReady: pictureReady(),
  aiRun: d.aiRun || null,
});
const badText = (t) => !t || t.length > MAX_LEN;
const okImage = (v) => typeof v === "string" && v.length <= MAX_IMG && !!imageBytes(v);

export async function GET(req) {
  const me = await whoAmI(req);
  if (!me) return json({ error: "Connect LinkedIn first" }, 401);
  if (!kvReady()) return json({ error: "Storage is not set up yet" }, 501);
  const img = new URL(req.url).searchParams.get("img");
  if (img) return json({ ok: true, image: (await getImage(me.id, img.replace(/[^\w-]/g, ""))) || null });
  const d = await loadPosts(me.id);
  // Keep the saved sign-in fresh whenever you open the app (LinkedIn sign-ins last about 60 days).
  if (d.settings.on && (!d.tokenEnds || me.li.expiresAt > d.tokenEnds)) {
    d.token = await sealLinkedIn(me.li); d.tokenEnds = me.li.expiresAt; await savePosts(me.id, d);
  }
  // Make sure the daily AI run includes you whenever your AI writer is on.
  if (aiOf(d).on) { const list = (await kvGetJSON(AI_USERS)) || []; if (!list.includes(me.id)) await setAiRegistered(me.id, true); }
  return json({ ...view(d, me.li), name: me.name, aiLast: (await kvGetJSON("engage:ai:lastrun")) || null });
}

export async function POST(req) {
  const me = await whoAmI(req);
  if (!me) return json({ error: "Connect LinkedIn first" }, 401);
  if (!kvReady()) return json({ error: "Storage is not set up yet" }, 501);
  const body = await req.json().catch(() => ({}));
  const d = await loadPosts(me.id);
  const find = (id) => d.items.find((x) => x.id === id);
  const imagesUsed = () => d.items.filter((x) => x.hasImage && x.status !== "posted").length;
  const alt = String(body.alt || "").slice(0, 300);

  if (body.op === "settings") {
    const s = body.settings || {};
    const days = (Array.isArray(s.days) ? s.days : []).filter((x) => DAYS.includes(x));
    d.settings = {
      on: !!s.on && days.length > 0,
      perWeek: days.length,
      days,
      tz: typeof s.tz === "string" && s.tz.length < 60 ? s.tz : d.settings.tz,
    };
    // Posting on a schedule happens while you are away, so your sign-in is saved encrypted on the server.
    if (d.settings.on) { d.token = await sealLinkedIn(me.li); d.tokenEnds = me.li.expiresAt; } else { d.token = null; }
    await setRegistered(me.id, d.settings.on);
  } else if (body.op === "add") {
    const text = String(body.text || "").trim();
    if (badText(text)) return json({ error: "Write a post first (up to 2,900 characters)." }, 400);
    if (d.items.filter((x) => x.status !== "posted").length >= MAX_ITEMS) return json({ error: "Your list is full (60 posts)." }, 400);
    const it = { id: crypto.randomUUID(), text, status: "queued", added: new Date().toISOString(), kind: String(body.kind || "").slice(0, 30) };
    if (body.image) {
      if (!okImage(body.image)) return json({ error: "That picture is too big or not a JPG/PNG." }, 400);
      if (imagesUsed() >= MAX_IMAGES) return json({ error: "Up to 30 waiting posts can have a picture." }, 400);
      await setImage(me.id, it.id, body.image); it.hasImage = true; it.alt = alt;
    }
    if (body.first) d.items.unshift(it); else d.items.push(it);
  } else if (body.op === "edit") {
    const it = find(body.id); const text = String(body.text || "").trim();
    if (!it || it.status === "posted") return json({ error: "Not found" }, 404);
    if (badText(text)) return json({ error: "Write a post first (up to 2,900 characters)." }, 400);
    it.text = text; it.status = "queued"; delete it.error;
    if (body.kind) it.kind = String(body.kind).slice(0, 30);
    // image: a new picture replaces the old one, null removes it, leaving it out keeps it.
    if (body.image === null) { if (it.hasImage) await dropImage(me.id, it.id); it.hasImage = false; delete it.alt; }
    else if (body.image) {
      if (!okImage(body.image)) return json({ error: "That picture is too big or not a JPG/PNG." }, 400);
      if (!it.hasImage && imagesUsed() >= MAX_IMAGES) return json({ error: "Up to 30 waiting posts can have a picture." }, 400);
      await setImage(me.id, it.id, body.image); it.hasImage = true; it.alt = alt;
    } else if (it.hasImage && body.alt !== undefined) it.alt = alt;
  } else if (body.op === "ai") {
    // AI writer settings: on/off, ask before posting, and what the user works on (used to write their posts).
    const a = body.ai || {};
    const str = (v, n) => String(v || "").trim().slice(0, n);
    d.ai = { on: !!a.on, review: a.review !== false, industry: str(a.industry, 60), role: str(a.role, 60), about: str(a.about, 300) };
    if (d.ai.on && !d.ai.industry) return json({ error: "Add your industry first." }, 400);
    await setAiRegistered(me.id, d.ai.on);
  } else if (body.op === "approve") {
    const it = find(body.id);
    if (!it || it.status !== "review") return json({ error: "Not found" }, 404);
    it.status = "queued";
  } else if (body.op === "retry") {
    const it = find(body.id);
    if (!it || it.status !== "failed") return json({ error: "Not found" }, 404);
    it.status = "queued"; delete it.error;
  } else if (body.op === "remove") {
    const it = find(body.id);
    if (it && it.status !== "posted") { if (it.hasImage) await dropImage(me.id, it.id); d.items = d.items.filter((x) => x !== it); }
  } else if (body.op === "clearPosted") {
    d.items = d.items.filter((x) => x.status !== "posted");
  } else if (body.op === "up" || body.op === "down") {
    const i = d.items.findIndex((x) => x.id === body.id), j = body.op === "up" ? i - 1 : i + 1;
    if (i >= 0 && j >= 0 && j < d.items.length) [d.items[j], d.items[i]] = [d.items[i], d.items[j]];
  } else if (body.op === "now") {
    const it = find(body.id);
    if (!it || it.status === "posted") return json({ error: "Not found" }, 404);
    const li = await getLinkedIn(req);
    let img = null;
    if (it.hasImage) { img = imageBytes(await getImage(me.id, it.id)); if (img) img.alt = it.alt; }
    const r = await publish(li, it.text, img);
    if (!r.ok) { it.status = "failed"; it.error = r.error; await savePosts(me.id, d); return json({ ...view(d, me.li), ok: false, error: r.error }, 502); }
    Object.assign(it, { status: "posted", postedAt: new Date().toISOString(), url: r.url, urn: r.urn }); delete it.error;
    if (it.hasImage) { await dropImage(me.id, it.id); it.hasImage = false; it.hadImage = true; }
  } else {
    return json({ error: "Unknown action" }, 400);
  }
  await savePosts(me.id, d);
  return json(view(d, me.li));
}
