# SEO X-Ray & Link Auditor

One extension, two audit tools for quick prospect checks before cold outreach.

## Features

**1. 1-Click On-Page SEO X-Ray** (popup)
- Flags missing or multiple H1 tags
- Duplicate heading texts (H1–H6)
- Images missing alt attributes (with sample URLs)
- Missing / wrongly-sized meta description (ideal: 50–160 chars) + title length check
- Overall 0–100 score + "Copy audit summary" button for pasting into outreach emails

**2. Broken Link & Redirect Highlighter** (runs on the live page)
- Scans every `<a href>` on the page (deduped, max 500, 6 concurrent checks, 8s timeout)
- 🟥 Solid red outline = broken (404/5xx/unreachable) — toolbar badge shows the count
- 🟥 Dashed red outline = non-SSL `http://` link
- 🟧 Orange outline = redirect chain
- "Clear highlights" removes all markings

## Install (developer mode)
1. Open `chrome://extensions` → enable **Developer mode**
2. **Load unpacked** → select this folder
3. Pin the extension, visit any site, click the icon

## Notes & limitations
- Link checks run in the background service worker with `<all_urls>` host permission,
  so they're not blocked by the page's CORS policy.
- `chrome://`, Web Store, and PDF pages can't be injected (Chrome restriction).
- Some servers block HEAD requests or bots — those links are retried as GET and
  marked broken only if both fail. A firewall block can cause false positives;
  hover the link to see the exact status.
- Redirects are detected when the final URL differs from the original.

## Files
- `manifest.json` — MV3 config (host_permissions required for link checks)
- `popup.html/css/js` — audit UI, score, copy-to-clipboard
- `background.js` — service worker: fetch queue with concurrency + timeout
- `content.js` — link collection + on-page highlighting
