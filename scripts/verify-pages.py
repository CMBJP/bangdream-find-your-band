"""Exercise the staged site at its production URL without contacting GitHub."""
import json
import os
import sys
from hashlib import sha256
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from playwright.sync_api import sync_playwright

root = Path(sys.argv[1])
site = os.environ.get("SITE_URL", "https://cmbjp.github.io/bangdream-find-your-band/").rstrip("/") + "/"
files = {p.relative_to(root).as_posix(): p for p in root.rglob("*") if p.is_file()}
bands = json.loads(files["data/bands.json"].read_bytes())
questions = json.loads(files["data/questions.json"].read_bytes())
errors = []
requested = set()


def respond(route):
    # Match paths case-sensitively even when running on a Windows workstation.
    url = route.request.url
    path = unquote(urlsplit(url[len(site):]).path) or "index.html"
    if not url.startswith(site) or path not in files:
        errors.append("Unexpected resource: " + url)
        route.abort()
        return
    requested.add(path)
    mime = "text/javascript" if path.endswith(".mjs") else None
    route.fulfill(path=files[path], content_type=mime)


def new_page(browser):
    context = browser.new_context(reduced_motion="reduce", service_workers="block")
    context.route("**/*", respond)
    page = context.new_page()
    page.set_default_timeout(10000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    return page


def result(page):
    page.wait_for_selector(".winner")
    page.evaluate("Promise.all([...document.images].map(i => i.decode()))")
    # The action buttons and option selected attribute differ on a restored page.
    return page.evaluate("""() => {
      const copy = document.querySelector('.result').cloneNode(true);
      copy.querySelector('.actions').remove();
      copy.querySelector('#favorite').replaceWith(document.querySelector('#favorite').value);
      return copy.innerHTML;
    }""")


def verify_preview_image(page, slug):
    path = f"share/{slug}.jpg"
    version = sha256(files[path].read_bytes()).hexdigest()[:12]
    url = f"{site}{path}?v={version}"
    for selector in ('meta[property="og:image"]', 'meta[name="twitter:image"]'):
        assert page.locator(selector).get_attribute("content") == url
    page.evaluate("url => { const image = new Image(); image.src = url; return image.decode() }", url)


def verify(sender, visitor, band, favorite):
    # Reverse-code the band's own profile to exercise all 24 questions through the UI.
    answers = []
    for question in questions:
        axis = question["axis"]
        value = band["profile"][axis[0]][int(axis[1:])-1]
        answers.append(6-value if question["reverse"] else value)
    sender.bring_to_front()
    sender.evaluate("""answers => {
      const click = action => document.querySelector('[data-action="'+action+'"]').click();
      if (document.querySelector('[data-action=start]')) click('start');
      else { click('restart'); click('confirm-restart'); }
      for (const value of answers) {
        document.querySelector('input[name=answer][value="'+value+'"]').click();
        click('next');
      }
    }""", answers)
    sender.select_option("#favorite", favorite)
    expected = result(sender)
    sender.click("[data-action=link]")
    prefix = site + "share/" + band["id"]
    sender.wait_for_function("async prefix => (await navigator.clipboard.readText()).startsWith(prefix)",
                             arg=prefix + ".html?r=")
    link = sender.evaluate("navigator.clipboard.readText()")
    parsed = urlsplit(link)
    token, = parse_qs(parsed.query)["r"]
    assert not parsed.fragment and len(token) == 18

    visitor.goto(link)
    for step in ("open", "reload", "legacy"):
        if step == "reload":
            visitor.reload()
        elif step == "legacy":
            visitor.goto(prefix + ".html#" + token)
        assert result(visitor) == expected, (band["id"], step)
        assert visitor.locator("#favorite").input_value() == favorite
        assert visitor.locator(".winner-logo").get_attribute("alt") == band["name"]
        assert visitor.locator("#allranks li").count() == 12
        assert visitor.locator("[data-action=try-test]").count() == 1
        assert not visitor.locator("[data-action=edit], .cinema-modal").count()
        assert visitor.evaluate("localStorage.length") == 0
    assert not visitor.locator('meta[property="og:url"], link[rel="canonical"]').count()
    verify_preview_image(visitor, band["id"])
    for suffix, hint in [("", "원본 링크"), ("?r=bad", "결과 코드가 손상")]:
        visitor.goto(prefix + ".html" + suffix)
        visitor.wait_for_selector(".share-preview")
        assert hint in visitor.locator(".preview-help").inner_text()
        assert visitor.locator(".winner-logo").get_attribute("alt") == band["name"]
        assert not visitor.locator(".bigscore, #allranks, #favorite").count()
        assert visitor.evaluate("localStorage.length") == 0
    print("Verified query, reload, legacy link and band preview:", band["id"])


def verify_lineup(page):
    page.bring_to_front()
    page.emulate_media(reduced_motion="no-preference")
    page.goto(site)
    page.click('[data-action="start"]')
    page.click('.circle-choice input')
    page.click('[data-action="next"]')
    page.click('nav [data-action="lineup"]')
    storage = "() => [JSON.stringify(localStorage), JSON.stringify(sessionStorage)]"
    scroll = "() => [scrollY, document.querySelector('#lineup-modal').scrollTop]"
    for i, band in enumerate(bands):
        mobile = i % 2 == 0
        theme = "garupa" if i % 4 < 2 else "our-notes"
        page.set_viewport_size({"width": 360, "height": 340} if mobile else {"width": 1440, "height": 850})
        page.click(f'[data-theme-choice="{theme}"]')
        page.click(f'[data-band="{band["id"]}"]')
        button = page.locator("[data-preview]")
        assert button.inner_text() == "▶ 연출 및 결과 미리보기"
        button.scroll_into_view_if_needed()
        assert button.is_visible()
        assert page.locator("#lineup-modal").evaluate("el => el.scrollWidth <= el.clientWidth")
        before, position = page.evaluate(storage), page.evaluate(scroll)
        assert not mobile or position[1] > 0
        button.evaluate("el => {el.click(); el.click()}")
        assert page.locator(".cinema-modal").count() == 1
        page.wait_for_function("""async id => {
            const {reveals} = await import('./src/reveal-config.mjs');
            return document.querySelector('.cinema .mark')?.src === reveals[id].logo &&
                   document.querySelector('.cinema .line')?.textContent === reveals[id].line;
        }""", arg=band["id"])
        # Let one reveal complete naturally, then exercise the skip path.
        if i:
            page.click(".cinema-skip")
        page.wait_for_selector(".cinema-modal", state="detached")
        assert page.locator(".band-preview .winner-logo").get_attribute("alt") == band["name"]
        assert page.locator(".ranks [data-logo]").first.get_attribute("data-logo") == band["id"]
        assert page.locator(".reason-description").count() >= 2
        assert page.locator(".area").count() == 3
        assert page.locator('[data-result-panel="comparison"] + [data-result-panel="favorite"]').count() == 1
        assert not page.locator(".band-preview .actions").count()
        assert page.locator(".band-preview").evaluate("el => el.scrollWidth <= el.clientWidth")
        for group in "TMV":
            page.click(f'#compare-recommended-{group}')
            assert page.locator(".radar").is_visible()
        page.select_option("#favorite", bands[(i+1) % len(bands)]["id"])
        assert page.locator("#favorite-info .comparison").count() == 1
        assert page.locator("[data-exit]").bounding_box()["y"] < 120
        if i == 0:
            page.click("[data-replay]")
            page.click(".cinema-skip")
            assert page.locator(".band-preview").evaluate("el => el.scrollTop") == 0
        if mobile:
            page.go_back()
        else:
            page.click("[data-exit]")
        page.wait_for_selector("#lineup-modal[open]")
        assert page.evaluate(scroll) == position
        assert page.evaluate(storage) == before
        assert button.get_attribute("data-preview") == band["id"]
        page.click("#lineup-modal .secondary")
        print("Verified lineup preview:", band["id"])
    page.click('[data-action="resume"]')
    assert "02 / 24" in page.inner_text(".quiz .eyebrow")
    page.context.close()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    sender, visitor = new_page(browser), new_page(browser)
    sender.context.grant_permissions(["clipboard-read", "clipboard-write"])
    try:
        sender.goto(site)
        sender.wait_for_selector(".hero")
        assert sender.locator('meta[property="og:url"]').get_attribute("content") == site
        verify_preview_image(sender, "home")
        for theme, width in (("garupa", 360), ("our-notes", 1440)):
            sender.set_viewport_size({"width": width, "height": 850})
            sender.click(f'[data-theme-choice="{theme}"]')
            assert sender.locator("footer").count() == 1
            assert sender.evaluate("document.documentElement.scrollWidth <= innerWidth")
            sender.click('[data-action="copyright"]')
            assert "Bushiroad" in sender.inner_text("#modalbody")
            assert sender.locator("#modalbody a").evaluate("a => a.href") == site + "assets/lucide-LICENSE.txt"
            sender.keyboard.press("Escape")
            sender.wait_for_function("document.activeElement.dataset.action === 'copyright'")
        sender.click('[data-action="start"]')
        assert sender.locator("footer").is_hidden()
        sender.click('[data-action="prev"]')
        sender.evaluate("Promise.all([...document.images].map(i => i.decode()))")
        # Include inactive theme backgrounds, fallback artwork and every OG JPEG.
        images = [site + path for path, file in files.items()
                  if file.suffix in {".jpg", ".png", ".webp", ".svg"}]
        sender.evaluate("""urls => Promise.all(urls.map(async url => {
          const image = new Image();
          image.src = url;
          await image.decode();
          if (url.includes('/share/') && (image.naturalWidth !== 1200 || image.naturalHeight !== 630))
            throw Error('Wrong OG size: ' + url);
        }))""", images)
        verify_lineup(new_page(browser))
        for i, band in enumerate(bands):
            verify(sender, visitor, band, bands[(i+1) % len(bands)]["id"])
        unused = set(files) - requested - {"assets/lucide-LICENSE.txt"}
        assert not unused, f"Unrequested files: {sorted(unused)}"
    finally:
        browser.close()
        if errors:
            raise RuntimeError("\n".join(sorted(set(errors))))
print(f"Verified {len(files)} files at {site}")
