/* Home page, the Research Interests card as a dry-brush stroke (home → research → style: brush).
   The stroke's shape is images/research-brush.svg (brush_variant 0, not turned). Another brush_variant or a
   brush_rotate draws a new shape here, the same way that file was drawn.
   brush_layout: float — the stroke stands on its own on the right, with its own length and height (site.css).
   brush_3d (sway / mouse / both): the stroke moves in 3D — it sways slowly by itself and/or turns toward the mouse.
   The words inside the stroke stay white: a copy of the words rides inside the stroke (so the stroke cuts it to its
   shape) and is turned back by exactly the opposite of the stroke's turn, worked out each frame as a mapping from
   plane to plane, so it always lies exactly on the grey words. */
(function () {
  'use strict';
  var rng = function (seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  var f1 = function (v) { return (Math.round(v * 10) / 10).toString(); };
  // three bands of bristle lines, ragged at their left ends, roughened a little; white = where the colour goes
  var brushSVG = function (seed, rot) {
    var r = rng(9 + seed * 101), out = '';
    [[18, 92, 40], [104, 96, 14], [196, 92, 52]].forEach(function (b) {
      for (var y = b[0]; y < b[0] + b[1]; y += 3.6) {
        var edge = Math.abs((y - b[0]) / b[1] - 0.5) * 2, x0 = b[2] + r() * 46 + edge * edge * 60;
        out += '<rect x="' + f1(x0) + '" y="' + f1(y) + '" width="' + f1(420 - x0) + '" height="' + f1(2.6 + r() * 2.2) + '"/>';
        if (r() < 0.12) out += '<rect x="' + f1(x0 - 20 - r() * 40) + '" y="' + f1(y) + '" width="' + f1(12 + r() * 16) + '" height="2.4"/>';
      }
    });
    var inner = '<defs><filter id="b"><feTurbulence type="fractalNoise" baseFrequency="0.04 0.5" numOctaves="2" seed="' + (2 + seed) + '"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter></defs><g filter="url(#b)">' + out + '</g>';
    if (rot) inner = '<g transform="rotate(' + rot + ' 200 150)">' + inner + '</g>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMinYMid slice"><g fill="#fff">' + inner + '</g></svg>';
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = brushSVG; return; }   // (used to draw the file)
  var card = document.querySelector('.rbrush[data-brush-variant]');
  if (!card) return;
  var v = Number(card.getAttribute('data-brush-variant')) || 0, rot = Number(card.getAttribute('data-brush-rotate')) || 0;
  if (v || rot) card.style.setProperty('--m', "url('data:image/svg+xml," + encodeURIComponent(brushSVG(v, rot)).replace(/'/g, '%27') + "')");

  /* ---------- 3D ---------- */
  var mode = card.getAttribute('data-3d') || 'none';
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (mode === 'none' || reduce) return;
  var DEG = Number(card.getAttribute('data-3d-tilt')) || 10, PERSP = Number(card.getAttribute('data-3d-persp')) || 900, SPEED = Number(card.getAttribute('data-3d-speed')) || 1;
  var SWAY = mode === 'sway' || mode === 'both', MOUSE = mode === 'mouse' || mode === 'both';
  var shape = card.querySelector('.rbrush-shape'), txt = card.querySelector('.rbrush-txt'), base = card.querySelector('.rbrush-layer.is-base');
  if (!shape || !txt || !base) return;
  var copy = base.cloneNode(true);
  copy.className = 'rbrush-layer rbrush-on3d';
  copy.setAttribute('aria-hidden', 'true');
  shape.appendChild(copy);
  card.classList.add('is-3d');

  // 4 × 4 matrices for column vectors, and the 3 × 3 mapping of the stroke's plane onto the screen
  var mul = function (A, B) { var C = [], i, j, k; for (i = 0; i < 4; i++) { C[i] = []; for (j = 0; j < 4; j++) { var s = 0; for (k = 0; k < 4; k++) s += A[i][k] * B[k][j]; C[i][j] = s; } } return C; };
  var I4 = function () { return [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]; };
  var Tr = function (x, y, z) { var m = I4(); m[0][3] = x; m[1][3] = y; m[2][3] = z || 0; return m; };
  var Rx = function (a) { var c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0, 0], [0, c, -s, 0], [0, s, c, 0], [0, 0, 0, 1]]; };
  var Ry = function (a) { var c = Math.cos(a), s = Math.sin(a); return [[c, 0, s, 0], [0, 1, 0, 0], [-s, 0, c, 0], [0, 0, 0, 1]]; };
  var Pr = function (d) { var m = I4(); m[3][2] = -1 / d; return m; };
  var css4 = function (m) { var a = []; for (var j = 0; j < 4; j++) for (var i = 0; i < 4; i++) a.push(+m[i][j].toFixed(8)); return 'matrix3d(' + a.join(',') + ')'; };
  var plane = function (m) { return [[m[0][0], m[0][1], m[0][3]], [m[1][0], m[1][1], m[1][3]], [m[3][0], m[3][1], m[3][3]]]; };
  var m3 = function (A, B) { var C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) for (var k = 0; k < 3; k++) C[i][j] += A[i][k] * B[k][j]; return C; };
  var inv3 = function (m) {
    var a = m[0][0], b = m[0][1], c = m[0][2], d = m[1][0], e = m[1][1], f = m[1][2], g = m[2][0], h = m[2][1], i = m[2][2];
    var A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
    return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
  };
  var T2 = function (x, y) { return [[1, 0, x], [0, 1, y], [0, 0, 1]]; };
  var css3 = function (h) { return 'matrix3d(' + [h[0][0], h[1][0], 0, h[2][0], h[0][1], h[1][1], 0, h[2][1], 0, 0, 1, 0, h[0][2], h[1][2], 0, h[2][2]].map(function (x) { return +x.toFixed(8); }).join(',') + ')'; };

  var G = { W: 0, H: 0, ox: 0, oy: 0, cx: 0, cy: 0, sw: 0, sh: 0, tl: 0, tt: 0 };
  // the stroke's length in px (it may be a min() of px and a share of the card): measured on a hidden probe
  var probe = document.createElement('i');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;left:0;top:0;height:0;visibility:hidden;pointer-events:none;width:var(--fw)';
  card.appendChild(probe);
  var num = function (name, dflt) { var x = parseFloat(getComputedStyle(card).getPropertyValue(name)); return isNaN(x) ? dflt : x; };
  // what the layout depends on: when any of it changes (a new width, the card's height, the words re-wrapping once the
  // fonts arrive), the stroke's middle and the white copy's place are worked out again
  var sig = '', size = function () { return [shape.clientWidth, shape.clientHeight, shape.offsetTop, card.clientHeight, txt.offsetWidth, txt.offsetHeight, probe.offsetWidth].join(','); };
  var layout = function () {
    sig = size();
    // all in the stroke box's own frame (with brush_layout: float it has its own height and may stick out of the card).
    // Measured with the stroke's turn taken off for a moment, to the fraction of a pixel (a box centred on an odd height
    // sits on a half pixel, which offsetTop would round), and with any scaling of the page divided out
    var was = shape.style.transform; shape.style.transform = 'none';
    var cr = card.getBoundingClientRect(), sr = shape.getBoundingClientRect(), xr = txt.getBoundingClientRect();
    shape.style.transform = was;
    var k = card.offsetWidth ? cr.width / card.offsetWidth : 1; if (!k) k = 1;
    var W = sr.width / k, H = sr.height / k, sw, sh;
    G.W = W; G.H = H; G.ox = (sr.left - cr.left) / k; G.oy = (sr.top - cr.top) / k;
    // the middle of the stroke: placed like the mask, so turn it about that point
    if (card.classList.contains('is-float')) {
      sw = probe.offsetWidth || 380; sh = H; G.cx = W - num('--fr', 10) - sw / 2; G.cy = H / 2;
    } else {
      sw = W * num('--sw', 38) / 100; sh = H * num('--shh', 100) / 100;
      G.cx = (W - sw) * num('--mxn', 1) + sw / 2; G.cy = (H - sh) * num('--my', 50) / 100 + sh / 2;
    }
    G.sw = sw; G.sh = sh;
    G.tl = (xr.left - sr.left) / k; G.tt = (xr.top - sr.top) / k;
    copy.style.left = G.tl + 'px'; copy.style.top = G.tt + 'px';
    copy.style.width = xr.width / k + 'px'; copy.style.height = xr.height / k + 'px';
  };
  var tgt = { x: 0, y: 0, l: 0 }, cur = { x: 0, y: 0, l: 0 }, raf = 0, t0 = performance.now(), seen = true;
  var lite = function () { return root.classList.contains('lite'); };
  var apply = function (now) {
    var ax = cur.y * DEG, ay = cur.x * DEG, z = cur.l * 18;
    if (SWAY) { var t = (now - t0) / 1000 * SPEED; ax += Math.sin(t * 0.9) * DEG * 0.45; ay += Math.sin(t * 0.6 + 1) * DEG * 0.6; z += Math.sin(t * 0.8) * 8; }
    var r = Math.PI / 180;
    var M = mul(Tr(G.cx, G.cy), mul(Pr(PERSP), mul(Tr(0, 0, z), mul(Rx(-ax * r), mul(Ry(ay * r), Tr(-G.cx, -G.cy))))));
    shape.style.transform = css4(M);
    // the copy: screen point = M · Tr(tl, tt) · C · p  must equal  Tr(tl, tt) · p
    copy.style.transform = css3(m3(inv3(m3(plane(M), T2(G.tl, G.tt))), T2(G.tl, G.tt)));
  };
  var still = function () { shape.style.transform = ''; copy.style.transform = ''; };
  var frame = function (now) {
    raf = 0;
    if (!seen || document.hidden) return;
    if (lite()) { still(); return; }
    if (size() !== sig) layout();
    ['x', 'y', 'l'].forEach(function (k) { cur[k] += (tgt[k] - cur[k]) * 0.09; });
    apply(now);
    if (SWAY || Math.abs(tgt.x - cur.x) + Math.abs(tgt.y - cur.y) + Math.abs(tgt.l - cur.l) > 0.002) raf = requestAnimationFrame(frame);
  };
  var kick = function () { if (!raf) raf = requestAnimationFrame(frame); };
  if (MOUSE) window.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var r = card.getBoundingClientRect(), pad = 80;
    if (e.clientX > r.left - pad && e.clientX < r.right + pad && e.clientY > r.top - pad && e.clientY < r.bottom + pad) {
      // turn toward the mouse, seen from the middle of the stroke, and come a little forward
      tgt.x = Math.max(-1, Math.min(1, (e.clientX - r.left - G.ox - G.cx) / (G.sw * 0.9)));
      tgt.y = Math.max(-1, Math.min(1, (e.clientY - r.top - G.oy - G.cy) / (G.sh * 1.2)));
      tgt.l = 1;
    } else { tgt.x = tgt.y = tgt.l = 0; }
    kick();
  }, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; if (seen) kick(); }).observe(card);
  document.addEventListener('visibilitychange', kick);
  window.addEventListener('litechange', function () { if (lite()) still(); kick(); });
  window.addEventListener('resize', function () { layout(); kick(); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { if (size() !== sig) { layout(); kick(); } }).observe(txt);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(); kick(); });
  layout();
  kick();
})();
