# Blog style guide (Pingle Law)

How blog posts are written and built on this site. Follow it exactly so every post matches. The reference posts are `blog-1099-or-employee-entertainment-california.html` (standard article) and `blog-common-interview-questions.html` (article with flashcards).

## 1. Voice and writing rules
- Plain English, written for a worker with no legal background. Short sentences, active voice, no legalese without a one-line explanation.
- Direct answer first. The first block answers the headline question in 2-4 sentences (this is what AI tools quote).
- California-specific. Say "California" naturally; never imply law outside California.
- Never promise outcomes, never give individualized legal advice, never say "you will win". Use "may", "generally", "can".
- No invented statistics, quotes, case results or deadlines. Any statement of law, number or deadline must be one Corey can verify; flag every legal claim in the hand-off so he reviews it before promotion.
- No emojis in body copy. Plain, calm, practical tone.
- Titles are a real question or a clear promise a worker would search ("Can X do Y in California?", "Do Z Get Overtime?"). Title tag follows CLAUDE.md: one "California", under about 65 characters, ends "| Pingle Law".
- Meta description: one sentence, 140-160 characters, states the answer or what the reader gets.

## 1b. Length and links
- **Article length: about 1,000 words** (acceptable range 900-1,100, counting the TL;DR, intro, sections and disclaimer; not the sidebar). Roughly a 5-minute read: set the `N min read` line accordingly.
- **TL;DR:** 25-60 words.
- **Intro:** about 80-100 words.
- **Numbered sections:** 5-6, each about 110-140 words. Fewer, tighter sections rather than padding.
- **Example boxes:** 1-2, two or three sentences each.
- **Definitions / Did You Know popups:** 2-4 per post (each definition is one or two sentences).
- **Internal links in the body:** 4-7. Always include the free case review page (`case-review.html`) in the "what to do" section; add the contact page where it fits, one relevant practice-area page, and a related tool or article when there is one. Spanish twins link to the `-es` pages.
- **Back link:** the "&larr; Back to Resources" link at the top of the hero on every post (Spanish: "Volver a Recursos").
- **Related Articles (sidebar):** 4-8 links.
- Spanish twins keep the same structure and roughly the same length.

## 1c. Local SEO: "Where we help" and city pages
- **Keep articles California-wide** (the law is the same statewide). Do not copy an article per city with only the city name changed; that is duplicate content. A genuinely different city article is only worth writing with real local detail (county court, local agencies, local employers), a title that names that one city, and its own unique text.
- **Every new post ends its last section with one "Where we help" sentence** naming the six service-area cities, each linked to its city page (Spanish: "Ayudamos a empleados en todo California, incluidos..." linking to the `-es` city pages): *"We help employees across California, including in Fountain Valley, Beverly Hills, San Bernardino, San Diego, San Francisco and Sacramento."* These six city links are in addition to the 4-7 body links.
- **Never imply an office where there is none.** The firm has one office (Fountain Valley) and serves the other cities remotely. Say "serving" or "we help employees in", never "our San Diego office".
- **City pages list the guides that fit their local industries** in a "Guides for Workers in {City}" section (`#<city>-local-guides`, same markup as the "Common Workplace Issues" rows). When a new post fits a city's main industries (for example warehouse and construction for San Bernardino, healthcare for Fountain Valley and Sacramento, tech and office for San Francisco and San Diego, retail and entertainment for Beverly Hills), add it to that city's list in both languages.

