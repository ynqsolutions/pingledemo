#!/usr/bin/env python3
"""
Generates a blog-<slug>.html page for every Markdown file in content/blog/,
so posts created through the /admin CMS turn into real, crawlable, static
pages the same way the rest of this site works (see CLAUDE.md: no build
step beyond simple generator scripts like generate_sitemap.py, which this
follows the same pattern as).

Each content/blog/*.md file has simple frontmatter:

    ---
    title: Page Title Here
    date: 2026-01-01
    draft: false
    ---
    Body content in Markdown.

A post with "draft: true" is skipped (no page generated).

Only a small, dependency-free Markdown subset is supported (paragraphs,
##/### headings, **bold**, *italic*, [links](url), and - bullet lists) —
intentionally minimal so this never depends on a pip package being present
in Netlify's build image.

Runs automatically on each Netlify deploy (see netlify.toml's build
command), same as generate_sitemap.py.
"""
import glob
import html
import os
import re
import sys

SITE_DIR = os.path.dirname(os.path.abspath(__file__))
BLOG_CONTENT_DIR = os.path.join(SITE_DIR, "content", "blog")

def _asset_version(name):
    """The ?v= number index.html currently uses for a css/js file."""
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "index.html"), encoding="utf-8") as f:
        return re.search(re.escape(name) + r"\?v=(\d+)", f.read()).group(1)


CSS_VERSION = _asset_version("style.css")
JS_VERSION = _asset_version("main.js")

# Ad promos an editor can pick from the CMS "Ad" dropdown (admin/config.yml).
# Add new options here as more promos get built.
ADS = {
    "tools": {
        "href": "all-tools-and-templates.html",
        "src": "assets/vertical-banner1.gif",
        "alt": "Free tools to know your rights: calculators, templates, 100% free, no signup, no catch. Explore all tools.",
    },
}

PAGE_TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-KN4LLF94MF"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){{dataLayer.push(arguments);}}
  gtag('js', new Date());

  gtag('config', 'G-KN4LLF94MF');
</script>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{title} | Pingle Law</title>
<meta name="description" content="{description}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700;9..144,900&family=Barlow+Condensed:wght@500;600;700&family=Inter:wght@400;500;600;700&display=block" rel="stylesheet">
<link rel="stylesheet" href="css/style.css?v={css_v}">
<link rel="icon" type="image/png" sizes="32x32" href="assets/favicon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="assets/favicon-192.png">
<link rel="apple-touch-icon" href="assets/favicon-180.png">
<link rel="stylesheet" href="css/a11y-widget.css?v=12">
</head>
<body class="page-article">

<!-- ============ HEADER ============ -->
<div class="promo-banner" aria-label="Announcement">
  <div class="promo-banner-viewport">
    <div class="promo-banner-slide is-active"><span class="promo-banner-msg">Now Accepting Wrongful Termination Cases</span> <a href="case-review.html">Click for a Free Case Review</a></div>
  </div>
</div>
<header class="site-header">
  <div class="header-inner wrap">
    <a href="index.html" class="logo"><img src="assets/Pingle_Logo_Outline.png?v=2" alt="Pingle Law"></a>
    <nav class="nav-desktop">
      <a href="index.html">Home</a>
      <a href="about.html">About</a>
      <a href="practice-areas.html">Practice Areas</a>
      <a href="faq.html">FAQ</a>
      <a href="results-and-testimonials.html">Results</a>
      <a href="resources.html">Resources</a>
      <a href="contact.html">Contact</a>
    </nav>
    <div class="header-right">
      <div class="lang-toggle header-lang-toggle-desktop" role="group" aria-label="Language display toggle, decorative only">
        <span class="active">EN</span><span>ES</span>
      </div>
      <div class="header-phone">
        <span class="label">Se Habla Español</span>
        <a class="num" href="tel:+17145932306">(714) 593-2306</a>
      </div>
      <button class="burger" aria-label="Open menu" aria-expanded="false" id="burgerBtn">
        <span></span><span></span><span></span>
      </button>
    </div>
  </div>
</header>

