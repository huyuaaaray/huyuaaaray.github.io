/* The opening screen (_config.yml → hello): the name flies into the header, the slogan glides onto the headline.
   Everything rides on a smoothed scroll value, so it feels like a drift rather than a scrub. Markup in _includes/hello.html,
   styles in assets/css/hello.css. Without this script the home page looks like it always did. */
(function () {
  'use strict';
  var root = document.documentElement;
  var hello = document.getElementById('hello');
  var hint = document.getElementById('hint');
  var bigWords = document.querySelectorAll('#bigGhost .w');
  var slotWords = document.querySelectorAll('#brandName .w');
  var flyWords = [document.getElementById('fw1'), document.getElementById('fw2')];
  var flyDot = document.querySelector('#fw2 .dot');
  var mottoGhost = document.getElementById('mottoGhost');
  var flyMotto = document.getElementById('flyMotto');
  var fmSans = document.getElementById('fmSans'), fmSerif = document.getElementById('fmSerif');
  var realMotto = document.querySelector('#hero .hero-slogan');
  var realSlogan = realMotto && realMotto.querySelector('.slogan');
  var veil = document.getElementById('veil');
  if (!hello || bigWords.length < 2 || slotWords.length < 2 || !flyWords[0] || !flyWords[1] || !mottoGhost || !flyMotto || !fmSans || !fmSerif || !realMotto) return;

  var fmSansP = fmSans.querySelector('.motto-sans');
  var cloneSlogan = fmSerif.querySelector('.slogan');
  if (cloneSlogan) cloneSlogan.classList.add('is-lit', 'is-instant');

  // whether this load plays the opening was decided in head.html (hello → once): html.hello-skip means the plain page
  if (root.classList.contains('hello-skip')) return;
  var once = hello.getAttribute('data-once') || 'direct';
  var store = null;
  try { store = once === 'ever' ? window.localStorage : once === 'session' ? window.sessionStorage : null; } catch (e) { store = null; }
  function remember() { try { if (store) store.setItem('hello-seen', String(Date.now())); } catch (e) { /* storage blocked */ } }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var slow = (hello.getAttribute('data-speed') || 'slow') !== 'fast';
  var darkOpen = hello.getAttribute('data-dark') === 'true';
  root.classList.add('hello-on');
  root.setAttribute('data-hello-title', hello.getAttribute('data-title-font') || 'name');
  root.classList.toggle('dark-open', darkOpen);
  // hello → hide_header_until_landed / keep_tabs / keep_icons / tabs_from_right: which parts of the header stay during the opening
  var headerRight = document.querySelector('.site-header .header-right');
  var hideRight = hello.getAttribute('data-hide-header') === 'true' && !!headerRight;
  var keepRight = hello.getAttribute('data-keep-right') === 'true';
  var keptEls = [], hiddenEls = [], KDX = [];
  var KEEP_RIGHT = hello.hasAttribute('data-keep-right-px') ? parseFloat(hello.getAttribute('data-keep-right-px')) : null;
  var KEEP_RIGHT_PCT = hello.hasAttribute('data-keep-right-pct') ? parseFloat(hello.getAttribute('data-keep-right-pct')) : null;   // hello → units: percent
  var KEEP_GAP = parseFloat(hello.getAttribute('data-keep-gap')) || 0;
  var KEEP_DY = parseFloat(hello.getAttribute('data-keep-dy')) || 0;
  var ALIGN_EDGES = hello.getAttribute('data-align-edges') === 'true';
  root.classList.toggle('hide-right', hideRight);
  if (hideRight) {
    var keepTabs = hello.getAttribute('data-keep-tabs') === 'true';
    var keepIcons = (hello.getAttribute('data-keep-icons') || '').split(/\s+/).filter(Boolean);
    var items = [];
    Array.prototype.forEach.call(headerRight.children, function (el) {
      if (el.classList.contains('social')) Array.prototype.push.apply(items, el.children); else items.push(el);
    });
    items.forEach(function (el) {
      var keep = (keepTabs && el.classList.contains('tabs')) || (el.hasAttribute('data-brand') && keepIcons.indexOf(el.getAttribute('data-brand')) !== -1);
      if (keep) { el.setAttribute('data-hello-keep', ''); keptEls.push(el); } else { el.setAttribute('data-hello-hide', ''); hiddenEls.push(el); }
    });
  }
  var byline = document.getElementById('byline');

  var S = [], MS = null, ME = null, R = 1.5, D = 400;
  var bigPx = 128, OPS = [128, 23], WGT = [300, 400], WC0 = [[17, 17, 17], [0, 33, 165]], WC1 = [17, 17, 17], MC0 = [52, 46, 43], MC1 = [52, 46, 43];
  var landed = false, cur = window.scrollY, target = window.scrollY, running = false;
  var SMOOTH = 0.16;
  var litTimer = null;

  function rgb(str) { var m = /rgba?\(([^)]+)\)/.exec(str || ''); if (!m) return [17, 17, 17]; var p = m[1].split(',').map(parseFloat); return [p[0], p[1], p[2]]; }
  function mixc(a, b, t) { return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')'; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
  function easeSine(t) { return -(Math.cos(Math.PI * t) - 1) / 2; }

  // where everything starts (the invisible twins in the opening) and where it ends (the header slot, the real headline)
  function measure() {
    var sy = window.scrollY;
    // anything in the flow between the header and the opening (a holiday banner, say) is taken off the opening's height,
    // so what is anchored to the bottom edge stays on screen rather than sliding under it
    var top = Math.round(hello.getBoundingClientRect().top + sy), hdr = document.querySelector('.site-header');
    hello.style.height = top > (hdr ? hdr.offsetHeight : 0) + 1 ? 'calc(100svh - ' + top + 'px)' : '';
    // a safety net for small screens: a motto anchored to the bottom edge that would run up past the opening's top (under
    // the header, or a banner) is let down just far enough to clear it
    mottoGhost.style.bottom = '';
    if (getComputedStyle(mottoGhost).bottom !== 'auto') {
      var hr0 = hello.getBoundingClientRect(), mr0 = mottoGhost.getBoundingClientRect(), over = hr0.top + 6 - mr0.top;
      if (over > 0) mottoGhost.style.bottom = Math.max(0, hr0.bottom - mr0.bottom - over) + 'px';
    }
    root.style.setProperty('--hello-m-w', Math.round(realMotto.getBoundingClientRect().width) + 'px');
    var gp = mottoGhost.querySelector('.motto-sans');
    root.style.setProperty('--hello-m-sans-w', Math.round(gp.getBoundingClientRect().width) + 'px');
    S = Array.prototype.map.call(bigWords, function (w) {
      var r = w.getBoundingClientRect();
      return { x: r.left, y: r.top + sy, w: r.width, h: r.height };
    });
    var g = gp.getBoundingClientRect(), e = realMotto.getBoundingClientRect();
    MS = { x: g.left, y: g.top + sy };
    ME = { x: e.left, y: e.top + sy };
    bigPx = parseFloat(getComputedStyle(bigWords[0]).fontSize) || 128;
    var slotPx = parseFloat(getComputedStyle(slotWords[0]).fontSize) || 23;
    OPS = [Math.min(144, bigPx), Math.min(144, slotPx)];
    WGT = [parseFloat(getComputedStyle(bigWords[0]).fontWeight) || 300, parseFloat(getComputedStyle(slotWords[0]).fontWeight) || 400];
    WC0 = [rgb(getComputedStyle(bigWords[0]).color), rgb(getComputedStyle(bigWords[1]).color)];
    WC1 = rgb(getComputedStyle(slotWords[0]).color);
    MC0 = rgb(getComputedStyle(gp).color);
    var realText = realMotto.querySelector('.slogan-text');
    MC1 = rgb(getComputedStyle(realText || realMotto).color);
    var sansPx = parseFloat(getComputedStyle(gp).fontSize) || 21;
    var serifPx = parseFloat(getComputedStyle(realText || realMotto).fontSize) || 51;
    R = serifPx / sansPx;
    D = Math.max(260, hello.offsetHeight * (slow ? 0.72 : 0.46));
    // where each kept part of the header starts: laid out right-to-left from keep_right (px from the screen's right edge;
    // unset = the header's own edge), keep_gap apart, keep_dy lower — and how far that is from its normal place
    if (hideRight && keptEls.length) {
      var savedT = keptEls.map(function (el) { return el.style.transform; });
      keptEls.forEach(function (el) { el.style.transform = 'none'; });
      var rects = keptEls.map(function (el) { return el.getBoundingClientRect(); });
      var margin = KEEP_RIGHT_PCT != null ? window.innerWidth * KEEP_RIGHT_PCT / 100 : KEEP_RIGHT;
      if (ALIGN_EDGES) {
        // hello → align_edges: the group ends where the motto ends — the name's left margin, measured from the right edge
        // (measured off the name itself, so it holds in px and in percent alike)
        var bn = hello.querySelector('.bigname'), m = bn ? bn.getBoundingClientRect().left : NaN; if (!isNaN(m)) margin = m;
      }
      var edge = margin == null ? headerRight.getBoundingClientRect().right : window.innerWidth - margin;
      var cursor = edge;
      KDX = [];
      for (var k = keptEls.length - 1; k >= 0; k--) {
        var startLeft = cursor - rects[k].width;
        KDX[k] = keepRight ? startLeft - rects[k].left : 0;
        cursor = startLeft - KEEP_GAP;
      }
      keptEls.forEach(function (el, i) { el.style.transform = savedT[i]; });
    }
  }

  // once the slogan has landed, the headline draws its quote mark and marker strokes the way the site does
  function playEffects() {
    if (!realSlogan) return;
    clearTimeout(litTimer);
    realSlogan.classList.add('is-reset');
    realSlogan.classList.remove('is-lit', 'is-settled', 'is-instant');
    void realSlogan.offsetWidth;
    realSlogan.classList.remove('is-reset');
    litTimer = setTimeout(function () { realSlogan.classList.add('is-lit'); }, reduce ? 0 : 160);
  }
  function resetEffects() {
    if (!realSlogan) return;
    clearTimeout(litTimer);
    realSlogan.classList.add('is-reset');
    realSlogan.classList.remove('is-lit', 'is-settled', 'is-instant');
    void realSlogan.offsetWidth;
    realSlogan.classList.remove('is-reset');
  }

  /* hello → name_fx: type — the name's letters come one at a time, each fading in (name_fx_ms apart), and only then do the
     byline, the slogan and the cue appear (name_fx_wait). It happens once, when the opening starts; scrolling before the end
     finishes it at once, so the flight to the header is never caught mid-word. */
  var REVEAL = 1;   // 0 while the name is still being typed → 1 once the rest may show (eased over 600 ms)
  var typing = hello.getAttribute('data-name-fx') === 'type' && !reduce;
  if (typing) {
    var typeMs = parseFloat(hello.getAttribute('data-name-fx-ms')) || 170, waitRest = hello.getAttribute('data-name-fx-wait') !== 'false';
    var chars = [];
    for (var fi = 0; fi < flyWords.length; fi++) {
      Array.prototype.slice.call(flyWords[fi].childNodes).forEach(function (n) {
        if (n.nodeType !== 3) return;
        var frag = document.createDocumentFragment(), letters = Array.from ? Array.from(n.nodeValue) : n.nodeValue.split('');
        letters.forEach(function (c, ci) { var sp = document.createElement('span'); sp.className = 'ch'; sp.textContent = c; if (fi > 0 && ci === 0) sp.setAttribute('data-word-start', ''); frag.appendChild(sp); chars.push(sp); });
        n.parentNode.replaceChild(frag, n);
      });
    }
    root.setAttribute('data-hello-fx', 'type');
    if (waitRest) REVEAL = 0;
    var typed = 0, typeTimer = null, revealFrom = 0;
    var revealLoop = function () {
      REVEAL = clamp01((performance.now() - revealFrom) / 600);
      if (!running) render();
      if (REVEAL < 1) requestAnimationFrame(revealLoop);
    };
    var finishTyping = function () {
      if (!typing) return;
      typing = false; clearTimeout(typeTimer);
      for (var c = 0; c < chars.length; c++) chars[c].classList.add('on');
      if (REVEAL < 1) { revealFrom = performance.now(); requestAnimationFrame(revealLoop); }
    };
    var tick = function () {
      if (typed >= chars.length) { typeTimer = setTimeout(finishTyping, 260); return; }
      chars[typed++].classList.add('on');
      // a breath between the two words, as a typist would take at the space
      var next = chars[typed];
      typeTimer = setTimeout(tick, typeMs * (next && next.hasAttribute('data-word-start') ? 1.9 : 1));
    };
    typeTimer = setTimeout(tick, 700);   // once the name has slid into place
    window.addEventListener('scroll', function endOnScroll() { if (window.scrollY > 4) { finishTyping(); window.removeEventListener('scroll', endOnScroll); } }, { passive: true });
  }

  function render() {
    var sy = window.scrollY;
    var raw = clamp01(cur / D);
    var pn = reduce ? (raw < 1 ? 0 : 1) : easeSine(clamp01(raw / 0.92));
    var pm = reduce ? (raw < 1 ? 0 : 1) : easeSine(clamp01((raw - 0.06) / 0.94));

    if (raw >= 0.999) {
      if (!landed) {
        landed = true; root.classList.add('landed'); playEffects(); remember();
        keptEls.forEach(function (el) { el.style.transform = ''; });
        hiddenEls.forEach(function (el) { el.style.opacity = ''; el.style.visibility = ''; });
      }
    } else {
      // what stays in the header waits at the far right and glides back as the name lands; the rest fades in slowly on the way
      if (hideRight) {
        var ho = reduce ? 0 : smooth((pn - 0.12) / 0.78);
        for (var j = 0; j < keptEls.length; j++) keptEls[j].style.transform = 'translate3d(' + (KDX[j] * (1 - pn)).toFixed(1) + 'px,' + (KEEP_DY * (1 - pn)).toFixed(1) + 'px,0)';
        for (var h = 0; h < hiddenEls.length; h++) { hiddenEls[h].style.opacity = String(ho); hiddenEls[h].style.visibility = ho < 0.02 ? 'hidden' : 'visible'; }
      }
      if (landed) { landed = false; root.classList.remove('landed'); resetEffects(); }
      // the header's title may be mid-shrink (effects → header_shrink), so read its size every frame
      var slotPx = parseFloat(getComputedStyle(slotWords[0]).fontSize) || 23;
      var kEnd = slotPx / bigPx;
      var fvs = '"opsz" ' + (OPS[0] + (Math.min(144, slotPx) - OPS[0]) * pn).toFixed(1) + ', "wght" ' + Math.round(WGT[0] + (WGT[1] - WGT[0]) * pn);
      for (var i = 0; i < 2; i++) {
        var s = S[i], e = slotWords[i].getBoundingClientRect();
        var sx = s.x, sy0 = s.y - sy;
        var k = 1 + (kEnd - 1) * pn;
        flyWords[i].style.transform = 'translate3d(' + (sx + (e.left - sx) * pn).toFixed(2) + 'px,' + (sy0 + (e.top - sy0) * pn).toFixed(2) + 'px,0) scale(' + k.toFixed(4) + ')';
        flyWords[i].style.fontVariationSettings = fvs;
      }
      // the words turn to the title colour (on a dark opening: quickly, once the veil is mostly gone) and the period fades out
      var tc = darkOpen ? smooth((raw - 0.2) / 0.1) : pn;
      flyWords[0].style.color = mixc(WC0[0], WC1, tc);
      flyWords[1].style.color = mixc(WC0[1], WC1, tc);
      if (fmSansP) fmSansP.style.color = mixc(MC0, MC1, tc);
      if (flyDot) { var dp = clamp01((pn - 0.12) / 0.5); flyDot.style.opacity = String(1 - dp * dp * (3 - 2 * dp)); }
      if (veil) veil.style.opacity = String(1 - smooth(raw / 0.5));
      root.classList.toggle('is-dark', darkOpen && raw < 0.25);
      // the slogan glides to the headline and crossfades from its small face into the big one
      var msx = MS.x, msy = MS.y - sy, mex = ME.x, mey = ME.y - sy;
      flyMotto.style.transform = 'translate3d(' + (msx + (mex - msx) * pm).toFixed(2) + 'px,' + (msy + (mey - msy) * pm).toFixed(2) + 'px,0)';
      var f = clamp01((pm - (darkOpen ? 0.3 : 0.22)) / 0.5); f = f * f * (3 - 2 * f);
      fmSans.style.opacity = String(1 - f);
      fmSans.style.transform = 'scale(' + (1 + (R - 1) * f).toFixed(4) + ')';
      fmSerif.style.opacity = String(f);
      fmSerif.style.transform = 'scale(' + (1 / R + (1 - 1 / R) * f).toFixed(4) + ')';
    }
    var rv = REVEAL * REVEAL * (3 - 2 * REVEAL);
    if (hint) hint.style.opacity = String(Math.max(0, 1 - raw * 3) * rv);
    if (byline) byline.style.opacity = String(Math.max(0, 1 - raw * 2.5) * rv);
    if (flyMotto) flyMotto.style.opacity = String(rv);
    root.classList.toggle('is-top', raw < 0.02);

    // the site's smart header (effects → smart_header) may hide the header on the way down, but not before the opening is behind us
    root.classList.toggle('hello-hold', sy < hello.offsetHeight + 160);
  }

  function loop() {
    var diff = target - cur;
    if (Math.abs(diff) < 0.05) { cur = target; render(); running = false; return; }
    cur += diff * SMOOTH;
    render();
    requestAnimationFrame(loop);
  }
  function onScroll() {
    target = window.scrollY;
    if (reduce) { cur = target; render(); return; }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }
  function relayout() { measure(); target = window.scrollY; if (!running) { cur = target; render(); } }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', relayout);
  window.addEventListener('load', relayout);
  // banners come and go after load (and are closed by hand): lay out again when the body's children change
  if ('MutationObserver' in window) new MutationObserver(function () { requestAnimationFrame(relayout); }).observe(document.body, { childList: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  relayout();
  setTimeout(relayout, 400); setTimeout(relayout, 1200);
  // switching light / dark mode mid-way changes the colours we interpolate between
  if (window.MutationObserver) new MutationObserver(relayout).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  // once landed, the name in the corner opens the plain home page (site.js would only scroll back up into the opening)
  var brand = document.getElementById('brand');
  if (brand && once !== 'always') {
    brand.addEventListener('click', function (e) {
      if (!root.classList.contains('landed')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      remember();
      location.href = brand.getAttribute('href') || '/';
    }, true);
  }
})();