## 2. Article structure (top to bottom)
1. **Hero:** back link to `resources.html`, one category tag (`resource-article-tag`), `<h1>`, one-sentence subtitle (`blog-sub`), the two pill buttons (Free Consultation, Contact Us).
2. **Byline row:** "By Corey A. Pingle, Esq." / "Employment Law Attorney" with `assets/Pingle_HS_Cutout.webp`, and `<p class="blog-meta"><span class="bm-item bm-date">Month D, YYYY</span><span class="bm-item bm-read">N min read</span></p>` (Spanish: `D de mes de YYYY` and `N min de lectura`; when a post is really changed the build shows "N min read · Updated <date>" beside the author and moves the original date under the disclaimer as "Published <date>").
3. **Hero photo, always:** an Unsplash photo in `article-inline-image` (`https://images.unsplash.com/photo-ID?auto=format&fit=crop&w=1400&q=80`) with descriptive alt text. A caption, if any, is a `<p class="article-inline-caption">` inside that same block; it displays over the bottom of the photo, never as a bar under it. Verify the URL returns 200 before using it.
4. **TL;DR** (`.tldr` with `.tldr-label`): 2-4 sentences, the direct answer.
5. **"In This Article"** table of contents (`.blog-toc`), numbered, anchors `#pt-1`, `#pt-2`...
6. **Intro paragraph(s):** why this matters, what the post covers.
7. **Share block** (`.blog-share`) directly under the TL;DR, table of contents and intro paragraph, before the first numbered section. Previous / Next stay at the very bottom.
8. **Numbered sections** (`.blog-sign` with `.blog-sign-num` and an `<h2>`; ids `pt-N`). 5-6 sections. Each is short paragraphs; use bullets only for real lists.
9. **Example boxes** (`.blog-example` with `assets/Pingle_HS_Thinking.webp`, `<strong>Example</strong>`): a concrete two-to-three sentence scenario in one or two sections.
10. **Definitions and Did You Know:** first use of a legal or technical term is a glossary button: `<button type="button" class="glossary-term" data-term="Term" data-def="One or two plain sentences.">term</button>`. The site JS shows the "Did You Know?" popup. Use 2-4 per post. This is the only Did You Know format: tips and facts are also underlined glossary terms inside the text, with the tip in `data-def`. Do not create other callout or pill styles for them.
11. **"What to do" section** last: concrete next steps, ending with a soft pointer to the Free Case Review (never pushy).
12. **Disclaimer** (`.article-disclaimer`): general educational purposes, not legal advice, no attorney-client relationship, and no guarantee of any outcome (for career-advice posts, also that following the tips does not guarantee a job or offer).
13. **Previous / Next** (`.blog-prev-next`), plus `data-prev-post` / `data-next-post` on `<body>`.
14. **Sidebar:** "Need Legal Help?" card, the free-tools banner, and a **Related Articles** list (4-8 links; tag each with its category). On tablets and phones (up to 1080px) `js/main.js` embeds these blocks between the article's numbered sections automatically, (the help card becomes a light CTA box with one Free Case Review button there, no checkmarks and never the pointing photo, so no text is covered), so keep them as direct children of `.blog-sidebar` and keep sections as `.blog-sign`.
15. Footer / final CTA are copied unchanged from an existing post.

Keep the page template (header, mobile nav, sticky CTA, footer, scripts) byte-identical to an existing post. Do not hand-edit the shared pieces.

## 3. Interactive Q&A variant (like the interview post)
- Questions are real HTML cards (`.iq-item`) with: `Q#` badge + question (`h3`), "What they're really asking", "How to answer" (2-3 steps), a **Sample answer** quote, an **Avoid** line, with any tips as ordinary glossary terms in the text.
- Group cards into numbered `.blog-sign` sections.
- Flashcards are Back and Next buttons only (full-page overlay, tap to flip, Esc closes). Built by `js/interview-qa.js`, `css/interview-qa.css`) are built from those cards, so all text stays in the HTML. Interactivity may only reveal text that already exists in the page; never load answers by script.
- Add `FAQPage` JSON-LD whose text matches the visible answers, and `Article` JSON-LD (author Corey).
- Nothing the visitor does is stored or sent; calculators and templates never carry data to the case review.

