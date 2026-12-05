/* Content script: collects links, receives results, highlights them on the page. */

const MARK = 'data-xray-processed';

function absHref(a) {
  try { return new URL(a.getAttribute('href'), location.href).href; }
  catch { return null; }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'XRAY_SCAN_LINKS') {
    const seen = new Set();
    const links = [];
    for (const a of document.querySelectorAll('a[href]')) {
      const href = absHref(a);
      if (!href || !/^https?:/.test(href)) continue;
      if (seen.has(href)) continue;
      seen.add(href);
      links.push(href);
      if (links.length >= 500) break;
    }
    chrome.runtime.sendMessage({ type: 'XRAY_CHECK_LINKS', links });
  }

  if (msg.type === 'XRAY_HIGHLIGHT') {
    const map = new Map(msg.results.map((r) => [r.url, r]));
    for (const a of document.querySelectorAll('a[href]')) {
      if (a.hasAttribute(MARK)) continue;
      const href = absHref(a);
      const r = href && map.get(href);
      if (!r) continue;
      a.setAttribute(MARK, '1');
      a.style.transition = 'outline-color .3s';
      if (r.broken) {
        a.style.outline = '3px solid #ff0033';
        a.style.backgroundColor = 'rgba(255, 0, 51, 0.18)';
        a.title = `✖ Broken link (${r.status === 0 ? 'unreachable' : 'HTTP ' + r.status}) — SEO X-Ray`;
      } else if (r.insecure) {
        a.style.outline = '3px dashed #ff0033';
        a.title = '⚠ Non-SSL (http://) link — SEO X-Ray';
      } else if (r.redirected) {
        a.style.outline = '3px solid #f59e0b';
        a.title = `↪ Redirects to ${r.finalUrl} — SEO X-Ray`;
      }
    }
  }

  if (msg.type === 'XRAY_CLEAR') {
    for (const a of document.querySelectorAll(`a[${MARK}]`)) {
      a.removeAttribute(MARK);
      a.style.outline = '';
      a.style.backgroundColor = '';
      if (a.title.includes('SEO X-Ray')) a.title = '';
    }
  }
});
