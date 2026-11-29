# Privacy Policy — Anti-Affiliate Guard

**Effective Date:** November 26, 2026

Anti-Affiliate Guard is a privacy-first browser extension designed to detect and neutralize affiliate links, cross-site tracking parameters, and malicious redirectors locally on your device.

## 1. Data Collection

**We do not collect, store, transmit, sell, or share any personal data, browsing history, or analytics.**

- **Zero External Network Requests:** Anti-Affiliate Guard operates 100% offline inside your browser using a bundled local ruleset (`data/default-rules.json`). It does not phone home, load remote scripts, or send visited URLs to any server.
- **Zero Telemetry or Tracking:** The extension contains no analytics SDKs, crash reporters, or usage beacons.

## 2. Local Storage Usage

The extension uses browser-provided storage APIs strictly on your device:

- **`chrome.storage.local`**: Stores your preferences (operating mode, feature toggles, whitelisted sites, custom domains/parameters, and aggregate neutralized link count). You can export, import, or reset these settings at any time in the extension popup.
- **`chrome.storage.session`**: Temporarily holds per-tab detected link summaries in memory for the current browser session so the popup link inspector and toolbar badge stay accurate when the Manifest V3 service worker sleeps. Session data is automatically cleared when the tab or browser closes.

## 3. Permissions Justification

- **`http://*/*` and `https://*/*` content script access**: Required solely to inspect link elements (`<a>`, `<area>`, `[data-href]`) locally on pages you visit, strip tracking parameters, and block malicious/affiliate redirects in real time.
- **`storage`**: Saves your local configuration and per-tab inspection summaries.
- **`tabs` / `activeTab`**: Reads the active tab's hostname to support per-site whitelisting, toolbar badge counts, and the live link inspector.
- **`contextMenus`**: Provides quick right-click menu actions (pause/resume globally, toggle protection on the current site, or open the dashboard).

## 4. Third-Party Services

Anti-Affiliate Guard does not integrate with any third-party APIs, ad networks, or external data processors.

## 5. Contact

For questions or security reports, please open an issue on the project's public repository ([github.com/eternal-debug/anti-affiliate-guard/issues](https://github.com/eternal-debug/anti-affiliate-guard/issues)) or contact the developer via the support email listed on the Chrome Web Store listing.
