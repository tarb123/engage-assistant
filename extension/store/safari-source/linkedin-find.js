// Runs on LinkedIn search results ONLY when you pressed "Find matches" in Engage.
// Reads the posts on the page, rates each author against your settings, and sends the best ones to Engage.
(async () => {
  const alive = () => { try { return !!(chrome.runtime && chrome.runtime.id); } catch (e) { return false; } };
  if (!alive()) return;
  const store = chrome.storage.local;
  const { eaFind: job } = await store.get("eaFind").catch(() => ({}));
  if (!job || Date.now() - job.ts > 15 * 60 * 1000) return;
  await store.remove("eaFind");

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const bar = banner("Engage is finding like-minded posts for you. Keep this tab open, it takes about a minute.");

  await wait(3000);
  for (let i = 0; i < 4; i++) { window.scrollBy(0, 2500); await wait(1800); }
  window.scrollTo(0, 0);

  // 1. Read every post on the page
  const posts = [];
  for (const h of [...document.querySelectorAll("main h2")].filter((x) => x.innerText.trim() === "Feed post")) {
    let p = h.parentElement;
    for (let i = 0; i < 8 && p; i++) { if (p.parentElement && p.parentElement.querySelectorAll("h2").length > 1) break; p = p.parentElement; }
    if (!p) continue;
    const prof = [...p.querySelectorAll('a[href*="/in/"]')].map((a) => a.href.split("?")[0])[0];
    if (!prof) continue; // company pages are skipped
    const lines = p.innerText.split("\n").map((x) => x.trim()).filter(Boolean);
    const name = (lines[1] || "").replace(/\s+/g, " ");
    let k = 2;
    while (k < lines.length && /^•|^(1st|2nd|3rd\+?)$/.test(lines[k])) k++;
    const headline = lines[k] || "";
    const ageIdx = lines.findIndex((l) => /^\d+\s?(m|h|d|w|mo|yr)s?\b/.test(l));
    const followIdx = lines.findIndex((l, i) => i > k && /^(Follow|Connect|Message)$/.test(l));
    const start = Math.max(followIdx, ageIdx) + 1;
    const body = [];
    for (let i = start; i < lines.length; i++) {
      if (/^…\s?more$|^\.\.\.\s?more$/.test(lines[i]) || /^\d[\d,]*$/.test(lines[i])) break;
      body.push(lines[i]);
    }
    posts.push({ name, headline, profile: prof, age: ageIdx >= 0 ? lines[ageIdx].replace(/\s*•.*$/, "") : "", text: body.join("\n").slice(0, 1500), el: p });
  }

  // 2. Rate them
  const seen = new Set((job.seen || []).concat((job.found || []).map((f) => f.profile)));
  const rated = posts
    .filter((x) => !seen.has(x.profile))
    .map((x) => Object.assign(x, window.EAScore.score(x, job.settings)));
  const byPerson = new Map();
  for (const r of rated) if (!byPerson.has(r.profile) || byPerson.get(r.profile).score < r.score) byPerson.set(r.profile, r);
  const unique = [...byPerson.values()].sort((a, b) => b.score - a.score);
  const need = Math.max(0, (job.max || 6) - (job.found || []).length);
  const good = unique.filter((x) => x.score >= job.level).slice(0, need);
  const below = unique.filter((x) => x.score < job.level).slice(0, 12);
  bar.textContent = `Engage read ${posts.length} posts. ${good.length} match ${job.level}% or more. Getting their links...`;

  // 3. Get each good post's link (via LinkedIn's own "Copy link to post")
  let copied = null;
  window.addEventListener("message", (e) => { if (e.source === window && e.data && e.data.type === "EA_COPIED") copied = e.data.text; });
  const found = (job.found || []).slice();
  for (const g of good) {
    try {
      const menu = g.el.querySelector('button[aria-label^="Open control menu"]');
      if (!menu) continue;
      g.el.scrollIntoView({ block: "center" });
      await wait(600);
      copied = null;
      let item = null;
      for (let t = 0; t < 4 && !item; t++) {
        menu.click();
        for (let j = 0; j < 6 && !item; j++) { await wait(300); item = [...document.querySelectorAll('[role="menuitem"]')].find((e) => vis(e) && /Copy link to post/i.test(e.innerText)); }
        if (!item) await wait(800);
      }
      if (!item) continue;
      item.click();
      for (let j = 0; j < 15 && !copied; j++) await wait(200);
      if (!copied) continue;
      const res = await chrome.runtime.sendMessage({ type: "resolve", url: copied.split("?")[0] }).catch(() => null);
      const full = (res && res.url) || copied;
      const m = /(share|ugcPost|activity)[-:](\d{15,20})/.exec(full);
      if (!m) continue;
      found.push({
        name: g.name, headline: g.headline, profile: g.profile, age: g.age, about: g.text.slice(0, 600), text: g.text,
        score: g.score, reason: g.reason, urn: `urn:li:${m[1]}:${m[2]}`, post: full.split("?")[0],
      });
      document.body.click();
      await wait(500);
    } catch (e) {}
  }

  if (!alive()) return;
  const allBelow = (job.below || []).concat(below.map((b) => ({ name: b.name, headline: b.headline, profile: b.profile, score: b.score, why: b.reason }))).slice(0, 15);
  const read = (job.read || 0) + posts.length;
  // Not enough yet? Try the next search (at most 3 searches per run).
  if (found.length < (job.max || 6) && (job.queries || []).length) {
    const [next, ...rest] = job.queries;
    await store.set({ eaFind: Object.assign({}, job, { ts: Date.now(), queries: rest, found, below: allBelow, read }) });
    bar.textContent = `Found ${found.length} so far. Trying one more search...`;
    await wait(2000);
    location.href = next;
    return;
  }
  await store.set({
    eaFound: {
      ts: Date.now(),
      items: found,
      below: allBelow,
      read,
    },
  });
  bar.textContent = found.length
    ? `Done. ${found.length} like-minded ${found.length === 1 ? "post is" : "posts are"} now in your Engage app. This tab closes in a few seconds.`
    : `Done. No one reached ${job.level}% today (read ${read} posts). Try a wider match or other settings. This tab closes in a few seconds.`;
  await wait(5000);
  window.close();

  function banner(msg) {
    const d = document.createElement("div");
    d.setAttribute("role", "status");
    d.style.cssText = "position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:99999;max-width:600px;width:calc(100% - 32px);background:#1A4FBF;color:#fff;font:600 14px/1.5 system-ui,sans-serif;padding:12px 16px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.25)";
    d.textContent = msg;
    document.body.appendChild(d);
    return d;
  }
})().catch(() => {});
