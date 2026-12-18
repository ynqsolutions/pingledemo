// Mobile nav toggle
const burgerBtn = document.getElementById('burgerBtn');
const mobileNav = document.getElementById('mobileNav');
const siteHeader = document.querySelector('.site-header');

// The mobile nav panel drops down from below the header rather than
// covering it, so its offset needs to track the header's real rendered
// height (fonts/line-height can shift it slightly) instead of a guess.
// A single measurement at script-parse time isn't reliable on iOS
// Safari: the header can still be a touch shorter than its final size
// (web fonts not yet swapped in) at that point, and Safari's own
// collapsing/expanding address bar changes the visible viewport
// without always firing a plain 'resize' - both left the mobile nav
// (and the burger icon's transform, painted at that same moment)
// looking subtly misaligned until something forced a fresh layout,
// like closing and reopening the tab. Re-measuring after full load,
// once web fonts are ready, on orientation change, and on
// visualViewport's own resize event (the iOS-specific one that fires
// when the address bar shows/hides) covers all of those triggers.
//
// Measures the header's bottom edge (getBoundingClientRect), not just
// its own offsetHeight: .promo-banner sits above the sticky header, so
// while it's still on screen (page not yet scrolled) the header itself
// is pushed down by the banner's height, and the mobile nav needs to
// start below THAT, not just below the header's own height - using
// offsetHeight alone ignored the banner and let the nav panel overlap
// the header. Also re-measured right before the nav opens (see
// openNav), since the banner scrolling away changes this value and the
// periodic triggers above don't include scroll.
function setHeaderHeightVar(){
  if(siteHeader) document.documentElement.style.setProperty('--header-h', siteHeader.getBoundingClientRect().bottom + 'px');
}
setHeaderHeightVar();
window.addEventListener('resize', setHeaderHeightVar);
window.addEventListener('orientationchange', setHeaderHeightVar);
window.addEventListener('load', setHeaderHeightVar);
if(document.fonts && document.fonts.ready){
  document.fonts.ready.then(setHeaderHeightVar);
}
if(window.visualViewport){
  window.visualViewport.addEventListener('resize', setHeaderHeightVar);
}

// overflow:hidden alone doesn't reliably lock background scroll on iOS
// Safari — it can still rubber-band/scroll behind a position:fixed
// overlay via touch, which is what made the mobile nav look
// "positioned incorrectly" (the page underneath had silently scrolled
// while the nav was open, so closing it left everything offset).
// Freezing the body at its current scroll position with position:fixed
// is the standard fix: the page truly can't move while the nav is
// open, and closeNav restores the exact scroll position afterward.
function openNav(){
  setHeaderHeightVar();
  mobileNav.classList.add('open');
  burgerBtn.setAttribute('aria-expanded','true');
  const scrollY = window.scrollY;
  document.body.dataset.scrollLockY = String(scrollY);
  document.body.style.position = 'fixed';
  document.body.style.top = -scrollY + 'px';
  document.body.style.left = '0';
  document.body.style.right = '0';
}
function closeNav(){
  mobileNav.classList.remove('open');
  burgerBtn.setAttribute('aria-expanded','false');
  const scrollY = parseInt(document.body.dataset.scrollLockY || '0', 10);
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.left = '';
  document.body.style.right = '';
  delete document.body.dataset.scrollLockY;
  window.scrollTo(0, scrollY);
}
function toggleNav(){
  if(burgerBtn.getAttribute('aria-expanded') === 'true') closeNav();
  else openNav();
}
if (burgerBtn && mobileNav) {
  burgerBtn.addEventListener('click', toggleNav);
  mobileNav.querySelectorAll('a').forEach(a => a.addEventListener('click', closeNav));
}

// Team polaroids: clicking the photo opens the bio on the back, like turning
// a polaroid over. It only flips back via the "x" on the back or by clicking
// "Attorney Bio" again — not by clicking the photo a second time.
// The cards themselves are static HTML generated from content/team.json by
// generate_cms_sections.py at build time (not fetched client-side — fetch()
// can't read local files when the page is opened directly, e.g. by
// double-clicking it, rather than served over http/https).
document.querySelectorAll('.polaroid-flip[data-flippable]').forEach(card => {
  const open = () => card.classList.add('flipped');
  const close = () => card.classList.remove('flipped');
  const toggle = () => card.classList.toggle('flipped');

  card.addEventListener('click', open);
  card.addEventListener('keydown', (e) => {
    if(e.key === 'Enter' || e.key === ' '){
      e.preventDefault();
      open();
    }
  });

  const trigger = card.closest('.team-card')?.querySelector('[data-flip-trigger]');
  if(trigger){
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      toggle();
    });
  }

  const closeBtn = card.querySelector('[data-flip-close]');
  if(closeBtn){
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      close();
    });
  }
});

// Results page review grid: show the first 6 cards, hide the rest behind
// a "View More Reviews" button. Also gives each card a "Read more" toggle
// when its review text is long enough to get clamped.
(function(){
  const grid = document.getElementById('reviewGrid');
  const moreWrap = document.getElementById('reviewMoreWrap');
  const moreBtn = document.getElementById('reviewMoreBtn');
  if(!grid || !moreBtn) return;

  const INITIAL_COUNT = 6;
  const STEP = 6;
  const cards = [...grid.querySelectorAll('.rr-card')];
  let shown = INITIAL_COUNT;

  function render(){
    cards.forEach((card, i) => card.classList.toggle('rr-hidden', i >= shown));
    if(cards.length <= INITIAL_COUNT){
      moreWrap.classList.add('hidden');
      return;
    }
    moreWrap.classList.remove('hidden');
    moreBtn.textContent = shown >= cards.length ? 'Hide Reviews' : 'View More Reviews';
  }
  render();

  moreBtn.addEventListener('click', () => {
    if(shown >= cards.length){
      shown = INITIAL_COUNT;
      grid.scrollIntoView({ behavior:'smooth', block:'nearest' });
    } else {
      shown = Math.min(shown + STEP, cards.length);
    }
    render();
  });

  cards.forEach(card => {
    const textWrap = card.querySelector('.rr-text-wrap');
    const text = card.querySelector('.rr-text');
    const btn = card.querySelector('.rr-readmore');
    if(!textWrap || !text || !btn) return;
    if(text.scrollHeight > text.clientHeight + 2){
      btn.classList.add('rr-show');
      btn.addEventListener('click', () => {
        const expanded = textWrap.classList.toggle('expanded');
        btn.textContent = expanded ? 'Show less' : 'Read more';
      });
    }
  });
})();

// Client Stories video carousel: drag-to-scroll with arrow buttons and
// fade gradients that appear only when there's more content to reveal.
(function(){
  const track = document.getElementById('csTrack');
  const prevBtn = document.getElementById('csPrev');
  const nextBtn = document.getElementById('csNext');
  const fadeLeft = document.querySelector('.cs-fade-left');
  const fadeRight = document.querySelector('.cs-fade-right');
  if(!track || !prevBtn || !nextBtn) return;

  function cardStep(){
    const card = track.querySelector('.cs-card');
    if(!card) return 300;
    const style = getComputedStyle(track);
    return card.getBoundingClientRect().width + parseFloat(style.gap || 20);
  }

  function updateEdges(){
    const atStart = track.scrollLeft <= 4;
    const atEnd = Math.ceil(track.scrollLeft + track.clientWidth) >= track.scrollWidth - 4;
    prevBtn.disabled = atStart;
    nextBtn.disabled = atEnd;
    if(fadeLeft) fadeLeft.classList.toggle('cs-visible', !atStart);
    if(fadeRight) fadeRight.classList.toggle('cs-visible', !atEnd);
  }

  prevBtn.addEventListener('click', () => track.scrollBy({ left: -cardStep(), behavior:'smooth' }));
  nextBtn.addEventListener('click', () => track.scrollBy({ left: cardStep(), behavior:'smooth' }));
  track.addEventListener('scroll', updateEdges, { passive:true });
  window.addEventListener('resize', updateEdges);
  updateEdges();

  // Mouse drag-to-scroll, and press-and-hold near the edges to keep scrolling
  let isDown = false;
  let dragged = false;
  let startX = 0;
  let startScroll = 0;

  track.addEventListener('pointerdown', (e) => {
    if(e.pointerType === 'touch') return;
    isDown = true;
    dragged = false;
    track.classList.add('dragging');
    startX = e.clientX;
    startScroll = track.scrollLeft;
    track.setPointerCapture(e.pointerId);
  });
  track.addEventListener('pointermove', (e) => {
    if(!isDown) return;
    const delta = e.clientX - startX;
    if(Math.abs(delta) > 4) dragged = true;
    track.scrollLeft = startScroll - delta;
  });
  function endDrag(){
    if(!isDown) return;
    isDown = false;
    track.classList.remove('dragging');
  }
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointerleave', endDrag);
  track.addEventListener('pointercancel', endDrag);
  track.addEventListener('click', (e) => { if(dragged) e.preventDefault(); }, true);
})();

