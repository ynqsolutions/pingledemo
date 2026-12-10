#!/usr/bin/env python3
"""
Renders the team-card and settlement-tile markup directly into about.html
and results-and-testimonials.html from content/team.json and
content/settlements.json, and the scrolling promo banner above the header
into every page from content/announcement.json, at build time (and
whenever run locally).

This replaced an earlier client-side fetch() approach: fetch() can't read
local files from a file:// page (opening the HTML directly, e.g. by
double-clicking it in Finder/Dropbox, rather than via a server), so the
cards silently failed to render for anyone previewing that way. Baking the
markup into the HTML itself works everywhere — a browser opened directly,
a local server, or the live site — with no JS/fetch dependency, and is
better for SEO besides (the content is in the initial HTML, not something
a crawler has to run JS to see).

The JSON files remain the CMS-editable source of truth (see
admin/config.yml) — this script is what turns an edit there into the
actual page content on the next build.
"""
import glob
import json
import os
import re
import sys
from html import escape

SITE_DIR = os.path.dirname(os.path.abspath(__file__))

TEAM_JSON = "content/team.json"
SETTLEMENTS_JSON = "content/settlements.json"
ANNOUNCEMENT_JSON = "content/announcement.json"
REVIEWS_JSON = "content/reviews.json"
INSTAGRAM_JSON = "content/instagram.json"
ABOUT_HTML = "about.html"
ABOUT_ES_HTML = "about-es.html"

# Anyone whose (English) title matches this is listed under Attorneys; everyone else under Staff.
ATTORNEY_RE = re.compile(r"\b(attorney|partner|counsel|lawyer)\b", re.I)
# Spanish titles used when a member has no "title_es" of their own.
TITLES_ES = {
    "founding partner": "Socio Fundador",
    "partner": "Socio",
    "attorney": "Abogado/a",
    "intake specialist": "Especialista de Admisión",
    "administrative assistant": "Asistente de Administración",
    "marketing": "Mercadotecnia",
}
RESULTS_HTML = "results-and-testimonials.html"

# Matches strictly between the CMS:*:START/END comment markers, not the
# grid's own closing </div> — the generated cards/tiles below are full of
# their own nested </div> tags, so anchoring on "the next </div>" would
# truncate at the first one found instead of the grid's real end.
TEAM_GRID_RE = re.compile(r'(<!-- CMS:TEAM:START -->)(.*?)(<!-- CMS:TEAM:END -->)', re.S)
SETTLEMENT_GRID_RE = re.compile(r'(<!-- CMS:SETTLEMENTS:START -->)(.*?)(<!-- CMS:SETTLEMENTS:END -->)', re.S)
# The scrolling results strip under the hero of the home page and every city home
# page (English and Spanish), rebuilt from the same settlements data as the Results
# page so no page can show different amounts.
TICKER_RE = re.compile(r'(<div class="ticker-track">\n)(.*?)(\n  </div>\n</div>)', re.S)
TICKER_PAGES = ["index", "fountain-valley", "beverly-hills", "san-bernardino", "san-diego", "san-francisco", "sacramento"]
TICKER_ES = {
    "wage and hour": "acuerdo por salarios y horas",
    "wrongful termination": "acuerdo por despido injustificado",
    "misclassification": "acuerdo por clasificación errónea",
    "severance negotiation": "negociación de indemnización",
    "severance": "acuerdo de indemnización",
    "discrimination": "acuerdo por discriminación",
    "workplace discrimination": "acuerdo por discriminación laboral",
    "disability discrimination": "acuerdo por discriminación por discapacidad",
    "harassment": "acuerdo por acoso",
    "sexual harassment": "acuerdo por acoso sexual",
    "retaliation": "acuerdo por represalias",
    "unpaid wages": "acuerdo por salarios no pagados",
    "unpaid overtime": "acuerdo por horas extra no pagadas",
    "paga": "acuerdo PAGA",
    "family leave": "acuerdo por licencia familiar",
    "medical leave": "acuerdo por licencia médica",
}
BANNER_RE = re.compile(r'(<!-- CMS:BANNER:START -->\n)(.*?)(\n<!-- CMS:BANNER:END -->)', re.S)


