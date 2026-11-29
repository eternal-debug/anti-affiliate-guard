/**
 * Anti-Affiliate Guard - Content Detector Script (v1.3.0)
 * Real-time affiliate link, social clickbait, tracker, and threat detection,
 * neutralization, clean URL sanitization, bridge-page guarding, and visual inspection.
 */

(() => {
  'use strict';

  // Prevent multiple injections
  if (typeof window !== 'undefined' && window.__AAG_DETECTOR_LOADED__) return;
  if (typeof window !== 'undefined') window.__AAG_DETECTOR_LOADED__ = true;

  const Engine = (typeof globalThis !== 'undefined' && globalThis.__AAG_URL_ENGINE__) ||
    (typeof window !== 'undefined' && window.__AAG_URL_ENGINE__);

  if (!Engine) {
    console.warn('[Anti-Affiliate Guard] Shared URL engine not loaded.');
    return;
  }

  const I18n = (typeof globalThis !== 'undefined' && globalThis.__AAG_I18N__) ||
    (typeof window !== 'undefined' && window.__AAG_I18N__) || null;

  // Global State
  let defaultRules = null;
  let compiledRules = null;
  let settings = {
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
    customParams: []
  };

  function tr(key, vars, fallback) {
    if (I18n && typeof I18n.t === 'function') {
      return I18n.t(settings.language || 'vi', key, vars);
    }
    return fallback || key;
  }

  let processedElements = new WeakMap();
  const countedElements = new WeakSet();
  const badgeToLinkMap = new WeakMap();
  const detectedElements = new Set();
  const silentCleanedElements = new Set();
  const pendingScanNodes = new Set();
  let mutationObserver = null;
  let debounceTimer = null;
  let pendingFullScan = false;
  let tooltipEl = null;
  let activeTooltipTarget = null;
  let tooltipHideTimer = null;

  const FALLBACK_RULES = {
    affiliateDomains: [
      'amzn.to', 'amzn.eu', 'amzn.asia', 'shareasale.com', 'shrsl.com', 'cj.com',
      'cjlinks.com', 'awin1.com', 'awin.com', 'rakuten.com', 'impact.com',
      'impactradius-event.com', 'partnerize.com', 'clickbank.net', 'digistore24-url.com',
      'go.redirectingat.com', 'skimlinks.com', 'redirect.skimlinks.com',
      'go.skimresources.com', 'go.skimlinks.com', 'viglink.com', 'redirect.viglink.com',
      'affiliate.viglink.com', 'sovrn.co', 'commerce.sovrn.com', 'howl.me', 'howl.link',
      'shop-links.co', 'rstyle.me', 'magik.ly', 'liketk.it', 'liketoknow.it', 'ltk.app',
      'shopmy.us', 'go.shopmy.us', 'geni.us', 'fave.co', 'anrdoezrs.net', 'dpbolvw.net',
      'jdoqocy.com', 'kqzyfj.com', 'tkqlhce.com', 'emjcd.com', 'lduhtrp.net', 'ftjcfx.com',
      'tqlkg.com', 'awltovhc.com', 'yceml.net', 'click.linksynergy.com',
      'linksynergy.com', 'pxf.io', 'sjv.io', 'ojrq.net', '7eer.net', 'evyy.net',
      'prf.hn', 'tidd.ly', 'avantlink.com', 'classic.avantlink.com', 'alnk.to',
      'grsm.io', 'glnk.io', 'pstrk.net', 'red.partnerstack.com', 'get.partnerstack.com',
      'gopjn.com', 'pjatr.com', 'pjtra.com', 'pntra.com', 'pntrac.com', 'pntrs.com',
      'ad.admitad.com', 'artfut.com', 'lenkmio.com', 'got.deal',
      'clk.tradedoubler.com', 'redir.tradedoubler.com', 'tbs.tradedoubler.com',
      'tbl.tradedoubler.com', 'track.webgains.com', 'track.flexlinkspro.com',
      'flexlinks.com', 'tp.media', 'tp.st', 'klook.tp.st', 'agoda.tp.st',
      'travelpayouts.com', 'mavely.app.link', 'joinmavely.com', 'goto.target.com',
      'goto.walmart.com', 'goto.bestbuy.com', 'shope.ee', 's.shopee.vn', 'sv.shopee.vn',
      'live.shopee.vn', 's.shopee.co.th', 's.shopee.co.id', 's.shopee.com.my',
      'live.shopee.com.my', 's.shopee.ph', 's.shopee.sg', 's.shopee.tw', 's.shopee.com.br',
      's.shopee.com.mx', 's.shopee.cl', 's.shopee.com.co', 'shp.ee', 'vn.shp.ee',
      'id.shp.ee', 'sg.shp.ee', 'ph.shp.ee', 'th.shp.ee', 'my.shp.ee', 'c.lazada.vn',
      's.lazada.vn', 'c.lazada.co.th', 's.lazada.co.th', 'c.lazada.co.id',
      's.lazada.co.id', 'c.lazada.com.my', 's.lazada.com.my', 'c.lazada.com.ph',
      's.lazada.com.ph', 'c.lazada.sg', 's.lazada.sg', 'go.lazada.com', 's.lazada.com',
      'lzd.co', 'ti.ki', 'affiliate.tiki.com.vn', 'go.isclix.com', 'accesstrade.vn',
      'click.accesstrade.vn', 'pub2.accesstrade.vn', 'fast.accesstrade.com.vn',
      'cv.accesstrade.vn', 'go.accesstrade.vn', 'masoffer.com', 'go.masoffer.net',
      'go.masoffer.vn', 'click.masoffer.com', 'hyperlead.vn', 'ecomobi.com',
      'go.ecomobi.com', 'go.ecomobi.io', 'track.ecomobi.com', 'ssp.ecomobi.com',
      'adpia.vn', 'click.adpia.vn', 'adpvn.co', 'invol.co', 'invl.io', 'invl.me',
      'invol.asia', 'invle.co', 'go.involve.asia', 'dinos.vn', 'click.dinos.vn',
      'permate.com', 'go.permate.com', 'rentracks.com.vn', 'track.rentracks.com.vn',
      'r.rentracks.com.vn', 'vt.tiktok.com', 'vm.tiktok.com', 'v.douyin.com',
      'shop.tiktok.com', 'shorten.asia', 'rutgon.com.vn', 's.click.aliexpress.com',
      'a.aliexpress.com', 's.click.taobao.com', 'm.tb.cn', 'epn.bz', 'alii.pub',
      'ali.ski', 'ali.pub', 't.me.shopee.vn', 'mycollection.shop', 'collshp.com',
      'beacons.ai', 'passio.eco', 'koc.com.vn', 'koc.asia', 'addlivetag.com',
      'shortenworld.com', 'atplink.com', 'mylinks.top', 'a.co', 'temu.to',
      'onelink.shein.com', 'api-shein.shein.com', 'ebay.us', 'rover.ebay.com',
      'dwin1.com', 'qksrv.net', 'eqjw.net', 'audw.net', 'pvxt.net', 'snlv.net',
      'hmxg.net', 'refer.dub.co', 'affiliates.tolt.io', 'domains.tolt.io'
    ],
    pureRedirectDomains: [
      'amzn.to', 'amzn.eu', 'amzn.asia', 'shrsl.com', 'shope.ee', 's.shopee.vn',
      'sv.shopee.vn', 'live.shopee.vn', 's.shopee.co.th', 's.shopee.co.id',
      's.shopee.com.my', 'live.shopee.com.my', 's.shopee.ph', 's.shopee.sg',
      's.shopee.tw', 's.shopee.com.br', 's.shopee.com.mx', 's.shopee.cl',
      's.shopee.com.co', 'shp.ee', 'vn.shp.ee', 'id.shp.ee', 'sg.shp.ee',
      'ph.shp.ee', 'th.shp.ee', 'my.shp.ee', 'c.lazada.vn', 's.lazada.vn',
      'c.lazada.co.th', 's.lazada.co.th', 'c.lazada.co.id', 's.lazada.co.id',
      'c.lazada.com.my', 's.lazada.com.my', 'c.lazada.com.ph', 's.lazada.com.ph',
      'c.lazada.sg', 's.lazada.sg', 'go.lazada.com', 's.lazada.com', 'lzd.co',
      'ti.ki', 'affiliate.tiki.com.vn', 'go.isclix.com', 'accesstrade.vn',
      'click.accesstrade.vn', 'pub2.accesstrade.vn', 'fast.accesstrade.com.vn',
      'cv.accesstrade.vn', 'go.accesstrade.vn', 'masoffer.com', 'go.masoffer.net',
      'go.masoffer.vn', 'click.masoffer.com', 'hyperlead.vn', 'ecomobi.com',
      'go.ecomobi.com', 'go.ecomobi.io', 'track.ecomobi.com', 'ssp.ecomobi.com',
      'click.adpia.vn', 'adpvn.co', 'invol.co', 'invl.io', 'invl.me', 'invol.asia',
      'invle.co', 'go.involve.asia', 'click.dinos.vn', 'go.permate.com',
      'track.rentracks.com.vn', 'r.rentracks.com.vn', 'howl.me', 'howl.link',
      'shop-links.co', 'rstyle.me', 'magik.ly', 'liketk.it', 'liketoknow.it',
      'ltk.app', 'geni.us', 'fave.co', 'go.redirectingat.com', 'skimlinks.com',
      'redirect.skimlinks.com', 'go.skimresources.com', 'go.skimlinks.com',
      'redirect.viglink.com', 'affiliate.viglink.com', 'sovrn.co', 'commerce.sovrn.com',
      'anrdoezrs.net', 'dpbolvw.net', 'jdoqocy.com', 'kqzyfj.com', 'tkqlhce.com',
      'emjcd.com', 'lduhtrp.net', 'ftjcfx.com', 'tqlkg.com', 'awltovhc.com',
      'yceml.net', 'cjlinks.com', 'click.linksynergy.com', 'impactradius-event.com',
      'pxf.io', 'sjv.io', 'ojrq.net', '7eer.net', 'evyy.net', 'prf.hn', 'tidd.ly',
      'alnk.to', 'grsm.io', 'glnk.io', 'pstrk.net', 'red.partnerstack.com',
      'get.partnerstack.com', 'gopjn.com', 'pjatr.com', 'pjtra.com', 'pntra.com',
      'pntrac.com', 'pntrs.com', 'ad.admitad.com', 'artfut.com', 'lenkmio.com',
      'got.deal', 'clk.tradedoubler.com', 'redir.tradedoubler.com', 'track.webgains.com',
      'track.flexlinkspro.com', 'tp.media', 'tp.st', 'klook.tp.st', 'agoda.tp.st',
      'digistore24-url.com', 'mavely.app.link', 'joinmavely.com', 'vt.tiktok.com',
      'vm.tiktok.com', 'v.douyin.com', 'shorten.asia', 'rutgon.com.vn',
      's.click.aliexpress.com', 'a.aliexpress.com', 's.click.taobao.com', 'm.tb.cn',
      'alii.pub', 'ali.ski', 'ali.pub', 'collshp.com', 'mylinks.top', 'koc.asia',
      'addlivetag.com', 'shortenworld.com', 'a.co', 'temu.to', 'onelink.shein.com',
      'api-shein.shein.com', 'ebay.us', 'rover.ebay.com', 'dwin1.com', 'qksrv.net',
      'eqjw.net', 'audw.net', 'pvxt.net', 'snlv.net', 'hmxg.net', 'refer.dub.co',
      'affiliates.tolt.io', 'domains.tolt.io'
    ],
    clickbaitDomains: [
      'honghotduongpho.ink', 'honghotduongpho.club', 'honghotduongpho.vn',
      '0fb.co', '0fb.info', 'f-b.live', 'faceb.me', 'faceb.pro',
      'fecabooke.com', 'fecabookk.com', 'me-fb.site', 'offb.info',
      'ishare.watch', 'j-l.me', 'l-i.co', 'l-id.pro', 'l-j.me',
      'profile-id.co', 'profileid.info', 'phimhay.store', 'sansale.homes',
      'tinnong.info', 'tinnong24h.store', 'tintucnhanh.online',
      'vn-exprress.site', 'beatvn.online', 'comong.info', 'boclink.vn'
    ],
    clickbaitDomainPatterns: [
      '^honghotduongpho\\.',
      '^(?:fecabook|faceb|0fb|me-fb|offb)[a-z0-9-]*\\.',
      '^vn-expr+ess\\.',
      '^sansale\\.[a-z]+$',
      '^profile-?id\\.(?:co|info)$',
      '^(?:tinnong|tintucnhanh|cliphot|biennong|hongbien)[a-z0-9-]*\\.(?:store|online|site|ink|homes|club|info|xyz|click|top)$'
    ],
    disposableBridgeTlds: [
      'ink', 'homes', 'icu', 'cfd', 'sbs', 'click', 'top', 'buzz', 'rest',
      'monster', 'cyou', 'quest', 'bond', 'boats', 'store', 'online', 'site',
      'club', 'live', 'xyz', 'pro'
    ],
    socialBioLinkDomains: [
      'linktr.ee', 'bio.link', 'linkbio.co', 'instabio.cc', 'taplink.cc',
      'milkshake.app', 'campsite.bio', 'lnk.bio', 'stan.store', 'bio.site', 'carrd.co'
    ],
    socialPlatformHosts: [
      'facebook.com', 'threads.net', 'threads.com', 'instagram.com',
      'tiktok.com', 'x.com', 'twitter.com', 'youtube.com', 'reddit.com'
    ],
    clickbaitKeywords: [
      'xem thêm', 'xem full', 'full clip', 'clip full',
      'link dưới bình luận', 'link dưới comment', 'link ở bình luận',
      'link ở cmt', 'link cmt', 'xem phần 2', 'phần 2 ở', 'tập 2 ở',
      'hóng biến', 'biến căng', 'nội dung bạo lực', 'nội dung nhạy cảm',
      'video này bị che', 'bấm vào ảnh', 'nhấn vào ảnh', 'nhấn để xem',
      'xem ngay kẻo xóa', 'lộ clip', 'link ở bio', 'link trong bio',
      'bóc phốt', 'săn sale', 'mã giảm giá', 'deal hời', 'giá sốc',
      'link mua ở đây', 'lụm ở đây', 'watch full video',
      'part 2 in comments', 'link in comments', 'link in bio',
      'tap to watch', 'click to watch', 'sensitive content',
      'violent or graphic content', 'click to reveal', 'grab the deal',
      'check pinned comment'
    ],
    amazonAssociatePatterns: ['amzn.to', 'amzn.eu', 'amzn.asia', 'amazon.*/gp/aws/'],
    regexPatterns: [
      'amzn\\.to', 'amzn\\.eu', 'amzn\\.asia', 'amazon\\.[^/]+\\/gp\\/aws\\/',
      'vt\\.tiktok\\.com', 'vm\\.tiktok\\.com', 'tiktok\\.com\\/t\\/',
      'tiktok\\.com\\/view\\/product\\/', 'shop\\.tiktok\\.com\\/[^/]+\\/pdp\\/',
      'pages\\.lazada\\.[^/]+\\/wow\\/.*aff', 'shorten\\.asia', 's\\.click\\.aliexpress\\.com'
    ],
    exactQueryParams: [
      'tag', 'aff_id', 'affiliate_id', 'affid', 'aff', 'aff_code', 'aff_click_id',
      'ref', 'ref_id', 'referral', 'partner', 'partner_id', 'partner_ref',
      'clickid', 'click_id', 'clickref', 'subid', 'subid1', 'subid2', 'subid3',
      'sub_id', 'sub_id1', 'sub_id2', 'irclickid', 'irgwc', 'awc', 'cjevent',
      'sscid', 'utm_affiliate', 'utm_partner', 'pid', 'offer_id', 'affcode',
      'afftrack', 'af_id', 'ranMID', 'ranEAID', 'ranSiteID', 'ascsubtag',
      'linkCode', 'linkId', 'creativeASIN', 'smid', 'campid', 'mkevt', 'mkcid',
      'mkrid', 'toolid', 'uls_trackid', 'mmp_pid', 'laz_trackid', 'mkttid',
      'exlaz', 'fp_ref', 'fpr', 'lmref', 'rfsn', 'tap_a', 'tap_s', 'aid', 'cid',
      'Allianceid', 'SID', 'at_source', 'at_medium', 'at_campaign',
      'gads_t_sig', 'sp_atk', 'xptdk', 'smtt', 'd_id', 'stm_source', 'stm_medium',
      'laz_share_info', 'laz_token', 'dsource', 'utParams', 'bizParams',
      'ps_partner_key', 'ps_xid', 'gspk', 'gsxid', 'dub_id', 'cjdata', '_trkparms',
      '_x_ads_channel', '_x_ads_sub_channel', '_x_ns_affclickid', '_x_ns_adg_stid',
      'mcid', 'cmp', 'via',
      'fbclid', 'ttclid', 'gclid', 'gbraid', 'wbraid', 'msclkid', 'dclid',
      'yclid', 'twclid', 'li_fat_id', 'epik', 'rdt_cid', 'ScCid', 'gad_source',
      'gad_campaignid', 'gclsrc', 'srsltid', 'igshid', 'igsh', 'mibextid',
      'rdid', 'sfnsn', 'pp', 'feature', 'share_id', 'ref_src', 'ref_url',
      '_kx', '_branch_match_id', '_gl', '_ga', 'trk', 'lipi', '_t', '_r',
      'share_app_id', 'sender_device', 'share_link_id', 's', 't',
      'mc_cid', 'mc_eid', 'mkt_tok', '_hsenc', '_hsmi', 'si', 'spm_id_from', 'vd_source'
    ],
    telemetryParams: [
      'fbclid', 'ttclid', 'gclid', 'gbraid', 'wbraid', 'msclkid', 'dclid',
      'yclid', 'twclid', 'li_fat_id', 'epik', 'rdt_cid', 'sccid', 'gad_source',
      'gad_campaignid', 'gclsrc', 'srsltid', 'igshid', 'igsh', 'mibextid',
      'rdid', 'sfnsn', 'pp', 'feature', 'share_id', 'ref_src', 'ref_url',
      '_kx', '_branch_match_id', '_gl', '_ga', 'trk', 'lipi', '_t', '_r',
      'share_app_id', 'sender_device', 'share_link_id', 's', 't',
      'mc_cid', 'mc_eid', 'mkt_tok', '_hsenc', '_hsmi', 'si', 'spm_id_from', 'vd_source'
    ],
    prefixPatterns: ['aff_*', 'af_sub*', 'utm_aff*'],
    wildcardPatterns: [
      'utm_campaign=*aff*',
      'utm_source=*partner*',
      'utm_medium=*aff*',
      'utm_source=*kol*',
      'utm_source=*affiliate*',
      'utm_source=an_*'
    ],
    heuristicKeywords: [
      'affiliate', 'commission', 'paid link', 'sponsored', 'tiếp thị liên kết',
      'hoa hồng', 'link mua hàng', 'link sản phẩm', 'săn sale tại đây'
    ],
    heuristicAttributes: ['rel="sponsored"'],
    phishingPatterns: [
      'meta-.*support', 'facebook-.*appeal', 'fb-.*security', 'meta-.*case',
      'help-.*meta', 'support-.*facebook', 'meta-.*verify', 'fb-.*verify',
      'account-.*appeal', 'page-.*restricted', 'facebook-.*violation', 'copyright-.*meta',
      'shopee-.*tang-qua', 'shopee-.*quay-thuong', 'shopee-.*khuyen-mai', 'shopee-.*trung-thuong',
      'tri-an-shopee', 'lazada-.*qua-tang', 'momo-.*nhan-tien', 'zalopay-.*nhan-qua',
      'vietcombank-.*otp', 'vcb-.*digibank', 'tiktok-.*nhan-qua', 'tiktok-.*tri-an',
      'binance-.*airdrop-claim', 'bidv-.*xac-thuc', 'techcombank-.*otp',
      '(?:^|\\.)(?!vneid\\.gov\\.vn$)[a-z0-9-]*vneid[a-z0-9-]*\\.', 'etax-.*', 'thueviet-.*', 'hotro-etax',
      'vssid-.*', 'bhxh-.*cap-nhat', 'phatnguoi-.*', 'evnquocgia',
      'evn-.*cskh', 'mbbank-.*otp', 'acb-.*xac-thuc', 'vpbank-.*otp',
      'tpbank-.*otp', 'vietinbank-.*otp'
    ],
    adRedirectorDomains: [
      'linkvertise.com', 'linkvertise.net', 'adfly.com', 'adf.ly', 'ouo.io',
      'ouo.press', 'shorte.st', 'megaurl.in', 'megaurl.win', 'yeumoney.com',
      'link1s.com', 'link4m.com', 'laymangay.com', 'yeulink.com', 'traffic123.net',
      'trafficuser.net', 'sub2get.com', 'sub2unlock.com', 'sub2unlock.net',
      'boost.ink', 'mboost.me', 'rekonise.com', 'work.ink', 'direct-link.net',
      'file-link.net', 'loot-link.com', 'lootdest.org', 'shrinkme.io',
      'shrinkearn.com', 'droplink.co', 'gplinks.co', 'exe.io', 'oke.io',
      'fc.lc', 'clk.sh', 'cuty.io', '123link.vip', 'layma.net', '8link.io',
      'bbmkts.com', 'trafficseo.net', 'lootlabs.gg', 'sub2unlock.me'
    ],
    gamblingSpamPatterns: [
      'kubet', 'thabet', 'jun88', 'shbet', 'new88', '789bet', 'f8bet', 'hi88',
      'okvip', 'w88', 'fun88', '188bet', 'bk8', 'fb88', 'dola88', '78win',
      'mb66', 'rr88', 'kuwin', 'qq88', '8xbet', 'go88', 'sunwin', 'hitclub',
      'rikvip', '789club', 'sv388', 'ae888', 'qh88', 'mu88', 'ee88', 'vn88',
      '12bet', 'dafabet', 'b123b', '33win', 'j88', 'hubet', 'debet'
    ],
    genericShorteners: [
      'bit.ly', 'tinyurl.com', 'cutt.ly', 'is.gd', 't.ly', 's.id',
      'shorten.asia', 'bom.so', 'bom.to', 'rutgon.me', 'rg.link', 'rb.gy',
      'shorturl.at', 'rebrand.ly', 'tiny.cc', 'ow.ly', 'by.com.vn', 'bitly.cx',
      's.net.vn', 'goo.su', 'dub.co', 'dub.sh'
    ],
    ecommerceDomains: [
      'amazon.', 'lazada.', 'shopee.', 'aliexpress.', 'ebay.', 'tiki.vn',
      'tiktok.', 'walmart.', 'etsy.', 'shein.', 'temu.', 'booking.com',
      'agoda.com', 'klook.com', 'trip.com', 'target.com', 'bestbuy.com'
    ],
    benignRefValues: [
      'notif', 'notification', 'notifications', 'bookmarks', 'feed', 'newsfeed',
      'share', 'nf', 'profile', 'app_tab', 'app', 'search', 'main', 'master',
      'header', 'footer', 'nav', 'menu', 'home', 'topbar', 'sidebar',
      'dropdown', 'explore', 'trending', 'logo', 'bookmark', 'saved'
    ],
    outboundRedirectHosts: [
      'l.facebook.com', 'lm.facebook.com', 'l.threads.com', 'l.threads.net',
      'l.instagram.com', 'l.messenger.com', 'out.reddit.com', 'away.vk.com',
      'slack-redir.net', 'l.tiktok.com', 'exit.sc', 'gate.sc'
    ],
    outboundRedirectPaths: [
      { hostIncludes: 'youtube.', pathPrefix: '/redirect' },
      { hostIncludes: 'google.', pathPrefix: '/url' },
      { hostIncludes: 'facebook.', pathPrefix: '/flx/warn' },
      { hostIncludes: 'facebook.', pathPrefix: '/l.php' },
      { hostIncludes: 'messenger.com', pathPrefix: '/l.php' },
      { hostIncludes: 'threads.', pathPrefix: '/l.php' },
      { hostIncludes: 'instagram.com', pathPrefix: '/linkshim' },
      { hostIncludes: 'linkedin.com', pathPrefix: '/redir/redirect' },
      { hostIncludes: 'linkedin.com', pathPrefix: '/safety/go' },
      { hostIncludes: 't.umblr.com', pathPrefix: '/redirect' },
      { hostIncludes: 'duckduckgo.com', pathPrefix: '/l/' },
      { hostIncludes: 'vk.com', pathPrefix: '/away.php' },
      { hostIncludes: 'steamcommunity.com', pathPrefix: '/linkfilter' },
      { hostIncludes: 'go.bsky.app', pathPrefix: '/redirect' }
    ],
    redirectQueryKeys: [
      'u', 'url', 'dest', 'destination', 'target', 'target_url', 'redirect',
      'redirect_url', 'redir', 'to', 'link', 'q', 'r', 'ued', 'murl', 'ulp',
      'uddg', 'z', 'remoteUrl', 'wgtarget', 'origin_link'
    ],
    firstPartyEcosystems: [
      ['facebook.com', 'fb.com', 'meta.ai', 'meta.com', 'messenger.com', 'instagram.com', 'threads.net', 'threads.com', 'whatsapp.com'],
      ['google.com', 'google.com.vn', 'youtube.com', 'youtu.be', 'gmail.com', 'blogger.com'],
      ['microsoft.com', 'live.com', 'outlook.com', 'office.com', 'bing.com', 'msn.com'],
      ['apple.com', 'icloud.com'],
      ['x.com', 'twitter.com']
    ],
    abusedFreeHostingDomains: [
      'vercel.app', 'netlify.app', 'pages.dev', 'workers.dev', 'web.app',
      'firebaseapp.com', 'godaddysites.com', 'weebly.com', 'sites.google.com'
    ]
  };

  function compileRules() {
    const rules = defaultRules || FALLBACK_RULES;
    compiledRules = Engine.compileRules(rules, settings);
  }

  function safeParseUrl(href, base) {
    return Engine.safeParseUrl(href, base);
  }

  function unwrapRedirectUrl(urlObj) {
    if (!compiledRules) compileRules();
    const list = Engine.extractRedirectCandidates(urlObj, compiledRules);
    return list.length > 0 ? list[0] : null;
  }

  function getCurrentHostname() {
    return (typeof window !== 'undefined' && window.location && window.location.hostname)
      ? window.location.hostname.toLowerCase()
      : '';
  }

  function isCurrentPageWhitelisted() {
    if (!settings.whitelist || !Array.isArray(settings.whitelist)) return false;
    const currentHost = getCurrentHostname();
    if (!currentHost) return false;
    return settings.whitelist.some(domain => {
      if (!domain) return false;
      const cleanDomain = domain.trim().toLowerCase();
      return currentHost === cleanDomain || currentHost.endsWith('.' + cleanDomain);
    });
  }

  function isFirstPartyNavigation(targetUrl) {
    if (!compiledRules) compileRules();
    return Engine.isFirstPartyNavigation(targetUrl, getCurrentHostname(), compiledRules);
  }

  function isSocialMediaHost() {
    if (!compiledRules) compileRules();
    const host = getCurrentHostname();
    if (!host) return false;
    return compiledRules.socialPlatformRoots.has(Engine.getRootDomain(host));
  }

  function isActive() {
    return settings.enabled !== false && !isCurrentPageWhitelisted();
  }

  async function initRulesAndSettings() {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      try {
        const resp = await new Promise((resolve) => {
          chrome.runtime.sendMessage({ type: 'GET_DEFAULT_RULES' }, (res) => {
            if (chrome.runtime && chrome.runtime.lastError) {
              resolve(null);
            } else {
              resolve(res);
            }
          });
        });
        if (resp && resp.rules && typeof resp.rules === 'object') {
          defaultRules = resp.rules;
        }
      } catch (err) {}
    }

    if (!defaultRules) {
      defaultRules = JSON.parse(JSON.stringify(FALLBACK_RULES));
    }

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      try {
        const stored = await chrome.storage.local.get([
          'enabled',
          'language',
          'mode',
          'heuristicEnabled',
          'clickbaitGuardEnabled',
          'navigationGuardEnabled',
          'fbclidEnabled',
          'telemetryEnabled',
          'unwrapRedirectors',
          'showBadges',
          'silentTelemetry',
          'whitelist',
          'customDomains',
          'customParams'
        ]);

        if (stored) {
          if (typeof stored.enabled === 'boolean') settings.enabled = stored.enabled;
          if (stored.language) settings.language = stored.language;
          if (stored.mode) settings.mode = stored.mode;
          if (typeof stored.heuristicEnabled === 'boolean') settings.heuristicEnabled = stored.heuristicEnabled;
          if (typeof stored.clickbaitGuardEnabled === 'boolean') settings.clickbaitGuardEnabled = stored.clickbaitGuardEnabled;
          if (typeof stored.navigationGuardEnabled === 'boolean') settings.navigationGuardEnabled = stored.navigationGuardEnabled;
          if (typeof stored.fbclidEnabled === 'boolean') settings.fbclidEnabled = stored.fbclidEnabled;
          if (typeof stored.telemetryEnabled === 'boolean') settings.telemetryEnabled = stored.telemetryEnabled;
          if (typeof stored.unwrapRedirectors === 'boolean') settings.unwrapRedirectors = stored.unwrapRedirectors;
          if (typeof stored.showBadges === 'boolean') settings.showBadges = stored.showBadges;
          if (typeof stored.silentTelemetry === 'boolean') settings.silentTelemetry = stored.silentTelemetry;
          if (Array.isArray(stored.whitelist)) settings.whitelist = stored.whitelist;
          if (Array.isArray(stored.customDomains)) settings.customDomains = stored.customDomains;
          if (Array.isArray(stored.customParams)) settings.customParams = stored.customParams;
        }
      } catch (e) {
        console.warn('[Anti-Affiliate Guard] Storage access error:', e);
      }
    }

    compileRules();
  }

  function getCleanElementText(element, maxLen = 600) {
    if (!element) return '';
    if (!element.querySelector || !element.querySelector('.aag-badge')) {
      const raw = element.textContent || '';
      return raw.length > maxLen ? raw.slice(0, maxLen) : raw;
    }
    let out = '';
    const walk = (node) => {
      if (!node || out.length >= maxLen) return;
      if (node.nodeType === 3) {
        out += node.nodeValue || '';
      } else if (node.nodeType === 1) {
        if (node.classList && (node.classList.contains('aag-badge') || node.id === 'aag-bridge-interstitial')) return;
        const children = node.childNodes;
        for (let i = 0; i < children.length; i++) {
          walk(children[i]);
          if (out.length >= maxLen) break;
        }
      }
    };
    walk(element);
    return out;
  }

  const MALWARE_BAIT_KEYWORDS = [
    'crack', 'pro free', 'unlocker', 'activator',
    'capcut pro', 'canva pro', 'sora', 'free_claude', 'vneid', 'etax'
  ];

  function stripInvisibleAndNormalize(text) {
    return String(text || '')
      .replace(/[\u200B-\u200D\uFEFF\u00AD\u2060]/g, '')
      .normalize('NFKC');
  }

  function normalizeObfuscatedDomains(text) {
    return stripInvisibleAndNormalize(text)
      .replace(/\[\.\]/g, '.')
      .replace(/\(\.\)/g, '.')
      .replace(/\s*\.\s*/g, '.');
  }

  function resolveEffectiveDestination(urlObj) {
    if (!urlObj) return null;
    let cur = urlObj;
    const seen = new Set([cur.href]);
    for (let i = 0; i < 4; i++) {
      const candidates = Engine.extractRedirectCandidates(cur, compiledRules);
      if (candidates.length === 0) break;
      const next = candidates[0];
      if (!next || seen.has(next.href)) break;
      seen.add(next.href);
      cur = next;
    }
    return cur;
  }

  function findAttachmentWrapper(element) {
    let cur = element && element.parentElement;
    for (let i = 0; i < 6 && cur; i++) {
      if (cur.tagName === 'BODY' || cur.tagName === 'HTML') break;
      const role = cur.getAttribute && cur.getAttribute('role');
      if (role === 'feed' || role === 'main') break;
      if (cur.querySelector && cur.querySelector('[data-ad-rendering-role="story_message"]')) {
        break;
      }
      if (cur.querySelector && cur.querySelector('[data-ad-rendering-role="title"]')) {
        return cur;
      }
      if (role === 'article' || (cur.hasAttribute && cur.hasAttribute('aria-posinset'))) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return element.closest ? element.closest('[data-ad-rendering-role="image"]') : null;
  }

  function isThreadsHost() {
    const host = getCurrentHostname();
    return host === 'threads.com' || host.endsWith('.threads.com') ||
      host === 'threads.net' || host.endsWith('.threads.net');
  }

  function getSocialPostContextText(element) {
    if (!element || !element.closest) return '';
    const postSelector =
      '[role="article"], article, [aria-posinset], [data-pressable-container="true"], [data-testid*="post"], [data-testid*="reply"], [data-testid*="thread"], [data-aag-social-context]';
    const outerPostSelector =
      '[role="article"], article, [aria-posinset], [data-pressable-container="true"], [data-testid*="thread"]';
    let container = element.closest(postSelector);
    if (container) {
      // On Threads, a link card may sit inside a nested pressable wrapper; unwrap only up to the enclosing post/thread item
      const isTopPostBoundary = (el) => Boolean(
        el.hasAttribute && (
          el.hasAttribute('aria-posinset') ||
          el.hasAttribute('data-aag-social-context') ||
          el.getAttribute('role') === 'article' ||
          el.tagName === 'ARTICLE'
        )
      );
      let outer = !isTopPostBoundary(container) && container.parentElement && container.parentElement.closest
        ? container.parentElement.closest(outerPostSelector)
        : null;
      while (outer && outer.tagName !== 'BODY' && outer.tagName !== 'HTML') {
        const outerRole = outer.getAttribute && outer.getAttribute('role');
        if (outer.tagName === 'MAIN' || outerRole === 'main' || outerRole === 'feed') break;
        if (getCleanElementText(outer, 1501).length > 1500) break;
        container = outer;
        if (isTopPostBoundary(container)) break;
        outer = container.parentElement && container.parentElement.closest
          ? container.parentElement.closest(outerPostSelector)
          : null;
      }

      const containerText = getCleanElementText(container, 1200);
      if (isThreadsHost() && containerText.trim().length < 240 && !isTopPostBoundary(container)) {
        // On Threads, drama hooks often live in the parent post while the shortlink/bio-link is placed in a sibling reply
        const prev = container.previousElementSibling;
        if (prev) {
          const prevText = getCleanElementText(prev, 900).trim();
          if (prevText) {
            return `${prevText} ${containerText}`.slice(0, 1200);
          }
        }
        const parent = container.parentElement;
        if (parent && parent.tagName !== 'BODY' && parent.tagName !== 'HTML' && parent.tagName !== 'MAIN') {
          const pRole = parent.getAttribute && parent.getAttribute('role');
          if (pRole !== 'main' && pRole !== 'feed' && !parent.hasAttribute('data-aag-social-context') && (!parent.children || parent.children.length <= 6)) {
            const parentText = getCleanElementText(parent, 1200);
            if (parentText.length > containerText.length) {
              return parentText;
            }
          }
        }
      }
      return containerText;
    }

    let cur = element.parentElement;
    for (let i = 0; i < 5 && cur && cur.tagName !== 'BODY' && cur.tagName !== 'HTML'; i++) {
      const role = cur.getAttribute && cur.getAttribute('role');
      if (cur.tagName === 'MAIN' || role === 'main' || role === 'feed') break;
      const txt = getCleanElementText(cur, 1200);
      if (txt.length >= 24) return txt;
      cur = cur.parentElement;
    }
    return '';
  }

  /**
   * Layer 4: Detect Social Media Clickbait Traps (empty preview title media cards,
   * disposable cloaker shortlinks, and clickbait hook + shortener/bio-link pairs)
   */
  function detectSocialClickbait(targetUrl, element) {
    if (!settings.clickbaitGuardEnabled || !targetUrl || !element) return null;
    if (isFirstPartyNavigation(targetUrl)) return null;

    const targetHost = targetUrl.hostname.toLowerCase();
    const linkText = getCleanElementText(element).trim();
    const ariaLabel = (element.getAttribute && element.getAttribute('aria-label')) || '';

    // 4-A: Facebook / Social Feed Empty-Title External Link Card or Image-Only Media Trap
    const directTitleEl = element.querySelector && element.querySelector('[data-ad-rendering-role="title"]');
    if (directTitleEl && (directTitleEl.textContent || '').trim() === '' && linkText === '') {
      return {
        isAffiliate: true,
        threatType: 'clickbait',
        layer: 4,
        matchedRule: tr('ruleSocialEmptyTitle', { host: targetHost }, `Social Clickbait Card (empty preview title on ${targetHost})`),
        badgeLabel: tr('badgeClickbaitTrap', null, '[CLICKBAIT TRAP]'),
        badgeType: 'clickbait',
        isPureRedirect: true,
        originalUrl: targetUrl.href
      };
    }

    const inFbImageRole = Boolean(element.closest && element.closest('[data-ad-rendering-role="image"]'));
    const hasImg = Boolean(element.querySelector && element.querySelector('img'));
    if (inFbImageRole && hasImg && linkText === '' && ariaLabel.trim() === '') {
      const wrapper = findAttachmentWrapper(element);
      const titles = wrapper && wrapper.querySelectorAll
        ? Array.from(wrapper.querySelectorAll('[data-ad-rendering-role="title"]'))
        : [];
      const hasPopulatedTitle = titles.some(t => (t.textContent || '').trim().length > 0);
      const metaEl = wrapper && wrapper.querySelector && wrapper.querySelector('[data-ad-rendering-role="meta"]');
      const hasMeta = Boolean(metaEl && (metaEl.textContent || '').trim().length > 0);

      if ((titles.length > 0 && !hasPopulatedTitle) || (titles.length === 0 && !hasMeta)) {
        return {
          isAffiliate: true,
          threatType: 'clickbait',
          layer: 4,
          matchedRule: tr('ruleFakeMediaCard', { host: targetHost }, `Fake Media / Empty-Title Clickbait Card (${targetHost})`),
          badgeLabel: tr('badgeClickbaitTrap', null, '[CLICKBAIT TRAP]'),
          badgeType: 'clickbait',
          isPureRedirect: true,
          originalUrl: targetUrl.href
        };
      }
    }

    const socialContext = isSocialMediaHost() ||
      Boolean(element.closest && element.closest('[data-aag-social-context], [data-pressable-container="true"], [data-ad-rendering-role], [data-testid*="thread"], [data-testid="post-container"], [data-testid="reply-container"]'));

    if (!socialContext) return null;

    // 4-B-1: External direct .apk download on social media (excluding Google Play)
    const pathAndQuery = `${targetUrl.pathname || ''}${targetUrl.search || ''}${targetUrl.hash || ''}`;
    const isGooglePlayHost = targetHost === 'play.google.com' || targetHost.endsWith('.play.google.com');
    if (!isGooglePlayHost && /\.apk(?:$|[?#])/i.test(pathAndQuery)) {
      return {
        isAffiliate: true,
        threatType: 'phishing',
        layer: 4,
        matchedRule: tr(
          'ruleSocialApkMalware',
          { host: targetHost },
          `Suspicious external APK download outside Google Play (${targetHost})`
        ),
        badgeLabel: tr('badgePhishingBlocked', null, '[PHISHING BLOCKED]'),
        badgeType: 'phishing',
        isPureRedirect: true,
        originalUrl: targetUrl.href
      };
    }

    // 4-B-2: GitHub Releases / Raw ZIP malware lures (Infostealer / SmartLoader)
    const isGithubReleaseZip =
      (targetHost === 'github.com' || targetHost === 'www.github.com') &&
      /^\/[^/]+\/[^/]+\/releases\/download\/.+\.zip$/i.test(targetUrl.pathname || '');
    const isGithubRawZip =
      targetHost === 'raw.githubusercontent.com' &&
      /\.zip$/i.test(targetUrl.pathname || '');

    if (isGithubReleaseZip || isGithubRawZip) {
      const titleAttr = (element.getAttribute && element.getAttribute('title')) || '';
      const postText = getSocialPostContextText(element);
      let decodedHref = targetUrl.href;
      try {
        decodedHref = decodeURIComponent(targetUrl.href);
      } catch (e) {}
      const malwareContext = stripInvisibleAndNormalize(
        `${decodedHref} ${linkText} ${ariaLabel} ${titleAttr} ${postText}`
      ).toLowerCase();

      const matchedMalwareBait = MALWARE_BAIT_KEYWORDS.find((kw) => malwareContext.includes(kw));
      if (matchedMalwareBait) {
        return {
          isAffiliate: true,
          threatType: 'phishing',
          layer: 4,
          matchedRule: tr(
            'ruleSocialGithubZipMalware',
            { host: targetHost, kw: matchedMalwareBait },
            `Suspected Infostealer/SmartLoader ZIP lure (${targetHost}, keyword: "${matchedMalwareBait}")`
          ),
          badgeLabel: tr('badgePhishingBlocked', null, '[PHISHING BLOCKED]'),
          badgeType: 'phishing',
          isPureRedirect: true,
          originalUrl: targetUrl.href
        };
      }
    }

    // 4-B: Unknown Disposable/Abuse TLD + Short Random Slug (e.g. randomdomain.ink/tFhtI1)
    if (Engine.isDisposableShortSlug(targetUrl, compiledRules)) {
      return {
        isAffiliate: true,
        threatType: 'clickbait',
        layer: 4,
        matchedRule: tr('ruleDisposableCloaker', { path: `${targetHost}${targetUrl.pathname}` }, `Disposable Cloaker Shortlink (${targetHost}${targetUrl.pathname})`),
        badgeLabel: tr('badgeClickbaitTrap', null, '[CLICKBAIT TRAP]'),
        badgeType: 'clickbait',
        isPureRedirect: true,
        originalUrl: targetUrl.href
      };
    }

    // 4-C: Shortener / Bio-Link / Disposable TLD Paired with Clickbait or Shopping Hook
    const matchedShortener = Engine.matchDomain(targetHost, compiledRules.genericShortenerMatcher);
    const matchedBioLink = Engine.matchDomain(targetHost, compiledRules.socialBioLinkMatcher);
    const parts = targetHost.split('.');
    const tld = parts.length > 1 ? parts[parts.length - 1] : '';
    const isDisposableTld = compiledRules.disposableBridgeTlds.has(tld);

    if (matchedShortener || matchedBioLink || isDisposableTld) {
      const titleAttr = (element.getAttribute && element.getAttribute('title')) || '';
      const postText = getSocialPostContextText(element);
      const combinedLower = `${linkText} ${ariaLabel} ${titleAttr} ${postText}`.toLowerCase();

      const matchedBait =
        Engine.matchAnyText(combinedLower, compiledRules.clickbaitMatchers) ||
        Engine.matchAnyText(combinedLower, compiledRules.heuristicMatchers);

      if (matchedBait) {
        const domainTag = matchedShortener || matchedBioLink || `.${tld} bridge`;
        return {
          isAffiliate: true,
          threatType: 'clickbait',
          layer: 4,
          matchedRule: tr('ruleClickbaitHook', { bait: matchedBait, tag: domainTag }, `Social Clickbait Hook ("${matchedBait}") + ${domainTag}`),
          badgeLabel: tr('badgeClickbaitTrap', null, '[CLICKBAIT TRAP]'),
          badgeType: 'clickbait',
          isPureRedirect: true,
          originalUrl: targetUrl.href
        };
      }
    }

    return null;
  }

  /**
   * 4-Layer URL & Context Analysis with recursion guard
   */
  function detectAffiliate(urlObj, element, depth = 0, visited = null) {
    if (!urlObj) return null;
    if (depth > 4) return null;

    if (!defaultRules) defaultRules = JSON.parse(JSON.stringify(FALLBACK_RULES));
    if (!compiledRules) compileRules();

    const baseResult = Engine.analyzeUrl(
      urlObj,
      compiledRules,
      {
        currentHostname: getCurrentHostname(),
        lang: settings.language || 'vi',
        fbclidEnabled: settings.fbclidEnabled !== false,
        telemetryEnabled: settings.telemetryEnabled !== false,
        unwrapRedirectors: settings.unwrapRedirectors !== false
      },
      depth,
      visited
    );

    if (baseResult && !baseResult.isTelemetryOnly) {
      return baseResult;
    }

    // Evaluate Layer 3 & Layer 4 on the resolved destination when baseResult is null or telemetry-only
    if (depth === 0 && element) {
      const effectiveUrl = settings.unwrapRedirectors !== false
        ? resolveEffectiveDestination(urlObj)
        : urlObj;

      if (!isFirstPartyNavigation(effectiveUrl)) {
        const clickbaitHit = detectSocialClickbait(effectiveUrl, element);
        if (clickbaitHit) {
          if (effectiveUrl.href !== urlObj.href) {
            clickbaitHit.matchedRule = tr(
              'ruleRedirected',
              { host: urlObj.hostname.toLowerCase(), nested: clickbaitHit.matchedRule },
              `Redirected (${urlObj.hostname.toLowerCase()}) -> ${clickbaitHit.matchedRule}`
            );
            clickbaitHit.wrapperUrl = urlObj.href;
          }
          return clickbaitHit;
        }
      }

      // Layer 3: Contextual & Heuristic Signals (exempt navigation chrome)
      const inNavChrome = Boolean(
        element.closest &&
        element.closest('nav, [role="navigation"], [role="menubar"], [role="menu"]')
      );

      if (settings.heuristicEnabled !== false && !inNavChrome && !isFirstPartyNavigation(effectiveUrl)) {
        const rel = element.getAttribute ? element.getAttribute('rel') : null;
        if (rel && rel.toLowerCase().split(/\s+/).includes('sponsored')) {
          return {
            isAffiliate: true,
            threatType: 'affiliate',
            layer: 3,
            matchedRule: tr('ruleHeuristicRel', null, 'Heuristic Attribute (rel="sponsored")'),
            isPureRedirect: false,
            originalUrl: urlObj.href
          };
        }

        const textSample = getCleanElementText(element);
        const textSources = [
          textSample,
          (element.getAttribute && element.getAttribute('title')) || '',
          (element.getAttribute && element.getAttribute('aria-label')) || ''
        ];
        const combinedText = textSources.join(' ').toLowerCase();

        const matchedKw = Engine.matchAnyText(combinedText, compiledRules.heuristicMatchers);
        if (matchedKw) {
          return {
            isAffiliate: true,
            threatType: 'affiliate',
            layer: 3,
            matchedRule: tr('ruleHeuristicKeyword', { kw: matchedKw }, `Contextual Keyword ("${matchedKw}")`),
            isPureRedirect: false,
            originalUrl: urlObj.href
          };
        }

        const normalizedText = normalizeObfuscatedDomains(combinedText);
        if (compiledRules.pureRedirectCombinedRe) {
          const prMatch = compiledRules.pureRedirectCombinedRe.exec(normalizedText);
          if (prMatch && prMatch[1]) {
            const matchedDom = prMatch[1].toLowerCase();
            return {
              isAffiliate: true,
              threatType: 'affiliate',
              layer: 3,
              matchedRule: tr('ruleAnchorTextDomain', { domain: matchedDom }, `Anchor Text Domain (${matchedDom})`),
              isPureRedirect: true,
              originalUrl: urlObj.href
            };
          }
        }
      }
    }

    return baseResult;
  }

  function isMediaCardLink(element) {
    if (!element || !element.querySelector) return false;
    const img = element.querySelector('img');
    if (!img) return false;
    if (element.closest && element.closest('[data-ad-rendering-role="image"]')) return true;
    const wAttr = Number(img.getAttribute && img.getAttribute('width')) || 0;
    const hAttr = Number(img.getAttribute && img.getAttribute('height')) || 0;
    const perfName = img.getAttribute && img.getAttribute('data-imgperflogname');
    if (perfName === 'feedImage' || wAttr >= 120 || hAttr >= 100) return true;
    if (typeof img.clientWidth === 'number' && img.clientWidth >= 120) return true;
    return false;
  }

  function getOrCreateBadge(element, type, label, isMedia = false) {
    if (settings.showBadges === false) {
      removeBadge(element);
      return null;
    }
    if (!element || !element.querySelector) return null;

    let badge = element.querySelector(':scope > .aag-badge');
    if (!badge && element.nextElementSibling && element.nextElementSibling.classList && element.nextElementSibling.classList.contains('aag-badge')) {
      if (badgeToLinkMap.get(element.nextElementSibling) === element) {
        badge = element.nextElementSibling;
      }
    }

    const cls = `aag-badge aag-badge-${type}${isMedia ? ' aag-badge-media' : ''}`;
    if (!badge) {
      badge = document.createElement('span');
      badge.className = cls;
      badge.textContent = label;
      badge.setAttribute('data-aag-badge-type', type);

      try {
        const tag = element.tagName ? element.tagName.toUpperCase() : '';
        if (tag === 'AREA' || tag === 'INPUT' || tag === 'IMG' || tag === 'FORM') {
          if (element.parentNode) element.parentNode.insertBefore(badge, element.nextSibling);
        } else {
          element.appendChild(badge);
        }
      } catch (e) {
        if (element.parentNode) {
          element.parentNode.insertBefore(badge, element.nextSibling);
        }
      }
    } else {
      badge.className = cls;
      badge.textContent = label;
      badge.setAttribute('data-aag-badge-type', type);
    }

    badgeToLinkMap.set(badge, element);
    return badge;
  }

  function removeBadge(element) {
    if (!element || !element.querySelector) return;
    const internalBadge = element.querySelector(':scope > .aag-badge');
    if (internalBadge) {
      badgeToLinkMap.delete(internalBadge);
      internalBadge.remove();
    }

    if (element.nextElementSibling && element.nextElementSibling.classList && element.nextElementSibling.classList.contains('aag-badge')) {
      const owner = badgeToLinkMap.get(element.nextElementSibling);
      if (!owner || owner === element) {
        badgeToLinkMap.delete(element.nextElementSibling);
        element.nextElementSibling.remove();
      }
    }
  }

  function resolveTargetElement(node) {
    if (!node || !node.closest) return null;

    const badge = node.closest('.aag-badge');
    if (badge) {
      const mapped = badgeToLinkMap.get(badge);
      if (mapped && mapped.isConnected !== false) {
        return mapped;
      }
      const ancestorLink = badge.closest('.aag-blocked, .aag-cleaned, .aag-highlight');
      if (ancestorLink) return ancestorLink;
      const prev = badge.previousElementSibling;
      if (prev && prev.classList && (
        prev.classList.contains('aag-blocked') ||
        prev.classList.contains('aag-cleaned') ||
        prev.classList.contains('aag-highlight')
      )) {
        return prev;
      }
      return null;
    }

    return node.closest('.aag-blocked, .aag-cleaned, .aag-highlight');
  }

  const DATA_URL_ATTRS = ['data-href', 'data-url', 'data-link', 'data-redirect', 'data-target-url'];

  function getElementSourceInfo(element) {
    if (!element || !element.hasAttribute) return null;

    const existingSource = element.getAttribute('data-aag-source');
    if (element.hasAttribute('data-aag-raw-href')) {
      return {
        source: existingSource || 'href',
        rawHref: element.getAttribute('data-aag-raw-href')
      };
    }
    if (element.hasAttribute('data-blocked-href')) {
      return { source: existingSource || 'href', rawHref: element.getAttribute('data-blocked-href') };
    }
    if (element.hasAttribute('data-cleaned-href')) {
      return { source: existingSource || 'href', rawHref: element.getAttribute('data-cleaned-href') };
    }
    if (element.hasAttribute('data-original-href')) {
      return { source: existingSource || 'href', rawHref: element.getAttribute('data-original-href') };
    }
    if ((element.tagName === 'A' || element.tagName === 'AREA') && element.hasAttribute('href')) {
      return { source: 'href', rawHref: element.getAttribute('href') };
    }
    if (element.tagName === 'FORM' && element.hasAttribute('action')) {
      return { source: 'action', rawHref: element.getAttribute('action') };
    }
    for (const attr of DATA_URL_ATTRS) {
      if (element.hasAttribute(attr)) {
        return { source: attr, rawHref: element.getAttribute(attr) };
      }
    }
    if (element.hasAttribute('onclick')) {
      const onclickAttr = element.getAttribute('onclick') || '';
      const match =
        onclickAttr.match(/(?:window\.open|location\.assign|location\.replace)\s*\(\s*['"]([^'"]+)['"]/i) ||
        onclickAttr.match(/(?:window\.)?location(?:\.href)?\s*=\s*['"]([^'"]+)['"]/i) ||
        onclickAttr.match(/['"](https?:\/\/[^'"]+)['"]/i);
      if (match && match[1]) {
        return { source: 'onclick', rawHref: match[1] };
      }
    }

    return null;
  }

  function setCommonDetectionMetadata(element, rawHref, source, detection, modeApplied) {
    element.setAttribute('data-aag-processed', 'true');
    element.setAttribute('data-aag-raw-href', rawHref);
    element.setAttribute('data-aag-source', source);
    element.setAttribute('data-aag-rule', detection.matchedRule);
    element.setAttribute('data-aag-mode', modeApplied);
    element.setAttribute('data-aag-threat', detection.threatType || 'affiliate');

    const cleanCandidate = detection.cleanUrl || detection.extractedDestination || '';
    if (cleanCandidate) {
      element.setAttribute('data-aag-clean-url', cleanCandidate);
    } else {
      element.removeAttribute('data-aag-clean-url');
    }
  }

  function stripPingAttribute(element) {
    if (element && element.hasAttribute && element.hasAttribute('ping')) {
      if (!element.hasAttribute('data-original-ping')) {
        element.setAttribute('data-original-ping', element.getAttribute('ping'));
      }
      element.removeAttribute('ping');
    }
  }

  function writeNeutralizedTargetAttr(element, source, value) {
    if (source === 'action') {
      element.setAttribute('action', value);
    } else if (DATA_URL_ATTRS.includes(source)) {
      element.setAttribute(source, value);
    } else if (element.tagName === 'A' || element.tagName === 'AREA' || element.hasAttribute('href')) {
      element.setAttribute('href', value);
    }
  }

  function applyHardDisable(element, detection, sourceInfo) {
    const rawHref = sourceInfo ? sourceInfo.rawHref : detection.originalUrl;
    const source = sourceInfo ? sourceInfo.source : 'href';
    const mediaLink = isMediaCardLink(element);

    element.setAttribute('data-blocked-href', detection.originalUrl);
    setCommonDetectionMetadata(element, rawHref, source, detection, 'hard_disable');
    stripPingAttribute(element);

    if (source === 'onclick' && element.hasAttribute('onclick')) {
      element.setAttribute('data-original-onclick', element.getAttribute('onclick'));
      element.removeAttribute('onclick');
    }

    writeNeutralizedTargetAttr(element, source, 'javascript:void(0)');

    element.classList.remove('aag-cleaned', 'aag-highlight');
    element.classList.add('aag-blocked');
    element.classList.toggle('aag-media-link', mediaLink);

    const badgeType = detection.badgeType || 'blocked';
    const badgeLabel = detection.badgeLabel || tr('badgeAffiliateBlocked', null, '[AFFILIATE BLOCKED]');
    getOrCreateBadge(element, badgeType, badgeLabel, mediaLink);
    silentCleanedElements.delete(element);
    detectedElements.add(element);
  }

  function applySilentClean(element, detection, sourceInfo) {
    if (!detection.cleanUrl) return;
    const rawHref = sourceInfo ? sourceInfo.rawHref : detection.originalUrl;
    const source = sourceInfo ? sourceInfo.source : 'href';

    element.setAttribute('data-aag-processed', 'true');
    element.setAttribute('data-aag-raw-href', rawHref);
    element.setAttribute('data-aag-source', source);
    element.setAttribute('data-aag-mode', 'silent_clean');
    element.setAttribute('data-aag-clean-url', detection.cleanUrl);
    stripPingAttribute(element);

    if (DATA_URL_ATTRS.includes(source)) {
      element.setAttribute(source, detection.cleanUrl);
    } else if (source === 'action') {
      element.setAttribute('action', detection.cleanUrl);
    } else if (source === 'href' || element.tagName === 'A' || element.tagName === 'AREA') {
      element.setAttribute('href', detection.cleanUrl);
    }

    if (element.classList) {
      element.classList.remove('aag-blocked', 'aag-cleaned', 'aag-highlight', 'aag-media-link');
    }
    removeBadge(element);
    detectedElements.delete(element);
    silentCleanedElements.add(element);
  }

  function applyCleanStrip(element, detection, sourceInfo) {
    if (detection.isPureRedirect || !detection.cleanUrl || (detection.layer === 1 && !detection.cleanUrl)) {
      applyHardDisable(element, detection, sourceInfo);
      return;
    }

    const rawHref = sourceInfo ? sourceInfo.rawHref : detection.originalUrl;
    const source = sourceInfo ? sourceInfo.source : 'href';
    const mediaLink = isMediaCardLink(element);

    element.setAttribute('data-cleaned-href', rawHref);
    setCommonDetectionMetadata(element, rawHref, source, detection, 'clean_strip');
    stripPingAttribute(element);

    if (source === 'onclick' && element.hasAttribute('onclick')) {
      element.setAttribute('data-original-onclick', element.getAttribute('onclick'));
      element.removeAttribute('onclick');
    }

    if (DATA_URL_ATTRS.includes(source) || source === 'action' || source === 'href' || element.tagName === 'A' || element.tagName === 'AREA') {
      writeNeutralizedTargetAttr(element, source, detection.cleanUrl);
    }

    element.classList.remove('aag-blocked', 'aag-highlight');
    element.classList.add('aag-cleaned');
    element.classList.toggle('aag-media-link', mediaLink);

    const badgeType = detection.isTelemetryOnly ? 'telemetry' : 'cleaned';
    const badgeLabel = detection.isTelemetryOnly
      ? tr('badgeNoTracker', null, '[NO TRACKER]')
      : tr('badgeCleaned', null, '[CLEANED]');
    getOrCreateBadge(element, badgeType, badgeLabel, mediaLink);
    silentCleanedElements.delete(element);
    detectedElements.add(element);
  }

  function applyHighlightOnly(element, detection, sourceInfo) {
    const rawHref = sourceInfo ? sourceInfo.rawHref : detection.originalUrl;
    const source = sourceInfo ? sourceInfo.source : 'href';
    const mediaLink = isMediaCardLink(element);

    if (element.hasAttribute('data-original-onclick') && !element.hasAttribute('onclick')) {
      element.setAttribute('onclick', element.getAttribute('data-original-onclick'));
      element.removeAttribute('data-original-onclick');
    }

    element.setAttribute('data-original-href', detection.originalUrl);
    setCommonDetectionMetadata(element, rawHref, source, detection, 'highlight_only');

    element.classList.remove('aag-blocked', 'aag-cleaned');
    element.classList.add('aag-highlight');
    element.classList.toggle('aag-media-link', mediaLink);

    const badgeType = detection.threatType && ['phishing', 'adware', 'gambling', 'clickbait'].includes(detection.threatType)
      ? detection.threatType
      : 'highlight';
    const badgeLabel = detection.threatType === 'phishing'
      ? tr('badgeHighlightPhishing', null, '[PHISHING]')
      : detection.threatType === 'adware'
        ? tr('badgeHighlightAdware', null, '[ADWARE]')
        : detection.threatType === 'gambling'
          ? tr('badgeHighlightGambling', null, '[BETTING]')
          : detection.threatType === 'clickbait'
            ? tr('badgeHighlightClickbait', null, '[CLICKBAIT]')
            : tr('badgeHighlightAff', null, '[AFF]');

    getOrCreateBadge(element, badgeType, badgeLabel, mediaLink);
    silentCleanedElements.delete(element);
    detectedElements.add(element);
  }

  function restoreElement(element) {
    if (!element) return;

    if (processedElements && processedElements.delete) {
      processedElements.delete(element);
    }

    const source = element.getAttribute ? element.getAttribute('data-aag-source') : null;
    const rawSaved = element.getAttribute
      ? (element.getAttribute('data-aag-raw-href') ||
         element.getAttribute('data-blocked-href') ||
         element.getAttribute('data-cleaned-href'))
      : null;

    if (rawSaved) {
      if (source === 'action') {
        element.setAttribute('action', rawSaved);
      } else if (DATA_URL_ATTRS.includes(source)) {
        element.setAttribute(source, rawSaved);
      } else if (source === 'href' || element.tagName === 'A' || element.tagName === 'AREA') {
        element.setAttribute('href', rawSaved);
      }
    }

    if (element.hasAttribute && element.hasAttribute('data-original-onclick')) {
      element.setAttribute('onclick', element.getAttribute('data-original-onclick'));
      element.removeAttribute('data-original-onclick');
    }

    if (element.hasAttribute && element.hasAttribute('data-original-ping')) {
      element.setAttribute('ping', element.getAttribute('data-original-ping'));
      element.removeAttribute('data-original-ping');
    }

    if (element.removeAttribute) {
      element.removeAttribute('data-blocked-href');
      element.removeAttribute('data-cleaned-href');
      element.removeAttribute('data-original-href');
      element.removeAttribute('data-aag-raw-href');
      element.removeAttribute('data-aag-source');
      element.removeAttribute('data-aag-rule');
      element.removeAttribute('data-aag-mode');
      element.removeAttribute('data-aag-threat');
      element.removeAttribute('data-aag-clean-url');
      element.removeAttribute('data-aag-processed');
    }

    if (element.classList) {
      element.classList.remove('aag-blocked', 'aag-cleaned', 'aag-highlight', 'aag-media-link');
    }
    removeBadge(element);

    detectedElements.delete(element);
    silentCleanedElements.delete(element);
  }

  function clearProcessedCache() {
    processedElements = new WeakMap();
  }

  function restoreAll(suppressBadge = false) {
    clearProcessedCache();

    if (typeof document === 'undefined') return;

    const modified = document.querySelectorAll(
      '[data-blocked-href], [data-cleaned-href], [data-aag-raw-href], [data-aag-processed], .aag-blocked, .aag-cleaned, .aag-highlight, .aag-badge'
    );
    modified.forEach(el => {
      if (el.classList && el.classList.contains('aag-badge')) {
        badgeToLinkMap.delete(el);
        el.remove();
      } else {
        restoreElement(el);
      }
    });

    detectedElements.clear();
    silentCleanedElements.clear();
    hideTooltip(true);
    if (!suppressBadge) {
      sendBadgeUpdate(0);
    }
  }

  function isInsideEditableContext(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    const selector = '[contenteditable="true"], [contenteditable=""], [role="textbox"], .ProseMirror, .ql-editor, .DraftEditor-root, textarea, input';
    if (typeof el.closest === 'function') {
      return Boolean(el.closest(selector));
    }
    return Boolean(el.parentElement && typeof el.parentElement.closest === 'function' && el.parentElement.closest(selector));
  }

  function processElement(element) {
    if (!element) return;
    if (isInsideEditableContext(element)) return;

    if (element.classList && (element.classList.contains('aag-badge') || (element.closest && (element.closest('#aag-global-tooltip') || element.closest('#aag-bridge-interstitial'))))) {
      return;
    }

    const sourceInfo = getElementSourceInfo(element);
    if (!sourceInfo || !sourceInfo.rawHref) return;

    const { rawHref } = sourceInfo;

    if (processedElements.has(element) && processedElements.get(element) === rawHref) {
      return;
    }

    const parsedUrl = safeParseUrl(rawHref);
    if (!parsedUrl) {
      processedElements.set(element, rawHref);
      return;
    }

    const detection = detectAffiliate(parsedUrl, element);
    if (!detection) {
      if (element.classList && (element.classList.contains('aag-blocked') || element.classList.contains('aag-cleaned') || element.classList.contains('aag-highlight'))) {
        restoreElement(element);
      }
      processedElements.set(element, rawHref);
      if (element.setAttribute) element.setAttribute('data-aag-processed', 'true');
      return;
    }

    const appliedMode = settings.mode || 'hard_disable';
    if (detection.isTelemetryOnly) {
      if (settings.silentTelemetry !== false) {
        applySilentClean(element, detection, sourceInfo);
      } else {
        applyCleanStrip(element, detection, sourceInfo);
      }
    } else if (appliedMode === 'clean_strip') {
      applyCleanStrip(element, detection, sourceInfo);
    } else if (appliedMode === 'highlight_only') {
      applyHighlightOnly(element, detection, sourceInfo);
    } else {
      applyHardDisable(element, detection, sourceInfo);
    }

    processedElements.set(element, rawHref);
  }

  function pruneDetachedElements() {
    for (const el of detectedElements) {
      if (el && typeof el.isConnected === 'boolean' && !el.isConnected) {
        detectedElements.delete(el);
      }
    }
    for (const el of silentCleanedElements) {
      if (el && typeof el.isConnected === 'boolean' && !el.isConnected) {
        silentCleanedElements.delete(el);
      }
    }
  }

  function buildPageStatsPayload() {
    pruneDetachedElements();

    let blockedCount = 0;
    let cleanedCount = 0;
    let highlightCount = 0;
    let newlyBlocked = 0;
    const breakdown = {
      affiliate: 0,
      phishing: 0,
      adware: 0,
      gambling: 0,
      clickbait: 0,
      telemetry: 0
    };
    const items = [];

    detectedElements.forEach(el => {
      const modeAttr = el.getAttribute ? el.getAttribute('data-aag-mode') : null;
      const threatAttr = (el.getAttribute && el.getAttribute('data-aag-threat')) || 'affiliate';
      const urlAttr = el.getAttribute
        ? (el.getAttribute('data-blocked-href') ||
           el.getAttribute('data-aag-raw-href') ||
           el.getAttribute('data-original-href') ||
           el.getAttribute('href') || '')
        : '';
      const cleanAttr = el.getAttribute ? (el.getAttribute('data-aag-clean-url') || '') : '';
      const ruleAttr = el.getAttribute ? (el.getAttribute('data-aag-rule') || '') : '';

      const isBlocked = (el.classList && el.classList.contains('aag-blocked')) || modeAttr === 'hard_disable';
      const isCleaned = (el.classList && el.classList.contains('aag-cleaned')) || modeAttr === 'clean_strip';
      const isHighlight = (el.classList && el.classList.contains('aag-highlight')) || modeAttr === 'highlight_only';

      if (isBlocked) blockedCount++;
      else if (isCleaned) cleanedCount++;
      else if (isHighlight) highlightCount++;

      if (Object.prototype.hasOwnProperty.call(breakdown, threatAttr)) {
        breakdown[threatAttr]++;
      } else {
        breakdown.affiliate++;
      }

      if ((isBlocked || isCleaned) && !countedElements.has(el)) {
        countedElements.add(el);
        newlyBlocked++;
      }

      if (items.length < 100) {
        let host = '';
        const parsed = safeParseUrl(urlAttr);
        if (parsed) host = parsed.hostname;
        items.push({
          url: urlAttr,
          cleanUrl: cleanAttr,
          hostname: host,
          threatType: threatAttr,
          mode: modeAttr || (isBlocked ? 'hard_disable' : isCleaned ? 'clean_strip' : 'highlight_only'),
          rule: ruleAttr
        });
      }
    });

    return {
      count: detectedElements.size,
      blockedCount,
      cleanedCount,
      highlightCount,
      silentCleanedCount: silentCleanedElements.size,
      newlyBlocked,
      breakdown,
      items,
      enabled: settings.enabled,
      isWhitelisted: isCurrentPageWhitelisted(),
      mode: settings.mode || 'hard_disable'
    };
  }

  const TARGET_SELECTOR = 'a[href], area[href], form[action], [data-href], [data-url], [data-link], [data-redirect], [data-target-url], [onclick*="window.open"], [onclick*="location"]';

  function scanRootNode(root) {
    if (!root) return;
    if (root.matches && root.matches(TARGET_SELECTOR)) {
      processElement(root);
    }
    if (root.querySelectorAll) {
      const children = root.querySelectorAll(TARGET_SELECTOR);
      for (let i = 0; i < children.length; i++) {
        processElement(children[i]);
      }
    }
  }

  function scanPage() {
    if (!isActive()) {
      restoreAll();
      return;
    }

    if (typeof document === 'undefined') return;

    const elements = document.querySelectorAll(TARGET_SELECTOR);
    for (let i = 0; i < elements.length; i++) {
      processElement(elements[i]);
    }

    sendBadgeUpdate();
  }

  function scheduleScan(fullScan = true) {
    if (fullScan) pendingFullScan = true;

    if (debounceTimer) {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(debounceTimer);
      else clearTimeout(debounceTimer);
    }

    const run = () => {
      debounceTimer = null;
      if (!isActive()) {
        pendingFullScan = false;
        pendingScanNodes.clear();
        restoreAll();
        return;
      }

      if (pendingFullScan || pendingScanNodes.size > 50) {
        pendingFullScan = false;
        pendingScanNodes.clear();
        scanPage();
      } else {
        const nodes = Array.from(pendingScanNodes);
        pendingScanNodes.clear();
        nodes.forEach(node => {
          if (!node.isConnected) return;
          scanRootNode(node);
        });
        sendBadgeUpdate();
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      debounceTimer = requestAnimationFrame(run);
    } else {
      debounceTimer = setTimeout(run, 30);
    }
  }

  function sendBadgeUpdate(forcedCount = null) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        const payload = forcedCount === 0
          ? {
              type: 'UPDATE_BADGE',
              count: 0,
              mode: settings.mode || 'hard_disable',
              newlyBlocked: 0,
              blockedCount: 0,
              cleanedCount: 0,
              highlightCount: 0,
              silentCleanedCount: 0,
              breakdown: { affiliate: 0, phishing: 0, adware: 0, gambling: 0, clickbait: 0, telemetry: 0 },
              items: []
            }
          : {
              type: 'UPDATE_BADGE',
              ...buildPageStatsPayload()
            };

        chrome.runtime.sendMessage(payload, () => {
          if (chrome.runtime && chrome.runtime.lastError) {}
        });
      }
    } catch (e) {}
  }

  function notifyAllowOnceNavigation(urlStr) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'ALLOW_ONCE_NAVIGATION', url: urlStr }, () => {
          if (chrome.runtime && chrome.runtime.lastError) {}
        });
      }
    } catch (e) {}
  }

  function safeWindowOpen(urlStr, allowOnce = false) {
    const parsed = safeParseUrl(urlStr);
    if (!parsed) return false;
    if (allowOnce) {
      notifyAllowOnceNavigation(parsed.href);
    }
    if (typeof window !== 'undefined' && window.open) {
      window.open(parsed.href, '_blank', 'noopener,noreferrer');
      return true;
    }
    return false;
  }

  /**
   * Detect and halt <meta http-equiv="refresh"> cloaker bridge pages
   */
  function inspectMetaRefreshBridge() {
    if (typeof document === 'undefined' || !isActive()) return null;
    if (settings.navigationGuardEnabled === false || settings.mode === 'highlight_only') return null;

    const metas = document.querySelectorAll ? document.querySelectorAll('meta') : [];
    for (let i = 0; i < metas.length; i++) {
      const m = metas[i];
      const eq = m.getAttribute && (m.getAttribute('http-equiv') || '');
      if (eq.toLowerCase().trim() !== 'refresh') continue;
      const content = (m.getAttribute('content') || '').trim();
      const match = content.match(/^\s*\d*\s*;\s*url\s*=\s*['"]?([^'">\s]+)['"]?/i);
      if (!match || !match[1]) continue;

      const parsedDest = safeParseUrl(match[1]);
      if (!parsedDest) continue;

      const detection = detectAffiliate(parsedDest, null);
      if (!detection || !detection.isAffiliate || detection.isTelemetryOnly) continue;

      if (settings.mode === 'clean_strip' && detection.cleanUrl && !detection.isPureRedirect) {
        if (typeof window !== 'undefined' && window.location && window.location.replace) {
          window.location.replace(detection.cleanUrl);
        }
        return detection;
      }

      if (typeof window !== 'undefined' && typeof window.stop === 'function') {
        try { window.stop(); } catch (e) {}
      }
      renderBridgeInterstitial(parsedDest.href, detection);
      return detection;
    }
    return null;
  }

  function renderBridgeInterstitial(targetUrl, detection) {
    if (typeof document === 'undefined') return;
    if (document.getElementById('aag-bridge-interstitial')) return;

    const container = document.createElement('div');
    container.id = 'aag-bridge-interstitial';

    const card = document.createElement('div');
    card.className = 'aag-bridge-card';

    const badge = document.createElement('span');
    badge.className = `aag-tooltip-status-tag ${detection.badgeType || 'blocked'}`;
    badge.textContent = (detection.badgeLabel || '[BLOCKED]').replace(/^\[|\]$/g, '');

    const heading = document.createElement('h2');
    heading.className = 'aag-bridge-title';
    heading.textContent = tr('bridgeTitle', null, '🛡️ Anti-Affiliate Guard stopped a cloaked redirect');

    const desc = document.createElement('p');
    desc.className = 'aag-bridge-desc';
    desc.textContent = tr('bridgeDesc', { rule: detection.matchedRule }, `This page tried to automatically redirect you (${detection.matchedRule}).`);

    const urlBox = document.createElement('div');
    urlBox.className = 'aag-tooltip-url';
    urlBox.textContent = targetUrl;

    const actions = document.createElement('div');
    actions.className = 'aag-bridge-actions';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'aag-override-btn aag-btn-secondary';
    backBtn.textContent = tr('btnGoBack', null, 'Go Back');
    backBtn.addEventListener('click', () => {
      if (typeof window !== 'undefined' && window.history && window.history.length > 1) {
        window.history.back();
      } else if (typeof window !== 'undefined' && window.close) {
        window.close();
      }
    });
    actions.appendChild(backBtn);

    const cleanTarget = detection.cleanUrl || detection.extractedDestination;
    const isDangerous = Engine.DANGEROUS_THREATS.has(detection.threatType);
    if (cleanTarget && !isDangerous) {
      const cleanBtn = document.createElement('button');
      cleanBtn.type = 'button';
      cleanBtn.className = 'aag-override-btn aag-btn-clean';
      cleanBtn.textContent = tr('btnOpenCleanDest', null, 'Open Clean Destination');
      cleanBtn.addEventListener('click', () => {
        safeWindowOpen(cleanTarget, false);
      });
      actions.appendChild(cleanBtn);
    }

    const proceedBtn = document.createElement('button');
    proceedBtn.type = 'button';
    proceedBtn.className = isDangerous ? 'aag-override-btn aag-btn-danger' : 'aag-override-btn';
    proceedBtn.textContent = isDangerous
      ? tr('btnProceedRisky', null, 'Proceed Anyway (Risky)')
      : tr('btnProceedAnyway', null, 'Proceed Anyway');
    proceedBtn.addEventListener('click', () => {
      notifyAllowOnceNavigation(targetUrl);
      container.remove();
      if (typeof window !== 'undefined' && window.location) {
        window.location.assign(targetUrl);
      }
    });
    actions.appendChild(proceedBtn);

    card.appendChild(badge);
    card.appendChild(heading);
    card.appendChild(desc);
    card.appendChild(urlBox);
    card.appendChild(actions);
    container.appendChild(card);

    const host = document.body || document.documentElement;
    if (host) host.appendChild(container);
  }

  function setupTooltip() {
    if (typeof document === 'undefined') return;

    if (document.getElementById('aag-global-tooltip')) {
      tooltipEl = document.getElementById('aag-global-tooltip');
      return;
    }

    tooltipEl = document.createElement('div');
    tooltipEl.id = 'aag-global-tooltip';
    tooltipEl.setAttribute('role', 'tooltip');

    tooltipEl.addEventListener('mouseenter', () => {
      if (tooltipHideTimer) {
        clearTimeout(tooltipHideTimer);
        tooltipHideTimer = null;
      }
    });

    tooltipEl.addEventListener('mouseleave', () => {
      hideTooltip();
    });

    const targetBody = document.body || document.documentElement;
    if (targetBody) targetBody.appendChild(tooltipEl);
  }

  function createTooltipRow(labelText, valueText, valueClass) {
    const row = document.createElement('div');
    row.className = 'aag-tooltip-row';

    const label = document.createElement('span');
    label.className = 'aag-tooltip-label';
    label.textContent = labelText;

    const val = document.createElement('span');
    val.className = valueClass;
    val.textContent = valueText;
    if (valueClass.includes('aag-tooltip-url')) {
      val.setAttribute('title', valueText);
    }

    row.appendChild(label);
    row.appendChild(val);
    return row;
  }

  function showTooltip(target) {
    if (!tooltipEl) setupTooltip();
    if (!tooltipEl || !target) return;

    if (!target.hasAttribute || !target.hasAttribute('data-aag-mode')) {
      return;
    }
    if (target.getAttribute('data-aag-mode') === 'silent_clean') {
      return;
    }

    if (tooltipHideTimer) {
      clearTimeout(tooltipHideTimer);
      tooltipHideTimer = null;
    }

    activeTooltipTarget = target;

    const mode = target.getAttribute('data-aag-mode');
    const threatType = target.getAttribute('data-aag-threat') || 'affiliate';
    const originalUrl =
      target.getAttribute('data-blocked-href') ||
      target.getAttribute('data-cleaned-href') ||
      target.getAttribute('data-aag-raw-href') ||
      target.getAttribute('data-original-href') ||
      target.getAttribute('href') || '';
    const cleanUrl = target.getAttribute('data-aag-clean-url') || '';
    const rule = target.getAttribute('data-aag-rule') || tr('tooltipDefaultRule', null, 'Affiliate link detected');

    let statusTagClass = 'blocked';
    let statusLabel = tr('tooltipStatusBlocked', null, 'BLOCKED');

    if (threatType === 'phishing') {
      statusTagClass = 'phishing';
      statusLabel = tr('tooltipStatusPhishing', null, 'PHISHING');
    } else if (threatType === 'adware') {
      statusTagClass = 'adware';
      statusLabel = tr('tooltipStatusAdware', null, 'ADWARE');
    } else if (threatType === 'gambling') {
      statusTagClass = 'gambling';
      statusLabel = tr('tooltipStatusGambling', null, 'BETTING SPAM');
    } else if (threatType === 'clickbait') {
      statusTagClass = 'clickbait';
      statusLabel = tr('tooltipStatusClickbait', null, 'CLICKBAIT TRAP');
    } else if (mode === 'clean_strip') {
      statusTagClass = threatType === 'telemetry' ? 'telemetry' : 'cleaned';
      statusLabel = threatType === 'telemetry'
        ? tr('tooltipStatusTelemetry', null, 'TRACKER CLEANED')
        : tr('tooltipStatusCleaned', null, 'CLEANED');
    } else if (mode === 'highlight_only') {
      statusTagClass = 'highlight';
      statusLabel = tr('tooltipStatusHighlighted', null, 'HIGHLIGHTED');
    }

    tooltipEl.textContent = '';

    const header = document.createElement('div');
    header.className = 'aag-tooltip-header';

    const title = document.createElement('span');
    title.className = 'aag-tooltip-title';
    title.textContent = '🛡️ Anti-Affiliate Guard';

    const statusTag = document.createElement('span');
    statusTag.className = `aag-tooltip-status-tag ${statusTagClass}`;
    statusTag.textContent = statusLabel;

    header.appendChild(title);
    header.appendChild(statusTag);
    tooltipEl.appendChild(header);

    const content = document.createElement('div');
    content.className = 'aag-tooltip-content';
    content.appendChild(createTooltipRow(tr('tooltipUrlLabel', null, 'Destination URL:'), originalUrl, 'aag-tooltip-url'));
    if (cleanUrl && cleanUrl !== originalUrl) {
      content.appendChild(createTooltipRow(tr('tooltipCleanLabel', null, 'Clean Destination:'), cleanUrl, 'aag-tooltip-url aag-tooltip-url-clean'));
    }
    content.appendChild(createTooltipRow(tr('tooltipRuleLabel', null, 'Triggered Rule:'), rule, 'aag-tooltip-reason'));
    tooltipEl.appendChild(content);

    const isDangerousThreat = Engine.DANGEROUS_THREATS.has(threatType);
    if (mode === 'hard_disable' || cleanUrl) {
      const footer = document.createElement('div');
      footer.className = 'aag-tooltip-footer';

      const btnGroup = document.createElement('div');
      btnGroup.className = 'aag-tooltip-actions';

      if (cleanUrl && !isDangerousThreat && mode === 'hard_disable') {
        const openCleanBtn = document.createElement('button');
        openCleanBtn.type = 'button';
        openCleanBtn.className = 'aag-override-btn aag-btn-clean';
        openCleanBtn.id = 'aag-tooltip-open-clean-btn';
        openCleanBtn.textContent = tr('tooltipOpenClean', null, 'Open Clean');
        openCleanBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          safeWindowOpen(cleanUrl, false);
          hideTooltip(true);
        });
        btnGroup.appendChild(openCleanBtn);
      }

      if (mode === 'hard_disable') {
        const overrideBtn = document.createElement('button');
        overrideBtn.type = 'button';
        overrideBtn.className = isDangerousThreat
          ? 'aag-override-btn aag-btn-danger'
          : 'aag-override-btn';
        overrideBtn.id = 'aag-tooltip-override-btn';
        overrideBtn.textContent = isDangerousThreat
          ? tr('tooltipOpenAnywayRisky', null, 'Open anyway (Risky)')
          : tr('tooltipOpenAnyway', null, 'Open anyway');
        overrideBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          safeWindowOpen(originalUrl, true);
          hideTooltip(true);
        });
        btnGroup.appendChild(overrideBtn);
      }

      if (cleanUrl && typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'aag-override-btn aag-btn-secondary';
        copyBtn.textContent = tr('tooltipCopyClean', null, 'Copy Clean');
        copyBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          navigator.clipboard.writeText(cleanUrl).then(() => {
            copyBtn.textContent = tr('tooltipCopied', null, 'Copied!');
            setTimeout(() => { copyBtn.textContent = tr('tooltipCopyClean', null, 'Copy Clean'); }, 1200);
          }).catch(() => {});
        });
        btnGroup.appendChild(copyBtn);
      }

      footer.appendChild(btnGroup);

      if (mode === 'hard_disable') {
        const hint = document.createElement('span');
        hint.className = 'aag-shortcut-hint';
        hint.textContent = tr('tooltipShortcutHint', null, 'Alt + Click bypasses');
        footer.appendChild(hint);
      }

      tooltipEl.appendChild(footer);
    }

    if (target.getBoundingClientRect) {
      const rect = target.getBoundingClientRect();
      const vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1280;
      const vh = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 800;

      const measuredRect = tooltipEl.getBoundingClientRect ? tooltipEl.getBoundingClientRect() : null;
      const tipWidth = (measuredRect && measuredRect.width > 0) ? measuredRect.width : 360;
      const tipHeight = (measuredRect && measuredRect.height > 0) ? measuredRect.height : 180;

      let left = rect.left;
      let top = rect.bottom + 6;

      if (left + tipWidth > vw - 12) {
        left = Math.max(12, vw - tipWidth - 12);
      }
      if (top + tipHeight > vh - 12) {
        const aboveTop = rect.top - tipHeight - 6;
        top = aboveTop >= 8 ? aboveTop : Math.max(8, vh - tipHeight - 12);
      }

      tooltipEl.style.left = `${Math.max(8, left)}px`;
      tooltipEl.style.top = `${Math.max(8, top)}px`;
    }

    tooltipEl.classList.add('aag-tooltip-visible');
  }

  function hideTooltip(immediate = false) {
    if (!tooltipEl) return;
    if (tooltipHideTimer) {
      clearTimeout(tooltipHideTimer);
      tooltipHideTimer = null;
    }
    if (immediate) {
      tooltipEl.classList.remove('aag-tooltip-visible');
      activeTooltipTarget = null;
      return;
    }
    tooltipHideTimer = setTimeout(() => {
      if (tooltipEl) {
        tooltipEl.classList.remove('aag-tooltip-visible');
      }
      activeTooltipTarget = null;
    }, 180);
  }

  function resolveBlockedElement(eventTarget) {
    const resolved = resolveTargetElement(eventTarget);
    if (!resolved) return null;
    if (resolved.classList && resolved.classList.contains('aag-blocked')) return resolved;
    if (resolved.hasAttribute && resolved.hasAttribute('data-blocked-href')) return resolved;
    return null;
  }

  function ensureLiveProcessedBeforeClick(eventTarget) {
    if (!eventTarget || !eventTarget.closest) return;
    const candidate = eventTarget.closest(TARGET_SELECTOR);
    if (candidate) {
      processElement(candidate);
    }
  }

  function setupEventListeners() {
    if (typeof document === 'undefined') return;

    const captureClickHandler = (e) => {
      if (!isActive()) return;
      if (e.type === 'auxclick' && e.button !== 1) return;

      // Zero-delay re-evaluation in case SPA mutated href right before click
      ensureLiveProcessedBeforeClick(e.target);

      const actualElement = resolveBlockedElement(e.target);
      if (!actualElement) return;

      const originalHref = actualElement.getAttribute
        ? actualElement.getAttribute('data-blocked-href')
        : null;

      if (e.altKey) {
        if (originalHref) {
          e.preventDefault();
          e.stopImmediatePropagation();
          safeWindowOpen(originalHref, true);
        }
        return;
      }

      e.preventDefault();
      e.stopImmediatePropagation();
      showTooltip(actualElement);
    };

    document.addEventListener('click', captureClickHandler, true);
    document.addEventListener('auxclick', captureClickHandler, true);

    // Block form submissions pointing to affiliate/clickbait/threat endpoints
    document.addEventListener('submit', (e) => {
      if (!isActive()) return;
      ensureLiveProcessedBeforeClick(e.target);
      const blockedForm = resolveBlockedElement(e.target);
      if (blockedForm) {
        e.preventDefault();
        e.stopImmediatePropagation();
        showTooltip(blockedForm);
      }
    }, true);

    // Handle cleaned non-anchor elements (like cleaned <button onclick> or [data-url])
    document.addEventListener('click', (e) => {
      if (!isActive()) return;
      const cleanedEl = resolveTargetElement(e.target);
      if (!cleanedEl || !cleanedEl.classList || !cleanedEl.classList.contains('aag-cleaned')) return;
      if (cleanedEl.tagName === 'A' || cleanedEl.tagName === 'AREA' || cleanedEl.tagName === 'FORM') return;
      const source = cleanedEl.getAttribute('data-aag-source');
      const cleanUrl = cleanedEl.getAttribute('data-aag-clean-url');
      if (source === 'onclick' && cleanUrl) {
        e.preventDefault();
        e.stopImmediatePropagation();
        safeWindowOpen(cleanUrl, false);
      }
    }, true);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        hideTooltip(true);
        return;
      }
      if (e.key !== 'Enter' || !isActive()) return;
      ensureLiveProcessedBeforeClick(e.target);
      const actualElement = resolveBlockedElement(e.target);
      if (!actualElement) return;

      const originalHref = actualElement.getAttribute ? actualElement.getAttribute('data-blocked-href') : null;
      e.preventDefault();
      e.stopImmediatePropagation();

      if (e.altKey && originalHref) {
        safeWindowOpen(originalHref, true);
      } else {
        showTooltip(actualElement);
      }
    }, true);

    document.addEventListener('mouseover', (e) => {
      if (!isActive()) return;
      const actualLink = resolveTargetElement(e.target);
      if (actualLink) {
        showTooltip(actualLink);
      }
    }, true);

    document.addEventListener('mouseout', (e) => {
      const fromLink = resolveTargetElement(e.target);
      if (!fromLink) return;

      const related = e.relatedTarget;
      if (related) {
        if (tooltipEl && (related === tooltipEl || (tooltipEl.contains && tooltipEl.contains(related)))) {
          return;
        }
        const toLink = resolveTargetElement(related);
        if (toLink === fromLink) {
          return;
        }
      }
      hideTooltip();
    }, true);

    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', () => {
        if (activeTooltipTarget) hideTooltip(true);
      }, { passive: true, capture: true });

      window.addEventListener('popstate', () => scheduleScan(true));
      window.addEventListener('hashchange', () => scheduleScan(true));

      window.addEventListener('aag-test-whitelist-toggle', (e) => {
        const whitelisted = e.detail && e.detail.whitelisted;
        if (whitelisted) {
          restoreAll();
        } else {
          restoreAll(true);
          scanPage();
        }
      });
    }
  }

  function isSelfAttributedMutation(target, attrName) {
    if (!target || !target.hasAttribute || !target.hasAttribute('data-aag-processed')) {
      return false;
    }
    const mode = target.getAttribute('data-aag-mode');
    const source = target.getAttribute('data-aag-source');

    if (mode === 'hard_disable') {
      if (attrName === source && target.getAttribute(attrName) === 'javascript:void(0)') return true;
      if (attrName === 'onclick' && source === 'onclick' && !target.hasAttribute('onclick') && target.hasAttribute('data-original-onclick')) return true;
    } else if (mode === 'clean_strip' || mode === 'silent_clean') {
      const cleanUrl = target.getAttribute('data-aag-clean-url');
      if (attrName === source && cleanUrl && target.getAttribute(attrName) === cleanUrl) return true;
      if (attrName === 'onclick' && source === 'onclick' && !target.hasAttribute('onclick') && target.hasAttribute('data-original-onclick')) return true;
    } else if (mode === 'highlight_only') {
      const rawHref = target.getAttribute('data-aag-raw-href');
      if (attrName === source && rawHref && target.getAttribute(attrName) === rawHref) return true;
    }
    return false;
  }

  function setupMutationObserver() {
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;

    if (mutationObserver) {
      mutationObserver.disconnect();
    }

    mutationObserver = new MutationObserver((mutations) => {
      if (!isActive()) return;

      let hasRelevantMutation = false;
      for (const mutation of mutations) {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
          if (isInsideEditableContext(mutation.target)) {
            continue;
          }
          for (let i = 0; i < mutation.addedNodes.length; i++) {
            const node = mutation.addedNodes[i];
            if (node.nodeType === 1) {
              if (node.id === 'aag-global-tooltip' || node.id === 'aag-bridge-interstitial' || (node.classList && node.classList.contains('aag-badge'))) {
                continue;
              }
              if (isInsideEditableContext(node)) {
                continue;
              }
              pendingScanNodes.add(node);
              hasRelevantMutation = true;
            }
          }
        } else if (mutation.type === 'attributes') {
          const target = mutation.target;
          if (target && target.nodeType === 1) {
            if (isInsideEditableContext(target)) {
              continue;
            }
            if (target.id === 'aag-global-tooltip' || target.id === 'aag-bridge-interstitial' || (target.classList && target.classList.contains('aag-badge'))) {
              continue;
            }
            if (isSelfAttributedMutation(target, mutation.attributeName)) {
              continue;
            }
            if ((mutation.attributeName === 'href' || mutation.attributeName === 'action') && target.getAttribute(mutation.attributeName) === 'javascript:void(0)') {
              continue;
            }

            processedElements.delete(target);
            countedElements.delete(target);
            detectedElements.delete(target);
            silentCleanedElements.delete(target);
            if (target.classList) {
              target.classList.remove('aag-blocked', 'aag-cleaned', 'aag-highlight', 'aag-media-link');
            }
            removeBadge(target);
            if (target.removeAttribute) {
              target.removeAttribute('data-blocked-href');
              target.removeAttribute('data-cleaned-href');
              target.removeAttribute('data-original-href');
              target.removeAttribute('data-aag-raw-href');
              target.removeAttribute('data-aag-rule');
              target.removeAttribute('data-aag-mode');
              target.removeAttribute('data-aag-threat');
              target.removeAttribute('data-aag-clean-url');
              target.removeAttribute('data-aag-processed');
              target.removeAttribute('data-original-ping');
            }
            pendingScanNodes.add(target);
            hasRelevantMutation = true;
          }
        }
      }

      if (hasRelevantMutation) {
        scheduleScan(false);
      }
    });

    const targetNode = document.body || document.documentElement;
    if (targetNode) {
      mutationObserver.observe(targetNode, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['href', 'action', 'data-href', 'data-url', 'data-link', 'data-redirect', 'data-target-url', 'onclick', 'rel']
      });
    }
  }

  function handleSettingsRefresh() {
    compileRules();
    if (!isActive()) {
      restoreAll();
    } else {
      restoreAll(true);
      scanPage();
    }
  }

  function setupMessageAndStorageListeners() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;

        let settingsChanged = false;
        const keys = [
          'enabled', 'language', 'mode', 'heuristicEnabled', 'clickbaitGuardEnabled', 'navigationGuardEnabled',
          'fbclidEnabled', 'telemetryEnabled', 'unwrapRedirectors', 'showBadges', 'silentTelemetry',
          'whitelist', 'customDomains', 'customParams'
        ];

        for (const key of keys) {
          if (changes[key]) {
            settings[key] = changes[key].newValue;
            settingsChanged = true;
          }
        }

        if (settingsChanged) {
          handleSettingsRefresh();
        }
      });
    }

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (!message || !message.type) return false;

        switch (message.type) {
          case 'GET_PAGE_STATS': {
            sendResponse(buildPageStatsPayload());
            return true;
          }

          case 'SETTINGS_UPDATED': {
            initRulesAndSettings().then(() => {
              handleSettingsRefresh();
              sendResponse({ success: true, ...buildPageStatsPayload() });
            });
            return true;
          }

          case 'WHITELIST_TOGGLED': {
            initRulesAndSettings().then(() => {
              handleSettingsRefresh();
              sendResponse({ success: true, ...buildPageStatsPayload() });
            });
            return true;
          }

          case 'GLOBAL_STATE_TOGGLED': {
            if (typeof message.enabled === 'boolean') {
              settings.enabled = message.enabled;
            }
            handleSettingsRefresh();
            sendResponse({ success: true, ...buildPageStatsPayload() });
            return true;
          }

          case 'RESCAN_PAGE': {
            clearProcessedCache();
            scanPage();
            sendResponse({ success: true, ...buildPageStatsPayload() });
            return true;
          }
        }

        return false;
      });
    }
  }

  async function init() {
    await initRulesAndSettings();
    setupTooltip();
    setupEventListeners();
    setupMessageAndStorageListeners();
    setupMutationObserver();

    if (isActive()) {
      inspectMetaRefreshBridge();
      scanPage();
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  if (typeof window !== 'undefined') {
    window.__AAG_DETECTOR__ = {
      detectAffiliate,
      processElement,
      scanPage,
      restoreAll,
      inspectMetaRefreshBridge,
      safeParseUrl,
      unwrapRedirectUrl,
      isFirstPartyNavigation,
      resolveTargetElement,
      showTooltip,
      hideTooltip,
      buildPageStatsPayload,
      getSettings: () => ({ ...settings }),
      setSettings: (newSettings) => {
        Object.assign(settings, newSettings);
        compileRules();
        if (!isActive()) {
          restoreAll();
        } else {
          restoreAll(true);
          scanPage();
        }
      },
      getDefaultRules: () => defaultRules,
      getDetectedCount: () => {
        pruneDetachedElements();
        return detectedElements.size;
      },
      isCurrentPageWhitelisted
    };
  }
})();