// Settlement tiles: static HTML generated from content/settlements.json by
// generate_cms_sections.py at build time (not fetched client-side — see
// the note above the team-polaroid code for why). View-more shows the
// first 6 tiles, reveals 3 more per click, and collapses back down once
// everything is shown.
function initSettlementViewMore(grid){
  const moreWrap = document.getElementById('settlementMoreWrap');
  const moreBtn = document.getElementById('settlementMoreBtn');
  if(!grid || !moreBtn) return;

  const INITIAL_COUNT = 6;
  const STEP = 3;
  const tiles = [...grid.querySelectorAll('.settlement-tile')];
  let shown = INITIAL_COUNT;

  function render(){
    tiles.forEach((tile, i) => tile.classList.toggle('settlement-hidden', i >= shown));
    if(tiles.length <= INITIAL_COUNT){
      moreWrap.classList.add('hidden');
      return;
    }
    moreWrap.classList.remove('hidden');
    moreBtn.textContent = shown >= tiles.length ? 'Hide Settlements' : 'View More Settlements';
  }
  render();

  moreBtn.addEventListener('click', () => {
    if(shown >= tiles.length){
      shown = INITIAL_COUNT;
      grid.scrollIntoView({ behavior:'smooth', block:'nearest' });
    } else {
      shown = Math.min(shown + STEP, tiles.length);
    }
    render();
  });
}

// Settlement tiles on the Results page: click to flip, like the team
// polaroids, revealing case details on the back. Height is pinned to an
// explicit pixel value (rather than trusting aspect-ratio alone) so the
// box cannot grow when flipped, which some browsers get wrong when a
// 3D-transformed, absolutely-positioned back face is involved. Also called
// after the tiles are rendered from JSON.
function initSettlementFlip(grid){
  const tiles = grid.querySelectorAll('.settlement-tile');
  if(!tiles.length) return;

  function pinHeights(){
    tiles.forEach(tile => {
      const px = tile.offsetWidth + 'px';
      tile.style.height = px;
      const inner = tile.querySelector('.settlement-tile-inner');
      if(inner) inner.style.height = px;
      tile.querySelectorAll('.settlement-face').forEach(face => {
        face.style.height = px;
      });
    });
  }
  // If the settlement amount text runs wide enough to overlap the subject's
  // face, shrink the cutout photo (via .settlement-tight-fit) so the number
  // stays readable and the face stays clear.
  function fitAmountAgainstPhoto(){
    tiles.forEach(tile => {
      const amount = tile.querySelector('.settlement-amount');
      const photo = tile.querySelector('.settlement-photo');
      if(!amount || !photo) return;
      tile.classList.remove('settlement-tight-fit');
      const amountRect = amount.getBoundingClientRect();
      const photoRect = photo.getBoundingClientRect();
      const overlaps = amountRect.right > photoRect.left && amountRect.bottom > photoRect.top;
      if(overlaps) tile.classList.add('settlement-tight-fit');
    });
  }

  function remeasure(){
    pinHeights();
    fitAmountAgainstPhoto();
  }

  remeasure();

  // A window 'resize' listener alone left tiles at a stale height once a
  // drag finished, so the page had to be reloaded to square them up again:
  // pinHeights() reads offsetWidth and then writes height, and doing both
  // inside a resize handler can read a box from before the final layout,
  // leaving the last event of the drag one step behind with nothing after
  // it to correct the result. ResizeObserver instead reports the element's
  // real box after layout, so it can't lag, and it also catches the tiles
  // changing width with no window resize at all (a scrollbar appearing,
  // fonts swapping in, the View More button adding a row).
  //
  // This watches each TILE's own width, not the grid's: .settlement-grid
  // spans its wrapper's width regardless of column count, so crossing a
  // grid-template-columns breakpoint (3 columns -> 2 -> 1) changes every
  // tile's width sharply while barely moving the grid's own outer width -
  // watching the grid was tried first and missed exactly that case, the
  // most common way this bug actually shows up. Guarding on width (not
  // height) still avoids a feedback loop, since pinHeights() only writes
  // height and a tile's inline height, once set, is what decides its own
  // height going forward - not something derived from its own box that
  // would re-trigger this observer.
  if(window.ResizeObserver){
    const lastWidths = new WeakMap();
    const observer = new ResizeObserver(entries => {
      let changed = false;
      entries.forEach(entry => {
        const width = Math.round(entry.contentRect.width);
        if(lastWidths.get(entry.target) !== width){
          lastWidths.set(entry.target, width);
          changed = true;
        }
      });
      if(changed) remeasure();
    });
    tiles.forEach(tile => observer.observe(tile));
  }
  // Kept as a fallback for browsers without ResizeObserver, and because it
  // still covers full-page zoom, which doesn't always change the grid's
  // measured width.
  window.addEventListener('resize', remeasure);

  // Re-check once newly revealed tiles (via the "View More Results" button)
  // actually have real layout, since a hidden tile measures as zero-size —
  // pinHeights() ran once at init while these tiles were still
  // display:none, leaving their height pinned at 0px forever unless
  // re-measured now that they're actually visible. Only react to the
  // "settlement-hidden" class toggle itself, since this same observer
  // would otherwise also catch (and loop on) the settlement-tight-fit /
  // flipped classes it and the click handler set.
  if(grid && window.MutationObserver){
    const observer = new MutationObserver((mutations) => {
      const revealChanged = mutations.some(m => {
        const was = (m.oldValue || '').includes('settlement-hidden');
        const isNow = m.target.classList.contains('settlement-hidden');
        return was !== isNow;
      });
      if(revealChanged){
        // Called directly rather than via requestAnimationFrame: by the
        // time this callback runs the class/display change has already
        // been applied, so offsetWidth is already accurate — and rAF
        // callbacks can be throttled or skipped entirely in a
        // backgrounded tab, which would leave the tile stuck at 0px.
        remeasure();
      }
    });
    observer.observe(grid, { attributes:true, attributeFilter:['class'], attributeOldValue:true, subtree:true });
  }

  tiles.forEach(tile => {
    const open = () => tile.classList.add('flipped');
    const close = () => tile.classList.remove('flipped');

    tile.addEventListener('click', (e) => {
      if(e.target.closest('.settlement-tile-close')){
        e.stopPropagation();
        close();
        return;
      }
      tile.classList.toggle('flipped');
    });
    tile.addEventListener('keydown', (e) => {
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        open();
      }
      if(e.key === 'Escape') close();
    });
  });
}

(function(){
  const grid = document.getElementById('settlementGrid');
  if(!grid) return;
  initSettlementViewMore(grid);
  initSettlementFlip(grid);
})();

// Auto-format any phone-type input as XXX-XXX-XXXX while typing.
document.querySelectorAll('input[type="tel"]').forEach(input => {
  input.addEventListener('input', () => {
    // A leading 1 is the US country code (area codes never start with 1), so drop it
    // instead of letting it push the last digit off the end.
    const digits = input.value.replace(/\D/g, '').replace(/^1/, '').slice(0, 10);
    const part1 = digits.slice(0, 3);
    const part2 = digits.slice(3, 6);
    const part3 = digits.slice(6, 10);
    let formatted = part1;
    if(part2) formatted += '-' + part2;
    if(part3) formatted += '-' + part3;
    const atEnd = input.selectionStart === input.value.length;
    input.value = formatted;
    if(atEnd) input.setSelectionRange(input.value.length, input.value.length);
  });
});

// Language toggle (EN/ES): purely visual — animates which side is "active"
// but does not translate any content.
document.querySelectorAll('.lang-toggle').forEach(toggle => {
  const spans = toggle.querySelectorAll('span');
  spans.forEach(span => {
    span.setAttribute('role', 'button');
    span.setAttribute('tabindex', '0');
    span.setAttribute('aria-pressed', span.classList.contains('active') ? 'true' : 'false');
    function activate(){
      if(span.classList.contains('active')) return;
      spans.forEach(s => {
        s.classList.toggle('active', s === span);
        s.setAttribute('aria-pressed', s === span ? 'true' : 'false');
      });
      span.classList.remove('liquify');
      // Force a reflow so the animation restarts even if it's re-triggered quickly.
      void span.offsetWidth;
      span.classList.add('liquify');
      span.addEventListener('animationend', () => span.classList.remove('liquify'), { once:true });
    }
    span.addEventListener('click', activate);
    span.addEventListener('keydown', (e) => {
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        activate();
      }
    });
  });
});

// Highlight the current page in the desktop and mobile nav
(function(){
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-desktop a, .mobile-nav ul a').forEach(a => {
    const href = a.getAttribute('href');
    if(href === path || (path === 'index.html' && href === 'index.html')){
      a.classList.add('current');
    }
  });
})();

// Reviews carousel: prev/next arrows, native swipe (scroll-snap), and
// autoplay that pauses on hover or manual interaction.
(function(){
  const track = document.getElementById('reviewsTrack');
  const prevBtn = document.getElementById('reviewsPrev');
  const nextBtn = document.getElementById('reviewsNext');
  if(!track || !prevBtn || !nextBtn) return;

  function cardStep(){
    const card = track.querySelector('.review-card');
    if(!card) return 360;
    const style = getComputedStyle(track);
    return card.getBoundingClientRect().width + parseFloat(style.gap || 28);
  }

  function atEnd(){
    return Math.ceil(track.scrollLeft + track.clientWidth) >= track.scrollWidth;
  }

  function next(){
    if(atEnd()){
      track.scrollTo({ left:0, behavior:'smooth' });
    } else {
      track.scrollBy({ left: cardStep(), behavior:'smooth' });
    }
  }
  function prev(){
    if(track.scrollLeft <= 0){
      track.scrollTo({ left: track.scrollWidth, behavior:'smooth' });
    } else {
      track.scrollBy({ left: -cardStep(), behavior:'smooth' });
    }
  }

  nextBtn.addEventListener('click', () => { next(); resumeLater(); });
  prevBtn.addEventListener('click', () => { prev(); resumeLater(); });

  let autoplayId = null;
  let resumeTimeout = null;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function startAutoplay(){
    if(prefersReducedMotion || autoplayId) return;
    autoplayId = setInterval(next, 4500);
  }
  function stopAutoplay(){
    clearInterval(autoplayId);
    autoplayId = null;
  }
  function resumeLater(){
    stopAutoplay();
    clearTimeout(resumeTimeout);
    resumeTimeout = setTimeout(startAutoplay, 6000);
  }

  track.addEventListener('mouseenter', stopAutoplay);
  track.addEventListener('mouseleave', startAutoplay);
  track.addEventListener('touchstart', stopAutoplay, { passive:true });
  track.addEventListener('touchend', resumeLater, { passive:true });

  // Mouse drag-to-scroll (touch already scrolls natively via overflow-x)
  let isDown = false;
  let dragged = false;
  let startX = 0;
  let startScroll = 0;

  track.addEventListener('pointerdown', (e) => {
    if(e.pointerType === 'touch') return;
    isDown = true;
    dragged = false;
    track.classList.add('dragging');
    startX = e.clientX;
    startScroll = track.scrollLeft;
    track.setPointerCapture(e.pointerId);
    stopAutoplay();
  });
  track.addEventListener('pointermove', (e) => {
    if(!isDown) return;
    const delta = e.clientX - startX;
    if(Math.abs(delta) > 4) dragged = true;
    track.scrollLeft = startScroll - delta;
  });
  function endDrag(){
    if(!isDown) return;
    isDown = false;
    track.classList.remove('dragging');
    resumeLater();
  }
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointerleave', endDrag);
  track.addEventListener('pointercancel', endDrag);
  // Prevent the drag from being interpreted as a click/navigation
  track.addEventListener('click', (e) => { if(dragged) e.preventDefault(); }, true);

  startAutoplay();
})();

