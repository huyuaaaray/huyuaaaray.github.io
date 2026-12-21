/* Travel page effects, each with its switch in _config.yml → travel:
     dawn_on_scroll  the further down you scroll, the warmer the sky: a dawn glow rises from the bottom and the stars fade
     cursor_plane    a little fluorescent pink plane follows the mouse, leaving a dotted trail, and circles the mouse when
                     it rests (computers with a mouse only)
   The dawn sits behind the page, above the stars; the plane flies above the page, below the header. Nothing moves for
   visitors who ask for less motion. */
(function () {
  'use strict';
  var cfg = {};
  try { cfg = JSON.parse((document.getElementById('travel-fx-data') || {}).textContent || '{}') || {}; } catch (e) { cfg = {}; }
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stars = document.querySelector('.bg-stars');
  var behind = function (el) { if (stars && stars.parentNode) stars.parentNode.insertBefore(el, stars.nextSibling); else document.body.insertBefore(el, document.body.firstChild); };

  /* ---------- dawn as you scroll down ---------- */
  if (cfg.dawn && !reduce) {
    var dawn = document.createElement('div');
    dawn.className = 'tfx-dawn';
    dawn.setAttribute('aria-hidden', 'true');
    behind(dawn);
    var ticking = false;
    var paint = function () {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0, k = p * p * (3 - 2 * p);
      dawn.style.opacity = k.toFixed(3);
      if (stars) stars.style.opacity = (1 - 0.6 * k).toFixed(3);
    };
    var ask = function () { if (!ticking) { ticking = true; requestAnimationFrame(paint); } };
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    paint();
  }

  /* ---------- a little plane following the mouse ---------- */
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (cfg.plane && fine && !reduce) {
    var PINK = cfg.plane_color || '#ff2bd6';
    var PLANE = new Path2D('M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z');
    var cv = document.createElement('canvas');
    cv.className = 'tfx-plane';
    cv.setAttribute('aria-hidden', 'true');
    behind(cv);
    var g = cv.getContext('2d'), W = 0, H = 0;
    var fit = function () { var d = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); };
    fit(); window.addEventListener('resize', fit);
    var mouse = { x: 0, y: 0, seen: false, inside: true }, x = 0, y = 0, hd = 0, trail = [], acc = 0, still = 0, lx = -1, ly = -1, raf = 0, last = 0, vis = 0;
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true;
      if (!mouse.seen) { mouse.seen = true; x = mouse.x - 60; y = mouse.y + 40; }
      if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', function () { mouse.inside = false; });
    var frame = function (now) {
      raf = 0;
      if (document.hidden || root.classList.contains('lite')) { g.clearRect(0, 0, W, H); return; }
      var dt = Math.min(0.05, (now - (last || now)) / 1000), t = now / 1000; last = now;
      // fade in while the mouse is on the page, out when it leaves
      vis = Math.max(0, Math.min(1, vis + (mouse.inside ? dt * 3 : -dt * 2)));
      if (Math.abs(mouse.x - lx) + Math.abs(mouse.y - ly) > 1) { still = 0; lx = mouse.x; ly = mouse.y; } else still += dt;
      var tx = mouse.x, ty = mouse.y;
      if (still > 0.5) { tx += Math.cos(t * 2.2) * 38; ty += Math.sin(t * 2.2) * 38; }   // resting: circle the mouse
      var nx = x + (tx - x) * Math.min(1, dt * 3.2), ny = y + (ty - y) * Math.min(1, dt * 3.2), vx = nx - x, vy = ny - y;
      if (Math.hypot(vx, vy) > 0.15) { var h = Math.atan2(vy, vx), d = Math.atan2(Math.sin(h - hd), Math.cos(h - hd)); hd += d * Math.min(1, dt * 8); }
      x = nx; y = ny;
      acc += Math.hypot(vx, vy);
      if (acc > 9) { acc = 0; trail.push({ x: x - Math.cos(hd) * 10, y: y - Math.sin(hd) * 10, a: 1 }); }
      g.clearRect(0, 0, W, H);
      g.globalAlpha = vis;
      trail = trail.filter(function (p) { p.a -= dt * 0.7; if (p.a <= 0) return false; g.fillStyle = 'rgba(255,170,235,' + (0.6 * p.a).toFixed(3) + ')'; g.beginPath(); g.arc(p.x, p.y, 1.6, 0, 6.283); g.fill(); return true; });
      g.save(); g.translate(x, y); g.rotate(hd + Math.PI / 2); g.scale(22 / 24, 22 / 24); g.translate(-12, -12);
      g.shadowColor = PINK; g.shadowBlur = 12; g.fillStyle = PINK; g.fill(PLANE); g.restore();
      g.globalAlpha = 1;
      if (mouse.inside || vis > 0 || trail.length) raf = requestAnimationFrame(frame);
      else g.clearRect(0, 0, W, H);
    };
    document.addEventListener('visibilitychange', function () { if (!document.hidden && mouse.seen && !raf) { last = 0; raf = requestAnimationFrame(frame); } });
  }
})();

