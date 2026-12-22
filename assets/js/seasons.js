/* The header changes with the seasons, and the footer has a night sky. Each has its own switch in _config.yml:
     header → fx_amount   how much falls in the header (petals, leaves, snow): 1 = the full amount
     header → fx_fall_on_page, fx_fall_depth, fx_fall_amount
                          the petals, leaves and snow also fall out of the header down over the page and fade away
                          that far down the screen, just like the holiday snow (holidays → snow_depth, snow_amount)
     header → fx          stars (twinkling stars and a shooting star now and then), auto (by the date in
                          Gainesville: Mar–May spring, Jun–Aug summer, Sep–Nov autumn, Dec–Feb winter),
                          spring, summer, autumn, winter, or none
                          spring: cherry blossom petals · summer: a wave along the bottom whose crests throw up droplets
                          (and a warm sun unless header → summer_sun is false)
                          autumn: falling leaves · winter: snow that settles along the bottom edge
                          (to preview one, add ?season=winter to the address; fall works for autumn)
     effects → footer_stars   twinkling stars in the footer, and a shooting star now and then (brighter than the header's)
   Nothing moves for visitors who ask for less motion, or in the "less motion" mode of the header button. */
(function () {
  'use strict';

  var root = document.documentElement;
  var fx = (root.getAttribute('data-fx') || '').split(/\s+/);
  var has = function (n) { return fx.indexOf(n) !== -1; };
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var rnd = Math.random;
  var clamp01 = function (u) { return Math.max(0, Math.min(1, u)); };
  var around = function (v, lo, hi) { var w = hi - lo; return ((v - lo) % w + w) % w + lo; };
  var paused = function () { return root.classList.contains('lite') || root.classList.contains('retro') || document.hidden; };
  var isDark = function () {   // light text means a dark page
    var m = (getComputedStyle(document.body).color || '').match(/\d+/g);
    return m ? (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) > 140 : false;
  };

  /* a canvas behind the content of host, the size of host; draw(g, W, H, t, dt, S) every frame while it is on screen */
  var canvasLayer = function (host, cls, draw, init) {
    var d = document.createElement('div');
    d.className = 'sfx ' + cls;
    d.setAttribute('aria-hidden', 'true');
    var c = document.createElement('canvas');
    d.appendChild(c);
    host.insertBefore(d, host.firstChild);
    var g = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = 0, H = 0, S = {}, t0 = performance.now(), last = t0, seen = true, frames = 0, was = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }).observe(host);
    var size = function () {
      var w = host.clientWidth, h = host.clientHeight;
      if (w === W && h === H) return;
      W = w; H = h;
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      c.style.width = W + 'px'; c.style.height = H + 'px';
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      S.dark = isDark();
      if (init) init(S, W, H);
    };
    var f = function (now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (seen && !paused()) {
        size();
        if (++frames % 60 === 0) S.dark = isDark();          // follows the light / dark switch
        draw(g, W, H, (now - t0) / 1000, dt, S);
        was = true;
      } else if (was && paused()) { g.clearRect(0, 0, W, H); was = false; }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  };

  // header → fx_amount: how much falls in the header (1 = the full amount)
  var hdrEl = document.querySelector('.site-header[data-season]');
  var AMOUNT = hdrEl ? parseFloat(hdrEl.getAttribute('data-season-amount')) : 1;
  if (!(AMOUNT >= 0)) AMOUNT = 1;

  /* things that drift down across the header and come back at the top */
  var falling = function (host, cls, every, make, paint, tint) {
    canvasLayer(host, cls, function (g, W, H, t, dt, S) {
      g.clearRect(0, 0, W, H);
      if (tint) { g.fillStyle = tint(g, W, H); g.fillRect(0, 0, W, H); }
      S.p.forEach(function (p) {
        p.x += (p.vx + Math.sin(t * p.sw + p.ph) * p.amp) * dt;
        p.y += p.vy * dt;
        p.r += p.spin * dt;
        if (p.y > H + 12) { p.y = -12; p.x = rnd() * W; }
        p.x = around(p.x, -20, W + 20);
        paint(g, p, t);
      });
    }, function (S, W) {
      S.p = [];
      for (var i = 0; i < Math.round(W / every * AMOUNT); i++) { var p = make(); p.x = rnd() * W; p.y = rnd() * 80 - 10; S.p.push(p); }
    });
  };

  // a teardrop: a plump round head leading, a tapered tail trailing behind the way it moves (angle = direction of travel)
  var drawDrop = function (g, x, y, r, angle, fill) {
    g.save(); g.translate(x, y); g.rotate(angle);
    g.fillStyle = fill;
    g.beginPath(); g.moveTo(-2.4 * r, 0);
    g.bezierCurveTo(-1.2 * r, -0.25 * r, -0.45 * r, -r, 0, -r);
    g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    g.bezierCurveTo(-0.45 * r, r, -1.2 * r, 0.25 * r, -2.4 * r, 0);
    g.closePath(); g.fill();
    g.restore();
  };
  var PETALS = ['255,183,207', '255,160,190', '255,210,225', '250,140,175'];
  var makePetal = function () { return { vx: 22 + rnd() * 30, vy: 8 + rnd() * 14, sw: 1 + rnd() * 1.5, ph: rnd() * 6, amp: 18, r: rnd() * 6, spin: (rnd() - 0.5) * 3, s: 4 + rnd() * 4, c: PETALS[(rnd() * 4) | 0], f: rnd() * 6 }; };
  var paintPetal = function (g, p, t, a) {
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.abs(Math.cos(t * 2 + p.f)) * 0.7 + 0.3);
    g.fillStyle = 'rgba(' + p.c + ', ' + (0.9 * (a == null ? 1 : a)).toFixed(3) + ')';
    g.beginPath(); g.moveTo(0, -p.s);
    g.bezierCurveTo(p.s * 0.9, -p.s * 0.6, p.s * 0.7, p.s * 0.7, 0, p.s);
    g.bezierCurveTo(-p.s * 0.7, p.s * 0.7, -p.s * 0.9, -p.s * 0.6, 0, -p.s);
    g.fill(); g.restore();
  };
  var LEAVES = ['250,70,22', '232,118,43', '194,65,12', '245,176,65', '180,83,9'];
  var makeLeaf = function () { return { vx: 26 + rnd() * 34, vy: 10 + rnd() * 16, sw: 0.8 + rnd() * 1.2, ph: rnd() * 6, amp: 24, r: rnd() * 6, spin: (rnd() - 0.5) * 2.4, s: 5 + rnd() * 4, c: LEAVES[(rnd() * LEAVES.length) | 0], f: rnd() * 6 }; };
  var paintLeaf = function (g, p, t, a) {
    var s = p.s, k = a == null ? 1 : a;
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(Math.cos(t * 1.6 + p.f) * 0.8 + 0.2 || 0.2, 1);   // the leaf turns over as it falls
    g.fillStyle = 'rgba(' + p.c + ', ' + (0.88 * k).toFixed(3) + ')';
    g.beginPath(); g.moveTo(0, -s * 1.3);
    [[0.5, -0.8], [1.1, -0.9], [0.8, -0.2], [1.2, 0.3], [0.5, 0.4], [0.3, 1], [-0.3, 1], [-0.5, 0.4], [-1.2, 0.3], [-0.8, -0.2], [-1.1, -0.9], [-0.5, -0.8]]
      .forEach(function (q) { g.lineTo(q[0] * s, q[1] * s); });
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120, 40, 10, ' + (0.45 * k).toFixed(3) + ')'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s * 1.5); g.stroke();
    g.restore();
  };

  var SEASONS = {
    // cherry blossom petals
    spring: function (host) {
      falling(host, 'sfx-spring', 34, makePetal, paintPetal, function (g, W) { var gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(255, 190, 215, 0.16)'); gr.addColorStop(0.6, 'rgba(255, 190, 215, 0)'); return gr; });
    },
    // waves along the bottom edge: several swells roll through at once, each rearing up as it passes and subsiding again —
    // and every one that is up throws spray off its crest every which way, to fall back into the water (and, with
    // header → fx_fall_on_page, on over the edge onto the page). No foam, no breaking: just the water heaving and the spray.
    // A warm sun in the corner unless header → summer_sun is false.
    summer: function (host) {
      var sun = !hdrEl || hdrEl.getAttribute('data-season-sun') !== 'false';
      canvasLayer(host, 'sfx-summer', function (g, W, H, t, dt, S) {
        g.clearRect(0, 0, W, H);
        if (sun) {
          var sx = W * 0.9, sy = -6, gr = g.createRadialGradient(sx, sy, 0, sx, sy, 180);
          gr.addColorStop(0, 'rgba(255, 214, 120, 0.55)'); gr.addColorStop(0.35, 'rgba(255, 170, 80, 0.2)'); gr.addColorStop(1, 'rgba(255, 170, 80, 0)');
          g.fillStyle = gr; g.fillRect(0, 0, W, H);
          g.save(); g.translate(sx, sy); g.rotate(t * 0.08);
          for (var i = 0; i < 14; i++) { g.rotate(Math.PI * 2 / 14); g.fillStyle = 'rgba(255, 190, 90, 0.07)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-14, 260); g.lineTo(14, 260); g.fill(); }
          g.restore();
        }
        S.d = S.d || []; S.swells = S.swells || [];
        S.nextSwell = S.nextSwell == null ? 0 : S.nextSwell - dt;
        // the water's edge at x: two slow ripples, plus every swell that is rolling through
        var crest = function (x) {
          var y = H - 6 - 3 * Math.sin(x / 70 + t * 0.9) - 1.5 * Math.sin(x / 27 - t * 1.4);
          for (var i2 = 0; i2 < S.swells.length; i2++) { var sw = S.swells[i2], u = (x - sw.x) / sw.w; y -= sw.amp * sw.env * Math.exp(-2.2 * u * u); }
          return y;
        };
        // the swells: as many as the water is wide (three on a phone, up to six on a wide screen), each rolling one way or the
        // other, rearing up over a second or so and subsiding over two or three more; as soon as one has died another is born,
        // so there are always waves up — and every wave that is up throws spray, the most at its crest, never just one at a time
        var N = Math.max(3, Math.min(6, Math.round(W / 320))), ws = Math.min(1, W / 700);   // (narrower swells on a phone)
        if (S.swells.length < N && S.nextSwell <= 0) {
          S.nextSwell = 0.15 + rnd() * 0.45;
          S.swells.push({ x: W * (0.06 + rnd() * 0.88), dir: rnd() < 0.5 ? 1 : -1, v: 45 + rnd() * 50, w: (70 + rnd() * 90) * ws, amp: (7 + rnd() * 6) * Math.sqrt(ws), age: 0, env: 0, rise: 0.8 + rnd() * 0.9, acc: 0 });
        }
        // how much spray the water throws a second, all the swells together. With header → fx_fall_on_page it is worked back
        // from the page: the page wants as many droplets on it as the other seasons have petals or flakes, which takes
        // hand.rate of them a second, and only a fraction (gain: what comes back to the water over what is thrown, both
        // measured as smoothed rates) of the spray falls back over the edge; otherwise it simply follows header → fx_amount
        var hand0 = root.__summerDrops, total = (20 + 8 * N) * AMOUNT;
        S.tr = S.tr == null ? total : S.tr; S.hr = S.hr == null ? total * 0.5 : S.hr; S.corr = S.corr || 1;
        var gain = Math.max(0.15, Math.min(0.9, S.tr > 5 ? S.hr / S.tr : 0.5));
        if (hand0 && hand0.rate > 0) { total = Math.min(400, hand0.rate / gain); hand0.total = total; hand0.gain = gain; hand0.swells = S.swells.length; hand0.thrown = S.tr; }
        // (the swells come and go, so what they actually throw drifts from total; a slow correction keeps it there)
        S.corr = Math.max(0.5, Math.min(2.5, S.corr * (1 + (total - S.tr) / Math.max(1, total) * dt * 0.5)));
        var thrown0 = 0, handed0 = 0;
        for (var i3 = S.swells.length - 1; i3 >= 0; i3--) {
          var sw2 = S.swells[i3]; sw2.age += dt; sw2.x += sw2.dir * sw2.v * dt;
          var k = sw2.age / sw2.rise;
          sw2.env = k < 1 ? Math.pow(k, 1.6) : Math.max(0, 1 - (k - 1) * 0.6);
          if (sw2.x > W + 100 || sw2.x < -100 || (sw2.env <= 0 && k > 1)) { S.swells.splice(i3, 1); continue; }
          // its share of the spray goes with its height (a little more than in proportion, so the crests throw most but even a
          // low wave throws some; 0.41 is a swell's mean share over its life, so N swells together throw about total a second);
          // off the whole crest, every direction, every speed
          sw2.acc += total * S.corr * Math.pow(sw2.env, 1.2) / (0.41 * N) * dt;
          while (sw2.acc >= 1) {
            sw2.acc -= 1; thrown0++;
            var x = sw2.x + (rnd() + rnd() - 1) * sw2.w * 0.9, ang = -Math.PI * rnd(), sp = 8 + rnd() * 110, mist = rnd() < 0.3;
            S.d.push({ x: x, y: crest(x) + rnd() * 2, vx: Math.cos(ang) * sp + sw2.dir * 10 + (rnd() - 0.5) * 30, vy: Math.sin(ang) * sp - sw2.amp * sw2.env * 2, s: mist ? 0.45 + rnd() * 0.35 : 0.75 + rnd() * 0.95, a: mist ? 0.3 + rnd() * 0.3 : 0.5 + rnd() * 0.4, age: 0, life: 0.5 + rnd() * 1.3, tw: 80 + rnd() * 180, ph: rnd() * 6 });
          }
        }
        S.tr += (thrown0 / Math.max(0.001, dt) - S.tr) * Math.min(1, dt / 4);
        // the water: two bands under the edge, the upper one lighter, the swells heaving in both
        var water = S.dark ? ['80, 150, 220', '50, 120, 200'] : ['90, 170, 230', '60, 140, 220'];
        [[water[0], 0.35, 0], [water[1], 0.25, 3]].forEach(function (w) {
          g.beginPath(); g.moveTo(0, H);
          for (var x2 = 0; x2 <= W; x2 += 6) g.lineTo(x2, crest(x2) + w[2]);
          g.lineTo(W, H); g.closePath(); g.fillStyle = 'rgba(' + w[0] + ', ' + w[1] + ')'; g.fill();
        });
        // the spray: gravity, drag and a lot of turbulence, each drop drawn as a teardrop the way it happens to be moving
        var dropFill = 'rgba(' + (S.dark ? '170, 215, 255' : '60, 140, 220') + ', ';
        var hand = root.__summerDrops, hr = hand ? host.getBoundingClientRect() : null;
        for (var j = S.d.length - 1; j >= 0; j--) {
          var d = S.d[j];
          d.age += dt;
          d.vy += 150 * dt; d.vx += (rnd() - 0.5) * d.tw * dt; d.vy += (rnd() - 0.5) * d.tw * dt;
          d.vx *= Math.pow(0.45, dt); d.x += d.vx * dt; d.y += d.vy * dt;
          var fade = Math.max(0, 1 - d.age / d.life);
          if (d.y > crest(d.x) + 1 && d.vy > 0 && d.age > 0.08) {
            // back at the water: the spray carries on over the edge onto the page, as long as the page wants more
            // (handed0 counts every drop that makes it back here, whether or not the page takes it — the page's refusal when
            // full must not read as spray lost in the air, or the waves would throw more to make up for it)
            handed0++;
            if (hand && hand.count < hand.need * 2) { hand.push({ x: hr.left + d.x, y: hr.bottom - 2, vx: d.vx, vy: d.vy, s: d.s, a: d.a * fade, ph: rnd() * 6, tw: d.tw * 0.6 }); hand.count++; }
            S.d.splice(j, 1); continue;
          }
          if (fade <= 0 || d.x < -6 || d.x > W + 6) { S.d.splice(j, 1); continue; }
          drawDrop(g, d.x, d.y, d.s, Math.atan2(d.vy, d.vx), dropFill + (d.a * Math.sqrt(fade)).toFixed(2) + ')');
        }
        S.hr += (handed0 / Math.max(0.001, dt) - S.hr) * Math.min(1, dt / 4);
        if (S.d.length > 700) S.d.splice(0, S.d.length - 700);
      });
    },
    // leaves tumble across in orange, rust and gold
    autumn: function (host) {
      falling(host, 'sfx-autumn', 46, makeLeaf, paintLeaf, function (g, W) { var gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(250, 120, 50, 0.1)'); gr.addColorStop(1, 'rgba(250, 70, 22, 0.04)'); return gr; });
    },
    // snow falls and settles along the bottom edge
    winter: function (host) {
      canvasLayer(host, 'sfx-winter', function (g, W, H, t, dt, S) {
        g.clearRect(0, 0, W, H);
        var dark = S.dark, gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, dark ? 'rgba(120, 150, 220, 0.1)' : 'rgba(170, 195, 235, 0.16)'); gr.addColorStop(1, 'rgba(170, 195, 235, 0)');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.fillStyle = dark ? 'rgba(255, 255, 255, 0.9)' : 'rgba(140, 165, 210, 0.9)';
        S.p.forEach(function (p) {
          p.y += p.vy * dt; p.x += Math.sin(t * p.sw + p.ph) * 12 * dt;
          if (p.y > H) { p.y = -4; p.x = rnd() * W; }
          g.beginPath(); g.arc(p.x, p.y, p.s, 0, 6.283); g.fill();
        });
        var cap = 1.5 + 3 * clamp01(t / 6);   // the snow on the ledge builds up over the first seconds
        g.beginPath(); g.moveTo(0, H);
        for (var x = 0; x <= W; x += 6) g.lineTo(x, H - cap - 1.6 * Math.sin(x / 23) - 1.2 * Math.sin(x / 7 + 1));
        g.lineTo(W, H); g.closePath();
        g.fillStyle = dark ? 'rgba(255, 255, 255, 0.85)' : '#ffffff'; g.fill();
        if (!dark) { g.strokeStyle = 'rgba(150, 175, 215, 0.55)'; g.lineWidth = 1; g.stroke(); }
      }, function (S, W) {
        S.p = [];
        for (var i = 0; i < Math.round(W / 14 * AMOUNT); i++) S.p.push({ x: rnd() * W, y: rnd() * 70, vy: 12 + rnd() * 22, s: 0.8 + rnd() * 1.8, sw: 0.8 + rnd(), ph: rnd() * 6 });
      });
    }
  };

  /* which season it is in Gainesville */
  var seasonNow = function () {
    var m = new Date().getMonth() + 1;
    // effects → visitor_clock: the visitor's own calendar; otherwise the date in Gainesville
    if (!has('visitorclock')) try { m = Number(new Intl.DateTimeFormat('en-US', { month: 'numeric', timeZone: 'America/New_York' }).format(new Date())); } catch (e) { /* the visitor's own clock */ }
    return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
  };

  /* ---------- Stars: twinkling stars and a shooting star now and then (header → fx: stars, effects → footer_stars) ----------
     bold: bigger, brighter stars that twinkle faster, and longer shooting stars that come more often (the footer) */
  var starSky = function (host, cls, bold) {
    var B = bold ? { every: 11, r0: 0.8, r1: 1.6, a0: 0.4, a1: 0.6, odds: 0.011, len: 120, speed: 300, width: 2.2, f0: 1.8, f1: 3.4 }
                 : { every: 16, r0: 0.5, r1: 1.2, a0: 0.25, a1: 0.55, odds: 0.006, len: 70, speed: 260, width: 1.6, f0: 0.6, f1: 2 };
    canvasLayer(host, cls, function (g, W, H, t, dt, S) {
      g.clearRect(0, 0, W, H);
      var ink = S.dark ? '255, 255, 255' : (bold ? '45, 65, 150' : '60, 80, 150');
      S.s.forEach(function (s) {
        var a = B.a0 + B.a1 * (0.5 + 0.5 * Math.sin(t * s.f + s.p));
        g.fillStyle = 'rgba(' + ink + ', ' + a.toFixed(3) + ')';
        g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.283); g.fill();
        if (bold && s.r > 1.9) {   // the biggest ones get a small four-point sparkle
          g.strokeStyle = 'rgba(' + ink + ', ' + (a * 0.55).toFixed(3) + ')'; g.lineWidth = 0.8;
          var k = s.r * 2.6 * (0.7 + 0.3 * Math.sin(t * s.f * 1.3 + s.p));
          g.beginPath(); g.moveTo(s.x - k, s.y); g.lineTo(s.x + k, s.y); g.moveTo(s.x, s.y - k); g.lineTo(s.x, s.y + k); g.stroke();
        }
      });
      if (!S.sh || S.sh.t > 1) {
        if (rnd() < B.odds) S.sh = { x: rnd() * W * 0.7, y: rnd() * H * 0.45, t: 0 };
      } else {
        S.sh.t += dt * 1.4;
        var fade = 1 - S.sh.t, dx = B.len, dy = B.len * 0.17;
        var x = S.sh.x + S.sh.t * B.speed, y = S.sh.y + S.sh.t * B.speed * 0.17, gr = g.createLinearGradient(x - dx, y - dy, x, y);
        gr.addColorStop(0, 'rgba(250, 140, 90, 0)'); gr.addColorStop(1, 'rgba(250, 140, 90, ' + (0.95 * fade).toFixed(3) + ')');
        g.strokeStyle = gr; g.lineWidth = B.width; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x, y); g.stroke();
        if (bold) {   // a bright head
          var hg = g.createRadialGradient(x, y, 0, x, y, 7);
          hg.addColorStop(0, 'rgba(255, 220, 190, ' + (0.9 * fade).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(255, 180, 120, 0)');
          g.fillStyle = hg; g.beginPath(); g.arc(x, y, 7, 0, 6.283); g.fill();
        }
      }
    }, function (S, W, H) {
      S.s = [];
      for (var i = 0; i < Math.round(W / B.every); i++) S.s.push({ x: rnd() * W, y: rnd() * H, r: B.r0 + rnd() * B.r1 + (bold && rnd() < 0.08 ? 0.6 : 0), f: B.f0 + rnd() * B.f1, p: rnd() * 6 });   // f: how fast it twinkles
    });
  };
  SEASONS.stars = function (host) { starSky(host, 'sfx-stars', false); };

  /* ---------- header → fx_fall_on_page: the season's petals, leaves or snow also fall over the page, from the top of the
     screen down to fx_fall_depth of it, fading out over the last third of the way — the same as the holiday snow ---------- */
  var pageFall = function (season) {
    if (!hdrEl || !hdrEl.hasAttribute('data-season-fall') || !{ spring: 1, summer: 1, autumn: 1, winter: 1 }[season]) return;
    var depth = Math.max(0.1, Math.min(1, parseFloat(hdrEl.getAttribute('data-season-fall')) || 0.4));
    var amount = Math.max(0, Math.min(1, parseFloat(hdrEl.getAttribute('data-season-fall-amount'))));
    if (!(amount > 0)) return;
    var c = document.createElement('canvas');
    c.className = 'season-fall';
    c.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(c, document.body.firstChild);
    var g = c.getContext('2d'), W = 0, H = 0, P = [], last = performance.now(), was = false;
    // summer: no particles of its own — the header's splashes hand over the droplets that fall past the water's edge,
    // fx_fall_amount being the share of the spray that does (so what falls on the page matches the splashes above)
    var hand = null;
    if (season === 'summer') { hand = root.__summerDrops = []; hand.need = 0; hand.count = 0; hand.rate = 0; hand.dwell = 2.5; }
    var make = season === 'spring' ? makePetal : season === 'autumn' ? makeLeaf
      : function () { return { s: 0.8 + rnd() * 2.2, vy: 21 + rnd() * 36, sw: 0.3 + rnd() * 0.9, ph: rnd() * 6, amp: 24, vx: 0, r: 0, spin: 0 }; };
    var paint = season === 'spring' ? paintPetal : season === 'autumn' ? paintLeaf
      : function (g2, p, t, a, dark) { g2.fillStyle = 'rgba(' + (dark ? '255,255,255' : '150,170,215') + ',' + ((dark ? 0.85 : 0.75) * a).toFixed(3) + ')'; g2.beginPath(); g2.arc(p.x, p.y, p.s, 0, 6.283); g2.fill(); };
    var size = function () {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (hand) { hand.need = Math.round(Math.min(130, Math.round((W * H) / 12000)) * amount); hand.rate = hand.need / hand.dwell; return; }   // as many as the other seasons keep on the page
      var n = Math.round(Math.min(130, Math.round((W * H) / 12000)) * amount);   // the same count as the holiday snow
      while (P.length < n) { var p = make(); p.x = rnd() * W; p.y = rnd() * H * depth; P.push(p); }
      P.length = n;
    };
    size();
    window.addEventListener('resize', size);
    var dark = isDark(), frames = 0;
    var f = function (now) {
      requestAnimationFrame(f);
      var dt = Math.min(0.05, (now - last) / 1000), t = now / 1000;
      last = now;
      // while the holiday snow is falling (December), it already covers the page: the winter one steps aside
      if (paused() || (season === 'winter' && root.hasAttribute('data-holiday-snow'))) { if (was) { g.clearRect(0, 0, W, H); was = false; } return; }
      if (++frames % 60 === 0) dark = isDark();
      g.clearRect(0, 0, W, H);
      var floor = H * depth;
      if (hand) {
        // the summer droplets: in from the header's edge, then on along their arcs, slowing to a drizzle's terminal speed.
        // Each comes in at its own angle — some nearly sideways, some straight down — so they fan out every which way
        while (hand.length) { var nd = hand.shift(); nd.age = 0; nd.vy = Math.min(nd.vy, 15 + rnd() * 50); nd.vx += (rnd() < 0.5 ? -1 : 1) * (20 + rnd() * 120) * (rnd() < 0.5 ? 1 : 0.4); P.push(nd); }
        for (var i2 = P.length - 1; i2 >= 0; i2--) {
          var d = P[i2];
          d.age += dt;
          // slower than it was (80%), and it keeps the sideways motion it came in with, losing it only slowly, plus turbulence
          // and a sway, so each goes its own way
          d.vy = Math.min(d.vy + 112 * dt, 120); d.vx += (rnd() - 0.5) * 1.5 * (d.tw || 60) * dt; d.vx *= Math.pow(0.82, dt); d.x += (d.vx + Math.sin(t * 1.6 + d.ph) * 10) * dt; d.y += d.vy * dt;
          var a2 = depth >= 1 ? 1 : clamp01((floor - d.y) / (floor * 0.35));
          if (d.y > floor + 8 || a2 <= 0 || d.x < -8 || d.x > W + 8) { hand.dwell = hand.dwell * 0.9 + d.age * 0.1; hand.rate = hand.need / Math.max(0.5, hand.dwell); P.splice(i2, 1); continue; }
          drawDrop(g, d.x, d.y, d.s, Math.atan2(d.vy, d.vx), 'rgba(' + (dark ? '170,215,255' : '60,140,220') + ',' + (d.a * a2).toFixed(3) + ')');
        }
        hand.count = P.length;
        was = true;
        return;
      }
      P.forEach(function (p) {
        // down a little faster than in the header, so they reach the page; drifting and turning the same way
        p.y += (season === 'winter' ? p.vy : p.vy * 2.2 + 12) * dt;
        p.x += ((p.vx || 0) * 0.5 + Math.sin(t * p.sw + p.ph) * p.amp) * dt;
        p.r += (p.spin || 0) * dt;
        if (p.y > floor + 8) { p.y = -8; p.x = rnd() * W; }
        p.x = around(p.x, -20, W + 20);
        var a = depth >= 1 ? 1 : clamp01((floor - p.y) / (floor * 0.35));
        if (a > 0) paint(g, p, t, a, dark);
      });
      was = true;
    };
    requestAnimationFrame(f);
  };

  var footer = document.querySelector('.site-footer');
  if (footer && has('footstars')) starSky(footer, 'sfx-stars sfx-footer', true);

  var header = document.querySelector('.site-header[data-season]');
  if (header) {
    var want = header.getAttribute('data-season');
    var forced = (location.search.match(/[?&]season=(spring|summer|autumn|fall|winter)\b/) || [])[1];
    if (forced === 'fall') forced = 'autumn';   // the same switch the footer seasons use
    var season = want === 'stars' ? 'stars' : forced || (want === 'auto' ? seasonNow() : want);
    if (SEASONS[season]) {
      header.classList.add('has-season');
      header.setAttribute('data-season-now', season);
      SEASONS[season](header);
      pageFall(season);
    }
  }
})();