// Trust badges slider now animates via pure CSS (@keyframes badge-marquee
// in style.css) instead of a JS rAF loop driving scrollLeft — the JS
// version was unreliable on real mobile browsers.

// FAQ accordion (used on faq.html)
document.querySelectorAll('.faq-item').forEach(item => {
  const btn = item.querySelector('.faq-q');
  const answer = item.querySelector('.faq-a');
  if(!btn || !answer) return;
  btn.addEventListener('click', () => {
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach(openItem => {
      if(openItem !== item){
        openItem.classList.remove('open');
        openItem.querySelector('.faq-a').style.maxHeight = null;
      }
    });
    item.classList.toggle('open', !isOpen);
    answer.style.maxHeight = !isOpen ? answer.scrollHeight + 'px' : null;
  });
});

// FAQ "Browse All Questions" dropdown: close on outside click
document.querySelectorAll('.faq-browse details').forEach(details => {
  document.addEventListener('click', (e) => {
    if(details.open && !details.contains(e.target)){
      details.open = false;
    }
  });
});

// Back-to-top button: fades in after scrolling down, scrolls to top on click
const backToTop = document.getElementById('backToTop');
if(backToTop){
  window.addEventListener('scroll', () => {
    backToTop.classList.toggle('visible', window.scrollY > 500);
  });
  backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

// Practice Areas city selector: each city has its own dedicated page
// (e.g. beverly-hills-practice-areas.html) reordered and relinked for that
// city, so switching cities here just navigates to that page.
(function(){
  const citySelect = document.getElementById('cityHeadingSelect');
  if(!citySelect) return;

  const citySlugs = {
    'Fountain Valley': 'fountain-valley',
    'Beverly Hills': 'beverly-hills',
    'San Bernardino': 'san-bernardino',
    'San Diego': 'san-diego',
    'San Francisco': 'san-francisco',
    'Sacramento': 'sacramento',
  };

  citySelect.addEventListener('change', () => {
    const city = citySelect.value;
    const slug = citySlugs[city];
    window.location.href = slug ? `${slug}-practice-areas.html` : 'practice-areas.html';
  });
})();

// Glossary popup: click a defined term to see a short plain-English
// definition in a small popup positioned near the term.
(function(){
  const terms = document.querySelectorAll('.glossary-term');
  if(!terms.length) return;

  const popup = document.createElement('div');
  popup.className = 'glossary-popup';
  const esPage = (document.documentElement.lang || '').toLowerCase().indexOf('es') === 0;
  popup.innerHTML = '<button type="button" class="glossary-close" aria-label="' + (esPage ? 'Cerrar definici\u00f3n' : 'Close definition') + '">&times;</button><div class="glossary-popup-head"><img src="assets/Pingle_HS_Thinking.webp" alt="" class="glossary-popup-photo"><span class="glossary-popup-tag">' + (esPage ? '\u00bfSab\u00eda Que?' : 'Did You Know?') + '</span></div><strong></strong><span class="glossary-popup-text"></span>';
  document.body.appendChild(popup);

  const titleEl = popup.querySelector('strong');
  const textEl = popup.querySelector('.glossary-popup-text');
  let openTerm = null;

  function closePopup(){
    popup.classList.remove('visible');
    openTerm = null;
  }

  function openFor(term){
    titleEl.textContent = term.dataset.term;
    textEl.textContent = term.dataset.def;
    popup.classList.add('visible');
    const rect = term.getBoundingClientRect();
    const popupWidth = popup.offsetWidth || 300;
    let left = rect.left;
    if(left + popupWidth > window.innerWidth - 16) left = window.innerWidth - popupWidth - 16;
    left = Math.max(16, left);
    let top = rect.bottom + 8;
    if(top + popup.offsetHeight > window.innerHeight - 16) top = rect.top - popup.offsetHeight - 8;
    popup.style.left = left + 'px';
    popup.style.top = top + 'px';
    openTerm = term;
  }

  terms.forEach(term => {
    term.addEventListener('click', (e) => {
      e.stopPropagation();
      if(openTerm === term){ closePopup(); }
      else { openFor(term); }
    });
  });

  popup.querySelector('.glossary-close').addEventListener('click', closePopup);

  document.addEventListener('click', (e) => {
    if(popup.classList.contains('visible') && !popup.contains(e.target) && !e.target.classList.contains('glossary-term')){
      closePopup();
    }
  });
  window.addEventListener('scroll', closePopup, { passive: true });
  window.addEventListener('resize', closePopup);
})();

// Glossary term search: type-ahead that jumps straight to the matching entry.
(function(){
  const input = document.getElementById('glossarySearchInput');
  const results = document.getElementById('glossarySearchResults');
  const form = document.getElementById('glossarySearch');
  if(!input || !results || !form) return;

  // Moved from an inline onsubmit="return false" attribute so the CSP
  // script-src can drop 'unsafe-inline'; this is a type-ahead search, so
  // pressing Enter should never actually submit/reload the page.
  form.addEventListener('submit', (e) => e.preventDefault());

  const entries = [...document.querySelectorAll('.glossary-entry')].map(el => ({
    id: el.id,
    name: el.querySelector('h3') ? el.querySelector('h3').textContent.trim() : ''
  })).filter(e => e.name);

  function jumpTo(id){
    results.hidden = true;
    input.value = '';
    window.location.hash = id;
    const target = document.getElementById(id);
    if(target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function render(matches){
    if(!matches.length){
      results.innerHTML = '<div class="glossary-search-empty">No matching terms.</div>';
      results.hidden = false;
      return;
    }
    results.innerHTML = matches.slice(0, 8).map(m => `<a href="#${m.id}" data-id="${m.id}">${m.name}</a>`).join('');
    results.hidden = false;
    results.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        jumpTo(a.dataset.id);
      });
    });
  }

  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    if(!q){ results.hidden = true; return; }
    render(entries.filter(e => e.name.toLowerCase().includes(q)));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim().toLowerCase();
    if(!q) return;
    const exact = entries.find(e => e.name.toLowerCase() === q);
    if(exact){ jumpTo(exact.id); return; }
    const partial = entries.filter(e => e.name.toLowerCase().includes(q));
    if(partial.length) jumpTo(partial[0].id);
  });

  document.addEventListener('click', (e) => {
    if(!form.contains(e.target)) results.hidden = true;
  });
})();

