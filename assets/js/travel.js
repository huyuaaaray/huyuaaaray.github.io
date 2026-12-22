/* Travel page: map, flight routes from home, hover previews,
   the photo/video panel, and a full-screen photo viewer.
   Places come from _data/travel.yml (rendered into #travel-data). */
(function () {
  'use strict';

  var dataEl = document.getElementById('travel-data');
  var mapEl = document.getElementById('map');
  if (!dataEl || !mapEl) return;

  var places = [];
  try { places = JSON.parse(dataEl.textContent || '[]') || []; } catch (e) { places = []; }
  var text = { previewCta: 'Click for photos and videos' };
  try { text = JSON.parse(document.getElementById('travel-text').textContent) || text; } catch (e) { /* keep defaults */ }

  // Photos dropped into each place's folder (images/travel/<place-name>/) are added automatically.
  var folders = [];
  try { folders = JSON.parse((document.getElementById('travel-folders') || {}).textContent || '[]') || []; } catch (e) { folders = []; }
  places.forEach(function (p, i) {
    var listed = (p.photos || []).map(function (ph) { return typeof ph === 'string' ? ph : ph && ph.src; });
    var extra = (folders[i] || []).filter(function (src) { return listed.indexOf(src) === -1; });
    p.photos = (p.photos || []).concat(extra);
    if (!p.cover && p.photos.length) {
      var first = p.photos[0];
      p.cover = typeof first === 'string' ? first : first.src;
    }
  });

  var eggData = {};
  try { eggData = (JSON.parse((document.getElementById('egg-data') || {}).textContent || '{}') || {}).eggs || {}; } catch (e) { eggData = {}; }
  var spinEgg = eggData.globe_spin && eggData.globe_spin.show !== false ? { clicks: Number(eggData.globe_spin.clicks || 5), text: eggData.globe_spin.text } : null;
  var fxList = (document.documentElement.getAttribute('data-fx') || '').split(/\s+/);
  var fxOn = function (name) { return fxList.indexOf(name) !== -1; };
  var isLite = function () { return document.documentElement.classList.contains('lite'); };

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var dialog = document.getElementById('place-dialog');
  var titleEl = document.getElementById('dialog-title');
  var metaEl = document.getElementById('dialog-meta');
  var bodyEl = document.getElementById('dialog-body');
  var closeBtn = document.getElementById('dialog-close');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.place-card'));

  // Placeholder cards (places whose photo folder is still empty) get a random color each visit
  Array.prototype.forEach.call(document.querySelectorAll('.place-art'), function (art) {
    art.style.setProperty('--h', Math.floor(Math.random() * 360));
    art.style.setProperty('--ang', (100 + Math.floor(Math.random() * 120)) + 'deg');
    art.style.setProperty('--cx', (15 + Math.floor(Math.random() * 75)) + '%');
    art.style.setProperty('--cy', (10 + Math.floor(Math.random() * 60)) + '%');
  });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function metaText(p) {
    return [p.region, p.date].filter(Boolean).join(', ');
  }

  // Accepts a YouTube/Bilibili link or a bare video ID.
  function embedUrl(v) {
    if (!v) return null;
    if (v.youtube) {
      var y = String(v.youtube).trim();
      var m = y.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
      var id = m ? m[1] : y;
      return /^[\w-]{11}$/.test(id) ? 'https://www.youtube-nocookie.com/embed/' + id : null;
    }
    if (v.bilibili) {
      var b = String(v.bilibili).match(/BV[0-9A-Za-z]{10}/);
      return b ? 'https://player.bilibili.com/player.html?bvid=' + b[0] + '&autoplay=0&high_quality=1' : null;
    }
    return null;
  }

  function photoList(p) {
    return (p.photos || []).map(function (ph) {
      if (typeof ph === 'string') return { src: ph, caption: '' };
      return ph && ph.src ? { src: ph.src, caption: ph.caption || '' } : null;
    }).filter(Boolean);
  }

  // The small preview card shown when hovering a marker.
  function tipHtml(p) {
    return (p.cover ? '<img class="tip-img" src="' + esc(p.cover) + '" alt="">' : '') +
      '<span class="tip-body">' +
      '<span class="tip-title">' + esc(p.name) + '</span>' +
      '<span class="tip-meta">' + esc(metaText(p)) + '</span>' +
      (p.summary ? '<span class="tip-summary">' + esc(p.summary) + '</span>' : '') +
      (text.previewCta ? '<span class="tip-cta">' + esc(text.previewCta) + '</span>' : '') +
      '</span>';
  }

  // Country names from the config, matched to the world map's names (common short forms work too).
  function wantedCountries() {
    var ALIASES = {
      'usa': 'united states of america', 'us': 'united states of america', 'u.s.': 'united states of america',
      'united states': 'united states of america', 'america': 'united states of america',
      'uk': 'united kingdom', 'england': 'united kingdom', 'scotland': 'united kingdom', 'wales': 'united kingdom',
      'great britain': 'united kingdom', 'britain': 'united kingdom',
      'korea': 'south korea', 'republic of korea': 'south korea',
      'czech republic': 'czechia', 'uae': 'united arab emirates', 'holland': 'netherlands',
      'russian federation': 'russia', 'viet nam': 'vietnam'
    };
    var wanted = {};
    places.forEach(function (p) {
      if (!p.country) return;
      var key = String(p.country).trim().toLowerCase();
      wanted[ALIASES[key] || key] = true;
    });
    return wanted;
  }

  var WORLD_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json';
  var WORLD_SRI = 'sha384-yOCJ+8ShBm8UDqtAVtAvxTDDf4gXo5edxl/YG0FmVC5OTmqVLl7utuVGBDEeZWHf';

  /* ---------- Map ---------- */
  var map = null;
  var markers = [];
  var routes = [];
  var activeIndex = -1;
  var globeApi = null;      // set when the 3D globe is in use
  var mode = mapEl.getAttribute('data-mode') || 'flat';

  function webglAvailable() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) {
      return false;
    }
  }

  if (mode === 'flat' && typeof L !== 'undefined') {
    map = L.map(mapEl, { scrollWheelZoom: false, worldCopyJump: true });

    var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    // The Travel page uses the night-sky theme, so the map is always dark there.
    var isDark = function () {
      return document.documentElement.classList.contains('theme-night') || !!(darkQuery && darkQuery.matches);
    };

    // Base map: OpenFreeMap vector tiles (free, no API key), drawn by MapLibre GL.
    var OFM = 'https://tiles.openfreemap.org/styles/';
    var ofmStyle = function () { return OFM + (isDark() ? 'dark' : 'positron'); };

    if (L.maplibreGL && window.maplibregl && webglAvailable()) {
      var gl = L.maplibreGL({ style: ofmStyle(), attributionControl: false }).addTo(map);
      map.attributionControl.addAttribution(
        '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> ' +
        '&copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> ' +
        'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
      );
      if (darkQuery) {
        var onScheme = function () {
          var glMap = gl.getMaplibreMap();
          if (glMap) glMap.setStyle(ofmStyle());
        };
        if (darkQuery.addEventListener) darkQuery.addEventListener('change', onScheme);
        else if (darkQuery.addListener) darkQuery.addListener(onScheme);
      }
    } else {
      // Fallback for browsers without WebGL.
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);
    }

    // Don't hijack page scrolling: wheel zoom turns on after a click on the map.
    map.on('click focus', function () { map.scrollWheelZoom.enable(); });
    map.on('mouseout blur', function () { map.scrollWheelZoom.disable(); });

    var pinIcon = L.divIcon({
      className: 'pin-wrap',
      html: '<span class="pin"></span>',
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });

    markers = places.map(function (p, i) {
      if (typeof p.lat !== 'number' || typeof p.lng !== 'number') return null;
      var m = L.marker([p.lat, p.lng], { icon: pinIcon, keyboard: true, riseOnHover: true }).addTo(map);
      var el = m.getElement();
      if (el) el.setAttribute('aria-label', p.name + (p.region ? ', ' + p.region : ''));

      // Put the preview where it fits inside the map: above, below, or beside the marker.
      m.on('mouseover', function () {
        var t = m.getTooltip();
        if (!t) return;
        var pt = map.latLngToContainerPoint(m.getLatLng());
        var size = map.getSize();
        var need = 290;
        var dir = pt.y >= need ? 'top' : (size.y - pt.y >= need ? 'bottom' : (pt.x < size.x / 2 ? 'right' : 'left'));
        var offsets = { top: [0, -14], bottom: [0, 14], right: [14, 0], left: [-14, 0] };
        t.options.direction = dir;
        t.options.offset = offsets[dir];
      });

      m.bindTooltip(tipHtml(p), { direction: 'top', className: 'place-tip', opacity: 1, offset: [0, -14] });
      m.on('click', function () { openPlace(i); });
      m.on('mouseover', function () { setActive(i); });
      m.on('mouseout', function () { if (!dialog || !dialog.open) setActive(-1); });
      return m;
    });

    var valid = markers.filter(Boolean);
    if (valid.length > 1) {
      map.fitBounds(L.featureGroup(valid).getBounds(), { padding: [56, 56], maxZoom: 6 });
    } else if (valid.length === 1) {
      map.setView(valid[0].getLatLng(), 6);
    } else {
      map.setView([25, 0], 2);
    }

    drawRoutes();
    shadeCountries();
  }

  /* ---------- 3D globe (globe.gl) ----------
     Countries are drawn as dots (visited ones in orange), arcs rise from home
     to every other place, the globe spins slowly until you touch it, and
     clicking a marker or a card flies the camera there. */
  var buildGlobe = null;   // builds the globe on demand (see below); null once it is built or can't be
  if (mode === 'globe') {
    if (typeof window.Globe === 'function' && webglAvailable()) {
      // The globe is heavy to build (three.js, a WebGL scene, thousands of land dots), so it is not built the moment the
      // script runs, which froze the page for seconds in Safari: it is built once the globe comes near the screen and the
      // browser has a quiet moment — or at the latest a few seconds after the page is up, or the moment something
      // needs it (a click on a card, the random button).
      var globeBuilt = false;
      buildGlobe = function () {
        if (globeBuilt) return;
        globeBuilt = true; buildGlobe = null;
        try { globeApi = initGlobe(); } catch (e) { globeApi = null; }
        if (!globeApi) mapEl.innerHTML = '<p class="globe-fallback">' + esc(text.globeFallback || '') + '</p>';
      };
      var whenQuiet = function () {
        if (!buildGlobe) return;
        if ('requestIdleCallback' in window) window.requestIdleCallback(function () { if (buildGlobe) buildGlobe(); }, { timeout: 1500 });
        else setTimeout(function () { if (buildGlobe) buildGlobe(); }, 0);
      };
      // arriving with the star warp, the light spreads and the header slides in for about a second: the globe waits for that
      var warpArrival = document.documentElement.classList.contains('pt-in') && document.documentElement.getAttribute('data-pt') === 'warp';
      if ('IntersectionObserver' in window) {
        var nearObs = new IntersectionObserver(function (es) {
          if (!es[0].isIntersecting) return;
          nearObs.disconnect();
          setTimeout(whenQuiet, warpArrival ? 1400 : 350);   // let the arrival (the warp's light, the title) draw first
        }, { rootMargin: '600px 0px' });
        nearObs.observe(mapEl);
      }
      setTimeout(whenQuiet, warpArrival ? 4500 : 3500);
    } else {
      mapEl.innerHTML = '<p class="globe-fallback">' + esc(text.globeFallback || '') + '</p>';
    }
  }
  // anything that needs the globe right now (a click on a card, the random button) builds it first
  var ensureGlobe = function () { if (buildGlobe) buildGlobe(); };
  // everything on the page is set up once this script has run (travel:ready, for anything that wants to know)
  requestAnimationFrame(function () { requestAnimationFrame(function () { window.__travelReady = true; try { window.dispatchEvent(new Event('travel:ready')); } catch (e) { /* old browser */ } }); });

  function initGlobe() {
    var wrap = mapEl.parentNode;
    var narrow = window.matchMedia && window.matchMedia('(max-width: 640px)').matches;
    var REST_ALT = narrow ? 2.7 : 2.0;      // camera height when idle (in globe radii)
    var FOCUS_ALT = narrow ? 1.6 : 1.25;    // camera height after flying to a place

    var valid = [];
    places.forEach(function (p, i) {
      if (typeof p.lat === 'number' && typeof p.lng === 'number') valid.push(i);
    });
    var homeIndex = -1;
    valid.forEach(function (i) { if (homeIndex < 0 && places[i].home) homeIndex = i; });
    if (homeIndex < 0 && valid.length) homeIndex = valid[0];
    var home = homeIndex >= 0 ? places[homeIndex] : null;

    var world = new window.Globe(mapEl, { rendererConfig: { antialias: true, alpha: true } });
    try { if (world.renderer && world.renderer().setPixelRatio) world.renderer().setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); } catch (e) { /* older globe.gl */ }
    world
      .width(mapEl.clientWidth)
      .height(mapEl.clientHeight)
      .backgroundColor('rgba(0,0,0,0)')
      .enablePointerInteraction(false)
      .showAtmosphere(true)
      .atmosphereColor('#7f95ff')
      .atmosphereAltitude(0.2)
      .showGraticules(true);

    var mat = world.globeMaterial();
    if (mat) {
      if (mat.color) mat.color.set('#0d1538');
      if (mat.emissive) { mat.emissive.set('#0b1236'); mat.emissiveIntensity = 0.55; }
      if ('shininess' in mat) mat.shininess = 6;
    }

    // Arcs from home to every other place: a moving dash runs along each one.
    var arcs = [];
    if (home) {
      valid.forEach(function (i) {
        if (i === homeIndex) return;
        arcs.push({ i: i, startLat: home.lat, startLng: home.lng, endLat: places[i].lat, endLng: places[i].lng });
      });
    }
    function paintArcs() {
      world
        .arcColor(function (d) {
          return d.i === activeIndex ? ['rgba(255, 190, 160, 1)', 'rgba(255, 122, 80, 1)']
                                     : ['rgba(159, 176, 255, 0.9)', 'rgba(255, 122, 80, 0.95)'];
        })
        .arcStroke(function (d) { return d.i === activeIndex ? 1.15 : 0.55; });
    }
    world.arcAltitudeAutoScale(0.45).arcsTransitionDuration(0);
    function arcMotion(moving) {
      world
        .arcDashLength(moving ? 0.45 : 1)
        .arcDashGap(moving ? 0.2 : 0)
        .arcDashInitialGap(function (d) { return moving ? 1 + (arcs.indexOf(d) % 3) * 0.3 : 0; })
        .arcDashAnimateTime(moving ? 2800 : 0);
    }
    world.arcsData(arcs);
    arcMotion(!reduceMotion && !isLite());
    paintArcs();

    // Ripples spreading out from home
    world
      .ringColor(function () { return function (t) { return 'rgba(255, 122, 80, ' + (1 - t).toFixed(3) + ')'; }; })
      .ringMaxRadius(4.5)
      .ringPropagationSpeed(2.2)
      .ringRepeatPeriod(1500);
    function rings(on) { world.ringsData(on && home ? [{ lat: home.lat, lng: home.lng }] : []); }
    rings(!reduceMotion && !isLite());

    // Countries drawn as dots; the ones I've been to are orange.
    if (window.topojson && window.fetch) {
      var wanted = wantedCountries();
      fetch(WORLD_URL, { integrity: WORLD_SRI })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          landShapes = topojson.feature(data, data.objects.countries).features;
          var land = topojson.feature(data, data.objects.countries).features
            .filter(function (f) { return f.properties.name !== 'Antarctica'; })
            .map(cleanFeature)
            .filter(Boolean);
          // the dots are the heaviest part to build (thousands of hexagons): they come a moment after the globe itself,
          // in a quiet moment, so the globe is on screen and turning first
          var later = function (fn) { if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: 2000 }); else setTimeout(fn, 500); };
          later(function () { world
            .hexPolygonsData(land)
            .hexPolygonResolution(3)
            .hexPolygonMargin(0.42)
            .hexPolygonUseDots(true)
            .hexPolygonAltitude(0.004)
            .hexPolygonsTransitionDuration(0)
            .hexPolygonColor(function (f) {
              return wanted[String(f.properties.name).toLowerCase()] ? '#ff7a50' : 'rgba(175, 190, 255, 0.5)';
            }); });
        })
        .catch(function () { /* the dots are optional */ });
    }

    // The world map has a few collapsed shapes (all points the same); the dot
    // generator can't handle those, so drop them before drawing.
    function cleanFeature(f) {
      var g = f.geometry;
      if (!g) return null;
      var polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      var ok = polys.filter(function (poly) {
        var seen = {};
        (poly[0] || []).forEach(function (pt) { seen[pt[0].toFixed(6) + ',' + pt[1].toFixed(6)] = true; });
        return Object.keys(seen).length >= 3;
      });
      if (!ok.length) return null;
      return { type: 'Feature', properties: f.properties, geometry: { type: 'MultiPolygon', coordinates: ok } };
    }

    // Markers: real buttons, so they work with the keyboard and screen readers.
    var tip = document.createElement('div');
    tip.className = 'globe-tip';
    tip.setAttribute('aria-hidden', 'true');
    wrap.appendChild(tip);
    var hoverIndex = -1;

    function showTip(i, el) {
      hoverIndex = i;
      tip.innerHTML = tipHtml(places[i]);
      var w = wrap.getBoundingClientRect(), b = el.getBoundingClientRect();
      var x = b.left + b.width / 2 - w.left, y = b.top + b.height / 2 - w.top;
      var tw = tip.offsetWidth || 260, th = tip.offsetHeight || 280, gap = 16;
      var left, top;
      if (y - th - gap >= 0) { top = y - th - gap; left = x - tw / 2; }
      else if (y + th + gap <= w.height) { top = y + gap; left = x - tw / 2; }
      else { top = Math.max(0, Math.min(w.height - th, y - th / 2)); left = x + gap + tw <= w.width ? x + gap : x - gap - tw; }
      tip.style.left = Math.max(0, Math.min(w.width - tw, left)) + 'px';
      tip.style.top = top + 'px';
      tip.classList.add('is-shown');
    }
    function hideTip() { hoverIndex = -1; tip.classList.remove('is-shown'); }

    var pinData = valid.map(function (i) { return { i: i, lat: places[i].lat, lng: places[i].lng }; });
    world
      .htmlElementsData(pinData)
      .htmlAltitude(0.012)
      .htmlTransitionDuration(0)
      .htmlElement(function (d) {
        var p = places[d.i];
        var el = document.createElement('button');
        el.type = 'button';
        el.className = 'pin-wrap globe-pin' + (d.i === homeIndex ? ' is-home' : '');
        el.innerHTML = '<span class="pin"></span>';
        el.setAttribute('aria-label', p.name + (p.region ? ', ' + p.region : ''));
        if (d.i === homeIndex && spinEgg) {
          // Easter egg: click home several times fast and the globe goes wild
          var clicks = 0, wait = null;
          el.addEventListener('click', function (e) {
            e.stopPropagation();
            clicks++;
            clearTimeout(wait);
            if (clicks >= spinEgg.clicks) { clicks = 0; goWild(el); return; }
            wait = setTimeout(function () { if (clicks === 1) openPlace(d.i); clicks = 0; }, 380);
          });
        } else {
          el.addEventListener('click', function (e) { e.stopPropagation(); openPlace(d.i); });
        }
        var enter = function () { hold(); setActive(d.i); showTip(d.i, el); };
        var leave = function () { hideTip(); if (!dialog || !dialog.open) { setActive(-1); resumeSoon(1500); } };
        el.addEventListener('mouseenter', enter);
        el.addEventListener('mouseleave', leave);
        el.addEventListener('focus', enter);
        el.addEventListener('blur', leave);
        markers[d.i] = el;
        return el;
      })
      .htmlElementVisibilityModifier(function (el, visible) {
        el.classList.toggle('is-behind', !visible);
        el.tabIndex = visible ? 0 : -1;
        if (!visible && el === markers[hoverIndex]) hideTip();
      });

    function goWild(pinEl) {
      hideTip();
      var saved = controls.autoRotateSpeed;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 45;
      var g = document.createElement('span');
      g.className = 'egg-gator-jump';
      g.textContent = '🐊';
      var wb = wrap.getBoundingClientRect(), pb = pinEl.getBoundingClientRect();
      g.style.left = (pb.left - wb.left + pb.width / 2) + 'px';
      g.style.top = (pb.top - wb.top) + 'px';
      wrap.appendChild(g);
      if (window.siteToast && spinEgg.text) window.siteToast(spinEgg.text, 2200);
      setTimeout(function () {
        controls.autoRotateSpeed = saved;
        controls.autoRotate = !reduceMotion && !isLite();
        g.remove();
      }, 2600);
    }

    // Slow spin that stops while you're interacting and resumes a few seconds later.
    var controls = world.controls();
    var resumeTimer = null;
    var replaying = false;
    var globeVisible = true;
    controls.autoRotate = !reduceMotion && !isLite();
    controls.autoRotateSpeed = 0.5;
    controls.enableZoom = false;          // the mouse wheel scrolls the page until you click the globe
    controls.enablePan = false;
    controls.minDistance = 160;
    controls.maxDistance = 520;
    function hold() { clearTimeout(resumeTimer); controls.autoRotate = false; }
    function resumeSoon(ms) {
      clearTimeout(resumeTimer);
      if (reduceMotion) return;
      resumeTimer = setTimeout(function () {
        if (!(dialog && dialog.open) && hoverIndex < 0 && !isLite() && !replaying) controls.autoRotate = true;
      }, ms || 3500);
    }
    controls.addEventListener('start', function () { hold(); hideTip(); });
    controls.addEventListener('end', function () { resumeSoon(3500); });
    mapEl.addEventListener('click', function () { controls.enableZoom = true; });

    // Easter egg: click the ocean (not land, not a marker, not a drag) for a splash
    var splashCfg = eggData.ocean_splash && eggData.ocean_splash.show !== false ? eggData.ocean_splash : null;
    var landShapes = [];
    var inRing = function (lng, lat, ring) {
      var inside = false;
      for (var a = 0, b = ring.length - 1; a < ring.length; b = a++) {
        var xa = ring[a][0], ya = ring[a][1], xb = ring[b][0], yb = ring[b][1];
        if (((ya > lat) !== (yb > lat)) && (lng < (xb - xa) * (lat - ya) / (yb - ya) + xa)) inside = !inside;
      }
      return inside;
    };
    var onLand = function (lng, lat) {
      return landShapes.some(function (f) {
        var g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
        return polys.some(function (poly) { return inRing(lng, lat, poly[0]) && !poly.slice(1).some(function (h) { return inRing(lng, lat, h); }); });
      });
    };
    if (splashCfg) {
      var downAt = null;
      mapEl.addEventListener('pointerdown', function (e) { downAt = { x: e.clientX, y: e.clientY }; });
      mapEl.addEventListener('click', function (e) {
        if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
        if (e.target.closest && e.target.closest('.globe-pin, button')) return;
        var r = mapEl.getBoundingClientRect();
        var g = world.toGlobeCoords(e.clientX - r.left, e.clientY - r.top);
        if (!g || !landShapes.length || onLand(g.lng, g.lat)) return;
        var sp = document.createElement('span');
        sp.className = 'ocean-splash';
        sp.setAttribute('aria-hidden', 'true');
        sp.innerHTML = '<i></i><i></i><i></i><b>💧</b>';
        var wr = wrap.getBoundingClientRect();
        sp.style.left = (e.clientX - wr.left) + 'px';
        sp.style.top = (e.clientY - wr.top) + 'px';
        wrap.appendChild(sp);
        setTimeout(function () { sp.remove(); }, 1400);
        if (window.siteToast && splashCfg.text) window.siteToast(splashCfg.text, 1800);
      });
    }
    mapEl.addEventListener('mouseleave', function () { controls.enableZoom = false; });

    /* ---------- Little planes flying the routes ----------
       A plane follows the same curve globe.gl uses for an arc (a cubic Bézier lifted
       off the surface), is hidden while behind the globe, and makes the destination
       marker flash when it lands. */
    var R = 100;                                   // globe.gl's globe radius
    var toXYZ = function (lat, lng, alt) {
      var phi = (90 - lat) * Math.PI / 180, theta = (90 - lng) * Math.PI / 180, r = R * (1 + alt);
      return [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)];
    };
    var toGeo = function (v) {
      var r = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
      var lat = 90 - Math.acos(v[1] / r) * 180 / Math.PI;
      var lng = 90 - Math.atan2(v[2], v[0]) * 180 / Math.PI;
      lng = ((lng + 540) % 360) - 180;
      return { lat: lat, lng: lng, alt: r / R - 1 };
    };
    var angleBetween = function (a, b) {
      var d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) /
        (Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) * Math.sqrt(b[0] * b[0] + b[1] * b[1] + b[2] * b[2]));
      return Math.acos(Math.max(-1, Math.min(1, d)));
    };
    var slerpGeo = function (a, b, t) {                // point on the great circle, as lat/lng
      var A = toXYZ(a.lat, a.lng, 0), B = toXYZ(b.lat, b.lng, 0), w = angleBetween(A, B);
      if (w < 1e-6) return { lat: a.lat, lng: a.lng };
      var s1 = Math.sin((1 - t) * w) / Math.sin(w), s2 = Math.sin(t * w) / Math.sin(w);
      var g = toGeo([A[0] * s1 + B[0] * s2, A[1] * s1 + B[1] * s2, A[2] * s1 + B[2] * s2]);
      return { lat: g.lat, lng: g.lng };
    };
    function makeRoute(a, b) {
      var w = angleBetween(toXYZ(a.lat, a.lng, 0), toXYZ(b.lat, b.lng, 0));
      var top = (w / 2) * 0.45;                      // same as arcAltitudeAutoScale(0.45)
      var m1 = slerpGeo(a, b, 0.25), m2 = slerpGeo(a, b, 0.75);
      var P = [toXYZ(a.lat, a.lng, 0), toXYZ(m1.lat, m1.lng, top * 1.5), toXYZ(m2.lat, m2.lng, top * 1.5), toXYZ(b.lat, b.lng, 0)];
      return {
        angle: w,
        at: function (t) {
          var u = 1 - t, c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
          return toGeo([0, 1, 2].map(function (k) { return c[0] * P[0][k] + c[1] * P[1][k] + c[2] * P[2][k] + c[3] * P[3][k]; }));
        }
      };
    }
    function behindGlobe(g) {
      var cam = world.camera().position, p = toXYZ(g.lat, g.lng, g.alt);
      var d = [p[0] - cam.x, p[1] - cam.y, p[2] - cam.z];
      var a = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      var b = 2 * (cam.x * d[0] + cam.y * d[1] + cam.z * d[2]);
      var c = cam.x * cam.x + cam.y * cam.y + cam.z * cam.z - R * R;
      var disc = b * b - 4 * a * c;
      if (disc < 0) return false;
      var t1 = (-b - Math.sqrt(disc)) / (2 * a);
      return t1 > 0 && t1 < 0.999;
    }

    var planeLayer = document.createElement('div');
    planeLayer.className = 'plane-layer';
    planeLayer.setAttribute('aria-hidden', 'true');
    mapEl.appendChild(planeLayer);
    var PLANE_SVG = '<svg viewBox="0 0 24 24"><path d="M21 12.5c0-.6-.5-1-1.1-1H14L9.6 4.4c-.2-.3-.5-.4-.8-.4H7.6l2.2 7.5H5.2L3.6 9.6c-.2-.2-.4-.3-.7-.3H2l1.2 3.2L2 15.7h.9c.3 0 .5-.1.7-.3l1.6-1.9h4.6L7.6 21h1.2c.3 0 .6-.2.8-.4L14 13.5h5.9c.6 0 1.1-.4 1.1-1z"/></svg>';
    var flights = [];
    var nextFlight = 0;
    var flightLoop = null;

    function launch(fromIdx, toIdx, opts) {
      var a = places[fromIdx], b = places[toIdx];
      var route = makeRoute(a, b);
      var el = document.createElement('span');
      el.className = 'plane' + (opts && opts.lead ? ' is-lead' : '');
      el.innerHTML = PLANE_SVG;
      planeLayer.appendChild(el);
      var f = { el: el, route: route, to: toIdx, start: performance.now(),
                dur: (opts && opts.dur) || Math.min(6500, 2000 + route.angle * 2300), done: opts && opts.done };
      flights.push(f);
      if (!flightLoop) flightLoop = requestAnimationFrame(flyFrame);
      return f;
    }
    function land(f) {
      f.el.remove();
      var m = markers[f.to];
      if (m) { m.classList.remove('is-arrived'); void m.offsetWidth; m.classList.add('is-arrived'); }
      if (f.done) f.done();
    }
    function flyFrame(now) {
      flightLoop = null;
      var randomOn = fxOn('planes') && !reduceMotion && !isLite() && !replaying && globeVisible && arcs.length;
      if (randomOn && now > nextFlight && flights.length < 3) {
        var busyTo = flights.map(function (f) { return f.to; });
        var pick = arcs.filter(function (a) { return busyTo.indexOf(a.i) === -1; });
        if (pick.length) launch(homeIndex, pick[(Math.random() * pick.length) | 0].i);
        nextFlight = now + 1500 + Math.random() * 2000;
      }
      for (var k = flights.length - 1; k >= 0; k--) {
        var f = flights[k];
        var t = (now - f.start) / f.dur;
        if (t >= 1) { flights.splice(k, 1); land(f); continue; }
        var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;      // ease in and out
        var g = f.route.at(e), g2 = f.route.at(Math.min(1, e + 0.01));
        var s = world.getScreenCoords(g.lat, g.lng, g.alt), s2 = world.getScreenCoords(g2.lat, g2.lng, g2.alt);
        var ang = Math.atan2(s2.y - s.y, s2.x - s.x) * 180 / Math.PI;
        var fade = Math.min(1, t * 10, (1 - t) * 10);
        f.el.style.opacity = behindGlobe(g) ? 0 : fade;
        f.el.style.transform = 'translate(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px) rotate(' + ang.toFixed(1) + 'deg)';
      }
      if (flights.length || (fxOn('planes') && !reduceMotion && !isLite() && !replaying)) flightLoop = requestAnimationFrame(flyFrame);
    }
    function clearFlights() {
      flights.forEach(function (f) { f.el.remove(); });
      flights = [];
    }
    if (fxOn('planes') && !reduceMotion && !isLite()) { nextFlight = performance.now() + 2500; flightLoop = requestAnimationFrame(flyFrame); }

    /* ---------- Replay my travels: the places in date order, one leg at a time ---------- */
    var replayBtn = wrap.querySelector('.replay-btn');
    var caption = wrap.querySelector('.replay-caption');
    var replayTimer = null;
    var replayArcs = [];
    // "Aug 2017" -> a sortable number; "Summer 2025" and "2016 – 2020" work too; no date sorts last.
    var MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    var SEASONS = { spring: 3, summer: 6, fall: 9, autumn: 9, winter: 12 };
    function whenOf(p) {
      var d = String(p.date || '').toLowerCase();
      var y = d.match(/\d{4}/);
      if (!y) return Infinity;
      var head = d.slice(0, y.index);                 // the words before the first year
      var m = 0;
      MONTHS.forEach(function (name, k) { if (m === 0 && head.indexOf(name) !== -1) m = k + 1; });
      Object.keys(SEASONS).forEach(function (sname) { if (m === 0 && head.indexOf(sname) !== -1) m = SEASONS[sname]; });
      return Number(y[0]) * 12 + m;
    }
    function setReplayBtn(on) {
      if (!replayBtn || !replayBtn.querySelector('.replay-text')) return;
      replayBtn.classList.toggle('is-playing', on);
      replayBtn.querySelector('.replay-text').textContent = on ? (text.replayStop || 'Stop') : (text.replayLabel || 'Replay');
    }
    function showCaption(i) {
      if (!caption) return;
      var p = places[i];
      caption.querySelector('.rc-when').textContent = p.date || '';
      caption.querySelector('.rc-where').textContent = p.name + (p.region ? ', ' + p.region : '');
      caption.classList.remove('is-shown'); void caption.offsetWidth; caption.classList.add('is-shown');
    }
    function stopReplay() {
      clearTimeout(replayTimer);
      replaying = false;
      clearFlights();
      replayArcs = [];
      world.arcsData(arcs);
      arcMotion(!reduceMotion && !isLite());
      paintArcs();
      rings(!reduceMotion && !isLite());
      if (caption) caption.classList.remove('is-shown');
      setReplayBtn(false);
      world.pointOfView({ altitude: REST_ALT }, reduceMotion ? 0 : 1200);
      resumeSoon(2500);
      if (!flightLoop) flightLoop = requestAnimationFrame(flyFrame);
    }
    function startReplay() {
      // in date order; places from the same month keep their card order
      var order = valid.slice().sort(function (a, b) {
        var wa = whenOf(places[a]), wb = whenOf(places[b]);
        return wa === wb ? a - b : (wa < wb ? -1 : 1);
      });
      if (!order.length) return;
      replaying = true;
      hold();
      hideTip();
      clearFlights();
      rings(false);
      replayArcs = [];
      world.arcsData(replayArcs);
      arcMotion(false);
      world.arcColor(function () { return ['rgba(255, 190, 160, 0.95)', 'rgba(255, 122, 80, 1)']; }).arcStroke(0.7);
      setReplayBtn(true);
      var k = 0;
      var first = places[order[0]];
      world.pointOfView({ lat: first.lat, lng: first.lng, altitude: REST_ALT }, reduceMotion ? 0 : 1200);
      showCaption(order[0]);
      var next = function () {
        if (!replaying) return;
        k++;
        if (k >= order.length) { replayTimer = setTimeout(stopReplay, 2200); return; }
        var from = order[k - 1], to = order[k];
        var a = places[from], b = places[to];
        var w = makeRoute(a, b).angle;
        var dur = reduceMotion ? 600 : Math.min(3800, 1300 + w * 1500);
        world.pointOfView({ lat: (a.lat + b.lat) / 2, lng: b.lng, altitude: REST_ALT + Math.min(0.9, w * 0.4) }, dur * 0.9);
        var done = function () {
          if (!replaying) return;
          replayArcs = replayArcs.concat([{ startLat: a.lat, startLng: a.lng, endLat: b.lat, endLng: b.lng }]);
          world.arcsData(replayArcs);
          showCaption(to);
          replayTimer = setTimeout(next, reduceMotion ? 700 : 650);
        };
        if (reduceMotion) { replayTimer = setTimeout(done, dur); }
        else { launch(from, to, { lead: true, dur: dur, done: done }); }
      };
      replayTimer = setTimeout(next, reduceMotion ? 900 : 1500);
    }
    if (replayBtn) {
      replayBtn.addEventListener('click', function () { if (replaying) stopReplay(); else startReplay(); });
    }
    // Easter egg: double-click the "Travel" title to replay the trips (double-click again to stop)
    var replayTitle = caption && document.querySelector('.page-head h1');
    if (replayTitle) {
      replayTitle.addEventListener('mousedown', function (e) { if (e.detail > 1) e.preventDefault(); });   // no text selection
      replayTitle.addEventListener('dblclick', function () {
        if (replaying) { stopReplay(); return; }
        wrap.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        setTimeout(startReplay, reduceMotion ? 0 : 500);
      });
    }

    // "Reduce animations": no spin, no flowing dashes, no ripples, no planes.
    window.addEventListener('litechange', function () {
      var calm = isLite();
      if (calm) { hold(); clearFlights(); }
      if (!replaying) { arcMotion(!calm && !reduceMotion); rings(!calm && !reduceMotion); }
      if (!calm) { resumeSoon(800); if (!flightLoop) { nextFlight = performance.now() + 1200; flightLoop = requestAnimationFrame(flyFrame); } }
    });

    // Start a little farther out and glide in when the globe scrolls into view.
    var startView = home ? { lat: home.lat, lng: home.lng } : { lat: 20, lng: 0 };
    startView.lat = Math.max(-30, Math.min(40, startView.lat));
    world.pointOfView({ lat: startView.lat, lng: startView.lng, altitude: reduceMotion ? REST_ALT : REST_ALT + 1.4 }, 0);

    if ('IntersectionObserver' in window) {
      var introDone = false;
      new IntersectionObserver(function (entries) {
        var visible = entries[0].isIntersecting;
        globeVisible = visible;
        // Save the laptop battery: stop drawing while the globe is off screen.
        if (visible) world.resumeAnimation(); else world.pauseAnimation();
        if (visible && !introDone) {
          introDone = true;
          world.pointOfView({ altitude: REST_ALT }, reduceMotion ? 0 : 1800);
        }
      }, { threshold: 0.15 }).observe(mapEl);
    } else {
      world.pointOfView({ altitude: REST_ALT }, 0);
    }

    // Keep the canvas the size of its box.
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () {
        world.width(mapEl.clientWidth).height(mapEl.clientHeight);
      }).observe(mapEl);
    }

    return {
      world: world,
      refresh: function () { if (!replaying) paintArcs(); },
      focus: function (i) {
        var p = places[i];
        if (!p || typeof p.lat !== 'number') return;
        hold();
        hideTip();
        world.pointOfView({ lat: p.lat, lng: p.lng, altitude: FOCUS_ALT }, reduceMotion ? 0 : 1300);
      },
      release: function () {
        world.pointOfView({ altitude: REST_ALT }, reduceMotion ? 0 : 1100);
        resumeSoon(2500);
      },
      // Turn to a place without zooming in (used when hovering its card).
      peek: function (i) {
        var p = places[i];
        if (!p || typeof p.lat !== 'number' || replaying) return;
        hold();
        world.pointOfView({ lat: p.lat, lng: p.lng, altitude: REST_ALT }, reduceMotion ? 0 : 1000);
      },
      unpeek: function () { if (!replaying) resumeSoon(2500); },
      // "Take me somewhere": spin fast, slow down, fly to a random place and open it
      roulette: function (pick, done) {
        if (replaying) return;
        hideTip();
        var saved = controls.autoRotateSpeed;
        controls.autoRotate = true;
        controls.autoRotateSpeed = reduceMotion ? 0 : 38;
        setTimeout(function () {
          controls.autoRotateSpeed = saved;
          hold();
          var p = places[pick];
          world.pointOfView({ lat: p.lat, lng: p.lng, altitude: FOCUS_ALT }, reduceMotion ? 0 : 1400);
          setTimeout(done, reduceMotion ? 0 : 1450);
        }, reduceMotion ? 0 : 1700);
      }
    };
  }

  /* ---------- Countries I've been to ---------- */
  function shadeCountries() {
    if (!window.topojson || !window.fetch) return;
    var wanted = wantedCountries();
    if (!Object.keys(wanted).length) return;

    fetch(WORLD_URL, { integrity: WORLD_SRI })
      .then(function (res) { return res.json(); })
      .then(function (world) {
        var all = topojson.feature(world, world.objects.countries).features;
        var visited = all.filter(function (f) {
          return wanted[String(f.properties.name).toLowerCase()];
        });
        if (!visited.length) return;
        if (!map.getPane('countries')) {
          map.createPane('countries');
          map.getPane('countries').style.zIndex = 350;   // above the base map, below routes and markers
        }
        L.geoJSON({ type: 'FeatureCollection', features: visited }, {
          pane: 'countries',
          interactive: false,
          style: function () { return { className: 'country-visited' }; }
        }).addTo(map);
      })
      .catch(function () { /* shading is optional */ });
  }

  /* ---------- Flight routes from home ---------- */
  // A curved line between two points, bowed toward the north.
  function arc(a, b) {
    var dLng = b.lng - a.lng, dLat = b.lat - a.lat;
    var dist = Math.sqrt(dLng * dLng + dLat * dLat) || 1;
    var pLng = -dLat / dist, pLat = dLng / dist;   // perpendicular direction
    if (pLat < 0) { pLng = -pLng; pLat = -pLat; }
    var bulge = dist * 0.18;
    var pts = [];
    for (var k = 0; k <= 64; k++) {
      var t = k / 64, s = Math.sin(Math.PI * t) * bulge;
      pts.push([a.lat + dLat * t + pLat * s, a.lng + dLng * t + pLng * s]);
    }
    return pts;
  }

  function drawRoutes() {
    var homeIndex = -1;
    places.forEach(function (p, i) { if (homeIndex < 0 && p.home && markers[i]) homeIndex = i; });
    if (homeIndex < 0) homeIndex = markers.findIndex(Boolean);
    if (homeIndex < 0) return;
    var home = markers[homeIndex].getLatLng();

    var order = 0;
    places.forEach(function (p, i) {
      if (i === homeIndex || !markers[i]) return;
      var line = L.polyline(arc(home, markers[i].getLatLng()), { className: 'route', interactive: false });
      line.addTo(map);
      routes[i] = { line: line, order: order++ };
    });

    // Animate the routes drawing out, once the map scrolls into view.
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    routes.forEach(function (r) {
      var path = r && r.line.getElement();
      if (!path || !path.getTotalLength) return;
      var len = path.getTotalLength();
      path.style.strokeDasharray = len;
      path.style.strokeDashoffset = len;
    });
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      routes.forEach(function (r) {
        var path = r && r.line.getElement();
        if (!path) return;
        path.style.transition = 'stroke-dashoffset 1.6s cubic-bezier(0.2, 0.7, 0.2, 1) ' + (300 + r.order * 450) + 'ms';
        requestAnimationFrame(function () { path.style.strokeDashoffset = '0'; });
        path.addEventListener('transitionend', function done(e) {
          if (e.propertyName !== 'stroke-dashoffset') return;
          path.removeEventListener('transitionend', done);
          path.style.transition = '';
          path.style.strokeDasharray = '';
          path.style.strokeDashoffset = '';
        });
      });
    }, { threshold: 0.35 });
    io.observe(mapEl);
  }

  // Highlight a marker, its card, and its route together.
  function setActive(i) {
    if (activeIndex === i) return;
    toggleActive(activeIndex, false);
    activeIndex = i;
    toggleActive(i, true);
  }

  function toggleActive(i, on) {
    if (i < 0) return;
    var m = markers[i];
    var el = m && (m.getElement ? m.getElement() : m);
    if (el) el.classList.toggle('is-active', on);
    if (cards[i]) cards[i].classList.toggle('is-active', on);
    var r = routes[i] && routes[i].line.getElement();
    if (r) r.classList.toggle('is-active', on);
    if (globeApi) globeApi.refresh();
  }

  /* ---------- Detail panel ---------- */
  function openPlace(i, fromCard) {
    var p = places[i];
    if (!p || !dialog) return;
    setActive(i);

    if (map && markers[i] && markers[i].getLatLng) {
      map.flyTo(markers[i].getLatLng(), Math.max(map.getZoom(), 5), { duration: 0.8 });
    } else {
      ensureGlobe();
      if (globeApi) globeApi.focus(i);
    }

    titleEl.textContent = p.name || '';
    metaEl.textContent = metaText(p);

    var photos = photoList(p);
    var html = p.summary ? '<p>' + esc(p.summary) + '</p>' : '';
    var media = '';

    if (fxOn('polaroids') && photos.length) {
      // A stack of polaroids (up to 7) that fans out on hover; click one to see it full screen.
      var shown = photos.slice(0, 7);
      var stack = '';
      shown.forEach(function (ph, k) {
        var angle = ((k * 37) % 13) - 6;                  // a fixed "random" tilt per photo
        stack += '<a class="polaroid" href="' + esc(ph.src) + '" data-photo="' + k + '" target="_blank" rel="noopener" ' +
          'aria-label="View photo ' + (k + 1) + ' full screen" style="--k:' + k + ';--n:' + shown.length + ';--a:' + angle + 'deg">' +
          '<img src="' + esc(ph.src) + '" alt="' + esc(ph.caption || p.name) + '" loading="lazy">' +
          '<span class="polaroid-cap">' + esc(ph.caption || p.name) + '</span></a>';
      });
      html += '<div class="polaroid-stack">' + stack + '</div>';
      if (photos.length > shown.length) html += '<p class="polaroid-more">+' + (photos.length - shown.length) + '</p>';
    } else {
      photos.forEach(function (ph, k) {
        // A single photo (or the odd one out at the end) spans the full width.
        var wide = photos.length % 2 === 1 && k === photos.length - 1;
        media += '<figure' + (wide ? ' class="wide"' : '') + '>' +
          '<a href="' + esc(ph.src) + '" data-photo="' + k + '" target="_blank" rel="noopener" aria-label="View photo full screen">' +
          '<img src="' + esc(ph.src) + '" alt="' + esc(ph.caption || p.name) + '" loading="lazy"></a>' +
          (ph.caption ? '<figcaption>' + esc(ph.caption) + '</figcaption>' : '') + '</figure>';
      });
    }

    (p.videos || []).forEach(function (v) {
      var src = embedUrl(v);
      if (!src) return;
      media += '<div class="video"><iframe src="' + esc(src) + '" title="' + esc(p.name) + ' video" loading="lazy" ' +
        'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
        'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>';
    });

    if (media) html += '<div class="media-grid">' + media + '</div>';
    if (!html && text.noMedia) html = '<p class="no-media">' + esc(text.noMedia) + '</p>';
    bodyEl.innerHTML = html;

    Array.prototype.forEach.call(bodyEl.querySelectorAll('[data-photo]'), function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        openLightbox(photos, Number(a.getAttribute('data-photo')));
      });
    });

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');

    // Card expand: the panel grows out of the card that was clicked
    if (fromCard && fxOn('expand') && !reduceMotion && dialog.animate) {
      var from = fromCard.getBoundingClientRect(), to = dialog.getBoundingClientRect();
      if (to.width && to.height) {
        var sx = from.width / to.width, sy = from.height / to.height;
        var dx = from.left - to.left, dy = from.top - to.top;
        dialog.animate([
          { transformOrigin: 'top left', transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')', opacity: 0.6, borderRadius: '18px' },
          { transformOrigin: 'top left', transform: 'none', opacity: 1 }
        ], { duration: 460, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      }
    }
  }

  function closePlace() {
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  if (dialog) {
    closeBtn.addEventListener('click', closePlace);
    // Click on the dimmed backdrop closes the panel.
    dialog.addEventListener('click', function (e) { if (e.target === dialog) closePlace(); });
    // Clearing the body stops any playing video.
    dialog.addEventListener('close', function () {
      bodyEl.innerHTML = '';
      setActive(-1);
      if (globeApi) globeApi.release();
    });
  }

  // Hovering (or tabbing to) a card turns the globe to that place, if "globe_card_link" is on.
  var cardLink = (document.documentElement.getAttribute('data-fx') || '').split(/\s+/).indexOf('cardglobe') !== -1;
  function peek(i) {
    if (!cardLink) return;
    ensureGlobe();
    if (globeApi) globeApi.peek(i);
    else if (map && markers[i] && markers[i].getLatLng) map.panTo(markers[i].getLatLng(), { animate: !reduceMotion, duration: 0.8 });
  }
  function unpeek() {
    if (cardLink && globeApi && (!dialog || !dialog.open)) globeApi.unpeek();
  }

  function slideshow(card, i) {
    var srcs = photoList(places[i]).map(function (ph) { return ph.src; }).slice(0, 6);
    var media = card.querySelector('.place-media');
    if (!fxOn('slideshow') || reduceMotion || srcs.length < 2 || !media) return;
    var timer = null, k = 0, layers = [];
    var show = function () {
      var img = document.createElement('img');
      img.className = 'slide-img';
      img.alt = '';
      img.src = srcs[k % srcs.length];
      k++;
      media.insertBefore(img, media.querySelector('.place-badge'));
      layers.push(img);
      requestAnimationFrame(function () { requestAnimationFrame(function () { img.classList.add('is-on'); }); });
      if (layers.length > 2) { var old = layers.shift(); setTimeout(function () { old.remove(); }, 900); }
    };
    card.addEventListener('mouseenter', function () {
      if (document.documentElement.classList.contains('lite')) return;
      k = 1;                                   // the cover is photo 0, so start with the next one
      show();
      timer = setInterval(show, 1700);
    });
    card.addEventListener('mouseleave', function () {
      clearInterval(timer);
      layers.forEach(function (img) { img.classList.remove('is-on'); setTimeout(function () { img.remove(); }, 700); });
      layers = [];
    });
  }

  cards.forEach(function (card) {
    var i = Number(card.getAttribute('data-index'));
    slideshow(card, i);
    card.addEventListener('click', function () { openPlace(i, card); });
    card.addEventListener('mouseenter', function () { setActive(i); peek(i); });
    card.addEventListener('mouseleave', function () { if (!dialog || !dialog.open) setActive(-1); unpeek(); });
    card.addEventListener('focus', function () { peek(i); });
    card.addEventListener('blur', unpeek);
  });

  /* ---------- Full-screen photo viewer ---------- */
  var lb = document.getElementById('lightbox');
  var lbImg = document.getElementById('lb-img');
  var lbCap = document.getElementById('lb-caption');
  var lbCount = document.getElementById('lb-count');
  var lbPhotos = [];
  var lbIndex = 0;

  function showPhoto(k, animate) {
    if (!lbPhotos.length) return;
    lbIndex = (k + lbPhotos.length) % lbPhotos.length;
    var ph = lbPhotos[lbIndex];
    var apply = function () {
      lbImg.src = ph.src;
      lbImg.alt = ph.caption || '';
      lbCap.textContent = ph.caption || '';
      lbCount.textContent = (lbIndex + 1) + ' / ' + lbPhotos.length;
      lbImg.classList.remove('is-switching');
    };
    if (animate && !reduceMotion) {
      lbImg.classList.add('is-switching');
      setTimeout(apply, 160);
    } else {
      apply();
    }
  }

  function openLightbox(photos, k) {
    if (!lb || !photos.length) return;
    lbPhotos = photos;
    lb.classList.toggle('is-single', photos.length < 2);
    showPhoto(k, false);
    if (typeof lb.showModal === 'function') lb.showModal();
    else lb.setAttribute('open', '');
  }

  function closeLightbox() {
    if (typeof lb.close === 'function') lb.close();
    else lb.removeAttribute('open');
  }

  if (lb) {
    document.getElementById('lb-close').addEventListener('click', closeLightbox);
    document.getElementById('lb-prev').addEventListener('click', function () { showPhoto(lbIndex - 1, true); });
    document.getElementById('lb-next').addEventListener('click', function () { showPhoto(lbIndex + 1, true); });
    var swiped = false;
    lb.addEventListener('click', function (e) {
      if (swiped) { swiped = false; return; }   // a swipe isn't a click on the backdrop
      if (e.target === lb) closeLightbox();
    });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); showPhoto(lbIndex - 1, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); showPhoto(lbIndex + 1, true); }
    });
    // Swipe left/right on touch screens.
    var startX = null;
    lb.addEventListener('pointerdown', function (e) { startX = e.clientX; });
    lb.addEventListener('pointerup', function (e) {
      if (startX === null) return;
      var dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 50 && lbPhotos.length > 1) {
        swiped = true;
        showPhoto(lbIndex + (dx < 0 ? 1 : -1), true);
      }
    });
  }

  /* ---------- "Take me somewhere": a random place ---------- */
  var randomBtn = document.querySelector('.random-btn');
  if (randomBtn) {
    randomBtn.addEventListener('click', function () {
      var choices = [];
      places.forEach(function (p, i) { if (typeof p.lat === 'number' && i !== activeIndex) choices.push(i); });
      if (!choices.length) return;
      var pick = choices[(Math.random() * choices.length) | 0];
      randomBtn.disabled = true;
      var open = function () { randomBtn.disabled = false; openPlace(pick); };
      ensureGlobe();
      if (globeApi && globeApi.roulette) globeApi.roulette(pick, open);
      else open();
    });
  }

  /* ---------- Trip stats: miles, farthest place, states, countries ---------- */
  var MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var SEASON = { spring: 3, summer: 6, fall: 9, autumn: 9, winter: 12 };
  function whenKey(p) {
    var d = String(p.date || '').toLowerCase(), y = d.match(/\d{4}/);
    if (!y) return Infinity;
    var head = d.slice(0, y.index), m = 0;
    MONTH_NAMES.forEach(function (n, k) { if (!m && head.indexOf(n) !== -1) m = k + 1; });
    Object.keys(SEASON).forEach(function (n) { if (!m && head.indexOf(n) !== -1) m = SEASON[n]; });
    return Number(y[0]) * 12 + m;
  }
  function milesBetween(a, b) {
    var R = 3958.8, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  var located = places.filter(function (p) { return typeof p.lat === 'number' && typeof p.lng === 'number'; });
  var homePlace = located.filter(function (p) { return p.home; })[0] || located[0];
  var usStates = {};
  places.forEach(function (p) {
    if (String(p.country).toLowerCase() === 'usa' || /,\s*usa$/i.test(p.region || '')) {
      var st = String(p.region || '').split(',')[0].trim();
      if (st && !/^usa$/i.test(st)) usStates[st.toLowerCase()] = st;
    }
  });
  var statsBox = document.querySelector('.trip-stats');
  if (statsBox && located.length) {
    var ordered = located.map(function (p, i) { return { p: p, i: i }; })
      .sort(function (a, b) { var wa = whenKey(a.p), wb = whenKey(b.p); return wa === wb ? a.i - b.i : (wa < wb ? -1 : 1); })
      .map(function (o) { return o.p; });
    var total = 0;
    for (var k = 1; k < ordered.length; k++) total += milesBetween(ordered[k - 1], ordered[k]);
    var far = null, farMi = 0;
    located.forEach(function (p) { var d = milesBetween(homePlace, p); if (d > farMi) { farMi = d; far = p; } });
    var countriesSeen = {};
    places.forEach(function (p) { if (p.country) countriesSeen[String(p.country).toLowerCase()] = true; });
    var put = function (key, val, odo) {
      var el = statsBox.querySelector('[data-ts="' + key + '"]');
      if (!el) return;
      el.textContent = val;
      if (odo && window.siteOdometer && fxOn('odometer')) { el.setAttribute('data-odo', val); window.siteOdometer(el); }
    };
    put('miles', Math.round(total).toLocaleString('en-US'), true);
    put('earth', (total / 24901).toFixed(1) + '×', false);
    put('farthest', Math.round(farMi).toLocaleString('en-US') + ' mi', true);
    put('farthest-name', far ? '(' + far.name + ')' : '', false);
    put('states', String(Object.keys(usStates).length), true);
    put('countries', String(Object.keys(countriesSeen).length), true);
  }

  /* ---------- U.S. states map: the states I've been to in orange ---------- */
  var statesBox = document.querySelector('.states-map');
  if (statesBox) {
    // the count shows even if the map itself can't load
    statesBox.querySelector('.sm-count').textContent = String(statesBox.getAttribute('data-count-text') || '{n}').replace('{n}', Object.keys(usStates).length);
  }
  if (statesBox && window.fetch && window.topojson) {
    var visited = usStates;
    var countEl = statesBox.querySelector('.sm-count');
    fetch('https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-albers-10m.json', { integrity: 'sha384-vyqp+z8MYIFZU8V1K7x8eeS6f4qq+zp2l6YqE81ZLpCykssi+zpvpQSkQNRqIaJb' })
      .then(function (r) { return r.json(); })
      .then(function (us) {
        var feats = topojson.feature(us, us.objects.states).features;
        var ring = function (pts) { return 'M' + pts.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z'; };
        var svg = '<svg viewBox="0 0 975 610" role="img" aria-label="' + esc(countEl.textContent) + '">';
        feats.forEach(function (f) {
          var g = f.geometry; if (!g) return;
          var polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
          var d = polys.map(function (poly) { return poly.map(ring).join(''); }).join('');
          var name = f.properties.name, on = !!visited[String(name).toLowerCase()];
          svg += '<path d="' + d + '" class="' + (on ? 'is-visited' : '') + '"><title>' + esc(name) + '</title></path>';
        });
        statesBox.querySelector('.sm-svg').innerHTML = svg + '</svg>';
      })
      .catch(function () { /* the count still shows without the map */ });
  }

  /* ---------- Local time and weather on every card ---------- */
  if (fxOn('cardweather') && cards.length && window.fetch) {
    var unitAttr = ((document.querySelector('.local-now') || {}).getAttribute ? document.querySelector('.local-now').getAttribute('data-unit') : 'F') || 'F';
    var unitC = unitAttr.toUpperCase() === 'C';
    var ICON = function (code, day) {
      if (code === 0) return day ? '☀️' : '🌙';
      if (code <= 2) return '⛅';
      if (code === 3) return '☁️';
      if (code === 45 || code === 48) return '🌫️';
      if (code >= 51 && code <= 67) return '🌧️';
      if (code >= 71 && code <= 77) return '❄️';
      if (code >= 80 && code <= 82) return '🌦️';
      if (code >= 85 && code <= 86) return '🌨️';
      if (code >= 95) return '⛈️';
      return '☁️';
    };
    var badges = cards.map(function (card) {
      var media = card.querySelector('.place-media');
      if (!media) return null;
      var b = document.createElement('span');
      b.className = 'card-now';
      b.hidden = true;
      media.appendChild(b);
      return b;
    });
    var idxs = [];
    cards.forEach(function (card, n) { var i = Number(card.getAttribute('data-index')); if (typeof places[i].lat === 'number') idxs.push({ n: n, i: i }); });
    var render = function (list) {
      var stamp = function () {
        idxs.forEach(function (o, k) {
          var w = list[k], b = badges[o.n];
          if (!w || !b || !w.current) return;
          var local = new Date(Date.now() + (w.utc_offset_seconds || 0) * 1000);
          var h = local.getUTCHours(), mi = local.getUTCMinutes();
          var time = ((h % 12) || 12) + ':' + String(mi).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM');
          b.textContent = time + ' · ' + ICON(w.current.weather_code, w.current.is_day === 1) + ' ' + Math.round(w.current.temperature_2m) + '°' + (unitC ? 'C' : 'F');
          b.hidden = false;
        });
      };
      stamp();
      setInterval(stamp, 30000);
    };
    var CACHE = 'cardWeather:' + idxs.map(function (o) { return o.i; }).join(',') + unitC;
    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(CACHE) || 'null'); } catch (e) { cached = null; }
    if (cached && Date.now() - cached.t < 15 * 60000) render(cached.list);
    else if (idxs.length) {
      var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + idxs.map(function (o) { return places[o.i].lat; }).join(',') +
        '&longitude=' + idxs.map(function (o) { return places[o.i].lng; }).join(',') +
        '&current=temperature_2m,weather_code,is_day&timezone=auto&temperature_unit=' + (unitC ? 'celsius' : 'fahrenheit');
      fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d) return;
        var list = Array.isArray(d) ? d : [d];
        try { sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), list: list })); } catch (e) { /* ignore */ }
        render(list);
      }).catch(function () { /* cards work fine without it */ });
    }
  }

  /* ---------- Firework sparks: every click on the Travel page throws a little burst of glitter ---------- */
  if (fxOn('sparkles') && !reduceMotion) {
    var sparkCv = null, sctx = null, sparks = [], sparkRaf = null;
    var COLORS = ['255,214,102', '255,120,200', '120,220,255', '255,255,255', '255,150,80', '190,150,255'];
    var sizeSparks = function () {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      sparkCv.width = Math.round(innerWidth * dpr);
      sparkCv.height = Math.round(innerHeight * dpr);
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    var drawSparks = function (now) {
      sctx.clearRect(0, 0, innerWidth, innerHeight);
      sctx.globalCompositeOperation = 'lighter';
      for (var i = sparks.length - 1; i >= 0; i--) {
        var p = sparks[i];
        p.vx *= 0.965; p.vy = p.vy * 0.965 + 0.09;
        p.x += p.vx; p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) { sparks.splice(i, 1); continue; }
        var tw = 0.55 + 0.45 * Math.sin(now / 55 + p.phase);              // twinkle
        var a = Math.max(0, p.life * tw), r = p.size * (0.6 + 0.4 * p.life);
        sctx.strokeStyle = sctx.fillStyle = 'rgba(' + p.c + ',' + a.toFixed(3) + ')';
        if (p.star) {                                                     // a four-pointed glint
          sctx.lineWidth = 1.2;
          sctx.beginPath();
          sctx.moveTo(p.x - r * 2.2, p.y); sctx.lineTo(p.x + r * 2.2, p.y);
          sctx.moveTo(p.x, p.y - r * 2.2); sctx.lineTo(p.x, p.y + r * 2.2);
          sctx.stroke();
        }
        sctx.beginPath(); sctx.arc(p.x, p.y, r, 0, Math.PI * 2); sctx.fill();
      }
      sctx.globalCompositeOperation = 'source-over';
      if (sparks.length) sparkRaf = requestAnimationFrame(drawSparks);
      else { sparkRaf = null; sctx.clearRect(0, 0, innerWidth, innerHeight); }
    };
    document.addEventListener('click', function (e) {
      if (isLite() || !e.clientX && !e.clientY) return;
      if (!sparkCv) {
        sparkCv = document.createElement('canvas');
        sparkCv.className = 'spark-canvas';
        sparkCv.setAttribute('aria-hidden', 'true');
        document.body.appendChild(sparkCv);
        sctx = sparkCv.getContext('2d');
        sizeSparks();
        window.addEventListener('resize', sizeSparks);
      }
      var n = 34;
      for (var i = 0; i < n; i++) {
        var ang = (i / n) * Math.PI * 2 + Math.random() * 0.3, sp = 2 + Math.random() * 4.5;
        sparks.push({
          x: e.clientX, y: e.clientY, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 1,
          life: 1, decay: 0.012 + Math.random() * 0.012, size: 1.2 + Math.random() * 1.6,
          c: COLORS[(Math.random() * COLORS.length) | 0], phase: Math.random() * 6.3, star: Math.random() < 0.35
        });
      }
      if (!sparkRaf) sparkRaf = requestAnimationFrame(drawSparks);
    });
  }
})();

