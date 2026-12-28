// n8n -> Post Studio: puts an AI-written post (with picture) at the end of your Schedule.
// Your normal daily post-cron then publishes it on your chosen days. You can edit or remove it in /studio first.
//
// POST  (from n8n, header x-n8n-secret)  body: { text, topic, imageBase64 }  (or image: "data:image/jpeg;base64,...")
// GET   (open in your browser while signed in to the app) shows your account id for N8N_USER_ID.
import { json, whoAmI } from "../lib/shared.js";
import { kvReady } from "../lib/kv.js";
import { imageBytes, loadPosts, savePosts, setImage } from "../lib/autopost.js";

const MAX_LEN = 2900, MAX_IMG = 1_600_000, MAX_ITEMS = 60, MAX_IMAGES = 30;

export async function GET(req) {
  const me = await whoAmI(req);
  return json({ ok: true, yourId: me.id, note: "Put yourId in Vercel as N8N_USER_ID." });
}

export async function POST(req) {
  const secret = process.env.N8N_SHARED_SECRET;
  if (!secret || req.headers.get("x-n8n-secret") !== secret) return json({ error: "Not allowed" }, 401);
  const userId = process.env.N8N_USER_ID;
  if (!userId) return json({ error: "N8N_USER_ID is not set in Vercel" }, 500);
  if (!kvReady()) return json({ error: "Storage is not set up yet" }, 501);

  const body = await req.json().catch(() => ({}));
  const text = String(body.text || "").trim();
  if (!text || text.length > MAX_LEN) return json({ error: "Post text is empty or longer than 2,900 characters." }, 400);

  // n8n sends the picture as plain base64 JPEG; Post Studio stores it as a data: URL.
  if (!body.image && typeof body.imageBase64 === "string") body.image = "data:image/jpeg;base64," + body.imageBase64.replace(/\s/g, "");
  if (!body.alt && body.topic) body.alt = String(body.topic);

  const d = await loadPosts(userId);
  if (d.items.filter((x) => x.status !== "posted").length >= MAX_ITEMS) return json({ error: "Schedule is full (60 posts)." }, 400);

  const it = {
    id: crypto.randomUUID(),
    text,
    status: "queued",
    added: new Date().toISOString(),
    kind: String(body.kind || "insight").slice(0, 30),
    source: "n8n",
  };

  const imgOk = typeof body.image === "string" && body.image.length <= MAX_IMG && !!imageBytes(body.image);
  const imagesUsed = d.items.filter((x) => x.hasImage && x.status !== "posted").length;
  if (imgOk && imagesUsed < MAX_IMAGES) {
    await setImage(userId, it.id, body.image);
    it.hasImage = true;
    it.alt = String(body.alt || "").slice(0, 300);
  }

  d.items.push(it);
  await savePosts(userId, d);
  return json({ ok: true, id: it.id, hasImage: !!it.hasImage, imageSkipped: !!body.image && !it.hasImage });
}
