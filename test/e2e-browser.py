#!/usr/bin/env python3
"""
Anti-Affiliate Guard - Real Headless Chromium E2E Acceptance Test
Verifies DOM, CSS, badge hover tooltip (Facebook sidebar regression),
click interception, MutationObserver dynamic SPA injection, popup UI rendering,
and zero JavaScript console errors in real headless Chromium.
"""

import functools
import http.server
import os
import re
import threading
import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SHOT_DIR = os.path.abspath(os.path.join(ROOT, ".."))


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_local_server(directory):
    handler = functools.partial(QuietHandler, directory=directory)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{port}"


def make_driver(width=1280, height=900):
    opts = Options()
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--no-proxy-server")
    opts.add_argument(f"--window-size={width},{height}")
    opts.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    return webdriver.Chrome(options=opts)


def build_inlined_html(html_rel_path):
    """Inline relative <link rel=stylesheet> and <script src=...> for restricted Chromium sandboxes."""
    html_path = os.path.join(ROOT, html_rel_path)
    base_dir = os.path.dirname(html_path)
    html = open(html_path, "r", encoding="utf-8").read()

    def repl_css(m):
        css_path = os.path.normpath(os.path.join(base_dir, m.group(1)))
        css = open(css_path, "r", encoding="utf-8").read()
        return f"<style>\n{css}\n</style>"

    def repl_js(m):
        js_path = os.path.normpath(os.path.join(base_dir, m.group(1)))
        js = open(js_path, "r", encoding="utf-8").read()
        return f"<script>\n{js}\n</script>"

    html = re.sub(r'<link\s+rel="stylesheet"\s+href="([^"]+)">', repl_css, html)
    html = re.sub(r'<script\s+src="([^"]+)"></script>', repl_js, html)
    return html


def load_page(driver, base_url, rel_path, expected_id, pre_script=None):
    """Try localhost HTTP first; fall back to CDP Page.setDocumentContent if sandbox blocks localhost."""
    if pre_script:
        driver.execute_cdp_cmd("Page.addScriptToEvaluateOnNewDocument", {"source": pre_script})
    driver.get(f"{base_url}/{rel_path}")
    time.sleep(0.4)
    if len(driver.find_elements(By.ID, expected_id)) > 0:
        return

    # Sandbox policy blocked localhost -> load via CDP on about:blank
    driver.get("about:blank")
    if pre_script:
        driver.execute_script(pre_script)
    frame_tree = driver.execute_cdp_cmd("Page.getFrameTree", {})
    frame_id = frame_tree["frameTree"]["frame"]["id"]
    inlined = build_inlined_html(rel_path)
    driver.execute_cdp_cmd("Page.setDocumentContent", {"frameId": frame_id, "html": inlined})
    time.sleep(0.4)


def assert_zero_console_errors(driver, context_name):
    logs = driver.get_log("browser")
    severe = [
        l for l in logs
        if l.get("level") == "SEVERE"
        and "favicon.ico" not in l.get("message", "")
        and "ERR_BLOCKED_BY_ADMINISTRATOR" not in l.get("message", "")
    ]
    assert not severe, f"[{context_name}] Console errors found: {severe}"