def render_team(members, es=False):
    """The About page team grid: attorneys first, then staff, each under its
    own heading and in the order set in the admin."""
    attorneys = [m for m in members if ATTORNEY_RE.search(m.get("title", ""))]
    staff = [m for m in members if m not in attorneys]
    blocks = []
    for heading, group, kind in (("Abogados" if es else "Attorneys", attorneys, "is-attorney"),
                                 ("Equipo de Apoyo" if es else "Staff", staff, "is-staff")):
        if not group:
            continue
        blocks.append(f'      <h3 class="team-group-title">{heading}</h3>')
        if kind == "is-staff":
            # Staff are a plain list (name, dotted line, title, email), no photos.
            rows = "\n".join(render_staff_row(m, es) for m in group)
            blocks.append(f'      <div class="staff-list">\n{rows}\n      </div>')
        else:
            blocks.extend(render_team_card(m, es, kind) for m in group)
    return blocks


def render_staff_row(member, es=False):
    name = escape(member.get("name", ""))
    title = member.get("title", "")
    if es:
        title = member.get("title_es") or TITLES_ES.get(title.strip().lower(), title)
    email = member.get("email", "")
    mail_label = f"Enviar correo a {name}" if es else f"Email {name}"
    email_html = ""
    if email:
        email_html = f'''
          <a href="mailto:{escape(email)}" class="staff-email" aria-label="{mail_label}">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>
          </a>'''
    return f'''        <div class="staff-row">
          <span class="staff-name">{name}</span>
          <span class="staff-dots" aria-hidden="true"></span>
          <span class="staff-title">{escape(title)}</span>{email_html}
        </div>'''


def render_team_card(member, es=False, kind=""):
    name = escape(member.get("name", ""))
    title = member.get("title", "")
    if es:
        title = member.get("title_es") or TITLES_ES.get(title.strip().lower(), title)
    title = escape(title)
    photo = escape(member.get("photo", ""))
    email = member.get("email", "")
    bio = member.get("bio_es" if es else "bio", "")
    flip_label = f"Voltear para leer la biografía de {name}" if es else f"Flip to read {name}'s attorney bio"
    close_label = "Cerrar biografía" if es else "Close bio"
    mail_label = f"Enviar correo a {name}" if es else f"Email {name}"
    more_label = "Biografía del Abogado" if es else "Attorney Bio"
    card = f"team-card {kind}".strip()

    email_html = ""
    if email:
        email_html = f'''
        <a href="mailto:{escape(email)}" class="team-card-email" aria-label="{mail_label}">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>
        </a>'''

    if not bio:
        return f'''      <div class="{card}">
        <div class="polaroid-flip">
          <div class="polaroid-flip-inner">
            <div class="polaroid-face polaroid-front">
              <img src="{photo}" alt="{name}, {title}" loading="lazy" decoding="async">
            </div>
          </div>
        </div>
        <span class="team-card-title">{title}</span>
        <span class="team-card-name">{name}</span>{email_html}
      </div>'''

    return f'''      <div class="{card}">
        <div class="polaroid-flip" data-flippable tabindex="0" role="button" aria-label="{flip_label}">
          <div class="polaroid-flip-inner">
            <div class="polaroid-face polaroid-front">
              <img src="{photo}" alt="{name}, {title}" loading="lazy" decoding="async">
            </div>
            <div class="polaroid-face polaroid-back">
              <button type="button" class="polaroid-close" data-flip-close aria-label="{close_label}">&times;</button>
              <p>{escape(bio)}</p>
            </div>
          </div>
        </div>
        <span class="team-card-title">{title}</span>
        <span class="team-card-name">{name}</span>{email_html}
        <button type="button" class="team-card-readmore" data-flip-trigger>{more_label}</button>
      </div>'''