<div class="mobile-nav" id="mobileNav">
  <div class="lang-toggle mobile-nav-lang-bar" role="group" aria-label="Language display toggle, decorative only">
    <span class="active">EN</span><span>ES</span>
  </div>
  <ul>
    <li><a href="index.html">Home</a></li>
    <li><a href="about.html">About</a></li>
    <li><a href="practice-areas.html">Practice Areas</a></li>
    <li><a href="faq.html">FAQ</a></li>
    <li><a href="results-and-testimonials.html">Results</a></li>
    <li><a href="resources.html">Resources</a></li>
    <li><a href="contact.html">Contact</a></li>
  </ul>
  <div class="mobile-nav-footer">
    <span class="mobile-nav-lang-label">Se Habla Español</span>
    <a href="tel:+17145932306" class="btn btn-outline-light mobile-nav-phone-btn">(714) 593-2306</a>
    <a href="schedule-consultation.html" class="btn btn-gold">Free Consultation</a>
  </div>
</div>

<!-- ============ MOBILE STICKY CTA ============ -->
<div class="mobile-sticky-cta" aria-hidden="false">
  <div class="mobile-sticky-buttons">
    <a href="tel:+17145932306" class="mobile-sticky-btn mobile-sticky-call">Call Now</a>
    <a href="case-review.html" class="mobile-sticky-btn mobile-sticky-consult">Free Case Review</a>
  </div>
  <span class="mobile-sticky-lang">Se Habla Espa&ntilde;ol</span>
</div>

<main>

<!-- ============ HERO ============ -->
<section class="about-hero">
  <div class="wrap">
    <a href="resources.html" class="blog-back-link">&larr; Back to Resources</a>
    <div class="about-hero-inner">
      <h1>{title}</h1>
    </div>
  </div>
</section>

<!-- ============ ARTICLE BODY ============ -->
<section class="legal-body section-divider">
  <div class="wrap legal-body-inner">
{photo_html}{body_html}

      <div class="blog-share">
        <span>Share this article:</span>
        <a href="#" aria-label="Copy link" class="blog-share-btn" data-share="copy"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5"/></svg></a>
        <a href="#" aria-label="Share on Facebook" class="blog-share-btn" data-share="facebook"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M14 8.5h2.5V5H14c-2.2 0-4 1.8-4 4v2.5H8V15h2v6h3v-6h2.5l.5-3.5H13V9c0-.6.4-1 1-1Z"/></svg></a>
        <a href="#" aria-label="Share on X" class="blog-share-btn" data-share="x"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 4l16 16M20 4 4 20"/></svg></a>
        <a href="#" aria-label="Share on LinkedIn" class="blog-share-btn" data-share="linkedin"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="7.5" y1="10.5" x2="7.5" y2="16.5"/><circle cx="7.5" cy="7.3" r="0.9" fill="currentColor" stroke="none"/><path d="M11 16.5v-4c0-1.4 1-2.3 2.2-2.3 1.2 0 2 .9 2 2.3v4"/></svg></a>
        <a href="#" aria-label="Share via Email" class="blog-share-btn" data-share="email"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 6.5 8 6.5 8-6.5"/></svg></a>
        <a href="#" aria-label="Share on Reddit" class="blog-share-btn" data-share="reddit"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="14" r="7"/><circle cx="9.3" cy="14" r="1" fill="currentColor" stroke="none"/><circle cx="14.7" cy="14" r="1" fill="currentColor" stroke="none"/><path d="M9 17c1.2 1 4.8 1 6 0"/><path d="M12 7V4.3M15.2 3.2a1.1 1.1 0 1 1-2.2.3 1.1 1.1 0 0 1 2.2-.3Z"/></svg></a>
      </div>

{ad_html}  </div>
</section>

