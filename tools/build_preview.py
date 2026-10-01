"""Bundle the site into one self-contained HTML file for a hosted preview.

Run from the site folder:
    python3 tools/build_preview.py [--site-url URL] [--out dist/preview.html]

The live site does NOT need this. It only exists so the site can be previewed
on a host that accepts a single page (CSS, scripts and photos are inlined).
"""
import argparse, base64, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--site-url", default="")
    ap.add_argument("--out", default=str(ROOT / "dist" / "preview.html"))
    args = ap.parse_args()

    html = (ROOT / "index.html").read_text()
    fonts = "\n".join(re.findall(r'<link rel="(?:preconnect|stylesheet)" href="https://fonts[^>]*>', html))
    body = html.split("<!-- BODY-START -->", 1)[1].split("<!-- BODY-END -->", 1)[0]

    def img_data(m):
        path = ROOT / m.group(1)
        mime = "image/webp" if path.suffix == ".webp" else "image/png"
        return 'src="data:%s;base64,%s"' % (mime, base64.b64encode(path.read_bytes()).decode())
    body = re.sub(r'src="(assets/img/[^"]+)"', img_data, body)
    body = body.replace(' loading="lazy"', "")

    css = (ROOT / "assets/css/site.css").read_text()
    config = (ROOT / "content/config.js").read_text()
    if args.site_url:
        config = config.replace('siteUrl: ""', 'siteUrl: "%s"' % args.site_url)
    scripts = [config] + [(ROOT / f).read_text() for f in
                          ["content/devotionals.js", "content/messages.js", "assets/js/app.js"]]

    out = "<title>NEXT Daily Prayer</title>\n" + fonts + "\n<style>\n" + css + "\n</style>\n" + body + "\n" + \
        "\n".join("<script>\n%s\n</script>" % s for s in scripts) + "\n"
    out_path = pathlib.Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(out)
    print("wrote", out_path, len(out), "bytes")

if __name__ == "__main__":
    main()