def render_settlement_tile(item):
    amount = escape(item.get("amount", ""))
    classification = escape(item.get("classification", ""))
    occupation = escape(item.get("occupation", ""))
    photo = escape(item.get("photo", ""))
    location = escape(item.get("location", ""))
    description = escape(item.get("description", ""))
    occupation_html = f'\n              <span class="settlement-occupation">{occupation}</span>' if occupation else ""
    return f'''      <div class="settlement-tile" tabindex="0" role="button" aria-label="Flip to read more about this {classification} case">
        <div class="settlement-tile-inner">
          <div class="settlement-face settlement-front">
            <div class="settlement-photo" style="background-image:url('{photo}');" aria-hidden="true"></div>
            <div class="settlement-front-content">
              <span class="settlement-eyebrow">Settlement</span>
              <span class="settlement-amount">{amount}</span>
              <span class="settlement-type">{classification}</span>{occupation_html}
              <span class="settlement-tap-btn">Tap for Details <span aria-hidden="true">&rarr;</span></span>
            </div>
          </div>
          <div class="settlement-face settlement-back">
            <button type="button" class="settlement-tile-close" aria-label="Close">&times;</button>
            <h4>{classification}</h4>
            <span class="settlement-back-location">{location}</span>
            <p>{description}</p>
            <p class="settlement-back-fine">Past results do not guarantee or predict a similar outcome in any future case.</p>
          </div>
        </div>
      </div>'''


def render_banner(messages):
    """Up to 3 slides that cross-fade on a timer (js/main.js) - the first
    is active by default so the banner still shows something correctly
    if JS hasn't run yet. A single message is duplicated into two identical
    slides so the banner still cross-fades (matches the same message back
    in) instead of sitting static - "sliding" is expected even when there's
    only one real message today.

    The whole message is one link to the case-review page - no separate
    "click here" text, and .shine-sweep (css/style.css) gives the bar a
    diagonal highlight on hover."""
    slides_source = messages[:3]
    if len(slides_source) == 1:
        slides_source = slides_source * 2
    slides = []
    for i, msg in enumerate(slides_source):
        message = escape(msg.get("message", ""))
        href = escape(msg.get("link", ""))
        active = " is-active" if i == 0 else ""
        slides.append(
            f'    <div class="promo-banner-slide{active}">'
            f'<a class="promo-banner-link" href="{href}">{message}</a></div>'
        )
    slides_html = "\n".join(slides)
    return (
        '<div class="promo-banner shine-sweep" aria-label="Announcement">\n'
        '  <div class="promo-banner-viewport">\n'
        f'{slides_html}\n'
        '  </div>\n'
        '</div>'
    )


def inject(filepath, pattern, rendered_items):
    with open(filepath, encoding="utf-8") as f:
        html = f.read()

    m = pattern.search(html)
    if not m:
        print(f"generate_cms_sections.py: WARNING pattern not found in {filepath}, skipping")
        return False

    body = "\n\n" + "\n\n".join(rendered_items) + "\n\n    "
    new_html = html[:m.start()] + m.group(1) + body + m.group(3) + html[m.end():]
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(new_html)
    return True


def ticker_label(classification, es):
    c = classification.strip()
    key = c.lower()
    if es:
        return TICKER_ES.get(key, "acuerdo: " + c)
    # "Severance Negotiation" reads as-is; everything else is a settlement.
    return key if re.search(r"negotiation|agreement|verdict|settlement", key) else key + " settlement"


def render_ticker(settlements, es):
    items = [f'    <span><b>{escape(i.get("amount", ""))}</b> {escape(ticker_label(i.get("classification", ""), es))}</span>'
             for i in settlements if i.get("amount")]
    items.append('    <span><b>Sin Ganar, No Hay Honorarios</b> garantizado</span>' if es
                 else '    <span><b>No Win, No Fee</b> Guarantee</span>')
    # Listed twice so the strip can scroll in a seamless loop.
    return "\n".join(items + items)


