(() => {
  'use strict';

  const I18n = (typeof globalThis !== 'undefined' && globalThis.__AAG_I18N__) ||
    (typeof window !== 'undefined' && window.__AAG_I18N__) || null;

  function tr(lang, key, vars, fallback) {
    if (I18n && typeof I18n.t === 'function') {
      return I18n.t(lang, key, vars);
    }
    return fallback || key;
  }

  function isSafeHttpUrl(urlStr) {
    if (!urlStr) return false;
    try {
      const u = new URL(urlStr);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (e) {
      return false;
    }
  }

  function normalizeThreat(rawThreat) {
    const allowed = ['phishing', 'adware', 'gambling', 'clickbait', 'affiliate'];
    return allowed.includes(rawThreat) ? rawThreat : 'affiliate';
  }

  function applyTheme(theme) {
    const normalized = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', normalized);
  }

  async function copyText(text) {
    if (!text) return false;
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {
        // Fallback below
      }
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (e) {
      return false;
    }
  }

  const params = new URLSearchParams(window.location.search || '');
  const rawUrl = params.get('url') || '';
  const cleanUrl = params.get('cleanUrl') || '';
  const threat = normalizeThreat(params.get('threat') || 'affiliate');
  const paramRule = params.get('rule') || '';
  const paramBadge = (params.get('badge') || '').replace(/^\[|\]$/g, '');
  const paramLang = params.get('lang');
  const paramTheme = params.get('theme');

  let activeLang = (paramLang === 'en' || paramLang === 'vi') ? paramLang : 'vi';
  let copyResetTimer = null;

  const blockedCard = document.getElementById('blockedCard') || document.querySelector('.blocked-card');
  const threatBadgeEl = document.getElementById('threatBadge');
  const blockedUrlBox = document.getElementById('blockedUrlBox');
  const cleanGroup = document.getElementById('cleanGroup');
  const cleanUrlBox = document.getElementById('cleanUrlBox');
  const ruleBox = document.getElementById('ruleBox');
  const btnGoBack = document.getElementById('btnGoBack');
  const btnOpenClean = document.getElementById('btnOpenClean');
  const btnCopyClean = document.getElementById('btnCopyClean');
  const btnProceedAnyway = document.getElementById('btnProceedAnyway');

  const isDangerous = ['phishing', 'adware', 'gambling', 'clickbait'].includes(threat);

  if (paramTheme === 'light' || paramTheme === 'dark') {
    applyTheme(paramTheme);
  }

  if (blockedCard) {
    blockedCard.setAttribute('data-threat', threat);
    blockedCard.classList.remove('threat-affiliate', 'threat-phishing', 'threat-adware', 'threat-gambling', 'threat-clickbait');
    blockedCard.classList.add(`threat-${threat}`);
  }

  function renderBlockedPage(lang) {
    activeLang = I18n ? I18n.normalizeLanguage(lang) : (lang === 'en' ? 'en' : 'vi');
    document.documentElement.lang = activeLang;
    document.title = tr(activeLang, 'blockedPageTitle', null, 'Redirect Blocked — Anti-Affiliate Guard');

    if (I18n && typeof I18n.applyDomTranslations === 'function') {
      I18n.applyDomTranslations(document, activeLang);
    }

    if (threatBadgeEl) {
      const localizedBadge = I18n
        ? I18n.getBadgeLabelForThreat(activeLang, threat).replace(/^\[|\]$/g, '')
        : (paramBadge || 'BLOCKED');
      threatBadgeEl.textContent = localizedBadge;
      threatBadgeEl.className = `threat-pill ${threat}`;
    }

    if (blockedUrlBox) {
      blockedUrlBox.textContent = rawUrl || tr(activeLang, 'unknownUrl', null, '(Unknown URL)');
    }
    if (ruleBox) {
      ruleBox.textContent = paramRule || tr(activeLang, 'defaultMatchedRule', null, 'Matched protection rule');
    }

    const hasCleanDest = Boolean(cleanUrl && isSafeHttpUrl(cleanUrl) && !isDangerous);
    if (hasCleanDest) {
      cleanGroup?.classList.remove('hidden');
      if (cleanUrlBox) cleanUrlBox.textContent = cleanUrl;
      btnOpenClean?.classList.remove('hidden');
      btnCopyClean?.classList.remove('hidden');
    } else {
      cleanGroup?.classList.add('hidden');
      btnOpenClean?.classList.add('hidden');
      btnCopyClean?.classList.add('hidden');
    }

    if (btnProceedAnyway) {
      btnProceedAnyway.textContent = isDangerous
        ? tr(activeLang, 'btnProceedRisky', null, 'Proceed Anyway (Risky)')
        : tr(activeLang, 'btnProceedAnyway', null, 'Proceed Anyway');
      if (!isSafeHttpUrl(rawUrl)) {
        btnProceedAnyway.disabled = true;
      }
    }
  }

  renderBlockedPage(activeLang);

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['language', 'theme'], (res) => {
      if (chrome.runtime && chrome.runtime.lastError) return;
      if (res && res.language) {
        renderBlockedPage(res.language);
      }
      if (res && res.theme) {
        applyTheme(res.theme);
      }
    });

    if (chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local') return;
        if (changes.language && changes.language.newValue) {
          renderBlockedPage(changes.language.newValue);
        }
        if (changes.theme && changes.theme.newValue) {
          applyTheme(changes.theme.newValue);
        }
      });
    }
  }

  btnGoBack?.addEventListener('click', () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.close();
    }
  });

  btnOpenClean?.addEventListener('click', () => {
    if (isSafeHttpUrl(cleanUrl)) {
      window.location.replace(cleanUrl);
    }
  });

  btnCopyClean?.addEventListener('click', async () => {
    if (!isSafeHttpUrl(cleanUrl)) return;
    const copied = await copyText(cleanUrl);
    if (!copied || !btnCopyClean) return;

    if (copyResetTimer) {
      clearTimeout(copyResetTimer);
      copyResetTimer = null;
    }

    btnCopyClean.textContent = tr(activeLang, 'btnCopiedCleanUrl', null, 'Đã sao chép!');
    btnCopyClean.classList.add('copied');

    copyResetTimer = setTimeout(() => {
      btnCopyClean.classList.remove('copied');
      btnCopyClean.textContent = tr(activeLang, 'btnCopyCleanUrl', null, 'Sao chép URL sạch');
      copyResetTimer = null;
    }, 1500);
  });

  btnProceedAnyway?.addEventListener('click', () => {
    if (!isSafeHttpUrl(rawUrl)) return;
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ type: 'PROCEED_BLOCKED_NAVIGATION', url: rawUrl }, () => {
        if (chrome.runtime && chrome.runtime.lastError) {
          window.location.replace(rawUrl);
        }
      });
    } else {
      window.location.replace(rawUrl);
    }
  });
})();
