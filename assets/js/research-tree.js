/* Home page, the Research Interests card as a terminal (home → research → style: tree).
   When the card comes into view, the command ("tree research-interests/") is typed out, then the folder tree and the
   sentence come in line by line (site.css). tree_typing: false, "reduce motion" and the header's "less motion" show it all
   at once; so does a browser with no IntersectionObserver. An "rt-replay" event on the card types it again.
   tree_3d (sway / mouse / both): the terminal moves in 3D like the photo at the top of the page (assets/js/hero.js).
   tree_drag: the window can be dragged by its title bar and springs back. tree_rain: code rain behind the words.
   (tree_open, the window opening from small, is in site.css: it plays when this script marks the card is-on.) */
(function () {
  'use strict';
  var card = document.querySelector('.rtree');
  if (!card) return;
  var cmd = card.querySelector('.rt-cmd');
  if (!cmd) return;
  var text = cmd.getAttribute('data-cmd') || cmd.textContent, root = document.documentElement, ids = [];
  var still = function () {
    return !card.hasAttribute('data-typing') || root.classList.contains('lite') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  };
  var clear = function () { ids.forEach(clearTimeout); ids = []; };
  var show = function () { clear(); cmd.textContent = text; card.classList.add('is-on', 'is-done'); };
  var run = function () {
    clear();
    if (still()) { show(); return; }
    card.classList.remove('is-done');
    cmd.textContent = '';
    card.classList.add('is-on');
    var i = 0;
    var step = function () {
      if (i < text.length) { cmd.textContent = text.slice(0, ++i); ids.push(setTimeout(step, 40 + Math.random() * 45)); }
      else ids.push(setTimeout(function () { card.classList.add('is-done'); }, 280));
    };
    ids.push(setTimeout(step, 350));
  };
  /* ---------- tree_3d: the terminal tilts like the photo ----------
     mouse: it turns toward the mouse while the mouse is anywhere in the section around it, the most when right over it;
     sway: when nobody moves the mouse it drifts slowly, and on phones and tablets it follows how the phone is held
     (where the browser allows it). Same motion as the photo: the same easing, drift and largest tilt (tree_3d_tilt).
     tree_3d_perspective: auto sees it from as far as the photo is seen, for its size (the photo: 440px wide, 1100px away),
     so the 3D looks as strong on this wider card. Its shadow moves the other way (--sx, --sy in site.css).
     Off, and flat, for "reduce motion" and the header's "less motion". */
  var mode = card.getAttribute('data-3d');
  var win = card.querySelector('.rt-win');
  if (mode && mode !== 'none' && win && window.requestAnimationFrame) (function () {
    var mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    var off = function () { return root.classList.contains('lite') || !!(mq && mq.matches); };
    var follow = mode === 'mouse' || mode === 'both', sway = mode === 'sway' || mode === 'both';
    var deg = Number(card.getAttribute('data-3d-tilt'));
    if (isNaN(deg)) deg = 10;
    var persp = Number(card.getAttribute('data-3d-persp'));     // "auto" → NaN → worked out from the width
    var area = card.closest('section') || document.body;
    var clamp = function (v) { return Math.max(-0.5, Math.min(0.5, v)); };
    var tx = 0, ty = 0, x = 0, y = 0, lastMove = -1e9, held = null, seen = true, flat = true;
    card.classList.add('is-3d');
    if (follow) {
      area.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        var r = win.getBoundingClientRect();
        tx = clamp((e.clientX - (r.left + r.width / 2)) / Math.max(r.width * 1.6, 300));
        ty = clamp((e.clientY - (r.top + r.height / 2)) / Math.max(r.height * 1.4, 300));
        lastMove = performance.now();
      });
      area.addEventListener('pointerleave', function () { lastMove = -1e9; });
    }
    if (sway) {
      window.addEventListener('deviceorientation', function (e) {
        if (e.gamma == null || e.beta == null) return;
        held = { x: clamp(e.gamma / 50), y: clamp((e.beta - 45) / 50) };
      });
    }
    var rest = function () {
      if (flat) return;
      win.style.transform = '';
      win.style.removeProperty('--sx'); win.style.removeProperty('--sy');
      x = y = 0; flat = true;
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }).observe(win);
    }
    var frame = function (t) {
      requestAnimationFrame(frame);
      if (off()) { rest(); return; }
      if (!seen || document.hidden) return;
      if (performance.now() - lastMove > 2500) {                 // the mouse is still or away
        if (sway && held) { tx = held.x; ty = held.y; }
        else if (sway) { tx = Math.sin(t / 1700) * 0.2; ty = Math.cos(t / 2300) * 0.15; }
        else { tx = 0; ty = 0; }
      }
      x += (tx - x) * 0.07;
      y += (ty - y) * 0.07;
      var p = persp > 0 ? persp : 1100 * Math.max(1, win.offsetWidth / 440);
      win.style.transform = 'perspective(' + Math.round(p) + 'px) rotateX(' + (-y * deg * 2).toFixed(2) + 'deg) rotateY(' + (x * deg * 2).toFixed(2) + 'deg)';
      win.style.setProperty('--sx', x.toFixed(3));
      win.style.setProperty('--sy', y.toFixed(3));
      flat = false;
    };
    requestAnimationFrame(frame);
  })();

  /* ---------- tree_drag: drag the window by its title bar; let go and it springs back ---------- */
  var stage = card.querySelector('.rt-stage'), bar = card.querySelector('.rt-bar');
  if (card.hasAttribute('data-drag') && stage && bar) (function () {
    var x0 = 0, y0 = 0, id = null, back = 0;
    bar.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY;
      clearTimeout(back); stage.classList.remove('is-back'); card.classList.add('is-dragging');
      try { bar.setPointerCapture(id); } catch (er) { /* ignore */ }
      e.preventDefault();
    });
    bar.addEventListener('pointermove', function (e) {
      if (e.pointerId !== id) return;
      stage.style.transform = 'translate(' + Math.round(e.clientX - x0) + 'px, ' + Math.round(e.clientY - y0) + 'px)';
    });
    var drop = function (e) {
      if (e.pointerId !== id) return;
      id = null; card.classList.remove('is-dragging');
      stage.classList.add('is-back'); stage.style.transform = '';
      back = setTimeout(function () { stage.classList.remove('is-back'); }, 750);
    };
    bar.addEventListener('pointerup', drop);
    bar.addEventListener('pointercancel', drop);
  })();

  /* ---------- tree_rain: code rain on a canvas behind the words ----------
     Streams of letters fall down the screen; the first letter of each is lighter. tree_rain_letters holds the letters
     of each kind (japanese, chinese …) and tree_rain_mix how much of each falls. torch: faint, and bright round the
     mouse (on phones, where there is no mouse, just faint); trail: evenly bright. It only runs while the terminal is
     on screen, and stands still for "reduce motion" and the header's "less motion". */
  var cv = card.querySelector('.rt-rain'), rwin = card.querySelector('.rt-win');
  if (cv && rwin && cv.getContext && window.requestAnimationFrame) (function () {
    var groups = [], total = 0;
    try {
      var sets = JSON.parse(card.getAttribute('data-rain') || '{}'), mix = JSON.parse(card.getAttribute('data-rain-mix') || 'null');
      if (Array.isArray(sets)) sets = sets.reduce(function (o, t, i) { o[i] = t; return o; }, {});
      Object.keys(sets || {}).forEach(function (k) {
        var w = mix && typeof mix === 'object' ? Number(mix[k]) || 0 : 1, a = Array.from(String(sets[k] || ''));
        if (w > 0 && a.length) { groups.push({ a: a, w: w }); total += w; }
      });
    } catch (e) { groups = []; }
    if (!groups.length) return;
    var num = function (n, d) { var v = Number(card.getAttribute('data-rain-' + n)); return isNaN(v) || v <= 0 ? d : v; };
    var torch = card.getAttribute('data-rain-style') === 'torch';
    var OP = num('strength', 1), SP = num('speed', 1), DEN = num('density', 1), FS = num('size', 13);
    var hex = (card.getAttribute('data-rain-color') || '#4ac9e3').replace('#', '');
    if (hex.length === 3) hex = hex.replace(/./g, '$&$&');
    var c = [parseInt(hex.slice(0, 2), 16) || 0, parseInt(hex.slice(2, 4), 16) || 0, parseInt(hex.slice(4, 6), 16) || 0];
    var hi = c.map(function (v) { return Math.round(v + (255 - v) * 0.7); });
    var rgba = function (k, a) { return 'rgba(' + k[0] + ',' + k[1] + ',' + k[2] + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; };
    var g = cv.getContext('2d'), W = 0, H = 0, dpr = 1, drops = [], seen = false, last = 0, mouse = null, frozen = false;
    var ch = function () {
      var r = Math.random() * total, gr = groups[groups.length - 1].a;
      for (var i = 0; i < groups.length; i++) { r -= groups[i].w; if (r < 0) { gr = groups[i].a; break; } }
      return gr[Math.floor(Math.random() * gr.length)];
    };
    var stream = function () { var n = 6 + Math.floor(Math.random() * 9), a = []; for (var i = 0; i < n; i++) a.push(ch()); return a; };
    var size = function () {
      var w = rwin.clientWidth, h = rwin.clientHeight;
      if (w === W && h === H) return;
      W = w; H = h; dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      var n = Math.max(4, Math.round(W / (FS * 1.25) * DEN));
      drops = [];
      for (var i = 0; i < n; i++) drops.push({ x: (i + 0.5) * W / n, y: Math.random() * 2 * H - H, v: 40 + Math.random() * 70, s: stream() });
      frozen = false;
    };
    (stage || rwin).addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = rwin.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; frozen = false;
    });
    (stage || rwin).addEventListener('pointerleave', function () { mouse = null; frozen = false; });
    var near = function (x, y) { if (!mouse) return 0.3; var d = Math.hypot(x - mouse.x, y - mouse.y); return 0.12 + 0.88 * Math.max(0, 1 - d / 170); };
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }).observe(rwin);
    else seen = true;
    var calm = function () { return root.classList.contains('lite') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); };
    var frame = function (t) {
      requestAnimationFrame(frame);
      if (!seen || document.hidden) { last = t; return; }
      size();
      var still = calm();
      if (still && frozen) return;
      var dt = still ? 0 : Math.min(0.05, (t - (last || t)) / 1000) * SP; last = t;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      g.font = FS + 'px ui-monospace, "SFMono-Regular", Menlo, Consolas, "PingFang SC", "Noto Sans CJK SC", "Apple SD Gothic Neo", "Noto Sans CJK KR", monospace';
      g.textAlign = 'center';
      var lh = FS * 1.15;
      drops.forEach(function (d) {
        d.y += d.v * dt;
        if (d.y - d.s.length * lh > H) { d.y = -Math.random() * H * 0.6; d.s = stream(); }
        for (var q = 0; q < d.s.length; q++) {
          var y = d.y - q * lh;
          if (y < -lh || y > H + lh) continue;
          var a = (q === 0 ? 0.42 : 0.24 * (1 - q / d.s.length)) * OP;
          if (torch) a *= near(d.x, y) * 2.2;
          g.fillStyle = rgba(q === 0 ? hi : c, a);
          g.fillText(d.s[q], d.x, y);
        }
      });
      frozen = still;
    };
    window.addEventListener('litechange', function () { frozen = false; });
    requestAnimationFrame(frame);
  })();

  card.addEventListener('rt-replay', run);
  window.addEventListener('litechange', function () { if (root.classList.contains('lite')) show(); });
  if (still() || !('IntersectionObserver' in window)) { show(); return; }
  var io = new IntersectionObserver(function (es) {
    if (es[0].isIntersecting) { io.disconnect(); run(); }
  }, { threshold: 0.35 });
  io.observe(card);
})();
