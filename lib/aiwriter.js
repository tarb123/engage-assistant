// AI writer: Gemini writes a post for each user's own work, Cloudflare Workers AI draws a picture.
// Needs on Vercel: GEMINI_API_KEY (text). For pictures: CF_ACCOUNT_ID + CF_API_TOKEN (free daily allowance).
// Optional: GEMINI_MODEL (default gemini-flash-lite-latest), CF_IMAGE_MODEL (default flux-1-schnell).
import { kvGetJSON, kvSetJSON } from "./kv.js";
import { loadPosts, savePosts, setImage } from "./autopost.js";

export const AI_USERS = "engage:ai:users";
export const AI_CURSOR = "engage:ai:cursor";
export const AI_TARGET = 2;            // keep about this many posts ready per user
export const MANUAL_PER_DAY = 3;       // "Write one now" presses per user per day
const MAX_ITEMS = 60, MAX_IMAGES = 30, MAX_IMG = 1_600_000;

export const aiReady = () => !!process.env.GEMINI_API_KEY;
export const pictureReady = () => !!(process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN);
export const aiDefaults = () => ({ on: false, review: true, industry: "", role: "", about: "" });
export const aiOf = (d) => ({ ...aiDefaults(), ...((d && d.ai) || {}) });
export const pendingCount = (d) => d.items.filter((x) => x.status === "queued" || x.status === "review").length;

export async function setAiRegistered(id, on) {
  const list = new Set((await kvGetJSON(AI_USERS)) || []);
  if (on) list.add(id); else list.delete(id);
  await kvSetJSON(AI_USERS, [...list]);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KINDS = ["tips", "insight", "question"];
const BANNED = /\b(delve|game[- ]changer|unlock|landscape|leverage|testament|crucial)\b/gi;

async function gemini(prompt, budgetMs = 35000) {
  const until = Date.now() + budgetMs;
  const model = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = JSON.stringify({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
  });
  let last = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const left = until - Date.now();
    if (left < 5000) break;
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body,
      signal: AbortSignal.timeout(Math.min(30000, left)),
    }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
    if (r.ok) {
      const j = await r.json();
      const text = ((j.candidates || [])[0]?.content?.parts || []).map((p) => p.text || "").join("");
      return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    }
    last = r.status + " " + (await r.text().catch(() => "")).slice(0, 200);
    if (r.status !== 429 && r.status !== 503 && r.status !== 0) break; // only retry busy/timeouts
    if (until - Date.now() < 9000) break;
    await sleep(3000 * (attempt + 1));
  }
  throw new Error("Gemini did not answer (" + last + ")");
}

// Writes one post for this user. Never invents results, clients or stories.
export async function writePost(ai, recentTopics, budgetMs) {
  const prompt = [
    "You write one LinkedIn post, in first person, for a professional.",
    `Industry: ${ai.industry || "not given"}. Role: ${ai.role || "not given"}.`,
    ai.about ? `What they want to post about, in their words: ${ai.about}` : "",
    "",
    `Pick ONE kind: "tips" (practical advice), "insight" (a view on a trend in the field) or "question" (start a discussion).`,
    "Rules:",
    "- First line is a hook under 12 words.",
    "- 100 to 200 words. Short lines, a blank line between paragraphs. End with one question for readers.",
    "- Simple, natural words. No em dashes, no links, at most one emoji.",
    "- NEVER invent personal stories, clients, numbers, results, awards, events or quotes. General advice and views only.",
    "- Do not use: delve, game-changer, unlock, landscape, leverage, testament, crucial.",
    recentTopics.length ? `- Do not repeat these recent topics: ${recentTopics.join("; ")}` : "",
    "- 3 to 5 hashtags people really follow, without the # sign.",
    "- image_prompt: a clean, modern, professional illustration that fits the post. No text or letters in the image, no faces, no logos.",
    "",
    'Reply with only JSON: {"kind": string, "topic": string, "post": string, "hashtags": string[], "image_prompt": string}',
  ].filter((x) => x !== "").join("\n");

  const o = await gemini(prompt, budgetMs);
  let post = String(o.post || "").trim().replace(/\s*[—–]\s*/g, ", ").replace(BANNED, "").replace(/https?:\/\/\S+/g, "").trim();
  if (post.length < 80) throw new Error("Gemini returned an empty post");
  const tags = (Array.isArray(o.hashtags) ? o.hashtags : []).map((t) => String(t).replace(/[^\p{L}\p{N}_]/gu, "")).filter(Boolean).slice(0, 5);
  const text = (post + (tags.length ? "\n\n" + tags.map((t) => "#" + t).join(" ") : "")).slice(0, 2900);
  return {
    kind: KINDS.includes(o.kind) ? o.kind : "tips",
    topic: String(o.topic || "").slice(0, 120),
    text,
    imagePrompt: String(o.image_prompt || o.topic || ai.industry || "professional workplace").slice(0, 900),
  };
}

