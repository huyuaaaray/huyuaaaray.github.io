/* Cursor and click effects. Each one is switched on/off in _config.yml
   (effects: cursor_tail, cursor_spotlight, ripple); hover glow is pure CSS.
   effects → cursor_tail_style: classic (a line from blue to orange) or neon (a pink neon line with a glow).
   Cursor effects only run with a mouse; nothing animates with "reduce motion". */
(function () {
  'use strict';

  var fx = (document.documentElement.getAttribute('data-fx') || '').split(/\s+/);
  var has = function (name) { return fx.indexOf(name) !== -1; };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (reduceMotion) return;
  var isLite = function () { return document.documentElement.classList.contains('lite'); };

  /* ---------- Cursor spotlight ---------- */
  if (has('spotlight') && finePointer) {
    var spot = document.createElement('div');
    spot.className = 'cursor-spot';
    spot.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(spot, document.body.firstChild);
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (isLite()) { spot.classList.remove('is-on'); return; }
      spot.style.setProperty('--cx', e.clientX + 'px');
      spot.style.setProperty('--cy', e.clientY + 'px');
      spot.classList.add('is-on');
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', function () { spot.classList.remove('is-on'); });
  }

  /* ---------- Cursor tail ---------- */
  if (has('tail') && finePointer) {
    var canvas = document.createElement('canvas');
    canvas.className = 'cursor-tail';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var dpr = 1, W = 0, H = 0;
    var points = [];
    var neon = has('tailneon');
    var LIFE = neon ? 500 : 420;       // ms a point stays visible
    var running = false;
    var night = document.documentElement.classList.contains('theme-night');
    var latteTail = (' ' + (document.documentElement.getAttribute('data-fx') || '') + ' ').indexOf(' lattecursor ') !== -1;
    // Easter egg: flick the mouse really fast and the tail catches fire for a moment
    var fireCfg = null, fireUntil = 0, lastMove = null;
    try {
      var ee = (JSON.parse((document.getElementById('egg-data') || {}).textContent || '{}') || {}).eggs || {};
      if (ee.fire_tail && ee.fire_tail.show !== false) fireCfg = { speed: Number(ee.fire_tail.speed || 3) };
    } catch (e) { fireCfg = null; }

    var resize = function () {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    var draw = function (now) {
      ctx.clearRect(0, 0, W, H);
      while (points.length && now - points[0].t > LIFE) points.shift();
      if (points.length > 1) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (var i = 1; i < points.length; i++) {
          var p0 = points[i - 1], p1 = points[i];
          var k = i / points.length;                    // 0 = oldest, 1 = newest
          var fade = 1 - (now - p1.t) / LIFE;
          // orange near the cursor, blue toward the end of the tail
          var r = Math.round(0 + (250 - 0) * k), g = Math.round(33 + (70 - 33) * k), b = Math.round(165 + (22 - 165) * k);
          if (night) { r = Math.round(140 + 115 * k); g = Math.round(170 + 30 * k); b = 255 - Math.round(120 * k); }
          if (latteTail) { r = Math.round(120 + 128 * k); g = Math.round(78 + 158 * k); b = Math.round(40 + 180 * k); }   // espresso → milk foam
          var onFire = now < fireUntil;
          if (onFire) { r = 255; g = Math.round(60 + 170 * k); b = Math.round(20 * k); }
          if (neon && !onFire) {   // neon: pink, a little whiter toward the cursor, thin, with a glow
            if (fade <= 0) continue;
            ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 14;
            ctx.strokeStyle = 'rgba(255,' + Math.round(80 + 140 * k) + ',230,' + (0.9 * k * fade).toFixed(3) + ')';
            ctx.lineWidth = 2.6 * fade + 0.5;
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
            continue;
          }
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + (0.75 * fade * k).toFixed(3) + ')';
          ctx.lineWidth = (1 + 5 * k * fade) * (onFire ? 1.9 : 1);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      }
      if (points.length) {
        requestAnimationFrame(draw);
      } else {
        running = false;
        ctx.clearRect(0, 0, W, H);
      }
    };

    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (isLite()) return;
      // Browsers merge fast mouse moves into one event per frame; use every merged position for a smooth tail.
      var list = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
      if (!list.length) list = [e];
      var now = performance.now();
      if (fireCfg && lastMove) {
        var dt = now - lastMove.t, dist = Math.hypot(e.clientX - lastMove.x, e.clientY - lastMove.y);
        if (dt > 0 && dt < 80 && dist / dt > fireCfg.speed) fireUntil = now + 900;
      }
      lastMove = { x: e.clientX, y: e.clientY, t: now };
      for (var j = 0; j < list.length; j++) points.push({ x: list[j].clientX, y: list[j].clientY, t: now });
      while (points.length > 60) points.shift();
      if (!running) { running = true; requestAnimationFrame(draw); }
    }, { passive: true });
  }

  /* ---------- Ripple ---------- */
  if (has('ripple')) {
    var HOSTS = '.btn, .icon-btn, .tab, .place-card, .to-top, .lb-btn, .dialog-close, .cite-btn';
    var INTERACTIVE = 'a, button, input, textarea, select, label, summary, [role="button"], .leaflet-container, .research-banner';
    document.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var host = e.target.closest && e.target.closest(HOSTS);
      if (host) {
        var b = host.getBoundingClientRect();
        var size = Math.max(b.width, b.height) * 2.2;
        var wave = document.createElement('span');
        wave.className = 'ripple';
        wave.style.width = wave.style.height = size + 'px';
        wave.style.left = (e.clientX - b.left) + 'px';
        wave.style.top = (e.clientY - b.top) + 'px';
        host.appendChild(wave);
        wave.addEventListener('animationend', function () { wave.remove(); });
        return;
      }
      if (e.target.closest && e.target.closest(INTERACTIVE)) return;
      var ring = document.createElement('span');
      ring.className = 'click-ring';
      ring.setAttribute('aria-hidden', 'true');
      ring.style.left = e.clientX + 'px';
      ring.style.top = e.clientY + 'px';
      document.body.appendChild(ring);
      ring.addEventListener('animationend', function () { ring.remove(); });
    });
  }
})();
