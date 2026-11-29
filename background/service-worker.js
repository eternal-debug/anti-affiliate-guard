/**
 * Anti-Affiliate Guard - Background Service Worker (Manifest V3)
 * Manages extension lifecycle, badge indicators, MV3 session state persistence
 * with race-free hydration, atomic lifetime counters, navigation redirect guard,
 * context menus, and messaging.
 */

if (typeof importScripts === 'function') {
  try {
    if (typeof globalThis.__AAG_I18N__ === 'undefined') {
      importScripts('/data/i18n.js');
    }
    if (typeof globalThis.__AAG_URL_ENGINE__ === 'undefined') {
      importScripts('/data/url-engine.js');
    }
  } catch (err) {
    // Ignored in test sandboxes that inject __AAG_I18N__ / __AAG_URL_ENGINE__ directly
  }
}

const DEFAULT_SETTINGS = {
  enabled: true,
  language: 'vi',
  mode: 'hard_disable', // 'hard_disable' | 'clean_strip' | 'highlight_only'
  heuristicEnabled: true,
  clickbaitGuardEnabled: true,
  navigationGuardEnabled: true,
  fbclidEnabled: true,
  telemetryEnabled: true,
  unwrapRedirectors: true,
  showBadges: true,
  silentTelemetry: true,
  whitelist: [],
  customDomains: [],
  customParams: [],
  totalBlockedCount: 0
};

const SESSION_KEY_TAB_STATS = 'aag_tab_badge_state';
const MAX_SESSION_TABS = 120;
const ALLOW_ONCE_TTL_MS = 20000;
const MAX_ALLOW_ONCE = 200;

// In-memory write-through cache for per-tab detected affiliate link stats
const tabBadgeState = new Map();

// One-time bypass URLs approved by the user ("Open anyway" / "Proceed Anyway")
const allowOnceUrls = new Map();
const recentTabGuards = new Map();

// Cached ruleset and compiled matcher loaded once per worker wake-up
let cachedDefaultRules = null;
let rulesLoadPromise = null;
let cachedNavConfig = null;

// Singleton hydration promise so MV3 wake-up never overwrites other tabs in session storage
let hydrationPromise = null;
let sessionHydrated = false;

// Promise queue to serialize lifetime counter increments and prevent race conditions
let counterQueue = Promise.resolve();

function getEngine() {
  return (typeof globalThis !== 'undefined' && globalThis.__AAG_URL_ENGINE__) || null;
}

function getI18n() {
  return (typeof globalThis !== 'undefined' && globalThis.__AAG_I18N__) || null;
}

function tr(lang, key, vars, fallback) {
  const i18n = getI18n();
  if (i18n && typeof i18n.t === 'function') {
    return i18n.t(lang, key, vars);
  }
  return fallback || key;
}

/**
 * Load bundled default-rules.json once inside extension origin (no web_accessible_resources needed)
 */
async function loadDefaultRules() {
  if (cachedDefaultRules) return cachedDefaultRules;
  if (rulesLoadPromise) return rulesLoadPromise;

  rulesLoadPromise = (async () => {
    try {
      if (typeof fetch === 'function' && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
        const res = await fetch(chrome.runtime.getURL('data/default-rules.json'));
        if (res && res.ok) {
          cachedDefaultRules = await res.json();
          cachedNavConfig = null;
          return cachedDefaultRules;
        }
      }
    } catch (err) {
      // Ignore in unit-test sandboxes without fetch
    } finally {
      rulesLoadPromise = null;
    }
    return cachedDefaultRules;
  })();

  return rulesLoadPromise;
}

