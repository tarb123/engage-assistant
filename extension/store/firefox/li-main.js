// Runs in LinkedIn's own page so Engage can read the link LinkedIn copies for "Copy link to post".
(() => {
  try {
    const cb = navigator.clipboard;
    if (!cb || cb.__ea) return;
    const orig = cb.writeText.bind(cb);
    cb.writeText = (t) => { try { window.postMessage({ type: "EA_COPIED", text: String(t) }, "*"); } catch (e) {} return orig(t).catch(() => {}); };
    cb.__ea = true;
  } catch (e) {}
})();
