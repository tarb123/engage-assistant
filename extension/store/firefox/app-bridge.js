// Runs on your Engagement Assistant page.
// Saves an approved comment for LinkedIn, and reports back which comments were really posted or deleted.
if (!/^(engagement-assistant|engage-assistant-tarb)\.vercel\.app$/.test(location.hostname)) throw new Error("not the Engagement Assistant");
document.documentElement.dataset.eaExt = "1";
try { document.documentElement.dataset.eaVer = chrome.runtime.getManifest().version; } catch (e) {}

// After the extension is reloaded, this old copy is disconnected. Stop quietly instead of throwing errors.
const alive = () => {
  try { return !!(chrome.runtime && chrome.runtime.id); } catch (e) { return false; }
};
const safe = (fn) => {
  if (!alive()) { window.removeEventListener("message", onMessage); delete document.documentElement.dataset.eaExt; return; }
  try { fn(); } catch (e) { window.removeEventListener("message", onMessage); }
};

function onMessage(e) {
  if (e.source !== window || !e.data) return;
  if (e.data.type === "EA_FILL") {
    const postId = String(e.data.postId || "").replace(/\D/g, "");
    const text = String(e.data.text || "").slice(0, 1250);
    if (!postId || !text) return;
    safe(() => chrome.storage.local.set({ eaPending: { postId, text, auto: !!e.data.auto, ts: Date.now() } }, () => {
      window.postMessage({ type: "EA_FILL_OK" }, "*");
    }));
  }
  if (e.data.type === "EA_DELETE") {
    const postId = String(e.data.postId || "").replace(/\D/g, "");
    const text = String(e.data.text || "").slice(0, 1250);
    if (!postId || !text) return;
    safe(() => chrome.storage.local.set({ eaDelete: { postId, text, ts: Date.now() } }, () => {
      window.postMessage({ type: "EA_DELETE_OK" }, "*");
    }));
  }
  if (e.data.type === "EA_FIND") {
    const job = e.data.job || {};
    safe(() => chrome.storage.local.set({ eaFind: { settings: job.settings || {}, level: Number(job.level) || 80, max: Math.min(10, Number(job.max) || 6), seen: (job.seen || []).slice(0, 300), queries: (job.queries || []).filter((u) => /^https:\/\/www\.linkedin\.com\/search\/results\/content\//.test(u)).slice(0, 2), ts: Date.now() } }, () => {
      window.postMessage({ type: "EA_FIND_OK" }, "*");
    }));
  }
  if (e.data.type === "EA_OPEN") {
    const url = String(e.data.url || "");
    safe(() => chrome.runtime.sendMessage({ type: "open", url }, () => void chrome.runtime.lastError));
  }
  if (e.data.type === "EA_SYNC") {
    safe(() => chrome.storage.local.get(["eaPosted", "eaDeleted", "eaFound", "eaFailed"], ({ eaPosted = [], eaDeleted = [], eaFound = null, eaFailed = [] }) => {
      if (eaFailed.length) { window.postMessage({ type: "EA_FAILED", items: eaFailed }, "*"); chrome.storage.local.set({ eaFailed: [] }); }
      if (eaPosted.length) window.postMessage({ type: "EA_POSTED", items: eaPosted }, "*");
      if (eaDeleted.length) window.postMessage({ type: "EA_DELETED", items: eaDeleted }, "*");
      if (eaFound) window.postMessage({ type: "EA_FOUND", data: eaFound }, "*");
      if (eaPosted.length || eaDeleted.length || eaFound) chrome.storage.local.set({ eaPosted: [], eaDeleted: [], eaFound: null });
    }));
  }
}
window.addEventListener("message", onMessage);