async function getNavConfig() {
  const rules = await loadDefaultRules();
  const engine = getEngine();
  if (!rules || !engine) return null;

  if (cachedNavConfig) return cachedNavConfig;

  try {
    const stored = await chrome.storage.local.get([
      'enabled',
      'language',
      'mode',
      'navigationGuardEnabled',
      'fbclidEnabled',
      'telemetryEnabled',
      'unwrapRedirectors',
      'whitelist',
      'customDomains',
      'customParams'
    ]);
    const merged = { ...DEFAULT_SETTINGS, ...(stored || {}) };
    const compiled = engine.compileRules(rules, {
      customDomains: merged.customDomains || [],
      customParams: merged.customParams || []
    });
    cachedNavConfig = { settings: merged, compiled };
    return cachedNavConfig;
  } catch (err) {
    return null;
  }
}

function registerAllowOnce(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return;
  const now = Date.now();
  for (const [k, exp] of allowOnceUrls.entries()) {
    if (exp <= now) allowOnceUrls.delete(k);
  }
  while (allowOnceUrls.size >= MAX_ALLOW_ONCE) {
    const oldest = allowOnceUrls.keys().next().value;
    if (!oldest) break;
    allowOnceUrls.delete(oldest);
  }

  const engine = getEngine();
  const parsed = engine ? engine.safeParseUrl(rawUrl) : null;
  const primary = parsed ? parsed.href : rawUrl;
  allowOnceUrls.set(primary, now + ALLOW_ONCE_TTL_MS);

  if (parsed && engine && cachedNavConfig && cachedNavConfig.compiled) {
    const candidates = engine.extractRedirectCandidates(parsed, cachedNavConfig.compiled);
    for (const c of candidates) {
      allowOnceUrls.set(c.href, now + ALLOW_ONCE_TTL_MS);
    }
  } else if (parsed && engine) {
    const candidates = engine.extractRedirectCandidates(parsed, null);
    for (const c of candidates) {
      allowOnceUrls.set(c.href, now + ALLOW_ONCE_TTL_MS);
    }
  }
}

function isAllowOnceActive(urlStr) {
  if (!urlStr) return false;
  const exp = allowOnceUrls.get(urlStr);
  if (!exp) return false;
  if (exp <= Date.now()) {
    allowOnceUrls.delete(urlStr);
    return false;
  }
  return true;
}

function isHostWhitelisted(hostname, whitelist) {
  if (!hostname || !Array.isArray(whitelist)) return false;
  const lower = hostname.toLowerCase();
  return whitelist.some(entry => {
    const w = String(entry || '').toLowerCase().trim();
    return w && (lower === w || lower.endsWith('.' + w));
  });
}

/**
 * Safely call chrome.action methods without unhandled rejection when a tab closes mid-flight
 */
function safeActionCall(fn, arg) {
  try {
    if (typeof chrome === 'undefined' || !chrome.action || typeof fn !== 'function') return;
    const res = fn.call(chrome.action, arg);
    if (res && typeof res.catch === 'function') {
      res.catch(() => {});
    }
  } catch (err) {
    // Ignore closed-tab action errors
  }
}

/**
 * Hydrate tabBadgeState from chrome.storage.session once per worker wake-up
 */
function ensureSessionHydrated() {
  if (sessionHydrated) return Promise.resolve();
  if (hydrationPromise) return hydrationPromise;

  hydrationPromise = (async () => {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
        const data = await chrome.storage.session.get(SESSION_KEY_TAB_STATS);
        const stored = data && data[SESSION_KEY_TAB_STATS];
        if (stored && typeof stored === 'object') {
          for (const [tabIdStr, stats] of Object.entries(stored)) {
            const tabId = Number(tabIdStr);
            if (!Number.isNaN(tabId) && !tabBadgeState.has(tabId)) {
              tabBadgeState.set(tabId, stats);
            }
          }
        }
      }
    } catch (err) {
      // Ignore session hydration errors in restricted environments
    } finally {
      sessionHydrated = true;
    }
  })();

  return hydrationPromise;
}

/**
 * Persist tabBadgeState to chrome.storage.session after hydration
 */
