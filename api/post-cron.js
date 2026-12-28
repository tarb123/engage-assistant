// Runs once a day (Vercel Cron, see vercel.json). Publishes the next waiting post for everyone whose posting day it is.
import { json } from "../lib/shared.js";
import { kvGetJSON, kvReady } from "../lib/kv.js";
import { USERS, dropImage, dropVideo, getImage, imageBytes, loadPosts, localDay, publish, savePosts, setRegistered } from "../lib/autopost.js";
import { openLinkedIn } from "../lib/shared.js";

export async function GET(req) {
  // Only Vercel's scheduler may run this (it sends CRON_SECRET).
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret) return json({ error: "Not allowed" }, 401);
  if (!kvReady()) return json({ error: "Storage is not set up yet" }, 501);

  const users = (await kvGetJSON(USERS)) || [];
  let posted = 0, skipped = 0, failed = 0;
  for (const id of users) {
    const d = await loadPosts(id);
    if (!d.settings.on || !d.token) { await setRegistered(id, false); continue; }
    const { wd, date } = localDay(d.settings.tz);
    if (!d.settings.days.includes(wd) || d.lastDay === date) { skipped++; continue; }
    const next = d.items.find((x) => x.status === "queued");
    if (!next) { skipped++; continue; }
    const li = await openLinkedIn(d.token);
    if (!li) { next.status = "failed"; next.error = "LinkedIn sign-in expired. Open the app and connect LinkedIn again."; failed++; await savePosts(id, d); continue; }
    let img = null;
    if (next.hasImage) { img = imageBytes(await getImage(id, next.id)); if (img) img.alt = next.alt; }
    const vid = next.hasVideo && next.video ? { url: next.video.url, title: next.alt } : null;
    const r = await publish(li, next.text, vid ? null : img, vid);
    d.lastDay = date;
    if (r.ok) {
      Object.assign(next, { status: "posted", postedAt: new Date().toISOString(), url: r.url, urn: r.urn }); delete next.error; posted++;
      if (next.hasImage) { await dropImage(id, next.id); next.hasImage = false; next.hadImage = true; }
      if (next.hasVideo) { await dropImage(id, next.id); await dropVideo(next.video); next.hasVideo = false; next.hadVideo = true; delete next.video; }
    }
    else { next.status = "failed"; next.error = r.error; failed++; }
    await savePosts(id, d);
  }
  return json({ ok: true, users: users.length, posted, skipped, failed });
}
