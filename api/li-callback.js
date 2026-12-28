// Step 2 of "Connect LinkedIn": LinkedIn sends you back here. Your sign-in is saved, encrypted, on this device.
import { LI_COOKIE, cookieHeader, readCookie, sealLinkedIn, siteUrl } from "../lib/shared.js";

export async function GET(req) {
  const url = new URL(req.url);
  const back = (q, cookies = []) => {
    const h = new Headers({ Location: siteUrl(req) + "/?linkedin=" + q });
    h.append("Set-Cookie", cookieHeader("ea_state", "", 0));
    for (const c of cookies) h.append("Set-Cookie", c);
    return new Response(null, { status: 302, headers: h });
  };
  if (url.searchParams.get("error")) return back("denied");
  if (!url.searchParams.get("state") || url.searchParams.get("state") !== readCookie(req, "ea_state")) return back("badstate");

  const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: url.searchParams.get("code") || "",
      redirect_uri: siteUrl(req) + "/api/li-callback",
      client_id: process.env.LINKEDIN_CLIENT_ID,
      client_secret: process.env.LINKEDIN_CLIENT_SECRET,
    }),
  });
  if (!tokenRes.ok) return back("tokenfail");
  const tok = await tokenRes.json();

  const me = await fetch("https://api.linkedin.com/v2/userinfo", { headers: { Authorization: `Bearer ${tok.access_token}` } });
  if (!me.ok) return back("profilefail");
  const info = await me.json();

  const maxAge = tok.expires_in || 60 * 24 * 3600;
  const sealed = await sealLinkedIn({
    token: tok.access_token,
    expiresAt: Date.now() + maxAge * 1000,
    personUrn: "urn:li:person:" + info.sub,
    name: info.name || "",
  });
  return back("connected", [cookieHeader(LI_COOKIE, sealed, maxAge)]);
}