async function syncSessionState() {
  try {
    await ensureSessionHydrated();
    if (tabBadgeState.size > MAX_SESSION_TABS) {
      const sorted = Array.from(tabBadgeState.entries())
        .sort((a, b) => ((b[1] && b[1].updatedAt) || 0) - ((a[1] && a[1].updatedAt) || 0));
      tabBadgeState.clear();
      for (const [tid, st] of sorted.slice(0, MAX_SESSION_TABS)) {
        tabBadgeState.set(tid, st);
      }
    }
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
      const serialized = {};
      for (const [tabId, stats] of tabBadgeState.entries()) {
        serialized[String(tabId)] = stats;
      }
      await chrome.storage.session.set({ [SESSION_KEY_TAB_STATS]: serialized });
    }
  } catch (err) {
    // Ignore session storage errors
  }
}

/**
 * Initialize extension defaults in storage if not already present.
 */
async function initializeStorage() {
  try {
    const current = await chrome.storage.local.get(null);
    const toSet = {};

    for (const [key, defaultValue] of Object.entries(DEFAULT_SETTINGS)) {
      if (current[key] === undefined) {
        toSet[key] = defaultValue;
      }
    }

    if (Object.keys(toSet).length > 0) {
      await chrome.storage.local.set(toSet);
    }
  } catch (err) {
    console.error('[Anti-Affiliate Guard] Failed to initialize storage:', err);
  }
}

/**
 * Register Context Menus
 */
async function setupContextMenus() {
  if (!chrome.contextMenus) return;

  let lang = DEFAULT_SETTINGS.language;
  try {
    const stored = await chrome.storage.local.get(['language']);
    if (stored && stored.language) lang = stored.language;
  } catch (err) {}

  await new Promise((resolve) => {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: 'aag_toggle_site',
        title: tr(lang, 'menuToggleSiteDefault', null, 'Toggle Anti-Affiliate Guard on this site'),
        contexts: ['action', 'page']
      }, () => { if (chrome.runtime.lastError) {} });

      chrome.contextMenus.create({
        id: 'aag_pause_resume',
        title: tr(lang, 'menuPauseGlobal', null, 'Pause Anti-Affiliate Guard'),
        contexts: ['action', 'page']
      }, () => { if (chrome.runtime.lastError) {} });

      chrome.contextMenus.create({
        id: 'aag_open_dashboard',
        title: tr(lang, 'menuOpenDashboard', null, 'Open Dashboard'),
        contexts: ['action', 'page']
      }, () => { if (chrome.runtime.lastError) {} });

      updateMenuTitles().finally(resolve);
    });
  });
}

/**
 * Update Context Menu dynamic labels according to current storage state
 */
async function updateMenuTitles(tab) {
  if (!chrome.contextMenus) return;

  try {
    const { enabled, whitelist = [], language } = await chrome.storage.local.get(['enabled', 'whitelist', 'language']);
    const lang = language || DEFAULT_SETTINGS.language;

    chrome.contextMenus.update('aag_pause_resume', {
      title: enabled === false
        ? tr(lang, 'menuResumeGlobal', null, 'Resume Anti-Affiliate Guard')
        : tr(lang, 'menuPauseGlobal', null, 'Pause Anti-Affiliate Guard')
    }, () => {
      if (chrome.runtime.lastError) {}
    });

    chrome.contextMenus.update('aag_open_dashboard', {
      title: tr(lang, 'menuOpenDashboard', null, 'Open Dashboard')
    }, () => {
      if (chrome.runtime.lastError) {}
    });

    if (tab && tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://'))) {
      const hostname = new URL(tab.url).hostname.toLowerCase();
      const isWhitelisted = isHostWhitelisted(hostname, whitelist);
      chrome.contextMenus.update('aag_toggle_site', {
        enabled: true,
        title: isWhitelisted
          ? tr(lang, 'menuResumeSite', { host: hostname }, `Resume on this site (${hostname})`)
          : tr(lang, 'menuPauseSite', { host: hostname }, `Pause on this site (${hostname})`)
      }, () => {
        if (chrome.runtime.lastError) {}
      });
    } else if (tab) {
      chrome.contextMenus.update('aag_toggle_site', {
        enabled: false,
        title: tr(lang, 'menuToggleSiteNa', null, 'Toggle on this site (N/A on system page)')
      }, () => {
        if (chrome.runtime.lastError) {}
      });
    }
  } catch (err) {
    // Ignore context menu update errors
  }
}

