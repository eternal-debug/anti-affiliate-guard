/**
 * Anti-Affiliate Guard - Shared URL Rules & Detection Engine
 * Pure, DOM-free URL parser, redirect unwrapper, and multi-layer rules engine
 * shared by both content/detector.js and background/service-worker.js.
 */

((root) => {
  'use strict';

  if (root.__AAG_URL_ENGINE__) return;

  const MULTI_PART_SLDS = new Set([
    'com.vn', 'net.vn', 'org.vn', 'edu.vn', 'gov.vn',
    'co.uk', 'org.uk', 'ac.uk', 'gov.uk',
    'com.au', 'net.au', 'org.au',
    'co.jp', 'ne.jp', 'or.jp',
    'com.sg', 'com.my', 'co.th', 'co.id', 'com.ph',
    'com.tw', 'com.hk', 'co.kr', 'com.cn', 'com.br',
    'co.nz', 'co.in', 'net.in', 'org.in'
  ]);

  const DANGEROUS_THREATS = new Set(['phishing', 'adware', 'gambling', 'clickbait']);

  const VIA_COMMON_VALUES = new Set(['web', 'app', 'mobile', 'email', 'share', 'direct']);
  const ABUSED_HOSTING_PHISHING_TOKENS = [
    'casefb', 'accountcenter', 'pageverify', 'meta-support', 'business-appeal',
    'vneid', 'etax', 'vssid', 'evn', 'vietcombank', 'mbbank', 'techcombank', 'bidv'
  ];

  function matchesDomain(hostname, domain) {
    return hostname === domain || hostname.endsWith('.' + domain);
  }

  function matchesDomainPrefix(hostname, prefix) {
    return hostname.startsWith(prefix + '.') || hostname.includes('.' + prefix + '.');
  }

  const isYouTubeHost = (h) => matchesDomainPrefix(h, 'youtube') || matchesDomain(h, 'youtu.be');
  const isTwitterHost = (h) => matchesDomain(h, 'x.com') || matchesDomain(h, 'twitter.com');
  const isTikTokHost = (h) => matchesDomain(h, 'tiktok.com');
  const isFacebookHost = (h) => matchesDomain(h, 'facebook.com') || matchesDomain(h, 'fb.com');
  const isRedditHost = (h) => matchesDomain(h, 'reddit.com');
  const isLinkedInHost = (h) => matchesDomain(h, 'linkedin.com');
  const isShopeeHost = (h) => matchesDomainPrefix(h, 'shopee') || matchesDomain(h, 'shp.ee');
  const isLazadaHost = (h) => matchesDomainPrefix(h, 'lazada');
  const isAmazonHost = (h) => matchesDomainPrefix(h, 'amazon');

  const PARAM_HOST_GUARDS = new Map([
    ['si', (h) => isYouTubeHost(h) || matchesDomainPrefix(h, 'spotify')],
    ['pp', isYouTubeHost],
    ['s', isTwitterHost],
    ['t', isTwitterHost],
    ['_t', isTikTokHost],
    ['_r', isTikTokHost],
    ['share_app_id', isTikTokHost],
    ['sender_device', isTikTokHost],
    ['share_link_id', isTikTokHost],
    ['mibextid', isFacebookHost],
    ['rdid', isFacebookHost],
    ['sfnsn', isFacebookHost],
    ['share_id', isRedditHost],
    ['trk', isLinkedInHost],
    ['lipi', isLinkedInHost],
    ['gads_t_sig', isShopeeHost],
    ['sp_atk', isShopeeHost],
    ['xptdk', isShopeeHost],
    ['smtt', isShopeeHost],
    ['d_id', isShopeeHost],
    ['stm_source', isShopeeHost],
    ['stm_medium', isShopeeHost],
    ['laz_share_info', isLazadaHost],
    ['laz_token', isLazadaHost],
    ['dsource', isLazadaHost],
    ['utparams', isLazadaHost],
    ['bizparams', isLazadaHost],
    ['mcid', (h) => matchesDomain(h, 'viator.com')],
    ['cmp', (h) => matchesDomain(h, 'getyourguide.com')],
    ['aid', (h) => matchesDomainPrefix(h, 'booking') || matchesDomainPrefix(h, 'klook') || matchesDomainPrefix(h, 'travelpayouts')],
    ['cid', (h) => matchesDomainPrefix(h, 'agoda')],
    ['allianceid', (h) => matchesDomain(h, 'trip.com')],
    ['sid', (h) => matchesDomain(h, 'trip.com')],
    ['linkcode', isAmazonHost],
    ['linkid', isAmazonHost],
    ['creativeasin', isAmazonHost],
    ['camp', isAmazonHost],
    ['creative', isAmazonHost]
  ]);

  function isParamContextAllowed(lowerKey, valLower, hostname, isEcommerceTarget, compiled) {
    const hostGuard = PARAM_HOST_GUARDS.get(lowerKey);
    if (hostGuard) return hostGuard(hostname);

    if (lowerKey === 'ref') {
      if (compiled.benignRefSet.has(valLower)) return false;
      return (
        isEcommerceTarget ||
        valLower.includes('aff') ||
        valLower.includes('partner') ||
        valLower.includes('referral') ||
        valLower.includes('spm') ||
        valLower.includes('kol') ||
        valLower.includes('promo')
      );
    }

    if (lowerKey === 'tag') {
      return (
        isAmazonHost(hostname) ||
        valLower.includes('-20') ||
        valLower.includes('-21') ||
        valLower.includes('-22') ||
        valLower.includes('-23')
      );
    }

    if (lowerKey === 'feature') {
      return isYouTubeHost(hostname) && (valLower === 'shared' || valLower === 'youtu.be');
    }

    if (lowerKey === 'via') {
      return (
        !compiled.benignRefSet.has(valLower) &&
        !VIA_COMMON_VALUES.has(valLower) &&
        /^[a-z0-9_-]{3,40}$/i.test(valLower)
      );
    }

    return true;
  }

  function msg(lang, key, vars, fallback) {
    const i18n = root.__AAG_I18N__;
    if (i18n && typeof i18n.t === 'function') {
      return i18n.t(lang, key, vars);
    }
    return fallback || key;
  }

  function escapeRegex(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function patternToRegex(p, anchorFull = false) {
    if (!p || typeof p !== 'string') return null;
    try {
      const isRawRegex = !anchorFull && (p.includes('\\.') || p.includes('[^/]+') || p.includes('.*') || p.startsWith('^'));
      if (isRawRegex) {
        return new RegExp(p, 'i');
      }
      const collapsed = p.replace(/\*+/g, '*');
      const regexStr = collapsed
        .split('*')
        .map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
        .join('.*');
      return new RegExp(anchorFull ? `^${regexStr}$` : regexStr, 'i');
    } catch (e) {
      return null;
    }
  }

  function buildTextMatcher(kw) {
    const clean = String(kw || '').toLowerCase().trim();
    if (!clean) return null;
    const isAsciiOnly = /^[a-z0-9\s-]+$/i.test(clean);
    if (isAsciiOnly) {
      return {
        raw: clean,
        re: new RegExp(`\\b${escapeRegex(clean)}\\b`, 'i')
      };
    }
    return { raw: clean, re: null };
  }

  function buildDomainMatcher(entries) {
    const exactSet = new Set();
    const exactList = [];
    const wildcards = [];

    for (const raw of entries || []) {
      if (!raw || typeof raw !== 'string') continue;
      const clean = raw.toLowerCase().trim();
      if (!clean) continue;

      if (clean.includes('*')) {
        const re = patternToRegex(clean, true);
        if (re) wildcards.push({ raw: clean, re });
      } else if (!exactSet.has(clean)) {
        exactSet.add(clean);
        exactList.push(clean);
      }
    }

    return { exactSet, exactList, wildcards };
  }

  function matchDomain(hostname, matcher) {
    if (!hostname || !matcher) return null;
    if (matcher.exactSet.has(hostname)) return hostname;

    let dotIdx = hostname.indexOf('.');
    while (dotIdx !== -1) {
      const parent = hostname.slice(dotIdx + 1);
      if (matcher.exactSet.has(parent)) return parent;
      dotIdx = hostname.indexOf('.', dotIdx + 1);
    }

    for (const w of matcher.wildcards) {
      if (w.re.test(hostname)) return w.raw;
    }

    return null;
  }

  function getRootDomain(host) {
    if (!host) return '';
    const cleanHost = String(host).toLowerCase().replace(/\.+$/, '');
    const parts = cleanHost.split('.');
    if (parts.length >= 2) {
      const lastTwo = parts.slice(-2).join('.');
      if (MULTI_PART_SLDS.has(lastTwo) && parts.length >= 3) {
        return parts.slice(-3).join('.');
      }
      return lastTwo;
    }
    return cleanHost;
  }

  function safeParseUrl(href, base) {
    if (!href || typeof href !== 'string') return null;
    const trimmed = href.trim();
    if (!trimmed) return null;

    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('javascript:') ||
      lower.startsWith('mailto:') ||
      lower.startsWith('tel:') ||
      lower.startsWith('sms:') ||
      lower.startsWith('data:') ||
      lower.startsWith('blob:') ||
      lower.startsWith('about:') ||
      lower.startsWith('vbscript:') ||
      trimmed.startsWith('#')
    ) {
      return null;
    }

    try {
      const defaultBase = base || ((typeof window !== 'undefined' && window.location) ? window.location.href : 'http://localhost');
      const parsed = new URL(trimmed, defaultBase);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return null;
      }
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function tryParseEmbeddedHttpUrl(rawVal) {
    if (!rawVal || typeof rawVal !== 'string') return null;
    let candidate = rawVal.trim();

    for (let i = 0; i < 3; i++) {
      if (/^https?:\/\//i.test(candidate)) {
        return safeParseUrl(candidate);
      }
      if (/^https?%3a/i.test(candidate) || /^https?%253a/i.test(candidate)) {
        try {
          candidate = decodeURIComponent(candidate).trim();
        } catch (e) {
          break;
        }
      } else {
        break;
      }
    }
    return null;
  }

  function compileRules(rules = {}, customSettings = {}) {
    const compileRegexList = (arr) => (arr || [])
      .map(pat => {
        try {
          return { pat, re: new RegExp(pat, 'i') };
        } catch (e) {
          return { pat, re: null };
        }
      })
      .filter(item => item.re !== null);

    const phishingRegexes = compileRegexList(rules.phishingPatterns);
    const clickbaitRegexes = compileRegexList(rules.clickbaitDomainPatterns);
    const adRedirectorMatcher = buildDomainMatcher(rules.adRedirectorDomains);
    const clickbaitDomainMatcher = buildDomainMatcher(rules.clickbaitDomains);
    const genericShortenerMatcher = buildDomainMatcher(rules.genericShorteners);
    const socialBioLinkMatcher = buildDomainMatcher(rules.socialBioLinkDomains);
    const abusedFreeHostingMatcher = buildDomainMatcher(rules.abusedFreeHostingDomains);
    const gamblingPatterns = (rules.gamblingSpamPatterns || [])
      .map(s => String(s).toLowerCase().trim())
      .filter(Boolean);

    const pureRedirectMatcher = buildDomainMatcher(rules.pureRedirectDomains);
    const affiliateDomainMatcher = buildDomainMatcher([
      ...(rules.affiliateDomains || []),
      ...(rules.domains || []),
      ...(customSettings.customDomains || [])
    ]);

    const regexPatternsRaw = Array.from(new Set([
      ...(rules.regexPatterns || []),
      ...(rules.amazonAssociatePatterns || []),
      'amzn\\.to',
      'amazon\\.[^/]+\\/gp\\/aws\\/'
    ]));
    const affiliateRegexes = regexPatternsRaw
      .map(pat => ({ pat, re: patternToRegex(pat) }))
      .filter(item => item.re !== null);

    const exactParamsMap = new Map();
    const prefixSet = new Set();
    const wildcardMatchers = [];

    const addPrefix = (rawPref) => {
      const clean = String(rawPref || '').toLowerCase().trim().replace(/\*+$/, '');
      if (clean) prefixSet.add(clean);
    };

    const addWildcard = (rawWc) => {
      const eqIdx = rawWc.indexOf('=');
      if (eqIdx <= 0) return;
      const pKey = rawWc.slice(0, eqIdx).trim().toLowerCase();
      const pValPattern = rawWc.slice(eqIdx + 1).trim();
      const re = patternToRegex(pValPattern, true);
      if (pKey && re) {
        wildcardMatchers.push({ paramLower: pKey, re, raw: rawWc });
      }
    };

    for (const p of [...(rules.exactQueryParams || []), ...(rules.queryParams || [])]) {
      const clean = String(p || '').trim();
      if (clean) exactParamsMap.set(clean.toLowerCase(), clean);
    }

    for (const pref of (rules.prefixPatterns || [])) addPrefix(pref);
    for (const pref of (rules.paramPrefixes || [])) addPrefix(pref);
    if (prefixSet.size === 0) prefixSet.add('aff_');

    for (const wp of (rules.wildcardPatterns || [])) {
      if (typeof wp === 'string') addWildcard(wp);
    }
    for (const pvp of (rules.paramValuePatterns || [])) {
      if (pvp && pvp.param && pvp.includes) {
        addWildcard(`${pvp.param}=*${pvp.includes}*`);
      }
    }

    for (const cp of (customSettings.customParams || [])) {
      const clean = String(cp || '').trim();
      if (!clean) continue;
      if (clean.includes('=')) {
        addWildcard(clean);
      } else if (clean.endsWith('*')) {
        addPrefix(clean);
      } else {
        exactParamsMap.set(clean.toLowerCase(), clean);
      }
    }

    const telemetrySet = new Set((rules.telemetryParams || []).map(k => k.toLowerCase()));
    const benignRefSet = new Set((rules.benignRefValues || []).map(v => v.toLowerCase()));
    const ecommerceDomains = (rules.ecommerceDomains || []).map(d => d.toLowerCase());
    const heuristicMatchers = (rules.heuristicKeywords || []).map(buildTextMatcher).filter(Boolean);
    const clickbaitMatchers = (rules.clickbaitKeywords || []).map(buildTextMatcher).filter(Boolean);
    const disposableBridgeTlds = new Set((rules.disposableBridgeTlds || []).map(t => String(t).toLowerCase().trim()).filter(Boolean));
    const socialPlatformRoots = new Set((rules.socialPlatformHosts || []).map(h => getRootDomain(h)));

    const pureRedirectList = Array.from(new Set(
      [...(rules.pureRedirectDomains || []), ...(rules.clickbaitDomains || [])]
        .map(d => String(d || '').toLowerCase().trim())
        .filter(Boolean)
    )).sort((a, b) => b.length - a.length);
    const pureRedirectCombinedRe = pureRedirectList.length > 0
      ? new RegExp(`(?:^|[\\s/("'])(${pureRedirectList.map(escapeRegex).join('|')})(?:$|[\\s/)"',.;:?#])`, 'i')
      : null;

    const outboundRedirectHosts = new Set((rules.outboundRedirectHosts || []).map(h => h.toLowerCase()));
    const outboundRedirectPaths = rules.outboundRedirectPaths || [];
    const redirectQueryKeys = rules.redirectQueryKeys || ['u', 'url', 'dest', 'destination', 'target', 'target_url', 'redirect', 'redirect_url', 'redir', 'to', 'link', 'q', 'r', 'ued', 'murl', 'ulp'];

    const ecosystemRootMap = new Map();
    (rules.firstPartyEcosystems || []).forEach((group, idx) => {
      if (!Array.isArray(group)) return;
      for (const dom of group) {
        const clean = String(dom || '').toLowerCase().trim();
        if (clean) ecosystemRootMap.set(clean, idx);
      }
    });

    return {
      phishingRegexes,
      clickbaitRegexes,
      adRedirectorMatcher,
      clickbaitDomainMatcher,
      genericShortenerMatcher,
      socialBioLinkMatcher,
      abusedFreeHostingMatcher,
      abusedHostingPhishingTokens: ABUSED_HOSTING_PHISHING_TOKENS,
      gamblingPatterns,
      pureRedirectMatcher,
      affiliateDomainMatcher,
      affiliateRegexes,
      exactParamsMap,
      prefixList: Array.from(prefixSet),
      wildcardMatchers,
      telemetrySet,
      benignRefSet,
      ecommerceDomains,
      heuristicMatchers,
      clickbaitMatchers,
      disposableBridgeTlds,
      socialPlatformRoots,
      pureRedirectCombinedRe,
      outboundRedirectHosts,
      outboundRedirectPaths,
      redirectQueryKeys,
      ecosystemRootMap
    };
  }

  function extractRedirectCandidates(urlObj, compiled) {
    const candidates = [];
    if (!urlObj) return candidates;
    const keys = (compiled && compiled.redirectQueryKeys) || ['u', 'url', 'dest', 'destination', 'target', 'target_url', 'redirect', 'redirect_url', 'redir', 'to', 'link', 'q', 'r', 'ued', 'murl', 'ulp'];
    const seen = new Set();

    const addCandidate = (parsed) => {
      if (parsed && !seen.has(parsed.href)) {
        seen.add(parsed.href);
        candidates.push(parsed);
      }
    };

    const host = (urlObj.hostname || '').toLowerCase();
    const pathname = urlObj.pathname || '';

    // 1. Bing Open Redirect: bing.com/ck/a?u=a1<base64url>
    if (matchesDomain(host, 'bing.com') && /^\/ck\/a(?:\/|$)/i.test(pathname) && urlObj.searchParams && urlObj.searchParams.has('u')) {
      for (const val of urlObj.searchParams.getAll('u')) {
        if (typeof val === 'string' && val.startsWith('a1') && val.length > 2) {
          try {
            let b64 = val.slice(2).replace(/-/g, '+').replace(/_/g, '/');
            const pad = b64.length % 4;
            if (pad === 2) b64 += '==';
            else if (pad === 3) b64 += '=';
            const decoded = atob(b64);
            addCandidate(tryParseEmbeddedHttpUrl(decoded) || safeParseUrl(decoded));
          } catch (e) {
            // Ignore malformed Base64URL payload
          }
        }
      }
    }

    // 2. Google Translate Proxy: *.translate.goog
    if (host.endsWith('.translate.goog') && host.length > '.translate.goog'.length) {
      const sub = host.slice(0, -'.translate.goog'.length);
      const restoredHost = sub.replace(/--/g, '\u0000').replace(/-/g, '.').replace(/\u0000/g, '-');
      if (restoredHost && restoredHost.includes('.')) {
        addCandidate(safeParseUrl(`https://${restoredHost}${pathname}${urlObj.search || ''}`));
      }
    }

    // 3. Google AMP Cache: *.cdn.ampproject.org/c/s/<host><path> or /v/s/<host><path>
    if (host.endsWith('.cdn.ampproject.org') || host === 'cdn.ampproject.org') {
      const ampMatch = pathname.match(/^\/[cv]\/s\/([^/]+)(\/.*)?$/i);
      if (ampMatch) {
        const restoredUrl = `https://${ampMatch[1]}${ampMatch[2] || ''}${urlObj.search || ''}`;
        addCandidate(safeParseUrl(restoredUrl));
      }
    }

    if (!urlObj.searchParams) return candidates;

    for (const key of keys) {
      if (urlObj.searchParams.has(key)) {
        const vals = urlObj.searchParams.getAll(key);
        for (const val of vals) {
          addCandidate(tryParseEmbeddedHttpUrl(val));
        }
      }
    }
    return candidates;
  }

  function isOutboundRedirectShim(urlObj, compiled) {
    if (!urlObj || !compiled) return false;
    const host = urlObj.hostname.toLowerCase();
    const path = (urlObj.pathname || '').toLowerCase();

    if (compiled.outboundRedirectHosts.has(host)) {
      return true;
    }

    for (const rule of compiled.outboundRedirectPaths) {
      if (host.includes(rule.hostIncludes) && path.startsWith(rule.pathPrefix)) {
        return extractRedirectCandidates(urlObj, compiled).length > 0;
      }
    }

    return false;
  }

  function isFirstPartyNavigation(targetUrl, currentHostname, compiled) {
    if (!targetUrl || !currentHostname) return false;
    if (isOutboundRedirectShim(targetUrl, compiled)) return false;

    const currentHost = String(currentHostname).toLowerCase();
    const targetHost = targetUrl.hostname.toLowerCase();
    if (currentHost === targetHost) return true;

    const currentRoot = getRootDomain(currentHost);
    const targetRoot = getRootDomain(targetHost);
    if (currentRoot && targetRoot && currentRoot === targetRoot) {
      return true;
    }

    const ecoMap = compiled && compiled.ecosystemRootMap;
    if (currentRoot && targetRoot && ecoMap && ecoMap.has(currentRoot) && ecoMap.has(targetRoot)) {
      return ecoMap.get(currentRoot) === ecoMap.get(targetRoot);
    }

    return false;
  }

  function buildCleanUrlFromParams(fullHref, rawKeysToStrip) {
    try {
      const cleanUrlObj = new URL(fullHref);
      for (const key of rawKeysToStrip) {
        cleanUrlObj.searchParams.delete(key);
      }
      return cleanUrlObj.toString();
    } catch (e) {
      return fullHref;
    }
  }

  function isDisposableShortSlug(urlObj, compiled) {
    if (!urlObj || !compiled || !compiled.disposableBridgeTlds) return false;
    const host = urlObj.hostname.toLowerCase();
    const parts = host.split('.');
    const tld = parts.length > 1 ? parts[parts.length - 1] : '';
    if (!compiled.disposableBridgeTlds.has(tld)) return false;

    const trimmedPath = (urlObj.pathname || '').replace(/^\/+|\/+$/g, '');
    if (!trimmedPath || trimmedPath.includes('/') || trimmedPath.includes('.')) return false;
    if (trimmedPath.length < 3 || trimmedPath.length > 14) return false;
    if (trimmedPath.includes('-')) return false;

    // Require shortlink-like entropy: digits or mixed upper+lower case (e.g. tFhtI1, 9f2abc)
    const hasDigit = /[0-9]/.test(trimmedPath);
    const hasMixedCase = /[a-z]/.test(trimmedPath) && /[A-Z]/.test(trimmedPath);
    return hasDigit || hasMixedCase;
  }

  function matchAnyText(textLower, matchers) {
    if (!textLower || !matchers || matchers.length === 0) return null;
    for (const m of matchers) {
      if (m.re ? m.re.test(textLower) : textLower.includes(m.raw)) {
        return m.raw;
      }
    }
    return null;
  }

  function analyzeUrl(urlObj, compiled, options = {}, depth = 0, visited = null) {
    if (!urlObj || !compiled) return null;
    if (depth > 4) return null;

    const lang = (options && options.lang) || 'vi';
    const currentHostname = options.currentHostname || '';
    if (depth === 0 && currentHostname && isFirstPartyNavigation(urlObj, currentHostname, compiled)) {
      return null;
    }

    const hostname = urlObj.hostname.toLowerCase();
    const fullHref = urlObj.href;
    const seen = visited || new Set([fullHref]);
    const isPureRedirect = Boolean(matchDomain(hostname, compiled.pureRedirectMatcher));

    // LAYER 1-A: Phishing / Fake Security Links & IDN Homograph (Punycode)
    if (hostname.split('.').some(l => l.startsWith('xn--'))) {
      return {
        isAffiliate: true,
        threatType: 'phishing',
        layer: 1,
        matchedRule: msg(lang, 'rulePunycode', { host: hostname }, `IDN Homograph / Punycode spoofing domain (${hostname})`),
        badgeLabel: msg(lang, 'badgePhishingBlocked', null, '[PHISHING BLOCKED]'),
        badgeType: 'phishing',
        isPureRedirect: true,
        originalUrl: fullHref
      };
    }

    for (const { pat, re } of compiled.phishingRegexes) {
      if (re.test(hostname) || re.test(fullHref)) {
        return {
          isAffiliate: true,
          threatType: 'phishing',
          layer: 1,
          matchedRule: msg(lang, 'rulePhishing', { pat }, `Phishing / Fake Account Security Link (${pat})`),
          badgeLabel: msg(lang, 'badgePhishingBlocked', null, '[PHISHING BLOCKED]'),
          badgeType: 'phishing',
          isPureRedirect: true,
          originalUrl: fullHref
        };
      }
    }

    // LAYER 1-B: Adware / Spam Shortlink Redirectors
    const matchedAdDomain = matchDomain(hostname, compiled.adRedirectorMatcher);
    if (matchedAdDomain) {
      return {
        isAffiliate: true,
        threatType: 'adware',
        layer: 1,
        matchedRule: msg(lang, 'ruleAdware', { domain: matchedAdDomain }, `Adware / Spam Redirector (${matchedAdDomain})`),
        badgeLabel: msg(lang, 'badgeAdwareBlocked', null, '[ADWARE BLOCKED]'),
        badgeType: 'adware',
        isPureRedirect: true,
        originalUrl: fullHref
      };
    }

    // LAYER 1-C: Gambling / Betting Spam Links
    for (const gb of compiled.gamblingPatterns) {
      if (hostname.includes(gb)) {
        return {
          isAffiliate: true,
          threatType: 'gambling',
          layer: 1,
          matchedRule: msg(lang, 'ruleGambling', { pattern: gb }, `Gambling / Betting Spam (${gb})`),
          badgeLabel: msg(lang, 'badgeBettingSpam', null, '[BETTING SPAM]'),
          badgeType: 'gambling',
          isPureRedirect: true,
          originalUrl: fullHref
        };
      }
    }

    // LAYER 1-C2: Composite Rules for Abused Free Hosting Domains
    const matchedHostingDomain = matchDomain(hostname, compiled.abusedFreeHostingMatcher);
    if (matchedHostingDomain) {
      const baseHostingDomain = matchedHostingDomain.startsWith('*.')
        ? matchedHostingDomain.slice(2)
        : matchedHostingDomain;
      const hostingSubdomain = hostname.length > baseHostingDomain.length && hostname.endsWith('.' + baseHostingDomain)
        ? hostname.slice(0, -(baseHostingDomain.length + 1))
        : '';
      const pathLower = (urlObj.pathname || '').toLowerCase();
      const matchedPhishToken = (compiled.abusedHostingPhishingTokens || ABUSED_HOSTING_PHISHING_TOKENS).find(
        tok => hostingSubdomain.includes(tok) || pathLower.includes(tok)
      );
      if (matchedPhishToken) {
        return {
          isAffiliate: true,
          threatType: 'phishing',
          layer: 1,
          matchedRule: msg(
            lang,
            'ruleAbusedHostingPhishing',
            { domain: matchedHostingDomain, token: matchedPhishToken },
            `Phishing page on abused free hosting (${matchedHostingDomain}: ${matchedPhishToken})`
          ),
          badgeLabel: msg(lang, 'badgePhishingBlocked', null, '[PHISHING BLOCKED]'),
          badgeType: 'phishing',
          isPureRedirect: true,
          originalUrl: fullHref
        };
      }
      if (hostingSubdomain) {
        const matchedGb = compiled.gamblingPatterns.find(gb => hostingSubdomain.includes(gb));
        if (matchedGb) {
          return {
            isAffiliate: true,
            threatType: 'gambling',
            layer: 1,
            matchedRule: msg(lang, 'ruleGambling', { pattern: matchedGb }, `Gambling / Betting Spam (${matchedGb})`),
            badgeLabel: msg(lang, 'badgeBettingSpam', null, '[BETTING SPAM]'),
            badgeType: 'gambling',
            isPureRedirect: true,
            originalUrl: fullHref
          };
        }
      }
    }

    // LAYER 1-D: Clickbait / Cloaked Affiliate Bridge Domains & Patterns
    const matchedClickbaitDomain = matchDomain(hostname, compiled.clickbaitDomainMatcher);
    if (matchedClickbaitDomain) {
      return {
        isAffiliate: true,
        threatType: 'clickbait',
        layer: 1,
        matchedRule: msg(lang, 'ruleClickbaitDomain', { domain: matchedClickbaitDomain }, `Social Clickbait / Affiliate Cloaker (${matchedClickbaitDomain})`),
        badgeLabel: msg(lang, 'badgeClickbaitTrap', null, '[CLICKBAIT TRAP]'),
        badgeType: 'clickbait',
        isPureRedirect: true,
        originalUrl: fullHref
      };
    }

    for (const { pat, re } of compiled.clickbaitRegexes) {
      if (re.test(hostname)) {
        return {
          isAffiliate: true,
          threatType: 'clickbait',
          layer: 1,
          matchedRule: msg(lang, 'ruleClickbaitPattern', { pat }, `Clickbait / Lookalike Bridge Pattern (${pat})`),
          badgeLabel: msg(lang, 'badgeClickbaitTrap', null, '[CLICKBAIT TRAP]'),
          badgeType: 'clickbait',
          isPureRedirect: true,
          originalUrl: fullHref
        };
      }
    }

    // LAYER 1-E: Affiliate Networks, Custom Domains & Shorteners
    const matchedAffDomain = matchDomain(hostname, compiled.affiliateDomainMatcher);
    if (matchedAffDomain) {
      const candidates = extractRedirectCandidates(urlObj, compiled);
      let extractedDestination = null;

      if (candidates.length > 0 && depth < 4) {
        for (const destUrl of candidates) {
          if (seen.has(destUrl.href)) continue;
          const nextVisited = new Set(seen);
          nextVisited.add(destUrl.href);
          const destCheck = analyzeUrl(destUrl, compiled, options, depth + 1, nextVisited);
          if (destCheck && DANGEROUS_THREATS.has(destCheck.threatType)) {
            return {
              isAffiliate: true,
              threatType: destCheck.threatType,
              layer: 1,
              matchedRule: msg(lang, 'ruleRedirected', { host: matchedAffDomain, nested: destCheck.matchedRule }, `Redirected (${matchedAffDomain}) -> ${destCheck.matchedRule}`),
              badgeLabel: destCheck.badgeLabel,
              badgeType: destCheck.badgeType,
              isPureRedirect: true,
              originalUrl: fullHref
            };
          }
          if (!extractedDestination) {
            extractedDestination = (destCheck && (destCheck.cleanUrl || destCheck.extractedDestination))
              ? (destCheck.cleanUrl || destCheck.extractedDestination)
              : (!destCheck || !destCheck.isPureRedirect ? destUrl.href : null);
          }
        }
      }

      return {
        isAffiliate: true,
        threatType: 'affiliate',
        layer: 1,
        matchedRule: msg(lang, 'ruleAffiliateDomain', { domain: matchedAffDomain }, `Affiliate Domain (${matchedAffDomain})`),
        badgeLabel: msg(lang, 'badgeAffiliateBlocked', null, '[AFFILIATE BLOCKED]'),
        badgeType: 'blocked',
        isPureRedirect,
        extractedDestination,
        originalUrl: fullHref
      };
    }

    const hostPlusPath = hostname + urlObj.pathname;
    for (const { pat, re } of compiled.affiliateRegexes) {
      if (re.test(hostPlusPath) || re.test(fullHref)) {
        return {
          isAffiliate: true,
          threatType: 'affiliate',
          layer: 1,
          matchedRule: msg(lang, 'ruleDomainPattern', { pat }, `Domain Pattern (${pat})`),
          badgeLabel: msg(lang, 'badgeAffiliateBlocked', null, '[AFFILIATE BLOCKED]'),
          badgeType: 'blocked',
          isPureRedirect: isPureRedirect || hostname.includes('amzn.to') || hostname.includes('amzn.eu') || hostname.includes('amzn.asia'),
          originalUrl: fullHref
        };
      }
    }

    // OUTBOUND REDIRECT SHIM UNWRAPPING BEFORE LAYER 2
    if (options.unwrapRedirectors !== false && isOutboundRedirectShim(urlObj, compiled)) {
      const candidates = extractRedirectCandidates(urlObj, compiled);
      for (const nestedUrl of candidates) {
        if (seen.has(nestedUrl.href)) continue;
        const nextVisited = new Set(seen);
        nextVisited.add(nestedUrl.href);

        const nestedDetection = analyzeUrl(nestedUrl, compiled, options, depth + 1, nextVisited);
        if (nestedDetection && nestedDetection.isAffiliate) {
          return {
            isAffiliate: true,
            layer: nestedDetection.layer,
            threatType: nestedDetection.threatType || 'affiliate',
            badgeLabel: nestedDetection.badgeLabel,
            badgeType: nestedDetection.badgeType,
            isTelemetryOnly: Boolean(nestedDetection.isTelemetryOnly),
            matchedParams: nestedDetection.matchedParams,
            cleanUrl: nestedDetection.cleanUrl,
            matchedRule: msg(lang, 'ruleRedirected', { host: hostname, nested: nestedDetection.matchedRule }, `Redirected (${hostname}) -> ${nestedDetection.matchedRule}`),
            isPureRedirect: Boolean(nestedDetection.isPureRedirect),
            extractedDestination: nestedDetection.extractedDestination || (!nestedDetection.isPureRedirect ? (nestedDetection.cleanUrl || nestedUrl.href) : null),
            originalUrl: nestedDetection.originalUrl || nestedUrl.href,
            wrapperUrl: fullHref
          };
        }
      }
    }

    // LAYER 2: Single-Pass Case-Insensitive Query Parameter Analysis
    const matchedQueryParams = [];
    const rawKeysToStrip = [];
    const seenMatchedLower = new Set();
    const isEcommerceTarget = compiled.ecommerceDomains.some(ed => hostname.includes(ed));

    for (const [actualKey, actualVal] of urlObj.searchParams.entries()) {
      const lowerKey = actualKey.toLowerCase();
      const valLower = (actualVal || '').toLowerCase().trim();

      if (lowerKey === 'fbclid' && options.fbclidEnabled === false) continue;
      if (lowerKey !== 'fbclid' && compiled.telemetrySet.has(lowerKey) && options.telemetryEnabled === false) {
        continue;
      }

      let isMatched = false;
      let displayName = actualKey;

      if (compiled.exactParamsMap.has(lowerKey)) {
        if (isParamContextAllowed(lowerKey, valLower, hostname, isEcommerceTarget, compiled)) {
          isMatched = true;
          displayName = lowerKey === actualKey
            ? compiled.exactParamsMap.get(lowerKey)
            : actualKey;
        }
      }

      if (!isMatched && compiled.prefixList.some(pref => lowerKey.startsWith(pref))) {
        isMatched = true;
      }

      if (!isMatched) {
        for (const wc of compiled.wildcardMatchers) {
          if (wc.paramLower === lowerKey && wc.re.test(actualVal || '')) {
            isMatched = true;
            break;
          }
        }
      }

      if (isMatched) {
        rawKeysToStrip.push(actualKey);
        if (!seenMatchedLower.has(lowerKey)) {
          seenMatchedLower.add(lowerKey);
          matchedQueryParams.push(displayName);
        }
      }
    }

    if (matchedQueryParams.length > 0) {
      const isTelemetryOnly = matchedQueryParams.every(p => compiled.telemetrySet.has(p.toLowerCase()));
      const cleanUrl = buildCleanUrlFromParams(fullHref, rawKeysToStrip);
      const paramStr = matchedQueryParams.join(', ');

      return {
        isAffiliate: true,
        layer: 2,
        isTelemetryOnly,
        threatType: isTelemetryOnly ? 'telemetry' : 'affiliate',
        badgeLabel: isTelemetryOnly
          ? msg(lang, 'badgeNoTracker', null, '[NO TRACKER]')
          : msg(lang, 'badgeAffiliateBlocked', null, '[AFFILIATE BLOCKED]'),
        badgeType: isTelemetryOnly ? 'telemetry' : 'blocked',
        matchedRule: isTelemetryOnly
          ? msg(lang, 'ruleTelemetryStripped', { params: paramStr }, `Cross-Site Tracking ID (${paramStr}) stripped`)
          : msg(lang, 'ruleQueryParam', { params: paramStr }, `Query Parameter (${paramStr})`),
        matchedParams: matchedQueryParams,
        isPureRedirect,
        cleanUrl,
        originalUrl: fullHref
      };
    }

    // GENERIC REDIRECT WRAPPER UNWRAPPING
    if (options.unwrapRedirectors !== false && !isOutboundRedirectShim(urlObj, compiled)) {
      const candidates = extractRedirectCandidates(urlObj, compiled);
      for (const nestedUrl of candidates) {
        if (seen.has(nestedUrl.href)) continue;
        const nextVisited = new Set(seen);
        nextVisited.add(nestedUrl.href);

        const nestedDetection = analyzeUrl(nestedUrl, compiled, options, depth + 1, nextVisited);
        if (nestedDetection && nestedDetection.isAffiliate) {
          return {
            isAffiliate: true,
            layer: nestedDetection.layer,
            threatType: nestedDetection.threatType || 'affiliate',
            badgeLabel: nestedDetection.badgeLabel,
            badgeType: nestedDetection.badgeType,
            isTelemetryOnly: Boolean(nestedDetection.isTelemetryOnly),
            matchedParams: nestedDetection.matchedParams,
            cleanUrl: nestedDetection.cleanUrl,
            matchedRule: msg(lang, 'ruleRedirected', { host: hostname, nested: nestedDetection.matchedRule }, `Redirected (${hostname}) -> ${nestedDetection.matchedRule}`),
            isPureRedirect: Boolean(nestedDetection.isPureRedirect),
            extractedDestination: nestedDetection.extractedDestination || (!nestedDetection.isPureRedirect ? (nestedDetection.cleanUrl || nestedUrl.href) : null),
            originalUrl: nestedDetection.originalUrl || nestedUrl.href,
            wrapperUrl: fullHref
          };
        }
      }
    }

    return null;
  }

  root.__AAG_URL_ENGINE__ = {
    DANGEROUS_THREATS,
    escapeRegex,
    patternToRegex,
    buildTextMatcher,
    buildDomainMatcher,
    matchDomain,
    getRootDomain,
    safeParseUrl,
    tryParseEmbeddedHttpUrl,
    compileRules,
    extractRedirectCandidates,
    isOutboundRedirectShim,
    isFirstPartyNavigation,
    buildCleanUrlFromParams,
    isDisposableShortSlug,
    matchAnyText,
    analyzeUrl
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