def inject_tickers(settlements):
    count = 0
    for page in TICKER_PAGES:
        for filepath in (page + ".html", page + "-es.html"):
            if not os.path.isfile(filepath):
                continue
            with open(filepath, encoding="utf-8") as f:
                html = f.read()
            ticker = render_ticker(settlements, filepath.endswith("-es.html"))
            new_html, n = TICKER_RE.subn(lambda m: m.group(1) + ticker + m.group(3), html, count=1)
            if not n:
                print(f"generate_cms_sections.py: WARNING ticker not found in {filepath}, skipping")
                continue
            if new_html != html:
                with open(filepath, "w", encoding="utf-8") as f:
                    f.write(new_html)
            count += 1
    return count


# Star rating and review count, shown in the home and city page heroes and on
# the case review page (English and Spanish). One value, edited in the admin.
HERO_RATING_RE = re.compile(r'(<span>)[0-9.]+ / 5(<i class="trust-dot" aria-hidden="true"></i>)(?:[0-9]+\+ reviews|más de [0-9]+ reseñas)(</span>)')
CR_RATING_RE = re.compile(r'(<span class="cr-stat-num">)[0-9.]+(<span class="cr-stat-of"> / 5</span></span>\s*<span class="cr-stat-label">)(?:[0-9]+\+ reviews|más de [0-9]+ reseñas)(</span>)')


def inject_rating(reviews):
    item = (reviews.get("items") or [{}])[0]
    rating, count = str(item.get("rating", "")).strip(), str(item.get("count", "")).strip().rstrip("+")
    if not re.fullmatch(r"[0-5](\.[0-9])?", rating) or not re.fullmatch(r"[0-9]{1,6}", count):
        print(f"generate_cms_sections.py: WARNING invalid rating {rating!r} / count {count!r} in {REVIEWS_JSON}, left pages unchanged")
        return 0
    pages = 0
    for filepath in sorted(glob.glob("*.html")):
        with open(filepath, encoding="utf-8") as f:
            html = f.read()
        label = f"más de {count} reseñas" if filepath.endswith("-es.html") else f"{count}+ reviews"
        new_html = HERO_RATING_RE.sub(lambda m: m.group(1) + rating + " / 5" + m.group(2) + label + m.group(3), html)
        new_html = CR_RATING_RE.sub(lambda m: m.group(1) + rating + m.group(2) + label + m.group(3), new_html)
        if new_html != html:
            with open(filepath, "w", encoding="utf-8") as f:
                f.write(new_html)
        if HERO_RATING_RE.search(new_html) or CR_RATING_RE.search(new_html):
            pages += 1
    return pages


INSTA_GRID_RE = re.compile(r'(<ul class="insta-grid">\n)(.*?)(\n      </ul>)', re.S)
INSTA_LINK_RE = re.compile(r"https://(www\.)?instagram\.com/[A-Za-z0-9_./?=&-]+")
INSTA_PHOTO_RE = re.compile(r"assets/[A-Za-z0-9_./-]+\.(jpg|jpeg|png|webp|gif)", re.I)


