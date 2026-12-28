// Storage for your shared list. Works with Vercel's Redis (REDIS_URL) or Upstash (KV_REST_API_URL / TOKEN).
import { createClient } from "redis";

const REST_URL = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REST_TOKEN = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TCP_URL = () => process.env.REDIS_URL || process.env.KV_URL;
export const kvReady = () => !!((REST_URL() && REST_TOKEN()) || TCP_URL());

// Upstash (HTTP)
async function restCmd(args) {
  const r = await fetch(REST_URL(), { method: "POST", headers: { Authorization: `Bearer ${REST_TOKEN()}`, "content-type": "application/json" }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error("Storage error " + r.status);
  return (await r.json()).result;
}

// Redis (REDIS_URL), one connection reused between requests
const g = globalThis;
async function tcp() {
  if (!g.__eaRedis) {
    const c = createClient({ url: TCP_URL(), socket: { connectTimeout: 8000 } });
    c.on("error", () => {});
    g.__eaRedis = c.connect().then(() => c).catch((e) => { g.__eaRedis = null; throw e; });
  }
  return g.__eaRedis;
}

export async function kvGetJSON(key) {
  const v = REST_URL() && REST_TOKEN() ? await restCmd(["GET", key]) : await (await tcp()).get(key);
  return v ? JSON.parse(v) : null;
}
export async function kvSetJSON(key, value) {
  const v = JSON.stringify(value);
  return REST_URL() && REST_TOKEN() ? restCmd(["SET", key, v]) : (await tcp()).set(key, v);
}
export async function kvDel(key) {
  return REST_URL() && REST_TOKEN() ? restCmd(["DEL", key]) : (await tcp()).del(key);
}
