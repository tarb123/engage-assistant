// Deletes your comment from a LinkedIn post.
import { getLinkedIn, json, liFetch } from "../lib/shared.js";

export async function POST(req) {
  const li = await getLinkedIn(req);
  if (!li) return json({ error: "LinkedIn is not connected on this device, or the sign-in expired. Connect again." }, 409);

  const { commentUrn, postUrn } = await req.json().catch(() => ({}));
  const m = /^urn:li:comment:\((?:urn:li:)?(\w+):(\d+),(\d+)\)$/.exec(commentUrn || "");
  if (!m) return json({ error: "Bad comment" }, 400);
  const parents = [postUrn, `urn:li:${m[1]}:${m[2]}`].filter((u, i, a) => u && /^urn:li:(share|ugcPost|activity):\d+$/.test(u) && a.indexOf(u) === i);
  let last = null;
  for (const parent of parents) {
    const res = await liFetch(li, `/socialActions/${encodeURIComponent(parent)}/comments/${m[3]}?actor=${encodeURIComponent(li.personUrn)}`, { method: "DELETE" });
    if (res.ok || res.status === 404) return json({ ok: true });
    last = { status: res.status, detail: (await res.text()).slice(0, 400) };
  }
  return json({ error: "LinkedIn refused the delete", ...last }, 502);
}
