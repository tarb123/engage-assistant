// Uploads one file from the browser straight to Vercel Blob, the same way @vercel/blob/client upload() does,
// without needing a build step. Our server (handleUploadUrl) hands out a short-lived client token first.
// Usage: const blob = await blobUpload(file, { pathname, handleUploadUrl, access, onProgress })  -> { url, pathname, ... }
(function () {
  'use strict';
  const API = 'https://vercel.com/api/blob';
  const API_VERSION = '13';
  const PART = 8 * 1024 * 1024; // Blob's own part size
  const PARALLEL = 3;

  async function clientToken(handleUploadUrl, pathname, multipart) {
    const r = await fetch(handleUploadUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'blob.generate-client-token', payload: { pathname, clientPayload: null, multipart } }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.clientToken) throw new Error(j.error || 'Could not start the upload.');
    return j.clientToken;
  }

  async function call(path, init, token, tries) {
    const storeId = token.split('_')[3] || '';
    for (let attempt = 0; ; attempt++) {
      let r;
      try {
        r = await fetch(API + path, {
          ...init,
          headers: {
            authorization: 'Bearer ' + token,
            'x-api-version': API_VERSION,
            'x-vercel-blob-store-id': storeId,
            'x-api-blob-request-id': storeId + ':' + Date.now() + ':' + Math.floor(performance.now()),
            'x-api-blob-request-attempt': String(attempt),
            ...init.headers,
          },
        });
      } catch (e) { r = null; }
      if (r && r.ok) return r.json();
      const retry = !r || r.status >= 500 || r.status === 429;
      if (!retry || attempt >= (tries || 3)) {
        const msg = r ? ((await r.json().catch(() => ({}))).error || {}).message : '';
        throw new Error(msg || 'The upload stopped' + (r ? ' (' + r.status + ')' : '') + '. Check your internet and try again.');
      }
      await new Promise((res) => setTimeout(res, 800 * (attempt + 1)));
    }
  }

  window.blobUpload = async function (file, o) {
    const multipart = file.size > PART;
    const token = await clientToken(o.handleUploadUrl, o.pathname, multipart);
    const q = '?' + new URLSearchParams({ pathname: o.pathname });
    const base = { 'x-vercel-blob-access': o.access || 'private', 'x-content-type': o.contentType || file.type };
    const progress = (n) => { if (o.onProgress) try { o.onProgress(Math.min(1, n / file.size)); } catch (e) {} };
    progress(0);
    if (!multipart) { const b = await call('/' + q, { method: 'PUT', headers: base, body: file }, token); progress(file.size); return b; }

    const mpu = await call('/mpu' + q, { method: 'POST', headers: { ...base, 'x-mpu-action': 'create' } }, token);
    const count = Math.ceil(file.size / PART), done = [];
    let next = 0, sent = 0;
    async function worker() {
      while (next < count) {
        const i = next++, chunk = file.slice(i * PART, Math.min(file.size, (i + 1) * PART));
        const r = await call('/mpu' + q, {
          method: 'POST',
          headers: { ...base, 'x-mpu-action': 'upload', 'x-mpu-key': encodeURIComponent(mpu.key), 'x-mpu-upload-id': mpu.uploadId, 'x-mpu-part-number': String(i + 1) },
          body: chunk,
        }, token);
        done.push({ partNumber: i + 1, etag: r.etag });
        sent += chunk.size; progress(sent);
      }
    }
    await Promise.all(Array.from({ length: Math.min(PARALLEL, count) }, worker));
    done.sort((a, b) => a.partNumber - b.partNumber);
    return call('/mpu' + q, {
      method: 'POST',
      headers: { ...base, 'content-type': 'application/json', 'x-mpu-action': 'complete', 'x-mpu-upload-id': mpu.uploadId, 'x-mpu-key': encodeURIComponent(mpu.key) },
      body: JSON.stringify(done),
    }, token);
  };
})();