// Resources page: paginate blog cards eight at a time (Back / page numbers / Next),
// and filter by category and industry. The chosen filter and page are remembered
// in sessionStorage so they're restored when a visitor opens a blog post and then
// hits the browser's back button.
(function(){
  const grid = document.getElementById('resourceArticleGrid');
  const pagination = document.getElementById('resourcePagination');
  const prevBtn = document.getElementById('paginationPrev');
  const nextBtn = document.getElementById('paginationNext');
  const numbersWrap = document.getElementById('paginationNumbers');
  const filterNav = document.getElementById('blogCategoryFilter');
  const industryFilter = document.getElementById('industryFilter');
  const industryFilterList = document.getElementById('industryFilterList');
  const industrySummary = industryFilter ? industryFilter.querySelector('summary') : null;
  if(!grid || !pagination || !prevBtn || !nextBtn || !numbersWrap) return;

  const STORAGE_KEY = 'blogCategoryFilter';
  const INDUSTRY_STORAGE_KEY = 'blogIndustryFilter';
  const PAGE_STORAGE_KEY = 'blogArticlesPage';
  const PAGE_SIZE = 8;
  const cards = [...grid.querySelectorAll('.resource-article-card')];

  let currentPage = 1;
  try {
    const savedPage = parseInt(sessionStorage.getItem(PAGE_STORAGE_KEY), 10);
    if(!isNaN(savedPage) && savedPage > 1) currentPage = savedPage;
  } catch(e){}

  let activeFilter = 'all';
  try {
    activeFilter = sessionStorage.getItem(STORAGE_KEY) || 'all';
  } catch(e){}

  let activeIndustry = 'all';
  try {
    activeIndustry = sessionStorage.getItem(INDUSTRY_STORAGE_KEY) || 'all';
  } catch(e){}

  function visibleCards(){
    return cards.filter(card =>
      (activeFilter === 'all' || card.dataset.category === activeFilter) &&
      (activeIndustry === 'all' || card.dataset.industry === activeIndustry)
    );
  }

  function setPage(page){
    currentPage = page;
    try { sessionStorage.setItem(PAGE_STORAGE_KEY, String(currentPage)); } catch(e){}
  }

  function pageNumberList(current, total){
    // Always show first, last, current, and one neighbor on each side; collapse the rest into ellipses.
    const pages = new Set([1, total, current, current - 1, current + 1]);
    const sorted = [...pages].filter(p => p >= 1 && p <= total).sort((a, b) => a - b);
    const out = [];
    let prev = null;
    sorted.forEach(p => {
      if(prev !== null && p - prev > 1) out.push('...');
      out.push(p);
      prev = p;
    });
    return out;
  }

  function renderPaginationControls(totalPages){
    if(totalPages <= 1){
      pagination.classList.add('hidden');
      numbersWrap.innerHTML = '';
      return;
    }
    pagination.classList.remove('hidden');
    prevBtn.disabled = currentPage <= 1;
    nextBtn.disabled = currentPage >= totalPages;

    numbersWrap.innerHTML = '';
    pageNumberList(currentPage, totalPages).forEach(p => {
      if(p === '...'){
        const span = document.createElement('span');
        span.className = 'pagination-ellipsis';
        span.textContent = '...';
        numbersWrap.appendChild(span);
        return;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pagination-num' + (p === currentPage ? ' is-active' : '');
      btn.textContent = String(p);
      btn.setAttribute('aria-label', `Page ${p}`);
      if(p === currentPage) btn.setAttribute('aria-current', 'page');
      btn.addEventListener('click', () => {
        if(p === currentPage) return;
        setPage(p);
        render(true);
      });
      numbersWrap.appendChild(btn);
    });
  }

  function render(animate){
    const visible = visibleCards();
    const visibleSet = new Set(visible);
    const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
    if(currentPage > totalPages) currentPage = totalPages;
    if(currentPage < 1) currentPage = 1;

    const pageStart = (currentPage - 1) * PAGE_SIZE;
    const pageEnd = pageStart + PAGE_SIZE;

    cards.forEach(card => {
      const wasFilteredOut = card.classList.contains('resource-article-filtered-out');
      const isMatch = visibleSet.has(card);
      card.classList.toggle('resource-article-filtered-out', !isMatch);
      if(animate && isMatch && wasFilteredOut){
        card.classList.remove('resource-article-entering');
        void card.offsetWidth;
        card.classList.add('resource-article-entering');
      }
    });
    visible.forEach((card, i) => {
      const onPage = i >= pageStart && i < pageEnd;
      const wasHidden = card.classList.contains('resource-article-hidden');
      card.classList.toggle('resource-article-hidden', !onPage);
      if(animate && onPage && wasHidden){
        card.classList.remove('resource-article-entering');
        void card.offsetWidth;
        card.classList.add('resource-article-entering');
      }
    });

    renderPaginationControls(totalPages);
    revealIcons(visible.slice(pageStart, pageEnd), visible.slice(pageEnd, pageEnd + PAGE_SIZE));
  }

  // The article icons arrive one by one, which looked like a stutter. Show a
  // shimmer in their place until every icon on this page is ready, then fade
  // them all in together. The next page's icons are fetched quietly afterwards.
  const iconCache = {};
  let iconRun = 0;
  function iconUrl(card){
    const el = card.querySelector('.resource-article-icon');
    const m = el && /url\(["']?([^"')]+)["']?\)/.exec(el.getAttribute('style') || '');
    return m ? m[1] : '';
  }
  function loadIcon(url){
    if(!iconCache[url]) iconCache[url] = new Promise(done => {
      const img = new Image();
      img.onload = img.onerror = done;
      img.src = url;
      if(img.complete) done();
    });
    return iconCache[url];
  }
  function revealIcons(pageCards, nextCards){
    const run = ++iconRun;
    const urls = pageCards.map(iconUrl).filter(Boolean);
    grid.classList.remove('icons-in');
    grid.classList.add('icons-loading');
    const timeout = new Promise(done => setTimeout(done, 5000));
    Promise.race([ Promise.all(urls.map(loadIcon)), timeout ]).then(() => {
      if(run !== iconRun) return;
      grid.classList.remove('icons-loading');
      grid.classList.add('icons-in');
      setTimeout(() => { if(run === iconRun) grid.classList.remove('icons-in'); }, 600);
      setTimeout(() => nextCards.map(iconUrl).filter(Boolean).forEach(loadIcon), 300);
    });
  }

  if(filterNav){
    const btn = filterNav.querySelector(`button[data-filter="${activeFilter}"]`);
    if(btn){
      filterNav.querySelectorAll('button[data-filter]').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
    }
  }
  if(industryFilterList){
    const ibtn = industryFilterList.querySelector(`button[data-industry="${activeIndustry}"]`);
    if(ibtn){
      industryFilterList.querySelectorAll('button[data-industry]').forEach(b => b.classList.remove('is-active'));
      ibtn.classList.add('is-active');
    }
    if(industrySummary && activeIndustry !== 'all'){
      industrySummary.textContent = `Industry: ${activeIndustry}`;
    }
  }
  render(false);

  prevBtn.addEventListener('click', () => {
    if(currentPage <= 1) return;
    setPage(currentPage - 1);
    render(true);
  });

  nextBtn.addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(visibleCards().length / PAGE_SIZE));
    if(currentPage >= totalPages) return;
    setPage(currentPage + 1);
    render(true);
  });

  // Mobile-only: swipe left/right across the article grid to move between pages.
  const isTouchDevice = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  if(isTouchDevice){
    let touchStartX = null;
    let touchStartY = null;
    grid.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
    }, { passive:true });
    grid.addEventListener('touchend', (e) => {
      if(touchStartX === null) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;
      if(Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5){
        if(dx < 0) nextBtn.click();
        else prevBtn.click();
      }
    }, { passive:true });
  }

  if(filterNav){
    filterNav.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-filter]');
      if(!btn) return;
      filterNav.querySelectorAll('button[data-filter]').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeFilter = btn.dataset.filter;
      try { sessionStorage.setItem(STORAGE_KEY, activeFilter); } catch(e){}
      setPage(1);
      render(true);
    });
  }

  if(industryFilterList){
    industryFilterList.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-industry]');
      if(!btn) return;
      industryFilterList.querySelectorAll('button[data-industry]').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeIndustry = btn.dataset.industry;
      try { sessionStorage.setItem(INDUSTRY_STORAGE_KEY, activeIndustry); } catch(e){}
      if(industrySummary){
        industrySummary.textContent = activeIndustry === 'all' ? 'Find Your Industry' : `Industry: ${activeIndustry}`;
      }
      if(industryFilter) industryFilter.open = false;
      setPage(1);
      render(true);
    });
  }
})();

// Learn & Play mascot: loops the lasso-spin sway sheet continuously. The
// carousel below repeats the same game screen in several slides, so this
// animates every .retro-dancer instance on the page, not just the first.
(function(){
  const dancers = document.querySelectorAll('.retro-dancer');
  if(!dancers.length) return;

  const SCALE = 0.5;
  const FRAME = { w: Math.round(384 * SCALE), h: Math.round(256 * SCALE) };
  const frames = [0, 1, 2, 3].map(c => ({ x: -c * FRAME.w, y: 0 }));

  dancers.forEach(dancer => {
    dancer.style.backgroundImage = "url('assets/Animations/character_lasso_sway.webp')";
    dancer.style.backgroundSize = '768px 512px';
    dancer.style.width = FRAME.w + 'px';
    dancer.style.height = FRAME.h + 'px';
  });

  let step = 0;
  setInterval(() => {
    const f = frames[step % frames.length];
    dancers.forEach(dancer => {
      dancer.style.backgroundPosition = f.x + 'px ' + f.y + 'px';
    });
    step++;
  }, 220);
})();

// Learn & Play carousel: center slide large and in focus, neighboring slides
// smaller and faded off to each side. Navigable by arrow buttons or a swipe
// gesture on touch devices. Positions are computed as the shortest signed
// distance around the circular slide order, so stepping past the last slide
// wraps smoothly back to the first with no jump, an endless loop either way.
(function(){
  const track = document.getElementById('lpCarouselTrack');
  const prevBtn = document.getElementById('lpCarouselPrev');
  const nextBtn = document.getElementById('lpCarouselNext');
  if(!track || !prevBtn || !nextBtn) return;

  const slides = [...track.querySelectorAll('.lp-carousel-slide')];
  if(!slides.length) return;

  let active = 0;
  const n = slides.length;

  function circularOffset(i){
    let offset = (i - active) % n;
    if(offset > n / 2) offset -= n;
    if(offset < -n / 2) offset += n;
    return offset;
  }

  function render(){
    slides.forEach((slide, i) => {
      const offset = circularOffset(i);
      const abs = Math.abs(offset);
      if(abs > 2){
        slide.style.display = 'none';
        return;
      }
      slide.style.display = '';
      const scale = 1 - abs * 0.36;
      const opacity = 1 - abs * 0.5;
      slide.style.transform = `translate(-50%, -50%) translateX(${offset * 78}%) scale(${scale})`;
      slide.style.opacity = String(opacity);
      slide.style.zIndex = String(10 - abs);
      slide.style.pointerEvents = offset === 0 ? 'auto' : 'none';
    });
  }
  render();

  function go(delta){
    active = (active + delta + n) % n;
    render();
  }
  prevBtn.addEventListener('click', () => go(-1));
  nextBtn.addEventListener('click', () => go(1));

  let touchStartX = null;
  track.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
  }, { passive:true });
  track.addEventListener('touchend', (e) => {
    if(touchStartX === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if(Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  }, { passive:true });
})();

