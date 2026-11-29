/**
 * Anti-Affiliate Guard - Popup & Dashboard Controller (v1.3.0)
 * Manages UI interactions, bilingual i18n (Vietnamese default + English),
 * storage synchronization, live link inspection with search & category filtering,
 * tab-preserving full dashboard, and rule customization.
 */

(() => {
  'use strict';

  const I18n = (typeof globalThis !== 'undefined' && globalThis.__AAG_I18N__) ||
    (typeof window !== 'undefined' && window.__AAG_I18N__) || null;

  const DEFAULT_SETTINGS = {
    enabled: true,
    language: 'vi',
    theme: 'light',
    mode: 'hard_disable',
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

  let currentSettings = { ...DEFAULT_SETTINGS };
  let currentTab = null;
  let currentHostname = '';
  let activeFilter = 'all';
  let searchQuery = '';
  let ruleCoverageCounts = null;
  let pageStatusState = { kind: 'default', mode: null, silentCleanedCount: 0 };
  let lastPageStats = {
    count: 0,
    blockedCount: 0,
    cleanedCount: 0,
    highlightCount: 0,
    silentCleanedCount: 0,
    breakdown: { affiliate: 0, phishing: 0, adware: 0, gambling: 0, clickbait: 0, telemetry: 0 },
    items: []
  };
  let resetRulesConfirmTimer = null;
  let resetStatsConfirmTimer = null;
  let copyBankTimer = null;
  let activePopupView = 'overview';
  let activeRuleTab = 'tab-domains';
  let activeDashboardTab = 'tab-links';
  let lastCoffeeModalTrigger = null;
  const popupMediaQuery = (typeof window !== 'undefined' && typeof window.matchMedia === 'function')
    ? window.matchMedia('(max-width: 539px)')
    : null;

  const elements = {
    masterToggle: document.getElementById('masterToggle'),
    statusPulse: document.getElementById('statusPulse'),
    statusText: document.getElementById('statusText'),
    inactiveBanner: document.getElementById('inactiveBanner'),
    btnHeaderCoffee: document.getElementById('btnHeaderCoffee'),
    btnThemeToggle: document.getElementById('btnThemeToggle'),
    btnOpenDashboard: document.getElementById('btnOpenDashboard'),
    langButtons: document.querySelectorAll('.lang-btn'),

    popupViewNav: document.getElementById('popupViewNav'),
    popupViewButtons: document.querySelectorAll('.popup-view-btn'),
    dashboardColLeft: document.getElementById('dashboardColLeft'),
    dashboardColRight: document.getElementById('dashboardColRight'),
    siteCard: document.getElementById('siteCard'),
    statsGrid: document.getElementById('statsGrid'),
    modeSection: document.getElementById('modeSection'),
    shieldsSection: document.getElementById('shieldsSection'),
    tabsSection: document.getElementById('tabsSection'),
    tabsNav: document.getElementById('tabsNav'),
    tabLinksBtn: document.getElementById('tabLinksBtn'),
    overviewCoffeeBanner: document.getElementById('overviewCoffeeBanner'),
    btnOverviewCoffee: document.getElementById('btnOverviewCoffee'),
    coffeeSection: document.getElementById('coffeeSection'),

    siteHostname: document.getElementById('siteHostname'),
    siteStatusBadge: document.getElementById('siteStatusBadge'),
    btnToggleSiteWhitelist: document.getElementById('btnToggleSiteWhitelist'),
    siteActionIcon: document.getElementById('siteActionIcon'),
    siteActionText: document.getElementById('siteActionText'),

    pageAffiliateCount: document.getElementById('pageAffiliateCount'),
    pageStatDetail: document.getElementById('pageStatDetail'),
    pageBreakdown: document.getElementById('pageBreakdown'),
    lifetimeAffiliateCount: document.getElementById('lifetimeAffiliateCount'),
    linkResetCounters: document.getElementById('linkResetCounters'),

    modeRadios: document.querySelectorAll('input[name="operating_mode"]'),
    modeCards: document.querySelectorAll('.mode-card'),
    activeModeHint: document.getElementById('activeModeHint'),
    heuristicToggle: document.getElementById('heuristicToggle'),
    clickbaitGuardToggle: document.getElementById('clickbaitGuardToggle'),
    navigationGuardToggle: document.getElementById('navigationGuardToggle'),
    fbclidToggle: document.getElementById('fbclidToggle'),
    telemetryToggle: document.getElementById('telemetryToggle'),
    unwrapToggle: document.getElementById('unwrapToggle'),
    showBadgesToggle: document.getElementById('showBadgesToggle'),
    silentTelemetryToggle: document.getElementById('silentTelemetryToggle'),

    tabButtons: document.querySelectorAll('.tab-btn'),
    tabContents: document.querySelectorAll('.tab-content'),

    pageLinksCount: document.getElementById('pageLinksCount'),
    pageLinksList: document.getElementById('pageLinksList'),
    btnRefreshStats: document.getElementById('btnRefreshStats'),
    inspectorSearch: document.getElementById('inspectorSearch'),
    inspectorFilterPills: document.querySelectorAll('.filter-pill'),

    addDomainForm: document.getElementById('addDomainForm'),
    domainInput: document.getElementById('domainInput'),
    customDomainsList: document.getElementById('customDomainsList'),
    customDomainsCount: document.getElementById('customDomainsCount'),

    addParamForm: document.getElementById('addParamForm'),
    paramInput: document.getElementById('paramInput'),
    customParamsList: document.getElementById('customParamsList'),
    customParamsCount: document.getElementById('customParamsCount'),

    addWhitelistForm: document.getElementById('addWhitelistForm'),
    whitelistInput: document.getElementById('whitelistInput'),
    whitelistList: document.getElementById('whitelistList'),
    whitelistCount: document.getElementById('whitelistCount'),

    btnExportSettings: document.getElementById('btnExportSettings'),
    importFileInput: document.getElementById('importFileInput'),
    btnResetDefaults: document.getElementById('btnResetDefaults'),
    versionPill: document.getElementById('versionPill'),
    footerVersion: document.getElementById('footerVersion'),
    ruleCoverageText: document.getElementById('ruleCoverageText'),

    btnCopyBankAccount: document.getElementById('btnCopyBankAccount'),
    btnZoomCoffeeQr: document.getElementById('btnZoomCoffeeQr'),
    coffeeQrModal: document.getElementById('coffeeQrModal'),
    coffeeQrModalBackdrop: document.getElementById('coffeeQrModalBackdrop'),
    btnCloseCoffeeQrModal: document.getElementById('btnCloseCoffeeQrModal'),

    toast: document.getElementById('toast')
  };

  function getActiveLang() {
    if (I18n && typeof I18n.normalizeLanguage === 'function') {
      return I18n.normalizeLanguage(currentSettings.language);
    }
    return currentSettings.language === 'en' ? 'en' : 'vi';
  }

  function tr(key, vars = null, fallback = null) {
    if (I18n && typeof I18n.t === 'function') {
      return I18n.t(getActiveLang(), key, vars);
    }
    return fallback || key;
  }

  function getAppVersion() {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) {
        const m = chrome.runtime.getManifest();
        if (m && m.version) return m.version;
      }
    } catch (e) {}
    return '1.5.0';
  }

  let toastTimer = null;
  function showToast(message, type = 'success') {
    if (!elements.toast) return;
    clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.className = `toast show toast-${type}`;
    toastTimer = setTimeout(() => {
      elements.toast.className = 'toast';
    }, 2400);
  }

  function normalizeDomain(input) {
    if (!input || typeof input !== 'string') return '';
    let domain = input.trim().toLowerCase();
    domain = domain.replace(/^(https?:\/\/)/i, '');
    domain = domain.split('/')[0].split('?')[0].split('#')[0].split(':')[0].trim();
    if (!domain || /\s/.test(domain)) return '';
    if (!/^[a-z0-9*.-]+$/.test(domain) || !domain.includes('.')) return '';
    return domain;
  }

  function normalizeParam(input) {
    if (!input || typeof input !== 'string') return '';
    let param = input.trim().toLowerCase().replace(/^[?&]+/, '');
    if (!param || /\s/.test(param)) return '';
    if (param.includes('=')) {
      const [k, ...rest] = param.split('=');
      const val = rest.join('=').trim();
      if (!k.trim() || !val) return '';
      return `${k.trim()}=${val}`;
    }
    return /^[a-z0-9_.*-]+$/.test(param) ? param : '';
  }

  function isSafeHttpUrl(urlStr) {
    if (!urlStr || typeof urlStr !== 'string') return false;
    try {
      const u = new URL(urlStr);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (e) {
      return false;
    }
  }

  async function init() {
    const ver = getAppVersion();
    if (elements.versionPill) elements.versionPill.textContent = `v${ver}`;
    if (elements.footerVersion) elements.footerVersion.textContent = `Anti-Affiliate Guard v${ver}`;

    setupPopupViewNavigation();
    setupTabNavigation();
    applyViewportLayout();
    setupEventListeners();
    await resolveActiveTab();
    loadRuleCoverageSummary();

    chrome.storage.local.get(null, (items) => {
      currentSettings = { ...DEFAULT_SETTINGS, ...items };
      renderAll();
      requestActiveTabStats();
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      let hasChange = false;
      for (const [key, change] of Object.entries(changes)) {
        currentSettings[key] = change.newValue;
        hasChange = true;
      }
      if (hasChange) {
        renderAll();
      }
    });

    if (chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((message, sender) => {
        if (
          message &&
          message.type === 'UPDATE_BADGE' &&
          currentTab &&
          sender &&
          sender.tab &&
          sender.tab.id === currentTab.id
        ) {
          applyStatsResponse(message);
        }
      });
    }
  }

  async function resolveActiveTab() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const paramTabId = Number(params.get('tabId'));
      if (paramTabId && !Number.isNaN(paramTabId) && chrome.tabs && chrome.tabs.get) {
        try {
          const targetTab = await chrome.tabs.get(paramTabId);
          if (targetTab) {
            currentTab = targetTab;
          }
        } catch (e) {
          currentTab = null;
        }
      }

      if (!currentTab) {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs && tabs.length > 0) {
          currentTab = tabs[0];
        }
      }

      if (currentTab && currentTab.url) {
        try {
          const urlObj = new URL(currentTab.url);
          if (urlObj.protocol === 'http:' || urlObj.protocol === 'https:') {
            currentHostname = urlObj.hostname.toLowerCase();
          } else {
            currentHostname = '';
          }
        } catch (e) {
          currentHostname = '';
        }
      }
    } catch (err) {
      currentHostname = '';
    }
  }

  function renderRuleCoverage() {
    if (!elements.ruleCoverageText) return;
    if (ruleCoverageCounts) {
      elements.ruleCoverageText.textContent = tr(
        'ruleCoverageDynamic',
        { domains: ruleCoverageCounts.domCount, params: ruleCoverageCounts.paramCount },
        `${ruleCoverageCounts.domCount} domains & ${ruleCoverageCounts.paramCount} param rules active`
      );
    } else {
      elements.ruleCoverageText.textContent = tr('ruleCoverageDefault', null, 'Built-in global & SEA ruleset active');
    }
  }

  function loadRuleCoverageSummary() {
    if (!elements.ruleCoverageText) return;
    try {
      if (chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'GET_DEFAULT_RULES' }, (res) => {
          if (chrome.runtime.lastError || !res || !res.rules) return;
          const r = res.rules;
          const domCount = (r.affiliateDomains || []).length + (r.adRedirectorDomains || []).length + (r.clickbaitDomains || []).length;
          const paramCount = (r.exactQueryParams || []).length + (r.prefixPatterns || []).length + (r.wildcardPatterns || []).length;
          ruleCoverageCounts = { domCount, paramCount };
          renderRuleCoverage();
        });
      }
    } catch (e) {}
  }

  function applyStatsResponse(response) {
    if (!response) return;
    const count = typeof response.count === 'number' ? response.count : (response.total || 0);
    lastPageStats = {
      count,
      blockedCount: response.blockedCount || 0,
      cleanedCount: response.cleanedCount || 0,
      highlightCount: response.highlightCount || 0,
      silentCleanedCount: response.silentCleanedCount || 0,
      breakdown: response.breakdown || { affiliate: 0, phishing: 0, adware: 0, gambling: 0, clickbait: 0, telemetry: 0 },
      items: Array.isArray(response.items) ? response.items : []
    };
    pageStatusState = {
      kind: response.mode ? 'mode' : 'default',
      mode: response.mode || null,
      silentCleanedCount: lastPageStats.silentCleanedCount
    };
    renderPageStatsSummary();
    renderPageLinks();
  }

  function requestActiveTabStats(forceRescan = false) {
    if (!currentTab || !currentTab.id || !currentHostname) {
      pageStatusState = { kind: 'system', mode: null, silentCleanedCount: 0 };
      renderPageStatsSummary();
      renderPageLinks();
      return;
    }

    const msgType = forceRescan ? 'RESCAN_PAGE' : 'GET_PAGE_STATS';
    try {
      chrome.tabs.sendMessage(currentTab.id, { type: msgType }, (response) => {
        if (!chrome.runtime.lastError && response) {
          applyStatsResponse(response);
          return;
        }

        chrome.runtime.sendMessage({ type: 'GET_PAGE_STATS', tabId: currentTab.id }, (bgResponse) => {
          if (!chrome.runtime.lastError && bgResponse) {
            applyStatsResponse({
              ...bgResponse,
              mode: bgResponse.count > 0 ? bgResponse.mode : null
            });
            if (bgResponse.count === 0) {
              pageStatusState = { kind: 'none', mode: null, silentCleanedCount: bgResponse.silentCleanedCount || 0 };
              renderPageStatsSummary();
            }
          } else {
            pageStatusState = { kind: 'active', mode: null, silentCleanedCount: 0 };
            renderPageStatsSummary();
          }
        });
      });
    } catch (e) {
      pageStatusState = { kind: 'unavailable', mode: null, silentCleanedCount: 0 };
      renderPageStatsSummary();
    }
  }

  function formatPageStatDetailText() {
    let detail;
    if (pageStatusState.kind === 'system') {
      detail = tr('statPageSystem', null, 'System / internal page');
    } else if (pageStatusState.kind === 'none') {
      detail = tr('statPageNone', null, 'No affiliate links found');
    } else if (pageStatusState.kind === 'active') {
      detail = tr('statPageActive', null, 'Active on this page');
    } else if (pageStatusState.kind === 'unavailable') {
      detail = tr('statPageUnavailable', null, 'Status unavailable');
    } else if (pageStatusState.kind === 'mode' && pageStatusState.mode) {
      detail = tr('statPageMode', { mode: formatModeName(pageStatusState.mode) }, `Mode: ${formatModeName(pageStatusState.mode)}`);
    } else {
      detail = tr('statPageSubDefault', null, 'Real-time inspection');
    }

    if (pageStatusState.silentCleanedCount > 0) {
      detail += ` • ${tr('statPageSilentStripped', { count: pageStatusState.silentCleanedCount }, `${pageStatusState.silentCleanedCount} silently stripped`)}`;
    }
    return detail;
  }

  function renderPageStatsSummary() {
    if (elements.pageAffiliateCount) {
      elements.pageAffiliateCount.textContent = lastPageStats.count || 0;
    }
    if (elements.pageStatDetail) {
      elements.pageStatDetail.textContent = formatPageStatDetailText();
    }
    if (elements.pageBreakdown) {
      const { blockedCount, cleanedCount, breakdown } = lastPageStats;
      const threatTotal = (breakdown.phishing || 0) + (breakdown.adware || 0) + (breakdown.gambling || 0) + (breakdown.clickbait || 0);
      const pills = [];
      if (blockedCount > 0) {
        pills.push(`<span class="mini-pill blocked">${escapeHtml(tr('pillBlocked', { count: blockedCount }, `${blockedCount} blocked`))}</span>`);
      }
      if (cleanedCount > 0) {
        pills.push(`<span class="mini-pill cleaned">${escapeHtml(tr('pillCleaned', { count: cleanedCount }, `${cleanedCount} cleaned`))}</span>`);
      }
      if (threatTotal > 0) {
        pills.push(`<span class="mini-pill threat">${escapeHtml(tr('pillThreats', { count: threatTotal }, `${threatTotal} threats`))}</span>`);
      }
      if ((breakdown.telemetry || 0) > 0) {
        pills.push(`<span class="mini-pill tracker">${escapeHtml(tr('pillTrackers', { count: breakdown.telemetry }, `${breakdown.telemetry} trackers`))}</span>`);
      }

      if (pills.length > 0) {
        elements.pageBreakdown.innerHTML = pills.join('');
        elements.pageBreakdown.classList.remove('hidden');
      } else {
        elements.pageBreakdown.innerHTML = '';
        elements.pageBreakdown.classList.add('hidden');
      }
    }
  }

  function saveSettings(keysToUpdate, notifyContent = true) {
    chrome.storage.local.set(keysToUpdate, () => {
      if (chrome.runtime.lastError) {
        showToast(tr('toastSaveError', null, 'Error saving settings'), 'error');
        return;
      }

      if (notifyContent && currentTab && currentTab.id && currentHostname) {
        chrome.tabs.sendMessage(currentTab.id, {
          type: 'SETTINGS_UPDATED',
          settings: currentSettings
        }, (response) => {
          if (!chrome.runtime.lastError && response) {
            applyStatsResponse(response);
          }
        });
      }
    });
  }

  function renderLanguage() {
    const lang = getActiveLang();
    document.documentElement.lang = lang;

    if (I18n && typeof I18n.applyDomTranslations === 'function') {
      I18n.applyDomTranslations(document, lang);
    }

    elements.langButtons.forEach((btn) => {
      const active = btn.dataset.lang === lang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (elements.btnResetDefaults && elements.btnResetDefaults.classList.contains('confirming')) {
      elements.btnResetDefaults.textContent = tr('btnResetConfirm', null, 'Confirm Reset?');
    }
    if (elements.linkResetCounters && elements.linkResetCounters.classList.contains('confirming')) {
      elements.linkResetCounters.textContent = tr('footerResetStatsConfirm', null, 'Click again to confirm');
    }

    renderRuleCoverage();
    renderPageStatsSummary();
    renderModes();
  }

  function renderTheme() {
    const isDark = currentSettings.theme === 'dark';
    const isLight = !isDark;
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
    }
    if (elements.btnThemeToggle) {
      elements.btnThemeToggle.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      elements.btnThemeToggle.classList.toggle('is-light', isLight);
      elements.btnThemeToggle.classList.toggle('is-dark', isDark);
      const sunIcon = elements.btnThemeToggle.querySelector('.theme-icon-sun');
      const moonIcon = elements.btnThemeToggle.querySelector('.theme-icon-moon');
      if (sunIcon) sunIcon.style.display = isLight ? 'none' : '';
      if (moonIcon) moonIcon.style.display = isLight ? '' : 'none';
    }
  }

  function renderAll() {
    renderTheme();
    renderLanguage();
    renderMasterStatus();
    renderSiteCard();
    renderCounters();
    renderModes();
    renderToggles();
    renderPageLinks();
    renderCustomDomains();
    renderCustomParams();
    renderWhitelist();
  }

  function renderMasterStatus() {
    const isEnabled = Boolean(currentSettings.enabled);
    if (elements.masterToggle) elements.masterToggle.checked = isEnabled;

    if (isEnabled) {
      elements.statusPulse?.classList.remove('paused');
      if (elements.statusText) {
        elements.statusText.textContent = tr('statusActive', null, 'Active Protection');
        elements.statusText.classList.remove('paused');
      }
      elements.inactiveBanner?.classList.add('hidden');
    } else {
      elements.statusPulse?.classList.add('paused');
      if (elements.statusText) {
        elements.statusText.textContent = tr('statusPaused', null, 'Protection Paused');
        elements.statusText.classList.add('paused');
      }
      elements.inactiveBanner?.classList.remove('hidden');
    }
  }

  function renderSiteCard() {
    if (!currentHostname) {
      if (elements.siteHostname) elements.siteHostname.textContent = tr('siteSystemPage', null, 'Browser / System Page');
      if (elements.siteStatusBadge) {
        elements.siteStatusBadge.textContent = tr('siteStatusExempt', null, 'Exempt');
        elements.siteStatusBadge.className = 'site-status-badge restricted';
      }
      if (elements.btnToggleSiteWhitelist) {
        elements.btnToggleSiteWhitelist.disabled = true;
        if (elements.siteActionText) elements.siteActionText.textContent = tr('siteActionNa', null, 'Not Applicable');
      }
      return;
    }

    if (elements.siteHostname) {
      elements.siteHostname.textContent = currentHostname;
      elements.siteHostname.title = currentHostname;
    }

    if (elements.btnToggleSiteWhitelist) {
      elements.btnToggleSiteWhitelist.disabled = false;
    }

    const isWhitelisted = isDomainWhitelisted(currentHostname);

    if (isWhitelisted) {
      if (elements.siteStatusBadge) {
        elements.siteStatusBadge.textContent = tr('siteStatusWhitelisted', null, 'Whitelisted');
        elements.siteStatusBadge.className = 'site-status-badge whitelisted';
      }
      if (elements.siteActionText) elements.siteActionText.textContent = tr('siteActionResume', null, 'Resume protection');
      if (elements.siteActionIcon) {
        elements.siteActionIcon.innerHTML = '<polygon points="5 3 19 12 5 21 5 3"></polygon>';
      }
    } else {
      if (elements.siteStatusBadge) {
        elements.siteStatusBadge.textContent = tr('siteStatusProtected', null, 'Protected');
        elements.siteStatusBadge.className = 'site-status-badge active';
      }
      if (elements.siteActionText) elements.siteActionText.textContent = tr('siteActionPause', null, 'Pause on this site');
      if (elements.siteActionIcon) {
        elements.siteActionIcon.innerHTML = '<rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" />';
      }
    }
  }

  function isDomainWhitelisted(hostname) {
    if (!hostname || !Array.isArray(currentSettings.whitelist)) return false;
    const cleanHost = hostname.toLowerCase();
    return currentSettings.whitelist.some((entry) => {
      const w = String(entry || '').toLowerCase();
      return cleanHost === w || cleanHost.endsWith('.' + w);
    });
  }

  function renderCounters() {
    if (elements.lifetimeAffiliateCount) {
      elements.lifetimeAffiliateCount.textContent = (currentSettings.totalBlockedCount || 0).toLocaleString();
    }
  }

  function renderModes() {
    const activeMode = currentSettings.mode || 'hard_disable';
    elements.modeRadios.forEach((radio) => {
      radio.checked = radio.value === activeMode;
    });

    elements.modeCards.forEach((card) => {
      if (card.dataset.mode === activeMode) {
        card.classList.add('active');
      } else {
        card.classList.remove('active');
      }
    });

    if (elements.activeModeHint) {
      const hintMap = {
        hard_disable: ['modeHardDesc', 'Block & disable affiliate links completely. Hover to preview destination.'],
        clean_strip: ['modeCleanDesc', 'Strip tracking parameters, keep link clickable. Redirects stay blocked.'],
        highlight_only: ['modeHighlightDesc', 'Passive audit: visually mark affiliate links with orange border & badge without blocking.']
      };
      const [key, fallback] = hintMap[activeMode] || hintMap.hard_disable;
      elements.activeModeHint.textContent = tr(key, null, fallback);
      elements.activeModeHint.dataset.mode = activeMode;
    }
  }

  function renderToggles() {
    if (elements.heuristicToggle) {
      elements.heuristicToggle.checked = currentSettings.heuristicEnabled !== false;
    }
    if (elements.clickbaitGuardToggle) {
      elements.clickbaitGuardToggle.checked = currentSettings.clickbaitGuardEnabled !== false;
    }
    if (elements.navigationGuardToggle) {
      elements.navigationGuardToggle.checked = currentSettings.navigationGuardEnabled !== false;
    }
    if (elements.fbclidToggle) {
      elements.fbclidToggle.checked = currentSettings.fbclidEnabled !== false;
    }
    if (elements.telemetryToggle) {
      elements.telemetryToggle.checked = currentSettings.telemetryEnabled !== false;
    }
    if (elements.unwrapToggle) {
      elements.unwrapToggle.checked = currentSettings.unwrapRedirectors !== false;
    }
    if (elements.showBadgesToggle) {
      elements.showBadgesToggle.checked = currentSettings.showBadges !== false;
    }
    if (elements.silentTelemetryToggle) {
      elements.silentTelemetryToggle.checked = currentSettings.silentTelemetry !== false;
    }
  }

  function matchesInspectorFilter(item) {
    if (activeFilter === 'blocked' && item.mode !== 'hard_disable') return false;
    if (activeFilter === 'cleaned' && item.mode !== 'clean_strip') return false;
    if (activeFilter === 'threat' && !['phishing', 'adware', 'gambling', 'clickbait'].includes(item.threatType)) return false;
    if (activeFilter === 'telemetry' && item.threatType !== 'telemetry') return false;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const hay = `${item.hostname || ''} ${item.url || ''} ${item.rule || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function renderPageLinks() {
    const allItems = lastPageStats.items || [];
    if (elements.pageLinksCount) {
      elements.pageLinksCount.textContent = lastPageStats.count || allItems.length;
    }
    if (!elements.pageLinksList) return;

    if (!currentHostname) {
      elements.pageLinksList.innerHTML = `<div class="empty-state">${escapeHtml(tr('emptyNoHost', null, 'Open any webpage to inspect detected affiliate links and trackers.'))}</div>`;
      return;
    }

    if (allItems.length === 0) {
      const cleanTitle = escapeHtml(tr('emptyCleanTitle', null, 'This page is completely clean!'));
      const cleanDesc = escapeHtml(tr('emptyNoLinks', null, 'No affiliate links, trackers, or clickbait traps detected on this page.'));
      elements.pageLinksList.innerHTML = `
        <div class="empty-state empty-state-clean">
          <div class="empty-clean-icon" aria-hidden="true" style="color: #0D9488; margin-bottom: 6px;">
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
          <div class="empty-clean-title" style="font-weight: 600; margin-bottom: 4px;">${cleanTitle}</div>
          <div class="empty-clean-desc">${cleanDesc}</div>
        </div>
      `;
      return;
    }

    const filtered = allItems.filter(matchesInspectorFilter);
    if (filtered.length === 0) {
      elements.pageLinksList.innerHTML = `<div class="empty-state">${escapeHtml(tr('emptyNoFilterMatch', null, 'No links match your current filter.'))}</div>`;
      return;
    }

    const openTitle = escapeHtml(tr('btnOpenCleanTitle', null, 'Open Clean URL in New Tab'));
    const openLabel = escapeHtml(tr('btnOpenCleanShort', null, 'Open'));
    const copyTitle = escapeHtml(tr('btnCopyCleanTitle', null, 'Copy Clean URL'));
    const copyLabel = escapeHtml(tr('btnCopyCleanShort', null, 'Copy'));

    elements.pageLinksList.innerHTML = filtered.map((item, idx) => {
      const badgeClass = getInspectorBadgeClass(item);
      const badgeText = getInspectorBadgeLabel(item);
      const hasClean = item.cleanUrl && isSafeHttpUrl(item.cleanUrl);
      const isDangerous = ['phishing', 'adware', 'gambling', 'clickbait'].includes(item.threatType);
      const openCleanBtn = hasClean && !isDangerous
        ? `<button type="button" class="btn btn-primary btn-xs btn-open-clean" data-url="${escapeHtml(item.cleanUrl)}" title="${openTitle}">${openLabel}</button>`
        : '';
      const copyCleanBtn = hasClean
        ? `<button type="button" class="btn btn-secondary btn-xs btn-copy-clean" data-url="${escapeHtml(item.cleanUrl)}" title="${copyTitle}">${copyLabel}</button>`
        : '';

      return `
        <div class="inspector-item" data-index="${idx}">
          <div class="inspector-top">
            <span class="inspector-host">${escapeHtml(item.hostname || 'link')}</span>
            <span class="inspector-badge ${badgeClass}">${escapeHtml(badgeText)}</span>
          </div>
          <div class="inspector-url">${escapeHtml(item.url)}</div>
          <div class="inspector-bottom">
            <span class="inspector-rule" title="${escapeHtml(item.rule)}">${escapeHtml(item.rule)}</span>
            <div class="inspector-actions">${openCleanBtn}${copyCleanBtn}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function getInspectorBadgeClass(item) {
    if (['phishing', 'adware', 'gambling', 'clickbait'].includes(item.threatType)) return item.threatType;
    if (item.threatType === 'telemetry') return 'telemetry';
    if (item.mode === 'clean_strip') return 'cleaned';
    if (item.mode === 'highlight_only') return 'highlight';
    return 'blocked';
  }

  function getInspectorBadgeLabel(item) {
    if (item.threatType === 'phishing') return tr('inspectorBadgePhishing', null, 'PHISHING');
    if (item.threatType === 'adware') return tr('inspectorBadgeAdware', null, 'ADWARE');
    if (item.threatType === 'gambling') return tr('inspectorBadgeGambling', null, 'BETTING');
    if (item.threatType === 'clickbait') return tr('inspectorBadgeClickbait', null, 'CLICKBAIT');
    if (item.threatType === 'telemetry') return tr('inspectorBadgeTelemetry', null, 'TRACKER');
    if (item.mode === 'clean_strip') return tr('inspectorBadgeCleaned', null, 'CLEANED');
    if (item.mode === 'highlight_only') return tr('inspectorBadgeHighlight', null, 'HIGHLIGHT');
    return tr('inspectorBadgeBlocked', null, 'BLOCKED');
  }

  function renderCustomDomains() {
    const list = currentSettings.customDomains || [];
    if (elements.customDomainsCount) elements.customDomainsCount.textContent = list.length;
    if (!elements.customDomainsList) return;

    if (list.length === 0) {
      elements.customDomainsList.innerHTML = `<div class="empty-state">${tr('emptyDomainsHtml', null, 'No custom domains added yet.<br>Add one above to intercept targeted redirect links.')}</div>`;
      return;
    }

    const removeTitle = escapeHtml(tr('removeDomainTitle', null, 'Remove domain'));
    elements.customDomainsList.innerHTML = list.map((domain, index) => `
      <div class="rule-item">
        <span>${escapeHtml(domain)}</span>
        <button type="button" class="rule-item-remove" data-type="domain" data-index="${index}" title="${removeTitle}">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
        </button>
      </div>
    `).join('');
  }

  function renderCustomParams() {
    const list = currentSettings.customParams || [];
    if (elements.customParamsCount) elements.customParamsCount.textContent = list.length;
    if (!elements.customParamsList) return;

    if (list.length === 0) {
      elements.customParamsList.innerHTML = `<div class="empty-state">${tr('emptyParamsHtml', null, 'No custom parameters added yet.<br>Add parameter keys to sanitize tracking strings.')}</div>`;
      return;
    }

    const removeTitle = escapeHtml(tr('removeParamTitle', null, 'Remove parameter'));
    elements.customParamsList.innerHTML = list.map((param, index) => `
      <div class="param-chip">
        <span>${escapeHtml(param)}</span>
        <button type="button" class="param-chip-remove" data-type="param" data-index="${index}" title="${removeTitle}">&times;</button>
      </div>
    `).join('');
  }

  function renderWhitelist() {
    const list = currentSettings.whitelist || [];
    if (elements.whitelistCount) elements.whitelistCount.textContent = list.length;
    if (!elements.whitelistList) return;

    if (list.length === 0) {
      elements.whitelistList.innerHTML = `<div class="empty-state">${tr('emptyWhitelistHtml', null, 'No sites whitelisted.<br>All websites will undergo link inspection.')}</div>`;
      return;
    }

    const removeTitle = escapeHtml(tr('removeWhitelistTitle', null, 'Remove site from whitelist'));
    elements.whitelistList.innerHTML = list.map((site, index) => `
      <div class="rule-item">
        <span>${escapeHtml(site)}</span>
        <button type="button" class="rule-item-remove" data-type="whitelist" data-index="${index}" title="${removeTitle}">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    `).join('');
  }

  function setSectionVisible(el, visible) {
    if (!el) return;
    el.hidden = !visible;
    el.classList.toggle('hidden', !visible);
    el.style.display = visible ? '' : 'none';
  }

  function isPopupViewport() {
    if (popupMediaQuery) return popupMediaQuery.matches;
    return typeof window !== 'undefined' ? window.innerWidth < 540 : true;
  }

  function activateTab(targetTabId) {
    elements.tabButtons.forEach((b) => {
      const isMatch = b.dataset.tab === targetTabId;
      b.classList.toggle('active', isMatch);
      b.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });
    elements.tabContents.forEach((c) => {
      c.classList.toggle('active', c.id === targetTabId);
    });
  }

  function applyViewportLayout() {
    const popupMode = isPopupViewport();
    const appContainer = document.querySelector('.app-container');
    if (appContainer) {
      appContainer.dataset.popupMode = popupMode ? 'true' : 'false';
      appContainer.dataset.activeView = activePopupView;
    }

    if (!popupMode) {
      setSectionVisible(elements.popupViewNav, false);
      setSectionVisible(elements.dashboardColLeft, true);
      setSectionVisible(elements.dashboardColRight, true);
      setSectionVisible(elements.siteCard, true);
      setSectionVisible(elements.statsGrid, true);
      setSectionVisible(elements.modeSection, true);
      setSectionVisible(elements.shieldsSection, true);
      setSectionVisible(elements.tabsSection, true);
      setSectionVisible(elements.tabsNav, true);
      setSectionVisible(elements.tabLinksBtn, true);
      setSectionVisible(elements.overviewCoffeeBanner, false);
      setSectionVisible(elements.coffeeSection, true);
      activateTab(activeDashboardTab || 'tab-links');
      return;
    }

    setSectionVisible(elements.popupViewNav, true);
    elements.popupViewButtons.forEach((btn) => {
      const isActive = btn.dataset.view === activePopupView;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    if (activePopupView === 'overview') {
      setSectionVisible(elements.dashboardColLeft, true);
      setSectionVisible(elements.dashboardColRight, true);
      setSectionVisible(elements.siteCard, true);
      setSectionVisible(elements.statsGrid, true);
      setSectionVisible(elements.modeSection, true);
      setSectionVisible(elements.shieldsSection, false);
      setSectionVisible(elements.tabsSection, true);
      setSectionVisible(elements.tabsNav, false);
      setSectionVisible(elements.overviewCoffeeBanner, true);
      setSectionVisible(elements.coffeeSection, false);
      activateTab('tab-links');
    } else if (activePopupView === 'shields') {
      setSectionVisible(elements.dashboardColLeft, true);
      setSectionVisible(elements.dashboardColRight, false);
      setSectionVisible(elements.siteCard, false);
      setSectionVisible(elements.statsGrid, false);
      setSectionVisible(elements.modeSection, false);
      setSectionVisible(elements.shieldsSection, true);
      setSectionVisible(elements.overviewCoffeeBanner, false);
    } else if (activePopupView === 'rules') {
      setSectionVisible(elements.dashboardColLeft, false);
      setSectionVisible(elements.dashboardColRight, true);
      setSectionVisible(elements.tabsSection, true);
      setSectionVisible(elements.tabsNav, true);
      setSectionVisible(elements.tabLinksBtn, false);
      setSectionVisible(elements.overviewCoffeeBanner, false);
      setSectionVisible(elements.coffeeSection, true);
      activateTab(activeRuleTab === 'tab-links' ? 'tab-domains' : activeRuleTab);
    }
  }

  function setupPopupViewNavigation() {
    elements.popupViewButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextView = btn.dataset.view;
        if (!nextView || nextView === activePopupView) return;
        activePopupView = nextView;
        applyViewportLayout();
      });
    });

    if (popupMediaQuery) {
      if (typeof popupMediaQuery.addEventListener === 'function') {
        popupMediaQuery.addEventListener('change', applyViewportLayout);
      } else if (typeof popupMediaQuery.addListener === 'function') {
        popupMediaQuery.addListener(applyViewportLayout);
      }
    }
  }

  function setupTabNavigation() {
    elements.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetTabId = btn.dataset.tab;
        if (!targetTabId) return;
        activeDashboardTab = targetTabId;
        if (targetTabId !== 'tab-links') {
          activeRuleTab = targetTabId;
        }
        activateTab(targetTabId);
      });
    });
  }

  function setupEventListeners() {
    elements.langButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLang = (btn.dataset.lang === 'en') ? 'en' : 'vi';
        if (getActiveLang() === nextLang) return;
        currentSettings.language = nextLang;
        renderAll();
        saveSettings({ language: nextLang });
        showToast(tr('toastLanguageSwitched', null, 'Language updated'));
      });
    });

    elements.btnThemeToggle?.addEventListener('click', () => {
      const nextTheme = currentSettings.theme === 'dark' ? 'light' : 'dark';
      currentSettings.theme = nextTheme;
      renderTheme();
      saveSettings({ theme: nextTheme }, false);
    });

    elements.btnOpenDashboard?.addEventListener('click', () => {
      if (chrome.tabs && chrome.runtime && chrome.runtime.getURL) {
        const dashUrl = (currentTab && currentTab.id)
          ? chrome.runtime.getURL(`popup/popup.html?tabId=${currentTab.id}`)
          : chrome.runtime.getURL('popup/popup.html');
        chrome.tabs.create({ url: dashUrl });
      }
    });

    elements.btnRefreshStats?.addEventListener('click', () => {
      requestActiveTabStats(true);
      showToast(tr('toastRescanned', null, 'Page rescanned'));
    });

    elements.inspectorSearch?.addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      renderPageLinks();
    });

    elements.inspectorFilterPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        activeFilter = pill.dataset.filter || 'all';
        elements.inspectorFilterPills.forEach(p => p.classList.toggle('active', p === pill));
        renderPageLinks();
      });
    });

    elements.masterToggle?.addEventListener('change', (e) => {
      currentSettings.enabled = e.target.checked;
      renderMasterStatus();
      saveSettings({ enabled: currentSettings.enabled });
      showToast(currentSettings.enabled
        ? tr('toastProtectionEnabled', null, 'Protection enabled')
        : tr('toastProtectionPaused', null, 'Protection paused'));
    });

    elements.btnToggleSiteWhitelist?.addEventListener('click', () => {
      if (!currentHostname) return;

      const isWhitelisted = isDomainWhitelisted(currentHostname);
      let updatedWhitelist = [...(currentSettings.whitelist || [])];

      if (isWhitelisted) {
        updatedWhitelist = updatedWhitelist.filter((item) => {
          const w = String(item || '').toLowerCase();
          return w !== currentHostname && !currentHostname.endsWith('.' + w);
        });
        showToast(tr('toastSiteResumed', { host: currentHostname }, `Resumed protection on ${currentHostname}`));
      } else {
        if (!updatedWhitelist.includes(currentHostname)) {
          updatedWhitelist.push(currentHostname);
        }
        showToast(tr('toastSitePaused', { host: currentHostname }, `Paused on ${currentHostname}`));
      }

      currentSettings.whitelist = updatedWhitelist;
      renderSiteCard();
      renderWhitelist();
      saveSettings({ whitelist: updatedWhitelist });
    });

    elements.modeRadios.forEach((radio) => {
      radio.addEventListener('change', (e) => {
        if (e.target.checked) {
          currentSettings.mode = e.target.value;
          renderModes();
          saveSettings({ mode: currentSettings.mode });
          showToast(tr('toastModeSwitched', { mode: formatModeName(currentSettings.mode) }, `Mode switched: ${formatModeName(currentSettings.mode)}`));
        }
      });
    });

    elements.heuristicToggle?.addEventListener('change', (e) => {
      currentSettings.heuristicEnabled = e.target.checked;
      saveSettings({ heuristicEnabled: currentSettings.heuristicEnabled });
      showToast(currentSettings.heuristicEnabled
        ? tr('toastHeuristicOn', null, 'Heuristic detection active')
        : tr('toastHeuristicOff', null, 'Heuristic detection off'));
    });

    elements.clickbaitGuardToggle?.addEventListener('change', (e) => {
      currentSettings.clickbaitGuardEnabled = e.target.checked;
      saveSettings({ clickbaitGuardEnabled: currentSettings.clickbaitGuardEnabled });
      showToast(currentSettings.clickbaitGuardEnabled
        ? tr('toastClickbaitOn', null, 'Social clickbait guard active')
        : tr('toastClickbaitOff', null, 'Social clickbait guard off'));
    });

    elements.navigationGuardToggle?.addEventListener('change', (e) => {
      currentSettings.navigationGuardEnabled = e.target.checked;
      saveSettings({ navigationGuardEnabled: currentSettings.navigationGuardEnabled });
      showToast(currentSettings.navigationGuardEnabled
        ? tr('toastNavGuardOn', null, 'Redirect chain guard active')
        : tr('toastNavGuardOff', null, 'Redirect chain guard off'));
    });

    elements.fbclidToggle?.addEventListener('change', (e) => {
      currentSettings.fbclidEnabled = e.target.checked;
      saveSettings({ fbclidEnabled: currentSettings.fbclidEnabled });
      showToast(currentSettings.fbclidEnabled
        ? tr('toastFbclidOn', null, 'fbclid stripping active')
        : tr('toastFbclidOff', null, 'fbclid stripping off'));
    });

    elements.telemetryToggle?.addEventListener('change', (e) => {
      currentSettings.telemetryEnabled = e.target.checked;
      saveSettings({ telemetryEnabled: currentSettings.telemetryEnabled });
      showToast(currentSettings.telemetryEnabled
        ? tr('toastTelemetryOn', null, 'Tracker stripping active')
        : tr('toastTelemetryOff', null, 'Tracker stripping off'));
    });

    elements.unwrapToggle?.addEventListener('change', (e) => {
      currentSettings.unwrapRedirectors = e.target.checked;
      saveSettings({ unwrapRedirectors: currentSettings.unwrapRedirectors });
      showToast(currentSettings.unwrapRedirectors
        ? tr('toastUnwrapOn', null, 'Redirector unwrapping active')
        : tr('toastUnwrapOff', null, 'Redirector unwrapping off'));
    });

    elements.showBadgesToggle?.addEventListener('change', (e) => {
      currentSettings.showBadges = e.target.checked;
      saveSettings({ showBadges: currentSettings.showBadges });
      showToast(currentSettings.showBadges
        ? tr('toastBadgesOn', null, 'Inline badges shown')
        : tr('toastBadgesOff', null, 'Inline badges hidden'));
    });

    elements.silentTelemetryToggle?.addEventListener('change', (e) => {
      currentSettings.silentTelemetry = e.target.checked;
      saveSettings({ silentTelemetry: currentSettings.silentTelemetry });
      showToast(currentSettings.silentTelemetry
        ? tr('toastSilentOn', null, 'Silent tracker cleaning on')
        : tr('toastSilentOff', null, 'Tracker badges enabled'));
    });

    elements.addDomainForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const domain = normalizeDomain(elements.domainInput.value);
      if (!domain) {
        showToast(tr('toastInvalidDomain', null, 'Enter a valid domain (e.g. aff.site.com)'), 'error');
        return;
      }
      const list = [...(currentSettings.customDomains || [])];
      if (list.includes(domain)) {
        showToast(tr('toastDuplicateDomain', null, 'Domain already in list'), 'error');
        return;
      }
      list.push(domain);
      currentSettings.customDomains = list;
      elements.domainInput.value = '';
      renderCustomDomains();
      saveSettings({ customDomains: list });
      showToast(tr('toastAddedDomain', { domain }, `Added domain: ${domain}`));
    });

    elements.addParamForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const param = normalizeParam(elements.paramInput.value);
      if (!param) {
        showToast(tr('toastInvalidParam', null, 'Enter a valid parameter key or pattern'), 'error');
        return;
      }
      const list = [...(currentSettings.customParams || [])];
      if (list.includes(param)) {
        showToast(tr('toastDuplicateParam', null, 'Parameter already exists'), 'error');
        return;
      }
      list.push(param);
      currentSettings.customParams = list;
      elements.paramInput.value = '';
      renderCustomParams();
      saveSettings({ customParams: list });
      showToast(tr('toastAddedParam', { param }, `Added param: ${param}`));
    });

    elements.addWhitelistForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const site = normalizeDomain(elements.whitelistInput.value);
      if (!site || site.includes('*')) {
        showToast(tr('toastInvalidWhitelist', null, 'Enter a valid hostname (no wildcards)'), 'error');
        return;
      }
      const list = [...(currentSettings.whitelist || [])];
      if (list.includes(site)) {
        showToast(tr('toastDuplicateWhitelist', null, 'Site already whitelisted'), 'error');
        return;
      }
      list.push(site);
      currentSettings.whitelist = list;
      elements.whitelistInput.value = '';
      renderWhitelist();
      renderSiteCard();
      saveSettings({ whitelist: list });
      showToast(tr('toastAddedWhitelist', { site }, `Whitelisted: ${site}`));
    });

    document.addEventListener('click', (e) => {
      const openBtn = e.target.closest('.btn-open-clean');
      if (openBtn) {
        const cleanUrl = openBtn.dataset.url;
        if (cleanUrl && isSafeHttpUrl(cleanUrl)) {
          if (chrome.tabs && chrome.tabs.create) {
            chrome.tabs.create({ url: cleanUrl });
          } else {
            window.open(cleanUrl, '_blank', 'noopener,noreferrer');
          }
        }
        return;
      }

      const copyBtn = e.target.closest('.btn-copy-clean');
      if (copyBtn) {
        const cleanUrl = copyBtn.dataset.url;
        if (cleanUrl && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(cleanUrl).then(() => {
            showToast(tr('toastCleanCopied', null, 'Clean URL copied!'));
          }).catch(() => {
            showToast(tr('toastCopyFailed', null, 'Clipboard copy failed'), 'error');
          });
        }
        return;
      }

      const removeBtn = e.target.closest('.rule-item-remove, .param-chip-remove');
      if (!removeBtn) return;

      const type = removeBtn.dataset.type;
      const index = parseInt(removeBtn.dataset.index, 10);
      if (isNaN(index)) return;

      if (type === 'domain') {
        const list = [...(currentSettings.customDomains || [])];
        const removed = list.splice(index, 1);
        currentSettings.customDomains = list;
        renderCustomDomains();
        saveSettings({ customDomains: list });
        showToast(tr('toastRemovedDomain', { value: removed[0] }, `Removed domain: ${removed[0]}`));
      } else if (type === 'param') {
        const list = [...(currentSettings.customParams || [])];
        const removed = list.splice(index, 1);
        currentSettings.customParams = list;
        renderCustomParams();
        saveSettings({ customParams: list });
        showToast(tr('toastRemovedParam', { value: removed[0] }, `Removed param: ${removed[0]}`));
      } else if (type === 'whitelist') {
        const list = [...(currentSettings.whitelist || [])];
        const removed = list.splice(index, 1);
        currentSettings.whitelist = list;
        renderWhitelist();
        renderSiteCard();
        saveSettings({ whitelist: list });
        showToast(tr('toastRemovedWhitelist', { value: removed[0] }, `Removed whitelist: ${removed[0]}`));
      }
    });

    elements.btnExportSettings?.addEventListener('click', exportSettingsJSON);
    elements.importFileInput?.addEventListener('change', handleImportFile);

    elements.btnCopyBankAccount?.addEventListener('click', () => {
      const btn = elements.btnCopyBankAccount;
      const accountNo = btn.dataset.account || '19073836471014';
      const onSuccess = () => {
        clearTimeout(copyBankTimer);
        btn.textContent = tr('btnCopied', null, 'Copied!');
        showToast(tr('toastAccountCopied', null, 'Account number copied!'));
        copyBankTimer = setTimeout(() => {
          btn.textContent = tr('btnCopy', null, 'Copy');
        }, 1600);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(accountNo).then(onSuccess).catch(() => {
          showToast(tr('toastCopyFailed', null, 'Clipboard copy failed'), 'error');
        });
      } else {
        showToast(tr('toastClipboardUnavailable', null, 'Clipboard unavailable'), 'error');
      }
    });

    const openCoffeeModal = (triggerEl = null) => {
      if (!elements.coffeeQrModal) return;
      lastCoffeeModalTrigger = triggerEl || elements.btnZoomCoffeeQr || elements.btnHeaderCoffee;
      elements.coffeeQrModal.classList.remove('hidden');
      elements.btnCloseCoffeeQrModal?.focus();
    };

    const closeCoffeeModal = () => {
      if (!elements.coffeeQrModal || elements.coffeeQrModal.classList.contains('hidden')) return;
      elements.coffeeQrModal.classList.add('hidden');
      const focusTarget = lastCoffeeModalTrigger && !lastCoffeeModalTrigger.hidden
        ? lastCoffeeModalTrigger
        : (elements.btnHeaderCoffee || elements.btnZoomCoffeeQr);
      focusTarget?.focus();
    };

    elements.btnHeaderCoffee?.addEventListener('click', () => openCoffeeModal(elements.btnHeaderCoffee));
    elements.btnOverviewCoffee?.addEventListener('click', () => openCoffeeModal(elements.btnOverviewCoffee));
    elements.btnZoomCoffeeQr?.addEventListener('click', () => openCoffeeModal(elements.btnZoomCoffeeQr));

    elements.btnCloseCoffeeQrModal?.addEventListener('click', closeCoffeeModal);
    elements.coffeeQrModalBackdrop?.addEventListener('click', closeCoffeeModal);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeCoffeeModal();
      }
    });

    elements.btnResetDefaults?.addEventListener('click', () => {
      const btn = elements.btnResetDefaults;
      if (!btn.classList.contains('confirming')) {
        btn.classList.add('confirming');
        btn.textContent = tr('btnResetConfirm', null, 'Confirm Reset?');
        clearTimeout(resetRulesConfirmTimer);
        resetRulesConfirmTimer = setTimeout(() => {
          btn.classList.remove('confirming');
          btn.textContent = tr('btnReset', null, 'Reset');
        }, 3000);
        return;
      }

      clearTimeout(resetRulesConfirmTimer);
      btn.classList.remove('confirming');
      btn.textContent = tr('btnReset', null, 'Reset');

      const resetPatch = {
        mode: DEFAULT_SETTINGS.mode,
        heuristicEnabled: DEFAULT_SETTINGS.heuristicEnabled,
        clickbaitGuardEnabled: DEFAULT_SETTINGS.clickbaitGuardEnabled,
        navigationGuardEnabled: DEFAULT_SETTINGS.navigationGuardEnabled,
        fbclidEnabled: DEFAULT_SETTINGS.fbclidEnabled,
        telemetryEnabled: DEFAULT_SETTINGS.telemetryEnabled,
        unwrapRedirectors: DEFAULT_SETTINGS.unwrapRedirectors,
        showBadges: DEFAULT_SETTINGS.showBadges,
        silentTelemetry: DEFAULT_SETTINGS.silentTelemetry,
        whitelist: [],
        customDomains: [],
        customParams: []
      };
      Object.assign(currentSettings, resetPatch);
      saveSettings(resetPatch);
      renderAll();
      showToast(tr('toastResetDefaults', null, 'Settings restored to defaults'));
    });

    elements.linkResetCounters?.addEventListener('click', (e) => {
      e.preventDefault();
      const link = elements.linkResetCounters;
      if (!link.classList.contains('confirming')) {
        link.classList.add('confirming');
        link.textContent = tr('footerResetStatsConfirm', null, 'Click again to confirm');
        clearTimeout(resetStatsConfirmTimer);
        resetStatsConfirmTimer = setTimeout(() => {
          link.classList.remove('confirming');
          link.textContent = tr('footerResetStats', null, 'Reset Stats');
        }, 3000);
        return;
      }

      clearTimeout(resetStatsConfirmTimer);
      link.classList.remove('confirming');
      link.textContent = tr('footerResetStats', null, 'Reset Stats');

      currentSettings.totalBlockedCount = 0;
      saveSettings({ totalBlockedCount: 0 }, false);
      renderCounters();
      showToast(tr('toastResetStats', null, 'Lifetime stats reset'));
    });
  }

  function exportSettingsJSON() {
    const exportData = {
      version: getAppVersion(),
      exportedAt: new Date().toISOString(),
      settings: {
        enabled: currentSettings.enabled,
        language: getActiveLang(),
        mode: currentSettings.mode,
        heuristicEnabled: currentSettings.heuristicEnabled,
        clickbaitGuardEnabled: currentSettings.clickbaitGuardEnabled,
        navigationGuardEnabled: currentSettings.navigationGuardEnabled,
        fbclidEnabled: currentSettings.fbclidEnabled,
        telemetryEnabled: currentSettings.telemetryEnabled,
        unwrapRedirectors: currentSettings.unwrapRedirectors,
        showBadges: currentSettings.showBadges,
        silentTelemetry: currentSettings.silentTelemetry,
        whitelist: currentSettings.whitelist || [],
        customDomains: currentSettings.customDomains || [],
        customParams: currentSettings.customParams || []
      }
    };

    const jsonString = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = `anti-affiliate-guard-backup-${dateStr}.json`;

    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(tr('toastExportSuccess', null, 'Settings exported successfully!'));
  }

  function handleImportFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const MAX_IMPORT_BYTES = 1024 * 1024;
    const MAX_RULES_ARRAY = 2000;
    if (file.size > MAX_IMPORT_BYTES) {
      showToast(tr('toastImportTooLarge', null, 'Import failed: File exceeds 1 MB limit'), 'error');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        const imported = parsed && (parsed.settings || parsed);

        if (typeof imported !== 'object' || imported === null) {
          throw new Error('Invalid JSON format');
        }

        if (typeof imported.enabled === 'boolean') currentSettings.enabled = imported.enabled;
        if (['vi', 'en'].includes(imported.language)) {
          currentSettings.language = imported.language;
        }
        if (['hard_disable', 'clean_strip', 'highlight_only'].includes(imported.mode)) {
          currentSettings.mode = imported.mode;
        }
        if (typeof imported.heuristicEnabled === 'boolean') {
          currentSettings.heuristicEnabled = imported.heuristicEnabled;
        }
        if (typeof imported.clickbaitGuardEnabled === 'boolean') {
          currentSettings.clickbaitGuardEnabled = imported.clickbaitGuardEnabled;
        }
        if (typeof imported.navigationGuardEnabled === 'boolean') {
          currentSettings.navigationGuardEnabled = imported.navigationGuardEnabled;
        }
        if (typeof imported.fbclidEnabled === 'boolean') {
          currentSettings.fbclidEnabled = imported.fbclidEnabled;
        }
        if (typeof imported.telemetryEnabled === 'boolean') {
          currentSettings.telemetryEnabled = imported.telemetryEnabled;
        }
        if (typeof imported.unwrapRedirectors === 'boolean') {
          currentSettings.unwrapRedirectors = imported.unwrapRedirectors;
        }
        if (typeof imported.showBadges === 'boolean') {
          currentSettings.showBadges = imported.showBadges;
        }
        if (typeof imported.silentTelemetry === 'boolean') {
          currentSettings.silentTelemetry = imported.silentTelemetry;
        }
        if (Array.isArray(imported.whitelist)) {
          currentSettings.whitelist = Array.from(new Set(
            imported.whitelist.slice(0, MAX_RULES_ARRAY).map(normalizeDomain).filter(d => d && !d.includes('*'))
          ));
        }
        if (Array.isArray(imported.customDomains)) {
          currentSettings.customDomains = Array.from(new Set(
            imported.customDomains.slice(0, MAX_RULES_ARRAY).map(normalizeDomain).filter(Boolean)
          ));
        }
        if (Array.isArray(imported.customParams)) {
          currentSettings.customParams = Array.from(new Set(
            imported.customParams.slice(0, MAX_RULES_ARRAY).map(normalizeParam).filter(Boolean)
          ));
        }

        saveSettings({
          enabled: currentSettings.enabled,
          language: getActiveLang(),
          mode: currentSettings.mode,
          heuristicEnabled: currentSettings.heuristicEnabled,
          clickbaitGuardEnabled: currentSettings.clickbaitGuardEnabled,
          navigationGuardEnabled: currentSettings.navigationGuardEnabled,
          fbclidEnabled: currentSettings.fbclidEnabled,
          telemetryEnabled: currentSettings.telemetryEnabled,
          unwrapRedirectors: currentSettings.unwrapRedirectors,
          showBadges: currentSettings.showBadges,
          silentTelemetry: currentSettings.silentTelemetry,
          whitelist: currentSettings.whitelist,
          customDomains: currentSettings.customDomains,
          customParams: currentSettings.customParams
        });

        renderAll();
        showToast(tr('toastImportSuccess', null, 'Settings imported successfully!'));
      } catch (err) {
        showToast(tr('toastImportFailed', null, 'Failed to import JSON: Invalid file format'), 'error');
      } finally {
        e.target.value = '';
      }
    };

    reader.readAsText(file);
  }

  function formatModeName(modeKey) {
    if (I18n && typeof I18n.getModeName === 'function') {
      return I18n.getModeName(getActiveLang(), modeKey);
    }
    switch (modeKey) {
      case 'hard_disable': return 'Hard Disable';
      case 'clean_strip': return 'Clean & Strip';
      case 'highlight_only': return 'Highlight Only';
      default: return modeKey;
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