/**
 * Update badge text and color for a specific tab
 */
function updateTabBadge(tabId, count, mode = 'hard_disable', stats = null) {
  if (!tabId || tabId < 0) return;

  if (count && count > 0) {
    const badgeText = count > 99 ? '99+' : String(count);
    safeActionCall(chrome.action.setBadgeText, { text: badgeText, tabId });

    let color = '#ef4444';
    if (mode === 'highlight_only') {
      color = '#f97316';
    } else if (stats && stats.blockedCount === 0 && stats.cleanedCount > 0) {
      color = '#10b981';
    }

    safeActionCall(chrome.action.setBadgeBackgroundColor, { color, tabId });
    if (chrome.action.setBadgeTextColor) {
      safeActionCall(chrome.action.setBadgeTextColor, { color: '#ffffff', tabId });
    }
  } else {
    safeActionCall(chrome.action.setBadgeText, { text: '', tabId });
  }
}

/**
 * Atomically increment the lifetime blocked links counter in storage via serialized queue
 */
function incrementLifetimeCounter(incrementBy = 1) {
  if (typeof incrementBy !== 'number' || incrementBy <= 0) return Promise.resolve();

  counterQueue = counterQueue.then(async () => {
    try {
      const { totalBlockedCount = 0 } = await chrome.storage.local.get('totalBlockedCount');
      const newCount = Number(totalBlockedCount || 0) + incrementBy;
      await chrome.storage.local.set({ totalBlockedCount: newCount });
    } catch (err) {
      console.error('[Anti-Affiliate Guard] Failed to increment lifetime counter:', err);
    }
  });

  return counterQueue;
}

/**
 * Guard against HTTP 302 / JS post-click redirect chains hitting affiliate redirectors,
 * clickbait cloakers, phishing, adware, or gambling pages.
 */
