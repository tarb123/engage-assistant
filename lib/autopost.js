// Your own scheduled LinkedIn posts: storage, and publishing through LinkedIn's official API (w_member_social).
import { kvDel, kvGetJSON, kvSetJSON } from "./kv.js";
import { liFetch } from "./shared.js";
import { del as blobDel, get as blobGet, head as blobHead } from "@vercel/blob";

export const keyFor = (id) => "engage:posts:" + id;
export const USERS = "engage:autopost:users";
// Each post's picture is kept on its own (pictures are big), as a data: URL.
export const imgKey = (id, itemId) => "engage:postimg:" + id + ":" + itemId;
export const getImage = (id, itemId) => kvGetJSON(imgKey(id, itemId));
export const setImage = (id, itemId, dataUrl) => kvSetJSON(imgKey(id, itemId), dataUrl);
export const dropImage = (id, itemId) => kvDel(imgKey(id, itemId)).catch(() => {});
export function imageBytes(dataUrl) {
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));
  return m ? { type: "image/" + m[1], bytes: Buffer.from(m[2], "base64") } : null;
}

// Uploads a picture to LinkedIn (Images API) and returns its urn:li:image id.
async function uploadImage(li, img) {
  const init = await liFetch(li, "/images?action=initializeUpload", {
    method: "POST",
    body: JSON.stringify({ initializeUploadRequest: { owner: li.personUrn } }),
  });
  if (!init.ok) return { ok: false, status: init.status };
  const v = ((await init.json().catch(() => ({}))) || {}).value || {};
  if (!v.uploadUrl || !v.image) return { ok: false, status: 502 };
  const put = await fetch(v.uploadUrl, { method: "PUT", headers: { Authorization: "Bearer " + li.token, "Content-Type": img.type }, body: img.bytes });
  if (!put.ok) return { ok: false, status: put.status };
  return { ok: true, urn: v.image };
}
// ---------- videos ----------
// Videos are too big for Redis, so the browser uploads them straight to Vercel Blob (BLOB_READ_WRITE_TOKEN).
// Each post keeps { url, pathname, size }; its first frame is saved like a picture (imgKey) for the thumbnail.
export const videoReady = () => !!process.env.BLOB_READ_WRITE_TOKEN;
export const BLOB_ACCESS = process.env.BLOB_ACCESS === "public" ? "public" : "private";
export const MAX_VIDEO = 100 * 1024 * 1024; // 100 MB
export const vidPrefix = (id) => "postvid/" + String(id).replace(/[^\w-]/g, "") + "/";
export const dropVideo = (v) => (v && v.url ? blobDel(v.url).catch(() => {}) : Promise.resolve());

// Checks an uploaded video really is this person's MP4 in our store. Returns { url, pathname, size } or null.
export async function checkVideo(id, url) {
  if (typeof url !== "string" || url.length > 600) return null;
  const h = await blobHead(url).catch(() => null);
  if (!h || !h.pathname.startsWith(vidPrefix(id)) || h.contentType !== "video/mp4" || !(h.size > 0) || h.size > MAX_VIDEO) return null;
  return { url: h.url, pathname: h.pathname, size: h.size };
}

