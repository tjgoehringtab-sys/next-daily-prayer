"""
Browser tests for NEXT Daily Prayer.

Run from the site folder:
    python3 -m http.server 8765 &        # serve the site
    python3 tests/test_site.py           # run the checks

Needs Python Playwright with Chromium. Optional: set AXE=/path/to/axe.min.js
to include an automated accessibility scan.
"""
import datetime as dt
import json, os, re, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://localhost:8765/")
AXE = os.environ.get("AXE")
results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))

def t(iso):
    return dt.datetime.fromisoformat(iso)

def theme(pg):
    return pg.inner_text("#sheet-title").strip()

def patched(file_text_fn):
    """Route handler that rewrites a content file before the page reads it."""
    def handler(route):
        resp = route.fetch()
        route.fulfill(response=resp, body=file_text_fn(resp.text()), headers={**resp.headers, "content-type": "application/javascript"})
    return handler

TEST_START = "2026-10-01"   # most checks run against a schedule starting Oct 1

def open_page(browser, when, path="", tz="America/New_York", scheme="light", viewport=(390, 844),
              motion="no-preference", init=None, routes=None, perms=None, start=TEST_START, config=None):
    """start: override campaignStartDate (None = use the real config).
       config: optional function that rewrites config.js text."""
    ctx = browser.new_context(viewport={"width": viewport[0], "height": viewport[1]}, timezone_id=tz,
                              color_scheme=scheme, reduced_motion=motion)
    if perms:
        ctx.grant_permissions(perms, origin=BASE.rstrip("/"))
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    if init:
        pg.add_init_script(init)
    routes = dict(routes or {})
    if start or config:
        def cfg(text):
            if start:
                text = re.sub(r'campaignStartDate: "[^"]*"', f'campaignStartDate: "{start}"', text)
            return config(text) if config else text
        routes["**/content/config.js"] = patched(cfg)
    for pattern, fn in routes.items():
        pg.route(pattern, fn)
    pg.clock.install(time=t(when))
    pg.goto(BASE + path, wait_until="networkidle")
    pg.wait_for_timeout(150)
    pg._errors = errors
    return ctx, pg

