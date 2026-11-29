/**
 * Anti-Affiliate Guard - Real Browser Extension E2E Acceptance Test
 * Launches headless Chromium/Edge with the unpacked extension loaded,
 * serves test/test-page.html over HTTP (?ext=1 strips inline script so the
 * real extension content script + service worker + popup are tested end-to-end),
 * and drives real UI & DOM interactions via Chrome DevTools Protocol (CDP).
 *
 * Usage: node test/e2e-browser.js
 */

'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const { spawn } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const MANIFEST_VERSION = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'manifest.json'), 'utf8')).version;

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    process.env.EDGE_PATH,
    process.env.CHROME_PATH
  ].filter(Boolean);

  for (const exe of candidates) {
    if (fs.existsSync(exe)) return exe;
  }
  return null;
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id && this.pending.has(data.id)) {
        const { resolve, reject } = this.pending.get(data.id);
        this.pending.delete(data.id);
        if (data.error) reject(new Error(data.error.message || JSON.stringify(data.error)));
        else resolve(data.result);
      } else if (data.method) {
        this.events.push(data);
      }
    });
  }

  async call(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.call('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      const msg = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Evaluation failed';
      throw new Error(msg);
    }
    return res.result ? res.result.value : undefined;
  }

  close() {
    try { this.ws.close(); } catch (e) {}
  }
}

