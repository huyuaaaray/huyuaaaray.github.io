/* Home page, headline layout (_config.yml → home → layout: headline).
   Each part has its own switch in _config.yml → effects:
     opening_tunnel   words fly out of the middle of the screen, then the slogan lands in its place
                      (background behind the words: home → tunnel_background)
     photo_parallax   a 3D photo card that tilts toward the mouse (on phones: follows the tilt of the phone)
     photo_layers     with it, the pier behind you is soft and moves while you stay sharp and still
     photo_bokeh      soft light spots floating in front of the photo
     keyword_sphere   a ball of research keywords next to the Research card; drag to turn it */
(function () {
  'use strict';

  var root = document.documentElement;
  var fx = (root.getAttribute('data-fx') || '').split(/\s+/);
  var has = function (n) { return fx.indexOf(n) !== -1; };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isLite = function () { return root.classList.contains('lite'); };
  var hero = document.getElementById('hero');
  if (!hero) return;

  /* runs fn on every frame while el is on screen */
  var onFrames = function (el, fn) {
    var on = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { on = es[0].isIntersecting; }).observe(el);
    }
    var loop = function (t) { if (on && !document.hidden) fn(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  };

  /* ---------- Photo: 3D card with depth of field ----------
     The card tilts toward the mouse (home → photo_tilt, degrees), the blurred pier behind you slides
     with it (home → photo_parallax_px, home → photo_blur), the light spots in front slide the other way,
     and you stay put — so you seem to stand out of the photo. */
  var photo = hero.querySelector('.photo-px');
  if (photo && has('parallax') && !reduceMotion) {
    var bg = photo.querySelector('.px-bg'), fg = photo.querySelector('.px-fg'), glare = photo.querySelector('.glare');
    var tx = 0, ty = 0, x = 0, y = 0, lastMove = -1e9, tilt = null;
    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = photo.getBoundingClientRect();
      // the mouse anywhere on the hero moves the photo; right over the photo it moves the most
      tx = Math.max(-0.5, Math.min(0.5, (e.clientX - (r.left + r.width / 2)) / Math.max(r.width * 1.6, 300)));
      ty = Math.max(-0.5, Math.min(0.5, (e.clientY - (r.top + r.height / 2)) / Math.max(r.height * 1.4, 300)));
      lastMove = performance.now();
    });
    hero.addEventListener('pointerleave', function () { lastMove = -1e9; });
    // home → photo_glare: the small white light sits right under the mouse
    if (photo.classList.contains('has-glow')) {
      photo.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        var r = photo.getBoundingClientRect();
        photo.style.setProperty('--pgx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        photo.style.setProperty('--pgy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
    }
    // phones and tablets: lean the phone and the photo follows (where the browser allows it)
    window.addEventListener('deviceorientation', function (e) {
      if (e.gamma == null || e.beta == null) return;
      tilt = { x: Math.max(-0.5, Math.min(0.5, e.gamma / 50)), y: Math.max(-0.5, Math.min(0.5, (e.beta - 45) / 50)) };
    });
    onFrames(photo, function (t) {
      if (isLite()) return;
      if (performance.now() - lastMove > 2500) {                 // nobody is moving the mouse: drift slowly
        if (tilt) { tx = tilt.x; ty = tilt.y; }
        else { tx = Math.sin(t / 1700) * 0.2; ty = Math.cos(t / 2300) * 0.15; }
      }
      x += (tx - x) * 0.07;
      y += (ty - y) * 0.07;
      var amp = Number(photo.getAttribute('data-px')) || 12;     // read each frame, so a preview can change them
      var deg = Number(photo.getAttribute('data-tilt-deg'));
      if (isNaN(deg)) deg = 8;
      var k = amp * Math.min(1, photo.clientWidth / 440);       // the distance is set for a 440px photo
      photo.style.transform = 'perspective(1100px) rotateX(' + (-y * deg * 2).toFixed(2) + 'deg) rotateY(' + (x * deg * 2).toFixed(2) + 'deg)';
      photo.style.setProperty('--sx', x.toFixed(3));
      photo.style.setProperty('--sy', y.toFixed(3));
      if (bg) bg.style.transform = 'translate3d(' + (x * k * 2).toFixed(2) + 'px, ' + (y * k * 1.2).toFixed(2) + 'px, 0) scale(1.08)';
      if (fg) fg.style.transform = 'translate3d(' + (-x * k * 3.2).toFixed(2) + 'px, ' + (-y * k * 2.2).toFixed(2) + 'px, 0)';
      if (glare) { glare.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(1) + '%'); glare.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(1) + '%'); }
    });
  }

  /* ---------- Opening: words fly out of a tunnel, then the slogan lands ----------
     The background behind the words is _config.yml → home → tunnel_background
     (none, warp, stars, tokens or galaxy; more can be added through window.heroTunnelBgs).
     It plays on a new visit; arriving from another page of the site skips it. */
  var tunnel = hero.querySelector('.hero-tunnel');
  var slogan = hero.querySelector('.slogan');
  var timers = [], stopBg = null;
  var later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
  // more openings can be added from outside: window.heroTunnelBgs[name] =
  //   { dark, bg, noWords, duration, make(tunnel, x, y, info) → stop(), out(tunnel) }
  //   noWords: it draws its own text instead of the flying words; duration: ms before the slogan lands
  var EXTRA = window.heroTunnelBgs || (window.heroTunnelBgs = {});
  var DARK = { stars: 1, tokens: 1, galaxy: 1, warp: 1 };
  var LENGTH = { warp: 3000 };   // how long a built-in opening runs before the slogan lands (ms)

  var land = function () {
    hero.classList.remove('intro-on');
    void hero.offsetWidth;
    hero.classList.add('intro-land');
    if (tunnel) {
      var ext = EXTRA[tunnel.getAttribute('data-bg')];
      if (ext && ext.out) { tunnel.classList.add('keep'); ext.out(tunnel); }
      tunnel.classList.add('is-out');
      later(function () { tunnel.textContent = ''; tunnel.style.background = ''; tunnel.classList.remove('keep'); if (stopBg) { stopBg(); stopBg = null; } }, ext && ext.out ? 1300 : 950);
    }
    // the camera "focuses" on you: the pier behind goes soft as the slogan lands
    if (photo) photo.classList.remove('is-sharp');
    // the quote mark and the highlighter strokes are drawn once this is heard (assets/js/fx-plus.js)
    window.dispatchEvent(new Event('herolanded'));
  };

  /* stars: a night sky flying out of the middle */
  var starsBg = function (ox, oy) {
    var c = document.createElement('canvas');
    c.className = 'tb';
    tunnel.appendChild(c);
    var g = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = window.innerWidth, H = window.innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var F = 520, far = 3200, near = 40, run = true, last = performance.now(), parts = [];
    for (var i = 0; i < 320; i++) parts.push({ a: Math.random() * 6.283, r: 60 + Math.random() * 260, z: near + Math.random() * (far - near), k: Math.random() });
    var frame = function (now) {
      if (!run) return;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      g.clearRect(0, 0, W, H);
      parts.forEach(function (p) {
        var z0 = p.z;
        p.z -= 700 * dt * (0.6 + p.k * 0.8);
        if (p.z < near) { p.z = far; p.a = Math.random() * 6.283; return; }
        var s0 = F / z0, s1 = F / p.z, al = Math.min(1, (far - p.z) / 1200);
        var x0 = ox + Math.cos(p.a) * p.r * s0, y0 = oy + Math.sin(p.a) * p.r * s0;
        var x1 = ox + Math.cos(p.a) * p.r * s1, y1 = oy + Math.sin(p.a) * p.r * s1;
        g.fillStyle = 'rgba(255, 255, 255, ' + (al * 0.9).toFixed(3) + ')';
        g.beginPath(); g.arc(x1, y1, Math.max(0.5, Math.min(2.6, s1 * 1.6)), 0, 6.283); g.fill();
        if (s1 > 0.5) { g.strokeStyle = 'rgba(255, 255, 255, ' + (al * 0.25).toFixed(3) + ')'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
      });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    return function () { run = false; c.remove(); };
  };

  /* warp: the stars stretch into streaks as we jump to light speed, then a white flash */
  var warpBg = function (ox, oy) {
    var c = document.createElement('canvas');
    c.className = 'tb';
    tunnel.appendChild(c);
    var g = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = window.innerWidth, H = window.innerHeight, D = Math.hypot(W, H) * 0.62, P = [];
    c.width = W * dpr; c.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (var i = 0; i < 460; i++) P.push({ a: Math.random() * 6.283, d: 4 + Math.random() * D, s: 0.5 + Math.random(), c: Math.random() < 0.14 ? '255,160,100' : Math.random() < 0.55 ? '170,200,255' : '255,255,255' });
    var run = true, t0 = performance.now(), last = t0;
    var clamp01 = function (u) { return Math.max(0, Math.min(1, u)); };
    var frame = function (now) {
      if (!run) return;
      var dt = Math.min(0.05, (now - last) / 1000), t = (now - t0) / 1000, ramp = Math.pow(clamp01(t / 2.4), 3);
      last = now;
      g.fillStyle = 'rgba(2, 3, 10, ' + (0.55 - 0.35 * clamp01(t / 2.2)).toFixed(3) + ')';   // what is left of the last frame becomes the streaks
      g.fillRect(0, 0, W, H);
      var sp = 20 + 2400 * ramp;
      g.lineCap = 'round';
      P.forEach(function (p) {
        var d0 = p.d;
        p.d += sp * dt * (0.25 + p.d / 260) * p.s;
        if (p.d > D * 1.25) { p.d = 3 + Math.random() * 30; p.a = Math.random() * 6.283; return; }
        var ca = Math.cos(p.a), sa = Math.sin(p.a);
        g.strokeStyle = 'rgba(' + p.c + ', ' + Math.min(1, 0.25 + p.d / 380).toFixed(3) + ')';
        g.lineWidth = 0.5 + Math.min(2.6, p.d / 420 * p.s * 2);
        g.beginPath(); g.moveTo(ox + ca * d0, oy + sa * d0); g.lineTo(ox + ca * p.d, oy + sa * p.d); g.stroke();
      });
      var gr = 60 + 160 * ramp, glow = g.createRadialGradient(ox, oy, 0, ox, oy, gr);
      glow.addColorStop(0, 'rgba(190, 210, 255, ' + (0.15 + 0.5 * ramp).toFixed(3) + ')'); glow.addColorStop(1, 'rgba(190, 210, 255, 0)');
      g.fillStyle = glow; g.beginPath(); g.arc(ox, oy, gr, 0, 6.283); g.fill();
      var f = clamp01((t - 2.3) / 0.45);
      if (f > 0) { g.fillStyle = 'rgba(240, 244, 255, ' + f.toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    return function () { run = false; c.remove(); };
  };

  /* tokens: orange and blue code rain, with a calm patch in the middle so the words read */
  var tokensBg = function (ox, oy) {
    var c = document.createElement('canvas');
    c.className = 'tb';
    tunnel.appendChild(c);
    var g = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = window.innerWidth, H = window.innerHeight, fs = 16, drops = [], run = true, last = performance.now();
    c.width = W * dpr; c.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var CH = 'AILLMUF01{}[]()<>=+*/#λθσ∂∑≈→p|x'.split('');
    for (var i = 0; i < Math.ceil(W / fs); i++) drops.push({ y: Math.random() * -H, v: 140 + Math.random() * 260 });
    g.font = '500 ' + fs + 'px ui-monospace, Menlo, Consolas, monospace';
    var frame = function (now) {
      if (!run) return;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      g.fillStyle = 'rgba(5, 10, 20, 0.16)';                       // the trail fades behind each drop
      g.fillRect(0, 0, W, H);
      drops.forEach(function (d, k) {
        d.y += d.v * dt;
        g.fillStyle = k % 7 === 0 ? 'rgba(250, 110, 60, 0.95)' : 'rgba(110, 150, 255, 0.85)';
        g.fillText(CH[(Math.random() * CH.length) | 0], k * fs, d.y);
        if (d.y > H + 20) { d.y = -20 - Math.random() * 200; d.v = 140 + Math.random() * 260; }
      });
      var gr = g.createRadialGradient(ox, oy, 0, ox, oy, 280);
      gr.addColorStop(0, 'rgba(5, 10, 20, 0.5)');
      gr.addColorStop(1, 'rgba(5, 10, 20, 0)');
      g.fillStyle = gr;
      g.fillRect(ox - 280, oy - 280, 560, 560);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    return function () { run = false; c.remove(); };
  };

  /* galaxy: a spiral of stars turning around a warm middle, the middle turns faster */
  var galaxyBg = function (ox, oy) {
    var c = document.createElement('canvas');
    c.className = 'tb';
    tunnel.appendChild(c);
    var g = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = window.innerWidth, H = window.innerHeight, Rm = Math.min(W, H) * 0.62, P = [], run = true, t0 = performance.now();
    c.width = W * dpr; c.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (var i = 0; i < 1100; i++) {
      var r = Math.pow(Math.random(), 0.55) * Rm;
      P.push({ r: r, a: (i % 3) * 2.094 + r * 0.011 + (Math.random() - 0.5) * 0.5, s: Math.random() < 0.08 ? 2 : 1,
        c: r < Rm * 0.25 ? '255, 220, 190' : (Math.random() < 0.25 ? '251, 140, 90' : '170, 190, 255') });
    }
    var frame = function (now) {
      if (!run) return;
      var t = (now - t0) / 1000;
      g.clearRect(0, 0, W, H);
      var gr = g.createRadialGradient(ox, oy, 0, ox, oy, Rm * 0.35);
      gr.addColorStop(0, 'rgba(255, 230, 200, 0.5)');
      gr.addColorStop(1, 'rgba(255, 230, 200, 0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
      P.forEach(function (p) {
        var a = p.a + t * (0.5 - p.r / Rm * 0.35);
        g.fillStyle = 'rgba(' + p.c + ', ' + (0.35 + 0.6 * (1 - p.r / Rm)).toFixed(2) + ')';
        g.fillRect(ox + Math.cos(a) * p.r, oy + Math.sin(a) * p.r * 0.55, p.s, p.s);
      });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    return function () { run = false; c.remove(); };
  };

  /* the background layer behind the words */
  var makeBg = function (bg, ox, oy, info) {
    var ext = EXTRA[bg];
    if (ext) {
      if (ext.bg) tunnel.style.background = ext.bg;
      return ext.make ? ext.make(tunnel, ox, oy, info) || null : null;
    }
    if (bg === 'stars') return starsBg(ox, oy);
    if (bg === 'warp') { tunnel.style.background = '#02030a'; return warpBg(ox, oy); }
    if (bg === 'tokens') { tunnel.style.background = '#050a14'; return tokensBg(ox, oy); }
    if (bg === 'galaxy') { tunnel.style.background = 'radial-gradient(circle at 50% 50%, #1a1238, #05040f 65%)'; return galaxyBg(ox, oy); }
    return null;
  };

  var play = function () {
    timers.forEach(clearTimeout); timers = [];
    if (stopBg) { stopBg(); stopBg = null; }
    tunnel.textContent = '';
    tunnel.style.animation = 'none';
    tunnel.style.background = '';
    tunnel.classList.remove('is-out', 'keep');
    if (photo) photo.classList.add('is-sharp');
    // over the whole page, header included (inside the page it would sit under the header)
    if (tunnel.parentNode !== document.body) document.body.appendChild(tunnel);
    hero.classList.add('tunnel-live');
    hero.classList.remove('intro-land');
    hero.classList.add('intro-on');
    var words = [];
    try { words = JSON.parse(tunnel.getAttribute('data-words') || '[]') || []; } catch (e) { words = []; }
    if (!words.length) { land(); return; }
    var bg = tunnel.getAttribute('data-bg') || 'none';
    tunnel.classList.toggle('is-dark', EXTRA[bg] ? !!EXTRA[bg].dark : !!DARK[bg]);
    // the words come out of the middle of the screen
    var ox = Math.round(window.innerWidth / 2), oy = Math.round(window.innerHeight / 2);
    tunnel.style.setProperty('--ox', ox + 'px');
    tunnel.style.setProperty('--oy', oy + 'px');
    var ext = EXTRA[bg] || {};
    var sEl = slogan && (slogan.querySelector('.slogan-text') || slogan);
    var sloganText = sEl ? (sEl.innerText || sEl.textContent).replace(/\s+/g, ' ').trim() : '';   // innerText keeps the line break as a space
    stopBg = makeBg(bg, ox, oy, { words: words, slogan: sloganText });
    // home → tunnel_words_show: false leaves the words out
    if (ext.noWords || tunnel.hasAttribute('data-no-words')) { later(land, ext.duration || LENGTH[bg] || 2900); return; }
    var layer = document.createElement('div');
    layer.className = 'tw';
    tunnel.appendChild(layer);
    var STEP = 170, LIFE = 1800;
    var spread = Math.max(80, Math.min(240, window.innerWidth * 0.16));
    words.forEach(function (w, k) {
      later(function () {
        var text = String(w), hot = text.charAt(0) === '*';
        if (hot) text = text.slice(1);
        var el = document.createElement('span');
        el.textContent = text;
        el.className = hot ? 'hot' : (k % 3 === 1 ? '' : 'lite');
        var a = k * 2.4 + Math.random() * 0.8, r = spread * (0.25 + Math.random() * 0.75);
        var dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.6;
        layer.appendChild(el);
        var an = el.animate([
          { transform: 'translate(-50%, -50%) translate3d(' + (dx * 0.25).toFixed(1) + 'px, ' + (dy * 0.25).toFixed(1) + 'px, -850px)', opacity: 0 },
          { opacity: 1, offset: 0.2 },
          { opacity: 1, offset: 0.78 },
          { transform: 'translate(-50%, -50%) translate3d(' + (dx * 2.2).toFixed(1) + 'px, ' + (dy * 2.2).toFixed(1) + 'px, 420px)', opacity: 0 }
        ], { duration: LIFE, easing: 'cubic-bezier(.35, 0, .75, .55)' });
        an.onfinish = function () { el.remove(); };
      }, k * STEP);
    });
    later(land, ext.duration || LENGTH[bg] || words.length * STEP + 800);
  };

  // coming here from another page of this site (e.g. by clicking the name) skips the opening;
  // a new visit, a link from elsewhere, or reloading the page plays it.
  // With home → opening_once it plays only the first time the home page opens in this browser tab:
  // after that (back from the CV, the back button, a reload) it is skipped. ?opening in the address plays it anyway.
  var fromSite = false;
  try {
    var navEntry = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    var navType = navEntry ? navEntry.type : (performance.navigation && performance.navigation.type === 1 ? 'reload' : 'navigate');
    fromSite = navType !== 'reload' && !!document.referrer && new URL(document.referrer).origin === location.origin;
  } catch (e) { fromSite = false; }
  if (tunnel && tunnel.hasAttribute('data-once')) {
    var forceOpening = /[?&]opening\b/.test(location.search), seenOpening = false;
    try { seenOpening = sessionStorage.getItem('openingSeen') === '1'; sessionStorage.setItem('openingSeen', '1'); } catch (e) { /* storage blocked: the referrer decides */ }
    if (seenOpening) fromSite = true;
    if (forceOpening) fromSite = false;
  }

  if (tunnel && has('tunnel') && !reduceMotion && 'animate' in tunnel && fromSite) {
    tunnel.remove();
    setTimeout(land, 60);
    window.heroOpening = { replay: function (bg) { if (bg) tunnel.setAttribute('data-bg', bg); window.scrollTo(0, 0); play(); } };
  } else if (tunnel && has('tunnel') && !reduceMotion && 'animate' in tunnel) {
    hero.classList.add('intro-on');
    var start = function () {
      // only play it when the top of the page is on screen; otherwise just show everything
      if (hero.getBoundingClientRect().bottom < 0) { land(); return; }
      play();
    };
    if (root.classList.contains('intro')) {
      window.addEventListener('introdone', function () { setTimeout(start, 150); }, { once: true });
    } else {
      setTimeout(start, 250);
    }
    // lets a preview page play it again, e.g. with another background: heroOpening.replay('stars')
    window.heroOpening = {
      replay: function (bg) {
        if (bg) tunnel.setAttribute('data-bg', bg);
        window.scrollTo(0, 0);
        play();
      }
    };
  } else if (hero.classList.contains('has-tunnel')) {
    land();
  }

  /* ---------- Keyword sphere next to the Research card ---------- */
  var box = document.querySelector('.kw-sphere');
  if (box && has('sphere')) {
    var list = [];
    try { list = JSON.parse(box.getAttribute('data-words') || '[]') || []; } catch (e) { list = []; }
    var pts = list.map(function (w, i) {
      var text = String(w), hot = text.charAt(0) === '*';
      if (hot) text = text.slice(1);
      var yy = 1 - (i + 0.5) * 2 / list.length, rr = Math.sqrt(1 - yy * yy), th = i * 2.39996;
      var el = document.createElement('span');
      el.textContent = text;
      el.setAttribute('aria-hidden', 'true');
      if (hot) el.className = 'hot';
      box.appendChild(el);
      return { x: Math.cos(th) * rr, y: yy, z: Math.sin(th) * rr, el: el };
    });
    box.setAttribute('aria-label', (box.getAttribute('aria-label') || '') + ': ' + list.map(function (w) { return String(w).replace(/^\*/, ''); }).join(', '));
    var ax = 0.3, ay = 0, vx = 0, vy = 0.005, drag = null;
    box.addEventListener('pointerdown', function (e) {
      drag = { x: e.clientX, y: e.clientY };
      box.classList.add('is-dragging');
      try { box.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    box.addEventListener('pointermove', function (e) {
      if (!drag) return;
      vy = (e.clientX - drag.x) * 0.0022;
      vx = (e.clientY - drag.y) * 0.0022;
      drag = { x: e.clientX, y: e.clientY };
    });
    var endDrag = function () { drag = null; box.classList.remove('is-dragging'); };
    box.addEventListener('pointerup', endDrag);
    box.addEventListener('pointercancel', endDrag);
    onFrames(box, function () {
      var R = Math.min(box.clientWidth * 0.38, box.clientHeight * 0.4);
      if (!drag) { vy += (0.005 - vy) * 0.02; vx += (0 - vx) * 0.04; }
      if (!reduceMotion || drag) { ay += vy; ax += vx; }
      var ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb2 = Math.sin(ay);
      pts.forEach(function (q) {
        var px = q.x * cb + q.z * sb2, pz = -q.x * sb2 + q.z * cb, py = q.y * ca - pz * sa;
        pz = q.y * sa + pz * ca;
        var k = 420 / (420 - pz * R);
        q.el.style.transform = 'translate(-50%, -50%) translate(' + (px * R * k).toFixed(1) + 'px, ' + (py * R * k).toFixed(1) + 'px) scale(' + k.toFixed(3) + ')';
        q.el.style.opacity = (0.22 + 0.78 * (pz + 1) / 2).toFixed(2);
        q.el.style.zIndex = Math.round((pz + 1) * 50);
      });
    });
  }
})();