/* travel → title_style: neon — the title is a neon sign. The letters are split so that, now and then, one of them stutters
   like a tired tube (travel → neon → flicker). Without this script the sign still glows, it just never flickers. */
(function () {
  'use strict';
  var h = document.querySelector('h1[data-neon]');
  if (!h) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var text = h.textContent.replace(/\s+/g, ' ').trim();
  if (!text) return;
  h.textContent = '';
  var sr = document.createElement('span');
  sr.className = 'visually-hidden';
  sr.textContent = text;
  h.appendChild(sr);
  var wrap = document.createElement('span');
  wrap.className = 'neon-tube';
  wrap.setAttribute('aria-hidden', 'true');
  var letters = [];
  Array.prototype.forEach.call(text, function (ch) {
    var l = document.createElement('span');
    l.className = 'nl';
    l.textContent = ch === ' ' ? '\u00a0' : ch;
    wrap.appendChild(l);
    if (ch !== ' ') letters.push(l);
  });
  h.appendChild(wrap);
  if (reduce || !h.hasAttribute('data-flicker') || !letters.length) return;
  var busy = null;
  function stutter() {
    var l = letters[Math.floor(Math.random() * letters.length)];
    if (l === busy) l = letters[(letters.indexOf(l) + 1) % letters.length];
    busy = l;
    l.classList.add('is-flick');
    setTimeout(function () { l.classList.remove('is-flick'); }, 2600);
    setTimeout(stutter, 5000 + Math.random() * 7000);
  }
  setTimeout(stutter, 4200);
})();


/* travel → neon_extras → progress: the light bar under the header fills with the page; its label names what comes next */
(function () {
  'use strict';
  var bar = document.querySelector('.tprog');
  if (!bar) return;
  document.documentElement.classList.add('has-tprog');
  var label = bar.querySelector('b');
  var marks = [['#map', 'Globe'], ['.trip-stats', 'Stats'], ['.states-map', 'States'], ['.places', 'Places'], ['.travel-music', 'Soundtrack']]
    .map(function (m) { var el = document.querySelector(m[0]); return el ? { el: el, name: m[1] } : null; }).filter(Boolean);
  var ticking = false;
  function update() {
    ticking = false;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var p = Math.min(1, Math.max(0, window.scrollY / max));
    bar.style.setProperty('--tp', p.toFixed(4));
    if (!label) return;
    var next = null, y = window.scrollY + window.innerHeight * 0.5;
    for (var i = 0; i < marks.length; i++) { var top = marks[i].el.getBoundingClientRect().top + window.scrollY; if (top > y) { next = marks[i].name; break; } }
    label.textContent = Math.round(p * 100) + '% · ' + (next ? next + ' ▼' : 'End');
    label.classList.toggle('is-on', p > 0.02 && p < 0.995);
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