def no_undefined(pg):
    txt = pg.inner_text("body")
    return not re.search(r"\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b", txt)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])

    # 1. Today's devotional by date (Eastern Time)
    ctx, pg = open_page(b, "2026-10-01T09:00:00-04:00")
    check("Day 1 shows on the start date", theme(pg) == "Begin with God", theme(pg))
    check("Shows today's date", "Thursday, October 1" in pg.inner_text(".sheet__date"))
    check("Scripture labelled NIV", "NIV" in pg.inner_text(".ref"))
    check("Scripture, Reflection, Prayer, Carry-this labels present",
          all(pg.locator(f"#{i}").count() for i in ["lbl-scripture", "lbl-reflection", "lbl-prayer", "lbl-prompt"]))
    check("No console errors", not pg._errors, "; ".join(pg._errors))
    check("No undefined/NaN text", no_undefined(pg))
    ctx.close()

    # 2. Midnight rollover while the page stays open
    ctx, pg = open_page(b, "2026-10-05T23:59:30-04:00")
    before = theme(pg)
    pg.clock.run_for(45_000)
    pg.wait_for_timeout(100)
    after = theme(pg)
    check("Before midnight ET shows Day 5", before == "Put First Things First", before)
    check("Page updates itself after midnight ET to Day 6", after == "Make Room at the Table", after)
    ctx.close()

    # 3. Returning to a tab left open overnight
    ctx, pg = open_page(b, "2026-10-05T21:00:00-04:00")
    pg.clock.set_fixed_time(t("2026-10-07T07:30:00-04:00"))
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    pg.wait_for_timeout(100)
    check("Returning two days later shows Day 7", theme(pg) == "Teach Us Your Ways", theme(pg))
    ctx.close()

    # 4. Same devotional for everyone on the same Eastern date
    ctx, pg = open_page(b, "2026-10-05T22:30:00-07:00", tz="America/Los_Angeles")
    check("LA visitor at 10:30pm PT (1:30am ET) sees Day 6", theme(pg) == "Make Room at the Table", theme(pg))
    ctx.close()
    ctx, pg = open_page(b, "2026-10-06T09:00:00+09:00", tz="Asia/Tokyo")
    check("Tokyo visitor at 9am Oct 6 (8pm ET Oct 5) sees Day 5", theme(pg) == "Put First Things First", theme(pg))
    ctx.close()

    # 5. Before the campaign, after the schedule
    ctx, pg = open_page(b, "2026-09-28T10:00:00-04:00")
    txt = pg.inner_text("#today-card")
    check("Before start: shows start message", "We begin praying together on Thursday, October 1." in txt, txt[:120])
    check("Before start: share available", pg.locator("#share-btn").count() == 1)
    check("Before start: no undefined text", no_undefined(pg))
    check("Before start: archive hidden", pg.locator("#archive").is_hidden())
    ctx.close()
    ctx, pg = open_page(b, "2026-11-15T10:00:00-05:00", config=lambda s: s.replace('afterLastDay: "rest"', 'afterLastDay: "repeat"'))
    check("Day 46 repeats from Day 1 (repeat mode)", theme(pg) == "Begin with God", theme(pg))
    ctx.close()
    rest = lambda s: s
    ctx, pg = open_page(b, "2026-11-20T10:00:00-05:00", config=rest)
    check("Rest mode after last day: thank-you message", "Thank you for praying with us." in pg.inner_text("#today-card"))
    check("Rest mode: archive lists all 45 days when expanded",
          (pg.click("#archive-more") or True) and pg.locator("#archive-list li").count() == 45,
          str(pg.locator("#archive-list li").count()))
    check("Rest mode: no undefined text", no_undefined(pg))
    ctx.close()

    # 6. Permanent links
    ctx, pg = open_page(b, "2026-10-10T10:00:00-04:00", "#2026-10-03")
    check("#2026-10-03 opens Day 3", theme(pg) == "We Belong to One Another", theme(pg))
    check("Past day labelled Past prayer", "PAST PRAYER" in pg.inner_text(".datebar").upper())
    check("Past day offers a way back to today", pg.locator(".to-today").count() == 1)
    pg.click(".to-today")
    pg.wait_for_timeout(200)
    check("'Today’s prayer' link returns to Day 10", theme(pg) == "Ordinary Things Matter", theme(pg))
    pg.go_back(); pg.wait_for_timeout(200)
    check("Browser Back returns to Day 3", theme(pg) == "We Belong to One Another", theme(pg))
    ctx.close()
    ctx, pg = open_page(b, "2026-10-10T10:00:00-04:00", "?date=2026-10-04")
    check("?date= link opens Day 4", theme(pg) == "See the People Around You", theme(pg))
    check("?date= link rewritten to #2026-10-04", pg.url.endswith("#2026-10-04"), pg.url)
    ctx.close()
    ctx, pg = open_page(b, "2026-10-10T10:00:00-04:00", "#2026-10-20")
    check("Future date doesn't open early; shows today", theme(pg) == "Ordinary Things Matter" and "opens that day" in pg.inner_text("#today-card"))
    ctx.close()
    ctx, pg = open_page(b, "2026-10-10T10:00:00-04:00", "#2026-02-30")
    check("Invalid date shows today with a note", theme(pg) == "Ordinary Things Matter" and "doesn’t match a date" in pg.inner_text("#today-card"))
    ctx.close()
    ctx, pg = open_page(b, "2026-10-10T10:00:00-04:00", "#2026-09-15")
    check("Date before start shows today with a note", theme(pg) == "Ordinary Things Matter" and "began on" in pg.inner_text("#today-card"))
    ctx.close()
    ctx, pg = open_page(b, "2026-10-10T10:00:00-04:00", "#about")
    check("#about anchor still shows today's prayer", theme(pg) == "Ordinary Things Matter")
    ctx.close()
    ctx, pg = open_page(b, "2026-10-01T10:00:00-04:00", "#preview-2026-10-12")
    check("Preview link shows Day 12 with banner", theme(pg) == "Keep Showing Up" and pg.locator(".banner--preview").count() == 1)
    ctx.close()

    # 7. Archive + previous/next navigation
    ctx, pg = open_page(b, "2026-10-10T10:00:00-04:00")
    check("Archive shows 7 recent days first", pg.locator("#archive-list li").count() == 7)
    pg.click("#archive-more")
    check("Show all lists 9 previous days", pg.locator("#archive-list li").count() == 9)
    pg.click("#archive-list a[data-date='2026-10-02']")
    pg.wait_for_timeout(200)
    check("Archive link opens Day 2", theme(pg) == "Calling in Ordinary Places" and pg.url.endswith("#2026-10-02"), pg.url)
    pg.click(".daynav a:has-text('Next day')")
    pg.wait_for_timeout(200)
    check("Next day goes to Day 3", theme(pg) == "We Belong to One Another")
    ctx.close()

    # 8. Real schedule: starts Friday, January 1, 2027
    ctx, pg = open_page(b, "2026-12-29T09:00:00-05:00", start=None)
    check("Dec 29 (real config): countdown to Friday, January 1",
          "We begin praying together on Friday, January 1." in pg.inner_text("#today-card"), pg.inner_text("#sheet-title"))
    check("Dec 29: shows 3 days to go", "3 DAYS TO GO" in pg.inner_text(".eyebrow").upper())
    ctx.close()
    ctx, pg = open_page(b, "2026-12-31T23:59:40-05:00", start=None)
    pg.clock.run_for(40_000); pg.wait_for_timeout(100)
    check("Midnight Jan 1 ET: first devotional appears", theme(pg) == "Begin with God", theme(pg))
    ctx.close()
    ctx, pg = open_page(b, "2027-01-04T09:00:00-05:00", start=None)
    check("Jan 4 (real config): fourth devotional", theme(pg) == "See the People Around You", theme(pg))
    check("Main website link", pg.get_attribute("#church-logo", "href") == "https://www.mybedrock.church/"
          and pg.locator(".site-footer a[data-church-link]").is_visible())
    check("App section with both store links", pg.locator("#connect").is_visible()
          and "apps.apple.com" in pg.get_attribute("#app-ios", "href")
          and "play.google.com" in pg.get_attribute("#app-android", "href"))
    ctx.close()

    # 9. Removed on request: day numbers and "I prayed today"
    ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00")
    body = pg.inner_text("body")
    check("No day numbers shown", not re.search(r"\bDay \d+", body), (re.search(r"\bDay \d+", body) or [""])[0])
    check("No 'I prayed' button or check marks", pg.locator("#pray-btn").count() == 0
          and "I prayed" not in body and pg.locator(".arc__mark").count() == 0)
    check("Nothing written to browser storage", pg.evaluate("localStorage.length") == 0)
    check("No streaks or counts shown", not re.search(r"streak|\d+ (people|others) prayed", body, re.I))
    ctx.close()

    # 10. Going back to a missed day
    ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00")
    check("Today: next arrow is off", pg.locator(".datebar__step[data-off]").count() == 1
          and pg.locator("a.datebar__step").count() == 1)
    pg.click("a.datebar__step[aria-label^='Previous day']"); pg.wait_for_timeout(200)
    check("Back arrow opens yesterday", theme(pg) == "Different Gifts, Shared Purpose" and pg.url.endswith("#2026-10-09"), pg.url)
    check("From a past day both arrows work", pg.locator("a.datebar__step").count() == 2)
    pg.click("a.datebar__step[aria-label^='Next day']"); pg.wait_for_timeout(200)
    check("Forward arrow returns to today", theme(pg) == "Ordinary Things Matter")
    pg.fill("#jump-date", "2026-10-04"); pg.wait_for_timeout(200)
    check("Go to a date opens that day", theme(pg) == "See the People Around You" and pg.url.endswith("#2026-10-04"), pg.url)
    check("Date picker limited to past days", pg.get_attribute("#jump-date", "min") == "2026-10-01"
          and pg.get_attribute("#jump-date", "max") == "2026-10-10")
    ctx.close()
    ctx, pg = open_page(b, "2026-10-01T08:00:00-04:00")
    check("First day: back arrow is off", pg.locator(".datebar__step[data-off]").count() == 2)
    ctx.close()
    ctx, pg = open_page(b, "2026-12-29T08:00:00-05:00", start=None,
                        config=lambda s: s.replace("showDraftNotes: false", "showDraftNotes: true"))
    pg.fill("#preview-date", "2027-01-08"); pg.wait_for_timeout(200)
    check("Review panel: preview a date before launch", theme(pg) == "Follow Jesus Today"
          and pg.locator(".banner--preview").count() == 1, theme(pg))
    ctx.close()

    # 11. Sharing
    mock_share = """
      window.__shared = null;
      navigator.share = (d) => { window.__shared = d; return Promise.resolve(); };
      navigator.canShare = () => true;
    """
    ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00", init=mock_share)
    pg.click("#share-btn")
    shared = pg.evaluate("window.__shared")
    check("Native share gets today's permanent link", shared and shared["url"].endswith("#2026-10-10"), json.dumps(shared))
    check("Share text names the theme", shared and "Ordinary Things Matter" in shared["text"])
    ctx.close()
    ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00", "#2026-10-03", init=mock_share)
    pg.click("#share-btn")
    shared = pg.evaluate("window.__shared")
    check("Sharing a past day shares that day's link", shared and shared["url"].endswith("#2026-10-03"), json.dumps(shared))
    ctx.close()
    ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00", init="delete Navigator.prototype.share;",
                        perms=["clipboard-read", "clipboard-write"])
    pg.click("#share-btn"); pg.wait_for_timeout(200)
    clip = pg.evaluate("navigator.clipboard.readText()")
    check("No share sheet: link copied to clipboard", clip.endswith("#2026-10-10"), clip)
    check("Copy confirmation shown", "Link copied" in pg.inner_text("#action-status"))
    ctx.close()
    ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00",
                        init="delete Navigator.prototype.share; Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('no'))}});")
    pg.click("#share-btn"); pg.wait_for_timeout(200)
    check("Clipboard blocked: shows selectable link field",
          pg.locator("#share-fallback").is_visible() and pg.input_value("#share-link").endswith("#2026-10-10"))
    ctx.close()
    site = lambda s: re.sub(r'siteUrl: "[^"]*"', 'siteUrl: "https://www.example.org/next/"', s)
    ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00", init=mock_share, config=site)
    pg.click("#share-btn")
    shared = pg.evaluate("window.__shared")
    check("siteUrl setting is used for share links", shared and shared["url"] == "https://www.example.org/next/#2026-10-10", json.dumps(shared))
    ctx.close()

    # 12. Content problems never produce a blank or broken card
    def broken(s):
        s = re.sub(r"\{\s*day: 2,.*?\n  \},\n", "", s, count=1, flags=re.S)       # remove day 2
        return s.replace('theme: "We Belong to One Another"', 'theme: ""')                           # break day 3
    ctx, pg = open_page(b, "2026-10-02T08:00:00-04:00", routes={"**/content/devotionals.js": patched(broken)})
    check("Missing day shows a general prayer", theme(pg) == "Praying for NEXT", theme(pg))
    pg.clock.set_fixed_time(t("2026-10-03T08:00:00-04:00"))
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(100)
    check("Incomplete day shows a general prayer", theme(pg) == "Praying for NEXT" and no_undefined(pg))
    ctx.close()
    ctx, pg = open_page(b, "2026-10-02T08:00:00-04:00",
                        routes={"**/content/devotionals.js": patched(lambda s: "window.NEXT_DEVOTIONALS = [];")})
    check("Empty schedule still shows a prayer", theme(pg) == "Praying for NEXT" and no_undefined(pg))
    ctx.close()

    # 13. Hidden sections stay hidden until configured
    ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00")
    check("Giving hidden by default", pg.locator("#give").is_hidden())
    check("Updates hidden by default", pg.locator("#updates").is_hidden())
    ctx.close()
    on = (lambda s: s.replace('show: false,\n    url: ""', 'show: true,\n    url: "https://www.example.org/give"')
                 .replace('updates: {\n    show: false', 'updates: {\n    show: true')
                 .replace("showDraftNotes: true", "showDraftNotes: false"))
    ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00", config=on)
    check("Giving appears once a link is set", pg.locator("#give").is_visible() and pg.get_attribute("#give-link", "href") == "https://www.example.org/give")
    check("Updates appear when turned on", pg.locator("#updates-list li").count() == 2)
    check("Draft notes hidden when showDraftNotes is false", pg.locator(".draft").first.is_hidden())
    check("Giving sits below prayer and About", pg.evaluate(
        "document.querySelector('#give').getBoundingClientRect().top > document.querySelector('#about').getBoundingClientRect().top"))
    ctx.close()

    # 14. Layout: no sideways scrolling; tap target sizes; reduced motion
    for w, h in [(320, 640), (360, 780), (375, 667), (390, 844), (414, 896), (768, 1024), (1024, 768), (1440, 900)]:
        ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00", viewport=(w, h))
        sw = pg.evaluate("document.documentElement.scrollWidth")
        pg.evaluate("document.querySelector('#share-fallback').hidden=false; document.querySelector('#share-link').value='https://www.example.org/next/#2026-10-10'")
        sw2 = pg.evaluate("document.documentElement.scrollWidth")
        small = pg.evaluate("""[...document.querySelectorAll('#today-card button, #today-card a, .archive a, .archive button, .archive input, .connect a')]
            .filter(e => e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.height < 44).length""")
        above = pg.evaluate("document.querySelector('.scripture').getBoundingClientRect().top")
        check(f"{w}px: no horizontal scroll", sw <= w and sw2 <= w, f"{sw}/{sw2}")
        check(f"{w}px: tap targets at least 44px tall", small == 0, str(small))
        if w < 768:
            check(f"{w}px: Scripture starts in the first screen", above < h, str(above))
        ctx.close()
    ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00", motion="reduce")
    dur = pg.evaluate("getComputedStyle(document.querySelector('#today-card')).animationDuration")
    check("Reduced motion turns off animation", float(dur.rstrip("s")) < 0.01, dur)
    ctx.close()

    # 15. Accessibility scan (axe-core), light and dark
    if AXE:
        for scheme in ["light", "dark"]:
            for path in ["", "#2026-10-03"]:
                ctx, pg = open_page(b, "2026-10-10T08:00:00-04:00", path, scheme=scheme)
                pg.add_script_tag(path=AXE)
                res = pg.evaluate("axe.run(document, {resultTypes:['violations']}).then(r => r.violations.map(v => v.id + ':' + v.nodes.length + ':' + v.nodes.slice(0,2).map(n=>n.target.join(' ')).join('|')))")
                check(f"axe: no violations ({scheme}{' past' if path else ''})", not res, "; ".join(res))
                ctx.close()

    b.close()

failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
sys.exit(1 if failed else 0)
