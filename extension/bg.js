// Turns LinkedIn short links (lnkd.in/...) into the full post link, so Engage knows the post ID.
chrome.runtime.onMessage.addListener((msg, _sender, send) => {
  if (msg && msg.type === "resolve" && /^https:\/\/(lnkd\.in|www\.linkedin\.com)\//.test(msg.url || "")) {
    fetch(msg.url, { redirect: "follow", credentials: "include" })
      .then((r) => send({ url: r.url }))
      .catch(() => send({ url: null }));
    return true;
  }
});

// Laptop posts comments approved on the phone: open the post in a background tab, close it when finished.
chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (msg && msg.type === "open" && /^https:\/\/www\.linkedin\.com\/feed\/update\//.test(msg.url || "")) {
    chrome.tabs.create({ url: msg.url, active: false }, (t) => send({ ok: !!t }));
    return true;
  }
  if (msg && msg.type === "closeMe" && sender.tab && sender.tab.id) {
    setTimeout(() => chrome.tabs.remove(sender.tab.id).catch(() => {}), 2500);
  }
});
