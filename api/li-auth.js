// Step 1 of "Connect LinkedIn": sends you to LinkedIn's sign-in page. Anyone with the link can connect their own LinkedIn.
import { cookieHeader, siteUrl } from "../lib/shared.js";

export async function GET(req) {
  const state = crypto.randomUUID();
  const p = new URLSearchParams({
    response_type: "code",
    client_id: process.env.LINKEDIN_CLIENT_ID,
    redirect_uri: siteUrl(req) + "/api/li-callback",
    state,
    scope: "openid profile w_member_social",
  });
  return new Response(null, {
    status: 302,
    headers: { Location: "https://www.linkedin.com/oauth/v2/authorization?" + p, "Set-Cookie": cookieHeader("ea_state", state, 600) },
  });
}
