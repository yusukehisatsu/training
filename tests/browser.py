"""Run against a temporary docs-only HTTP server and a fresh Chromium profile."""
import hashlib
import os
import subprocess
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

cdn = "https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"
marked = subprocess.check_output(["curl", "-fsS", "--retry", "2", "--max-time", "30", cdn])
assert hashlib.sha256(marked).hexdigest() == "15fabce5b65898b32b03f5ed25e9f891a729ad4c0d6d877110a7744aa847a894"

with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory="docs")) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 390, "height": 844}, timezone_id="UTC")
    page.set_default_timeout(4000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route(cdn, lambda route: route.fulfill(body=marked, content_type="application/javascript"))
    page.clock.install(time="2026-01-04T14:58:00Z")
    page.clock.pause_at("2026-01-04T14:59:59Z")
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    expect(page.locator("details.warmup")).to_have_count(3)
    boxes = page.locator("input.interactive")
    expect(boxes).to_have_count(Path("docs/content/menu/gym.md").read_text().count("- [ ] "))
    note = page.locator(".checklist-note").first
    expect(note.locator("blockquote")).to_be_hidden()
    assert boxes.first.bounding_box()["y"] < page.locator("#bottomNav").bounding_box()["y"]
    note.locator("summary").evaluate("el => el.click()")
    expect(note.locator("blockquote")).to_contain_text("漸進ルール")
    expect(note.locator("blockquote")).to_be_visible()
    note.locator("summary").evaluate("el => el.click()")
    boxes.first.evaluate("el => el.click()")
    expect(page.locator(".week-progress__text strong")).not_to_have_text("0%")
    page.reload()
    expect(boxes.first).to_be_checked()
    page.clock.fast_forward(1001)
    expect(boxes.first).not_to_be_checked()
    assert page.evaluate("localStorage.gymWeekStart") == "2026-01-05"
    # Simulate a suspended tab whose timer has not yet run.
    page.clock.set_system_time("2026-01-11T15:00:01Z")
    boxes.nth(1).evaluate("el => el.click()")
    page.reload()
    expect(boxes.nth(1)).to_be_checked()
    assert page.evaluate("localStorage.gymWeekStart") == "2026-01-12"
    page.clock.resume()

    def visit(name):
        page.locator(f'#bottomNav [data-section="{name}"]').click()
        expect(page).to_have_url(base + "#/" + name)
        expect(page.locator("#content h1")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name

    base = page.url
    for failed in (False, True):
        page.evaluate("""() => {
          markdownCache.delete('home');
          const original = window.fetch;
          window.fetch = (url, options) => {
            if (!url.endsWith('/home.md')) return original(url, options);
            window.fetch = original;
            return new Promise(resolve => window.finish = status =>
              resolve(new Response('# delayed', {status})));
          };
          window.pending = navigate('home', {push:true});
        }""")
        visit("issues" if not failed else "stretch")
        url = page.url
        title = page.title()
        page.evaluate("status => {finish(status); return pending}", 503 if failed else 200)
        assert page.url == url and page.title() == title
        expect(page.locator(".error")).to_have_count(0)
    for name in ("home", "lifestyle", "golf"):
        visit(name)
    expect(page.locator("details.raw pre")).to_have_count(len(Path("tests/public-raw.txt").read_text().splitlines()))
    guide = page.locator(".golf-guide")
    expect(guide.locator(":scope > ul > li")).to_have_count(3)
    panel = guide.locator(".golf-panel:visible")
    for club, cue in [("ドライバー", "両肘"), ("アイアン", "拳1個半"), ("アプローチ", "芝を滑らせ")]:
        guide.get_by_role("button", name=club).click()
        expect(panel.locator(":scope > ul")).to_contain_text(cue)
        panel.locator("summary").first.click()
        expect(panel.locator("h3").first).to_be_visible()
        panel.locator("summary").first.click()
    guide.get_by_text("右に出たまま戻らない", exact=True).click()
    expect(guide.locator(".golf-note[open]")).to_contain_text("右足の前")
    guide.get_by_text("レッスン履歴", exact=True).click()
    page.locator("details.raw summary").first.click()
    expect(page.locator("details.raw pre").first).to_be_visible()
    page.go_back()
    expect(page.locator('#bottomNav [aria-current="page"]')).to_have_attribute("data-section", "lifestyle")
    visit("gym")
    expect(boxes.nth(1)).to_be_checked()
    assert not errors, errors
    browser.close()
    server.shutdown()
    print("Chromium OK")