## 4. Every new post also needs
- **Spanish twin:** `blog-<slug>-es.html`, the same structure (Spanish labels: Resumen, En Este Artículo, Compartir este artículo, Anterior/Siguiente; links go to `-es` pages; glossary popups and flashcards switch language automatically from `<html lang>`), with a Spanish card in `resources-es.html` and entries in `sitemap.html` and `sitemap-es.html`, with the EN/ES toggle linking both ways (`lang="es"`, translated title, description, meta line "28 de agosto de 2026 · 7 min de lectura").
- **Resources card** in `resources.html` (`resource-article-card` with `data-category` and `data-industry`, tag, title, date) with its icon: a pencil-sketch PNG at `assets/blog-icons/blog-<slug>.png`, resized to 256x256 and saved optimized (they show at 100px, so smaller files load faster), chosen from `blog icons/` (use `git show HEAD:` if the file is deleted locally) and not already used by another post. Image files are cached for a year (immutable), so if an icon is ever replaced, give the new file a new filename and update the Resources cards.
- **Cache-busting:** use the current `?v=` numbers from an existing post for `css/style.css`, `js/main.js` and any other asset.
- **Audio version ("Prefer to listen?" player), every post, no exceptions.** Add the post to `content/audio.json` (`tags`: the industry or job first, then the topic, for example `["restaurant", "tips"]`; `label`: a short chip name of 34 characters or fewer, at least in English), then run `generate_audio.py` on your Mac (it needs the Google key; see the top of that script, and do not put the key in this folder). It makes the English audio (set by `generate_langs` in `content/audio.json`; add `"es"` there when Spanish audio is wanted), places the player under the byline, wires the CSS and JS tags, and fills the "Related audio" row from shared tags. Check the post's narration first: the script reads the title, summary, sections and disclaimer only, so no part of the page text should depend on being seen. Commit the new `assets/audio/*.mp3` files and `content/audio.json`.
- **Canonical URL, one `<h1>`, descriptive image alt text.**
- Do not add a visible "last updated" date. `generate_page_dates.py` and the auto-date workflow add hidden metadata, and the "Updated" line on posts, when a post is really changed.
- The sitemap and IndexNow/Search Console notifications are handled by the build and the admin Search Updates page.

## 5. Checklist before pushing
- [ ] Direct answer in the TL;DR and first section
- [ ] About 1,000 words; 4-7 internal links including the case review page; 2-4 definitions
- [ ] Every legal statement flagged for Corey's review
- [ ] Definitions and examples present
- [ ] Checked at 375px wide: no horizontal scroll, sidebar blocks embedded between sections
- [ ] EN and ES pages, both linked from the toggle
- [ ] Unsplash photo present and loading; icon created; Resources card added
- [ ] Audio: post added to `content/audio.json`, `generate_audio.py` run, player shows under the byline with a Related audio row
- [ ] "Where we help" sentence with the six city links at the end; relevant city page(s) updated
- [ ] Job-specific posts: real examples and legal points for that job (see section 6)
- [ ] Share block directly under the intro; Did You Know shown only as glossary popups
- [ ] No unrelated files staged (never commit the unstaged "blog icons/*" deletions or `pinglelaw-knowledge-base.md`)

## 6. Job- and industry-specific posts (like the workplace bullying series)
- One post per job or industry, titled "<Job> ...? Can You ... in California?" so it matches how that worker searches. Existing series: medical assistants, nurses, caregivers/CNAs, restaurant workers, retail workers, office workers, warehouse workers, construction workers and teachers/school employees.
- Use the same six sections: (1) is it illegal, with an example; (2) harassment as it looks in that job; (3) retaliation for the complaints that job typically raises; (4) a job-specific legal point (for example patient-safety protections for nurses, immigration threats for restaurant and construction workers, quotas for warehouse workers, union deadlines for public school staff); (5) protecting yourself, including what not to copy (patient or student records) and what not to do; (6) options, deadlines, free case review and the "Where we help" sentence.
- Name the specific roles inside the industry (for example servers, line cooks and bussers; pickers, packers and forklift operators), and link to our existing posts for that job (overtime, breaks, tips).
- Mark every statement of law for Corey to verify before the post is promoted.
