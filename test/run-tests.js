#!/usr/bin/env node
/**
 * Anti-Affiliate Guard v1.4.0 - Comprehensive Unit & Integration Test Suite
 * Runs real VM execution against manifest.json, default-rules.json, icons,
 * content/detector.js, background/service-worker.js, and popup/popup.js.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    const res = fn();
    if (res && typeof res.then === 'function') {
      return res.then(
        () => {
          passed++;
          console.log(`  PASS  ${name}`);
        },
        (err) => {
          failed++;
          console.error(`  FAIL  ${name}\n        ${err.stack || err.message}`);
        }
      );
    }
    passed++;
    console.log(`  PASS  ${name}`);
    return Promise.resolve();
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}\n        ${err.stack || err.message}`);
    return Promise.resolve();
  }
}

// ============================================================================
// Lightweight DOM Mock for Node VM testing of detector.js
// ============================================================================
class MockClassList {
  constructor(el) {
    this.el = el;
    this.set = new Set();
  }
  add(...names) { names.forEach(n => n && this.set.add(n)); this._sync(); }
  remove(...names) { names.forEach(n => this.set.delete(n)); this._sync(); }
  contains(name) { return this.set.has(name); }
  toggle(name, force) {
    const add = force !== undefined ? Boolean(force) : !this.set.has(name);
    if (add) this.set.add(name); else this.set.delete(name);
    this._sync();
    return add;
  }
  _sync() { this.el.attrs.set('class', Array.from(this.set).join(' ')); }
}

class MockElement {
  constructor(tagName, attrs = {}) {
    this.tagName = tagName.toUpperCase();
    this.nodeType = 1;
    this.attrs = new Map();
    this.classList = new MockClassList(this);
    this.children = [];
    this.childNodes = [];
    this.parentNode = null;
    this.parentElement = null;
    this.style = {};
    this.isConnected = true;
    this._textContent = '';
    this._listeners = new Map();

    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') {
        String(v).split(/\s+/).filter(Boolean).forEach(c => this.classList.add(c));
      } else {
        this.attrs.set(k, String(v));
      }
    }
  }

  get id() { return this.attrs.get('id') || ''; }
  set id(v) { this.attrs.set('id', String(v)); }

  get className() { return this.attrs.get('class') || ''; }
  set className(v) {
    this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean));
    this.classList._sync();
  }

  get textContent() {
    if (this.childNodes.length === 0) return this._textContent;
    return this.childNodes.map(c => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('');
  }
  set textContent(v) {
    this.children = [];
    this.childNodes = [];
    this._textContent = String(v);
    if (this._textContent !== '') {
      this.childNodes.push({ nodeType: 3, nodeValue: this._textContent });
    }
  }

  get previousElementSibling() {
    if (!this.parentNode) return null;
    const idx = this.parentNode.children.indexOf(this);
    return idx > 0 ? this.parentNode.children[idx - 1] : null;
  }

  get nextElementSibling() {
    if (!this.parentNode) return null;
    const idx = this.parentNode.children.indexOf(this);
    return idx >= 0 && idx < this.parentNode.children.length - 1
      ? this.parentNode.children[idx + 1]
      : null;
  }

  get nextSibling() { return this.nextElementSibling; }

  get isContentEditable() {
    let cur = this;
    while (cur) {
      if (cur.hasAttribute && cur.hasAttribute('contenteditable')) {
        const val = String(cur.getAttribute('contenteditable')).toLowerCase();
        if (val === 'false') return false;
        if (val === '' || val === 'true' || val === 'plaintext-only') return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  appendChild(child) {
    child.parentNode = this;
    child.parentElement = this;
    child.isConnected = this.isConnected;
    this.childNodes.push(child);
    if (child.nodeType === 1) this.children.push(child);
    return child;
  }

  insertBefore(newNode, refNode) {
    newNode.parentNode = this;
    newNode.parentElement = this;
    newNode.isConnected = this.isConnected;
    const idx = refNode ? this.children.indexOf(refNode) : -1;
    if (idx === -1) {
      this.children.push(newNode);
      this.childNodes.push(newNode);
    } else {
      this.children.splice(idx, 0, newNode);
      const cnIdx = this.childNodes.indexOf(refNode);
      this.childNodes.splice(cnIdx === -1 ? this.childNodes.length : cnIdx, 0, newNode);
    }
    return newNode;
  }

  remove() {
    if (!this.parentNode) return;
    this.parentNode.children = this.parentNode.children.filter(c => c !== this);
    this.parentNode.childNodes = this.parentNode.childNodes.filter(c => c !== this);
    this.parentNode = null;
    this.parentElement = null;
    this.isConnected = false;
  }

  setAttribute(k, v) {
    this.attrs.set(k, String(v));
    if (k === 'class') this.className = v;
  }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  hasAttribute(k) { return this.attrs.has(k); }
  removeAttribute(k) { this.attrs.delete(k); }

  addEventListener(evt, fn) {
    if (!this._listeners.has(evt)) this._listeners.set(evt, []);
    this._listeners.get(evt).push(fn);
  }

  contains(other) {
    let cur = other;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentNode;
    }
    return false;
  }

  getBoundingClientRect() {
    return { left: 20, top: 40, right: 220, bottom: 72, width: 200, height: 32 };
  }

  matches(selector) {
    return selector.split(',').some(sel => {
      const s = sel.trim();
      if (!s) return false;
      if (s.startsWith(':scope > ')) return this.matches(s.slice(9));
      if (s.startsWith('.')) return this.classList.contains(s.slice(1));
      if (s.startsWith('#')) return this.id === s.slice(1);
      if (s.startsWith('[')) {
        const m = s.match(/^\[([^\]=*]+)(?:(\*?=)"([^"]+)")?\]$/);
        if (!m) return false;
        const val = this.getAttribute(m[1]);
        if (val === null) return false;
        if (!m[2]) return true;
        return m[2] === '*=' ? val.includes(m[3]) : val === m[3];
      }
      const tagDot = s.match(/^([a-z0-9]+)\.([a-z0-9_-]+)$/i);
      if (tagDot) return this.tagName === tagDot[1].toUpperCase() && this.classList.contains(tagDot[2]);
      const tagAttr = s.match(/^([a-z0-9]+)\[([^\]]+)\]$/i);
      if (tagAttr) return this.tagName === tagAttr[1].toUpperCase() && this.hasAttribute(tagAttr[2]);
      return this.tagName === s.toUpperCase();
    });
  }

  closest(selector) {
    let cur = this;
    while (cur) {
      if (cur.matches && cur.matches(selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  querySelector(selector) {
    if (selector.startsWith(':scope > ')) {
      const sub = selector.slice(9).trim();
      return this.children.find(c => c.matches(sub)) || null;
    }
    const all = this.querySelectorAll(selector);
    return all.length > 0 ? all[0] : null;
  }

  querySelectorAll(selector) {
    const out = [];
    const walk = (node) => {
      for (const ch of node.children) {
        if (ch.matches(selector)) out.push(ch);
        walk(ch);
      }
    };
    walk(this);
    return out;
  }
}

function createDetectorSandbox(currentUrl = 'https://www.facebook.com/') {
  const rulesJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/default-rules.json'), 'utf8'));
  const body = new MockElement('body');
  const docListeners = new Map();
  const winListeners = new Map();
  const sentMessages = [];
  const openedUrls = [];

  const document = {
    readyState: 'complete',
    body,
    documentElement: body,
    createElement: (tag) => new MockElement(tag),
    getElementById: (id) => body.querySelector(`#${id}`),
    querySelector: (sel) => body.querySelector(sel),
    querySelectorAll: (sel) => body.querySelectorAll(sel),
    addEventListener: (evt, fn, capture) => {
      if (!docListeners.has(evt)) docListeners.set(evt, []);
      docListeners.get(evt).push({ fn, capture });
    },
    dispatchEvent: (evt, e) => {
      const list = docListeners.get(evt) || [];
      for (const item of list) item.fn(e);
    }
  };

  const parsedLoc = new URL(currentUrl);
  const window = {
    location: {
      href: parsedLoc.href,
      hostname: parsedLoc.hostname,
      protocol: parsedLoc.protocol
    },
    innerWidth: 1280,
    innerHeight: 800,
    open: (url) => { openedUrls.push(url); },
    addEventListener: (evt, fn) => {
      if (!winListeners.has(evt)) winListeners.set(evt, []);
      winListeners.get(evt).push(fn);
    }
  };

  const chrome = {
    runtime: {
      getURL: (p) => `chrome-extension://test/${p}`,
      sendMessage: (msg, cb) => { sentMessages.push(msg); if (cb) cb({ success: true }); },
      onMessage: { addListener: () => {} },
      lastError: null
    },
    storage: {
      local: { get: async () => ({}) },
      onChanged: { addListener: () => {} }
    }
  };

  const sandbox = {
    window,
    document,
    chrome,
    URL,
    URLSearchParams,
    atob: globalThis.atob,
    btoa: globalThis.btoa,
    console,
    setTimeout,
    clearTimeout,
    fetch: async () => ({ json: async () => rulesJson })
  };
  sandbox.globalThis = sandbox;

  const i18nCode = fs.readFileSync(path.join(ROOT, 'data/i18n.js'), 'utf8');
  vm.runInNewContext(i18nCode, sandbox, { filename: 'data/i18n.js' });

  const engineCode = fs.readFileSync(path.join(ROOT, 'data/url-engine.js'), 'utf8');
  vm.runInNewContext(engineCode, sandbox, { filename: 'data/url-engine.js' });

  const code = fs.readFileSync(path.join(ROOT, 'content/detector.js'), 'utf8');
  vm.runInNewContext(code, sandbox, { filename: 'content/detector.js' });

  return {
    api: window.__AAG_DETECTOR__,
    document,
    window,
    body,
    sentMessages,
    openedUrls,
    MockElement
  };
}

function createServiceWorkerSandbox(initialSession = {}, initialLocal = {}) {
  const rulesJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/default-rules.json'), 'utf8'));
  const localStore = { ...initialLocal };
  const sessionStore = JSON.parse(JSON.stringify(initialSession));
  const badgeCalls = [];
  const tabUpdateCalls = [];
  const listeners = {
    onInstalled: [],
    onStartup: [],
    onMessage: [],
    onUpdated: [],
    onRemoved: [],
    onStorageChanged: []
  };

  const contextMenuCalls = [];
  const chrome = {
    storage: {
      local: {
        get: async (keys) => {
          if (keys === null) return { ...localStore };
          if (typeof keys === 'string') return { [keys]: localStore[keys] };
          const out = {};
          for (const k of keys) out[k] = localStore[k];
          return out;
        },
        set: async (obj) => { Object.assign(localStore, obj); }
      },
      session: {
        get: async (key) => ({ [key]: sessionStore[key] }),
        set: async (obj) => { Object.assign(sessionStore, JSON.parse(JSON.stringify(obj))); }
      },
      onChanged: { addListener: (fn) => listeners.onStorageChanged.push(fn) }
    },
    action: {
      setBadgeText: (arg) => { badgeCalls.push({ fn: 'setBadgeText', arg }); return Promise.resolve(); },
      setBadgeBackgroundColor: (arg) => { badgeCalls.push({ fn: 'setBadgeBackgroundColor', arg }); return Promise.resolve(); },
      setBadgeTextColor: (arg) => { badgeCalls.push({ fn: 'setBadgeTextColor', arg }); return Promise.resolve(); }
    },
    contextMenus: {
      removeAll: (cb) => { contextMenuCalls.push({ fn: 'removeAll' }); if (cb) cb(); },
      create: (opts, cb) => { contextMenuCalls.push({ fn: 'create', opts }); if (cb) cb(); },
      update: (id, opts, cb) => { contextMenuCalls.push({ fn: 'update', id, opts }); if (cb) cb(); },
      onClicked: { addListener: () => {} }
    },
    tabs: {
      query: async () => [{ id: 1, url: 'https://example.com/' }],
      onActivated: { addListener: () => {} },
      onUpdated: { addListener: (fn) => listeners.onUpdated.push(fn) },
      onRemoved: { addListener: (fn) => listeners.onRemoved.push(fn) },
      update: async (tabId, props) => { tabUpdateCalls.push({ tabId, props }); return { id: tabId, ...props }; },
      sendMessage: () => Promise.resolve(),
      create: () => {}
    },
    runtime: {
      getURL: (p) => `chrome-extension://test/${p}`,
      onInstalled: { addListener: (fn) => listeners.onInstalled.push(fn) },
      onStartup: { addListener: (fn) => listeners.onStartup.push(fn) },
      onMessage: { addListener: (fn) => listeners.onMessage.push(fn) },
      lastError: null
    }
  };

  const swSandbox = {
    chrome,
    console,
    URL,
    URLSearchParams,
    atob: globalThis.atob,
    btoa: globalThis.btoa,
    Promise,
    fetch: async () => ({ ok: true, json: async () => rulesJson })
  };
  swSandbox.globalThis = swSandbox;

  const i18nCode = fs.readFileSync(path.join(ROOT, 'data/i18n.js'), 'utf8');
  vm.runInNewContext(i18nCode, swSandbox, { filename: 'data/i18n.js' });

  const engineCode = fs.readFileSync(path.join(ROOT, 'data/url-engine.js'), 'utf8');
  vm.runInNewContext(engineCode, swSandbox, { filename: 'data/url-engine.js' });

  const code = fs.readFileSync(path.join(ROOT, 'background/service-worker.js'), 'utf8');
  vm.runInNewContext(code, swSandbox, { filename: 'background/service-worker.js' });

  return { localStore, sessionStore, badgeCalls, tabUpdateCalls, contextMenuCalls, listeners };
}

async function runAll() {
  console.log('\n=== 1. Manifest, Rules & Assets Integrity ===');

  await test('manifest.json is valid MV3 v1.5.0 with CWS compliance, vi default_locale & existing files', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
    assert.strictEqual(manifest.manifest_version, 3);
    assert(/^\d+\.\d+\.\d+$/.test(manifest.version), `manifest.version must be valid semver, got ${manifest.version}`);
    assert.strictEqual(manifest.version, '1.5.0');
    assert.strictEqual(manifest.default_locale, 'vi');
    assert(manifest.description.length <= 132, `CWS description exceeds 132 chars (${manifest.description.length})`);
    for (const loc of ['vi', 'en']) {
      const msgPath = path.join(ROOT, '_locales', loc, 'messages.json');
      assert(fs.existsSync(msgPath), `Missing locale file ${msgPath}`);
      const msgs = JSON.parse(fs.readFileSync(msgPath, 'utf8'));
      assert(msgs.extDescription && msgs.extDescription.message.length <= 132, `${loc} extDescription exceeds 132 chars`);
    }
    assert(!manifest.permissions.includes('scripting'), 'Unused scripting permission should be removed');
    assert(!manifest.host_permissions, 'Unnecessary host_permissions should be removed');
    assert(!manifest.web_accessible_resources, 'web_accessible_resources should be omitted to prevent fingerprinting');
    assert(manifest.content_security_policy && manifest.content_security_policy.extension_pages);
    assert(fs.existsSync(path.join(ROOT, manifest.background.service_worker)));
    assert(fs.existsSync(path.join(ROOT, manifest.action.default_popup)));
    const popupHtml = fs.readFileSync(path.join(ROOT, manifest.action.default_popup), 'utf8');
    assert(popupHtml.includes(`v${manifest.version}`) && !popupHtml.includes('v1.3.0'), `popup.html version must be updated to v${manifest.version}`);
    for (const sz of ['16', '32', '48', '128']) {
      const iconPath = path.join(ROOT, manifest.icons[sz]);
      assert(fs.existsSync(iconPath), `Missing icon ${iconPath}`);
      assert(manifest.action.default_icon[sz], `Missing action.default_icon[${sz}]`);
      const buf = fs.readFileSync(iconPath);
      // Verify PNG signature
      assert.strictEqual(buf[0], 0x89);
      assert.strictEqual(buf[1], 0x50);
      assert.strictEqual(buf[2], 0x4E);
      assert.strictEqual(buf[3], 0x47);
    }
  });

  await test('Buy Me a Coffee section includes valid local VietQR PNG asset and bank details', () => {
    const qrPath = path.join(ROOT, 'popup/coffee-qr.png');
    assert(fs.existsSync(qrPath), 'Missing popup/coffee-qr.png');
    const buf = fs.readFileSync(qrPath);
    assert.strictEqual(buf[0], 0x89);
    assert.strictEqual(buf[1], 0x50);
    assert.strictEqual(buf[2], 0x4E);
    assert.strictEqual(buf[3], 0x47);

    const popupHtml = fs.readFileSync(path.join(ROOT, 'popup/popup.html'), 'utf8');
    assert(popupHtml.includes('id="coffeeSection"'), 'Missing #coffeeSection in popup.html');
    assert(popupHtml.includes('src="coffee-qr.png"'), 'Missing local coffee-qr.png reference');
    assert(popupHtml.includes('TRAN QUOC CUONG'), 'Missing account holder name');
    assert(popupHtml.includes('1907 3836 4710 14'), 'Missing account number');
    assert(!/<img[^>]+src=["']https?:/i.test(popupHtml), 'Remote <img> URL not allowed in offline extension popup');
  });

  await test('default-rules.json parses cleanly, has no duplicate entries, and matches FALLBACK_RULES', async () => {
    const rules = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/default-rules.json'), 'utf8'));
    assert(Array.isArray(rules.affiliateDomains) && rules.affiliateDomains.length >= 100);
    assert(Array.isArray(rules.phishingPatterns) && rules.phishingPatterns.length >= 15);
    assert(Array.isArray(rules.exactQueryParams) && rules.exactQueryParams.length >= 60);
    assert(!rules.domains, 'Duplicate legacy domains key should be cleaned up');

    const env = createDetectorSandbox('https://example.com/');
    await new Promise(r => setTimeout(r, 20));
    const fallback = env.api.getDefaultRules();
    assert.deepStrictEqual(
      [...rules.affiliateDomains].sort(),
      [...fallback.affiliateDomains].sort(),
      'FALLBACK_RULES.affiliateDomains must stay in sync with default-rules.json'
    );
    assert.deepStrictEqual(
      [...rules.exactQueryParams].sort(),
      [...fallback.exactQueryParams].sort(),
      'FALLBACK_RULES.exactQueryParams must stay in sync with default-rules.json'
    );
    for (const key of ['clickbaitDomains', 'clickbaitDomainPatterns', 'genericShorteners', 'socialBioLinkDomains', 'socialPlatformHosts', 'clickbaitKeywords', 'disposableBridgeTlds']) {
      assert.deepStrictEqual(
        [...rules[key]].sort(),
        [...fallback[key]].sort(),
        `FALLBACK_RULES.${key} must stay in sync with default-rules.json`
      );
    }
  });

  await test('Security hygiene: zero eval(), Function(), inline scripts, or remote scripts in runtime extension files', () => {
    const runtimeFiles = [
      'data/i18n.js',
      'data/url-engine.js',
      'background/service-worker.js',
      'content/detector.js',
      'popup/popup.js',
      'popup/popup.html',
      'popup/blocked.js',
      'popup/blocked.html'
    ];
    for (const rel of runtimeFiles) {
      const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert(!/\beval\s*\(/.test(text), `eval() found in ${rel}`);
      assert(!/\bnew\s+Function\s*\(/.test(text), `new Function() found in ${rel}`);
      assert(!/<script[^>]+src=["']https?:/i.test(text), `Remote script tag found in ${rel}`);
      if (rel.endsWith('.html')) {
        assert(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(text), `Inline <script> violates MV3 CSP in ${rel}`);
      }
    }
  });

  console.log('\n=== 2. Regression Tests (Screenshot Bug & Core Detector Engine) ===');

  await test('REGRESSION (Facebook Meta AI): Meta AI sidebar item on facebook.com is ignored as first-party ecosystem (zero badge/block)', async () => {
    const env = createDetectorSandbox('https://www.facebook.com/');
    await new Promise(r => setTimeout(r, 20));

    const metaLink = new env.MockElement('a', {
      href: 'https://www.meta.ai/?utm_source=facebook_bookmarks&fbclid=IwZXh0bgNhZW0CMTAA'
    });
    const innerDiv = new env.MockElement('div');
    innerDiv.textContent = 'Meta AI';
    metaLink.appendChild(innerDiv);
    env.body.appendChild(metaLink);

    env.api.processElement(metaLink);

    assert(!metaLink.classList.contains('aag-blocked'), 'Meta AI must NOT be blocked');
    assert(!metaLink.classList.contains('aag-cleaned'), 'Meta AI must NOT be badged/cleaned');
    assert.strictEqual(metaLink.querySelector('.aag-badge'), null, 'Meta AI must NOT have any inline badge');
    assert.strictEqual(env.api.getDetectedCount(), 0, 'Meta AI must NOT count as affiliate/tracker');

    // Outbound redirect shim on facebook.com MUST still unwrap and block affiliate!
    const fbAff = new env.MockElement('a', {
      href: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fs.shopee.vn%2F9f2abc'
    });
    fbAff.textContent = 'Deal hot';
    env.body.appendChild(fbAff);
    env.api.processElement(fbAff);
    assert(fbAff.classList.contains('aag-blocked'), 'l.facebook.com -> s.shopee.vn MUST still be blocked');
  });

  await test('REGRESSION (Silent Telemetry & Badge-to-Link Tooltip): Third-party fbclid silently stripped by default; badge hover resolves owning <a> when visible', async () => {
    const env = createDetectorSandbox('https://news.example.org/');
    await new Promise(r => setTimeout(r, 20));

    const link = new env.MockElement('a', {
      href: 'https://external-blog.com/article?utm_source=share&fbclid=IwZXh0bgNhZW0CMTAA'
    });
    const innerDiv = new env.MockElement('div');
    innerDiv.textContent = 'Read Article';
    link.appendChild(innerDiv);
    env.body.appendChild(link);

    // Default silentTelemetry=true: strips fbclid quietly without badge or UI clutter
    env.api.processElement(link);
    assert.strictEqual(link.getAttribute('href'), 'https://external-blog.com/article?utm_source=share');
    assert(!link.classList.contains('aag-cleaned'), 'Silent clean should not add green underline');
    assert.strictEqual(link.querySelector('.aag-badge'), null, 'Silent clean should not add badge');
    assert.strictEqual(env.api.getDetectedCount(), 0, 'Silent telemetry should not inflate affiliate counter');

    // When user turns silentTelemetry=false: shows badge & hovering badge resolves owning <a> (NOT innerDiv!)
    env.api.setSettings({ silentTelemetry: false });
    assert(link.classList.contains('aag-cleaned'), 'Should be aag-cleaned when silentTelemetry=false');
    const badge = link.querySelector('.aag-badge');
    assert(badge, 'Badge should be inserted');
    assert.strictEqual(badge.previousElementSibling, innerDiv);
    assert.strictEqual(env.api.resolveTargetElement(badge), link, 'resolveTargetElement(badge) must return owning <a>');

    env.document.dispatchEvent('mouseover', { target: badge });
    const tooltip = env.document.getElementById('aag-global-tooltip');
    assert(tooltip.classList.contains('aag-tooltip-visible'));
    assert.strictEqual(tooltip.querySelector('.aag-tooltip-status-tag').textContent, 'ĐÃ XÓA THEO DÕI');
    assert(tooltip.querySelector('.aag-tooltip-url').textContent.includes('https://external-blog.com/article'));
    assert(!tooltip.querySelector('#aag-tooltip-override-btn'));

    // Switching to English updates badge & tooltip labels cleanly
    env.api.setSettings({ language: 'en' });
    const enBadge = link.querySelector('.aag-badge');
    env.document.dispatchEvent('mouseover', { target: enBadge });
    assert.strictEqual(tooltip.querySelector('.aag-tooltip-status-tag').textContent, 'TRACKER CLEANED');
  });

  await test('Navigation chrome (<nav>, role="navigation") is exempt from Layer 3 heuristic false positives', async () => {
    const env = createDetectorSandbox('https://blog.example.org/');
    await new Promise(r => setTimeout(r, 20));

    const nav = new env.MockElement('nav', { role: 'navigation' });
    const navLink = new env.MockElement('a', { href: 'https://docs.other-site.org/partners' });
    navLink.textContent = 'Sponsored & Affiliate Disclosure';
    nav.appendChild(navLink);
    env.body.appendChild(nav);

    env.api.processElement(navLink);
    assert(!navLink.classList.contains('aag-blocked'), 'Nav menu link should not trigger Layer 3 heuristic');
  });

  await test('showTooltip guard ignores elements without data-aag-mode', async () => {
    const env = createDetectorSandbox('https://example.com/');
    await new Promise(r => setTimeout(r, 20));
    const randomDiv = new env.MockElement('div');
    env.body.appendChild(randomDiv);
    env.api.showTooltip(randomDiv);
    const tooltip = env.document.getElementById('aag-global-tooltip');
    assert(!tooltip.classList.contains('aag-tooltip-visible'), 'Tooltip must never open on non-AAG elements');
  });

  await test('Layer 1: Detects VN/SEA affiliate, phishing, adware, gambling & escalates phishing hidden inside affiliate redirector', async () => {
    const env = createDetectorSandbox('https://news.ycombinator.com/');
    await new Promise(r => setTimeout(r, 20));

    const rShopee = env.api.detectAffiliate(new URL('https://s.shopee.vn/9f2abc'));
    assert.strictEqual(rShopee.threatType, 'affiliate');
    assert.strictEqual(rShopee.isPureRedirect, true);

    const rPhish = env.api.detectAffiliate(new URL('https://meta-case-support.xyz/login'));
    assert.strictEqual(rPhish.threatType, 'phishing');

    const rAd = env.api.detectAffiliate(new URL('https://yeumoney.com/abc123'));
    assert.strictEqual(rAd.threatType, 'adware');

    const rBet = env.api.detectAffiliate(new URL('https://kubet88.vip/promo'));
    assert.strictEqual(rBet.threatType, 'gambling');

    // Redirector hiding phishing MUST escalate to phishing and NOT expose extractedDestination
    const rHiddenPhish = env.api.detectAffiliate(
      new URL('https://go.isclix.com/deep_link/123?url=https%3A%2F%2Fmeta-case-support.xyz%2Fappeal')
    );
    assert.strictEqual(rHiddenPhish.threatType, 'phishing');
    assert(!rHiddenPhish.extractedDestination, 'Phishing destination must never be offered as Open Clean');

    // Redirector hiding normal store WITH tracking params MUST sanitize extractedDestination
    const rSanitizedDest = env.api.detectAffiliate(
      new URL('https://go.isclix.com/deep_link/123?url=https%3A%2F%2Fshopee.vn%2Fitem%3Ffbclid%3D123%26utm_source%3Dkol_abc')
    );
    assert.strictEqual(rSanitizedDest.threatType, 'affiliate');
    assert.strictEqual(rSanitizedDest.extractedDestination, 'https://shopee.vn/item');
  });

  await test('Layer 2 & 3: Word-boundary heuristics avoid false positives ("unaffiliated", "commissioner", benign ref)', async () => {
    const env = createDetectorSandbox('https://blog.example.org/');
    await new Promise(r => setTimeout(r, 20));

    const safeEl1 = new env.MockElement('a', { href: 'https://wikipedia.org/wiki/Federal_Trade_Commission' });
    safeEl1.textContent = 'Federal Trade Commissioner report (unaffiliated)';
    assert.strictEqual(env.api.detectAffiliate(new URL('https://wikipedia.org/wiki/Federal_Trade_Commission'), safeEl1), null);

    const safeEl2 = new env.MockElement('a', { href: 'https://github.com/org/repo?ref=main' });
    safeEl2.textContent = 'View repository';
    assert.strictEqual(env.api.detectAffiliate(new URL('https://github.com/org/repo?ref=main'), safeEl2), null);

    // Genuine Vietnamese & English disclosure keywords still trigger
    const vnAff = new env.MockElement('a', { href: 'https://shop.example.com/item' });
    vnAff.textContent = 'Bấm vào link mua hàng chính hãng';
    const vnRes = env.api.detectAffiliate(new URL('https://shop.example.com/item'), vnAff);
    assert(vnRes && vnRes.layer === 3);
  });

  await test('auxclick blocks middle-click (button 1) but allows right-click (button 2)', async () => {
    const env = createDetectorSandbox('https://example.com/');
    await new Promise(r => setTimeout(r, 20));

    const link = new env.MockElement('a', { href: 'https://amzn.to/3xyz' });
    link.textContent = 'Buy';
    env.body.appendChild(link);
    env.api.processElement(link);

    let preventedRight = false;
    env.document.dispatchEvent('auxclick', {
      type: 'auxclick',
      button: 2,
      target: link,
      preventDefault: () => { preventedRight = true; },
      stopImmediatePropagation: () => {}
    });
    assert.strictEqual(preventedRight, false, 'Right-click auxclick must NOT be prevented');

    let preventedMiddle = false;
    env.document.dispatchEvent('auxclick', {
      type: 'auxclick',
      button: 1,
      target: link,
      preventDefault: () => { preventedMiddle = true; },
      stopImmediatePropagation: () => {}
    });
    assert.strictEqual(preventedMiddle, true, 'Middle-click auxclick MUST be prevented on blocked link');
  });

  await test('showBadges=false hides inline badges while keeping hard-block active', async () => {
    const env = createDetectorSandbox('https://example.com/');
    await new Promise(r => setTimeout(r, 20));

    const link = new env.MockElement('a', { href: 'https://amzn.to/3xyz' });
    link.textContent = 'Buy now';
    env.body.appendChild(link);
    env.api.setSettings({ showBadges: false });

    assert(link.classList.contains('aag-blocked'), 'Link should still be blocked');
    assert.strictEqual(link.querySelector('.aag-badge'), null, 'Inline badge must be omitted when showBadges=false');
  });

  await test('REGRESSION (Wrapper + Telemetry): l.facebook.com with BOTH fbclid and nested s.shopee.vn blocks affiliate', async () => {
    const env = createDetectorSandbox('https://www.facebook.com/');
    await new Promise(r => setTimeout(r, 20));

    const wrapped = new env.MockElement('a', {
      href: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fs.shopee.vn%2F9f2abc&h=AT3xyz&fbclid=IwZXh0bg'
    });
    wrapped.textContent = 'Hot deal';
    env.body.appendChild(wrapped);
    env.api.processElement(wrapped);

    assert(wrapped.classList.contains('aag-blocked'), 'Wrapped s.shopee.vn MUST be blocked even when wrapper has fbclid');
    assert.strictEqual(wrapped.getAttribute('data-aag-threat'), 'affiliate');
  });

  await test('Market Coverage: Detects global & SEA affiliate domains, context-aware travel/retail params, telemetry, and strips <a ping>', async () => {
    const env = createDetectorSandbox('https://blog.example.org/');
    await new Promise(r => setTimeout(r, 20));

    // Global & SEA networks/shorteners
    for (const u of [
      'https://amzn.eu/d/abc123',
      'https://amzn.asia/d/xyz789',
      'https://shrsl.com/4abc',
      'https://s.shopee.co.th/123abc',
      'https://c.lazada.co.id/t/c.xyz',
      'https://rentracks.com.vn/click/123',
      'https://ad.admitad.com/g/abc123',
      'https://tp.media/r?marker=123',
      'https://pstrk.net/abc',
      'https://liketoknow.it/user/post',
      'https://shop-links.co/12345'
    ]) {
      const res = env.api.detectAffiliate(new URL(u));
      assert(res && res.threatType === 'affiliate', `Expected affiliate detection for ${u}`);
    }

    // Shopee resolved affiliate URL params
    const shopeeResolved = env.api.detectAffiliate(
      new URL('https://shopee.vn/product-i.1.2?uls_trackid=51abc&utm_source=an_17123450000&utm_medium=affiliates')
    );
    assert(shopeeResolved && shopeeResolved.threatType === 'affiliate');
    assert.strictEqual(shopeeResolved.cleanUrl, 'https://shopee.vn/product-i.1.2');

    // Context-aware travel params: aid on booking.com, cid on agoda.com, NOT on generic sites
    const bookingAff = env.api.detectAffiliate(new URL('https://www.booking.com/hotel/vn/test.html?aid=123456'));
    assert(bookingAff && bookingAff.threatType === 'affiliate');
    assert.strictEqual(bookingAff.cleanUrl, 'https://www.booking.com/hotel/vn/test.html');

    const genericAid = env.api.detectAffiliate(new URL('https://docs.example.org/article?aid=42'));
    assert.strictEqual(genericAid, null, 'aid on non-travel site must NOT trigger false positive');

    const agodaAff = env.api.detectAffiliate(new URL('https://www.agoda.com/hotel.html?cid=1891440'));
    assert(agodaAff && agodaAff.threatType === 'affiliate');

    const genericCid = env.api.detectAffiliate(new URL('https://forum.example.org/post?cid=99'));
    assert.strictEqual(genericCid, null, 'cid on non-agoda site must NOT trigger false positive');

    // New telemetry params (twclid, igsh, srsltid) + <a ping> stripping/restoration
    const pingLink = new env.MockElement('a', {
      href: 'https://shop.example.com/item?twclid=123&igsh=abc&srsltid=xyz',
      ping: 'https://tracker.example.com/ping'
    });
    pingLink.textContent = 'Check item';
    env.body.appendChild(pingLink);
    env.api.processElement(pingLink);
    assert.strictEqual(pingLink.getAttribute('href'), 'https://shop.example.com/item');
    assert.strictEqual(pingLink.getAttribute('ping'), null, '<a ping> tracker attribute must be stripped');
    assert.strictEqual(env.api.buildPageStatsPayload().silentCleanedCount, 1);

    env.api.restoreAll();
    assert.strictEqual(pingLink.getAttribute('ping'), 'https://tracker.example.com/ping', 'ping must be restored on restoreAll()');
  });

  console.log('\n=== 3. MV3 Service Worker Tests ===');

  await test('Service worker hydrates session storage BEFORE writing so other tabs are never wiped on wake-up', async () => {
    const sw = createServiceWorkerSandbox({
      aag_tab_badge_state: {
        '10': { count: 4, mode: 'hard_disable', blockedCount: 4, cleanedCount: 0, highlightCount: 0, items: [] }
      }
    });

    // Tab 20 sends UPDATE_BADGE right after worker wake-up
    await new Promise((resolve) => {
      sw.listeners.onMessage[0](
        { type: 'UPDATE_BADGE', count: 2, mode: 'clean_strip', blockedCount: 0, cleanedCount: 2, newlyBlocked: 2 },
        { tab: { id: 20, url: 'https://example.com' } },
        resolve
      );
    });

    const persisted = sw.sessionStore.aag_tab_badge_state;
    assert(persisted['10'], 'Tab 10 stats from before SW sleep MUST be preserved');
    assert.strictEqual(persisted['10'].count, 4);
    assert(persisted['20'], 'Tab 20 stats should be persisted');
    assert.strictEqual(persisted['20'].count, 2);
    assert.strictEqual(sw.localStore.totalBlockedCount, 2);
  });

  await test('Service worker clears badge and tab stats on same-URL reload (status=loading without changeInfo.url)', async () => {
    const sw = createServiceWorkerSandbox({
      aag_tab_badge_state: {
        '33': { count: 5, mode: 'hard_disable', blockedCount: 5, cleanedCount: 0, highlightCount: 0, items: [] }
      }
    });

    await sw.listeners.onUpdated[0](33, { status: 'loading' }, { id: 33, url: 'https://example.com' });
    const persisted = sw.sessionStore.aag_tab_badge_state;
    assert.strictEqual(persisted['33'], undefined, 'Reload must clear stale tab stats');
    const clearCall = sw.badgeCalls.find(c => c.fn === 'setBadgeText' && c.arg.tabId === 33 && c.arg.text === '');
    assert(clearCall, 'Reload must clear tab badge text');
  });

  console.log('\n=== 4. Social Media Clickbait, Cloaking & Redirect Guard Tests ===');

  await test('REGRESSION (Facebook MHTML Clickbait): honghotduongpho.ink & fake empty-title media cards are blocked with [CLICKBAIT TRAP]', async () => {
    const env = createDetectorSandbox('https://www.facebook.com/groups/123456789012345');
    await new Promise(r => setTimeout(r, 20));

    // Exact post structure from Facebook MHTML: story_message + image link + sibling empty-title card link
    const post = new env.MockElement('div', { role: 'article' });
    const msg = new env.MockElement('div', { 'data-ad-rendering-role': 'story_message' });
    msg.textContent = 'Sample post caption';
    post.appendChild(msg);

    const attachment = new env.MockElement('div');
    const imgWrap = new env.MockElement('div', { 'data-ad-rendering-role': 'image' });
    const imgLink = new env.MockElement('a', {
      href: 'https://honghotduongpho.ink/tFhtI1?fbclid=IwZXh0bg',
      rel: 'nofollow'
    });
    const img = new env.MockElement('img', { width: '526', height: '391', 'data-imgperflogname': 'feedImage' });
    imgLink.appendChild(img);
    imgWrap.appendChild(imgLink);
    attachment.appendChild(imgWrap);

    const cardLink = new env.MockElement('a', {
      href: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fhonghotduongpho.ink%2FtFhtI1%3Ffbclid%3DIwZXh0bg&h=AUDox'
    });
    const titleSpan = new env.MockElement('span', { 'data-ad-rendering-role': 'title' });
    cardLink.appendChild(titleSpan);
    attachment.appendChild(cardLink);
    post.appendChild(attachment);
    env.body.appendChild(post);

    env.api.scanPage();

    assert(imgLink.classList.contains('aag-blocked'), 'Fake sensitive-content image link must be hard-blocked');
    assert(imgLink.classList.contains('aag-media-link'), 'Media link must receive aag-media-link for overlay badge pinning');
    assert.strictEqual(imgLink.getAttribute('data-aag-threat'), 'clickbait');
    assert.strictEqual(imgLink.querySelector('.aag-badge').textContent, 'Bẫy câu view');
    assert(cardLink.classList.contains('aag-blocked'), 'Companion l.facebook.com card link must also be blocked');
    assert.strictEqual(cardLink.getAttribute('data-aag-threat'), 'clickbait');

    env.api.setSettings({ language: 'en' });
    assert.strictEqual(imgLink.querySelector('.aag-badge').textContent, 'Clickbait trap');
  });

  await test('Zero-day unknown domain fake-media card with empty title is blocked, while legitimate news card stays clean', async () => {
    const env = createDetectorSandbox('https://www.facebook.com/');
    await new Promise(r => setTimeout(r, 20));

    // Unknown domain pretending to be video/sensitive content with empty title
    const post = new env.MockElement('div', { role: 'article' });
    const attachment = new env.MockElement('div');
    const imgWrap = new env.MockElement('div', { 'data-ad-rendering-role': 'image' });
    const unknownImgLink = new env.MockElement('a', {
      href: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fbrandnew-bait-site.com%2Fwatch'
    });
    unknownImgLink.appendChild(new env.MockElement('img', { width: '500', height: '350' }));
    imgWrap.appendChild(unknownImgLink);
    attachment.appendChild(imgWrap);

    const unknownCardLink = new env.MockElement('a', {
      href: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fbrandnew-bait-site.com%2Fwatch'
    });
    unknownCardLink.appendChild(new env.MockElement('span', { 'data-ad-rendering-role': 'title' }));
    attachment.appendChild(unknownCardLink);
    post.appendChild(attachment);
    env.body.appendChild(post);

    // Legitimate Facebook news share with populated title
    const newsPost = new env.MockElement('div', { role: 'article' });
    const newsAttach = new env.MockElement('div');
    const newsImgWrap = new env.MockElement('div', { 'data-ad-rendering-role': 'image' });
    const newsImgLink = new env.MockElement('a', {
      href: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fvnexpress.net%2Fthoi-su.html%3Ffbclid%3D123'
    });
    newsImgLink.appendChild(new env.MockElement('img', { width: '500', height: '300' }));
    newsImgWrap.appendChild(newsImgLink);
    newsAttach.appendChild(newsImgWrap);

    const newsCardLink = new env.MockElement('a', {
      href: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fvnexpress.net%2Fthoi-su.html%3Ffbclid%3D123'
    });
    const newsTitle = new env.MockElement('span', { 'data-ad-rendering-role': 'title' });
    newsTitle.textContent = 'Headline Tin Tức Chính Thống';
    newsCardLink.appendChild(newsTitle);
    newsAttach.appendChild(newsCardLink);
    newsPost.appendChild(newsAttach);
    env.body.appendChild(newsPost);

    env.api.scanPage();

    assert(unknownImgLink.classList.contains('aag-blocked'), 'Unknown empty-title media link must be blocked');
    assert(unknownCardLink.classList.contains('aag-blocked'), 'Unknown empty-title card link must be blocked');
    assert(!newsImgLink.classList.contains('aag-blocked'), 'Legitimate news thumbnail must NOT be blocked');
    assert(!newsCardLink.classList.contains('aag-blocked'), 'Legitimate news card must NOT be blocked');
    assert.strictEqual(newsCardLink.getAttribute('href'), 'https://vnexpress.net/thoi-su.html');
  });

  await test('Disposable TLD short-slug cloaker, clickbait hook + shortener, obfuscated text, and benign sites', async () => {
    const env = createDetectorSandbox('https://www.threads.net/');
    await new Promise(r => setTimeout(r, 20));

    // Unknown disposable TLD + random short slug on Threads
    const cloakerLink = new env.MockElement('a', { href: 'https://randomcloaker.store/xK9mP2' });
    cloakerLink.textContent = 'Xem ngay';
    env.body.appendChild(cloakerLink);

    // Benign .xyz lowercase word path (no random slug / no clickbait hook)
    const benignXyz = new env.MockElement('a', { href: 'https://developer.xyz/about' });
    benignXyz.textContent = 'About Developer';
    env.body.appendChild(benignXyz);

    // Shortener paired with clickbait comment hook vs benign tech docs shortener
    const baitPost = new env.MockElement('div', { role: 'article' });
    baitPost.textContent = 'Xem full clip ở link dưới bình luận nhé!';
    const shortBait = new env.MockElement('a', { href: 'https://bit.ly/3xYzAff' });
    shortBait.textContent = 'Link ở cmt';
    baitPost.appendChild(shortBait);
    env.body.appendChild(baitPost);

    const safePost = new env.MockElement('div', { role: 'article' });
    safePost.textContent = 'Official TypeScript release notes';
    const safeShort = new env.MockElement('a', { href: 'https://bit.ly/ts-release-notes' });
    safeShort.textContent = 'Release notes';
    safePost.appendChild(safeShort);
    env.body.appendChild(safePost);

    // Obfuscated Shopee anchor text
    const obfLink = new env.MockElement('a', { href: 'https://example.org/go' });
    obfLink.textContent = 's.shopee .vn/2BEBZunxis';
    env.body.appendChild(obfLink);

    env.api.scanPage();

    assert(cloakerLink.classList.contains('aag-blocked'), 'Unknown disposable TLD random slug must be blocked on social feed');
    assert(!benignXyz.classList.contains('aag-blocked'), 'Benign .xyz /about must NOT trigger false positive');
    assert(shortBait.classList.contains('aag-blocked'), 'Shortener with clickbait comment hook must be blocked');
    assert(!safeShort.classList.contains('aag-blocked'), 'Shortener in normal tech post must NOT be blocked');
    assert(obfLink.classList.contains('aag-blocked'), 'Obfuscated s.shopee .vn anchor text must be caught');
  });

  await test('Bridge-page <meta http-equiv="refresh"> to affiliate/clickbait triggers interstitial', async () => {
    const env = createDetectorSandbox('https://unknown-bridge.example/go');
    await new Promise(r => setTimeout(r, 20));

    const meta = new env.MockElement('meta', {
      'http-equiv': 'refresh',
      content: '0;url=https://s.shopee.vn/2BEBZunxis'
    });
    env.body.appendChild(meta);

    const stopped = env.api.inspectMetaRefreshBridge();
    assert(stopped && stopped.threatType === 'affiliate', 'Meta-refresh to s.shopee.vn must be intercepted');
    const overlay = env.document.getElementById('aag-bridge-interstitial');
    assert(overlay, 'Bridge interstitial overlay must be rendered');
  });

  await test('Service Worker Navigation Guard intercepts 302 affiliate/clickbait hops, strips params in clean_strip, and honors ALLOW_ONCE', async () => {
    const sw = createServiceWorkerSandbox({}, { enabled: true, mode: 'hard_disable', navigationGuardEnabled: true });

    // 1. 302 hop to honghotduongpho.ink -> blocked.html
    await sw.listeners.onUpdated[0](55, { url: 'https://honghotduongpho.ink/tFhtI1' }, { id: 55 });
    assert.strictEqual(sw.tabUpdateCalls.length, 1);
    assert(sw.tabUpdateCalls[0].props.url.includes('popup/blocked.html'), 'Clickbait domain redirect must route to blocked.html');
    assert(sw.tabUpdateCalls[0].props.url.includes('threat=clickbait'));

    // 2. ALLOW_ONCE_NAVIGATION skips guard for approved URL (and nested l.facebook.com target)
    await new Promise((resolve) => {
      sw.listeners.onMessage[0](
        { type: 'ALLOW_ONCE_NAVIGATION', url: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fs.shopee.vn%2Fallowed1' },
        { tab: { id: 56 } },
        resolve
      );
    });
    await sw.listeners.onUpdated[0](56, { url: 'https://s.shopee.vn/allowed1' }, { id: 56 });
    assert.strictEqual(sw.tabUpdateCalls.length, 1, 'ALLOW_ONCE_NAVIGATION must allow nested approved redirect');

    // 3. clean_strip mode strips uls_trackid directly from merchant URL
    const swClean = createServiceWorkerSandbox({}, { enabled: true, mode: 'clean_strip', navigationGuardEnabled: true });
    await swClean.listeners.onUpdated[0](
      77,
      { url: 'https://shopee.vn/item-i.1.2?uls_trackid=51abc&utm_source=an_123' },
      { id: 77 }
    );
    assert.strictEqual(swClean.tabUpdateCalls.length, 1);
    assert.strictEqual(swClean.tabUpdateCalls[0].props.url, 'https://shopee.vn/item-i.1.2');
  });

  console.log('\n=== 5. Localization (Vietnamese Default + English Switch) Tests ===');

  await test('i18n dictionary has 100% key parity between vi (default) and en, and popup/blocked HTML default to lang="vi"', () => {
    const i18nBox = { URL, URLSearchParams };
    i18nBox.globalThis = i18nBox;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/i18n.js'), 'utf8'), i18nBox, { filename: 'data/i18n.js' });
    const i18n = i18nBox.__AAG_I18N__;

    assert.strictEqual(i18n.DEFAULT_LANGUAGE, 'vi');
    assert.strictEqual(i18n.normalizeLanguage(undefined), 'vi');
    assert.strictEqual(i18n.normalizeLanguage('fr'), 'vi');
    assert.strictEqual(i18n.normalizeLanguage('en'), 'en');

    const viKeys = Object.keys(i18n.MESSAGES.vi).sort();
    const enKeys = Object.keys(i18n.MESSAGES.en).sort();
    assert.deepStrictEqual(viKeys, enKeys, 'vi and en dictionaries must have identical translation keys');

    const popupHtml = fs.readFileSync(path.join(ROOT, 'popup/popup.html'), 'utf8');
    const blockedHtml = fs.readFileSync(path.join(ROOT, 'popup/blocked.html'), 'utf8');
    assert(popupHtml.includes('<html lang="vi">'), 'popup.html must default to lang="vi"');
    assert(blockedHtml.includes('<html lang="vi">'), 'blocked.html must default to lang="vi"');
    assert(popupHtml.includes('../data/i18n.js'), 'popup.html must load data/i18n.js');
    assert(blockedHtml.includes('../data/i18n.js'), 'blocked.html must load data/i18n.js');
  });

  await test('Service worker initializes language="vi" by default, propagates lang=vi to blocked.html, and updates menus on language change', async () => {
    const sw = createServiceWorkerSandbox({}, {});
    await sw.listeners.onInstalled[0]();
    assert.strictEqual(sw.localStore.language, 'vi', 'onInstalled must initialize language="vi"');

    // Context menu defaults to Vietnamese
    const openMenuVi = sw.contextMenuCalls.find(c => c.fn === 'create' && c.opts.id === 'aag_open_dashboard');
    assert(openMenuVi && openMenuVi.opts.title === 'Mở Bảng điều khiển', `Expected Vietnamese context menu, got ${openMenuVi && openMenuVi.opts.title}`);

    // Blocked redirect includes lang=vi by default
    await sw.listeners.onUpdated[0](88, { url: 'https://s.shopee.vn/viGuardTest' }, { id: 88 });
    assert(sw.tabUpdateCalls[0].props.url.includes('lang=vi'), 'Navigation guard must pass lang=vi to blocked.html');

    // Switching language in storage updates context menus to English
    sw.localStore.language = 'en';
    await sw.listeners.onStorageChanged[0]({ language: { oldValue: 'vi', newValue: 'en' } }, 'local');
    const openMenuEn = [...sw.contextMenuCalls].reverse().find(c => c.fn === 'update' && c.id === 'aag_open_dashboard');
    assert(openMenuEn && openMenuEn.opts.title === 'Open Dashboard', `Expected English context menu after switch, got ${openMenuEn && openMenuEn.opts.title}`);
  });

  console.log('\n=== 6. v1.4.0 Upgrade & Regression Tests ===');

  await test('v1.4.0: Skips DOM mutation and badge insertion inside contenteditable="true" regions', async () => {
    const env = createDetectorSandbox('https://www.facebook.com/');
    await new Promise(r => setTimeout(r, 20));

    const editor = new env.MockElement('div', { contenteditable: 'true', role: 'textbox' });
    const innerParagraph = new env.MockElement('p');
    const affLink = new env.MockElement('a', {
      href: 'https://s.shopee.vn/9f2abc?fbclid=IwZXh0bg'
    });
    affLink.textContent = 'Mua ngay';
    innerParagraph.appendChild(affLink);
    editor.appendChild(innerParagraph);
    env.body.appendChild(editor);

    env.api.scanPage();
    env.api.processElement(affLink);

    assert(!affLink.classList.contains('aag-blocked'), 'Link inside contenteditable must NOT be blocked');
    assert(!affLink.classList.contains('aag-cleaned'), 'Link inside contenteditable must NOT be cleaned');
    assert.strictEqual(affLink.querySelector('.aag-badge'), null, 'Badge must NOT be inserted inside contenteditable');
    assert.strictEqual(affLink.getAttribute('href'), 'https://s.shopee.vn/9f2abc?fbclid=IwZXh0bg', 'href inside contenteditable must stay untouched');
    assert.strictEqual(env.api.getDetectedCount(), 0, 'Links inside contenteditable must not increment detected count');
  });

  await test('v1.4.0: Extracts clean extractedDestination from Shopee s.shopee.vn/an_redir origin_link', async () => {
    const env = createDetectorSandbox('https://blog.example.org/');
    await new Promise(r => setTimeout(r, 20));

    const res = env.api.detectAffiliate(
      new URL('https://s.shopee.vn/an_redir?origin_link=https%3A%2F%2Fshopee.vn%2Fproduct%2F1%2F2&affiliate_id=123')
    );
    assert(res && res.threatType === 'affiliate', 's.shopee.vn/an_redir must be detected as affiliate');
    assert.strictEqual(res.extractedDestination, 'https://shopee.vn/product/1/2', 'Must extract clean origin_link destination');
  });

  await test('v1.4.0: Detects 2026 affiliate and link-gate domains', async () => {
    const env = createDetectorSandbox('https://blog.example.org/');
    await new Promise(r => setTimeout(r, 20));

    const affiliateUrls = [
      'https://invl.me/cl123abc',
      'https://adpvn.co/abc123',
      'https://lzd.co/abc123',
      'https://sv.shopee.vn/abc123',
      'https://a.co/d/1234567',
      'https://temu.to/k/abc123',
      'https://onelink.shein.com/12345'
    ];
    for (const u of affiliateUrls) {
      const res = env.api.detectAffiliate(new URL(u));
      assert(res && res.threatType === 'affiliate', `Expected affiliate detection for ${u}`);
    }

    for (const u of ['https://layma.net/abc123', 'https://8link.io/abc123']) {
      const res = env.api.detectAffiliate(new URL(u));
      assert(res && (res.threatType === 'adware' || res.threatType === 'affiliate'), `Expected adware/affiliate detection for ${u}`);
    }
  });

  await test('v1.4.0: Detects & strips zero-redirect SaaS affiliate params (ps_partner_key, ps_xid, dub_id)', async () => {
    const env = createDetectorSandbox('https://blog.example.org/');
    await new Promise(r => setTimeout(r, 20));

    const partnerRes = env.api.detectAffiliate(
      new URL('https://saas.example.com/pricing?ps_partner_key=abc&ps_xid=123')
    );
    assert(partnerRes && partnerRes.threatType === 'affiliate', 'ps_partner_key/ps_xid must be detected as affiliate');
    assert.strictEqual(partnerRes.cleanUrl, 'https://saas.example.com/pricing');

    const dubRes = env.api.detectAffiliate(
      new URL('https://saas.example.com/signup?dub_id=xyz')
    );
    assert(dubRes && dubRes.threatType === 'affiliate', 'dub_id must be detected as affiliate');
    assert.strictEqual(dubRes.cleanUrl, 'https://saas.example.com/signup');
  });

  await test('v1.4.0: Unwraps Open Redirects (Bing Base64URL ck/a, translate.goog, go.bsky.app)', async () => {
    const env = createDetectorSandbox('https://news.example.org/');
    await new Promise(r => setTimeout(r, 20));

    const b64Target = Buffer.from('https://s.shopee.vn/bingTest').toString('base64url');
    const bingRes = env.api.detectAffiliate(
      new URL(`https://www.bing.com/ck/a?u=a1${b64Target}`)
    );
    assert(bingRes && bingRes.threatType === 'affiliate', 'Bing ck/a Base64URL redirect to s.shopee.vn must be detected');

    const translateRes = env.api.detectAffiliate(
      new URL('https://s-shopee-vn.translate.goog/9f2abc?_x_tr_sl=auto&_x_tr_tl=vi')
    );
    assert(translateRes && translateRes.threatType === 'affiliate', 'translate.goog proxy for s.shopee.vn must be detected');

    const bskyRes = env.api.detectAffiliate(
      new URL('https://go.bsky.app/redirect?u=https%3A%2F%2Fs.shopee.vn%2FbskyTest')
    );
    assert(bskyRes && bskyRes.threatType === 'affiliate', 'go.bsky.app redirect to s.shopee.vn must be detected');
  });

  await test('v1.4.0: Blocks IDN Punycode homograph domain as phishing', async () => {
    const env = createDetectorSandbox('https://mail.example.org/');
    await new Promise(r => setTimeout(r, 20));

    const punyRes = env.api.detectAffiliate(new URL('https://xn--pple-43d.com/login'));
    assert(punyRes && punyRes.threatType === 'phishing', 'IDN Punycode domain xn--pple-43d.com must be flagged as phishing');

    const link = new env.MockElement('a', { href: 'https://xn--pple-43d.com/login' });
    link.textContent = 'Sign in';
    env.body.appendChild(link);
    env.api.processElement(link);
    assert(link.classList.contains('aag-blocked'));
    assert.strictEqual(link.getAttribute('data-aag-threat'), 'phishing');
  });

  await test('v1.4.0: Catches Zero-Width character obfuscated affiliate text at Layer 3', async () => {
    const env = createDetectorSandbox('https://www.threads.net/');
    await new Promise(r => setTimeout(r, 20));

    const link = new env.MockElement('a', { href: 'https://example.org/go' });
    link.textContent = 'sh\u200Bope.ee/abc';
    env.body.appendChild(link);

    const res = env.api.detectAffiliate(new URL('https://example.org/go'), link);
    assert(res && res.layer === 3, 'Zero-width obfuscated sh\\u200Bope.ee/abc must be caught at Layer 3');

    env.api.processElement(link);
    assert(link.classList.contains('aag-blocked'));
  });

  await test('v1.4.0: Composite Free Hosting blocks phishing subdomain while allowing benign project', async () => {
    const env = createDetectorSandbox('https://www.facebook.com/');
    await new Promise(r => setTimeout(r, 20));

    const phishRes = env.api.detectAffiliate(new URL('https://casefb123.vercel.app/'));
    assert(phishRes && phishRes.threatType === 'phishing', 'casefb123.vercel.app must be blocked as phishing');

    const safeRes = env.api.detectAffiliate(new URL('https://myportfolio.vercel.app/'));
    assert.strictEqual(safeRes, null, 'myportfolio.vercel.app must NOT be blocked');
  });

  await test('v1.4.0: False-Positive Guard preserves youtube t= & example s=, but strips s & t on x.com', async () => {
    const env = createDetectorSandbox('https://blog.example.org/');
    await new Promise(r => setTimeout(r, 20));

    const ytUrl = 'https://www.youtube.com/watch?v=abc&t=120s';
    assert.strictEqual(env.api.detectAffiliate(new URL(ytUrl)), null, 'YouTube timestamp t=120s must NOT be flagged');
    const ytLink = new env.MockElement('a', { href: ytUrl });
    ytLink.textContent = 'Watch video';
    env.body.appendChild(ytLink);
    env.api.processElement(ytLink);
    assert.strictEqual(ytLink.getAttribute('href'), ytUrl);
    assert(!ytLink.classList.contains('aag-blocked'));

    const searchUrl = 'https://example.com/?s=iphone';
    assert.strictEqual(env.api.detectAffiliate(new URL(searchUrl)), null, 'WordPress search ?s=iphone must NOT be flagged');
    const searchLink = new env.MockElement('a', { href: searchUrl });
    searchLink.textContent = 'Search iPhone';
    env.body.appendChild(searchLink);
    env.api.processElement(searchLink);
    assert.strictEqual(searchLink.getAttribute('href'), searchUrl);
    assert(!searchLink.classList.contains('aag-blocked'));

    const xLink = new env.MockElement('a', { href: 'https://x.com/user/status/1?s=20&t=abc' });
    xLink.textContent = 'View post';
    env.body.appendChild(xLink);
    env.api.processElement(xLink);
    assert.strictEqual(xLink.getAttribute('href'), 'https://x.com/user/status/1', 'x.com s & t tracking params must be stripped');
    assert(!xLink.classList.contains('aag-blocked'), 'x.com link should be cleaned, not blocked');
  });

  await test('v1.4.0: Blocks new Vietnamese phishing domains (etax-gdt.online, evnquocgia.com, bcavneid.com, vneid-capnhat.online) without false-positive on vneid.gov.vn', async () => {
    const env = createDetectorSandbox('https://www.facebook.com/');
    await new Promise(r => setTimeout(r, 20));

    for (const u of [
      'https://etax-gdt.online/login',
      'https://evnquocgia.com/pay',
      'https://bcavneid.com/verify',
      'https://vneid-capnhat.online/'
    ]) {
      const res = env.api.detectAffiliate(new URL(u));
      assert(res && res.threatType === 'phishing', `Expected phishing block for ${u}`);
    }

    assert.strictEqual(
      env.api.detectAffiliate(new URL('https://vneid.gov.vn/')),
      null,
      'Official https://vneid.gov.vn/ must NOT be blocked'
    );
  });

  console.log(`\n========================================`);
  console.log(`Unit & Integration Summary: ${passed} passed, ${failed} failed`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

runAll();