// Blog posts: mobile-only swipe left/right to move to the next/previous article.
(function(){
  const prevHref = document.body.dataset.prevPost;
  const nextHref = document.body.dataset.nextPost;
  if(!prevHref && !nextHref) return;

  const isTouchDevice = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  if(!isTouchDevice) return;

  let touchStartX = null;
  let touchStartY = null;
  document.addEventListener('touchstart', (e) => {
    // A swipe that starts in the audio player (the related-audio chips, the
    // progress bar) belongs to the player, not to the page.
    if(e.target && e.target.closest && e.target.closest('.ap')){
      touchStartX = null;
      touchStartY = null;
      return;
    }
    const t = e.touches[0];
    touchStartX = t.clientX;
    touchStartY = t.clientY;
  }, { passive:true });
  document.addEventListener('touchend', (e) => {
    if(touchStartX === null) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;
    touchStartX = null;
    touchStartY = null;
    if(Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5){
      if(dx < 0 && nextHref) window.location.href = nextHref;
      else if(dx > 0 && prevHref) window.location.href = prevHref;
    }
  }, { passive:true });
})();

// Results page: clicking any star opens a modal offering Google/Yelp/Avvo
// review links for the selected office location, plus a contact-us fallback.
// Every rating opens the same modal (no gating by star count).
(function(){
  const modal = document.getElementById('reviewModal');
  const triggers = document.querySelectorAll('.rr-star, .rr-platform-trigger');
  if(!modal || !triggers.length) return;

  const citySelect = document.getElementById('reviewCitySelect');
  const googleLink = document.getElementById('reviewGoogleLink');
  const yelpLink = document.getElementById('reviewYelpLink');

  const REVIEW_LINKS = {
    'fountain-valley': {
      google: 'https://g.page/r/CfsedGB7JjfsEAI/review',
      yelp: 'https://www.yelp.com/biz/law-office-of-corey-a-pingle-fountain-valley-7'
    },
    'beverly-hills': {
      google: 'https://g.page/r/CbSbcWXLg-9UEAI/review',
      yelp: 'https://www.yelp.com/biz/law-office-of-corey-a-pingle-beverly-hills-2'
    },
    'san-bernardino': {
      google: null,
      yelp: 'https://www.yelp.com/biz/law-office-of-corey-a-pingle-san-bernardino'
    },
    'san-diego': {
      google: 'https://www.google.com/search?q=san+diego+law+offices+of+corey+pingle&oq=san+diego+law+offices+of+corey+pingle&gs_lcrp=EgZjaHJvbWUyBggAEEUYOTIHCAEQIRigATIHCAIQIRiPAjIHCAMQIRiPAjIHCAQQIRiPAtIBCDQxOTJqMGo3qAIAsAIA&sourceid=chrome&source=chrome.ob&ie=UTF-8#lrd=0x80d955fffd89aca9:0xdb91edd75f40fb36,3,,,,',
      yelp: 'https://www.yelp.com/biz/law-office-of-corey-a-pingle-san-diego'
    },
    'san-francisco': {
      google: null,
      yelp: null
    },
    'sacramento': {
      google: 'https://g.page/r/CZP-pv5CbUnIEAI/review',
      yelp: 'https://www.yelp.com/biz/law-office-of-corey-a-pingle-sacramento-3'
    }
  };

  function updateLinks(){
    const links = REVIEW_LINKS[citySelect.value] || {};
    if(links.google){ googleLink.href = links.google; googleLink.style.display = ''; }
    else { googleLink.style.display = 'none'; }
    if(links.yelp){ yelpLink.href = links.yelp; yelpLink.style.display = ''; }
    else { yelpLink.style.display = 'none'; }
  }

  function openModal(){
    updateLinks();
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeModal(){
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  triggers.forEach(trigger => trigger.addEventListener('click', openModal));
  citySelect.addEventListener('change', updateLinks);
  modal.querySelectorAll('[data-modal-close]').forEach(el => el.addEventListener('click', closeModal));
  document.addEventListener('keydown', (e) => {
    if(e.key === 'Escape' && modal.classList.contains('open')) closeModal();
  });
})();

// Footer newsletter form: submits to Netlify Forms via fetch() (so we can
// swap in a friendly inline status line instead of a full page reload)
// rather than letting the browser do a native POST/reload. Moved here from
// an inline onsubmit="" attribute so the CSP script-src can drop
// 'unsafe-inline'.
// Date shown on form notification emails: "Monday, October 5, 2026" (the firm's time zone).
function formatFormDate(d){
  return (d || new Date()).toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}
// Fills the hidden submittedDate field of any form just before it is sent.
document.addEventListener('submit', function(e){
  const f = e.target && e.target.querySelector ? e.target.querySelector('input[name="submittedDate"]') : null;
  if(f) f.value = formatFormDate();
}, true);

function encodeFormData(data){
  return Object.keys(data)
    .map(key => encodeURIComponent(key) + '=' + encodeURIComponent(data[key]))
    .join('&');
}
document.querySelectorAll('.footer-newsletter').forEach(form => {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const status = form.querySelector('.newsletter-status');
    const data = Object.fromEntries(new FormData(form).entries());
    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: encodeFormData(data)
    })
      .then(() => {
        if(status) status.textContent = 'Thanks for subscribing.';
        form.reset();
      })
      .catch(() => {
        if(status) status.textContent = 'Something went wrong. Please try again.';
      });
  });
});

// Contact page forms (English and Spanish): same pattern as the newsletter form
// above. Only a submission the server accepted is reported to Google Analytics
// as contact_us (imported into Google Ads as a conversion). No form contents are sent.
(function(){
  const form = document.querySelector('form[name="contact"], form[name="contact-es"]');
  if(!form) return;
  const es = form.getAttribute('name') === 'contact-es';
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const status = form.querySelector('.contact-form-status');
    const submitBtn = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form).entries());
    if(submitBtn) submitBtn.setAttribute('disabled', 'true');
    if(status) status.textContent = es ? 'Enviando...' : 'Sending...';
    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: encodeFormData(data)
    })
      .then((res) => {
        if(!res.ok) throw new Error('status ' + res.status);
        if(typeof gtag === 'function' && !data['contact-bot-field']) gtag('event', 'contact_us');
        if(status) status.textContent = es ? 'Gracias, su mensaje ha sido enviado.' : 'Thanks, your message has been sent.';
        form.reset();
      })
      .catch(() => {
        if(status) status.textContent = es ? 'Algo salió mal. Inténtelo de nuevo o llámenos.' : 'Something went wrong. Please try again or call us directly.';
      })
      .finally(() => {
        if(submitBtn) submitBtn.removeAttribute('disabled');
      });
  });
})();

// Calculator/template hero "Back to Tools & Templates" link: if the
// visitor arrived from the full all-tools-and-templates.html directory
// rather than the resources.html teaser grid, point the link (and its
// label) back at that directory instead so "back" actually goes back.
// The directory page sets a sessionStorage flag right before a tile
// navigates away (more reliable than document.referrer, which some
// browsers/extensions strip even for same-origin navigation); referrer
// is kept only as a fallback for that edge case.
(function(){
  const backLink = document.querySelector('.calc-hero-back-link');
  if(!backLink) return;
  let cameFromDirectory = false;
  try {
    if(sessionStorage.getItem('toolsDirectoryVisited') === '1'){
      cameFromDirectory = true;
      sessionStorage.removeItem('toolsDirectoryVisited');
    }
  } catch(e){}
  if(!cameFromDirectory && document.referrer && document.referrer.indexOf('all-tools-and-templates.html') !== -1){
    cameFromDirectory = true;
  }
  if(cameFromDirectory){
    backLink.href = 'all-tools-and-templates.html';
    backLink.textContent = '← Back to All Tools & Templates';
  }
})();

