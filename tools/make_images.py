"""Regenerate the social preview image and app icons from the brand SVGs.

Run from the site folder:  python3 tools/make_images.py
Needs Python with Playwright (Chromium) and Pillow.
"""
import pathlib, re
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
BRAND = ROOT / "assets" / "brand"
ICONS = ROOT / "assets" / "icons"
IMG = ROOT / "assets" / "img"
ICONS.mkdir(parents=True, exist_ok=True)

def svg(name, extra=""):
    s = (BRAND / f"{name}.svg").read_text()
    return s.replace("<svg ", f"<svg {extra} ", 1)

FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,700&family=Poppins:wght@300;500;600&display=block">'

OG = f"""<!doctype html><html><head>{FONTS}<style>
html,body{{margin:0;width:1200px;height:630px;overflow:hidden}}
body{{background:#424545;color:#fff;font-family:Poppins,sans-serif;position:relative}}
.strip{{position:absolute;inset:0 0 auto 0;height:10px;background:linear-gradient(90deg,#F79D0F,#F14721)}}
.bg{{position:absolute;right:-60px;top:50%;width:760px;transform:translateY(-50%);fill:#fff;opacity:.05}}
.wrap{{position:absolute;left:96px;top:96px;right:96px;bottom:84px;display:flex;flex-direction:column}}
.next{{width:560px;color:#fff}}
.tag{{margin-top:34px;font-weight:300;font-size:46px;line-height:1.2;color:#E6E0DB}}
.tag em{{font-family:'Playfair Display',serif;font-style:italic;font-weight:700;color:#fff}}
.foot{{margin-top:auto;display:flex;align-items:center;justify-content:space-between}}
.bedrock{{height:58px;color:#fff}}
.verse{{font-size:22px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:#FF9E40}}
</style></head><body><div class="strip"></div>
{svg('chevrons','class="bg"')}
<div class="wrap">{svg('next-logo','class="next"')}
<div class="tag">Daily prayer for <em>our next step</em></div>
<div class="foot">{svg('bedrock-wordmark','class="bedrock"')}<div class="verse">Isaiah 54:2</div></div></div>
</body></html>"""

ICON = """<!doctype html><html><head><style>
html,body{{margin:0;width:{s}px;height:{s}px;overflow:hidden;background:transparent}}
.t{{width:{s}px;height:{s}px;border-radius:{r}px;background:linear-gradient(140deg,#F79D0F,#F14721);display:grid;place-items:center}}
.t svg{{width:{m}px;height:auto;color:#fff}}
</style></head><body><div class="t">{mark}</div></body></html>"""

def main():
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 1200, "height": 630})
        pg.set_content(OG, wait_until="networkidle")
        pg.evaluate("document.fonts.ready")
        pg.screenshot(path=str(IMG / "og-image.png"))
        mark = svg("bedrock-mark")
        for size, radius, scale, name in [
            (512, 0, .56, "icon-512.png"), (192, 0, .56, "icon-192.png"),
            (512, 0, .42, "icon-maskable-512.png"), (180, 0, .58, "apple-touch-icon.png"),
            (64, 14, .62, "favicon-64.png"),
        ]:
            pg.set_viewport_size({"width": size, "height": size})
            pg.set_content(ICON.format(s=size, r=radius, m=int(size * scale), mark=mark))
            pg.screenshot(path=str(ICONS / name), omit_background=True)
        b.close()
    Image.open(ICONS / "favicon-64.png").resize((32, 32), Image.LANCZOS).save(ICONS / "favicon-32.png")
    Image.open(ICONS / "favicon-64.png").save(ICONS / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    (ICONS / "favicon-64.png").unlink()
    # SVG favicon
    d = re.search(r' d="([^"]*)"', (BRAND / "bedrock-mark.svg").read_text()).group(1)
    (ICONS / "favicon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F79D0F"/>'
        '<stop offset="1" stop-color="#F14721"/></linearGradient></defs>'
        '<rect width="64" height="64" rx="14" fill="url(#g)"/>'
        '<g transform="translate(13.5 10.6) scale(1.3)"><g transform="translate(-144.32 -535.71)">'
        f'<path fill="#fff" d="{d}"/></g></g></svg>'
    )
    print("done")

if __name__ == "__main__":
    main()
