/* The footer by time of day (_config.yml → footer_scene):
     morning    a little gator swims along the water line, with a wake behind it
     noon       layered waves along the bottom; the mouse raises a swell
     afternoon  the campus: Lake Alice with its bat houses (bats pouring out, a gator in the water), live oaks with
                students walking under them, Century Tower (its clock shows the time, the bells ring out),
                the auditorium with its glowing window, and The Swamp with its lights sweeping the sky
     evening    fireflies blinking over the grass (or: aurora — soft curtains of light over the stars)
   Also: manatee (a manatee swimming slowly across, with sea grass and bubbles) and clouds (flat clouds drifting
   across a blue sky; footer_scene → clouds_rainbow: true adds a soft rainbow).
   footer_scene → background_opacity sets how strong the sky / water behind clouds and manatee is (0.55), while the
   clouds and the manatee stay at full strength; footer_scene → fireflies_grass: false drops the grass.
   Each slot can also be "stars": the site's own twinkling footer stars (effects → footer_stars).
   The hours follow the visitor's own clock (effects → visitor_clock), otherwise footer_clock → timezone. Nothing is drawn while the footer is off screen. */
(function () {
  'use strict';
  var foot = document.querySelector('.site-footer');
  var cfg = document.getElementById('footer-scene-data');
  if (!foot || !cfg) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var C = {};
  try { C = JSON.parse(cfg.textContent) || {}; } catch (e) { return; }
  // footer_scene → background_opacity: how strong the sky / water behind a scene is (1 = full colour)
  var bgAlpha = function (name) {
    var v = C.background_opacity && C.background_opacity[name] != null ? Number(C.background_opacity[name]) : 1;
    return isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
  };
  var root = document.documentElement, rnd = Math.random, cur = null, TAU = Math.PI * 2, TZ = C.tz || 'America/New_York';
  var onScreen = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; }, { rootMargin: '120px' }).observe(foot);

  var isDark = function () {
    var m = (getComputedStyle(document.body).color || '').match(/\d+/g);
    return m ? (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) > 140 : false;   // light text = dark page
  };

  /* the mouse over the footer, in px; when nobody moves it, a point drifts on its own */
  var M = { x: -999, y: -999, last: -1e9, vx: 0 };
  window.addEventListener('pointermove', function (e) {
    var r = foot.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    if (y < -40 || y > r.height + 40) return;
    M.vx = x - M.x; M.x = x; M.y = y; M.last = performance.now();
  }, { passive: true });
  var mouse = function (t, W, H) {
    if (performance.now() - M.last < 1500) return { x: M.x, y: M.y, real: true };
    return { x: W * (0.5 + 0.42 * Math.sin(t * 0.23)), y: H * (0.5 + 0.3 * Math.sin(t * 0.71)), real: false };
  };

  var Ctx = function () {
    var X = { alive: true, nodes: [], offs: [], cls: [] };
    X.layer = function (cls, html) {
      var d = document.createElement('div'); d.className = 'ffx ' + (cls || ''); d.setAttribute('aria-hidden', 'true');
      if (html) d.innerHTML = html;
      foot.insertBefore(d, foot.firstChild); X.nodes.push(d); return d;
    };
    X.add = function (c) { foot.classList.add(c); X.cls.push(c); };
    X.canvas = function (draw, init) {   // draw(g, W, H, t, dt, S) every frame
      var d = X.layer('ffx-c'), c = document.createElement('canvas'), g = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
      d.appendChild(c);
      var W = 0, H = 0, S = {}, t0 = performance.now(), last = t0, n = 0;
      var f = function (now) {
        if (!X.alive) return;
        var dt = Math.min(0.05, (now - last) / 1000); last = now;
        var w = foot.clientWidth, h = foot.clientHeight;
        if (w !== W || h !== H) {
          W = w; H = h; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px';
          g.setTransform(dpr, 0, 0, dpr, 0, 0); S.dark = isDark(); if (init) init(S, W, H);
        }
        if (++n % 45 === 0) S.dark = isDark();
        if (!document.hidden && onScreen && !root.classList.contains('lite')) draw(g, W, H, (now - t0) / 1000, dt, S);
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    };
    X.stop = function () {
      X.alive = false;
      X.offs.forEach(function (f) { f(); });
      X.nodes.forEach(function (n) { n.remove(); });
      X.cls.forEach(function (c) { foot.classList.remove(c); });
    };
    return X;
  };
  var ink = function (S, a) { return S.dark ? 'rgba(255,255,255,' + a + ')' : 'rgba(45,62,150,' + a + ')'; };
  var stars = function (S, W, H, per) { S.s = []; for (var i = 0; i < Math.round(W / per); i++) S.s.push({ x: rnd() * W, y: rnd() * H, r: 0.5 + rnd() * 1.3, f: 0.8 + rnd() * 2.5, p: rnd() * 6 }); };
  var drawStars = function (g, S, t, k) {
    S.s.forEach(function (s) { var a = (0.15 + 0.45 * (0.5 + 0.5 * Math.sin(t * s.f + s.p))) * (k || 1); g.fillStyle = ink(S, a.toFixed(3)); g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill(); });
  };

  var FX = {};

  var FX = {};

  FX.aurora = function (X) {   // soft curtains of green, violet and orange light
    var cols = [[46, 230, 176], [138, 92, 255], [250, 106, 51], [90, 190, 255]];
    X.canvas(function (g, W, H, t, dt, S) {
      g.clearRect(0, 0, W, H);
      drawStars(g, S, t, 0.6);
      g.save(); g.filter = 'blur(9px)'; g.globalCompositeOperation = S.dark ? 'lighter' : 'source-over';
      cols.forEach(function (c, k) {
        var top = [], bot = [];
        for (var x = -40; x <= W + 40; x += 24) {
          var y0 = H * (0.12 + 0.18 * Math.sin(x * 0.0035 + t * 0.32 + k * 1.7)) + H * 0.08 * Math.sin(x * 0.011 - t * 0.55 + k);
          top.push([x, y0]); bot.push([x, y0 + H * (0.45 + 0.25 * Math.sin(x * 0.006 + t * 0.4 + k * 2.1))]);
        }
        var gr = g.createLinearGradient(0, 0, 0, H), a = S.dark ? 0.2 : 0.2;
        gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.25, 'rgba(' + c + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(top[0][0], top[0][1]);
        top.forEach(function (p) { g.lineTo(p[0], p[1]); });
        bot.reverse().forEach(function (p) { g.lineTo(p[0], p[1]); });
        g.closePath(); g.fill();
      });
      g.restore();
    }, function (S, W, H) { stars(S, W, H, 22); });
  };


  FX.waves = function (X) {   // layered waves along the bottom; the mouse raises a swell
    X.canvas(function (g, W, H, t, dt, S) {
      g.clearRect(0, 0, W, H);
      var m = mouse(t, W, H);
      S.sw += ((m.real ? 1 : 0) - S.sw) * 0.05;
      [[0.42, 9, 0.011, 0.7, 0.10], [0.58, 7, 0.016, -1.0, 0.14], [0.74, 5, 0.022, 1.4, 0.2]].forEach(function (L, k) {
        g.beginPath(); g.moveTo(0, H);
        var crest = [];
        for (var x = 0; x <= W + 8; x += 8) {
          var bump = S.sw * 14 * Math.exp(-Math.pow((x - m.x) / 90, 2));
          var y = H * L[0] - L[1] * Math.sin(x * L[2] + t * L[3] + k) - 3 * Math.sin(x * 0.05 + t * 1.7) - bump;
          g.lineTo(x, y); crest.push([x, y]);
        }
        g.lineTo(W, H); g.closePath();
        g.fillStyle = S.dark ? 'rgba(120,150,255,' + (L[4] + 0.04) + ')' : 'rgba(0,60,190,' + L[4] + ')'; g.fill();
        g.strokeStyle = S.dark ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.8)'; g.lineWidth = 1.2; g.beginPath();
        crest.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke();
      });
    }, function (S) { S.sw = 0; });
  };
  FX.gator = function (X) {   // a little gator swims along the water line, with a wake behind it
    X.canvas(function (g, W, H, t, dt, S) {
      g.clearRect(0, 0, W, H);
      var wl = H * 0.66, m = mouse(t, W, H), scared = m.real && Math.abs(m.x - S.x) < 110 && m.y > wl - 50;
      S.v += ((scared ? 150 : 42) - S.v) * 0.05;
      S.x += S.v * dt;
      if (S.x > W + 160) S.x = -60;
      // water
      for (var k = 0; k < 2; k++) {
        g.beginPath();
        for (var x = 0; x <= W; x += 6) { var y = wl + k * 9 + 2 * Math.sin(x * 0.03 + t * (1.4 + k * 0.5) + k); if (x) g.lineTo(x, y); else g.moveTo(x, y); }
        g.strokeStyle = S.dark ? 'rgba(140,170,255,' + (0.35 - k * 0.12) + ')' : 'rgba(0,60,190,' + (0.28 - k * 0.1) + ')'; g.lineWidth = 1.4; g.stroke();
      }
      var gx = S.x, bob = Math.sin(t * 2.2) * 1.2, gy = wl + bob;
      // wake
      for (var s = 0; s < 2; s++) {
        var gr = g.createLinearGradient(gx - 150, 0, gx - 10, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, S.dark ? 'rgba(200,215,255,0.6)' : 'rgba(0,60,190,0.35)');
        g.strokeStyle = gr; g.lineWidth = 1.3; g.beginPath(); g.moveTo(gx - 6, gy + 1); g.quadraticCurveTo(gx - 80, gy + 2 + (s ? 6 : -1), gx - 160, gy + (s ? 14 : -5)); g.stroke();
      }
      var body = S.dark ? '#6fae5a' : '#3f6f35', dark = S.dark ? '#4c8a3e' : '#2e5527';
      g.fillStyle = body;
      // back ridges and tail
      for (var r = 0; r < 7; r++) { var bx = gx - 52 - r * 13, bh = 5.5 - r * 0.45 + Math.sin(t * 3 + r) * 0.4; g.beginPath(); g.ellipse(bx, gy, 6.5, bh, 0, Math.PI, TAU); g.fill(); }
      g.beginPath(); g.moveTo(gx - 140, gy); g.lineTo(gx - 150, gy - 5 - Math.sin(t * 4) * 1.5); g.lineTo(gx - 157, gy); g.fill();
      // head and snout
      g.beginPath(); g.moveTo(gx - 40, gy); g.quadraticCurveTo(gx - 34, gy - 9, gx - 18, gy - 7); g.quadraticCurveTo(gx - 2, gy - 6, gx + 6, gy - 3); g.quadraticCurveTo(gx + 9, gy, gx + 6, gy); g.closePath(); g.fill();
      g.fillStyle = dark; g.beginPath(); g.arc(gx + 3, gy - 5, 1.6, 0, TAU); g.fill();   // nostril
      // eye
      g.fillStyle = body; g.beginPath(); g.arc(gx - 27, gy - 9, 4.5, Math.PI, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(gx - 26.5, gy - 9.5, 2.3, 0, TAU); g.fill();
      g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(gx - 25.8, gy - 9.6, 1.2, 0, TAU); g.fill();
    }, function (S, W) { S.x = W * 0.18; S.v = 42; });
  };

  /* fireflies: little warm lights rise out of the grass, drift and blink */
  FX.fireflies = function (X) {
    X.canvas(function (g, W, H, t, dt, S) {
      g.clearRect(0, 0, W, H);
      if (S.dark) drawStars(g, S, t, 0.45);
      // the grass along the bottom, swaying a little
      if (C.fireflies_grass !== false) { g.strokeStyle = S.dark ? 'rgba(120,150,110,0.35)' : 'rgba(70,90,55,0.22)'; g.lineWidth = 1.2; g.lineCap = 'round'; }
      if (C.fireflies_grass !== false) S.grass.forEach(function (b) { var sw = Math.sin(t * 1.3 + b.p) * 2.2; g.beginPath(); g.moveTo(b.x, H); g.quadraticCurveTo(b.x + sw * 0.4, H - b.h * 0.6, b.x + sw, H - b.h); g.stroke(); });
      var m = mouse(t, W, H);
      S.f.forEach(function (f) {
        f.x += (Math.sin(t * f.sx + f.p) * 10 + f.vx) * dt; f.y += (Math.cos(t * f.sy + f.p) * 6 - 2) * dt;
        if (m.real) { var dx = f.x - m.x, dy = f.y - m.y, d = Math.hypot(dx, dy); if (d < 70) { f.x += dx / d * 40 * dt; f.y += dy / d * 40 * dt; } }   // they drift away from the mouse
        if (f.y < 4) f.y = H - 6; if (f.y > H - 4) f.y = H - 6;
        if (f.x < -10) f.x = W + 10; if (f.x > W + 10) f.x = -10;
        var on = Math.max(0, Math.sin(t * f.b + f.p)); on = Math.pow(on, 3);
        if (on < 0.02) return;
        var r = 12, gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
        gr.addColorStop(0, S.dark ? 'rgba(255,225,120,' + (0.7 * on).toFixed(3) + ')' : 'rgba(235,160,30,' + (0.55 * on).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,200,80,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.fill();
        g.fillStyle = S.dark ? 'rgba(255,250,205,' + on.toFixed(3) + ')' : 'rgba(205,120,10,' + on.toFixed(3) + ')'; g.beginPath(); g.arc(f.x, f.y, 1.5, 0, TAU); g.fill();
      });
    }, function (S, W, H) {
      stars(S, W, H * 0.6, 22);
      S.grass = []; for (var x = 0; x < W; x += 4 + rnd() * 5) S.grass.push({ x: x, h: 5 + rnd() * rnd() * 16, p: rnd() * 6 });
      S.f = []; for (var i = 0; i < Math.max(10, Math.round(W / 34)); i++) S.f.push({ x: rnd() * W, y: H * (0.2 + rnd() * 0.75), vx: (rnd() - 0.5) * 6, sx: 0.4 + rnd(), sy: 0.5 + rnd(), b: 0.7 + rnd() * 1.4, p: rnd() * 6 });
    });
  };

  /* manatee: a manatee swims slowly across shallow water, blowing bubbles, over swaying sea grass */
  FX.manatee = function (X) {
    X.canvas(function (g, W, H, t, dt, S) {
      var teal = S.dark ? '94,214,214' : '20,150,160', green = S.dark ? '110,231,168' : '43,154,94';
      g.clearRect(0, 0, W, H);
      // the water, at footer_scene → background_opacity → manatee
      var bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, S.dark ? '#123e52' : '#bfe8ee'); bg.addColorStop(1, S.dark ? '#0c5a63' : '#6cc3cc');
      g.globalAlpha = bgAlpha('manatee'); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(' + green + ',0.45)'; g.lineWidth = 2; g.lineCap = 'round';
      S.grass.forEach(function (q) { var sw = Math.sin(t * 1.5 + q.p) * 4; g.beginPath(); g.moveTo(q.x, H); g.quadraticCurveTo(q.x + sw * 0.5, H - q.h * 0.5, q.x + sw, H - q.h); g.stroke(); });
      S.x += dt * 25; if (S.x > W + 100) S.x = -100;
      var x = S.x, y = H * 0.5 + Math.sin(t * 1.2) * 6, wob = Math.sin(t * 4);
      g.save(); g.translate(x, y);
      g.fillStyle = S.dark ? 'rgba(150,165,190,0.85)' : 'rgba(120,132,150,0.85)';
      g.beginPath(); g.ellipse(0, 0, 34, 13, 0, 0, TAU); g.fill();                        // body
      g.beginPath(); g.ellipse(-36, wob * 2, 11, 9, 0, 0, TAU); g.fill();               // round tail
      g.beginPath(); g.ellipse(28, 2, 12, 10, 0, 0, TAU); g.fill();                     // head
      g.beginPath(); g.ellipse(10, 11, 7, 3, 0.6 + wob * 0.2, 0, TAU); g.fill();        // flipper
      g.fillStyle = 'rgba(20,24,32,0.8)'; g.beginPath(); g.arc(31, -2, 1.3, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(20,24,32,0.35)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(38, 5); g.lineTo(44, 4); g.moveTo(38, 7); g.lineTo(44, 8); g.stroke();
      g.restore();
      if (rnd() < dt * 2.4) S.b.push({ x: x + 40, y: y - 4, r: 1 + rnd() * 2 });
      S.b = S.b.filter(function (b) { b.y -= dt * 30; b.x += Math.sin(b.y * 0.2) * 0.2; return b.y > -4; });
      g.strokeStyle = 'rgba(' + teal + ',0.6)'; g.lineWidth = 0.8;
      S.b.forEach(function (b) { g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.stroke(); });
    }, function (S, W) {
      if (S.x == null) S.x = W * 0.3;
      S.b = S.b || [];
      S.grass = []; for (var i = 0; i < W / 18; i++) S.grass.push({ x: i * 18 + rnd() * 10, h: 10 + rnd() * 22, p: rnd() * TAU });
    });
  };

  /* clouds: flat clouds drift past at different speeds, a soft rainbow behind them (footer_scene → clouds_rainbow) */
  FX.clouds = function (X) {
    var RB = ['255,90,90', '255,160,70', '255,220,90', '110,210,120', '90,170,255', '120,110,230', '180,110,220'];
    var cloud = function (g, x, y, sc, col) { g.fillStyle = col; g.beginPath(); [[0, 0, 12], [12, -6, 14], [26, 0, 11], [36, 3, 8], [-10, 3, 8]].forEach(function (q) { g.moveTo(x + q[0] * sc + q[2] * sc, y + q[1] * sc); g.arc(x + q[0] * sc, y + q[1] * sc, q[2] * sc, 0, TAU); }); g.rect(x - 10 * sc, y + 3 * sc, 46 * sc, 8 * sc); g.fill(); };
    X.canvas(function (g, W, H, t, dt, S) {
      g.clearRect(0, 0, W, H);
      // the sky, at footer_scene → background_opacity → clouds
      var bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, S.dark ? '#1c2c5c' : '#7fbff2'); bg.addColorStop(1, S.dark ? '#2b3f78' : '#cfe8fb');
      g.globalAlpha = bgAlpha('clouds'); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      if (C.clouds_rainbow !== false) {
        var cx = W * 0.72, cy = H * 1.35, R = H * 1.25, bw = Math.max(2.5, H * 0.04), a = (S.dark ? 0.22 : 0.3) * (0.85 + 0.15 * Math.sin(t * 0.4));
        RB.forEach(function (c, k) { g.strokeStyle = 'rgba(' + c + ',' + a.toFixed(3) + ')'; g.lineWidth = bw; g.beginPath(); g.arc(cx, cy, R - k * bw, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); });
      }
      // the clouds themselves at full strength (the nearer, bigger ones a touch brighter)
      S.c.forEach(function (k) { k.x += k.v * k.s * dt * 50; if (k.x > W + 60) k.x = -60; cloud(g, k.x, k.y, k.s, S.dark ? 'rgba(' + (56 + k.s * 16 | 0) + ',' + (68 + k.s * 16 | 0) + ',' + (110 + k.s * 18 | 0) + ',1)' : 'rgba(255,255,255,' + (0.88 + k.s * 0.08).toFixed(3) + ')'); });
    }, function (S, W, H) {
      if (S.c) return;
      S.c = []; for (var i = 0; i < Math.max(8, Math.round(W / 120)); i++) S.c.push({ x: rnd() * W, y: 18 + rnd() * Math.max(1, H - 30), s: 0.5 + rnd() * 0.9, v: 0.1 + rnd() * 0.25 });
      S.c.sort(function (a, b) { return a.s - b.s; });
    });
  };

  /* ---------- the campus ---------- */
  var SIL = function (S) { return S.dark ? 'rgba(3,6,16,0.72)' : 'rgba(52,46,43,0.14)'; };
  var CUT = function (S) { return S.dark ? 'rgba(14,19,32,0.96)' : 'rgba(246,245,248,0.96)'; };
  var LIT = function (S, a) { return S.dark ? 'rgba(255,205,130,' + a + ')' : 'rgba(250,70,22,' + (a * 0.75).toFixed(3) + ')'; };
  var visitorClock = (' ' + (root.getAttribute('data-fx') || '') + ' ').indexOf(' visitorclock ') !== -1;   // effects → visitor_clock
  var hourNow = function () {
    if (visitorClock) { var d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; }
    try { var h = 0, m = 0, s = 0; new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23', timeZone: TZ }).formatToParts(new Date()).forEach(function (q) { if (q.type === 'hour') h = +q.value; if (q.type === 'minute') m = +q.value; if (q.type === 'second') s = +q.value; }); return h + m / 60 + s / 3600; }
    catch (e) { var d = new Date(); return d.getHours() + d.getMinutes() / 60; }
  };
  var ground = function (P, W, base, a) { P.moveTo(0, base + 10); for (var x = 0; x <= W; x += 10) P.lineTo(x, base - (a || 6) - 3 * Math.sin(x * 0.006) - 2 * Math.sin(x * 0.019)); P.lineTo(W, base + 10); P.closePath(); };
  var oak = function (P, x, base, w, h) {
    P.rect(x - 3, base - h * 0.5, 6, h * 0.5);
    for (var k = 0; k < 7; k++) { var cx = x + (k - 3) * w * 0.13, cy = base - h * (0.62 + 0.1 * Math.sin(k * 2.3 + x)), rx = w * 0.17, ry = h * (0.2 + 0.05 * Math.cos(k * 1.7 + x)); P.moveTo(cx + rx, cy); P.ellipse(cx, cy, rx, ry, 0, 0, TAU); }
  };
  var moss = function (g, S, x, base, w, h, t, n) {
    g.strokeStyle = SIL(S); g.lineWidth = 1;
    for (var q = 0; q < (n || 8); q++) { var mx = x + (q - (n || 8) / 2) * w * 0.1, my = base - h * 0.5, sw = Math.sin(t * 1.1 + q + x) * 1.6; g.beginPath(); g.moveTo(mx, my); g.quadraticCurveTo(mx + sw, my + 6, mx + sw * 1.6, my + 10 + (q % 3) * 3); g.stroke(); }
  };
  var palm = function (g, S, x, base, h, t) {
    g.strokeStyle = SIL(S); g.lineCap = 'round';
    g.lineWidth = 3; g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + 6, base - h * 0.5, x + 3, base - h); g.stroke();
    g.lineWidth = 2; for (var f = 0; f < 6; f++) { var an = -Math.PI / 2 + (f - 2.5) * 0.55 + Math.sin(t + f) * 0.05; g.beginPath(); g.moveTo(x + 3, base - h); g.quadraticCurveTo(x + 3 + Math.cos(an) * 12, base - h + Math.sin(an) * 12 - 4, x + 3 + Math.cos(an) * 20, base - h + Math.sin(an) * 20 + 6); g.stroke(); }
  };
  // Century Tower: a plinth, a square shaft, the belfry with tall arches, a parapet with four corner pinnacles, a pointed roof
  var tower = function (P, x, base, h) {
    var w = h * 0.17;
    P.rect(x - w * 0.65, base - h * 0.05, w * 1.3, h * 0.05);
    P.rect(x - w / 2, base - h * 0.7, w, h * 0.66);
    P.rect(x - w * 0.46, base - h * 0.85, w * 0.92, h * 0.16);
    P.rect(x - w * 0.56, base - h * 0.87, w * 1.12, h * 0.03);
    [-1, 1].forEach(function (s) { P.moveTo(x + s * w * 0.56, base - h * 0.86); P.lineTo(x + s * w * 0.5, base - h * 0.95); P.lineTo(x + s * w * 0.42, base - h * 0.86); P.closePath(); });
    P.moveTo(x - w * 0.36, base - h * 0.86); P.lineTo(x, base - h); P.lineTo(x + w * 0.36, base - h * 0.86); P.closePath();
    return { x: x, w: w, h: h, cy: base - h * 0.6, r: w * 0.28, by: base - h * 0.77 };
  };
  var towerDetail = function (g, S, T, hands) {
    g.fillStyle = CUT(S);   // the two tall arches of the belfry
    [-1, 1].forEach(function (s) { var ax = T.x + s * T.w * 0.18, aw = T.w * 0.18, top = T.by - T.h * 0.05, bot = T.by + T.h * 0.06; g.beginPath(); g.moveTo(ax - aw / 2, bot); g.lineTo(ax - aw / 2, top + aw / 2); g.quadraticCurveTo(ax - aw / 2, top, ax, top - aw * 0.3); g.quadraticCurveTo(ax + aw / 2, top, ax + aw / 2, top + aw / 2); g.lineTo(ax + aw / 2, bot); g.closePath(); g.fill(); });
    g.fillStyle = S.dark ? 'rgba(255,225,170,0.9)' : 'rgba(255,240,225,0.95)'; g.beginPath(); g.arc(T.x, T.cy, T.r, 0, TAU); g.fill();   // a lit clock face with a ring
    g.strokeStyle = LIT(S, 0.9); g.lineWidth = 1; g.stroke();
    if (hands) {
      var h = hourNow(), ha = ((h % 12) / 12) * TAU - Math.PI / 2, ma = ((h % 1)) * TAU - Math.PI / 2;
      g.strokeStyle = S.dark ? 'rgba(14,19,32,0.95)' : 'rgba(52,46,43,0.85)'; g.lineCap = 'round';
      g.lineWidth = 1.3; g.beginPath(); g.moveTo(T.x, T.cy); g.lineTo(T.x + Math.cos(ha) * T.r * 0.55, T.cy + Math.sin(ha) * T.r * 0.55); g.stroke();
      g.lineWidth = 0.9; g.beginPath(); g.moveTo(T.x, T.cy); g.lineTo(T.x + Math.cos(ma) * T.r * 0.85, T.cy + Math.sin(ma) * T.r * 0.85); g.stroke();
    }
  };
  var bird = function (g, x, y, s, t, p) { var w = Math.sin(t * 8 + p) * s * 0.7; g.beginPath(); g.moveTo(x - s, y - w); g.quadraticCurveTo(x - s * 0.4, y - w * 0.3, x, y); g.quadraticCurveTo(x + s * 0.4, y - w * 0.3, x + s, y - w); g.stroke(); };

  /* The campus. Which parts are drawn, and where, comes from footer_scene → campus (see CAMPUS below):
     Lake Alice (water, cypress trees, the bat houses with bats pouring out, a gator's eyes), live oaks with
     students walking under them, Century Tower (its clock shows the time, the bells ring out), the auditorium
     with its glowing window, a palm, and The Swamp (light towers sweeping the sky, a wave in the crowd).
     On narrow screens only the lake, the tower, the stadium and the palm are drawn. */
  var CAMPUS = { lake: true, bats: true, lake_gator: true, oaks: true, people: true, tower: true, bells: true, hall: true, palm: true,
    swamp: true, beams: true, crowd: true, swamp_name: true, stars: true, lake_x: 12, tower_x: 50, swamp_x: 82, size: 1, strength: 0.14 };
  var CO = Object.assign({}, CAMPUS, C.campus || {});
  // for trying it out: footerCampus({ hall: false, tower_x: 45 }) changes the campus as it is drawn
  window.footerCampus = function (o) { Object.assign(CO, o || {}); };
  FX.campus = function (X) {
    X.canvas(function (g, W, H, t, dt, S) {
      g.clearRect(0, 0, W, H);
      var o = CO, wide = W >= 900, k = Math.max(0.5, Math.min(1.3, +o.size || 1)), base = H - 2, P = new Path2D();
      var sil = S.dark ? 'rgba(3,6,16,0.72)' : 'rgba(52,46,43,' + Math.max(0.04, Math.min(0.4, +o.strength || 0.14)).toFixed(3) + ')';
      if (o.stars) drawStars(g, S, t, 0.5);
      var pct = function (v, d) { v = +v; return W * (isNaN(v) ? d : v) / 100; };
      // the three landmarks and their widths
      var lw = W * (wide ? 0.18 : 0.26), lc = pct(o.lake_x, 12), lx0 = Math.max(4, lc - lw / 2), lx1 = Math.min(W - 4, lc + lw / 2);
      var tX = pct(o.tower_x, 50);
      var sw = W * (wide ? 0.15 : 0.28), sc = pct(o.swamp_x, 82), x0 = sc - sw / 2, x1 = sc + sw / 2;
      var water = base - Math.min(16, H * 0.18) * k, hx = [lx0 + (lx1 - lx0) * 0.42, lx0 + (lx1 - lx0) * 0.58];
      var top = base - Math.min(50, H * (wide ? 0.56 : 0.4)) * k, poleH = H * (wide ? 0.8 : 0.5) * k, poles = [x0 - 14, (x0 + x1) / 2, x1 + 14];
      var lakeR = o.lake ? lx1 : (o.bats ? hx[1] + 20 : W * 0.02), towR = o.tower ? tX : (o.swamp ? x0 - 30 : W * 0.98);
      // the fillers go in the gaps: oaks and people between the lake and the tower, the auditorium and a palm between the tower and the stadium
      var gapL = [lakeR + 20, (o.tower ? tX - 30 : towR)], gapR = [(o.tower ? tX + 30 : lakeR + 20), (o.swamp ? x0 - 34 : W - 10)];
      var oaks = [];
      if (wide && o.oaks && gapL[1] - gapL[0] > 160) { var gl = gapL[1] - gapL[0]; oaks.push([gapL[0] + gl * 0.3, 150 * k, 48 * k]); if (gl > 330) oaks.push([gapL[0] + gl * 0.72, 170 * k, 54 * k]); }
      if (wide && o.oaks && o.swamp && W - (x1 + 26) > 90) oaks.push([Math.min(W - 30, x1 + 26 + (W - x1 - 26) / 2), 120 * k, 44 * k]);
      var hall = null, gr = gapR[1] - gapR[0];
      if (wide && o.hall && gr > 150) { var hw = Math.min(W * 0.1, gr * 0.55); hall = { x0: gapR[0] + (gr - hw) / 2 - (o.palm ? 18 : 0), x1: gapR[0] + (gr + hw) / 2 - (o.palm ? 18 : 0) }; }
      var palmX = null;
      if (o.palm) palmX = wide ? (hall ? hall.x1 + 40 : gapR[0] + gr * 0.5) : (o.lake ? Math.min(lx1 + 26, tX - 30) : W * 0.3);
      // the stadium lights sweep the sky (behind everything)
      if (o.swamp && o.beams) {
        g.save(); g.globalCompositeOperation = S.dark ? 'lighter' : 'source-over';
        poles.forEach(function (px, n) {
          var a = -Math.PI / 2 + Math.sin(t * 0.4 + n * 1.7) * 0.5, c = n % 2 ? '120,150,255' : '255,140,70', ly = base - poleH;
          var bg = g.createLinearGradient(px, ly, px + Math.cos(a) * 150, ly + Math.sin(a) * 150);
          bg.addColorStop(0, 'rgba(' + c + ',' + (S.dark ? 0.26 : 0.16) + ')'); bg.addColorStop(1, 'rgba(' + c + ',0)');
          g.fillStyle = bg; g.beginPath(); g.moveTo(px, ly); g.lineTo(px + Math.cos(a - 0.12) * 160, ly + Math.sin(a - 0.12) * 160); g.lineTo(px + Math.cos(a + 0.12) * 160, ly + Math.sin(a + 0.12) * 160); g.closePath(); g.fill();
        });
        g.restore();
      }
      // one silhouette
      ground(P, W, base, 4);
      if (o.lake) [lx0 + 6, lx0 + 20, (lx0 + lx1) / 2 + (lx1 - lx0) * 0.22, lx1 - 8].forEach(function (x, n) { var h = (30 + (n % 2) * 9) * k; P.moveTo(x, water - h); P.lineTo(x + 7 * k, water); P.lineTo(x - 7 * k, water); P.closePath(); });
      var foot = o.lake ? water : base - 3;
      if (o.bats) hx.forEach(function (x, n) { var tp = foot - (40 + n * 5) * k; P.rect(x - 2, tp + 14 * k, 2, foot - tp - 14 * k); P.rect(x + 11 * k, tp + 14 * k, 2, foot - tp - 14 * k); P.rect(x - 3.5, tp + 2, 18 * k, 13 * k); P.moveTo(x - 5, tp + 3); P.lineTo(x + 5.5 * k, tp - 5 * k); P.lineTo(x + 16 * k, tp + 3); P.closePath(); });
      oaks.forEach(function (q) { oak(P, q[0], base, q[1], q[2]); });
      var T = o.tower ? tower(P, tX, base, (wide ? Math.min(H - 4, 84) : Math.min(H * 0.62, 60)) * k) : null;
      var ht = 0, hc = 0;
      if (hall) {
        ht = base - Math.min(30, H * 0.34) * k; hc = (hall.x0 + hall.x1) / 2;
        P.rect(hall.x0, ht, hall.x1 - hall.x0, base - ht);
        P.moveTo(hc - 24 * k, ht + 2); P.lineTo(hc, ht - 22 * k); P.lineTo(hc + 24 * k, ht + 2); P.closePath();
        for (var b = 0; b <= 6; b++) { var bx = hall.x0 + b * (hall.x1 - hall.x0) / 6; P.rect(bx - 2.5, ht - 5 * k, 5, base - ht + 5 * k); P.moveTo(bx - 2.5, ht - 5 * k); P.lineTo(bx, ht - 12 * k); P.lineTo(bx + 2.5, ht - 5 * k); P.closePath(); }
        [hc - 24 * k, hc + 24 * k].forEach(function (px) { P.rect(px - 3, ht - 19 * k, 6, 22 * k); P.moveTo(px - 3, ht - 19 * k); P.lineTo(px, ht - 28 * k); P.lineTo(px + 3, ht - 19 * k); P.closePath(); });
        var stw = hall.x1 + 5; P.rect(stw, ht - 12 * k, 17, base - ht + 12 * k); for (var c4 = 0; c4 < 3; c4++) P.rect(stw + c4 * 6, ht - 16 * k, 4, 4);
      }
      if (o.swamp) {
        P.moveTo(x0 - 26, base); P.lineTo(x0 - 15, top + 13); P.lineTo(x0, top + 5); P.lineTo(x1, top + 5); P.lineTo(x1 + 15, top + 13); P.lineTo(x1 + 26, base); P.closePath();
        P.rect(x0 + (x1 - x0) * 0.2, top - 9 * k, (x1 - x0) * 0.32, 15 * k);
        poles.forEach(function (px) { P.rect(px - 1.3, base - poleH, 2.6, poleH); P.rect(px - 6, base - poleH - 6, 12, 7); });
      }
      g.fillStyle = sil; g.fill(P);
      if (S.dark) { g.strokeStyle = 'rgba(142,162,255,0.16)'; g.lineWidth = 1; g.stroke(P); }   // a faint rim of moonlight so the shapes read on a dark page
      oaks.forEach(function (q) { moss(g, S, q[0], base, q[1], q[2], t, 8); });
      if (palmX != null) palm(g, S, palmX, base, (wide ? 46 : 40) * k, t);
      // the lake: water, the bat houses reflected, ripples, a gator's eyes
      if (o.lake) {
        g.fillStyle = S.dark ? 'rgba(60,90,150,0.25)' : 'rgba(0,60,190,0.08)'; g.fillRect(lx0 - 10, water, lx1 - lx0 + 20, base - water + 2);
        if (o.bats) { g.save(); g.globalAlpha = 0.3; g.translate(0, water * 2); g.scale(1, -1); g.fillStyle = sil; hx.forEach(function (x, n) { var tp = water - (40 + n * 5) * k; g.fillRect(x - 3.5, tp + 2, 18 * k, 13 * k); }); g.restore(); }
        g.strokeStyle = S.dark ? 'rgba(170,190,255,0.2)' : 'rgba(255,255,255,0.75)'; g.lineWidth = 1;
        for (var l = 0; l < 5; l++) { var ly = water + 3 + (l % 4) * 3, ox = lx0 + ((t * 10 + l * 53) % (lx1 - lx0)); g.beginPath(); g.moveTo(ox, ly); g.lineTo(Math.min(lx1, ox + 18 + l * 4), ly); g.stroke(); }
        if (o.lake_gator) {
          var gx = lx0 + 10 + ((t * 6) % Math.max(20, lx1 - lx0 - 30)), gy = water + 4;
          g.fillStyle = S.dark ? 'rgba(111,174,90,0.85)' : 'rgba(63,111,53,0.7)';
          g.beginPath(); g.ellipse(gx, gy, 10, 2, 0, Math.PI, TAU); g.fill(); g.beginPath(); g.arc(gx - 5, gy - 1.8, 2, Math.PI, TAU); g.fill(); g.beginPath(); g.arc(gx - 1, gy - 1.8, 2, Math.PI, TAU); g.fill();
        }
      }
      // the tower: a lit clock with the time in Gainesville, the bells ringing out every few seconds
      if (T) {
        towerDetail(g, S, T, true);
        var u = (t % 8) / 8;
        if (o.bells && u < 0.55) for (var q2 = 0; q2 < 3; q2++) { var v = u / 0.55 - q2 * 0.18; if (v <= 0 || v >= 1) continue; g.strokeStyle = LIT(S, (0.5 * (1 - v)).toFixed(3)); g.lineWidth = 1.3; g.beginPath(); g.arc(T.x, T.by, 10 + v * 60, -Math.PI * 0.85, -Math.PI * 0.15); g.stroke(); }
      }
      // the auditorium's great window glows like stained glass; the side windows are lit
      if (hall) {
        var glass = ['250,70,22', '59,85,217', '255,190,80', '167,139,250', '60,170,140'], ww = 16 * k, wt = ht - 10 * k, wb = base - 5;
        g.save(); g.beginPath(); g.moveTo(hc - ww / 2, wb); g.lineTo(hc - ww / 2, wt + 8); g.quadraticCurveTo(hc - ww / 2, wt, hc, wt - 4); g.quadraticCurveTo(hc + ww / 2, wt, hc + ww / 2, wt + 8); g.lineTo(hc + ww / 2, wb); g.closePath(); g.clip();
        for (var py = wt - 4; py < wb; py += 4) for (var px2 = hc - ww / 2; px2 < hc + ww / 2; px2 += 4) {
          var gk = Math.abs(Math.floor(px2 * 7 + py * 3)) % glass.length, ga = S.dark ? 0.55 + 0.35 * Math.sin(t * 1.3 + px2 + py) : 0.35 + 0.2 * Math.sin(t * 1.3 + px2 + py);
          g.fillStyle = 'rgba(' + glass[gk] + ',' + ga.toFixed(3) + ')'; g.fillRect(px2 + 0.5, py + 0.5, 3.2, 3.2);
        }
        g.restore();
        g.fillStyle = LIT(S, 0.55);
        for (var w = 0; w < 6; w++) { var wx = hall.x0 + (w + 0.5) * (hall.x1 - hall.x0) / 6; if (Math.abs(wx - hc) < 14) continue; g.beginPath(); g.moveTo(wx - 2, base - 5); g.lineTo(wx - 2, ht + 8); g.arc(wx, ht + 8, 2, Math.PI, 0); g.lineTo(wx + 2, base - 5); g.fill(); }
      }
      // the stadium: arches, its name, lit lamps, the crowd wave
      if (o.swamp) {
        g.fillStyle = CUT(S);
        var na = Math.max(5, Math.round((x1 - x0) / 18));
        for (var a = 0; a < na; a++) { var ax = x0 + 8 + a * ((x1 - x0 - 16) / (na - 1)); g.beginPath(); g.moveTo(ax - 3.5, base); g.lineTo(ax - 3.5, base - 8); g.arc(ax, base - 8, 3.5, Math.PI, 0); g.lineTo(ax + 3.5, base); g.fill(); }
        if (o.swamp_name && x1 - x0 > 120) { g.font = '700 8.5px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.fillText('THE  SWAMP', (x0 + x1) / 2, top + 25); }
        poles.forEach(function (px) { g.fillStyle = LIT(S, 0.85 + 0.15 * Math.sin(t * 3 + px)); g.fillRect(px - 5, base - poleH - 5, 10, 4.5); });
        if (o.crowd) { var wave = (t * 0.35) % 1.4 - 0.2, nc = Math.max(24, Math.round((x1 - x0) / 4)); g.fillStyle = sil; for (var c = 0; c < nc; c++) { var cx = x0 + 2 + c * ((x1 - x0 - 4) / (nc - 1)), up = Math.max(0, 1 - Math.abs(c / (nc - 1) - wave) * 9); g.beginPath(); g.arc(cx, top + 3.5 - up * 4, 1.2, 0, TAU); g.fill(); } }
      }
      // students walking under the oaks, and a bike
      if (wide && o.people && gapL[1] - gapL[0] > 120) {
        var ink2 = S.dark ? 'rgba(220,225,240,0.55)' : 'rgba(52,46,43,' + Math.min(0.6, (+o.strength || 0.14) * 2.9).toFixed(3) + ')';
        g.strokeStyle = ink2; g.fillStyle = ink2; g.lineCap = 'round';
        S.p.forEach(function (p) {
          var a0 = gapL[0], a1 = p.bike ? Math.min(W - 20, (o.tower ? tX + 140 : gapL[1])) : gapL[1];
          p.u += p.v * dt / Math.max(40, a1 - a0); if (p.u > 1) p.u -= 1; if (p.u < 0) p.u += 1;
          var x = a0 + p.u * (a1 - a0), y = base - 4, swg = Math.sin(t * 7 * Math.abs(p.v) / 30 + p.ph) * 3.2;
          if (p.bike) {
            g.lineWidth = 1.2; g.beginPath(); g.arc(x - 7, y - 4, 4, 0, TAU); g.moveTo(x + 11, y - 4); g.arc(x + 7, y - 4, 4, 0, TAU); g.stroke();
            g.beginPath(); g.moveTo(x - 7, y - 4); g.lineTo(x, y - 9); g.lineTo(x + 7, y - 4); g.moveTo(x, y - 9); g.lineTo(x - 1, y - 17); g.stroke();
            g.beginPath(); g.arc(x - 1, y - 20, 2.4, 0, TAU); g.fill();
          } else {
            g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + swg, y); g.moveTo(x, y - 6); g.lineTo(x - swg, y); g.moveTo(x, y - 6); g.lineTo(x, y - 15); g.stroke();
            g.beginPath(); g.arc(x, y - 18, 2.5, 0, TAU); g.fill();
            if (p.bag) g.fillRect(x - (p.v > 0 ? 4.5 : -1.5), y - 14, 3, 5);
          }
        });
      }
      // bats pour out of the houses and spread across the sky
      if (o.bats) {
        if (S.b.length < 70 && rnd() < dt * 16) { var k2 = rnd() < 0.5 ? 0 : 1; S.b.push({ x: hx[k2] + 5, y: foot - 42 * k - k2 * 5, vx: (rnd() - 0.5) * 30, vy: -18 - rnd() * 22, p: rnd() * 6, s: 2.2 + rnd() * 1.5, life: 0, dir: rnd() < 0.35 ? -1 : 1 }); }
        g.strokeStyle = S.dark ? 'rgba(225,228,240,0.7)' : 'rgba(52,46,43,' + Math.min(0.7, (+o.strength || 0.14) * 4).toFixed(3) + ')'; g.lineWidth = 1;
        S.b = S.b.filter(function (bt) {
          bt.life += dt; bt.vx += Math.sin(t * 2 + bt.p) * 40 * dt + (bt.life > 1.2 ? bt.dir * 26 * dt : 0); bt.vy += (bt.y < 8 ? 30 : -4) * dt;
          bt.x += bt.vx * dt; bt.y += bt.vy * dt + Math.sin(t * 6 + bt.p) * 0.4;
          bird(g, bt.x, bt.y, bt.s, t * 2.2, bt.p);
          return bt.x > -20 && bt.x < W + 20 && bt.life < 16;
        });
      } else S.b = [];
    }, function (S, W, H) {
      stars(S, W, H * 0.45, 16); S.b = [];
      S.p = [];
      for (var i = 0; i < 4; i++) S.p.push({ u: rnd(), v: (rnd() < 0.5 ? -1 : 1) * (12 + rnd() * 12), ph: rnd() * 6, bag: rnd() < 0.6 });
      S.p.push({ u: rnd(), v: 44, ph: 0, bike: true });
    });
  };

  /* ---------- which scene, by the hour in Gainesville ---------- */
  var starts = (C.starts && C.starts.length === 4) ? C.starts.map(Number) : [5, 11, 14, 18];
  var slot = function (h) { return h >= starts[0] && h < starts[1] ? 'morning' : h >= starts[1] && h < starts[2] ? 'noon' : h >= starts[2] && h < starts[3] ? 'afternoon' : 'evening'; };
  var running = null;
  var start = function (name) {
    if (running === name) return;
    if (cur) { cur.stop(); cur = null; }
    running = name;
    foot.classList.toggle('ffx-on', !!FX[name]);
    foot.setAttribute('data-scene', name);
    if (FX[name]) { cur = Ctx(); FX[name](cur); }
  };
  var pick = function () { var s = slot(hourNow()); foot.setAttribute('data-slot', s); start(C[s] || 'stars'); };
  pick();
  setInterval(pick, 60000);
  // for trying it out: footerScene('campus') shows one scene, footerScene() goes back to the clock
  window.footerScene = function (name) { if (name) start(name); else { running = null; pick(); } };
})();