async function handleTabNavigationGuard(tabId, rawUrl) {
  if (!tabId || !rawUrl) return false;
  if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) return false;

  const engine = getEngine();
  if (!engine) return false;

  const parsedUrl = engine.safeParseUrl(rawUrl);
  if (!parsedUrl) return false;

  const recent = recentTabGuards.get(tabId);
  if (recent && recent.url === parsedUrl.href && Date.now() - recent.ts < 1500) {
    return false;
  }

  if (isAllowOnceActive(parsedUrl.href)) {
    return false;
  }

  const navConfig = await getNavConfig();
  if (!navConfig) return false;

  const { settings, compiled } = navConfig;
  if (settings.enabled === false || settings.navigationGuardEnabled === false || settings.mode === 'highlight_only') {
    return false;
  }

  if (isHostWhitelisted(parsedUrl.hostname, settings.whitelist)) {
    return false;
  }

  const detection = engine.analyzeUrl(parsedUrl, compiled, {
    currentHostname: '',
    lang: settings.language || DEFAULT_SETTINGS.language,
    fbclidEnabled: settings.fbclidEnabled !== false,
    telemetryEnabled: settings.telemetryEnabled !== false,
    unwrapRedirectors: settings.unwrapRedirectors !== false
  });

  if (!detection || !detection.isAffiliate || detection.isTelemetryOnly) {
    return false;
  }

  const isDangerous = engine.DANGEROUS_THREATS.has(detection.threatType);
  const cleanCandidate = detection.cleanUrl || (!isDangerous ? detection.extractedDestination : '');

  // Ignore if cleanCandidate is identical to current URL
  if (cleanCandidate && cleanCandidate === parsedUrl.href && !detection.isPureRedirect && !isDangerous) {
    return false;
  }

  recentTabGuards.set(tabId, { url: parsedUrl.href, ts: Date.now() });

  // In Clean & Strip mode, directly sanitize affiliate query params or extract clean destination
  if (settings.mode === 'clean_strip' && cleanCandidate && !isDangerous) {
    if (typeof chrome.tabs.update === 'function') {
      await chrome.tabs.update(tabId, { url: cleanCandidate });
      await incrementLifetimeCounter(1);
      return true;
    }
  }

  // Block pure redirects, clickbait cloakers, threats, or affiliate params in Hard Disable mode
  if (detection.isPureRedirect || isDangerous || cleanCandidate) {
    if (typeof chrome.tabs.update === 'function' && chrome.runtime && chrome.runtime.getURL) {
      const blockedUrl = new URL(chrome.runtime.getURL('popup/blocked.html'));
      blockedUrl.searchParams.set('url', parsedUrl.href);
      if (cleanCandidate && !isDangerous) {
        blockedUrl.searchParams.set('cleanUrl', cleanCandidate);
      }
      blockedUrl.searchParams.set('threat', detection.threatType || 'affiliate');
      blockedUrl.searchParams.set('rule', detection.matchedRule || '');
      blockedUrl.searchParams.set('badge', detection.badgeLabel || tr(settings.language, 'badgeAffiliateBlocked', null, '[BLOCKED]'));
      blockedUrl.searchParams.set('lang', settings.language || DEFAULT_SETTINGS.language);

      await chrome.tabs.update(tabId, { url: blockedUrl.toString() });
      await incrementLifetimeCounter(1);
      return true;
    }
  }

  return false;
}

// ============================================================================
// Extension Lifecycle Events
// ============================================================================

chrome.runtime.onInstalled.addListener(async () => {
  await initializeStorage();
  await ensureSessionHydrated();
  await setupContextMenus();
});

chrome.runtime.onStartup.addListener(async () => {
  await ensureSessionHydrated();
  await setupContextMenus();
});

// ============================================================================
// Context Menu Click Handling
// ============================================================================

if (chrome.contextMenus && chrome.contextMenus.onClicked) {
  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (!tab) return;

    const { enabled, whitelist = [] } = await chrome.storage.local.get(['enabled', 'whitelist']);

    switch (info.menuItemId) {
      case 'aag_toggle_site': {
        if (!tab.url || (!tab.url.startsWith('http://') && !tab.url.startsWith('https://'))) {
          return;
        }
        const hostname = new URL(tab.url).hostname.toLowerCase();
        const isCurrentlyWhitelisted = isHostWhitelisted(hostname, whitelist);

        let updatedWhitelist;
        let isNowWhitelisted = false;

        if (isCurrentlyWhitelisted) {
          updatedWhitelist = whitelist.filter(entry => {
            const w = String(entry || '').toLowerCase().trim();
            return w !== hostname && !hostname.endsWith('.' + w);
          });
          isNowWhitelisted = false;
        } else {
          updatedWhitelist = [...whitelist, hostname];
          isNowWhitelisted = true;
        }

        await chrome.storage.local.set({ whitelist: updatedWhitelist });

        chrome.tabs.sendMessage(tab.id, {
          type: 'WHITELIST_TOGGLED',
          hostname,
          whitelisted: isNowWhitelisted
        }).catch(() => {});

        if (isNowWhitelisted) {
          await ensureSessionHydrated();
          tabBadgeState.delete(tab.id);
          await syncSessionState();
          safeActionCall(chrome.action.setBadgeText, { text: '', tabId: tab.id });
        }

        updateMenuTitles(tab);
        break;
      }

      case 'aag_pause_resume': {
        const newEnabled = !(enabled !== false);
        await chrome.storage.local.set({ enabled: newEnabled });

        chrome.tabs.sendMessage(tab.id, {
          type: 'GLOBAL_STATE_TOGGLED',
          enabled: newEnabled
        }).catch(() => {});

        if (!newEnabled) {
          safeActionCall(chrome.action.setBadgeText, { text: '', tabId: tab.id });
        }

        updateMenuTitles(tab);
        break;
      }

      case 'aag_open_dashboard': {
        const dashUrl = tab && tab.id
          ? chrome.runtime.getURL(`popup/popup.html?tabId=${tab.id}`)
          : chrome.runtime.getURL('popup/popup.html');
        chrome.tabs.create({ url: dashUrl });
        break;
      }
    }
  });
}

