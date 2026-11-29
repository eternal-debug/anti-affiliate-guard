/**
 * Anti-Affiliate Guard - Early Guard (document_start)
 * 1. Early Meta-Refresh Guard: stops immediate meta-refresh redirects to known
 *    affiliate, clickbait, or phishing domains before detector.js runs at document_idle.
 * 2. Offline ClickFix / Fake CAPTCHA Shield: intercepts dangerous LOLBins commands
 *    copied on Fake CAPTCHA / Win+R lure pages, clears clipboard, and displays a
 *    fullscreen emergency warning.
 */

((root) => {
  'use strict';

  if (root.__AAG_EARLY_GUARD_INIT__) return;
  root.__AAG_EARLY_GUARD_INIT__ = true;

  const protocol = (root.location && root.location.protocol) || '';
  if (!/^https?:$/i.test(protocol)) return;

  // --- Regex Patterns ---
  const LOLBINS_REGEX = /powershell|mshta|cmd\s+\/c|iwr\s|irm\s|iex\b|-encodedcommand|wscript|curl\s+.*\|\s*(?:ba)?sh/i;
  const CLICKFIX_PAGE_REGEX = /win\s*\+\s*r|windows\s*\+\s*r|verify you are human|i am not a robot|turnstile|recaptcha/i;
  const META_REFRESH_CONTENT_REGEX = /^\s*(\d+(?:\.\d+)?)\s*;\s*url\s*=\s*(.+)$/i;

  // Curated offline list of common affiliate, clickbait cloaker, and phishing domains
  const SUSPICIOUS_DOMAINS = new Set([
    // Global Affiliate Networks & Redirectors
    'shareasale.com',
    'awin1.com',
    'zenaps.com',
    'anrdoezrs.net',
    'dpbolvw.net',
    'jdoqocy.com',
    'kqzyfj.com',
    'tkqlhce.com',
    'emjcd.com',
    'qksrv.net',
    'ojrq.net',
    '7eer.net',
    'evyy.net',
    'pjatr.com',
    'pntra.com',
    'pntrac.com',
    'pntrs.com',
    'gopjn.com',
    'linksynergy.com',
    'click.linksynergy.com',
    'track.flexoffers.com',
    'avantlink.com',
    'skimresources.com',
    'go.skimresources.com',
    'viglink.com',
    'redirect.viglink.com',
    'prf.hn',
    'tradedoubler.com',
    'clk.tradedoubler.com',
    'admitad.com',
    'ad.admitad.com',
    'hop.clickbank.net',
    'clickbank.net',
    'jvzoo.com',
    'warriorplus.com',
    'digistore24.com',
    'grsm.io',
    'rstyle.me',
    'howl.me',
    'shop-links.co',
    'go.magik.ly',
    'magik.ly',
    'fave.co',
    'geni.us',
    'amzn.to',
    'amzn.asia',
    'ebay.us',
    'rover.ebay.com',
    's.click.aliexpress.com',
    's.click.taobao.com',
    // SEA / Vietnam Affiliate Networks & Shorteners
    'accesstrade.vn',
    'go.isclix.com',
    'isclix.com',
    'click.accesstrade.vn',
    'masoffer.com',
    'go.masoffer.net',
    'masoffer.net',
    'ecomobi.com',
    'go.ecomobi.com',
    'adpia.vn',
    'click.adpia.vn',
    'invol.co',
    'invl.io',
    'involve.asia',
    'shope.ee',
    's.shopee.vn',
    'shp.ee',
    's.lazada.vn',
    'c.lazada.vn',
    'go.lazada.vn',
    'ti.ki',
    'tokopedia.link',
    // Clickbait / Adware Cloaker Bridges
    'adf.ly',
    'j.gs',
    'q.gs',
    'ouo.io',
    'ouo.press',
    'exe.io',
    'fc.lc',
    'shrinkme.io',
    'link1s.com',
    'traffic123.net',
    'yeumoney.com',
    'laymangay.com',
    '123link.co',
    'megaurl.in',
    'linkvertise.com',
    'direct-link.net',
    'up-to-down.net',
    'loot-link.com',
    'lootlinks.co',
    'work.ink',
    'sub2unlock.com',
    'rekonise.com',
    'boost.ink',
    'mboost.me',
    'sh.st',
    'shorte.st',
    'clk.sh',
    'bc.vc',
    'za.gl'
  ]);

  const SUSPICIOUS_SUBDOMAIN_PREFIX = /^(?:aff|affs|affiliate|click|go|trk|track|tracking|promo|partner|redir|redirect)\./i;
  const PUNYCODE_REGEX = /(^|\.)xn--/i;
  const PHISHING_PATH_OR_HOST_REGEX = /(?:verify[-_]?account|account[-_]?(?:suspended|locked|verify)|security[-_]?(?:alert|check|update)|login[-_]?verify|update[-_]?payment|wallet[-_]?verify|airdrop[-_]?claim|claim[-_]?reward|xac[-_]?minh[-_]?tai[-_]?khoan|khoa[-_]?tai[-_]?khoan|nhan[-_]?qua|trung[-_]?thuong)/i;
  const AFFILIATE_QUERY_KEYS = new Set([
    'aff_id',
    'affiliate_id',
    'clickid',
    'subid',
    'uls_trackid',
    'mmp_pid',
    'irclickid',
    'ranmid',
    'raneaid',
    'ransiteid'
  ]);

  // --- Settings State ---
  const state = {
    loaded: false,
    enabled: true,
    navigationGuardEnabled: true,
    mode: 'hard_disable',
    whitelist: [],
    customDomains: [],
    language: 'vi',
    metaStoppedUrl: null,
    metaObserver: null
  };

  const FALLBACK_I18N = {
    vi: {
      clickfixBadge: 'CẢNH BÁO TẤN CÔNG CLICKFIX',
      clickfixTitle: 'Tuyệt đối KHÔNG dán vào Win + R hoặc Terminal!',
      clickfixDesc: 'Trang web này có dấu hiệu giả mạo CAPTCHA / xác minh người dùng (ClickFix) và vừa cố đưa một câu lệnh hệ thống nguy hiểm vào bộ nhớ tạm (clipboard) của bạn. Tuyệt đối không dán lệnh này vào hộp thoại Win + R (Run) hoặc Terminal / PowerShell.',
      clickfixClipboardCleared: 'Lá chắn đã tự động xóa nội dung nguy hiểm khỏi bộ nhớ tạm của bạn.',
      clickfixDetectedLabel: 'Mẫu lệnh nguy hiểm đã bị chặn:',
      clickfixAdvice: 'Hãy đóng trang web này ngay và không làm theo hướng dẫn yêu cầu nhấn Windows + R, Ctrl + V, Enter.',
      clickfixBtnLeave: 'Rời khỏi trang này',
      clickfixBtnDismiss: 'Tôi đã hiểu, đóng cảnh báo',
      bridgeTitle: '🛡️ Anti-Affiliate Guard đã chặn một chuyển hướng ẩn',
      bridgeDesc: 'Trang này cố tự động chuyển hướng bạn ({rule}).',
      btnGoBack: 'Quay lại',
      btnProceedAnyway: 'Vẫn tiếp tục'
    },
    en: {
      clickfixBadge: 'CLICKFIX MALWARE ATTACK',
      clickfixTitle: 'DO NOT paste into Win + R or Terminal!',
      clickfixDesc: 'This page exhibits Fake CAPTCHA / ClickFix attack signs and just tried to copy a dangerous system command to your clipboard. Never paste this payload into Win + R (Run) or Terminal / PowerShell.',
      clickfixClipboardCleared: 'Anti-Affiliate Guard has cleared the malicious payload from your clipboard.',
      clickfixDetectedLabel: 'Intercepted malicious command:',
      clickfixAdvice: 'Leave this page immediately and do not follow instructions asking you to press Windows + R, Ctrl + V, Enter.',
      clickfixBtnLeave: 'Leave This Page',
      clickfixBtnDismiss: 'I Understand, Dismiss',
      bridgeTitle: '🛡️ Anti-Affiliate Guard stopped a cloaked redirect',
      bridgeDesc: 'This page tried to automatically redirect you ({rule}).',
      btnGoBack: 'Go Back',
      btnProceedAnyway: 'Proceed Anyway'
    }
  };

  function msg(key, vars) {
    const lang = state.language === 'en' ? 'en' : 'vi';
    if (root.__AAG_I18N__ && typeof root.__AAG_I18N__.t === 'function') {
      return root.__AAG_I18N__.t(lang, key, vars);
    }
    let text = (FALLBACK_I18N[lang] && FALLBACK_I18N[lang][key]) || FALLBACK_I18N.vi[key] || key;
    if (vars && typeof vars === 'object') {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), () => String(v ?? ''));
      }
    }
    return text;
  }

  function applySettings(data) {
    if (!data || typeof data !== 'object') return;
    if (typeof data.enabled === 'boolean') state.enabled = data.enabled;
    if (typeof data.navigationGuardEnabled === 'boolean') state.navigationGuardEnabled = data.navigationGuardEnabled;
    if (typeof data.mode === 'string') state.mode = data.mode;
    if (Array.isArray(data.whitelist)) state.whitelist = data.whitelist;
    if (Array.isArray(data.customDomains)) state.customDomains = data.customDomains;
    if (typeof data.language === 'string') state.language = data.language;
  }

  function loadSettings() {
    return new Promise((resolve) => {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get(null, (localData) => {
            if (localData && Object.keys(localData).length > 0) {
              applySettings(localData);
              state.loaded = true;
              resolve();
              return;
            }
            if (chrome.storage.sync) {
              chrome.storage.sync.get(null, (syncData) => {
                applySettings(syncData);
                state.loaded = true;
                resolve();
              });
            } else {
              state.loaded = true;
              resolve();
            }
          });
          return;
        }
      } catch (_) {
        // Ignore storage errors and proceed with safe defaults
      }
      state.loaded = true;
      resolve();
    });
  }

  const settingsReady = loadSettings();

  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes) => {
        const patch = {};
        for (const [key, change] of Object.entries(changes)) {
          patch[key] = change.newValue;
        }
        applySettings(patch);
      });
    }
  } catch (_) {
    // Ignore
  }

  function normalizeHost(host) {
    return String(host || '').trim().toLowerCase().replace(/^www\./, '');
  }

  function isHostWhitelisted() {
    const currentRaw = ((root.location && root.location.hostname) || '').toLowerCase();
    const currentNorm = normalizeHost(currentRaw);
    if (!currentNorm || !Array.isArray(state.whitelist)) return false;

    for (const item of state.whitelist) {
      if (typeof item !== 'string') continue;
      let clean = item.trim().toLowerCase();
      if (!clean) continue;
      clean = clean.replace(/^https?:\/\//, '').split('/')[0].replace(/^\*\./, '').replace(/^www\./, '');
      if (!clean) continue;
      if (currentNorm === clean || currentNorm.endsWith('.' + clean) || currentRaw === clean) {
        return true;
      }
    }
    return false;
  }

  function isMetaGuardAllowed() {
    return (
      state.enabled !== false &&
      state.navigationGuardEnabled !== false &&
      state.mode !== 'highlight_only' &&
      !isHostWhitelisted()
    );
  }

  function matchesDomainEntry(hostname, entry) {
    const clean = String(entry || '').trim().toLowerCase();
    if (!clean) return false;
    if (clean.includes('*')) {
      const escaped = clean.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      return new RegExp(`^${escaped}$`, 'i').test(hostname);
    }
    return hostname === clean || hostname.endsWith('.' + clean);
  }

  function isSuspiciousDomain(hostname) {
    const host = String(hostname || '').toLowerCase();
    if (!host) return false;

    if (SUSPICIOUS_DOMAINS.has(host)) return true;
    const parts = host.split('.');
    for (let i = 1; i < parts.length - 1; i++) {
      const parent = parts.slice(i).join('.');
      if (SUSPICIOUS_DOMAINS.has(parent)) return true;
    }

    if (Array.isArray(state.customDomains)) {
      for (const custom of state.customDomains) {
        if (matchesDomainEntry(host, custom)) return true;
      }
    }
    return false;
  }

  function evaluateMetaRefreshTarget(rawUrl) {
    let parsed;
    try {
      parsed = new URL(rawUrl, root.location.href);
    } catch (_) {
      return null;
    }
    if (!/^https?:$/i.test(parsed.protocol)) return null;

    const currentHost = normalizeHost(root.location.hostname);
    const targetHostRaw = parsed.hostname.toLowerCase();
    const targetHost = normalizeHost(targetHostRaw);
    const isCrossDomain = targetHost !== currentHost;

    if (isSuspiciousDomain(targetHostRaw)) {
      return { url: parsed.href, reason: targetHostRaw };
    }
    if (PUNYCODE_REGEX.test(targetHostRaw)) {
      return { url: parsed.href, reason: `IDN/Punycode (${targetHostRaw})` };
    }
    if (isCrossDomain && SUSPICIOUS_SUBDOMAIN_PREFIX.test(targetHostRaw)) {
      return { url: parsed.href, reason: targetHostRaw };
    }
    if (isCrossDomain && PHISHING_PATH_OR_HOST_REGEX.test(parsed.href)) {
      return { url: parsed.href, reason: `Phishing pattern (${targetHostRaw})` };
    }
    if (isCrossDomain) {
      for (const [k, v] of parsed.searchParams.entries()) {
        const keyLower = k.toLowerCase();
        if (AFFILIATE_QUERY_KEYS.has(keyLower)) {
          return { url: parsed.href, reason: `${targetHostRaw} (?${k})` };
        }
        if (keyLower === 'utm_source' && /^(accesstrade|masoffer|ecomobi|adpia)$/i.test(v)) {
          return { url: parsed.href, reason: `${targetHostRaw} (utm_source=${v})` };
        }
        if (keyLower === 'utm_medium' && /^affiliate$/i.test(v)) {
          return { url: parsed.href, reason: `${targetHostRaw} (utm_medium=affiliate)` };
        }
      }
    }
    return null;
  }

  function parseMetaRefreshElement(metaEl) {
    if (!metaEl || metaEl.nodeType !== 1) return null;
    const httpEquiv = metaEl.getAttribute('http-equiv');
    if (!httpEquiv || httpEquiv.trim().toLowerCase() !== 'refresh') return null;

    const content = metaEl.getAttribute('content');
    if (!content) return null;

    const match = content.match(META_REFRESH_CONTENT_REGEX);
    if (!match) return null;

    const delay = parseFloat(match[1]);
    if (Number.isNaN(delay) || delay < 0 || delay > 2) return null;

    let rawUrl = match[2].trim();
    if (
      (rawUrl.startsWith("'") && rawUrl.endsWith("'")) ||
      (rawUrl.startsWith('"') && rawUrl.endsWith('"'))
    ) {
      rawUrl = rawUrl.slice(1, -1).trim();
    }
    if (!rawUrl) return null;

    return evaluateMetaRefreshTarget(rawUrl);
  }

  function renderEarlyMetaStopBanner(targetUrl, reason) {
    if (state.metaStoppedUrl) return;
    state.metaStoppedUrl = targetUrl;

    const attachBanner = () => {
      if (!document.body) return;
      if (document.getElementById('aag-early-meta-banner') || document.getElementById('aag-bridge-overlay')) {
        return;
      }
      const banner = document.createElement('div');
      banner.id = 'aag-early-meta-banner';
      banner.setAttribute(
        'style',
        'position:fixed;inset:0;z-index:2147483646;background:rgba(15,23,42,0.92);color:#f8fafc;' +
        'display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,-apple-system,sans-serif;'
      );

      const card = document.createElement('div');
      card.setAttribute(
        'style',
        'max-width:520px;width:100%;background:#1e293b;border:1px solid #334155;border-radius:12px;' +
        'padding:24px;box-shadow:0 20px 50px rgba(0,0,0,0.5);'
      );

      const title = document.createElement('h2');
      title.textContent = msg('bridgeTitle');
      title.setAttribute('style', 'margin:0 0 10px 0;font-size:18px;line-height:1.4;color:#f8fafc;');

      const desc = document.createElement('p');
      desc.textContent = msg('bridgeDesc', { rule: reason });
      desc.setAttribute('style', 'margin:0 0 12px 0;font-size:14px;line-height:1.5;color:#cbd5e1;');

      const urlBox = document.createElement('div');
      urlBox.textContent = targetUrl;
      urlBox.setAttribute(
        'style',
        'background:#0f172a;border:1px solid #334155;border-radius:6px;padding:10px 12px;' +
        'font-family:monospace;font-size:12px;color:#94a3b8;word-break:break-all;margin-bottom:18px;'
      );

      const actions = document.createElement('div');
      actions.setAttribute('style', 'display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;');

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.textContent = msg('btnGoBack');
      backBtn.setAttribute(
        'style',
        'padding:9px 16px;border-radius:8px;border:none;background:#2563eb;color:#fff;' +
        'font-size:13px;font-weight:600;cursor:pointer;'
      );
      backBtn.addEventListener('click', () => {
        if (root.history && root.history.length > 1) {
          root.history.back();
        } else {
          root.location.replace('about:blank');
        }
      });

      const proceedBtn = document.createElement('button');
      proceedBtn.type = 'button';
      proceedBtn.textContent = msg('btnProceedAnyway');
      proceedBtn.setAttribute(
        'style',
        'padding:9px 16px;border-radius:8px;border:1px solid #475569;background:transparent;' +
        'color:#cbd5e1;font-size:13px;cursor:pointer;'
      );
      proceedBtn.addEventListener('click', () => {
        try {
          if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({ type: 'ALLOW_ONCE_NAVIGATION', url: targetUrl }, () => {
              if (chrome.runtime && chrome.runtime.lastError) {
                // Ignore messaging errors
              }
            });
          }
        } catch (_) {
          // Ignore messaging errors
        }
        root.location.assign(targetUrl);
      });

      actions.appendChild(backBtn);
      actions.appendChild(proceedBtn);
      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(urlBox);
      card.appendChild(actions);
      banner.appendChild(card);
      document.body.appendChild(banner);
    };

    if (document.body) {
      attachBanner();
    } else {
      document.addEventListener('DOMContentLoaded', attachBanner, { once: true });
    }
  }

  function handleMetaCandidate(metaEl) {
    const hit = parseMetaRefreshElement(metaEl);
    if (!hit) return false;

    const executeStop = () => {
      if (!isMetaGuardAllowed()) return;
      try {
        root.stop();
      } catch (_) {
        // Ignore if window.stop is unavailable in test environment
      }
      try {
        metaEl.setAttribute('data-aag-early-stopped', hit.url);
        metaEl.removeAttribute('http-equiv');
      } catch (_) {
        // Ignore
      }
      root.__AAG_EARLY_META_STOPPED__ = hit;
      if (state.metaObserver) {
        state.metaObserver.disconnect();
        state.metaObserver = null;
      }
      renderEarlyMetaStopBanner(hit.url, hit.reason);
    };

    if (state.loaded) {
      executeStop();
    } else {
      settingsReady.then(executeStop);
    }
    return true;
  }

  function scanMetaRefreshElements(rootNode) {
    if (!rootNode || !rootNode.querySelectorAll) return;
    const metas = rootNode.querySelectorAll('meta[http-equiv]');
    for (let i = 0; i < metas.length; i++) {
      if (handleMetaCandidate(metas[i])) break;
    }
  }

  // Start lightweight MutationObserver for early <meta http-equiv="refresh"> detection
  function initEarlyMetaRefreshGuard() {
    scanMetaRefreshElements(document);

    if (typeof MutationObserver === 'function') {
      const target = document.documentElement || document;
      if (target) {
        const observer = new MutationObserver((mutations) => {
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
              if (!node || node.nodeType !== 1) continue;
              if (node.tagName === 'META') {
                if (handleMetaCandidate(node)) return;
              } else if (node.querySelectorAll) {
                scanMetaRefreshElements(node);
              }
            }
          }
        });
        observer.observe(target, { childList: true, subtree: true });
        state.metaObserver = observer;
      }
    }

    document.addEventListener(
      'DOMContentLoaded',
      () => {
        scanMetaRefreshElements(document);
        if (state.metaObserver) {
          state.metaObserver.disconnect();
          state.metaObserver = null;
        }
      },
      { once: true }
    );
  }

  // --- Feature 2: Offline ClickFix / Fake CAPTCHA Shield ---
  function getCopiedCandidateText(event) {
    const candidates = [];

    if (event && event.clipboardData && typeof event.clipboardData.getData === 'function') {
      try {
        const clipText = event.clipboardData.getData('text/plain');
        if (clipText) candidates.push(clipText);
      } catch (_) {
        // Ignore
      }
    }

    if (typeof root.getSelection === 'function') {
      try {
        const selText = root.getSelection().toString();
        if (selText) candidates.push(selText);
      } catch (_) {
        // Ignore
      }
    }

    const activeEl = document.activeElement;
    if (activeEl && typeof activeEl.value === 'string') {
      const start = typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : 0;
      const end = typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : activeEl.value.length;
      const slice = start !== end ? activeEl.value.slice(start, end) : activeEl.value;
      if (slice) candidates.push(slice);
    }

    if (event && event.target && event.target !== activeEl) {
      if (typeof event.target.value === 'string' && event.target.value) {
        candidates.push(event.target.value);
      } else if (event.target.textContent && event.target.textContent.length <= 4096) {
        candidates.push(event.target.textContent);
      }
    }

    return candidates.join('\n');
  }

  function pageHasClickFixIndicators() {
    const parts = [];
    if (document.title) parts.push(document.title);
    if (document.body) {
      parts.push(document.body.innerText || document.body.textContent || '');
    } else if (document.documentElement) {
      parts.push(document.documentElement.textContent || '');
    }
    const text = parts.join('\n');
    return CLICKFIX_PAGE_REGEX.test(text);
  }

  function clearClipboardSafely(event) {
    if (event) {
      try {
        event.preventDefault();
        event.stopImmediatePropagation();
      } catch (_) {
        // Ignore
      }
      if (event.clipboardData && typeof event.clipboardData.setData === 'function') {
        try {
          event.clipboardData.setData('text/plain', '');
        } catch (_) {
          // Ignore
        }
      }
    }

    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        const p = navigator.clipboard.writeText('');
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
      }
    } catch (_) {
      // Ignore
    }
  }

  function showClickFixEmergencyModal(detectedPayload) {
    const existing = document.getElementById('aag-clickfix-shield-host');
    if (existing) {
      existing.remove();
    }

    const mountPoint = document.documentElement || document.body;
    if (!mountPoint) return;

    const host = document.createElement('div');
    host.id = 'aag-clickfix-shield-host';
    host.setAttribute(
      'style',
      'all:initial !important;position:fixed !important;inset:0 !important;z-index:2147483647 !important;display:block !important;'
    );

    const container = typeof host.attachShadow === 'function' ? host.attachShadow({ mode: 'open' }) : host;

    const style = document.createElement('style');
    style.textContent = `
      .aag-cf-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(12, 10, 14, 0.94);
        backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        box-sizing: border-box;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #f8fafc;
        z-index: 2147483647;
      }
      .aag-cf-card {
        max-width: 580px;
        width: 100%;
        background: #181114;
        border: 2px solid #ef4444;
        border-radius: 14px;
        padding: 28px;
        box-shadow: 0 24px 64px rgba(220, 38, 38, 0.35), 0 0 0 1px rgba(239, 68, 68, 0.25);
        box-sizing: border-box;
      }
      .aag-cf-badge {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: #dc2626;
        color: #ffffff;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.08em;
        padding: 5px 12px;
        border-radius: 999px;
        margin-bottom: 14px;
      }
      .aag-cf-title {
        margin: 0 0 12px 0;
        font-size: 23px;
        line-height: 1.3;
        font-weight: 800;
        color: #fecaca;
      }
      .aag-cf-desc {
        margin: 0 0 14px 0;
        font-size: 14px;
        line-height: 1.6;
        color: #e2e8f0;
      }
      .aag-cf-cleared {
        background: rgba(16, 185, 129, 0.14);
        border: 1px solid rgba(16, 185, 129, 0.45);
        color: #6ee7b7;
        border-radius: 8px;
        padding: 10px 12px;
        font-size: 13px;
        font-weight: 600;
        margin-bottom: 14px;
      }
      .aag-cf-label {
        font-size: 12px;
        font-weight: 700;
        color: #fca5a5;
        margin-bottom: 6px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .aag-cf-code {
        background: #09090b;
        border: 1px solid #7f1d1d;
        border-radius: 8px;
        padding: 10px 12px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 12px;
        line-height: 1.45;
        color: #fca5a5;
        word-break: break-all;
        margin-bottom: 14px;
        max-height: 96px;
        overflow: hidden;
      }
      .aag-cf-advice {
        margin: 0 0 20px 0;
        font-size: 13px;
        line-height: 1.5;
        color: #fde68a;
        font-weight: 600;
      }
      .aag-cf-actions {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .aag-cf-btn-leave {
        padding: 10px 18px;
        border-radius: 8px;
        border: none;
        background: #dc2626;
        color: #ffffff;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
      }
      .aag-cf-btn-leave:hover {
        background: #b91c1c;
      }
      .aag-cf-btn-dismiss {
        padding: 10px 16px;
        border-radius: 8px;
        border: 1px solid #475569;
        background: transparent;
        color: #cbd5e1;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .aag-cf-btn-dismiss:hover {
        background: rgba(255, 255, 255, 0.06);
      }
    `;

    const backdrop = document.createElement('div');
    backdrop.className = 'aag-cf-backdrop';
    backdrop.setAttribute('role', 'alertdialog');
    backdrop.setAttribute('aria-modal', 'true');

    const card = document.createElement('div');
    card.className = 'aag-cf-card';

    const badge = document.createElement('div');
    badge.className = 'aag-cf-badge';
    badge.textContent = '⚠ ' + msg('clickfixBadge');

    const title = document.createElement('h1');
    title.className = 'aag-cf-title';
    title.textContent = msg('clickfixTitle');

    const desc = document.createElement('p');
    desc.className = 'aag-cf-desc';
    desc.textContent = msg('clickfixDesc');

    const cleared = document.createElement('div');
    cleared.className = 'aag-cf-cleared';
    cleared.textContent = '✓ ' + msg('clickfixClipboardCleared');

    const label = document.createElement('div');
    label.className = 'aag-cf-label';
    label.textContent = msg('clickfixDetectedLabel');

    const code = document.createElement('div');
    code.className = 'aag-cf-code';
    const trimmedPayload = String(detectedPayload || '').trim().replace(/\s+/g, ' ');
    code.textContent = trimmedPayload.length > 180 ? trimmedPayload.slice(0, 177) + '...' : trimmedPayload;

    const advice = document.createElement('p');
    advice.className = 'aag-cf-advice';
    advice.textContent = msg('clickfixAdvice');

    const actions = document.createElement('div');
    actions.className = 'aag-cf-actions';

    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.className = 'aag-cf-btn-dismiss';
    dismissBtn.textContent = msg('clickfixBtnDismiss');
    dismissBtn.addEventListener('click', () => {
      host.remove();
    });

    const leaveBtn = document.createElement('button');
    leaveBtn.type = 'button';
    leaveBtn.className = 'aag-cf-btn-leave';
    leaveBtn.textContent = msg('clickfixBtnLeave');
    leaveBtn.addEventListener('click', () => {
      host.remove();
      if (root.history && root.history.length > 1) {
        root.history.back();
      } else {
        root.location.replace('about:blank');
      }
    });

    actions.appendChild(dismissBtn);
    actions.appendChild(leaveBtn);

    card.appendChild(badge);
    card.appendChild(title);
    card.appendChild(desc);
    card.appendChild(cleared);
    card.appendChild(label);
    card.appendChild(code);
    card.appendChild(advice);
    card.appendChild(actions);
    backdrop.appendChild(card);

    container.appendChild(style);
    container.appendChild(backdrop);
    mountPoint.appendChild(host);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        host.remove();
        document.removeEventListener('keydown', onKeyDown, true);
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
  }

  function onCopyCapture(event) {
    if (state.enabled === false || isHostWhitelisted()) return;

    const copiedText = getCopiedCandidateText(event);
    if (!copiedText || !LOLBINS_REGEX.test(copiedText)) return;
    if (!pageHasClickFixIndicators()) return;

    clearClipboardSafely(event);
    root.__AAG_CLICKFIX_BLOCKED__ = {
      timestamp: Date.now(),
      snippet: copiedText.slice(0, 180)
    };
    showClickFixEmergencyModal(copiedText);
  }

  initEarlyMetaRefreshGuard();
  document.addEventListener('copy', onCopyCapture, true);
})(typeof globalThis !== 'undefined' ? globalThis : window);
