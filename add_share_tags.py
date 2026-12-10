"""Adds link-preview tags (iMessage, social apps) to every page that has none.
Safe to run again: pages that already have og:image are skipped. Runs last in
the Netlify build so newly generated pages get the tags too."""
import glob
import re

SITE = "https://www.pinglelaw.com"
IMAGE = f"{SITE}/assets/share-corey-hat.jpg"

added = 0
for path in glob.glob("*.html"):
    with open(path, encoding="utf-8") as f:
        html = f.read()
    title = re.search(r"<title>(.*?)</title>", html, re.S)
    if 'property="og:image"' in html or not title:
        continue
    desc = re.search(r'<meta name="description" content="([^"]*)"', html)
    canon = re.search(r'<link rel="canonical" href="([^"]*)"', html)
    url = canon[1] if canon else f"{SITE}/{'' if path == 'index.html' else path}"
    quoted = lambda text: text.strip().replace('"', "&quot;")
    tags = [("og:type", "website"), ("og:site_name", "Pingle Law"), ("og:title", quoted(title[1])),
            ("og:description", quoted(desc[1]) if desc else ""), ("og:url", url), ("og:image", IMAGE),
            ("og:image:width", "1200"), ("og:image:height", "1200"), ("og:image:alt", "Attorney Corey A. Pingle")]
    block = "".join(f'<meta property="{k}" content="{v}">\n' for k, v in tags if v)
    block += '<meta name="twitter:card" content="summary">\n'
    html = html[:title.end()] + "\n" + block.rstrip("\n") + html[title.end():]
    with open(path, "w", encoding="utf-8") as f:
        f.write(html)
    added += 1
print(f"add_share_tags.py: added link-preview tags to {added} page(s)")
