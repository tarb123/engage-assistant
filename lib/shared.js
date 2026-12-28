// Shared helpers. Your LinkedIn sign-in is kept in an encrypted, HttpOnly cookie on YOUR device only.
export const LI_VERSION = process.env.LINKEDIN_VERSION || "202510";
const COOKIE = "ea_li";

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

// Sign-in must start and finish on the same address, so use the address the person is on when it is one of ours.
const OUR_HOSTS = ["engagement-assistant.vercel.app", "engage-assistant-tarb.vercel.app"];
export const siteUrl = (req) => {
  const u = new URL(req.url);
  return OUR_HOSTS.includes(u.host) ? u.origin : process.env.SITE_URL || u.origin;
};

export const allowedKey = (req) => {
  const key = process.env.APP_KEY;
  const got = req.headers.get("x-app-key") || new URL(req.url).searchParams.get("key");
  return !!key && got === key;
};

export function readCookie(req, name) {
  const raw = req.headers.get("cookie") || "";
  for (const part of raw.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}

export const cookieHeader = (name, value, maxAgeSec) =>
  `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`;

const b64u = (buf) => Buffer.from(buf).toString("base64url");
const unb64u = (s) => new Uint8Array(Buffer.from(s, "base64url"));

async function aesKey() {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode((process.env.APP_KEY || "") + "|engage-linkedin"));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function sealLinkedIn(data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(), new TextEncoder().encode(JSON.stringify(data)));
  return b64u(iv) + "." + b64u(ct);
}

export async function getLinkedIn(req) {
  return openLinkedIn(readCookie(req, COOKIE));
}
// Opens a sealed sign-in (from your cookie, or saved for scheduled posts). Null if missing or expired.
export async function openLinkedIn(v) {
  if (!v) return null;
  try {
    const [iv, ct] = v.split(".");
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64u(iv) }, await aesKey(), unb64u(ct));
    const li = JSON.parse(new TextDecoder().decode(pt));
    return Date.now() < li.expiresAt ? li : null;
  } catch {
    return null;
  }
}
export const LI_COOKIE = COOKIE;

// Who is using the app: their LinkedIn account (each person gets their own private list).
export async function whoAmI(req) {
  const li = await getLinkedIn(req);
  if (!li || !li.personUrn) return null;
  return { id: li.personUrn.replace("urn:li:person:", ""), name: li.name || "", li };
}

// LinkedIn retires old API versions (it answers 426). Try recent months, newest first, and remember the one that works.
function versions() {
  const out = [];
  if (process.env.LINKEDIN_VERSION) out.push(process.env.LINKEDIN_VERSION);
  const d = new Date();
  for (let i = 1; i <= 14; i++) {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    out.push(String(m.getUTCFullYear()) + String(m.getUTCMonth() + 1).padStart(2, "0"));
  }
  return [...new Set(out)];
}
export async function liFetch(li, path, init = {}) {
  const g = globalThis;
  const list = g.__eaLiVer ? [g.__eaLiVer, ...versions().filter((v) => v !== g.__eaLiVer)] : versions();
  let res;
  for (const v of list) {
    res = await fetch("https://api.linkedin.com/rest" + path, {
      ...init,
      headers: {
        Authorization: `Bearer ${li.token}`,
        "LinkedIn-Version": v,
        "X-Restli-Protocol-Version": "2.0.0",
        "Content-Type": "application/json",
        ...(init.headers || {}),
      },
    });
    if (res.status !== 426) { g.__eaLiVer = v; return res; }
  }
  return res;
}
