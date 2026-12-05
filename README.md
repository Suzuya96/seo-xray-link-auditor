# SEO X-Ray & Link Auditor

A Manifest V3 Chrome extension for quick on-page SEO checks and live page link inspection before outreach or audits.

Built with help from Kimi.

## Features

### 1. 1-Click On-Page SEO X-Ray
- Checks for missing or multiple `<h1>` tags
- Detects duplicate heading texts across `H1`–`H6`
- Flags images missing `alt` text (including sample URLs)
- Checks meta description presence and character length (ideal: 50–160 characters) and page title length
- Calculates an overall 0–100 score and copies a formatted summary to the clipboard

### 2. Broken Link & Redirect Highlighter
- Scans unique `http`/`https` links on the active page (up to 500 links, 6 concurrent checks, 8-second timeout)
- Uses a background service worker to check link statuses across origins without page CORS restrictions
- Highlights links directly on the page:
  - Solid red outline: broken or unreachable link (with a badge count on the extension icon)
  - Dashed red outline: non-SSL `http://` link
  - Orange outline: redirect to a different URL
- Includes a **Clear highlights** button to remove outlines and reset the badge

## How to Install (Developer Mode)
1. Click the green **Code** button on this repository and select **Download ZIP** (or clone the repository).
2. Extract the ZIP archive on your computer so the folder contains `manifest.json` and the `icons/` directory.
3. Open Chrome or a Chromium-based browser and go to `chrome://extensions`.
4. Turn on **Developer mode** in the top-right corner.
5. Click **Load unpacked** and select the extracted extension folder.
6. Pin **SEO X-Ray & Link Auditor** to your toolbar and click it on any standard webpage to run an audit or scan links.

## Notes & Limitations
- Restricted browser pages such as `chrome://`, Chrome Web Store pages, and PDF viewers cannot be scripted or scanned.
- Some websites block `HEAD` requests or automated requests; the extension retries with a `GET` request and only marks a link broken if both fail. Occasional false positives can still occur behind strict firewalls or bot protection—hover over a highlighted link to inspect its status detail.
- Redirects are flagged when the final resolved URL differs from the original `href`.

## Project Structure
- `manifest.json` — Manifest V3 configuration, permissions, host permissions, and background/action setup
- `popup.html`, `popup.css`, `popup.js` — Popup UI, SEO audit checks, score calculation, and clipboard copy
- `background.js` — Background service worker managing concurrent link checks, timeouts, and badge updates
- `content.js` — Content script collecting page links and applying or clearing visual highlights
- `icons/` — Extension icons (`icon16.png`, `icon48.png`, `icon128.png`)
```[cite: 11, 12, 13, 14, 15, 16, 17]