def test_content_script_e2e(base_url):
    print("\n=== E2E 1: Real Chromium Content Script, Tooltip Regression & SPA Observer ===")
    driver = make_driver(1280, 900)
    try:
        load_page(driver, base_url, "test/test-page.html", "btnRunAudit")

        # 1. Run built-in Live Self-Audit
        driver.find_element(By.ID, "btnRunAudit").click()
        time.sleep(0.2)
        audit_text = driver.find_element(By.ID, "auditOutput").text
        print(audit_text)
        assert "[FAIL]" not in audit_text, f"Live Self-Audit failed:\n{audit_text}"

        # 2a. Verify silent telemetry default: Meta AI link has fbclid stripped quietly with ZERO badge clutter
        meta_link = driver.find_element(By.ID, "fb-meta-ai-link")
        assert "fbclid=" not in meta_link.get_attribute("href")
        assert len(meta_link.find_elements(By.CSS_SELECTOR, ".aag-badge")) == 0
        print("  PASS  Silent telemetry strips fbclid cleanly with zero badge clutter by default")

        # 2b. Toggle silentTelemetry=false and verify CRITICAL REGRESSION: hovering .aag-badge resolves owning <a>
        driver.execute_script("window.__AAG_DETECTOR__.setSettings({ silentTelemetry: false });")
        time.sleep(0.2)
        meta_badge = driver.find_element(By.CSS_SELECTOR, "#fb-meta-ai-link .aag-badge")
        ActionChains(driver).move_to_element(meta_badge).perform()
        time.sleep(0.25)

        tooltip = driver.find_element(By.ID, "aag-global-tooltip")
        assert "aag-tooltip-visible" in tooltip.get_attribute("class"), "Tooltip not visible on badge hover"
        status_text = tooltip.find_element(By.CSS_SELECTOR, ".aag-tooltip-status-tag").text.strip()
        dest_url = tooltip.find_element(By.CSS_SELECTOR, ".aag-tooltip-url").text.strip()
        rule_text = tooltip.find_element(By.CSS_SELECTOR, ".aag-tooltip-reason").text.strip()

        assert status_text == "ĐÃ XÓA THEO DÕI", f"Expected ĐÃ XÓA THEO DÕI, got {status_text}"
        assert "https://www.meta.ai/" in dest_url, f"Expected Meta AI URL, got '{dest_url}'"
        assert "fbclid" in rule_text, f"Expected fbclid rule, got '{rule_text}'"
        override_btns = tooltip.find_elements(By.ID, "aag-tooltip-override-btn")
        assert len(override_btns) == 0, "Cleaned tracker link must NOT show 'Open anyway' button"
        print("  PASS  Badge hover on Facebook Meta AI shows ĐÃ XÓA THEO DÕI + full URL + clean destination")

        # Save screenshot of the fixed tooltip for visual verification
        shot_page = os.path.join(SHOT_DIR, "e2e_test_page_tooltip.png")
        driver.save_screenshot(shot_page)
        print(f"  INFO  Saved test-page screenshot: {shot_page}")

        # 3. Verify badge does not stretch full width in flex container
        badge_rect = driver.execute_script("return arguments[0].getBoundingClientRect();", meta_badge)
        link_rect = driver.execute_script(
            "return document.getElementById('fb-meta-ai-link').getBoundingClientRect();"
        )
        assert badge_rect["width"] < link_rect["width"] * 0.5, (
            f"Badge stretched too wide: {badge_rect['width']} vs link {link_rect['width']}"
        )
        print(f"  PASS  Badge stays compact in flex layout ({badge_rect['width']:.0f}px vs {link_rect['width']:.0f}px)")

        # 4. Verify dynamic SPA link injection via MutationObserver
        driver.find_element(By.ID, "btnInjectDynamic").click()
        time.sleep(0.3)
        dyn_link = driver.find_element(By.ID, "dynamic-aff-link")
        assert "aag-blocked" in dyn_link.get_attribute("class"), "Dynamic SPA link was not blocked"
        assert dyn_link.get_attribute("href") == "javascript:void(0)"
        print("  PASS  Dynamic SPA link detected and blocked via MutationObserver")

        # 5. Verify Clean & Strip mode switch
        driver.find_element(By.ID, "btnModeClean").click()
        time.sleep(0.2)
        amazon_param = driver.find_element(By.ID, "aff-param")
        assert "aag-cleaned" in amazon_param.get_attribute("class")
        assert "tag=" not in amazon_param.get_attribute("href")
        print("  PASS  Clean & Strip mode strips Amazon tag= and keeps link clickable")

        assert_zero_console_errors(driver, "test-page.html")
        print("  PASS  Zero browser console errors on test-page.html")
    finally:
        driver.quit()