/* Travel → photo_strip: a row of photo cards above the globe, one per place, drifting slowly to the left
   (it stops under the mouse; click a card to open the place). Newest trips first. */
(function () {
  'use strict';
  var box = document.querySelector('.photo-strip');
  var dataEl = document.getElementById('travel-data'), folderEl = document.getElementById('travel-folders');
  if (!box || !dataEl || !folderEl) return;
  var places = [], folders = [];
  try { places = JSON.parse(dataEl.textContent) || []; folders = JSON.parse(folderEl.textContent) || []; } catch (e) { return; }
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  var key = function (p) {   // the last year (and month) in the date, so "Aug 2021 – present" counts as 2021
    var s = String(p.date || '').toLowerCase(), ys = s.match(/(19|20)\d\d/g), ms = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/g);
    return ys ? +ys[ys.length - 1] * 100 + (ms ? MON[ms[ms.length - 1]] : 0) : -1;
  };
  var list = places.map(function (p, i) { return { p: p, i: i, src: (folders[i] || [])[0] || p.cover || '' }; })
    .filter(function (x) { return x.src; })
    .sort(function (a, b) { return key(b.p) - key(a.p); });
  if (!list.length) { box.remove(); return; }
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var track = box.querySelector('.ps-track');
  var html = list.map(function (x) {
    return '<button type="button" class="ps-card" data-index="' + x.i + '"><img src="' + esc(x.src) + '" alt="" loading="lazy" decoding="async">' +
      '<span class="ps-cap"><b>' + esc(x.p.name.replace(/ National Park$/, '')) + '</b>' + (x.p.date ? '<small>' + esc(x.p.date) + '</small>' : '') + '</span></button>';
  }).join('');
  track.innerHTML = '<div class="ps-set">' + html + '</div><div class="ps-set" aria-hidden="true">' + html + '</div>';
  Array.prototype.forEach.call(track.querySelectorAll('.ps-set[aria-hidden] .ps-card'), function (b) { b.tabIndex = -1; });
  track.addEventListener('click', function (e) {
    var b = e.target.closest('.ps-card');
    if (!b) return;
    // a mouse or touch click lets go of focus, so the strip moves again when the photos close
    if (e.detail) b.blur();
    var card = document.querySelector('.place-card[data-index="' + b.getAttribute('data-index') + '"]');
    if (card) card.click();
  });
  // the loop's length follows the number of cards, so the speed stays the same
  box.style.setProperty('--ps-dur', (list.length * (parseFloat(box.getAttribute('data-seconds')) || 3.2)).toFixed(1) + 's');
})();

