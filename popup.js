const $ = (id) => document.getElementById(id);
let lastAudit = null;

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function setStatus(msg) {
  const el = $('status');
  if (!msg) { el.classList.add('hidden'); return; }
  el.textContent = msg;
  el.classList.remove('hidden');
}

function setBusy(busy) {
  ['btnAudit', 'btnLinks'].forEach((id) => { $(id).disabled = busy; });
}

/* ---------------- SEO AUDIT ---------------- */

function auditPage() {
  const h1s = Array.from(document.querySelectorAll('h1'));
  const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6'));
  const counts = {};
  for (const h of headings) {
    const t = h.textContent.trim().replace(/\s+/g, ' ');
    if (t) counts[t] = (counts[t] || 0) + 1;
  }
  const duplicateHeadings = Object.entries(counts)
    .filter(([, c]) => c > 1)
    .map(([text, count]) => ({ text: text.slice(0, 120), count }));

  const imgs = Array.from(document.images);
  const noAlt = imgs.filter((i) => !i.hasAttribute('alt') || !i.getAttribute('alt').trim());
  const metaDesc = document.querySelector('meta[name="description"]');
  const descContent = metaDesc ? (metaDesc.getAttribute('content') || '').trim() : '';

  return {
    url: location.href,
    title: document.title,
    titleLen: document.title.trim().length,
    h1Count: h1s.length,
    headingCount: headings.length,
    duplicateHeadings,
    imagesTotal: imgs.length,
    imagesNoAltCount: noAlt.length,
    imagesNoAltSample: noAlt.slice(0, 3).map((i) => (i.currentSrc || i.src || '').slice(0, 100)),
    hasMetaDesc: !!descContent,
    metaDescLen: descContent.length,
  };
}

function renderAudit(a) {
  lastAudit = a;
  const checks = [
    {
      pass: a.h1Count === 1,
      warn: a.h1Count > 1,
      title: a.h1Count === 0 ? 'Missing H1 tag'
           : a.h1Count > 1 ? `Multiple H1 tags (${a.h1Count})`
           : 'Single H1 tag ✓',
      detail: a.h1Count > 1 ? `Keep one; move extras to H2.` : (a.h1Count ? '' : 'Every page needs exactly one H1.'),
    },
    {
      pass: a.hasMetaDesc && a.metaDescLen >= 50 && a.metaDescLen <= 160,
      warn: a.hasMetaDesc,
      title: !a.hasMetaDesc ? 'Missing meta description'
           : (a.metaDescLen < 50 || a.metaDescLen > 160) ? `Meta description length: ${a.metaDescLen} chars`
           : `Meta description OK (${a.metaDescLen} chars)`,
      detail: (!a.hasMetaDesc || a.metaDescLen < 50 || a.metaDescLen > 160)
        ? 'Ideal length is 50–160 characters.' : '',
    },
    {
      pass: a.duplicateHeadings.length === 0,
      title: a.duplicateHeadings.length
        ? `${a.duplicateHeadings.length} duplicate heading text${a.duplicateHeadings.length > 1 ? 's' : ''}`
        : 'No duplicate headings',
      detail: a.duplicateHeadings.length
        ? `<ul>${a.duplicateHeadings.slice(0, 3).map((d) => `<li>"${d.text}" ×${d.count}</li>`).join('')}</ul>` : '',
    },
    {
      pass: a.imagesNoAltCount === 0,
      warn: a.imagesNoAltCount > 0 && a.imagesNoAltCount / Math.max(a.imagesTotal, 1) < 0.2,
      title: a.imagesNoAltCount === 0
        ? `All ${a.imagesTotal} images have alt text`
        : `${a.imagesNoAltCount}/${a.imagesTotal} images missing alt text`,
      detail: a.imagesNoAltSample.length
        ? `<ul>${a.imagesNoAltSample.map((s) => `<li>${s || '(empty src)'}</li>`).join('')}</ul>` : '',
    },
    {
      pass: a.titleLen >= 10 && a.titleLen <= 60,
      warn: a.titleLen > 0,
      title: `Title: "${(a.title || '(empty)').slice(0, 50)}" (${a.titleLen} chars)`,
      detail: (a.titleLen < 10 || a.titleLen > 60) ? 'Ideal title length is 10–60 characters.' : '',
    },
  ];

  const failed = checks.filter((c) => !c.pass && !c.warn).length;
  const warned = checks.filter((c) => c.warn).length;
  const score = Math.max(0, 100 - failed * 25 - warned * 10);
  $('score').textContent = score;
  $('score').className = 'score ' + (score >= 80 ? 'good' : score >= 50 ? 'ok' : 'bad');
  $('scoreWrap').classList.remove('hidden');

  $('results').innerHTML = checks.map((c) => `
    <div class="check ${c.pass ? 'pass' : c.warn ? 'warn' : 'fail'}">
      <span class="badge">${c.pass ? '✔' : c.warn ? '⚠' : '✖'}</span>
      <div>
        <div class="title">${c.title}</div>
        ${c.detail ? `<div class="detail">${c.detail}</div>` : ''}
      </div>
    </div>`).join('');
  $('btnCopy').classList.remove('hidden');
}

