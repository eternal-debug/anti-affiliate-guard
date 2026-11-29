# Anti-Affiliate Guard (v1.5.0)

**Lá chắn bảo vệ liên kết 100% offline trên trình duyệt** — Tự động phát hiện và vô hiệu hóa link affiliate ẩn (Shopee, Lazada, TikTok Shop, Amazon, AccessTrade...), bẫy câu view/clickbait mạng xã hội (Facebook, Threads), trình chuyển hướng trung gian, link lừa đảo/cờ bạc và tham số theo dõi chéo trang.

*100% offline Manifest V3 browser extension for real-time affiliate link, cross-site tracker, social clickbait trap, and scam/phishing URL detection, neutralization, clean URL sanitization, and live link inspection.*

---

## Cài đặt nhanh / Quick Install

### Cách 1: Chrome Web Store
- **Sắp phát hành / Coming soon** *(Extension đang trong quá trình chuẩn bị đăng tải lên Chrome Web Store)*.

### Cách 2: Cài đặt thủ công (Load Unpacked — Chrome / Edge / Brave / Cốc Cốc)
1. Tải mã nguồn về máy (**Code → Download ZIP** và giải nén, hoặc `git clone https://github.com/eternal-debug/anti-affiliate-guard.git`).
2. Mở trình duyệt và truy cập `chrome://extensions` (hoặc `edge://extensions`).
3. Bật **Developer mode (Chế độ dành cho nhà phát triển)** ở góc trên bên phải.
4. Bấm **Load unpacked (Tải tiện ích đã giải nén)** và chọn thư mục `anti-affiliate-guard`.

---

## Tính năng nổi bật / Key Capabilities (v1.5.0)

- **Phủ sóng Affiliate Việt Nam, ĐNA & Toàn cầu (VN, SEA & Global Networks)**:
  - **Việt Nam & ĐNA**: Shopee (`shope.ee`, `shp.ee`, `s.shopee.*`, `uls_trackid`, `utm_source=an_*`), Lazada (`c.lazada.*`, `s.lazada.*`, `laz_trackid`), TikTok Shop (`vt.tiktok.com`, `vm.tiktok.com`), Tiki (`ti.ki`), AliExpress (`s.click.aliexpress.com`, `alii.pub`, `ali.ski`), AccessTrade (`go.isclix.com`, `accesstrade.vn`), Involve Asia (`invol.co`, `invl.io`, `invol.asia`, `invle.co`), Ecomobi (`go.ecomobi.*`), MasOffer, Adpia, Dinos, Permate, Rentracks (`rentracks.com.vn`), HyperLead.
  - **Toàn cầu**: Amazon Associates (`amzn.to`, `amzn.eu`, `amzn.asia`, `tag=`, `linkCode`), ShareASale (`shareasale.com`, `shrsl.com`), CJ Affiliate (`cj.com`, `cjlinks.com`, `emjcd.com`, `dpbolvw.net`, ...), Awin (`awin1.com`, `awin.com`, `tidd.ly`), Rakuten (`linksynergy.com`), Impact (`impact.com`, `pxf.io`, `sjv.io`, `7eer.net`, `evyy.net`), Partnerize (`prf.hn`), PartnerStack (`pstrk.net`, `red.partnerstack.com`), Skimlinks / Sovrn / VigLink, LTK (`liketk.it`, `liketoknow.it`, `ltk.app`, `rstyle.me`), ShopMy, Howl (`howl.me`, `shop-links.co`), Admitad, Tradedoubler, Webgains, FlexOffers, Pepperjam, AvantLink, Digistore24, Travelpayouts (`tp.media`, `tp.st`), cùng các tham số ngữ cảnh (`Booking.com`, `Agoda`, `Klook`, `Trip.com`, `eBay`).
- **Chặn bẫy Clickbait & Link ẩn trên Facebook / Threads**:
  - Chặn các tên miền bẫy câu view/cloaking phổ biến và nhận diện cấu trúc thẻ ảnh giả mạo video nhạy cảm/không tiêu đề trên Facebook (`data-ad-rendering-role="image"` đi kèm `data-ad-rendering-role="title"` rỗng), gắn nhãn `[BẪY CÂU VIEW]` / `[CLICKBAIT TRAP]`, đồng thời bắt link rút gọn kết hợp nội dung câu view.
  - **Bảo vệ chuyển hướng trung gian (Bridge & Redirect Guard)**: Chặn trang chuyển hướng `<meta http-equiv="refresh">` và chuỗi HTTP 302 (`chrome.tabs.onUpdated`) bằng trang cảnh báo cục bộ (`popup/blocked.html`) kèm tùy chọn **Mở Đích Sạch** hoặc **Sao chép URL sạch**.
  - **Lá chắn ClickFix / Fake CAPTCHA (`early-guard.js`)**: Cảnh báo ngay nếu trang web giả mạo xác minh người dùng cố ghi lệnh nguy hiểm vào clipboard.
- **Dọn sạch mã theo dõi ngầm (Silent Telemetry Stripping)**: Tự động gỡ `fbclid`, `gclid`, `gbraid`, `wbraid`, `ttclid`, `msclkid`, `twclid`, `li_fat_id`, `epik`, `rdt_cid`, `igsh`, `igshid`, `srsltid`, `gad_source`, `mkt_tok`, `_hsenc`, `si` (YouTube/Spotify) và thuộc tính `<a ping>` mà không làm rối giao diện.
- **Giữ nguyên hệ sinh thái chính chủ & Bóc lớp chuyển hướng ngoài**: Không chặn nhầm điều hướng nội bộ (Meta/Facebook, Google/YouTube, Microsoft, Apple, X) nhưng vẫn bóc tách các link chuyển hướng ra ngoài (`l.facebook.com`, `youtube.com/redirect`, `google.com/url`) để kiểm tra đích thực.
- **3 chế độ linh hoạt + Song ngữ (Mặc định Tiếng Việt / English)**:
  - **Chặn cứng (Hard Disable — Mặc định)**, **Chỉ làm sạch (Clean & Strip)**, **Chỉ đánh dấu (Highlight Only)**, hỗ trợ Dark/Light mode, Whitelist theo trang, Custom Rules và Export/Import JSON.
- **100% Offline & Minh bạch mã nguồn**:
  - Không gửi URL, không tracking, không gọi API ngoài, không dùng `web_accessible_resources` (chống fingerprinting). Xem chi tiết tại [PRIVACY_POLICY.md](PRIVACY_POLICY.md).

---

## Development, Testing & Packaging

1. **Unit & Integration Tests**:
   ```bash
   node test/run-tests.js
   ```
2. **Real Unpacked Extension E2E Tests (Headless Chromium/Edge)**:
   ```bash
   node test/e2e-browser.js
   ```
3. **Build Production Store ZIP** (`dist/anti-affiliate-guard-v1.5.0.zip`):
   ```bash
   node scripts/package.js
   ```

See [PRIVACY_POLICY.md](PRIVACY_POLICY.md), [STORE_LISTING.md](STORE_LISTING.md), and [LICENSE](LICENSE) for privacy disclosures, Chrome Web Store submission notes, and licensing terms.

---

## Ủng hộ phát triển / Buy Me a Coffee

Tất cả tính năng của **Anti-Affiliate Guard** đều miễn phí 100%, không quảng cáo, không khóa tính năng. Nếu tiện ích giúp bạn lướt web sạch và an toàn hơn, bạn có thể mở mục **Ủng hộ** ngay trong popup của extension (VietQR) hoặc góp ý, chia sẻ và đánh giá sao cho repo nhé!