/* Travel → music (style: icon): the icon right of the title opens a small player.
   travel → music → icon: note — a music note that bobs, with little notes floating off it (more of them while it plays).
   travel → music → autoplay — Spotify's own embed API loads the player and starts it once the page's opening is over.
   Browsers often block sound until the visitor has clicked something; then "Play the soundtrack" shows by the icon,
   and a click on the icon starts it. With autoplay: once it only starts the first time Travel is opened in a visit
   (first: the first time ever in this browser); a visitor who pauses it isn't played to again during that visit.
   Without autoplay the player is only loaded the first time it is opened, so Spotify isn't contacted until then. */
(function () {
  'use strict';
  var btn = document.querySelector('.sp-icon');
  var pop = document.getElementById('sp-pop');
  if (!btn || !pop) return;
  var root = document.documentElement;
  var wrap = btn.parentNode;
  var hint = wrap.querySelector('.sp-hint');
  var frameBox = pop.querySelector('.sp-pop-frame');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var loaded = false, ctrl = null, playing = false, everPlayed = false;
  var store = function (k, v) { try { if (v == null) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } return null; };
  var keep = function (k, v) { try { if (v == null) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } return null; };
  // travel → music → autoplay: once (first time in a visit), first (first time ever in this browser), true (every time)
  var mode = pop.getAttribute('data-autoplay');
  var alreadyPlayed = mode === 'first' ? keep('spAutoplayed') === '1' : mode === 'once' ? store('spAutoplayed') === '1' : false;
  var markPlayed = function () { if (mode === 'first') keep('spAutoplayed', '1'); else if (mode === 'once') store('spAutoplayed', '1'); };

  var setHint = function (text) {
    if (!hint) return;
    hint.textContent = text || '';
    hint.classList.toggle('is-on', !!text);
  };
  var setPlaying = function (v) {
    playing = v;
    wrap.classList.toggle('is-playing', v);
    if (v) {
      if (!everPlayed) { everPlayed = true; markPlayed(); }
      setHint('');
    }
  };

  // the plain player (no autoplay, or the embed API could not load)
  var plainFrame = function () {
    if (loaded) return;
    loaded = true;
    var f = document.createElement('iframe');
    f.src = pop.getAttribute('data-src');
    f.height = pop.getAttribute('data-h') || '352';
    f.title = 'Spotify player';
    f.setAttribute('allow', 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture');
    frameBox.appendChild(f);
  };
  var place = function () {
    pop.style.left = '0px';
    var r = pop.getBoundingClientRect(), over = r.right - (window.innerWidth - 16);
    if (over > 0) pop.style.left = (-over) + 'px';
  };
  var open = function (yes) {
    if (yes && !ctrl) plainFrame();
    if (yes) place();
    pop.classList.toggle('is-open', yes);
    btn.setAttribute('aria-expanded', String(yes));
  };
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    // the browser blocked the autoplay: this click is allowed to start it
    if (ctrl && !playing && !everPlayed) { try { ctrl.play(); } catch (err) { /* ignore */ } setHint(''); }
    open(!pop.classList.contains('is-open'));
  });
  pop.querySelector('.sp-pop-x').addEventListener('click', function () { open(false); btn.focus(); });
  document.addEventListener('click', function (e) { if (pop.classList.contains('is-open') && !pop.contains(e.target)) open(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pop.classList.contains('is-open')) { open(false); btn.focus(); } });
  window.addEventListener('resize', function () { if (pop.classList.contains('is-open')) place(); });

  // little notes floating off the icon (icon: note); faster while the music plays
  if (btn.classList.contains('is-note') && !reduceMotion) {
    var NOTES = ['♪', '♫'];
    var puff = function () {
      if (!document.hidden) {
        var n = document.createElement('span');
        n.className = 'sp-float';
        n.setAttribute('aria-hidden', 'true');
        n.textContent = NOTES[(Math.random() * 2) | 0];
        n.style.left = (8 + Math.random() * 20).toFixed(0) + 'px';
        n.style.setProperty('--dx', (6 + Math.random() * 16).toFixed(0) + 'px');
        wrap.appendChild(n);
        setTimeout(function () { n.remove(); }, 2300);
      }
      setTimeout(puff, playing ? 520 + Math.random() * 420 : 1500 + Math.random() * 1300);
    };
    setTimeout(puff, 900);
  }

  // autoplay through Spotify's embed API
  // (with autoplay: true it starts every time, even if it was paused on an earlier visit to the page)
  if (mode && mode !== 'false' && !alreadyPlayed && (mode === 'true' || store('spPaused') !== '1')) {
    var started = false;
    var whenOpeningDone = function (fn) {
      if (root.classList.contains('hdr-wait')) window.addEventListener('site:header-in', function () { setTimeout(fn, 300); }, { once: true });
      else setTimeout(fn, 600);
    };
    var tryPlay = function () {
      if (!ctrl || started) return;
      started = true;
      try { ctrl.play(); } catch (err) { /* ignore */ }
      // no sound after a few seconds: the browser is waiting for a click
      setTimeout(function () { if (!playing && !everPlayed) setHint('Play the soundtrack'); }, 3500);
    };
    var prev = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = function (API) {
      if (typeof prev === 'function') prev(API);
      var el = document.createElement('div');
      frameBox.appendChild(el);
      loaded = true;
      API.createController(el, { uri: pop.getAttribute('data-uri'), width: '100%', height: Number(pop.getAttribute('data-h')) || 352 }, function (c) {
        ctrl = c;
        c.addListener('playback_update', function (e) {
          var d = (e && e.data) || {};
          if (d.isPaused === false && !d.isBuffering) setPlaying(true);
          else if (d.isPaused === true) {
            if (playing) store('spPaused', '1');   // they paused it: don't start it again on this visit
            setPlaying(false);
          }
        });
        whenOpeningDone(tryPlay);
      });
    };
    var sc = document.createElement('script');
    sc.src = 'https://open.spotify.com/embed/iframe-api/v1';
    sc.async = true;
    sc.onerror = function () { loaded = false; };   // the API didn't load: the plain player is used on click
    document.head.appendChild(sc);
  }
})();

/* travel → plane_icon: the plane in the header (after Google Scholar) scrolls down to the globe */
(function () {
  'use strict';
  var btn = document.querySelector('.plane-btn'), map = document.querySelector('.map-wrap');
  if (!btn || !map) return;
  btn.addEventListener('click', function (e) {
    e.preventDefault();
    var hdr = document.querySelector('.site-header'), gap = (hdr ? hdr.getBoundingClientRect().height : 60) + 16;
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: map.getBoundingClientRect().top + window.scrollY - gap, behavior: calm ? 'auto' : 'smooth' });
  });
})();