<!-- ============ FINAL CTA / CONTACT ============ -->
<section class="final-cta" id="contact">
  <div class="wrap final-cta-inner">
    <div class="final-cta-copy">
      <h2>Are you ready to reach out?</h2>
      <p>Contact us to discuss your situation. We are here to answer your questions, explain your options, and help you determine the best way to move forward.</p>
      <ul class="final-cta-points">
        <li>Free consultation</li>
        <li>No win, no fee guarantee</li>
        <li>Real answers</li>
      </ul>
      <div class="cta-buttons">
        <a href="schedule-consultation.html" class="btn btn-gold">Free Consultation</a>
        <a href="contact.html" class="btn btn-outline-light">Contact Us</a>
      </div>
    </div>
    <div class="final-cta-form">
      <h3>Get your free case review</h3>
      <p>Answer a short set of questions to see where your situation stands, no cost, no obligation.</p>
      <a href="case-review.html" class="btn btn-gold">Start Free Case Review</a>
      <p class="final-cta-form-fine">Takes about two minutes.</p>
    </div>
  </div>
</section>

</main>

<!-- ============ FOOTER ============ -->
<footer>
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <div class="footer-logo"><img src="assets/Pingle_Logo_Outline.png?v=2" alt="Pingle Law"></div>
        <p class="footer-firm-name">Law Offices of Corey A. Pingle</p>
        <p style="max-width:320px; color:rgba(255,255,255,0.6);">Employment law firm representing employees across Orange County, Los Angeles County, Riverside County, San Bernardino County, San Francisco County, Sacramento County, and all across California.</p>
      </div>
      <div>
        <h5>Contact</h5>
        <ul>
          <li><a href="tel:+17145932306">(714) 593-2306</a></li>
          <li><a href="mailto:info@pinglelaw.com">info@pinglelaw.com</a></li>
        </ul>
      </div>
      <div>
        <h5>Explore</h5>
        <ul>
          <li><a href="case-review.html">Free Case Review</a></li>
          <li><a href="about.html">About</a></li>
          <li><a href="practice-areas.html">Practice Areas</a></li>
          <li><a href="faq.html">FAQ</a></li>
          <li><a href="results-and-testimonials.html">Results</a></li>
          <li><a href="glossary.html">Glossary</a></li>
          <li><a href="contact.html">Contact</a></li>
        </ul>
      </div>
      <div>
        <h5>Service Area</h5>
        <ul>
          <li><a href="fountain-valley.html">Fountain Valley, CA</a></li>
          <li><a href="beverly-hills.html">Beverly Hills, CA</a></li>
          <li><a href="san-bernardino.html">San Bernardino, CA</a></li>
          <li><a href="san-diego.html">San Diego, CA</a></li>
          <li><a href="san-francisco.html">San Francisco, CA</a></li>
          <li><a href="sacramento.html">Sacramento, CA</a></li>
          <li>and all of California</li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>&copy; 2026 Law Offices of Corey A. Pingle. All rights reserved. Attorney advertising. Prior results do not guarantee a similar outcome.</span>
      <div class="legal-links">
        <a href="privacy-policy.html">Privacy Policy</a>
        <a href="terms-of-use.html">Terms of Use</a>
        <a href="disclaimer.html">Disclaimer</a>
        <a href="sitemap.html">Sitemap</a>
      </div>
    </div>
    <div class="ynq-signature">
      <span class="ynq-line"></span>
      <div class="ynq-mark">
        <button type="button" class="ynq-button" aria-label="Website by YNQ Solutions" aria-expanded="false">
          <svg viewBox="147 233 723 534" fill="currentColor" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="M147 233H244L309 403 375 233H477V448L413 365 356 519V767H261V519ZM446 500L554 642V233H799V695L870 767H446ZM647 314V696H706V314Z"/></svg>
        </button>
        <div class="ynq-credit"><div><a href="https://ynqsolutions.com" target="_blank" rel="noopener">Managed and built by YNQ Solutions</a></div></div>
      </div>
      <span class="ynq-line"></span>
    </div>
  </div>
</footer>