def test_popup_ui_e2e(base_url):
    print("\n=== E2E 2: Real Chromium Popup UI, Filters, Custom Rules & Zero Errors ===")
    driver = make_driver(460, 820)
    mock_chrome = """
    window.__mockStorage = {
      enabled: true,
      mode: 'hard_disable',
      heuristicEnabled: true,
      fbclidEnabled: true,
      telemetryEnabled: true,
      unwrapRedirectors: true,
      showBadges: true,
      silentTelemetry: true,
      whitelist: ['trusted.example.com'],
      customDomains: ['aff.custom-partner.io'],
      customParams: ['promo_*'],
      totalBlockedCount: 128
    };
    window.chrome = {
      runtime: {
        lastError: null,
        getURL: (p) => p,
        onMessage: { addListener: () => {} },
        sendMessage: (_msg, cb) => cb && cb({ count: 0, items: [] })
      },
      storage: {
        local: {
          get: (_k, cb) => cb && cb({ ...window.__mockStorage }),
          set: (obj, cb) => { Object.assign(window.__mockStorage, obj); cb && cb(); }
        },
        onChanged: { addListener: () => {} }
      },
      tabs: {
        query: async () => [{ id: 1, url: 'https://www.facebook.com/' }],
        create: () => {},
        sendMessage: (_id, _msg, cb) => cb && cb({
          count: 3,
          mode: 'hard_disable',
          blockedCount: 2,
          cleanedCount: 1,
          highlightCount: 0,
          breakdown: { affiliate: 1, phishing: 1, adware: 0, gambling: 0, telemetry: 1 },
          items: [
            {
              url: 'https://www.meta.ai/?utm_source=facebook_bookmarks&fbclid=IwZX',
              cleanUrl: 'https://www.meta.ai/?utm_source=facebook_bookmarks',
              hostname: 'www.meta.ai',
              threatType: 'telemetry',
              mode: 'clean_strip',
              rule: 'Cross-Site Tracking ID (fbclid) stripped'
            },
            {
              url: 'https://s.shopee.vn/9f2abc',
              cleanUrl: '',
              hostname: 's.shopee.vn',
              threatType: 'affiliate',
              mode: 'hard_disable',
              rule: 'Affiliate Domain (s.shopee.vn)'
            },
            {
              url: 'https://meta-case-support.xyz/appeal',
              cleanUrl: '',
              hostname: 'meta-case-support.xyz',
              threatType: 'phishing',
              mode: 'hard_disable',
              rule: 'Phishing / Fake Account Security Link'
            }
          ]
        })
      }
    };
    """
    try:
        load_page(driver, base_url, "popup/popup.html", "siteHostname", pre_script=mock_chrome)

        assert driver.find_element(By.ID, "siteHostname").text.strip() == "www.facebook.com"
        assert driver.find_element(By.ID, "pageAffiliateCount").text.strip() == "3"
        assert driver.find_element(By.ID, "lifetimeAffiliateCount").text.strip() == "128"
        assert len(driver.find_elements(By.CSS_SELECTOR, "#pageLinksList .inspector-item")) == 3
        print("  PASS  Popup renders live stats, hostname, and 3 inspected links")

        # Test category filter pill (Threats)
        pill = driver.find_element(By.CSS_SELECTOR, '.filter-pill[data-filter="threat"]')
        driver.execute_script("arguments[0].scrollIntoView({block:'center'});", pill)
        pill.click()
        time.sleep(0.1)
        items_threat = driver.find_elements(By.CSS_SELECTOR, "#pageLinksList .inspector-item")
        assert len(items_threat) == 1 and "meta-case-support.xyz" in items_threat[0].get_attribute("textContent")
        print("  PASS  Inspector Threats filter narrows to 1 phishing link")

        # Reset filter to All and capture screenshot
        driver.find_element(By.CSS_SELECTOR, '.filter-pill[data-filter="all"]').click()
        time.sleep(0.15)
        shot_popup = os.path.join(SHOT_DIR, "e2e_popup_ui.png")
        driver.save_screenshot(shot_popup)
        print(f"  INFO  Saved popup screenshot: {shot_popup}")

        # Verify new toggles exist and update storage
        for tid in ("showBadgesToggle", "unwrapToggle", "silentTelemetryToggle"):
            el = driver.find_element(By.ID, tid)
            driver.execute_script("arguments[0].click();", el)
        time.sleep(0.1)
        state = driver.execute_script("return window.__mockStorage;")
        assert state["showBadges"] is False
        assert state["unwrapRedirectors"] is False
        assert state["silentTelemetry"] is False
        print("  PASS  New toggles (showBadges & unwrapRedirectors) persist to storage")

        assert_zero_console_errors(driver, "popup.html")
        print("  PASS  Zero browser console errors on popup.html")
    finally:
        driver.quit()


if __name__ == "__main__":
    srv, url = start_local_server(ROOT)
    try:
        test_content_script_e2e(url)
        test_popup_ui_e2e(url)
        print("\n========================================")
        print("ALL HEADLESS CHROMIUM E2E TESTS PASSED!")
        print("========================================\n")
    finally:
        srv.shutdown()
        srv.server_close()
