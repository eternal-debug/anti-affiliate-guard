/**
 * Anti-Affiliate Guard - Shared Internationalization (i18n) Module
 * Pure, DOM-free localization dictionary & helpers for Vietnamese (default) and English.
 * Shared across Service Worker, Content Script, URL Engine, Popup, and Blocked Interstitial.
 */

((root) => {
  'use strict';

  if (root.__AAG_I18N__) return;

  const DEFAULT_LANGUAGE = 'vi';
  const SUPPORTED_LANGUAGES = ['vi', 'en'];

  const MESSAGES = {
    vi: {
      appTitle: 'Anti-Affiliate Guard',
      statusActive: 'Đang bảo vệ',
      statusPaused: 'Đã tạm dừng bảo vệ',
      openDashboardTitle: 'Mở Bảng điều khiển đầy đủ trong tab mới',
      openDashboardAria: 'Mở Bảng điều khiển đầy đủ',
      headerCoffeeTitle: 'Ủng hộ ly cà phê (VietQR)',
      headerCoffeeAria: 'Mở mã QR ủng hộ ly cà phê',
      headerCoffeeBtn: 'Ủng hộ',
      themeToggleTitle: 'Chuyển giao diện Sáng / Tối',
      themeToggleAria: 'Chuyển giao diện Sáng / Tối',
      masterToggleTitle: 'Bật/Tắt bảo vệ toàn cục',
      langGroupAria: 'Chọn ngôn ngữ',
      popupNavAria: 'Điều hướng chế độ Popup',
      navOverview: 'Tổng quan',
      navShields: 'Lá chắn',
      navRules: 'Quy tắc',
      inactiveBanner: 'Bảo vệ đang tạm dừng. Các link tiếp thị và theo dõi sẽ không bị chặn.',
      currentSiteLabel: 'Trang đang xem',
      detecting: 'đang kiểm tra...',
      siteSystemPage: 'Trang trình duyệt / Hệ thống',
      siteStatusProtected: 'Đang bảo vệ',
      siteStatusWhitelisted: 'Ngoại lệ',
      siteStatusExempt: 'Miễn trừ',
      siteActionPause: 'Tạm dừng trên trang này',
      siteActionResume: 'Bật lại trên trang này',
      siteActionNa: 'Không áp dụng',

      statPageTitle: 'Phát hiện trên trang',
      statPageSubDefault: 'Kiểm tra tự động',
      statPageSystem: 'Trang hệ thống / nội bộ',
      statPageNone: 'Trang sạch, không thấy link ẩn',
      statPageActive: 'Đang bảo vệ trang này',
      statPageUnavailable: 'Không lấy được trạng thái',
      statPageMode: 'Chế độ: {mode}',
      statPageSilentStripped: '{count} đã dọn ngầm',
      pillBlocked: '{count} đã chặn',
      pillCleaned: '{count} đã lọc',
      pillThreats: '{count} nguy hiểm',
      pillTrackers: '{count} theo dõi',
      statLifetimeTitle: 'Tổng số đã chặn',
      statLifetimeSub: 'Tính trên tất cả các tab',

      sectionOperatingMode: 'Chế độ hoạt động',
      modeHardName: 'Chặn hẳn',
      modeHardShort: 'Chặn hẳn',
      modeDefaultBadge: 'Mặc định',
      modeHardDesc: 'Khóa hẳn link tiếp thị để tránh bấm nhầm. Rê chuột vào để xem trước link gốc.',
      modeCleanName: 'Làm sạch link',
      modeCleanShort: 'Làm sạch',
      modeCleanDesc: 'Gỡ bỏ mã theo dõi nhưng vẫn cho phép mở link bình thường.',
      modeHighlightName: 'Chỉ đánh dấu',
      modeHighlightShort: 'Đánh dấu',
      modeHighlightDesc: 'Chỉ tô viền đánh dấu để bạn tự nhận biết, không chặn link.',

      shieldGroupSocialTitle: 'Bảo vệ khi lướt mạng xã hội',
      shieldGroupPrivacyTitle: 'Riêng tư & Hiển thị',

      overviewCoffeeTitle: 'Thấy tiện ích hữu ích?',
      overviewCoffeeSubtitle: 'Mời tác giả 1 ly cà phê qua VietQR',
      overviewCoffeeBtn: '☕ Ủng hộ',

      toggleHeuristicTitle: 'Phát hiện bài PR & link gắn ẩn',
      toggleHeuristicDesc: 'Tự nhận biết bài tài trợ và các cụm từ kêu gọi mua hàng nhận hoa hồng',
      toggleClickbaitTitle: 'Chặn ảnh giả & bẫy câu view',
      toggleClickbaitDesc: 'Chặn thẻ video giả, bài viết mồi nhử và link cầu nối ẩn trên mạng xã hội',
      toggleNavGuardTitle: 'Chặn tự động chuyển trang ẩn',
      toggleNavGuardDesc: 'Ngăn trang web tự ý nhảy sang link quảng cáo hoặc trang lừa đảo',
      toggleFbclidTitle: 'Xóa dấu vết theo dõi Facebook',
      toggleFbclidDesc: 'Tự động gỡ bỏ mã theo dõi lượt bấm của Facebook khỏi mọi đường link',
      toggleTelemetryTitle: 'Xóa mã theo dõi quảng cáo',
      toggleTelemetryDesc: 'Tự động dọn sạch mã theo dõi Google, TikTok, Instagram mà không làm hỏng link',
      toggleUnwrapTitle: 'Soi link bọc nhiều lớp',
      toggleUnwrapDesc: 'Kiểm tra link thật giấu bên trong link chuyển tiếp của Facebook, YouTube, Google',
      toggleBadgesTitle: 'Hiện nhãn nhỏ cạnh link',
      toggleBadgesDesc: 'Hiển thị nhãn gọn bên cạnh các đường link đã được xử lý',
      toggleSilentTitle: 'Dọn dẹp âm thầm không hiện nhãn',
      toggleSilentDesc: 'Xóa ngầm mã theo dõi ở nền, giữ giao diện feed gọn sạch không rối mắt',

      tabsAria: 'Kiểm tra và Quy tắc',
      tabLinks: 'Link',
      tabDomains: 'Tên miền',
      tabParams: 'Tham số',
      tabWhitelist: 'Ngoại lệ',
      tabBackup: 'Sao lưu',

      inspectorTip: 'Kiểm tra trực tiếp các liên kết bị chặn/lọc trên trang hiện tại.',
      btnRescan: 'Quét lại',
      inspectorSearchPlaceholder: 'Lọc theo tên miền, URL hoặc quy tắc...',
      filterAll: 'Tất cả',
      filterBlocked: 'Đã chặn',
      filterCleaned: 'Đã lọc',
      filterThreats: 'Đe dọa',
      filterTrackers: 'Theo dõi',
      emptyNoHost: 'Mở một trang web bất kỳ để kiểm tra các liên kết tiếp thị và trình theo dõi.',
      emptyCleanTitle: 'Trang này hoàn toàn sạch!',
      emptyNoLinks: 'Chưa phát hiện link affiliate, trình theo dõi hay bẫy clickbait nào.',
      emptyNoFilterMatch: 'Không có liên kết nào khớp với bộ lọc hiện tại.',
      btnOpenCleanShort: 'Mở',
      btnOpenCleanTitle: 'Mở URL sạch trong tab mới',
      btnCopyCleanShort: 'Chép',
      btnCopyCleanTitle: 'Sao chép URL sạch',

      domainPlaceholder: 'vd: aff.partner.io hoặc *customaff.com',
      btnAddDomain: 'Thêm miền',
      domainTipHtml: 'Hỗ trợ tên miền chính xác, tên miền phụ và ký tự đại diện như <code>*customaff.com</code>.',
      emptyDomainsHtml: 'Chưa có tên miền tùy chỉnh nào.<br>Thêm bên trên để chặn các liên kết chuyển hướng mục tiêu.',
      removeDomainTitle: 'Xóa tên miền',

      paramPlaceholder: 'vd: aff_partner, ref_*, utm_source=*promo*',
      btnAddParam: 'Thêm tham số',
      paramTipHtml: 'Hỗ trợ khóa chính xác, tiền tố (<code>ref_*</code>) và mẫu giá trị (<code>utm_source=*promo*</code>).',
      emptyParamsHtml: 'Chưa có tham số tùy chỉnh nào.<br>Thêm tên tham số để tự động loại bỏ chuỗi theo dõi.',
      removeParamTitle: 'Xóa tham số',

      whitelistPlaceholder: 'vd: trusted-shop.com',
      btnAddWhitelist: 'Thêm trang',
      whitelistTip: 'Các trang trong danh sách này được miễn trừ hoàn toàn khỏi việc phát hiện và chặn liên kết tiếp thị.',
      emptyWhitelistHtml: 'Chưa có trang web ngoại lệ.<br>Mọi trang web sẽ đều được kiểm tra liên kết.',
      removeWhitelistTitle: 'Xóa trang khỏi danh sách ngoại lệ',

      exportTitle: 'Xuất cài đặt',
      exportDesc: 'Lưu chế độ hiện tại, quy tắc tùy chỉnh và danh sách ngoại lệ thành tệp JSON.',
      btnExportJson: 'Xuất JSON',
      importTitle: 'Nhập cài đặt',
      importDesc: 'Khôi phục cài đặt và quy tắc từ tệp JSON đã xuất trước đó.',
      btnImportJson: 'Nhập JSON',
      resetTitle: 'Đặt lại tất cả quy tắc',
      resetDesc: 'Xóa toàn bộ tên miền, tham số tùy chỉnh và khôi phục về thiết lập mặc định.',
      btnReset: 'Đặt lại',
      btnResetConfirm: 'Xác nhận đặt lại?',
      privacyPill: 'Xử lý 100% cục bộ',
      ruleCoverageDefault: 'Bộ quy tắc toàn cầu & ĐNA đang hoạt động',
      ruleCoverageDynamic: '{domains} tên miền & {params} quy tắc tham số đang bật',
      privacyDesc: 'Mọi phân tích URL đều diễn ra cục bộ trên trình duyệt của bạn. Không thu thập hay gửi lịch sử duyệt web, liên kết hay dữ liệu đo từ xa.',

      coffeeTitle: 'Ủng hộ ly cà phê',
      coffeeQrZoomTitle: 'Nhấn để phóng to mã QR',
      coffeeQrZoomAria: 'Phóng to mã VietQR Techcombank',
      coffeeQrZoomHint: 'Nhấn để phóng to',
      coffeePitch: 'Thấy Anti-Affiliate Guard hữu ích? Quét mã VietQR hoặc chuyển khoản Techcombank để ủng hộ duy trì và cập nhật bộ lọc miễn phí.',
      coffeeBankLabel: 'Ngân hàng',
      coffeeAccountNameLabel: 'Chủ tài khoản',
      coffeeAccountNumberLabel: 'Số tài khoản',
      btnCopy: 'Sao chép',
      btnCopied: 'Đã chép!',
      copyAccountTitle: 'Sao chép số tài khoản',
      coffeeModalTitle: 'Ủng hộ ly cà phê — VietQR',
      coffeeModalCloseAria: 'Đóng xem trước QR',
      coffeeDisclaimer: 'Ủng hộ tự nguyện trực tiếp cho nhà phát triển độc lập (không liên kết với Google). Mọi tính năng đều miễn phí 100%.',

      footerResetStats: 'Đặt lại thống kê',
      footerResetStatsTitle: 'Đặt lại bộ đếm tổng số đã chặn',
      footerResetStatsConfirm: 'Nhấn lại để xác nhận',

      toastRescanned: 'Đã quét lại trang',
      toastProtectionEnabled: 'Đã bật bảo vệ',
      toastProtectionPaused: 'Đã tạm dừng bảo vệ',
      toastSiteResumed: 'Đã bật lại bảo vệ trên {host}',
      toastSitePaused: 'Đã tạm dừng trên {host}',
      toastModeSwitched: 'Đã đổi chế độ: {mode}',
      toastHeuristicOn: 'Đã bật nhận diện ngữ cảnh',
      toastHeuristicOff: 'Đã tắt nhận diện ngữ cảnh',
      toastClickbaitOn: 'Đã bật chặn clickbait mạng xã hội',
      toastClickbaitOff: 'Đã tắt chặn clickbait mạng xã hội',
      toastNavGuardOn: 'Đã bật chặn chuỗi chuyển hướng',
      toastNavGuardOff: 'Đã tắt chặn chuỗi chuyển hướng',
      toastFbclidOn: 'Đã bật xóa mã fbclid',
      toastFbclidOff: 'Đã tắt xóa mã fbclid',
      toastTelemetryOn: 'Đã bật xóa mã theo dõi',
      toastTelemetryOff: 'Đã tắt xóa mã theo dõi',
      toastUnwrapOn: 'Đã bật giải mã link chuyển tiếp',
      toastUnwrapOff: 'Đã tắt giải mã link chuyển tiếp',
      toastBadgesOn: 'Đã hiện nhãn trên liên kết',
      toastBadgesOff: 'Đã ẩn nhãn trên liên kết',
      toastSilentOn: 'Đã bật làm sạch theo dõi ngầm',
      toastSilentOff: 'Đã bật nhãn cho link theo dõi',
      toastSaveError: 'Lỗi khi lưu cài đặt',
      toastInvalidDomain: 'Nhập tên miền hợp lệ (vd: aff.site.com)',
      toastDuplicateDomain: 'Tên miền đã có trong danh sách',
      toastAddedDomain: 'Đã thêm tên miền: {domain}',
      toastInvalidParam: 'Nhập khóa hoặc mẫu tham số hợp lệ',
      toastDuplicateParam: 'Tham số đã tồn tại',
      toastAddedParam: 'Đã thêm tham số: {param}',
      toastInvalidWhitelist: 'Nhập tên miền hợp lệ (không chứa dấu *)',
      toastDuplicateWhitelist: 'Trang đã có trong danh sách ngoại lệ',
      toastAddedWhitelist: 'Đã thêm ngoại lệ: {site}',
      toastCleanCopied: 'Đã sao chép URL sạch!',
      toastCopyFailed: 'Sao chép thất bại',
      toastClipboardUnavailable: 'Bộ nhớ tạm không khả dụng',
      toastAccountCopied: 'Đã sao chép số tài khoản!',
      toastRemovedDomain: 'Đã xóa tên miền: {value}',
      toastRemovedParam: 'Đã xóa tham số: {value}',
      toastRemovedWhitelist: 'Đã xóa ngoại lệ: {value}',
      toastResetDefaults: 'Đã khôi phục quy tắc mặc định',
      toastResetStats: 'Đã đặt lại bộ đếm thống kê',
      toastExportSuccess: 'Đã xuất cài đặt thành công!',
      toastImportTooLarge: 'Nhập thất bại: Tệp vượt quá giới hạn 1 MB',
      toastImportSuccess: 'Đã nhập cài đặt thành công!',
      toastImportFailed: 'Nhập JSON thất bại: Định dạng tệp không hợp lệ',
      toastLanguageSwitched: 'Đã chuyển sang Tiếng Việt',

      inspectorBadgePhishing: 'Lừa đảo',
      inspectorBadgeAdware: 'Quảng cáo',
      inspectorBadgeGambling: 'Cờ bạc',
      inspectorBadgeClickbait: 'Câu view',
      inspectorBadgeTelemetry: 'Theo dõi',
      inspectorBadgeCleaned: 'Đã lọc',
      inspectorBadgeHighlight: 'Đánh dấu',
      inspectorBadgeBlocked: 'Đã chặn',

      badgeAffiliateBlocked: 'Đã chặn link QC',
      badgePhishingBlocked: 'Cảnh báo lừa đảo',
      badgeAdwareBlocked: 'Link vượt quảng cáo',
      badgeBettingSpam: 'Spam cờ bạc',
      badgeClickbaitTrap: 'Bẫy câu view',
      badgeNoTracker: 'Đã xóa theo dõi',
      badgeCleaned: 'Đã làm sạch',
      badgeHighlightPhishing: 'Lừa đảo',
      badgeHighlightAdware: 'Quảng cáo',
      badgeHighlightGambling: 'Cờ bạc',
      badgeHighlightClickbait: 'Câu view',
      badgeHighlightAff: 'Link QC',

      tooltipStatusBlocked: 'ĐÃ CHẶN',
      tooltipStatusPhishing: 'LỪA ĐẢO',
      tooltipStatusAdware: 'QUẢNG CÁO',
      tooltipStatusGambling: 'CỜ BẠC',
      tooltipStatusClickbait: 'BẪY CLICKBAIT',
      tooltipStatusTelemetry: 'ĐÃ XÓA THEO DÕI',
      tooltipStatusCleaned: 'ĐÃ LÀM SẠCH',
      tooltipStatusHighlighted: 'ĐÃ ĐÁNH DẤU',
      tooltipUrlLabel: 'URL Đích:',
      tooltipCleanLabel: 'URL Sạch:',
      tooltipRuleLabel: 'Quy tắc kích hoạt:',
      tooltipDefaultRule: 'Phát hiện liên kết tiếp thị',
      tooltipOpenClean: 'Mở Link Sạch',
      tooltipOpenAnyway: 'Vẫn mở',
      tooltipOpenAnywayRisky: 'Vẫn mở (Rủi ro)',
      tooltipCopyClean: 'Chép Link Sạch',
      tooltipCopied: 'Đã chép!',
      tooltipShortcutHint: 'Alt + Click để mở nhanh',

      bridgeTitle: '🛡️ Anti-Affiliate Guard đã chặn một chuyển hướng ẩn',
      bridgeDesc: 'Trang này cố tự động chuyển hướng bạn ({rule}).',
      btnGoBack: 'Quay lại',
      btnOpenCleanDest: 'Mở Đích Sạch',
      btnCopyCleanUrl: 'Sao chép URL sạch',
      btnCopiedCleanUrl: 'Đã sao chép!',
      btnProceedAnyway: 'Vẫn tiếp tục',
      btnProceedRisky: 'Vẫn tiếp tục (Rủi ro)',

      blockedPageTitle: 'Chuyển hướng bị chặn — Anti-Affiliate Guard',
      blockedHeading: 'Chuyển hướng bị chặn bởi Anti-Affiliate Guard',
      blockedSummary: 'Một liên kết mồi nhử, trình chuyển hướng tiếp thị liên kết hoặc chuỗi URL không an toàn đã bị ngăn chặn trước khi hoàn tất.',
      blockedLabelDest: 'Đích đến bị chặn',
      blockedLabelClean: 'URL sạch đã lọc',
      blockedTechSummary: 'Chi tiết kỹ thuật & Quy tắc kích hoạt',
      blockedLabelRule: 'Quy tắc kích hoạt',
      unknownUrl: '(URL không xác định)',
      defaultMatchedRule: 'Khớp quy tắc bảo vệ',

      menuToggleSiteDefault: 'Bật/Tắt Anti-Affiliate Guard trên trang này',
      menuResumeSite: 'Tiếp tục bảo vệ trang này ({host})',
      menuPauseSite: 'Tạm dừng trên trang này ({host})',
      menuToggleSiteNa: 'Bật/Tắt trên trang này (Không khả dụng)',
      menuPauseGlobal: 'Tạm dừng Anti-Affiliate Guard',
      menuResumeGlobal: 'Tiếp tục Anti-Affiliate Guard',
      menuOpenDashboard: 'Mở Bảng điều khiển',

      rulePhishing: 'Liên kết lừa đảo / giả mạo bảo mật ({pat})',
      rulePunycode: 'Tên miền IDN Homograph / Punycode giả mạo ({host})',
      ruleAbusedHostingPhishing: 'Trang giả mạo trên nền tảng lưu trữ miễn phí ({domain}: {token})',
      ruleAdware: 'Trình chuyển hướng quảng cáo / spam ({domain})',
      ruleGambling: 'Spam cờ bạc / cá cược ({pattern})',
      ruleClickbaitDomain: 'Bẫy clickbait / cầu nối ẩn danh ({domain})',
      ruleClickbaitPattern: 'Mẫu tên miền giả mạo / clickbait ({pat})',
      ruleAffiliateDomain: 'Tên miền tiếp thị liên kết ({domain})',
      ruleDomainPattern: 'Mẫu tên miền tiếp thị ({pat})',
      ruleTelemetryStripped: 'Đã xóa mã theo dõi chéo trang ({params})',
      ruleQueryParam: 'Tham số theo dõi tiếp thị ({params})',
      ruleRedirected: 'Chuyển tiếp ({host}) -> {nested}',
      ruleSocialEmptyTitle: 'Thẻ clickbait mạng xã hội (tiêu đề xem trước rỗng trên {host})',
      ruleFakeMediaCard: 'Thẻ ảnh giả / clickbait tiêu đề rỗng ({host})',
      ruleDisposableCloaker: 'Link rút gọn cầu nối ẩn danh ({path})',
      ruleClickbaitHook: 'Từ khóa câu kéo ("{bait}") + {tag}',
      ruleSocialApkMalware: 'Cảnh báo tệp APK giả mạo ngoài Google Play ({host})',
      ruleSocialGithubZipMalware: 'Cảnh báo tệp ZIP giả mạo Infostealer/SmartLoader ({host}, từ khóa: "{kw}")',
      ruleHeuristicRel: 'Thuộc tính ngữ cảnh (rel="sponsored")',
      ruleHeuristicKeyword: 'Từ khóa ngữ cảnh ("{kw}")',
      ruleAnchorTextDomain: 'Tên miền ẩn trong nội dung ({domain})',

      clickfixBadge: 'CẢNH BÁO TẤN CÔNG CLICKFIX',
      clickfixTitle: 'Tuyệt đối KHÔNG dán vào Win + R hoặc Terminal!',
      clickfixDesc: 'Trang web này có dấu hiệu giả mạo CAPTCHA / xác minh người dùng (ClickFix) và vừa cố đưa một câu lệnh hệ thống nguy hiểm vào bộ nhớ tạm (clipboard) của bạn. Tuyệt đối không dán lệnh này vào hộp thoại Win + R (Run) hoặc Terminal / PowerShell.',
      clickfixClipboardCleared: 'Lá chắn đã tự động xóa nội dung nguy hiểm khỏi bộ nhớ tạm của bạn.',
      clickfixDetectedLabel: 'Mẫu lệnh nguy hiểm đã bị chặn:',
      clickfixAdvice: 'Hãy đóng trang web này ngay và không làm theo hướng dẫn yêu cầu nhấn Windows + R, Ctrl + V, Enter.',
      clickfixBtnLeave: 'Rời khỏi trang này',
      clickfixBtnDismiss: 'Tôi đã hiểu, đóng cảnh báo'
    },

    en: {
      appTitle: 'Anti-Affiliate Guard',
      statusActive: 'Active Protection',
      statusPaused: 'Protection Paused',
      openDashboardTitle: 'Open Full Dashboard in New Tab',
      openDashboardAria: 'Open Full Dashboard',
      headerCoffeeTitle: 'Buy Me a Coffee (VietQR)',
      headerCoffeeAria: 'Open Buy Me a Coffee QR',
      headerCoffeeBtn: 'Donate',
      themeToggleTitle: 'Toggle Light / Dark Theme',
      themeToggleAria: 'Toggle Light / Dark Theme',
      masterToggleTitle: 'Toggle Global Protection',
      langGroupAria: 'Select Language',
      popupNavAria: 'Popup View Navigation',
      navOverview: 'Overview',
      navShields: 'Shields',
      navRules: 'Rules',
      inactiveBanner: 'Shield paused globally. Affiliate links are not intercepted.',
      currentSiteLabel: 'CURRENT SITE',
      detecting: 'detecting...',
      siteSystemPage: 'Browser / System Page',
      siteStatusProtected: 'Protected',
      siteStatusWhitelisted: 'Whitelisted',
      siteStatusExempt: 'Exempt',
      siteActionPause: 'Pause on this site',
      siteActionResume: 'Resume protection',
      siteActionNa: 'Not Applicable',

      statPageTitle: 'Detected This Page',
      statPageSubDefault: 'Real-time inspection',
      statPageSystem: 'System / internal page',
      statPageNone: 'No affiliate links found',
      statPageActive: 'Active on this page',
      statPageUnavailable: 'Status unavailable',
      statPageMode: 'Mode: {mode}',
      statPageSilentStripped: '{count} silently stripped',
      pillBlocked: '{count} blocked',
      pillCleaned: '{count} cleaned',
      pillThreats: '{count} threats',
      pillTrackers: '{count} trackers',
      statLifetimeTitle: 'Lifetime Neutralized',
      statLifetimeSub: 'Blocked & cleaned across tabs',

      sectionOperatingMode: 'Operating Mode',
      modeHardName: 'Hard Disable',
      modeHardShort: 'Block All',
      modeDefaultBadge: 'Default',
      modeHardDesc: 'Block & disable affiliate links completely. Hover to preview destination.',
      modeCleanName: 'Clean & Strip',
      modeCleanShort: 'Clean URL',
      modeCleanDesc: 'Strip tracking parameters, keep link clickable. Redirects stay blocked.',
      modeHighlightName: 'Highlight Only',
      modeHighlightShort: 'Highlight',
      modeHighlightDesc: 'Passive audit: visually mark affiliate links with orange border & badge without blocking.',

      shieldGroupSocialTitle: 'Social & Scam Shields',
      shieldGroupPrivacyTitle: 'Privacy & Display',

      overviewCoffeeTitle: 'Find this extension helpful?',
      overviewCoffeeSubtitle: 'Buy the developer a coffee via VietQR',
      overviewCoffeeBtn: '☕ Donate',

      toggleHeuristicTitle: 'Contextual & Heuristic Detection',
      toggleHeuristicDesc: 'Detect rel="sponsored", paid disclosures, and commission keywords (EN & VN)',
      toggleClickbaitTitle: 'Block Social Clickbait & Fake Previews',
      toggleClickbaitDesc: 'Catch fake video/warning cards, empty link titles, and cloaked bridges on social feeds',
      toggleNavGuardTitle: 'Guard Redirect Chains (302 / Meta Refresh)',
      toggleNavGuardDesc: 'Intercept post-click HTTP 302 and meta-refresh hops to affiliate or scam URLs',
      toggleFbclidTitle: 'Strip Facebook Tracking (fbclid)',
      toggleFbclidDesc: 'Automatically sanitize Meta / Facebook click identifiers from all URLs',
      toggleTelemetryTitle: 'Strip Ad & Click Trackers',
      toggleTelemetryDesc: 'Auto-clean gclid, ttclid, msclkid, igshid & share IDs without blocking',
      toggleUnwrapTitle: 'Unwrap Outbound Redirectors',
      toggleUnwrapDesc: 'Inspect nested links inside l.facebook.com, youtube.com/redirect, google.com/url',
      toggleBadgesTitle: 'Show Inline Link Badges',
      toggleBadgesDesc: 'Display compact [BLOCKED] / [NO TRACKER] pills beside detected links',
      toggleSilentTitle: 'Silent Tracker Cleaning',
      toggleSilentDesc: 'Strip fbclid/gclid quietly in background without badges or cluttering affiliate counts',

      tabsAria: 'Inspector and Rules',
      tabLinks: 'Links',
      tabDomains: 'Domains',
      tabParams: 'Params',
      tabWhitelist: 'Whitelist',
      tabBackup: 'Backup',

      inspectorTip: 'Live audit of links intercepted on the active page.',
      btnRescan: 'Rescan',
      inspectorSearchPlaceholder: 'Filter by domain, URL, or rule...',
      filterAll: 'All',
      filterBlocked: 'Blocked',
      filterCleaned: 'Cleaned',
      filterThreats: 'Threats',
      filterTrackers: 'Trackers',
      emptyNoHost: 'Open any webpage to inspect detected affiliate links and trackers.',
      emptyCleanTitle: 'This page is completely clean!',
      emptyNoLinks: 'No affiliate links, trackers, or clickbait traps detected on this page.',
      emptyNoFilterMatch: 'No links match your current filter.',
      btnOpenCleanShort: 'Open',
      btnOpenCleanTitle: 'Open Clean URL in New Tab',
      btnCopyCleanShort: 'Copy',
      btnCopyCleanTitle: 'Copy Clean URL',

      domainPlaceholder: 'e.g. aff.partner.io or *customaff.com',
      btnAddDomain: 'Add Domain',
      domainTipHtml: 'Supports exact domains, subdomains, and wildcards like <code>*customaff.com</code>.',
      emptyDomainsHtml: 'No custom domains added yet.<br>Add one above to intercept targeted redirect links.',
      removeDomainTitle: 'Remove domain',

      paramPlaceholder: 'e.g. aff_partner, ref_*, utm_source=*promo*',
      btnAddParam: 'Add Param',
      paramTipHtml: 'Supports exact keys, prefix wildcards (<code>ref_*</code>), and value patterns (<code>utm_source=*promo*</code>).',
      emptyParamsHtml: 'No custom parameters added yet.<br>Add parameter keys to sanitize tracking strings.',
      removeParamTitle: 'Remove parameter',

      whitelistPlaceholder: 'e.g. trusted-shop.com',
      btnAddWhitelist: 'Add Site',
      whitelistTip: 'Sites listed here are completely exempted from affiliate link detection and blocking.',
      emptyWhitelistHtml: 'No sites whitelisted.<br>All websites will undergo link inspection.',
      removeWhitelistTitle: 'Remove site from whitelist',

      exportTitle: 'Export Settings',
      exportDesc: 'Save your current modes, custom rules, and whitelist as a JSON file.',
      btnExportJson: 'Export JSON',
      importTitle: 'Import Settings',
      importDesc: 'Restore settings and rules from a previously exported JSON file.',
      btnImportJson: 'Import JSON',
      resetTitle: 'Reset All Rules',
      resetDesc: 'Clear custom domains, custom parameters, and reset to default presets.',
      btnReset: 'Reset',
      btnResetConfirm: 'Confirm Reset?',
      privacyPill: '100% Local Processing',
      ruleCoverageDefault: 'Built-in global & SEA ruleset active',
      ruleCoverageDynamic: '{domains} domains & {params} param rules active',
      privacyDesc: 'All URL inspection happens locally in your browser. No browsing history, links, or telemetry are ever transmitted.',

      coffeeTitle: 'Buy Me a Coffee',
      coffeeQrZoomTitle: 'Click to enlarge QR code',
      coffeeQrZoomAria: 'Enlarge Techcombank VietQR code',
      coffeeQrZoomHint: 'Click to enlarge',
      coffeePitch: 'Enjoying Anti-Affiliate Guard? Scan the VietQR code or transfer via Techcombank to support free updates & ruleset maintenance.',
      coffeeBankLabel: 'Bank',
      coffeeAccountNameLabel: 'Account Name',
      coffeeAccountNumberLabel: 'Account Number',
      btnCopy: 'Copy',
      btnCopied: 'Copied!',
      copyAccountTitle: 'Copy account number',
      coffeeModalTitle: 'Buy Me a Coffee — VietQR',
      coffeeModalCloseAria: 'Close QR preview',
      coffeeDisclaimer: 'Voluntary donation directly to the independent developer (not affiliated with Google). All features are 100% free.',

      footerResetStats: 'Reset Stats',
      footerResetStatsTitle: 'Reset lifetime neutralized counter',
      footerResetStatsConfirm: 'Click again to confirm',

      toastRescanned: 'Page rescanned',
      toastProtectionEnabled: 'Protection enabled',
      toastProtectionPaused: 'Protection paused',
      toastSiteResumed: 'Resumed protection on {host}',
      toastSitePaused: 'Paused on {host}',
      toastModeSwitched: 'Mode switched: {mode}',
      toastHeuristicOn: 'Heuristic detection active',
      toastHeuristicOff: 'Heuristic detection off',
      toastClickbaitOn: 'Social clickbait guard active',
      toastClickbaitOff: 'Social clickbait guard off',
      toastNavGuardOn: 'Redirect chain guard active',
      toastNavGuardOff: 'Redirect chain guard off',
      toastFbclidOn: 'fbclid stripping active',
      toastFbclidOff: 'fbclid stripping off',
      toastTelemetryOn: 'Tracker stripping active',
      toastTelemetryOff: 'Tracker stripping off',
      toastUnwrapOn: 'Redirector unwrapping active',
      toastUnwrapOff: 'Redirector unwrapping off',
      toastBadgesOn: 'Inline badges shown',
      toastBadgesOff: 'Inline badges hidden',
      toastSilentOn: 'Silent tracker cleaning on',
      toastSilentOff: 'Tracker badges enabled',
      toastSaveError: 'Error saving settings',
      toastInvalidDomain: 'Enter a valid domain (e.g. aff.site.com)',
      toastDuplicateDomain: 'Domain already in list',
      toastAddedDomain: 'Added domain: {domain}',
      toastInvalidParam: 'Enter a valid parameter key or pattern',
      toastDuplicateParam: 'Parameter already exists',
      toastAddedParam: 'Added param: {param}',
      toastInvalidWhitelist: 'Enter a valid hostname (no wildcards)',
      toastDuplicateWhitelist: 'Site already whitelisted',
      toastAddedWhitelist: 'Whitelisted: {site}',
      toastCleanCopied: 'Clean URL copied!',
      toastCopyFailed: 'Clipboard copy failed',
      toastClipboardUnavailable: 'Clipboard unavailable',
      toastAccountCopied: 'Account number copied!',
      toastRemovedDomain: 'Removed domain: {value}',
      toastRemovedParam: 'Removed param: {value}',
      toastRemovedWhitelist: 'Removed whitelist: {value}',
      toastResetDefaults: 'Settings restored to defaults',
      toastResetStats: 'Lifetime stats reset',
      toastExportSuccess: 'Settings exported successfully!',
      toastImportTooLarge: 'Import failed: File exceeds 1 MB limit',
      toastImportSuccess: 'Settings imported successfully!',
      toastImportFailed: 'Failed to import JSON: Invalid file format',
      toastLanguageSwitched: 'Switched to English',

      inspectorBadgePhishing: 'Phishing',
      inspectorBadgeAdware: 'Adware',
      inspectorBadgeGambling: 'Betting',
      inspectorBadgeClickbait: 'Clickbait',
      inspectorBadgeTelemetry: 'Tracker',
      inspectorBadgeCleaned: 'Cleaned',
      inspectorBadgeHighlight: 'Highlight',
      inspectorBadgeBlocked: 'Blocked',

      badgeAffiliateBlocked: 'Affiliate blocked',
      badgePhishingBlocked: 'Phishing blocked',
      badgeAdwareBlocked: 'Adware blocked',
      badgeBettingSpam: 'Betting spam',
      badgeClickbaitTrap: 'Clickbait trap',
      badgeNoTracker: 'Tracker removed',
      badgeCleaned: 'Cleaned',
      badgeHighlightPhishing: 'Phishing',
      badgeHighlightAdware: 'Adware',
      badgeHighlightGambling: 'Betting',
      badgeHighlightClickbait: 'Clickbait',
      badgeHighlightAff: 'Affiliate',

      tooltipStatusBlocked: 'BLOCKED',
      tooltipStatusPhishing: 'PHISHING',
      tooltipStatusAdware: 'ADWARE',
      tooltipStatusGambling: 'BETTING SPAM',
      tooltipStatusClickbait: 'CLICKBAIT TRAP',
      tooltipStatusTelemetry: 'TRACKER CLEANED',
      tooltipStatusCleaned: 'CLEANED',
      tooltipStatusHighlighted: 'HIGHLIGHTED',
      tooltipUrlLabel: 'Destination URL:',
      tooltipCleanLabel: 'Clean Destination:',
      tooltipRuleLabel: 'Triggered Rule:',
      tooltipDefaultRule: 'Affiliate link detected',
      tooltipOpenClean: 'Open Clean',
      tooltipOpenAnyway: 'Open anyway',
      tooltipOpenAnywayRisky: 'Open anyway (Risky)',
      tooltipCopyClean: 'Copy Clean',
      tooltipCopied: 'Copied!',
      tooltipShortcutHint: 'Alt + Click bypasses',

      bridgeTitle: '🛡️ Anti-Affiliate Guard stopped a cloaked redirect',
      bridgeDesc: 'This page tried to automatically redirect you ({rule}).',
      btnGoBack: 'Go Back',
      btnOpenCleanDest: 'Open Clean Destination',
      btnCopyCleanUrl: 'Copy Clean URL',
      btnCopiedCleanUrl: 'Copied!',
      btnProceedAnyway: 'Proceed Anyway',
      btnProceedRisky: 'Proceed Anyway (Risky)',

      blockedPageTitle: 'Redirect Blocked — Anti-Affiliate Guard',
      blockedHeading: 'Redirect Intercepted by Anti-Affiliate Guard',
      blockedSummary: 'An external clickbait, affiliate redirector, or unsafe URL chain was stopped before completing.',
      blockedLabelDest: 'Intercepted Destination',
      blockedLabelClean: 'Sanitized Clean URL',
      blockedTechSummary: 'Technical Details & Triggered Rule',
      blockedLabelRule: 'Triggered Rule',
      unknownUrl: '(Unknown URL)',
      defaultMatchedRule: 'Matched protection rule',

      menuToggleSiteDefault: 'Toggle Anti-Affiliate Guard on this site',
      menuResumeSite: 'Resume on this site ({host})',
      menuPauseSite: 'Pause on this site ({host})',
      menuToggleSiteNa: 'Toggle on this site (N/A on system page)',
      menuPauseGlobal: 'Pause Anti-Affiliate Guard',
      menuResumeGlobal: 'Resume Anti-Affiliate Guard',
      menuOpenDashboard: 'Open Dashboard',

      rulePhishing: 'Phishing / Fake Account Security Link ({pat})',
      rulePunycode: 'IDN Homograph / Punycode spoofing domain ({host})',
      ruleAbusedHostingPhishing: 'Phishing page on abused free hosting ({domain}: {token})',
      ruleAdware: 'Adware / Spam Redirector ({domain})',
      ruleGambling: 'Gambling / Betting Spam ({pattern})',
      ruleClickbaitDomain: 'Social Clickbait / Affiliate Cloaker ({domain})',
      ruleClickbaitPattern: 'Clickbait / Lookalike Bridge Pattern ({pat})',
      ruleAffiliateDomain: 'Affiliate Domain ({domain})',
      ruleDomainPattern: 'Domain Pattern ({pat})',
      ruleTelemetryStripped: 'Cross-Site Tracking ID ({params}) stripped',
      ruleQueryParam: 'Query Parameter ({params})',
      ruleRedirected: 'Redirected ({host}) -> {nested}',
      ruleSocialEmptyTitle: 'Social Clickbait Card (empty preview title on {host})',
      ruleFakeMediaCard: 'Fake Media / Empty-Title Clickbait Card ({host})',
      ruleDisposableCloaker: 'Disposable Cloaker Shortlink ({path})',
      ruleClickbaitHook: 'Social Clickbait Hook ("{bait}") + {tag}',
      ruleSocialApkMalware: 'Suspicious external APK download outside Google Play ({host})',
      ruleSocialGithubZipMalware: 'Suspected Infostealer/SmartLoader ZIP lure ({host}, keyword: "{kw}")',
      ruleHeuristicRel: 'Heuristic Attribute (rel="sponsored")',
      ruleHeuristicKeyword: 'Contextual Keyword ("{kw}")',
      ruleAnchorTextDomain: 'Anchor Text Domain ({domain})',

      clickfixBadge: 'CLICKFIX MALWARE ATTACK',
      clickfixTitle: 'DO NOT paste into Win + R or Terminal!',
      clickfixDesc: 'This page exhibits Fake CAPTCHA / ClickFix attack signs and just tried to copy a dangerous system command to your clipboard. Never paste this payload into Win + R (Run) or Terminal / PowerShell.',
      clickfixClipboardCleared: 'Anti-Affiliate Guard has cleared the malicious payload from your clipboard.',
      clickfixDetectedLabel: 'Intercepted malicious command:',
      clickfixAdvice: 'Leave this page immediately and do not follow instructions asking you to press Windows + R, Ctrl + V, Enter.',
      clickfixBtnLeave: 'Leave This Page',
      clickfixBtnDismiss: 'I Understand, Dismiss'
    }
  };

  function normalizeLanguage(lang) {
    return lang === 'en' ? 'en' : DEFAULT_LANGUAGE;
  }

  function t(lang, key, vars = null) {
    const locale = normalizeLanguage(lang);
    const dict = MESSAGES[locale] || MESSAGES[DEFAULT_LANGUAGE];
    let text = dict[key];
    if (text === undefined) {
      text = MESSAGES[DEFAULT_LANGUAGE][key];
    }
    if (text === undefined) {
      text = MESSAGES.en[key];
    }
    if (text === undefined) return key;

    if (vars && typeof vars === 'object') {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), () => String(v ?? ''));
      }
    }
    return text;
  }

  function applyDomTranslations(rootEl, lang) {
    if (!rootEl || !rootEl.querySelectorAll) return;
    const locale = normalizeLanguage(lang);

    rootEl.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(locale, key);
    });
    rootEl.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const key = el.getAttribute('data-i18n-html');
      if (key) el.innerHTML = t(locale, key);
    });
    rootEl.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(locale, key));
    });
    rootEl.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      if (key) el.setAttribute('title', t(locale, key));
    });
    rootEl.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria-label');
      if (key) el.setAttribute('aria-label', t(locale, key));
    });
  }

  function getBadgeLabelForThreat(lang, threatType) {
    switch (threatType) {
      case 'phishing': return t(lang, 'badgePhishingBlocked');
      case 'adware': return t(lang, 'badgeAdwareBlocked');
      case 'gambling': return t(lang, 'badgeBettingSpam');
      case 'clickbait': return t(lang, 'badgeClickbaitTrap');
      case 'telemetry': return t(lang, 'badgeNoTracker');
      default: return t(lang, 'badgeAffiliateBlocked');
    }
  }

  function getModeName(lang, modeKey) {
    switch (modeKey) {
      case 'hard_disable': return t(lang, 'modeHardName');
      case 'clean_strip': return t(lang, 'modeCleanName');
      case 'highlight_only': return t(lang, 'modeHighlightName');
      default: return modeKey;
    }
  }

  root.__AAG_I18N__ = {
    DEFAULT_LANGUAGE,
    SUPPORTED_LANGUAGES,
    MESSAGES,
    normalizeLanguage,
    t,
    applyDomTranslations,
    getBadgeLabelForThreat,
    getModeName
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