<script src="js/main.js?v={js_v}" defer></script>
<script src="js/a11y-widget.js?v=15" defer></script>
<script src="js/answerly-widget.js?v=3" defer></script>
</body>
</html>
"""


def parse_frontmatter(text):
    """Very small '---\\nkey: value\\n---\\nbody' parser (no PyYAML dependency)."""
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", text, re.S)
    if not m:
        return {}, text
    raw_fm, body = m.group(1), m.group(2)
    fields = {}
    for line in raw_fm.splitlines():
        if ":" not in line:
            continue
        key, _, value = line.partition(":")
        fields[key.strip()] = value.strip().strip('"').strip("'")
    return fields, body


def markdown_to_html(md):
    """Minimal, dependency-free Markdown -> HTML for the CMS body field."""
    md = md.replace("\r\n", "\n").strip()
    blocks = re.split(r"\n\s*\n", md)
    html_blocks = []
    for block in blocks:
        block = block.strip()
        if not block:
            continue
        if block.startswith("### "):
            html_blocks.append(f"    <h3>{inline_md(block[4:])}</h3>")
        elif block.startswith("## "):
            html_blocks.append(f"    <h2>{inline_md(block[3:])}</h2>")
        elif block.startswith("# "):
            html_blocks.append(f"    <h2>{inline_md(block[2:])}</h2>")
        elif re.match(r"^[-*]\s+", block):
            items = [re.sub(r"^[-*]\s+", "", line) for line in block.splitlines() if line.strip()]
            lis = "\n".join(f"      <li>{inline_md(i)}</li>" for i in items)
            html_blocks.append(f"    <ul>\n{lis}\n    </ul>")
        else:
            paragraph = " ".join(line.strip() for line in block.splitlines())
            html_blocks.append(f"    <p>{inline_md(paragraph)}</p>")
    return "\n".join(html_blocks)


def inline_md(text):
    text = html.escape(text, quote=False)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"\*(.+?)\*", r"<em>\1</em>", text)
    text = re.sub(r"\[(.+?)\]\((https?://[^\s)]+)\)", r'<a href="\2" target="_blank" rel="noopener">\1</a>', text)
    return text


def build_posts():
    if not os.path.isdir(BLOG_CONTENT_DIR):
        print("generate_blog_posts.py: no content/blog directory, nothing to do")
        return 0

    count = 0
    for filepath in sorted(glob.glob(os.path.join(BLOG_CONTENT_DIR, "*.md"))):
        slug = os.path.splitext(os.path.basename(filepath))[0]
        with open(filepath, "r", encoding="utf-8") as f:
            raw = f.read()

        fields, body_md = parse_frontmatter(raw)
        # Drafts (draft: true in the frontmatter, set from the admin
        # dashboard's Published/Draft toggle) stay out of the build entirely,
        # so a post can be written and saved without going live.
        if fields.get("draft", "").strip().lower() in ("true", "yes", "1"):
            print(f"generate_blog_posts.py: skipping draft {filepath}")
            continue
        title = fields.get("title", slug.replace("-", " ").title())
        body_html = markdown_to_html(body_md)

        first_p = re.search(r"<p>(.*?)</p>", body_html)
        description = html.unescape(re.sub("<[^>]+>", "", first_p.group(1)))[:155] if first_p else title

        photo = fields.get("photo", "").strip()
        photo_html = ""
        if photo:
            photo_html = (
                f'    <div class="article-inline-image" style="margin-top:0;">\n'
                f'      <img src="{html.escape(photo, quote=True)}" alt="{html.escape(title, quote=True)}" loading="lazy">\n'
                f"    </div>\n"
            )

        ad_key = fields.get("ad", "none").strip()
        ad_html = ""
        ad = ADS.get(ad_key)
        if ad:
            ad_html = (
                f'    <div class="article-ad-inline">\n'
                f'      <a href="{ad["href"]}" class="sidebar-ad-tools">\n'
                f'        <img src="{ad["src"]}" alt="{html.escape(ad["alt"], quote=True)}" loading="lazy">\n'
                f"      </a>\n"
                f"    </div>\n"
            )

        page = PAGE_TEMPLATE.format(
            title=html.escape(title, quote=True),
            description=html.escape(description, quote=True),
            body_html=body_html,
            photo_html=photo_html,
            ad_html=ad_html,
            css_v=CSS_VERSION,
            js_v=JS_VERSION,
        )

        out_path = os.path.join(SITE_DIR, f"blog-{slug}.html")
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(page)
        count += 1
        print(f"generate_blog_posts.py: wrote {out_path}")

    print(f"generate_blog_posts.py: generated {count} post(s)")
    return 0


if __name__ == "__main__":
    sys.exit(build_posts())
