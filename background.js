/* Background service worker: checks link statuses so we bypass page CORS. */

const CONCURRENCY = 6;
const TIMEOUT_MS = 8000;
const MAX_LINKS = 500;

async function checkUrl(url) {
  const insecure = url.startsWith('http://');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let status = 0, redirected = false, finalUrl = url;
  try {
    for (const method of ['HEAD', 'GET']) {
      try {
        const res = await fetch(url, {
          method,
          redirect: 'follow',
          signal: ctrl.signal,
          cache: 'no-store',
          headers: method === 'GET' ? { Range: 'bytes=0-0' } : {},
        });
        status = res.status;
        finalUrl = res.url;
        redirected = new URL(res.url).href !== new URL(url).href;
        break; // HEAD worked, no need for GET
      } catch (e) {
        if (method === 'HEAD') continue; // some servers reject HEAD; retry as GET
        status = 0; // network error / timeout / blocked
      }
    }
  } finally {
    clearTimeout(timer);
  }
  return { url, status, finalUrl, redirected, insecure, broken: status === 0 || status >= 400 };
}

async function checkLinks(links, tabId) {
  const results = [];
  let idx = 0, done = 0;
  async function worker() {
    while (idx < links.length) {
      const url = links[idx++];
      results.push(await checkUrl(url));
      done++;
      if (done % 10 === 0 || done === links.length) {
        chrome.runtime.sendMessage({ type: 'XRAY_PROGRESS', done, total: links.length }).catch(() => {});
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const broken = results.filter((r) => r.broken);
  const insecure = results.filter((r) => r.insecure && !r.broken);
  const redirected = results.filter((r) => r.redirected && !r.broken);

  chrome.tabs.sendMessage(tabId, { type: 'XRAY_HIGHLIGHT', results }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#dc2626' });
  chrome.action.setBadgeText({ tabId, text: broken.length ? String(broken.length) : '' });
  chrome.runtime.sendMessage({
    type: 'XRAY_DONE',
    total: results.length,
    broken: broken.length,
    insecure: insecure.length,
    redirected: redirected.length,
  }).catch(() => {});
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === 'XRAY_CHECK_LINKS' && sender.tab) {
    const links = msg.links.slice(0, MAX_LINKS);
    checkLinks(links, sender.tab.id); // fire and forget
    return true;
  }
});
