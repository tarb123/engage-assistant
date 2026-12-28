// Removes your LinkedIn sign-in from this device.
import { LI_COOKIE, cookieHeader, json } from "../lib/shared.js";
export async function POST() {
  return json({ ok: true }, 200, { "Set-Cookie": cookieHeader(LI_COOKIE, "", 0) });
}