$('btnAudit').addEventListener('click', async () => {
  setBusy(true);
  setStatus('Auditing page…');
  try {
    const tab = await getActiveTab();
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: auditPage });
    if (!res || !res.result) throw new Error('Could not read the page.');
    renderAudit(res.result);
    setStatus('');
  } catch (e) {
    setStatus('⚠ ' + e.message + ' (chrome:// and Web Store pages are off-limits.)');
  } finally {
    setBusy(false);
  }
});

/* ---------------- LINK SCAN ---------------- */

$('btnLinks').addEventListener('click', async () => {
  setBusy(true);
  setStatus('Scanning page links…');
  try {
    const tab = await getActiveTab();
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    await chrome.tabs.sendMessage(tab.id, { type: 'XRAY_SCAN_LINKS' });
  } catch (e) {
    setStatus('⚠ ' + e.message);
    setBusy(false);
  }
});

$('btnClear').addEventListener('click', async () => {
  const tab = await getActiveTab();
  try { await chrome.tabs.sendMessage(tab.id, { type: 'XRAY_CLEAR' }); } catch {}
  chrome.action.setBadgeText({ tabId: tab.id, text: '' });
  $('btnClear').classList.add('hidden');
});

// Progress / completion messages from the background worker
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'XRAY_PROGRESS') {
    setStatus(`Checking links… ${msg.done}/${msg.total}`);
  }
  if (msg.type === 'XRAY_DONE') {
    setBusy(false);
    setStatus(`✅ Done: ${msg.broken} broken · ${msg.insecure} non-SSL · ${msg.redirected} redirecting (of ${msg.total} unique links)`);
    if (msg.broken > 0 || msg.insecure > 0 || msg.redirected > 0) {
    $('btnClear').classList.remove('hidden');
}
  }
});

/* ---------------- COPY SUMMARY ---------------- */

$('btnCopy').addEventListener('click', async () => {
  if (!lastAudit) return;
  const a = lastAudit;
  const lines = [
    `SEO Audit — ${a.url}`,
    `Title: "${a.title}" (${a.titleLen} chars)`,
    `H1: ${a.h1Count === 1 ? 'OK' : a.h1Count === 0 ? 'MISSING' : `${a.h1Count} H1s (should be 1)`}`,
    `Meta description: ${a.hasMetaDesc ? `${a.metaDescLen} chars` : 'MISSING'}`,
    `Duplicate headings: ${a.duplicateHeadings.length}`,
    `Images missing alt: ${a.imagesNoAltCount}/${a.imagesTotal}`,
  ];
  await navigator.clipboard.writeText(lines.join('\n'));
  $('btnCopy').textContent = '✅ Copied!';
  setTimeout(() => { $('btnCopy').textContent = '📋 Copy audit summary'; }, 1500);
});