// Hero video controls: play/pause + mute/unmute toggles. State always
// resets to the default (playing, muted) on each page load/visit.
(function(){
  const frame = document.getElementById('heroVideoFrame');
  if(!frame) return;
  const video = frame.querySelector('.hero-video');
  const playBtn = frame.querySelector('.hero-video-play');
  const muteBtn = frame.querySelector('.hero-video-mute');
  if(!video || !playBtn || !muteBtn) return;

  // Icons always follow the video's real state.
  function paint(){
    const paused = video.paused;
    playBtn.querySelector('.icon-pause').style.display = paused ? 'none' : '';
    playBtn.querySelector('.icon-play').style.display = paused ? '' : 'none';
    playBtn.setAttribute('aria-label', paused ? 'Play video' : 'Pause video');
    playBtn.setAttribute('aria-pressed', String(paused));
  }

  // Autoplay on mute at page load. Ask as early as possible and again whenever
  // the browser says the video can play. A phone that insists on a gesture
  // before any video starts gets one more try on the visitor's first tap or
  // the end of a scroll. A visitor who paused it keeps it paused.
  let userPaused = false;
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  // Once the visitor has used the sound button, their choice stands: automatic
  // start-up attempts must never switch the sound back off (that made "unmute"
  // look like it did nothing).
  let soundChosen = false;
  function tryPlay(){
    if(userPaused || !video.paused) return;
    if(!soundChosen) video.muted = true;
    const r = video.play();
    if(r && r.catch) r.catch(paint);
  }
  playBtn.addEventListener('click', function(){
    if(video.paused){
      userPaused = false;
      video.play();
    } else {
      userPaused = true;
      video.pause();
    }
  });
  video.addEventListener('play', paint);
  video.addEventListener('pause', paint);
  // Once through only: scrolling, tapping or the sound button must not restart it. The play button does.
  video.addEventListener('ended', function(){ userPaused = true; });
  ['loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough'].forEach(function(type){
    video.addEventListener(type, tryPlay);
  });
  window.addEventListener('pageshow', tryPlay);
  window.addEventListener('load', tryPlay);
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) tryPlay(); });
  // A tap on the video's own buttons is not a "start it" tap. Without this, the
  // tap's touchend started the video and the same tap's click then paused it
  // again, so the play button needed two presses.
  function onGesture(e){
    if(e.target && e.target.closest && e.target.closest('.hero-video-controls')) return;
    tryPlay();
  }
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(function(type){
    document.addEventListener(type, onGesture, { passive: true });
  });
  paint();
  tryPlay();

  // The card fades in over about a second, and some browsers refuse to autoplay
  // a video that is still transparent or not yet in view. Keep asking for the
  // first ten seconds, and the moment the card is on screen.
  video.closest('.video-card') && video.closest('.video-card').addEventListener('animationend', tryPlay);
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(entries){
      if(entries.some(function(e){ return e.isIntersecting; })) tryPlay();
    }, { threshold: [0.25, 0.6] }).observe(frame);
  }
  let tries = 0;
  const retry = setInterval(function(){
    if(!video.paused || userPaused || ++tries > 20){ clearInterval(retry); return; }
    tryPlay();
  }, 500);

  // The sound button always shows the video's real state.
  function paintSound(){
    muteBtn.querySelector('.icon-muted').style.display = video.muted ? '' : 'none';
    muteBtn.querySelector('.icon-unmuted').style.display = video.muted ? 'none' : '';
    muteBtn.setAttribute('aria-label', video.muted ? 'Unmute video' : 'Mute video');
    muteBtn.setAttribute('aria-pressed', String(video.muted));
  }
  video.addEventListener('volumechange', paintSound);
  muteBtn.addEventListener('click', function(){
    soundChosen = true;
    video.muted = !video.muted;
    if(!video.muted && video.paused && !userPaused){
      video.play();   // turning the sound on also starts a video the phone held back
    }
    paintSound();
  });
})();

// Blog article "Share this article" row. The buttons were static
// href="#" placeholders with no behavior wired up - data-share attributes
// (copy/facebook/x/linkedin/email/reddit) were added alongside each one
// so this handler doesn't have to guess intent from icon shape or the
// aria-label text, which differs between the English and Spanish posts.
(function(){
  const buttons = document.querySelectorAll('.blog-share-btn[data-share]');
  if(!buttons.length) return;

  const pageUrl = location.href;
  const pageTitle = document.title.replace(/\s*\|\s*Pingle Law\s*$/, '');

  function openShareWindow(url){
    window.open(url, '_blank', 'noopener,noreferrer,width=600,height=500');
  }

  async function copyLink(btn){
    try {
      await navigator.clipboard.writeText(pageUrl);
    } catch(e){
      // Clipboard API unavailable (older browser, non-HTTPS, or denied
      // permission) - fall back to a hidden textarea + execCommand.
      const ta = document.createElement('textarea');
      ta.value = pageUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch(e2){}
      document.body.removeChild(ta);
    }
    btn.classList.add('copied');
    window.clearTimeout(btn._copiedTimer);
    btn._copiedTimer = window.setTimeout(function(){
      btn.classList.remove('copied');
    }, 1800);
  }

  buttons.forEach(function(btn){
    btn.addEventListener('click', function(e){
      e.preventDefault();
      const type = btn.getAttribute('data-share');
      const encodedUrl = encodeURIComponent(pageUrl);
      const encodedTitle = encodeURIComponent(pageTitle);
      switch(type){
        case 'copy':
          copyLink(btn);
          break;
        case 'facebook':
          openShareWindow('https://www.facebook.com/sharer/sharer.php?u=' + encodedUrl);
          break;
        case 'x':
          openShareWindow('https://twitter.com/intent/tweet?url=' + encodedUrl + '&text=' + encodedTitle);
          break;
        case 'linkedin':
          openShareWindow('https://www.linkedin.com/sharing/share-offsite/?url=' + encodedUrl);
          break;
        case 'email':
          location.href = 'mailto:?subject=' + encodedTitle + '&body=' + encodedUrl;
          break;
        case 'reddit':
          openShareWindow('https://www.reddit.com/submit?url=' + encodedUrl + '&title=' + encodedTitle);
          break;
      }
    });
  });
})();

// Announcement banner: slides out to the left and the next one slides in
// from the right (generated by generate_cms_sections.py from
// content/announcement.json) instead of the old continuously-scrolling
// ticker. No prev/next controls - it only ever advances on its own. A
// single real message is duplicated by the generator into two identical
// slides so this still visibly cycles instead of sitting static.
//
// Resting (non-active, non-leaving) slides sit off-screen to the right,
// ready to be the next arrival - see .promo-banner-slide's default
// transform in css/style.css. Advancing adds .is-leaving to the outgoing
// slide (animates it off to the left) and .is-active to the incoming one
// (animates it in from the right); .is-leaving is removed once that
// transition ends so the slide resets to its off-screen-right resting
// spot, ready for its next turn.
(function(){
  const slides = document.querySelectorAll('.promo-banner-slide');
  if(slides.length < 2) return;
  const SLIDE_MS = 6000;
  const TRANSITION_MS = 1100;
  let index = 0;
  setInterval(function(){
    const outgoing = slides[index];
    outgoing.classList.remove('is-active');
    outgoing.classList.add('is-leaving');
    setTimeout(function(){
      outgoing.classList.remove('is-leaving');
    }, TRANSITION_MS);
    index = (index + 1) % slides.length;
    slides[index].classList.add('is-active');
  }, SLIDE_MS);
})();

// Hide the mobile sticky CTA bar while the on-screen keyboard is open.
// It's position:fixed;bottom:0, which on iOS Safari gets measured
// against the LAYOUT viewport - when the keyboard opens, that viewport
// still doesn't shrink the way the actually-visible area does, so the
// bar (and the browser's own floating address-bar pill) end up
// rendered stacked awkwardly right above the keyboard instead of at the
// real bottom of the screen, with taps landing in the wrong place and a
// stretch of blank space left where the bar used to be. Any page with
// both this bar and a text field can hit it, not just one form - simply
// hiding the bar for as long as a field is focused sidesteps the whole
// mess and is standard practice for sticky bottom bars + iOS keyboards.
(function(){
  const bar = document.querySelector('.mobile-sticky-cta');
  if(!bar) return;
  const isFieldEl = el => el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.type !== 'checkbox' && el.type !== 'radio' && el.type !== 'button' && el.type !== 'submit';
  document.addEventListener('focusin', e => { if(isFieldEl(e.target)) document.body.classList.add('kb-open'); });
  document.addEventListener('focusout', e => { if(isFieldEl(e.target)) document.body.classList.remove('kb-open'); });
})();

// Metallic shine animation on tap for the mobile sticky CTA buttons
// (.shine-sweep already gives them the gradient; see css/style.css for
// why a plain :active-driven sweep can get cut short by a quick tap -
// .is-shining plays it as a real animation instead, so a click always
// gets the full sweep). Re-triggering the animation on a second tap
// needs the class removed and re-added on a fresh frame - just adding
// it again while already present wouldn't restart a running animation.
(function(){
  const SHINE_MS = 700;
  document.querySelectorAll('.mobile-sticky-btn.shine-sweep').forEach(btn => {
    let resetTimer = null;
    btn.addEventListener('click', () => {
      btn.classList.remove('is-shining');
      void btn.offsetWidth; // force reflow so the re-add below restarts the animation
      btn.classList.add('is-shining');
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => btn.classList.remove('is-shining'), SHINE_MS);
    });
  });
})();


// Blog posts on tablets and phones: instead of stacking the sidebar (help card,
// tools banner, related articles) at the very bottom, embed each block between
// the article's sections. On wide screens everything goes back to the sidebar.
(function(){
  const sidebar = document.querySelector('.blog-layout .blog-sidebar');
  const article = document.querySelector('.blog-layout .blog-main');
  if(!sidebar || !article || !window.matchMedia) return;
  const blocks = Array.prototype.slice.call(sidebar.children);
  if(!blocks.length) return;
  const mq = window.matchMedia('(max-width: 1080px)');
  let embedded = false;

  // Mobile replacement for the "Need Legal Help?" card: a plain CTA box in the
  // style of the site's closing call to action (no pointing photo covering text).
  function buildCtaBox(card){
    const es = (document.documentElement.lang || '').toLowerCase().indexOf('es') === 0;
    const h = card.querySelector('h3'), p = card.querySelector('p'), a = card.querySelector('a');
    const box = document.createElement('div');
    box.className = 'blog-cta-box';
    const eyebrow = document.createElement('span'); eyebrow.className = 'blog-cta-eyebrow'; eyebrow.textContent = es ? 'Consulta gratuita' : 'Free case review';
    const h2 = document.createElement('h3'); h2.textContent = h ? h.textContent : (es ? '\u00bfNecesita ayuda legal?' : 'Need Legal Help?');
    const para = document.createElement('p'); para.textContent = p ? p.textContent : '';
    const btn = document.createElement('a'); btn.className = 'btn btn-gold'; btn.href = a ? a.getAttribute('href') : 'case-review.html'; btn.textContent = a ? a.textContent : 'Free Case Review';
    box.appendChild(eyebrow); box.appendChild(h2); box.appendChild(para); box.appendChild(btn);
    return box;
  }

  function embed(){
    let sections = Array.prototype.slice.call(article.querySelectorAll('.blog-sign'));
    if(sections.length < 2) sections = Array.prototype.slice.call(article.querySelectorAll(':scope > h2, :scope > .blog-section'));
    const end = article.querySelector('.article-disclaimer') || article.querySelector('.blog-share');
    const n = sections.length;
    // help card ~1/3 through, banner ~2/3 through, related articles after the last section
    const slots = n >= 3 ? [Math.ceil(n / 3) - 1, Math.ceil(2 * n / 3) - 1, n - 1] : [n - 1, n - 1, n - 1];
    const after = {};
    blocks.forEach(function(b, i){
      const slot = blocks.length === 1 ? slots[2] : Math.min(i, 2) === 0 ? slots[0] : (i === blocks.length - 1 ? slots[2] : slots[1]);
      const wrap = document.createElement('div');
      wrap.className = 'blog-embed';
      wrap.appendChild(b);
      if(b.classList.contains('blog-help-card')) wrap.appendChild(buildCtaBox(b));
      (after[slot] = after[slot] || []).push(wrap);
    });
    Object.keys(after).forEach(function(k){
      const anchor = sections[Number(k)];
      let ref = anchor ? anchor.nextSibling : null;
      after[k].forEach(function(w){
        if(anchor && anchor.parentNode) anchor.parentNode.insertBefore(w, ref);
        else if(end && end.parentNode) end.parentNode.insertBefore(w, end);
        else article.appendChild(w);
      });
    });
    embedded = true;
  }
  function restore(){
    blocks.forEach(function(b){
      const wrap = b.parentNode;
      sidebar.appendChild(b);
      if(wrap && wrap.classList && wrap.classList.contains('blog-embed') && wrap.parentNode) wrap.parentNode.removeChild(wrap);
    });
    embedded = false;
  }
  function sync(){
    if(mq.matches && !embedded) embed();
    else if(!mq.matches && embedded) restore();
  }
  sync();
  if(mq.addEventListener) mq.addEventListener('change', sync); else if(mq.addListener) mq.addListener(sync);
})();