// ============================================================================
// Tab Management & Navigation
// ============================================================================

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab) {
      updateMenuTitles(tab);
    }
  } catch (err) {}
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    try {
      const intercepted = await handleTabNavigationGuard(tabId, changeInfo.url);
      if (intercepted) return;
    } catch (err) {}
  }

  if (changeInfo.status === 'loading') {
    await ensureSessionHydrated();
    if (tabBadgeState.has(tabId)) {
      tabBadgeState.delete(tabId);
      await syncSessionState();
    }
    safeActionCall(chrome.action.setBadgeText, { text: '', tabId });
  } else if (changeInfo.status === 'complete' && tab) {
    updateMenuTitles(tab);
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  recentTabGuards.delete(tabId);
  await ensureSessionHydrated();
  if (tabBadgeState.has(tabId)) {
    tabBadgeState.delete(tabId);
    await syncSessionState();
  }
});

// ============================================================================
// Storage Changes Listener
// ============================================================================

chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (areaName !== 'local') return;

  cachedNavConfig = null;

  if (changes.enabled || changes.language) {
    const isEnabled = changes.enabled ? changes.enabled.newValue !== false : true;
    if (chrome.contextMenus) {
      if (changes.language) {
        if (typeof chrome.tabs?.query === 'function') {
          try {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            await updateMenuTitles(tabs && tabs[0]);
          } catch (err) {
            await updateMenuTitles();
          }
        } else {
          await updateMenuTitles();
        }
      } else if (changes.enabled) {
        chrome.storage.local.get(['language']).then(({ language }) => {
          const lang = language || DEFAULT_SETTINGS.language;
          chrome.contextMenus.update('aag_pause_resume', {
            title: isEnabled
              ? tr(lang, 'menuPauseGlobal', null, 'Pause Anti-Affiliate Guard')
              : tr(lang, 'menuResumeGlobal', null, 'Resume Anti-Affiliate Guard')
          }, () => {
            if (chrome.runtime.lastError) {}
          });
        }).catch(() => {});
      }
    }

    if (changes.enabled && !isEnabled) {
      ensureSessionHydrated().then(() => {
        for (const tabId of tabBadgeState.keys()) {
          safeActionCall(chrome.action.setBadgeText, { text: '', tabId });
        }
      });
    }
  }
});

