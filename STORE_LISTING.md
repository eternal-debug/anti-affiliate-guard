# Chrome Web Store & Edge Add-ons Submission Guide

## 1. Build the Store Package

Run the production packager (runs automated tests, validates Manifest V3 compliance, and packages only runtime extension files):

```bash
node scripts/package.js
```

Output archive: `dist/anti-affiliate-guard-v1.5.0.zip`

## 2. Store Listing Copy

- **Extension Name:** `Anti-Affiliate Guard`
- **Short Summary (129 chars, <= 132 limit):**
  `Link Safety & Sanitization: protect links from hidden affiliate redirectors, clickbait, tracking parameters, and unsafe URLs offline.`
- **Category:** `Privacy & Security` (or `Productivity`)
- **Language:** `Vietnamese (Default), English`

### Detailed Description (Ready to Paste)

> Anti-Affiliate Guard is a Link Safety & Sanitization extension that protects and cleans web links against hidden affiliate redirects, malicious redirect chains, social clickbait traps, and cross-site tracking parameters — 100% locally in your browser.
>
> **Single Purpose — Link Safety & Sanitization:**
> - **Hidden Affiliate & Redirector Protection:** Detects and neutralizes affiliate redirect domains, disguised referral parameters, and multi-hop redirect shims before you navigate, with a hover preview showing the clean destination URL.
> - **Silent URL Sanitization & Tracker Removal:** Automatically strips cross-site click and tracking parameters (such as `fbclid`, `gclid`, `gbraid`, `wbraid`, `ttclid`, `msclkid`, `utm_*` affiliate tags, and `<a ping>` beacons) to keep destination links clean and privacy-safe.
> - **Malicious Redirect, Clickbait & Threat Guard:** Intercepts `<meta refresh>` and 302 redirect bridges, fake preview/clickbait cards, adware shortlink lockers, phishing impersonation links, and unsolicited betting spam using local defensive rulesets.
> - **Smart First-Party Ecosystem Exemption:** Preserves normal navigation across first-party sister domains while still unwrapping outbound redirect wrappers to inspect the final destination.
> - **Three Flexible Operating Modes:**
>   - **Hard Disable (Default):** Neutralizes detected affiliate and unsafe links with hover destination preview and `Alt + Click` / "Open Clean" options.
>   - **Clean & Strip:** Removes tracking and affiliate parameters while keeping direct destination links clickable.
>   - **Highlight Only:** Passive visual inspection with non-blocking badges.
> - **Live Link Inspector & Custom Rules:** Search and filter intercepted links on the active page, manage custom domains/wildcards/parameters, whitelist trusted sites, and export/import JSON backups.
> - **100% Offline & Zero Telemetry:** All rules run locally on your device. No browsing history or user data is ever collected or transmitted.

## 3. Chrome Web Store Privacy Practices & Permission Justifications

### Single Purpose Statement
> Link Safety & Sanitization: Protect and sanitize web links against hidden affiliate links, malicious redirects, clickbait traps, and cross-site tracking parameters — 100% locally in the browser.

### Permission Justifications (for CWS Review Form)
- **`storage`**: Stores user preferences (operating mode, toggles, whitelist, custom rules, lifetime counter) in `chrome.storage.local` and per-tab inspection summaries in `chrome.storage.session`.
- **`tabs`**: Reads the active tab's URL/hostname for per-site whitelisting, tab badge updates, and communicating rescan/settings changes to the active tab's content script.
- **`contextMenus`**: Adds right-click convenience items to pause/resume protection globally, toggle protection on the current site, or open the full dashboard.
- **Content script host access (`http://*/*`, `https://*/*`)**: Required so the local content script can scan anchor links on web pages, strip tracking parameters, unwrap outbound redirectors, and display optional inline badges/tooltips.
- **Remote Code**: `No, I am not using Remote code` (all JS, CSS, and `data/default-rules.json` are bundled inside the package).

### Data Usage Disclosures
- **Does not collect or transmit any user data.** Host `PRIVACY_POLICY.md` at a public HTTPS URL (e.g., GitHub Pages or `https://github.com/eternal-debug/anti-affiliate-guard/blob/main/PRIVACY_POLICY.md`) and enter that URL in the Chrome Web Store Developer Dashboard. (Note: any Support Email entered on the CWS Developer Dashboard is publicly displayed on the store page.)

## 4. Store Visual Assets Checklist
- [x] Extension icons: `16x16`, `32x32`, `48x48`, `128x128` PNGs in `icons/`
- [ ] Store promo screenshots (`1280x800` or `640x400` PNG/JPEG — capture popup, full dashboard, and tooltip inspection on `test/test-page.html`)
- [ ] Small promo tile (`440x280` PNG/JPEG)

## 5. Reviewer Notes / Test Instructions

- **Local Defensive Blocklists Only (`gamblingSpamPatterns` & `phishingPatterns`):**
  - The pattern lists `gamblingSpamPatterns` and `phishingPatterns` bundled in `data/default-rules.json` and `content/detector.js` are strictly **local defensive blocklists** used to detect, block, and warn users against unsolicited betting spam and phishing/impersonation links.
  - The extension does **not** promote, advertise, endorse, or facilitate gambling, betting, or any financial services.
- **100% Offline Processing:**
  - Every URL inspection, parameter sanitization, and blocklist check executes 100% offline inside the browser using bundled static rules. There are no external network requests, no remote rule fetches, no analytics, and no telemetry.
- **How to Test:**
  1. Load the unpacked extension (or install the store zip) in Chrome.
  2. Open any webpage containing tracking parameters (e.g., `?fbclid=test123`, `?gclid=test456`, `?tag=sample-20`) or open the bundled `test/test-page.html` fixture.
  3. Hover over a flagged link to inspect the destination URL, clean URL, and triggered rule, or click the extension toolbar icon to view the Link Inspector and switch between **Hard Disable**, **Clean & Strip**, and **Highlight Only** modes.
  4. Verify in DevTools Network tab that the extension makes zero outbound network requests during scanning or popup interaction.
