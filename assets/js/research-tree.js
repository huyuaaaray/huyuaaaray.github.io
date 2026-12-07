/* Home page, the Research Interests card as a terminal (home → research → style: tree).
   When the card comes into view, the command ("tree research-interests/") is typed out, then the folder tree and the
   sentence come in line by line (site.css). tree_typing: false, "reduce motion" and the header's "less motion" show it all
   at once; so does a browser with no IntersectionObserver. An "rt-replay" event on the card types it again.
   tree_3d (sway / mouse / both): the terminal moves in 3D like the photo at the top of the page (assets/js/hero.js). */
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

  card.addEventListener('rt-replay', run);
  window.addEventListener('litechange', function () { if (root.classList.contains('lite')) show(); });
  if (still() || !('IntersectionObserver' in window)) { show(); return; }
  var io = new IntersectionObserver(function (es) {
    if (es[0].isIntersecting) { io.disconnect(); run(); }
  }, { threshold: 0.35 });
  io.observe(card);
})();