// Returns a data:image/jpeg URL, or null if pictures are not set up or the free allowance is used up.
export async function drawPicture(prompt, timeoutMs = 20000) {
  if (!pictureReady()) return null;
  const model = process.env.CF_IMAGE_MODEL || "@cf/black-forest-labs/flux-1-schnell";
  const url = `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/run/${model}`;
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.CF_API_TOKEN, "content-type": "application/json" },
      body: JSON.stringify({ prompt: prompt + ". Flat modern illustration, soft professional colours, no text.", steps: 4 }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok) return null;
    const j = await r.json().catch(() => ({}));
    const b64 = j && j.result && j.result.image;
    if (!b64 || typeof b64 !== "string") return null;
    const dataUrl = "data:image/jpeg;base64," + b64.replace(/\s/g, "");
    return dataUrl.length <= MAX_IMG ? dataUrl : null;
  } catch { return null; }
}

// Writes one draft for this user and saves it to their Schedule. Returns the new item.
// budgetMs = time this may take in total (Vercel stops a function after 60 s).
export async function makeDraftFor(id, budgetMs = 55000) {
  const until = Date.now() + budgetMs;
  const before = await loadPosts(id);
  const ai = aiOf(before);
  const recent = before.items.slice(-10).map((x) => x.topic).filter(Boolean);
  const p = await writePost(ai, recent, Math.min(35000, budgetMs - 20000));
  const picLeft = until - Date.now() - 2000;
  const img = picLeft > 5000 ? await drawPicture(p.imagePrompt, Math.min(20000, picLeft)) : null;

  const d = await loadPosts(id); // reload: the user may have changed things meanwhile
  if (d.items.filter((x) => x.status !== "posted").length >= MAX_ITEMS) throw new Error("Schedule is full (60 posts).");
  const it = {
    id: crypto.randomUUID(),
    text: p.text,
    status: aiOf(d).review ? "review" : "queued",
    added: new Date().toISOString(),
    kind: p.kind,
    topic: p.topic,
    source: "ai",
  };
  const imagesUsed = d.items.filter((x) => x.hasImage && x.status !== "posted").length;
  if (img && imagesUsed < MAX_IMAGES) {
    await setImage(id, it.id, img);
    it.hasImage = true;
    it.alt = p.topic;
  }
  d.items.push(it);
  d.aiLast = new Date().toISOString();
  await savePosts(id, d);
  return it;
}

// Fills the Post Studio "Details" form for one post. Never invents numbers, clients or results.
export async function fillDetails(o, budgetMs = 25000) {
  const prompt = [
    "You help a professional fill in a short form before writing a LinkedIn post.",
    `Industry: ${o.industry || "not given"}. Role: ${o.role || "not given"}.`,
    `Kind of post: ${o.goal || "tips"}. Tone: ${o.tone || "professional"}.`,
    o.topic ? `Their idea, in their words (keep its meaning): ${o.topic}` : "They gave no idea, pick a useful, specific one for their field.",
    "",
    "Rules:",
    "- topic: one clear line, under 14 words, written professionally.",
    "- points: exactly 3 short key points (under 14 words each), practical and specific to the field.",
    "- num: leave EMPTY \"\" unless their idea already contains a real number. Never invent numbers, results, clients, awards or stories.",
    "- extra: one short helpful sentence, or \"\".",
    "- hashtags: 4 hashtags people really follow, without the # sign.",
    "- Simple, natural words. No em dashes. Do not use: delve, game-changer, unlock, landscape, leverage, testament, crucial.",
    "",
    'Reply with only JSON: {"topic": string, "points": string[], "num": string, "extra": string, "hashtags": string[]}',
  ].join("\n");
  const r = await gemini(prompt, budgetMs);
  const tidy = (s, n) => String(s || "").replace(/\s*[—–]\s*/g, ", ").replace(BANNED, "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, n);
  return {
    topic: tidy(r.topic, 160),
    points: (Array.isArray(r.points) ? r.points : []).map((x) => tidy(x, 120)).filter(Boolean).slice(0, 3),
    num: o.topic && /\d/.test(o.topic) ? tidy(r.num, 40) : "",
    extra: tidy(r.extra, 200),
    hashtags: (Array.isArray(r.hashtags) ? r.hashtags : []).map((t) => String(t).replace(/[^\p{L}\p{N}_]/gu, "")).filter(Boolean).slice(0, 5),
  };
}
