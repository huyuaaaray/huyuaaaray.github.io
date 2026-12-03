/* Home page: points drifting and linking up like neurons, behind the Research Interests card
   (home → research → background: network). The mouse over the card pulls nearby points in. With
   effects → network_pulse on, a click on the card sends a signal from point to point along the links, and the
   network also fires on its own now and then. It only runs while the card is on screen; one still frame for
   "reduce motion" and for the header's "less motion" mode. */
(function () {
  'use strict';
  var canvas = document.querySelector('.research-banner.has-net > .rb-net');
  if (!canvas || !canvas.getContext) return;
  var card = canvas.parentNode;
  var ctx = canvas.getContext('2d');
  var root = document.documentElement;
  var reduceQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var pulsesOn = (' ' + (root.getAttribute('data-fx') || '') + ' ').indexOf(' pulse ') !== -1;
  var LINK = 110, MOUSE = 140, MAX_HOPS = 5;
  var W = 0, H = 0, dpr = 1, nodes = [], pulses = [], raf = 0, seen = true;
  var rgb = '0, 33, 165', PULSE = '250, 70, 22';
  var mouse = { x: 0, y: 0, active: false }, lastInput = 0, nextIdle = performance.now() + 2500, waveId = 0;

  var readColor = function () {
    var v = getComputedStyle(root).getPropertyValue('--net-rgb').trim();
    rgb = v || (root.getAttribute('data-theme') === 'dark' ? '142, 162, 255' : '0, 33, 165');
    PULSE = root.getAttribute('data-theme') === 'dark' ? '255, 138, 92' : '250, 70, 22';
  };
  var makeNode = function () { return { x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3, r: Math.random() * 1.2 + 0.9, flash: 0, wave: -1 }; };
  var resize = function () {
    var w = card.clientWidth, h = card.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w !== W || h !== H) { nodes.forEach(function (n) { n.x *= w / (W || w); n.y *= h / (H || h); }); }
    W = w; H = h;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var target = Math.round(Math.min(80, Math.max(18, (W * H) / 3600)));
    while (nodes.length < target) nodes.push(makeNode());
    if (nodes.length > target) nodes.length = target;
    pulses = pulses.filter(function (p) { return p.a < nodes.length && p.b < nodes.length; });
  };

  var update = function () {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (mouse.active) {
        var dx = mouse.x - n.x, dy = mouse.y - n.y, d2 = dx * dx + dy * dy;
        if (d2 < MOUSE * MOUSE && d2 > 1) { var pull = (1 - Math.sqrt(d2) / MOUSE) * 0.0012; n.vx += dx * pull; n.vy += dy * pull; }
      }
      n.vx *= 0.99; n.vy *= 0.99;
      var sp = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
      if (sp < 0.08) { n.vx += (Math.random() - 0.5) * 0.04; n.vy += (Math.random() - 0.5) * 0.04; }
      if (sp > 1) { n.vx *= 1 / sp; n.vy *= 1 / sp; }
      n.x += n.vx; n.y += n.vy;
      if (n.x < -10) n.x = W + 10; else if (n.x > W + 10) n.x = -10;
      if (n.y < -10) n.y = H + 10; else if (n.y > H + 10) n.y = -10;
    }
  };
  // a signal from point i to its nearest linked neighbours, and on from there
  var fanOut = function (i, hop, wave) {
    var a = nodes[i]; if (!a) return;
    a.flash = 1; a.wave = wave;
    if (hop >= MAX_HOPS) return;
    var near = [];
    for (var j = 0; j < nodes.length; j++) {
      if (j === i || nodes[j].wave === wave) continue;
      var dx = nodes[j].x - a.x, dy = nodes[j].y - a.y, d2 = dx * dx + dy * dy;
      if (d2 < LINK * LINK) near.push({ j: j, d2: d2 });
    }
    near.sort(function (p, q) { return p.d2 - q.d2; });
    near.slice(0, hop === 0 ? 4 : 2).forEach(function (n) { if (pulses.length > 100) return; nodes[n.j].wave = wave; pulses.push({ a: i, b: n.j, t: 0, hop: hop + 1, wave: wave }); });
  };
  var fireAt = function (x, y) {
    var best = -1, bd = Infinity;
    for (var i = 0; i < nodes.length; i++) { var dx = nodes[i].x - x, dy = nodes[i].y - y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = i; } }
    if (best >= 0) fanOut(best, 0, ++waveId);
  };
  var updatePulses = function (now) {
    for (var k = pulses.length - 1; k >= 0; k--) { var p = pulses[k]; p.t += 0.05; if (p.t >= 1) { pulses.splice(k, 1); fanOut(p.b, p.hop, p.wave); } }
    for (var i = 0; i < nodes.length; i++) if (nodes[i].flash > 0) nodes[i].flash = Math.max(0, nodes[i].flash - 0.025);
    if (now > nextIdle && now - lastInput > 4000) { var n = nodes[(Math.random() * nodes.length) | 0]; if (n) fireAt(n.x, n.y); nextIdle = now + 6000 + Math.random() * 6000; }
  };

  var draw = function () {
    ctx.clearRect(0, 0, W, H);
    var i, j, a, b, dx, dy, d2, al;
    ctx.lineWidth = 1;
    for (i = 0; i < nodes.length; i++) {
      a = nodes[i];
      for (j = i + 1; j < nodes.length; j++) {
        b = nodes[j]; dx = a.x - b.x; dy = a.y - b.y; d2 = dx * dx + dy * dy;
        if (d2 < LINK * LINK) { al = (1 - Math.sqrt(d2) / LINK) * 0.2; ctx.strokeStyle = 'rgba(' + rgb + ',' + al.toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      }
    }
    if (mouse.active) for (i = 0; i < nodes.length; i++) {
      a = nodes[i]; dx = a.x - mouse.x; dy = a.y - mouse.y; d2 = dx * dx + dy * dy;
      if (d2 < MOUSE * MOUSE) { al = (1 - Math.sqrt(d2) / MOUSE) * 0.32; ctx.strokeStyle = 'rgba(' + rgb + ',' + al.toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(' + rgb + ',0.42)';
    for (i = 0; i < nodes.length; i++) { a = nodes[i]; ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill(); }
    if (!pulsesOn) return;
    ctx.lineWidth = 1.6;
    for (i = 0; i < pulses.length; i++) {
      var p = pulses[i]; a = nodes[p.a]; b = nodes[p.b];
      var x = a.x + (b.x - a.x) * p.t, y = a.y + (b.y - a.y) * p.t, fade = 1 - (p.hop - 1) / (MAX_HOPS + 1);
      ctx.strokeStyle = 'rgba(' + PULSE + ',' + (0.45 * fade).toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = 'rgba(' + PULSE + ',' + (0.18 * fade).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(' + PULSE + ',' + (0.95 * fade).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    for (i = 0; i < nodes.length; i++) {
      a = nodes[i]; if (!a.flash) continue;
      ctx.fillStyle = 'rgba(' + PULSE + ',' + (0.22 * a.flash).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(a.x, a.y, a.r + 8 * a.flash, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(' + PULSE + ',' + (0.9 * a.flash).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(a.x, a.y, a.r + 1.3, 0, Math.PI * 2); ctx.fill();
    }
  };

  var still = function () { return root.classList.contains('lite') || (reduceQuery && reduceQuery.matches); };
  var frame = function (now) {
    raf = 0;
    if (!seen || document.hidden || still()) return;
    update();
    if (pulsesOn) updatePulses(now);
    draw();
    raf = requestAnimationFrame(frame);
  };
  var start = function () { if (!raf && seen && !document.hidden && !still()) raf = requestAnimationFrame(frame); };
  var stop = function () { if (raf) cancelAnimationFrame(raf); raf = 0; };

  readColor(); resize(); draw(); start();
  if ('ResizeObserver' in window) new ResizeObserver(function () { resize(); draw(); }).observe(card);
  else window.addEventListener('resize', function () { resize(); draw(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; if (seen) start(); else stop(); }).observe(card);
  card.addEventListener('pointermove', function (e) {
    lastInput = performance.now();
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var r = card.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.active = true;
  }, { passive: true });
  card.addEventListener('pointerleave', function () { mouse.active = false; });
  if (pulsesOn) card.addEventListener('pointerdown', function (e) {
    lastInput = performance.now();
    if (e.button !== 0) return;
    var r = card.getBoundingClientRect(); fireAt(e.clientX - r.left, e.clientY - r.top);
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  window.addEventListener('litechange', function () { if (still()) { stop(); draw(); } else start(); });
  window.addEventListener('themechange', function () { readColor(); draw(); });
  if (reduceQuery && reduceQuery.addEventListener) reduceQuery.addEventListener('change', function () { if (still()) { stop(); draw(); } else start(); });
})();