function startStaticServer() {
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png'
  };

  const server = http.createServer((req, res) => {
    const parsed = new URL(req.url || '/', 'http://127.0.0.1');
    const urlPath = decodeURIComponent(parsed.pathname);
    const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(ROOT_DIR, safeRel === '/' || safeRel === '\\' ? 'test/test-page.html' : safeRel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });

    if (ext === '.html' && parsed.searchParams.get('ext') === '1') {
      let html = fs.readFileSync(filePath, 'utf8');
      html = html.replace(/<script\s+src="\.\.\/data\/i18n\.js"><\/script>\s*/i, '');
      html = html.replace(/<script\s+src="\.\.\/data\/url-engine\.js"><\/script>\s*/i, '');
      html = html.replace(/<script\s+src="\.\.\/content\/detector\.js"><\/script>\s*/i, '');
      res.end(html);
      return;
    }

    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function waitFor(fn, timeoutMs = 8000, intervalMs = 100) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const val = await fn();
      if (val) return val;
    } catch (e) {}
    await new Promise(r => setTimeout(r, intervalMs));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for condition`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

(async () => {
  const browserExe = findBrowserExecutable();
  if (!browserExe) {
    console.error('No compatible Edge/Chrome executable found for unpacked extension E2E test.');
    process.exit(1);
  }

  const { server, baseUrl } = await startStaticServer();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aag-e2e-'));
  const debugPort = 9345;
  let browserProc = null;
  let passed = 0;
  let failed = 0;

  async function runCheck(name, fn) {
    try {
      await fn();
      passed++;
      console.log(`  PASS  ${name}`);
    } catch (err) {
      failed++;
      console.error(`  FAIL  ${name}\n        ${err.message}`);
    }
  }

  try {
    console.log('\n======================================================================');
    console.log('REAL BROWSER UNPACKED EXTENSION E2E ACCEPTANCE SUITE');
    console.log('======================================================================');

    browserProc = spawn(browserExe, [
      '--headless=new',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
      `--disable-extensions-except=${ROOT_DIR}`,
      `--load-extension=${ROOT_DIR}`,
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank'
    ], { stdio: 'ignore' });

    const targets = await waitFor(async () => {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const list = await res.json();
      const sw = list.find(t => t.type === 'service_worker' && t.url.includes('/background/service-worker.js'));
      return sw ? list : null;
    }, 10000, 150);

    const swTarget = targets.find(t => t.type === 'service_worker' && t.url.includes('/background/service-worker.js'));
    const extId = new URL(swTarget.url).hostname;
    console.log(`  Loaded unpacked extension ID: ${extId}`);

    const swClient = new CDPClient(swTarget.webSocketDebuggerUrl);
    await swClient.call('Runtime.enable');

    const testPageUrl = `${baseUrl}/test/test-page.html?ext=1`;
    const newPageRes = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(testPageUrl)}`, { method: 'PUT' });
    const pageTarget = await newPageRes.json();
    const pageClient = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await pageClient.call('Runtime.enable');
    await pageClient.call('Page.enable');

    const pageErrors = [];
    pageClient.ws.addEventListener('message', (m) => {
      const d = JSON.parse(m.data);
      if (d.method === 'Runtime.exceptionThrown') {
        pageErrors.push(d.params?.exceptionDetails?.text || 'Uncaught exception');
      }
    });

    await waitFor(async () => {
      return await pageClient.eval(`Boolean(document.getElementById('aff-amazon')?.classList.contains('aag-blocked'))`);
    }, 8000, 100);

    await runCheck('Extension content script injects cleanly on test-page.html with zero runtime exceptions', async () => {
      assert(pageErrors.length === 0, `Unexpected page exceptions: ${pageErrors.join('; ')}`);
    });

    await runCheck('Self-audit passes 100% of static links, threats, shims, and clean controls in live browser DOM', async () => {
      await pageClient.eval(`document.getElementById('btnRunAudit').click()`);
      const auditText = await pageClient.eval(`document.getElementById('auditOutput').textContent`);
      assert(auditText.includes('[PASS]') && !auditText.includes('[FAIL]'), `Self-audit failed:\n${auditText}`);
    });

    await runCheck('Computed styles apply properly (.aag-blocked strikethrough & .aag-badge visible)', async () => {
      const styles = await pageClient.eval(`(() => {
        const b = document.getElementById('aff-shopee');
        const badge = b.querySelector('.aag-badge');
        const bs = getComputedStyle(b);
        return {
          blockedCursor: bs.cursor,
          blockedDeco: bs.textDecorationLine,
          badgeText: badge ? badge.textContent : ''
        };
      })()`);
      assert(styles.blockedCursor === 'not-allowed', `Expected cursor not-allowed, got ${styles.blockedCursor}`);
      assert(styles.blockedDeco.includes('line-through'), `Expected line-through, got ${styles.blockedDeco}`);
      assert(styles.badgeText === 'Đã chặn link QC', `Unexpected badge text: ${styles.badgeText}`);
    });

    await runCheck('Dynamic MutationObserver intercepts appended affiliate link via chrome extension', async () => {
      await pageClient.eval(`document.getElementById('btnInjectDynamic').click()`);
      const blocked = await waitFor(async () => {
        return await pageClient.eval(`Boolean(document.getElementById('dynamic-aff-link')?.classList.contains('aag-blocked'))`);
      }, 2000, 50);
      assert(blocked, 'Dynamic SPA link was not blocked');
    });

    await runCheck('Facebook fake media clickbait cards render visible overlay badge and block clicks', async () => {
      const cardInfo = await pageClient.eval(`(() => {
        const knownImg = document.getElementById('fb-clickbait-known-img');
        const unknownImg = document.getElementById('fb-clickbait-unknown-img');
        const safeNews = document.getElementById('fb-safe-news-card');
        const badge = knownImg.querySelector('.aag-badge');
        const bs = badge ? getComputedStyle(badge) : null;
        return {
          knownBlocked: knownImg.classList.contains('aag-blocked') && knownImg.classList.contains('aag-media-link'),
          unknownBlocked: unknownImg.classList.contains('aag-blocked'),
          safeUntouched: !safeNews.classList.contains('aag-blocked') && safeNews.getAttribute('href') === 'https://vnexpress.net/tin-tuc.html',
          badgeText: badge ? badge.textContent : '',
          badgePos: bs ? bs.position : ''
        };
      })()`);
      assert(cardInfo.knownBlocked, 'Known clickbait image card must be blocked with aag-media-link');
      assert(cardInfo.unknownBlocked, 'Unknown empty-title clickbait image card must be blocked');
      assert(cardInfo.safeUntouched, 'Legitimate news link card must stay untouched & clean');
      assert(cardInfo.badgeText === 'Bẫy câu view', `Unexpected media badge text: ${cardInfo.badgeText}`);
      assert(cardInfo.badgePos === 'absolute', `Expected absolute overlay badge, got ${cardInfo.badgePos}`);
    });

    await runCheck('Background Navigation Guard intercepts redirect to pure affiliate domain and opens blocked.html', async () => {
      const guardedUrl = await swClient.eval(`(async () => {
        const tab = await chrome.tabs.create({ url: 'https://s.shopee.vn/e2eNavGuardTest', active: false });
        const start = Date.now();
        while (Date.now() - start < 5000) {
          const cur = await chrome.tabs.get(tab.id);
          if (cur.url && cur.url.includes('popup/blocked.html')) {
            await chrome.tabs.remove(tab.id);
            return cur.url;
          }
          await new Promise(r => setTimeout(r, 80));
        }
        try { await chrome.tabs.remove(tab.id); } catch (e) {}
        return '';
      })()`);
      assert(guardedUrl.includes('popup/blocked.html'), `Expected navigation guard to route to blocked.html, got "${guardedUrl}"`);
    });

    await runCheck('Service Worker tracks lifetime neutralized count in chrome.storage.local', async () => {
      const total = await waitFor(async () => {
        const val = await swClient.eval(`chrome.storage.local.get('totalBlockedCount').then(r => r.totalBlockedCount || 0)`);
        return val > 0 ? val : null;
      }, 4000, 100);
      assert(total >= 5, `Expected lifetime counter >= 5, got ${total}`);
    });

    // Open Popup / Dashboard in real extension origin
    const testTabId = await swClient.eval(`chrome.tabs.query({}).then(ts => ts.find(t => t.url && t.url.includes('test-page.html'))?.id)`);
    const popupUrl = `chrome-extension://${extId}/popup/popup.html?tabId=${testTabId}`;
    const popupTabRes = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(popupUrl)}`, { method: 'PUT' });
    const popupTarget = await popupTabRes.json();
    const popupClient = new CDPClient(popupTarget.webSocketDebuggerUrl);
    await popupClient.call('Runtime.enable');
    await popupClient.call('Emulation.setDeviceMetricsOverride', {
      width: 1100,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false
    });

    await waitFor(async () => {
      return await popupClient.eval(`Number(document.getElementById('lifetimeAffiliateCount')?.textContent.replace(/,/g, '') || 0) > 0`);
    }, 5000, 100);

    await runCheck(`Extension Dashboard renders cleanly at 1100px with dynamic v${MANIFEST_VERSION}, rule coverage & zero overflow`, async () => {
      const ui = await popupClient.eval(`(() => ({
        version: document.getElementById('versionPill').textContent,
        lifetime: document.getElementById('lifetimeAffiliateCount').textContent,
        pageCount: Number(document.getElementById('pageAffiliateCount').textContent),
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        gridCols: getComputedStyle(document.querySelector('.dashboard-layout')).gridTemplateColumns
      }))()`);
      assert(ui.version === `v${MANIFEST_VERSION}`, `Expected v${MANIFEST_VERSION}, got ${ui.version}`);
      assert(ui.pageCount >= 5, `Expected pageCount >= 5, got ${ui.pageCount}`);
      assert(!ui.overflow, 'Dashboard has horizontal overflow');
      assert(ui.gridCols.includes(' '), `Expected 2-column grid in dashboard mode, got ${ui.gridCols}`);
    });

    await runCheck('Popup mode width (420px) has zero horizontal overflow', async () => {
      await popupClient.call('Emulation.setDeviceMetricsOverride', {
        width: 420,
        height: 600,
        deviceScaleFactor: 1,
        mobile: false
      });
      const overflow = await popupClient.eval(`document.documentElement.scrollWidth > window.innerWidth`);
      assert(!overflow, 'Popup at 420px width must not horizontally overflow');
    });

    await runCheck('Popup UI tabs, custom domain add/remove, and inline 2-click reset work in real browser', async () => {
      const uiRes = await popupClient.eval(`(async () => {
        document.querySelector('.tab-btn[data-tab="tab-domains"]').click();
        const input = document.getElementById('domainInput');
        input.value = '*e2e-custom-aff.io';
        document.getElementById('addDomainForm').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await new Promise(r => setTimeout(r, 80));
        const addedCount = document.getElementById('customDomainsCount').textContent;
        const addedHtml = document.getElementById('customDomainsList').textContent;

        document.querySelector('.tab-btn[data-tab="tab-backup"]').click();
        const coverage = document.getElementById('ruleCoverageText').textContent;
        const resetBtn = document.getElementById('btnResetDefaults');
        resetBtn.click();
        const armed = resetBtn.classList.contains('confirming') && resetBtn.textContent.includes('Xác nhận');
        resetBtn.click();
        await new Promise(r => setTimeout(r, 80));
        const afterResetCount = document.getElementById('customDomainsCount').textContent;

        return { addedCount, addedHtml, coverage, armed, afterResetCount };
      })()`);
      assert(uiRes.addedCount === '1' && uiRes.addedHtml.includes('*e2e-custom-aff.io'), `Custom domain add failed: ${JSON.stringify(uiRes)}`);
      assert(uiRes.armed, 'First reset click must arm inline confirmation without blocking dialog');
      assert(uiRes.afterResetCount === '0', `Inline reset failed: ${JSON.stringify(uiRes)}`);
      assert(uiRes.coverage.includes('tên miền'), `Expected Vietnamese rule coverage summary, got ${uiRes.coverage}`);
    });

    await runCheck('Buy Me a Coffee section renders VietQR image, bank info, and QR zoom modal cleanly', async () => {
      const coffeeRes = await popupClient.eval(`(async () => {
        const sec = document.getElementById('coffeeSection');
        const img = sec?.querySelector('.coffee-qr-img');
        const modal = document.getElementById('coffeeQrModal');
        const modalImg = modal?.querySelector('.qr-modal-img');
        document.getElementById('btnZoomCoffeeQr').click();
        await new Promise(r => setTimeout(r, 50));
        const modalOpen = !modal.classList.contains('hidden');
        const modalOverflow = document.documentElement.scrollWidth > window.innerWidth;
        document.getElementById('btnCloseCoffeeQrModal').click();
        await new Promise(r => setTimeout(r, 50));
        const modalClosed = modal.classList.contains('hidden');
        return {
          hasSection: Boolean(sec),
          text: sec ? sec.textContent : '',
          imgComplete: Boolean(img && img.complete && img.naturalWidth > 100),
          modalImgComplete: Boolean(modalImg && modalImg.complete && modalImg.naturalWidth > 100),
          modalOpen,
          modalOverflow,
          modalClosed
        };
      })()`);
      assert(coffeeRes.hasSection, 'Missing #coffeeSection');
      assert(coffeeRes.text.includes('Ủng hộ ly cà phê'), 'Missing Vietnamese coffee section title');
      assert(coffeeRes.text.includes('Techcombank'), 'Missing Techcombank label');
      assert(coffeeRes.text.includes('TRAN QUOC CUONG'), 'Missing TRAN QUOC CUONG account name');
      assert(coffeeRes.text.includes('1907 3836 4710 14'), 'Missing 1907 3836 4710 14 account number');
      assert(coffeeRes.imgComplete, 'coffee-qr.png failed to load in popup');
      assert(coffeeRes.modalImgComplete, 'Modal QR image failed to load');
      assert(coffeeRes.modalOpen && coffeeRes.modalClosed, 'QR zoom modal failed open/close cycle');
      assert(!coffeeRes.modalOverflow, 'QR modal caused horizontal overflow');
    });

    await runCheck('Language defaults to Vietnamese (vi) and live-switches between EN and VI across popup and active page', async () => {
      const initial = await popupClient.eval(`(() => ({
        lang: document.documentElement.lang,
        viActive: document.querySelector('.lang-btn[data-lang="vi"]').classList.contains('active'),
        statusText: document.getElementById('statusText').textContent
      }))()`);
      assert(initial.lang === 'vi' && initial.viActive, `Expected default language vi, got ${JSON.stringify(initial)}`);
      assert(initial.statusText === 'Đang bảo vệ', `Expected Vietnamese statusText, got ${initial.statusText}`);

      await popupClient.eval(`document.querySelector('.lang-btn[data-lang="en"]').click()`);
      await waitFor(async () => {
        return await popupClient.eval(`document.documentElement.lang === 'en' && document.getElementById('coffeeSectionTitle').textContent.includes('Buy Me a Coffee')`);
      }, 3000, 80);

      const enOverflow = await popupClient.eval(`document.documentElement.scrollWidth > window.innerWidth`);
      assert(!enOverflow, 'Popup at 420px width must not horizontally overflow in English');

      const pageBadgeEn = await waitFor(async () => {
        const txt = await pageClient.eval(`document.querySelector('#aff-shopee .aag-badge')?.textContent || ''`);
        return txt === 'Affiliate blocked' ? txt : null;
      }, 4000, 80);
      assert(pageBadgeEn === 'Affiliate blocked', `Expected English badge after switch, got ${pageBadgeEn}`);

      await popupClient.eval(`document.querySelector('.lang-btn[data-lang="vi"]').click()`);
      await waitFor(async () => {
        return await popupClient.eval(`document.documentElement.lang === 'vi' && document.getElementById('coffeeSectionTitle').textContent.includes('Ủng hộ ly cà phê')`);
      }, 3000, 80);

      const pageBadgeVi = await waitFor(async () => {
        const txt = await pageClient.eval(`document.querySelector('#aff-shopee .aag-badge')?.textContent || ''`);
        return txt === 'Đã chặn link QC' ? txt : null;
      }, 4000, 80);
      assert(pageBadgeVi === 'Đã chặn link QC', `Expected Vietnamese badge after switch back, got ${pageBadgeVi}`);
    });

    await runCheck('Mode switching (clean_strip & highlight_only) updates real test page in real time', async () => {
      await swClient.eval(`(async () => {
        await chrome.storage.local.set({ mode: 'clean_strip' });
        const tabs = await chrome.tabs.query({});
        const testTab = tabs.find(t => t.url && t.url.includes('test-page.html'));
        if (testTab) await chrome.tabs.sendMessage(testTab.id, { type: 'SETTINGS_UPDATED' });
      })()`);

      const cleanedHref = await waitFor(async () => {
        return await pageClient.eval(`(() => {
          const el = document.getElementById('aff-param');
          return el && el.classList.contains('aag-cleaned') ? el.getAttribute('href') : null;
        })()`);
      }, 4000, 100);
      assert(!cleanedHref.includes('tag='), `Expected cleaned URL without tag=, got ${cleanedHref}`);

      const shopeeBlocked = await pageClient.eval(`document.getElementById('aff-shopee').classList.contains('aag-blocked')`);
      assert(shopeeBlocked, 'Pure redirect s.shopee.vn must remain hard-disabled in clean_strip mode');

      await swClient.eval(`(async () => {
        await chrome.storage.local.set({ mode: 'highlight_only' });
        const tabs = await chrome.tabs.query({});
        const testTab = tabs.find(t => t.url && t.url.includes('test-page.html'));
        if (testTab) await chrome.tabs.sendMessage(testTab.id, { type: 'SETTINGS_UPDATED' });
      })()`);

      const highlightedHref = await waitFor(async () => {
        return await pageClient.eval(`(() => {
          const el = document.getElementById('aff-param');
          return el && el.classList.contains('aag-highlight') ? el.getAttribute('href') : null;
        })()`);
      }, 4000, 100);
      assert(highlightedHref.includes('tag=reviewer-20'), 'Highlight mode must keep original href untouched');
    });

    await runCheck('Whitelisting 127.0.0.1 restores all links cleanly and un-whitelisting re-neutralizes them', async () => {
      await swClient.eval(`(async () => {
        await chrome.storage.local.set({ mode: 'hard_disable', whitelist: ['127.0.0.1'] });
        const tabs = await chrome.tabs.query({});
        const testTab = tabs.find(t => t.url && t.url.includes('test-page.html'));
        if (testTab) await chrome.tabs.sendMessage(testTab.id, { type: 'WHITELIST_TOGGLED', whitelisted: true });
      })()`);

      await waitFor(async () => {
        return await pageClient.eval(`document.querySelectorAll('.aag-blocked, .aag-cleaned, .aag-highlight, .aag-badge').length === 0`);
      }, 4000, 100);

      await swClient.eval(`(async () => {
        await chrome.storage.local.set({ whitelist: [] });
        const tabs = await chrome.tabs.query({});
        const testTab = tabs.find(t => t.url && t.url.includes('test-page.html'));
        if (testTab) await chrome.tabs.sendMessage(testTab.id, { type: 'WHITELIST_TOGGLED', whitelisted: false });
      })()`);

      const reBlocked = await waitFor(async () => {
        return await pageClient.eval(`document.getElementById('aff-amazon').classList.contains('aag-blocked')`);
      }, 4000, 100);
      assert(reBlocked, 'Un-whitelisting must re-apply protection');
    });

    popupClient.close();
    pageClient.close();
    swClient.close();
  } finally {
    server.close();
    if (browserProc) {
      browserProc.kill();
      await new Promise(r => setTimeout(r, 800));
    }
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch (e) {}
  }

  console.log(`\n======================================================================`);
  console.log(`  E2E Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  console.log(`======================================================================\n`);

  process.exit(failed === 0 ? 0 : 1);
})();
