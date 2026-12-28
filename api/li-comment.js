// Posts your approved comment on a LinkedIn post and returns the link to it.
import { getLinkedIn, json, liFetch } from "../lib/shared.js";

export async function POST(req) {
  const li = await getLinkedIn(req);
  if (!li) return json({ error: "LinkedIn is not connected on this device, or the sign-in expired. Connect again." }, 409);

  const { postUrn, comment } = await req.json().catch(() => ({}));
  if (!/^urn:li:(share|ugcPost|activity):\d+$/.test(postUrn || "")) return json({ error: "Bad post" }, 400);
  const text = String(comment || "").trim();
  if (!text || text.length > 1250) return json({ error: "Comment is empty or too long" }, 400);

  const res = await liFetch(li, `/socialActions/${encodeURIComponent(postUrn)}/comments`, {
    method: "POST",
    body: JSON.stringify({ actor: li.personUrn, object: postUrn, message: { text } }),
  });
  const body = await res.text();
  if (!res.ok) return json({ error: "LinkedIn refused the comment", status: res.status, detail: body.slice(0, 400) }, 502);

  let commentUrn = null;
  try {
    const j = JSON.parse(body);
    commentUrn = j.commentUrn || j["$URN"] || null;
    if (!commentUrn && j.id) commentUrn = `urn:li:comment:(${postUrn.replace("urn:li:", "")},${j.id})`;
  } catch {}
  if (!commentUrn) {
    const id = res.headers.get("x-restli-id") || res.headers.get("x-linkedin-id");
    if (id) commentUrn = id.startsWith("urn:") ? id : `urn:li:comment:(${postUrn.replace("urn:li:", "")},${id})`;
  }
  if (commentUrn) commentUrn = commentUrn.replace("(urn:li:", "(");
  return json({ ok: true, commentUrn });
}