def inject_instagram(data):
    """Write the Instagram thumbnail grid (content/instagram.json) into every
    page that has one. Bad links or photo paths leave the pages unchanged."""
    items = data.get("items") or []
    for it in items:
        if not INSTA_LINK_RE.fullmatch(str(it.get("link", "")).strip()) or not INSTA_PHOTO_RE.fullmatch(str(it.get("photo", "")).strip()):
            print(f"generate_cms_sections.py: WARNING invalid Instagram post {it!r} in {INSTAGRAM_JSON}, left pages unchanged")
            return 0
    if not items:
        return 0

    def render(es):
        rows = []
        for it in items:
            label = (it.get("label_es") if es else it.get("label_en")) or it.get("label_en") or ""
            aria = ("Ver en Instagram" if es else "View on Instagram") + (": " + label.strip() if label.strip() else "")
            rows.append(
                f'        <li><a href="{escape(it["link"].strip())}" target="_blank" rel="noopener" aria-label="{escape(aria)}">'
                f'<img src="{escape(it["photo"].strip())}" alt="" width="400" height="400" loading="lazy" decoding="async"></a></li>'
            )
        return "\n".join(rows)

    en, es = render(False), render(True)
    pages = 0
    for filepath in sorted(glob.glob("*.html")):
        with open(filepath, encoding="utf-8") as f:
            html = f.read()
        if not INSTA_GRID_RE.search(html):
            continue
        body = es if filepath.endswith("-es.html") else en
        new_html = INSTA_GRID_RE.sub(lambda m: m.group(1) + body + m.group(3), html)
        if new_html != html:
            with open(filepath, "w", encoding="utf-8") as f:
                f.write(new_html)
        pages += 1
    return pages


def inject_banner_everywhere(announcement):
    messages_en = announcement.get("messages_en") or [{
        "message": announcement.get("message_en", ""),
        "link": announcement.get("link_en", "case-review.html"),
    }]
    messages_es = announcement.get("messages_es") or [{
        "message": announcement.get("message_es", ""),
        "link": announcement.get("link_es", "case-review-es.html"),
    }]
    en_banner = render_banner(messages_en)
    es_banner = render_banner(messages_es)

    count = 0
    for filepath in sorted(glob.glob("*.html")):
        if not os.path.isfile(filepath):
            continue
        with open(filepath, encoding="utf-8") as f:
            html = f.read()
        if "<!-- CMS:BANNER:START -->" not in html:
            continue
        banner = es_banner if filepath.endswith("-es.html") else en_banner
        new_html = BANNER_RE.sub(lambda m: m.group(1) + banner + m.group(3), html, count=1)
        if new_html != html:
            with open(filepath, "w", encoding="utf-8") as f:
                f.write(new_html)
            count += 1
    return count


def main():
    os.chdir(SITE_DIR)

    with open(TEAM_JSON, encoding="utf-8") as f:
        team = json.load(f).get("members", [])
    with open(SETTLEMENTS_JSON, encoding="utf-8") as f:
        settlements = json.load(f).get("items", [])
    with open(ANNOUNCEMENT_JSON, encoding="utf-8") as f:
        announcement = json.load(f)

    settlement_tiles = [render_settlement_tile(i) for i in settlements]

    ok1 = inject(ABOUT_HTML, TEAM_GRID_RE, render_team(team))
    inject(ABOUT_ES_HTML, TEAM_GRID_RE, render_team(team, es=True))
    ok2 = inject(RESULTS_HTML, SETTLEMENT_GRID_RE, settlement_tiles)
    banner_count = inject_banner_everywhere(announcement)
    ticker_count = inject_tickers(settlements)
    with open(REVIEWS_JSON, encoding="utf-8") as f:
        rating_count = inject_rating(json.load(f))
    with open(INSTAGRAM_JSON, encoding="utf-8") as f:
        insta_count = inject_instagram(json.load(f))

    print(f"generate_cms_sections.py: wrote {len(team)} team card(s) into {ABOUT_HTML}" if ok1 else "")
    print(f"generate_cms_sections.py: wrote {len(settlement_tiles)} settlement tile(s) into {RESULTS_HTML}" if ok2 else "")
    print(f"generate_cms_sections.py: wrote promo banner into {banner_count} page(s)")
    print(f"generate_cms_sections.py: wrote results ticker into {ticker_count} page(s)")
    print(f"generate_cms_sections.py: rating and review count on {rating_count} page(s)")
    print(f"generate_cms_sections.py: Instagram grid on {insta_count} page(s)")


if __name__ == "__main__":
    sys.exit(main())
