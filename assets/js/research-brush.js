/* Home page, the Research Interests card as a dry-brush stroke (home → research → style: brush).
   The stroke's shape is images/research-brush.svg (brush_variant 0, not turned). Another brush_variant or a
   brush_rotate draws a new shape here, the same way that file was drawn. */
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
  if (!v && !rot) return;
  card.style.setProperty('--m', "url('data:image/svg+xml," + encodeURIComponent(brushSVG(v, rot)).replace(/'/g, '%27') + "')");
})();