// Jelly stretch on toggles: accessibility-widget toggles, switches,
// pressed/expanded buttons and the menu button squash and spring back when
// used. Respects prefers-reduced-motion (CSS turns the animation off).
// The EN/ES language switches have their own sliding pill (below).
(function(){
  const SEL = '.a11y-icon-toggle, .a11y-btn, .a11y-group-toggle, [aria-pressed]:not(.lang-toggle *):not(.a11y-lang-toggle *), .calc-toggle, .burger';
  function jelly(el){
    el.classList.remove('jelly');
    void el.offsetWidth; // restart the animation if it is triggered again quickly
    el.classList.add('jelly');
    el.addEventListener('animationend', function(){ el.classList.remove('jelly'); }, { once:true });
  }
  document.addEventListener('click', function(e){
    const el = e.target && e.target.closest ? e.target.closest(SEL) : null;
    if(el) jelly(el);
  }, true);

  // Language switch: the gold pill slides (and stretches like jelly) from the
  // current language to the other one, and the page changes only after it
  // lands, so the animation is always seen.
  const SLIDE_MS = 620;
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.addEventListener('click', function(e){
    const link = e.target && e.target.closest ? e.target.closest('.lang-toggle a, .a11y-lang-toggle a') : null;
    if(!link || !link.getAttribute('href') || link.target === '_blank') return;
    if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const box = link.closest('.lang-toggle, .a11y-lang-toggle');
    const from = box.querySelector('.active');
    if(!from || from === link || reduce() || !box.animate) return; // go straight there
    e.preventDefault();
    if(box.dataset.sliding) return;
    box.dataset.sliding = '1';
    const href = link.href;

    const fromBg = getComputedStyle(from).backgroundColor;
    const boxRect = box.getBoundingClientRect();
    const place = (el) => {
      const b = el.getBoundingClientRect();
      return { l: b.left - boxRect.left - box.clientLeft, t: b.top - boxRect.top - box.clientTop, w: b.width, h: b.height };
    };
    const A = place(from), B = place(link);
    let thumb = box.querySelector('.lang-thumb');
    if(!thumb){
      thumb = document.createElement('span');
      thumb.className = 'lang-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      box.insertBefore(thumb, box.firstChild);
    }
    thumb.style.background = fromBg;
    thumb.style.top = A.t + 'px';
    thumb.style.height = A.h + 'px';
    thumb.style.left = A.l + 'px';
    thumb.style.width = A.w + 'px';
    box.classList.add('has-thumb');

    const L = Math.min(A.l, B.l), R = Math.max(A.l + A.w, B.l + B.w);
    const anim = thumb.animate([
      { left: A.l + 'px', width: A.w + 'px', transform: 'scale(1,1)', offset: 0 },
      { left: L + 'px', width: (R - L) + 'px', transform: 'scale(1,.8)', offset: .38, easing: 'cubic-bezier(.3,.9,.4,1)' },
      { left: B.l + 'px', width: B.w + 'px', transform: 'scale(1.14,.9)', offset: .7 },
      { left: B.l + 'px', width: B.w + 'px', transform: 'scale(.96,1.08)', offset: .86 },
      { left: B.l + 'px', width: B.w + 'px', transform: 'scale(1,1)', offset: 1 }
    ], { duration: SLIDE_MS, easing: 'ease-out', fill: 'forwards' });
    // text colors follow the pill
    setTimeout(function(){ from.classList.remove('active'); link.classList.add('active'); }, Math.round(SLIDE_MS * .3));
    let gone = false;
    const go = function(){ if(gone) return; gone = true; window.location.href = href; };
    anim.finished.then(function(){ setTimeout(go, 90); }, go);
    // Safety net: never leave the visitor stuck if animations are paused
    // (for example a background tab).
    setTimeout(go, SLIDE_MS + 400);
  }, true);
})();

// ============ In-article links ("In This Article") ============
// Land each section's title just below the sticky header. The browser's
// own anchor jump aims at the section box with no header offset, and lazy
// images / the sidebar blocks moved in between sections on smaller screens
// can shift the page mid-scroll, so aim at the title and re-aim once the
// scroll settles. Also handles opening a post with #pt-N in the URL.
(function(){
  const toc = document.querySelector('.blog-toc');
  if(!toc) return;
  const header = document.querySelector('.site-header');
  function targetY(id){
    const sec = document.getElementById(id);
    if(!sec) return null;
    // the title, or the section number badge when it sits above the title (phones)
    const parts = [sec.querySelector('.blog-sign-num'), sec.querySelector('h2')].filter(Boolean);
    const top = parts.length ? Math.min.apply(null, parts.map(function(el){ return el.getBoundingClientRect().top; })) : sec.getBoundingClientRect().top;
    const offset = (header ? header.offsetHeight : 0) + 16;
    return Math.max(0, top + window.scrollY - offset);
  }
  function aim(id, smooth){
    const y = targetY(id);
    if(y !== null) window.scrollTo({ top: y, behavior: smooth ? 'smooth' : 'instant' });
  }
  // Smooth-scroll to the section, then keep re-aiming (instantly) until the
  // page stops changing height, for up to 4 seconds. Lazy images are loaded
  // right away so the page settles quickly. Any wheel, touch or key input
  // from the visitor stops the re-aiming.
  let run = 0;
  function aimAndSettle(id){
    const mine = ++run;
    let stopped = false;
    const stop = function(){ stopped = true; };
    ['wheel', 'touchstart', 'keydown'].forEach(function(ev){ window.addEventListener(ev, stop, { passive: true, once: true }); });
    document.querySelectorAll('img[loading="lazy"]').forEach(function(img){ img.loading = 'eager'; });
    aim(id, true);
    const started = Date.now();
    let lastY = -1, still = 0, good = 0;
    (function check(){
      if(stopped || mine !== run || Date.now() - started > 4000) return;
      const y = window.scrollY;
      still = Math.abs(y - lastY) < 1 ? still + 1 : 0;
      lastY = y;
      if(still >= 2){
        const want = targetY(id);
        if(want !== null && Math.abs(y - want) > 2){ aim(id, false); good = 0; }
        else if(++good >= 5) return;
      }
      setTimeout(check, 80);
    })();
  }
  toc.addEventListener('click', function(e){
    const a = e.target.closest('a[href^="#"]');
    if(!a) return;
    const id = decodeURIComponent(a.getAttribute('href').slice(1));
    if(!document.getElementById(id)) return;
    e.preventDefault();
    history.pushState(null, '', '#' + id);
    aimAndSettle(id);
  });
  const initial = decodeURIComponent(location.hash.slice(1));
  if(initial && /^pt-\d+$/.test(initial) && document.getElementById(initial)){
    window.addEventListener('load', function(){ aimAndSettle(initial); });
  }
})();