async function videoBytes(v) {
  const r = await blobGet(v.url, { access: BLOB_ACCESS, useCache: false }).catch(() => null);
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  return Buffer.from(await new Response(r.stream).arrayBuffer());
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Uploads a video to LinkedIn (Videos API, in the parts LinkedIn asks for) and waits for it to be ready.
async function uploadVideo(li, v) {
  const bytes = await videoBytes(v);
  if (!bytes) return { ok: false, status: 404, error: "The video file is missing. Edit the post and add the video again." };
  const init = await liFetch(li, "/videos?action=initializeUpload", {
    method: "POST",
    body: JSON.stringify({ initializeUploadRequest: { owner: li.personUrn, fileSizeBytes: bytes.length, uploadCaptions: false, uploadThumbnail: false } }),
  });
  if (!init.ok) return { ok: false, status: init.status };
  const val = ((await init.json().catch(() => ({}))) || {}).value || {};
  const parts = Array.isArray(val.uploadInstructions) ? val.uploadInstructions : [];
  if (!val.video || !parts.length) return { ok: false, status: 502 };
  const etags = [];
  for (const p of parts) {
    const put = await fetch(p.uploadUrl, {
      method: "PUT",
      headers: { Authorization: "Bearer " + li.token, "Content-Type": "application/octet-stream" },
      body: bytes.subarray(p.firstByte, p.lastByte + 1),
    });
    if (!put.ok) return { ok: false, status: put.status };
    etags.push(put.headers.get("etag"));
  }
  const fin = await liFetch(li, "/videos?action=finalizeUpload", {
    method: "POST",
    body: JSON.stringify({ finalizeUploadRequest: { video: val.video, uploadToken: val.uploadToken || "", uploadedPartIds: etags } }),
  });
  if (!fin.ok) return { ok: false, status: fin.status };
  // LinkedIn processes the video before it can go in a post (usually well under a minute).
  for (let i = 0; i < 30; i++) {
    const s = await liFetch(li, "/videos/" + encodeURIComponent(val.video)).catch(() => null);
    const st = s && s.ok ? ((await s.json().catch(() => ({}))) || {}).status : null;
    if (st === "AVAILABLE") break;
    if (st === "PROCESSING_FAILED") return { ok: false, status: 422, error: "LinkedIn could not read this video. Try an MP4 made on a phone or with Chrome." };
    await sleep(3000);
  }
  return { ok: true, urn: val.video };
}

export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const empty = () => ({ settings: { on: false, perWeek: 3, days: ["Mon", "Wed", "Fri"], tz: "Asia/Karachi" }, items: [], token: null, lastDay: null });

export async function loadPosts(id) { return { ...empty(), ...((await kvGetJSON(keyFor(id))) || {}) }; }
export async function savePosts(id, data) { return kvSetJSON(keyFor(id), data); }

export async function setRegistered(id, on) {
  const list = new Set((await kvGetJSON(USERS)) || []);
  if (on) list.add(id); else list.delete(id);
  await kvSetJSON(USERS, [...list]);
}

// LinkedIn's post text format treats some characters as commands; escape them. #words become real hashtags.
export function littleText(text) {
  const esc = (s) => s.replace(/[\\|{}@\[\]()<>*_~]/g, (c) => "\\" + c);
  return String(text).split(/(#[\p{L}\p{N}_]+)/u).map((part) =>
    /^#[\p{L}\p{N}_]+$/u.test(part) ? `{hashtag|\\#|${part.slice(1)}}` : esc(part).replace(/#/g, "\\#")).join("");
}

// Publishes one post as you, with an optional picture { type, bytes, alt } or video { url, title }.
// Returns { ok, urn, url } or { ok:false, error }.
export async function publish(li, text, img, vid) {
  let media = null;
  if (vid && vid.url) {
    const up = await uploadVideo(li, vid);
    if (!up.ok) return { ok: false, status: up.status, error: up.error || (up.status === 401 ? "LinkedIn sign-in expired. Open the app and connect LinkedIn again." : "LinkedIn did not accept the video (" + up.status + "). Try again, or use a picture instead.") };
    media = { id: up.urn, title: String(vid.title || "").slice(0, 200) };
  } else if (img && img.bytes) {
    const up = await uploadImage(li, img);
    if (!up.ok) return { ok: false, status: up.status, error: up.status === 401 ? "LinkedIn sign-in expired. Open the app and connect LinkedIn again." : "LinkedIn did not accept the picture (" + up.status + "). Try again, or remove the picture." };
    media = { id: up.urn, altText: String(img.alt || "").slice(0, 300) };
  }
  const res = await liFetch(li, "/posts", {
    method: "POST",
    body: JSON.stringify({
      author: li.personUrn,
      commentary: littleText(text),
      visibility: "PUBLIC",
      distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
      ...(media ? { content: { media } } : {}),
    }),
  });
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).slice(0, 300);
    const error = res.status === 401 ? "LinkedIn sign-in expired. Open the app and connect LinkedIn again."
      : res.status === 403 ? "LinkedIn did not allow posting (403). The app needs the \"Share on LinkedIn\" product."
      : res.status === 422 && /duplicate/i.test(body) ? "LinkedIn says this exact post was already published."
      : "LinkedIn refused the post (" + res.status + ").";
    return { ok: false, error, status: res.status };
  }
  const urn = res.headers.get("x-restli-id") || res.headers.get("x-linkedin-id") || "";
  return { ok: true, urn, url: urn ? "https://www.linkedin.com/feed/update/" + urn + "/" : null };
}

// Today's weekday and date where the person lives.
export function localDay(tz) {
  const now = new Date();
  let zone = tz;
  try { new Intl.DateTimeFormat("en-US", { timeZone: zone }); } catch { zone = "UTC"; }
  const wd = new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short" }).format(now);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return { wd, date };
}
