/* The browser-tab icon (_config.yml → tab_icon: galaxy, tab_icon_motion: true): a galaxy seen from the side, whose
   bright middle breathes while its three stars twinkle. Browsers don't play animations in the tab, so while the
   tab is in front this redraws the icon about 12 times a second (Chrome, Edge and Firefox follow along; Safari
   keeps the still icon). It is in the text colour on a light tab bar and turns light on a dark one, following the
   browser's light or dark setting. It stops while the tab is in the background and for "reduce motion". */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var cv = document.createElement('canvas');
  if (!cv.getContext || !cv.toDataURL) return;
  cv.width = cv.height = 64;
  var g = cv.getContext('2d');
  var darkQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  // 0 → 1 → 0 over `period` seconds, like the ease-in-out breathing in the previews
  var wave = function (t, period, offset) { return 0.5 - 0.5 * Math.cos(2 * Math.PI * (t + offset) / period); };
  var star = function (cx, cy, s) {
    var k = s * 0.18;
    g.beginPath();
    g.moveTo(cx, cy - s);
    g.quadraticCurveTo(cx + k, cy - k, cx + s, cy);
    g.quadraticCurveTo(cx + k, cy + k, cx, cy + s);
    g.quadraticCurveTo(cx - k, cy + k, cx - s, cy);
    g.quadraticCurveTo(cx - k, cy - k, cx, cy - s);
    g.fill();
  };
  var draw = function (t) {
    var c = darkQ && darkQ.matches ? '231,234,241' : '52,46,43';   // #e7eaf1 on a dark tab, #342e2b on a light one
    var k = wave(t, 3.2, 0);
    g.clearRect(0, 0, 64, 64);
    g.save();
    g.translate(32, 32);
    g.rotate(-24 * Math.PI / 180);
    g.fillStyle = 'rgba(' + c + ',' + (0.3 + 0.3 * k).toFixed(3) + ')';   // the outer glow of the disc breathes
    g.beginPath(); g.ellipse(0, 0, 29, 6.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(' + c + ',0.75)';
    g.beginPath(); g.ellipse(0, 0, 21, 4.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgb(' + c + ')';                                       // and the bright middle swells a little
    g.beginPath(); g.arc(0, 0, 8.5 * (1 + 0.18 * k), 0, Math.PI * 2); g.fill();
    g.restore();
    [[51, 13, 5.5, 2.4, 0], [13, 51, 4, 2.4, 1.2], [54, 46, 2.6, 3, 0.6]].forEach(function (p) {
      var w = wave(t, p[3], p[4]);
      g.fillStyle = 'rgba(' + c + ',' + (0.45 + 0.55 * w).toFixed(3) + ')';
      star(p[0], p[1], p[2] * (0.45 + 0.55 * w));
    });
  };

  // one icon link that keeps being redrawn takes the place of the still ones (those stay for when this can't run)
  var link = null;
  var take = function () {
    if (link) return true;
    try {
      draw(0);
      var url = cv.toDataURL('image/png');
      Array.prototype.forEach.call(document.querySelectorAll('link[rel~="icon"]'), function (l) { l.parentNode.removeChild(l); });
      link = document.createElement('link');
      link.rel = 'icon';
      link.type = 'image/png';
      link.href = url;
      document.head.appendChild(link);
      return true;
    } catch (e) { return false; }
  };
  var timer = 0, t0 = 0;
  var tick = function () { draw((performance.now() - t0) / 1000); link.href = cv.toDataURL('image/png'); };
  var run = function () {
    if (timer || document.hidden || !take()) return;
    if (!t0) t0 = performance.now();
    timer = setInterval(tick, 83);
  };
  var stop = function () { clearInterval(timer); timer = 0; };
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else run(); });
  if (darkQ && darkQ.addEventListener) darkQ.addEventListener('change', function () { if (link && !timer) tick(); });
  run();
})();