// ============================================================================
// Runtime Messages Listener
// ============================================================================

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  const senderTabId = message.tabId || (sender && sender.tab && sender.tab.id);

  switch (message.type) {
    case 'GET_DEFAULT_RULES': {
      loadDefaultRules().then((rules) => {
        sendResponse({ success: Boolean(rules), rules: rules || null });
      });
      return true;
    }

    case 'ALLOW_ONCE_NAVIGATION': {
      if (message.url) {
        registerAllowOnce(String(message.url));
      }
      sendResponse({ success: true });
      return false;
    }

    case 'PROCEED_BLOCKED_NAVIGATION': {
      const targetUrl = String(message.url || '');
      const engine = getEngine();
      const parsed = engine ? engine.safeParseUrl(targetUrl) : null;
      if (!parsed) {
        sendResponse({ success: false, error: 'Invalid URL' });
        return false;
      }
      registerAllowOnce(parsed.href);
      if (senderTabId && typeof chrome.tabs.update === 'function') {
        chrome.tabs.update(senderTabId, { url: parsed.href }).then(
          () => sendResponse({ success: true }),
          () => sendResponse({ success: false })
        );
        return true;
      }
      sendResponse({ success: true });
      return false;
    }

    case 'UPDATE_BADGE': {
      const count = typeof message.count === 'number' ? message.count : 0;
      const mode = message.mode || 'hard_disable';
      const rawItems = Array.isArray(message.items) ? message.items.slice(0, 100) : [];
      const sanitizedItems = rawItems.map(item => ({
        url: String(item.url || '').slice(0, 600),
        cleanUrl: String(item.cleanUrl || '').slice(0, 600),
        hostname: String(item.hostname || '').slice(0, 120),
        threatType: String(item.threatType || 'affiliate'),
        mode: String(item.mode || mode),
        rule: String(item.rule || '').slice(0, 200)
      }));
      const stats = {
        count,
        mode,
        blockedCount: typeof message.blockedCount === 'number' ? message.blockedCount : 0,
        cleanedCount: typeof message.cleanedCount === 'number' ? message.cleanedCount : 0,
        highlightCount: typeof message.highlightCount === 'number' ? message.highlightCount : 0,
        silentCleanedCount: typeof message.silentCleanedCount === 'number' ? message.silentCleanedCount : 0,
        breakdown: message.breakdown || { affiliate: 0, phishing: 0, adware: 0, gambling: 0, clickbait: 0, telemetry: 0 },
        items: sanitizedItems,
        url: (sender && sender.tab && sender.tab.url) || '',
        updatedAt: Date.now()
      };

      const finish = async () => {
        if (senderTabId) {
          await ensureSessionHydrated();
          tabBadgeState.set(senderTabId, stats);
          await syncSessionState();
          updateTabBadge(senderTabId, count, mode, stats);
        }

        if (typeof message.newlyBlocked === 'number' && message.newlyBlocked > 0) {
          await incrementLifetimeCounter(message.newlyBlocked);
        } else if (typeof message.increment === 'number' && message.increment > 0) {
          await incrementLifetimeCounter(message.increment);
        }

        sendResponse({ success: true, count, tabId: senderTabId });
      };

      finish();
      return true;
    }

    case 'INCREMENT_BLOCKED_COUNT': {
      const increment = typeof message.count === 'number' ? message.count : 1;
      incrementLifetimeCounter(increment).then(() => {
        sendResponse({ success: true });
      });
      return true;
    }

    case 'GET_PAGE_STATS': {
      const targetTabId = message.tabId || senderTabId;
      ensureSessionHydrated().then(() => {
        const stats = targetTabId ? tabBadgeState.get(targetTabId) : null;
        sendResponse({
          success: true,
          tabId: targetTabId,
          count: stats ? stats.count : 0,
          mode: stats ? stats.mode : 'hard_disable',
          blockedCount: stats ? stats.blockedCount : 0,
          cleanedCount: stats ? stats.cleanedCount : 0,
          highlightCount: stats ? stats.highlightCount : 0,
          silentCleanedCount: stats ? (stats.silentCleanedCount || 0) : 0,
          breakdown: stats ? stats.breakdown : { affiliate: 0, phishing: 0, adware: 0, gambling: 0, clickbait: 0, telemetry: 0 },
          items: stats ? stats.items : []
        });
      });
      return true;
    }

    case 'GET_TOTAL_STATS': {
      chrome.storage.local.get('totalBlockedCount').then(({ totalBlockedCount = 0 }) => {
        sendResponse({ success: true, totalBlockedCount });
      });
      return true;
    }

    case 'RESET_TOTAL_STATS': {
      counterQueue = counterQueue.then(async () => {
        await chrome.storage.local.set({ totalBlockedCount: 0 });
        sendResponse({ success: true, totalBlockedCount: 0 });
      });
      return true;
    }

    default:
      return false;
  }
});
