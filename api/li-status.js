// Tells the app what is set up (no secrets are returned).
import { getLinkedIn, json } from "../lib/shared.js";
import { kvReady } from "../lib/kv.js";

export async function GET(req) {
  const li = await getLinkedIn(req);
  return json({
    server: true,
    connected: !!li,
    name: li ? li.name : null,
    expiresAt: li ? li.expiresAt : null,
    storage: kvReady(),
    ai: !!process.env.ANTHROPIC_API_KEY,
    search: !!process.env.SERPER_API_KEY,
    commentApi: process.env.LINKEDIN_COMMENT_API === "on",
    user: li && li.personUrn ? li.personUrn.replace("urn:li:person:", "") : null,
  });
}
