// Runs on LinkedIn.
// 1) If you just approved a comment for this post, writes it into the comment box (never presses Post).
// 2) Watches the page: only when the comment really appears under the post is it marked as commented.
(async () => {
  // If the extension is reloaded while this page is open, this copy is disconnected: stop quietly.
  const alive = () => { try { return !!(chrome.runtime && chrome.runtime.id); } catch (e) { return false; } };
  if (!alive()) return;
  const api = globalThis.browser || chrome;
  const raw = api.storage.local;
  const store = {
    get: (k) => (alive() ? raw.get(k).catch(() => ({})) : Promise.resolve({})),
    set: (v) => (alive() ? raw.set(v).catch(() => {}) : Promise.resolve()),
    remove: (k) => (alive() ? raw.remove(k).catch(() => {}) : Promise.resolve()),
  };
  // Phones (Firefox on Android, Safari on iPhone) show LinkedIn's mobile layout: no <main>, tap instead of click.
  const phone = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const root = () => document.querySelector("main") || document.body;
  const PASTE_TIP = phone ? 'tap "Add a comment", press and hold, tap Paste, then tap Post.' : 'click "Add a comment", press Ctrl+V, then click Comment.';
  const DONE_TIP = phone ? "Your comment is written in the box. Tap Post to publish it." : "Your comment is written in the box. Click the blue Comment button to post it.";
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const label = (e) => [e.getAttribute("aria-label"), e.getAttribute("aria-placeholder"), e.getAttribute("data-placeholder"), e.getAttribute("placeholder")].filter(Boolean).join(" ");
  // LinkedIn changes its comment editor often (role="textbox" or not, Quill, ProseMirror/tiptap).
  // Take any visible editable box, preferring one labelled for comments.
  const findEditor = () => {
    const eds = [...document.querySelectorAll('[contenteditable="true"], [contenteditable="plaintext-only"], .ql-editor, .ProseMirror, textarea')]
      .filter((e) => vis(e) && (e.tagName === "TEXTAREA" || e.isContentEditable) && !e.closest(".msg-overlay-list-bubble, .msg-overlay-conversation-bubble, [class*='msg-form'], header"));
    return eds.find((e) => /comment|reply/i.test(label(e) + " " + (e.closest("form, [class*='comment']") ? "comment" : ""))) || null;
  };
  // Open the comment box: click "Add a comment..." or the Comment button under the post.
  const openBox = () => {
    const els = [...root().querySelectorAll('[role="button"], button, [placeholder], [aria-placeholder], [data-placeholder], div, span')].filter(vis);
    const add = els.find((e) => e.children.length < 3 && (/^add a comment/i.test((e.innerText || "").trim()) || /add a comment/i.test(label(e))));
    if (add) { add.click(); add.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); return true; }
    const btn = [...root().querySelectorAll("button, a[role='button']")].find((b) => vis(b) && /^comment\b/i.test(b.getAttribute("aria-label") || b.innerText.trim()));
    if (btn) { btn.click(); return true; }
    return false;
  };
  // Write text so LinkedIn's editor notices it (typing, then paste, then direct).
  const writeText = (ed, text) => {
    const got = () => (ed.tagName === "TEXTAREA" ? ed.value : ed.innerText).trim().length > 0;
    ed.focus();
    if (ed.tagName === "TEXTAREA") {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(ed, text);
      ed.dispatchEvent(new Event("input", { bubbles: true }));
      return got();
    }
    if (!got()) { try { document.execCommand("insertText", false, text); } catch (e) {} }
    if (!got()) {
      try {
        const dt = new DataTransfer(); dt.setData("text/plain", text);
        ed.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      } catch (e) {}
    }
    if (!got()) {
      const para = document.createElement("p"); para.textContent = text;
      ed.replaceChildren(para);
      ed.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
    }
    return got();
  };

  // Delete request approved in the app
  const { eaDelete: del } = await store.get("eaDelete");
  if (del && Date.now() - del.ts < 10 * 60 * 1000 && location.href.includes(del.postId)) {
    await store.remove("eaDelete");
    await deleteComment(del);
    return;
  }

  const { eaPending: p, eaWatch: w0 } = await store.get(["eaPending", "eaWatch"]);
  let watch = null;
  // LinkedIn may redirect a few times before the post page settles: wait up to 20 seconds for the right page.
  const onPost = async (id) => { for (let i = 0; i < 40; i++) { if (location.href.includes(id) || document.documentElement.innerHTML.includes(id)) return true; await wait(500); } return false; };
  const fresh = p && Date.now() - p.ts < 10 * 60 * 1000;

  if (fresh && (await onPost(p.postId))) {
    if (!p.auto) banner("Engagement Assistant: writing your comment...");
    let editor = null;
    for (let i = 0; i < 40 && !editor; i++) {
      editor = findEditor();
      if (!editor && (i === 2 || i === 10 || i === 20)) { openBox(); await wait(400); editor = findEditor(); }
      if (!editor) await wait(500);
    }
    await store.remove("eaPending");
    const fail = async (why) => {
      if (!p.auto) return;
      const { eaFailed = [] } = await store.get("eaFailed");
      eaFailed.push({ postId: p.postId, why, at: new Date().toISOString() });
      await store.set({ eaFailed });
      await store.remove("eaWatch");
      try { api.runtime.sendMessage({ type: "closeMe" }); } catch (e) {}
    };
    if (!editor) {
      if (p.auto) { await fail("comment box not found"); return; }
      banner("Could not find the comment box. Your comment is already copied: " + PASTE_TIP + "\n\n" + p.text, true);
    } else {
      editor.scrollIntoView({ block: "center" });
      if (!writeText(editor, p.text)) {
        if (p.auto) { await fail("could not write in the comment box"); return; }
        banner("Could not write in the comment box. Your comment is already copied: " + PASTE_TIP + "\n\n" + p.text, true);
      }
      // On this laptop the user clicks LinkedIn's blue Comment button. Only a comment approved on the phone (auto) is clicked for them.
      let sent = false;
      for (let i = 0; i < 16 && !sent && p.auto; i++) {
        await wait(i ? 600 : 1200);
        const btn = submitButton(editor);
        if (btn && !btn.disabled && btn.getAttribute("aria-disabled") !== "true") { realClick(btn, i); sent = true; }
      }
      if (!sent && p.auto) { await fail("Comment button not found"); return; }
      if (!p.auto) { editor.focus(); const b = submitButton(editor); if (b) b.scrollIntoView({ block: "center" }); }
      if (sent) banner("Posting your comment...");
      else if (p.auto) banner(DONE_TIP, true);
      else banner(DONE_TIP, true, "#0A66C2");
    }
    watch = { postId: p.postId, text: p.text, auto: !!p.auto, ts: Date.now() };
    await store.set({ eaWatch: watch });
  } else if (w0 && Date.now() - w0.ts < 30 * 60 * 1000 && location.href.includes(w0.postId)) {
    watch = w0;
  }
  if (!watch) return;

  // Watch for the real comment under the post (up to 30 minutes while this page is open).
  const snip = watch.text.trim().slice(0, 40);
  for (let i = 0, end = watch.auto ? 90 : 1800; i < end; i++) {
    await wait(1000);
    if (!alive()) return;
    const ed = findEditor();
    if (ed && ed.innerText.includes(snip)) continue; // still a draft in the box
    const hits = [...root().querySelectorAll("*")].filter(
      (e) => e.children.length < 3 && e.innerText && e.innerText.includes(snip) && !(ed && ed.contains(e)),
    );
    if (!hits.length) continue; // erased or not posted
    let c = hits[hits.length - 1];
    let commentUrn = null;
    for (let d = 0; c && d < 14; c = c.parentElement, d++) {
      const m = c.outerHTML.match(/urn:li:comment:\([^)]+\)/);
      if (m) { commentUrn = m[0]; break; }
    }
    const { eaPosted = [] } = await store.get("eaPosted");
    eaPosted.push({ postId: watch.postId, text: watch.text, at: new Date().toISOString(), commentUrn });
    await store.set({ eaPosted });
    await store.remove("eaWatch");
    banner("Posted. It is now marked as commented in your Engagement Assistant.");
    if (watch.auto) try { api.runtime.sendMessage({ type: "closeMe" }); } catch (e) {}
    return;
  }
  if (watch.auto) {
    const { eaFailed = [] } = await store.get("eaFailed");
    eaFailed.push({ postId: watch.postId, why: "comment did not appear", at: new Date().toISOString() });
    await store.set({ eaFailed });
    try { api.runtime.sendMessage({ type: "closeMe" }); } catch (e) {}
  }

  async function deleteComment(job) {
    const snip = job.text.trim().slice(0, 40);
    const inMain = () => {
      const ed = findEditor();
      return [...root().querySelectorAll("*")].some(
        (e) => e.children.length < 3 && e.innerText && e.innerText.includes(snip) && !(ed && ed.contains(e)),
      );
    };
    const fail = (why) => banner("Could not delete automatically (" + why + "). Click the ... next to your comment, then Delete.", true);

    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const menuDelete = () => [...document.querySelectorAll('[role="menuitem"]')].find((e) => vis(e) && e.innerText.trim() === "Delete");

    // 1. Find the "..." button on YOUR comment
    let more = null;
    for (let i = 0; i < 40 && !more; i++) {
      more = [...document.querySelectorAll('button[aria-label^="View more options for"]')].find((b) => {
        let c = b;
        for (let k = 0; k < 8 && c; k++) { c = c.parentElement; if (c && c.innerText.includes(snip)) return /\bYou\b/.test(c.innerText); }
        return false;
      });
      if (!more) await wait(500);
    }
    if (!more) return fail("comment not found");
    await wait(2000); // let LinkedIn finish loading so the button responds

    // 2. Open the menu (retry: LinkedIn ignores clicks while it is still loading) and click "Delete"
    let item = null;
    for (let i = 0; i < 8 && !item; i++) {
      more.scrollIntoView({ block: "center" });
      if (more.getAttribute("aria-expanded") !== "true") realClick(more, i);
      for (let k = 0; k < 6 && !item; k++) { await wait(300); item = menuDelete(); }
      if (!item) await wait(1000);
    }
    if (!item) return fail("menu not found");
    realClick(item, 0);

    // 3. Confirm LinkedIn's "Delete comment?" box (its Delete button)
    for (let i = 0; i < 15; i++) {
      await wait(400);
      const ok = [...document.querySelectorAll("button")].find((b) => vis(b) && b.innerText.trim() === "Delete" && b.getAttribute("role") !== "menuitem");
      if (ok) { realClick(ok, i); break; }
      if (!inMain()) break;
    }

    // 4. Check it is really gone
    for (let i = 0; i < 20; i++) {
      await wait(500);
      if (!inMain()) {
        const { eaDeleted = [] } = await store.get("eaDeleted");
        eaDeleted.push({ postId: job.postId, text: job.text, at: new Date().toISOString() });
        await store.set({ eaDeleted });
        banner("Comment deleted from LinkedIn. It is back in To do in your Engagement Assistant.");
        return;
      }
    }
    fail("still visible");
  }

  // The Comment / Post button that belongs to this comment box.
  function submitButton(editor) {
    const shown = (x) => x.offsetParent !== null && !/social-actions|comment-button|react-button/.test(x.className);
    let box = editor;
    for (let d = 0; box && d < 8; d++, box = box.parentElement) {
      const all = [...box.querySelectorAll("button")].filter(shown);
      const b = all.find((x) => /submit-button/.test(x.className)) || (d < 5 ? all.find((x) => x.type === "submit" || /^(comment|post|reply)$/i.test(x.innerText.trim())) : null);
      if (b) return b;
    }
    return null;
  }

  // LinkedIn sometimes ignores a plain click; alternate with a full mouse-style click.
  function realClick(el, attempt) {
    if (attempt % 2 === 0) { el.click(); return; }
    for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
      const E = t.startsWith("pointer") ? PointerEvent : MouseEvent;
      el.dispatchEvent(new E(t, { bubbles: true, cancelable: true, view: window }));
    }
  }

  // sticky banners are red (something needs fixing) unless a colour is given.
  function banner(msg, sticky, color) {
    document.querySelectorAll(".ea-banner").forEach((x) => x.remove());
    const d = document.createElement("div");
    d.className = "ea-banner";
    d.setAttribute("role", "status");
    d.style.cssText =
      "position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:99999;max-width:560px;width:calc(100% - 32px);" +
      "background:#1E7B46;color:#fff;font:600 14px/1.5 system-ui,sans-serif;padding:12px 44px 12px 16px;border-radius:12px;" +
      "box-shadow:0 8px 24px rgba(0,0,0,.25);white-space:pre-wrap";
    if (sticky) d.style.background = color || "#93370D";
    d.textContent = msg;
    const x = document.createElement("button");
    x.textContent = "×";
    x.setAttribute("aria-label", "Close");
    x.style.cssText = "position:absolute;top:6px;right:8px;background:none;border:0;color:#fff;font-size:22px;cursor:pointer;width:32px;height:32px";
    x.onclick = () => d.remove();
    d.appendChild(x);
    document.body.appendChild(d);
    if (!sticky) setTimeout(() => d.remove(), 12000);
  }
})().catch(() => {});