// Footer signature: tap or click the mark to show the credit, tap elsewhere or press Escape to hide it.
(function(){
  const mark = document.querySelector('.ynq-mark');
  if(!mark) return;
  const button = mark.querySelector('.ynq-button');
  function close(){
    mark.classList.remove('open');
    button.setAttribute('aria-expanded', 'false');
    if(mark.contains(document.activeElement)) document.activeElement.blur();
  }
  button.addEventListener('click', () => {
    if(mark.classList.contains('open')) return close();
    mark.classList.add('open');
    button.setAttribute('aria-expanded', 'true');
  });
  document.addEventListener('click', e => { if(!mark.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') close(); });
})();

// Instagram row: touch screens scroll it natively; this adds dragging with a mouse.
document.querySelectorAll('.insta-grid').forEach(row => {
  let startX = 0, startLeft = 0, down = false, moved = false;
  const mark = () => row.classList.toggle('is-scrollable', row.scrollWidth > row.clientWidth + 1);
  mark();
  window.addEventListener('resize', mark);
  row.addEventListener('dragstart', e => e.preventDefault());
  row.addEventListener('pointerdown', e => {
    moved = false;
    if(e.pointerType !== 'mouse' || e.button !== 0) return;
    down = true; startX = e.clientX; startLeft = row.scrollLeft;
  });
  window.addEventListener('pointermove', e => {
    if(!down) return;
    if(Math.abs(e.clientX - startX) > 5){ moved = true; row.classList.add('is-dragging'); }
    if(moved) row.scrollLeft = startLeft - (e.clientX - startX);
  });
  const up = () => { down = false; row.classList.remove('is-dragging'); };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  // A drag must not also open the post.
  row.addEventListener('click', e => { if(moved){ e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
});

// Phones: size the hero video so its card ends just above the Call Now / Free Case Review bar.
(function(){
  const frame = document.getElementById('heroVideoFrame');
  const bar = document.querySelector('.mobile-sticky-cta');
  const media = frame && frame.closest('.hero-media-form');
  const card = frame && frame.closest('.video-card');
  const header = document.querySelector('header');
  if(!media || !card || !bar) return;
  let lastWidth = 0;
  // Safari's height with its toolbars showing. Unlike innerHeight it is the same on every load, however
  // far the page was pulled or scrolled when it reloaded.
  function screenHeight(){
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    const h = probe.offsetHeight;
    probe.remove();
    return h || window.innerHeight;
  }
  function fit(){
    lastWidth = window.innerWidth;
    const phone = getComputedStyle(bar).display !== 'none';
    media.classList.toggle('hero-fit', phone);
    frame.style.height = frame.style.aspectRatio = frame.style.maxHeight = '';
    if(!phone) return;
    const pad = parseFloat(getComputedStyle(media).paddingTop);
    let top = media.getBoundingClientRect().top + window.scrollY;
    // Where the video isn't the first thing on the page, fit it under the header instead.
    const screen = screenHeight();
    if(top > screen * 0.4) top = header ? header.offsetHeight : 0;
    const around = card.offsetHeight - frame.offsetHeight;
    const height = screen - top - pad - around - bar.offsetHeight - 10;
    frame.style.aspectRatio = 'auto';
    frame.style.maxHeight = 'none';
    frame.style.height = Math.round(Math.max(300, Math.min(height, 640))) + 'px';
  }
  fit();
  window.addEventListener('load', fit);
  // Height alone changes as a phone's toolbar slides away; refit only when the width does, so the video doesn't jump while scrolling.
  window.addEventListener('resize', () => { if(window.innerWidth !== lastWidth) fit(); });
})();

// Desktop (two-column hero): the video card fills the first screen with equal space above and below,
// and the text block is centred beside it.
(function(){
  const frame = document.getElementById('heroVideoFrame');
  const grid = frame && frame.closest('.hero-grid');
  const copy = grid && grid.querySelector('.hero-copy');
  const media = frame && frame.closest('.hero-media-form');
  const card = frame && frame.closest('.video-card');
  const video = frame && frame.querySelector('video');
  if(!copy || !media || !card || !video) return;
  const header = document.querySelector('.header-inner');
  const twoColumns = window.matchMedia('(min-width:1081px)');
  function fit(){
    media.classList.remove('hero-wide');
    copy.classList.remove('hero-wide-copy');
    grid.style.minHeight = card.style.maxWidth = '';
    copy.style.paddingTop = copy.style.paddingBottom = media.style.paddingTop = media.style.paddingBottom = '';
    if(header) header.style.paddingRight = '';
    if(!media.classList.contains('hero-fit')) frame.style.height = frame.style.aspectRatio = frame.style.maxHeight = '';
    if(!twoColumns.matches) return;
    media.classList.add('hero-wide');
    copy.classList.add('hero-wide-copy');
    const top = grid.getBoundingClientRect().top + window.scrollY;
    const screen = Math.min(window.innerHeight - top, 840);
    const space = Math.round(Math.max(28, Math.min(52, screen * 0.06)));
    copy.style.paddingTop = copy.style.paddingBottom = media.style.paddingTop = media.style.paddingBottom = space + 'px';
    // With the video out of the way, the row is as short as the text allows.
    frame.style.aspectRatio = 'auto';
    frame.style.maxHeight = 'none';
    frame.style.height = '100px';
    grid.style.minHeight = '0';
    const row = Math.max(copy.offsetHeight, screen);
    grid.style.minHeight = row + 'px';
    const around = card.offsetHeight - frame.offsetHeight;
    const height = Math.round(row - space * 2 - around);
    const side = card.offsetWidth - frame.offsetWidth;
    const style = getComputedStyle(media);
    const room = media.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    // No wider than the footage can go without cutting off the presenter's head or the captions.
    const width = Math.min(room, Math.round(height * 0.88) + side);
    card.style.maxWidth = width + 'px';
    frame.style.height = height + 'px';
    // The language toggle and phone number end where the video card ends.
    const phone = header && header.querySelector('.header-phone');
    if(phone && phone.offsetParent) header.style.paddingRight = Math.max(16, document.documentElement.clientWidth - card.getBoundingClientRect().right) + 'px';
  }
  fit();
  window.addEventListener('load', fit);
  window.addEventListener('resize', fit);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();

// Short links (/go/...): mark a real tap or click on the site, so the admin can
// count people who clicked a banner and leave out crawlers that follow links.
(function(){
  function mark(e){
    const a = e.isTrusted && !navigator.webdriver && e.target.closest && e.target.closest('a[href*="/go/"]');
    if(a) document.cookie = 'pl_click=1; max-age=20; path=/go/; SameSite=Lax';
  }
  document.addEventListener('click', mark, true);
  document.addEventListener('auxclick', mark, true);
})();

// Website stats shown in the admin (netlify/functions/hit.js). No cookies; the
// admin's own browser is left out.
(function(){
  let off = !/(^|\.)pinglelaw\.com$/.test(location.hostname) || navigator.webdriver;
  try { off = off || localStorage.getItem('pl-no-stats') === '1'; } catch (e) {}
  if(off) return;
  const params = new URLSearchParams(location.search);
  const tag = params.has('gclid') ? 'gclid' : (params.get('utm_medium') || '') + ' ' + (params.get('utm_source') || '');
  function send(event, extra){
    fetch('/api/hit', { method: 'POST', keepalive: true, body: JSON.stringify(Object.assign({ e: event, p: location.pathname, r: document.referrer, q: tag }, extra)) }).catch(function(){});
  }
  send('view');
  window.plStat = send; // case-review.js reports how far people get in the form

  // How people use each page: seconds they were really here, how far down they
  // got, the last heading they scrolled to, and which links and buttons they
  // pressed. Only link/button names and where they go are sent, never anything
  // typed into a form. One page view can report more than once (leave the tab,
  // come back, leave again); the stats keep the largest.
  const visit = Math.random().toString(36).slice(2, 8);
  let secs = 0, sent = 0, lastAct = Date.now(), maxScroll = 0, heading = '', hi = -1, heads = null, clicks = 0, ticking = false;
  const playing = function(){ return Array.prototype.some.call(document.querySelectorAll('audio'), function(m){ return !m.paused; }); };
  setInterval(function(){
    if(document.visibilityState === 'visible' && (Date.now() - lastAct < 30000 || playing())) secs++;
  }, 1000);
  ['scroll', 'pointermove', 'keydown', 'touchstart', 'click'].forEach(function(t){
    window.addEventListener(t, function(){ lastAct = Date.now(); }, { passive: true, capture: true });
  });
  function measure(){
    ticking = false;
    const view = window.innerHeight, doc = document.documentElement;
    maxScroll = Math.max(maxScroll, Math.min(100, Math.round((window.scrollY + view) / Math.max(doc.scrollHeight, view) * 100)));
    if(!heads) heads = Array.prototype.filter.call(document.querySelectorAll('h2, h3'), function(h){ return !h.closest('header, nav, footer, aside, .modal'); });
    while(hi + 1 < heads.length && heads[hi + 1].getBoundingClientRect().top < view) hi++;
    if(hi >= 0) heading = (heads[hi].textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  }
  window.addEventListener('scroll', function(){ if(!ticking){ ticking = true; requestAnimationFrame(measure); } }, { passive: true });
  function report(){
    measure();
    if(secs <= sent) return;
    sent = secs;
    send('leave', { n: visit, t: Math.min(secs, 1800), s: maxScroll, g: heading });
  }
  document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'hidden') report(); });
  window.addEventListener('pagehide', report);

  document.addEventListener('click', function(e){
    const a = e.isTrusted && e.target.closest && e.target.closest('a[href]');
    if(a){
      const href = a.getAttribute('href');
      if(href.indexOf('tel:') === 0) send('call');
      else if(href.indexOf('case-review') !== -1) send('case');
      else if(href.indexOf('schedule-consultation') !== -1) send('consult');
    }
    const t = e.isTrusted && e.target.closest && e.target.closest('a[href], button');
    if(!t || clicks >= 10) return;
    const l = (t.getAttribute('aria-label') || t.textContent || t.title || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    let u = '';
    if(t.tagName === 'A'){
      try {
        const x = new URL(t.href, location.href);
        u = /^https?:$/.test(x.protocol) ? (x.hostname.replace(/^www\./, '') === 'pinglelaw.com' ? x.pathname.replace(/index\.html$/, '') + x.hash.slice(0, 20) : x.hostname) : x.protocol;
      } catch (err) {}
    }
    if(!l && !u) return;
    clicks++;
    send('click', { l: l, u: u.slice(0, 60) });
  }, true);
  document.addEventListener('submit', function(e){
    if(!e.target.querySelector('#newsletterEmail')) send('form');
  }, true);
})();
