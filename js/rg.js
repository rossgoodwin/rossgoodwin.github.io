// Words drawn as glyphs of straight lines and arcs on a small grid, lifted onto a curved sheet
// in six dimensions, turned there, and projected back to the page. The "RG" in the home page's
// header is one; the sitemap's heading is another. A word always reads as itself. Time, the
// pointer, the page's scroll and a phone's tilt all turn it.
//
// Any element with the class header-img or rg-glyphs gets its text drawn this way. data-unit
// sets the CSS pixels to one grid step (16 unless given). Letters with no glyph below are left out.
(function () {
  'use strict';

  var hosts = document.querySelectorAll('.header-img, .rg-glyphs');
  if (!hosts.length || !document.createElementNS) return;

  var SWAY = 0.3;         // how far, in radians, x and y lean into each extra axis over time
  var REACH = 0.38;       // the most a pointer, or a phone's tilt, adds
  var DEPTH = 0.13;       // perspective, for a word as wide as RG
  var TAU = Math.PI * 2;
  var GAP = 1.2, HIGH = 3, LETTER = 2;
  var RG_HALF = (LETTER * 2 + GAP) / 2;     // half the width of "RG", the measure every other word is held to

  // ---- how a stroke is drawn at each depth, from farthest to nearest: [nearest depth it holds, width, opacity].
  // Behind the page it is dotted, thinner and fainter the farther back it lies; in front, solid, and heavier the nearer.
  var BANDS = [
    [-0.7, 0.06, 0.5],
    [-0.3, 0.08, 0.65],
    [0, 0.10, 0.8],
    [0.3, 0.14],
    [0.7, 0.17],
    [Infinity, 0.21]
  ];
  var DOTTED = 3;     // how many of those bands, the farthest ones, are dotted
  var PLAIN = 4;      // the band a word at rest is drawn in
  var PITCH = 0.22, DOT = 0.02;     // from one dot to the next along a stroke, and a dot's own length
  var CLEAR = 0.16;                 // no two dots of a word sit closer than this, so none run together where strokes meet
  function bandOf(depth) {
    for (var b = 0; b < BANDS.length - 1; b++) if (depth < BANDS[b][0]) return b;
    return b;
  }

  // ---- the letters, each on a grid 2 wide and 3 high, y down:
  // ['L', x1, y1, x2, y2], ['A', cx, cy, r, from, to] or ['E', cx, cy, rx, ry, from, to], angles in degrees
  var GLYPHS = {
    R: [['L', 0, 0, 0, 3], ['L', 0, 0, 1, 0], ['A', 1, 1, 1, -90, 90], ['L', 1, 2, 0, 2], ['L', 1, 2, 2, 3]],
    G: [['A', 1, 1, 1, -45, -180], ['L', 0, 1, 0, 2], ['A', 1, 2, 1, 180, 0], ['L', 2, 2, 1, 2]],
    S: [['E', 1, 0.75, 1, 0.75, -25, -270], ['E', 1, 2.25, 1, 0.75, -90, 155]],
    I: [['L', 0, 0, 2, 0], ['L', 1, 0, 1, 3], ['L', 0, 3, 2, 3]],
    T: [['L', 0, 0, 2, 0], ['L', 1, 0, 1, 3]],
    E: [['L', 0, 0, 0, 3], ['L', 0, 0, 2, 0], ['L', 0, 1.5, 1.4, 1.5], ['L', 0, 3, 2, 3]],
    M: [['L', 0, 3, 0, 0], ['L', 0, 0, 1, 1.5], ['L', 1, 1.5, 2, 0], ['L', 2, 0, 2, 3]],
    A: [['L', 0, 3, 1, 0], ['L', 1, 0, 2, 3], ['L', 1 / 3, 2, 5 / 3, 2]],
    P: [['L', 0, 0, 0, 3], ['L', 0, 0, 1, 0], ['A', 1, 1, 1, -90, 90], ['L', 1, 2, 0, 2]]
  };

  function trace(stroke, dx) {
    var pts = [], i, n;
    if (stroke[0] === 'L') {
      n = 8;
      for (i = 0; i <= n; i++) {
        pts.push([stroke[1] + (stroke[3] - stroke[1]) * i / n + dx,
                  stroke[2] + (stroke[4] - stroke[2]) * i / n]);
      }
    } else {
      var rx = stroke[3], ry = stroke[0] === 'E' ? stroke[4] : stroke[3];
      var from = stroke[stroke.length - 2], to = stroke[stroke.length - 1];
      n = Math.max(8, Math.round(Math.abs(to - from) / 9));
      for (i = 0; i <= n; i++) {
        var a = (from + (to - from) * i / n) * Math.PI / 180;
        pts.push([stroke[1] + rx * Math.cos(a) + dx, stroke[2] + ry * Math.sin(a)]);
      }
    }
    return pts;
  }

  // The dots of one traced stroke, evenly spaced and set in half a step from each end: [x, y, and half the dot's length along the stroke].
  // They belong to the letter, not to the line as drawn, so they keep their places as it turns.
  function dotsAlong(pts) {
    var lens = [], total = 0, out = [], i;
    for (i = 1; i < pts.length; i++) {
      var dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
      lens.push(Math.sqrt(dx * dx + dy * dy));
      total += lens[i - 1];
    }
    var n = Math.max(1, Math.round(total / PITCH)), seg = 0, before = 0;
    for (i = 0; i < n; i++) {
      var at = (i + 0.5) * total / n;
      while (seg < lens.length - 1 && before + lens[seg] < at) before += lens[seg++];
      var a = pts[seg], b = pts[seg + 1], u = (at - before) / lens[seg], h = DOT / 2 / lens[seg];
      out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) * h, (b[1] - a[1]) * h]);
    }
    return out;
  }

  // ---- the turn: a list of [axis, axis, angle], applied in order
  function turn(p, spins) {
    var q = p.slice();
    for (var i = 0; i < spins.length; i++) {
      var a = spins[i][0], b = spins[i][1], c = Math.cos(spins[i][2]), s = Math.sin(spins[i][2]);
      var u = q[a], v = q[b];
      q[a] = u * c - v * s;
      q[b] = u * s + v * c;
    }
    return q;
  }

  var lean = { x: 0, y: 0, tx: 0, ty: 0, zero: null };   // tilt, eased, shared by every word on the page

  function spinsAt(t, scroll, push) {
    var s = scroll * 0.004;
    return [
      // among the four extra axes: free, slow, never repeating in step
      [2, 3, t * 0.23 + s], [4, 5, t * 0.17 - s * 0.6], [2, 4, t * 0.11], [3, 5, t * 0.07 + s * 0.3],
      // x and y into the extras: bounded, so the letters stay letters
      [0, 2, SWAY * Math.sin(t * 0.31) + push.x + lean.x],
      [1, 3, SWAY * Math.sin(t * 0.27 + 1.3) + push.y + lean.y],
      [0, 4, SWAY * Math.sin(t * 0.19 + 2.1)],
      [1, 5, SWAY * Math.sin(t * 0.22 + 0.4)],
      [0, 3, SWAY * 0.6 * Math.sin(t * 0.13 + 4.0)],
      [1, 2, SWAY * 0.6 * Math.sin(t * 0.16 + 5.2)]
    ];
  }

  var NS = 'http://www.w3.org/2000/svg';
  function f(n) { return n.toFixed(3); }

  // ---- one word
  function build(host) {
    var word = (host.textContent || '').replace(/\s+/g, ''), letters = [];
    for (var i = 0; i < word.length; i++) {
      var g = GLYPHS[word.charAt(i).toUpperCase()];
      if (g) letters.push(g);
    }
    if (!letters.length) return null;

    var unit = parseFloat(host.getAttribute('data-unit')) || 16;
    var wide = letters.length * LETTER + (letters.length - 1) * GAP, half = wide / 2;
    // A word wider than RG keeps RG's proportions: the sheet's two widest curves are stretched
    // across it, and the perspective eased, so its ends bend and loom no more than RG's do.
    var fit = Math.min(1, RG_HALF / half);

    // Each point gets four more coordinates from where it sits on the page, so the flat letters
    // lie on a curved sheet. Turning a curved sheet bends what the page sees; a flat one would only tilt.
    function lift(p) {
      var x = p[0] - half, y = p[1] - HIGH / 2, xs = x * fit;
      return [x, y,
        0.75 * Math.cos(1.1 * x + 0.6 * y),
        0.75 * Math.sin(0.9 * y - 0.7 * x + 0.5),
        0.30 * xs * y,
        0.22 * (xs * xs - y * y) - 0.3];
    }

    var lines = [], kept = [];
    letters.forEach(function (strokes, k) {
      strokes.forEach(function (s) {
        var pts = trace(s, k * (LETTER + GAP));
        lines.push(pts.map(lift));
        dotsAlong(pts).forEach(function (dot) {
          for (var i = 0; i < kept.length; i++) {
            var dx = kept[i][0] - dot[0], dy = kept[i][1] - dot[1];
            if (dx * dx + dy * dy < CLEAR * CLEAR) return;
          }
          kept.push(dot);
        });
      });
    });
    var dots = kept.map(function (dot) {      // each a short dash: its two ends
      return [lift([dot[0] - dot[2], dot[1] - dot[3]]), lift([dot[0] + dot[2], dot[1] + dot[3]])];
    });

    var bx = half + 0.7, by = HIGH / 2 + 0.6;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', [-bx, -by, bx * 2, by * 2].join(' '));
    svg.setAttribute('width', bx * 2 * unit);
    svg.setAttribute('height', by * 2 * unit);
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'display:inline-block;vertical-align:middle;overflow:visible;touch-action:manipulation;max-width:100%;height:auto';

    function path(width, opacity) {
      var el = document.createElementNS(NS, 'path');
      el.setAttribute('fill', 'none');
      el.setAttribute('stroke', 'currentColor');
      el.setAttribute('stroke-width', width);
      el.setAttribute('stroke-linecap', 'square');
      el.setAttribute('stroke-linejoin', 'miter');
      if (opacity) el.setAttribute('opacity', opacity);
      svg.appendChild(el);
      return el;
    }
    var paths = BANDS.map(function (b) { return path(b[1], b[2]); });      // farthest first, so nearer strokes lie on top

    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', word);
    host.textContent = '';
    host.appendChild(svg);

    var me = {
      host: host, svg: svg, seen: true,
      push: { x: 0, y: 0, tx: 0, ty: 0 },     // pointer, eased
      draw: function (t, scroll) {
        var spins = spinsAt(t, scroll, me.push), d = [], b, i;
        function seen(p) {
          var q = turn(p, spins), depth = q[2] + 0.5 * q[4], k = 1 / (1 - DEPTH * fit * depth);
          return { x: q[0] * k, y: q[1] * k, d: depth };
        }
        for (b = 0; b < paths.length; b++) d.push('');
        // in front of the page, the strokes themselves
        for (i = 0; i < lines.length; i++) {
          var prev = null, was = -1;
          for (var j = 0; j < lines[i].length; j++) {
            var cur = seen(lines[i][j]);
            if (prev) {
              b = bandOf((prev.d + cur.d) / 2 * fit);      // eased like the perspective, so a wide word isn't all extremes
              if (b < DOTTED) b = -1;
              else d[b] += (b === was ? '' : 'M' + f(prev.x) + ' ' + f(prev.y)) + 'L' + f(cur.x) + ' ' + f(cur.y);
              was = b;
            }
            prev = cur;
          }
        }
        // behind it, their dots
        for (i = 0; i < dots.length; i++) {
          var a = seen(dots[i][0]);
          b = bandOf(a.d * fit);
          if (b >= DOTTED) continue;
          var z = seen(dots[i][1]);
          d[b] += 'M' + f(a.x) + ' ' + f(a.y) + 'L' + f(z.x) + ' ' + f(z.y);
        }
        for (b = 0; b < paths.length; b++) paths[b].setAttribute('d', d[b]);
      },
      // The word as it sits on the page before anything turns it: no depth, no perspective, one solid weight.
      rest: function () {
        var flat = '';
        for (var i = 0; i < lines.length; i++) {
          for (var j = 0; j < lines[i].length; j++) {
            flat += (j ? 'L' : 'M') + f(lines[i][j][0]) + ' ' + f(lines[i][j][1]);
          }
        }
        for (var b = 0; b < paths.length; b++) paths[b].setAttribute('d', b === PLAIN ? flat : '');
      }
    };
    return me;
  }

  var words = [];
  for (var h = 0; h < hosts.length; h++) {
    var w = build(hosts[h]);
    if (w) words.push(w);
  }
  if (!words.length) return;
  function each(fn) { for (var i = 0; i < words.length; i++) fn(words[i]); }

  // ---- what moves them
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) { each(function (w) { w.rest(); }); return; }      // flat and plain

  function clamp(v) { return Math.max(-1, Math.min(1, v)); }

  window.addEventListener('pointermove', function (e) {
    each(function (w) {
      var r = w.svg.getBoundingClientRect();
      w.push.tx = REACH * clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2));
      w.push.ty = REACH * clamp((e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2));
    });
  }, { passive: true });

  // When the pointer leaves the window, or a finger lifts, the words ease back to their own drift.
  function letGo() { each(function (w) { w.push.tx = 0; w.push.ty = 0; }); }
  function lifted(e) { if (e.pointerType === 'touch') letGo(); }
  document.documentElement.addEventListener('pointerleave', letGo);
  window.addEventListener('pointerup', lifted, { passive: true });
  window.addEventListener('pointercancel', lifted, { passive: true });

  function tilted(e) {
    if (e.beta === null || e.gamma === null) return;
    if (!lean.zero) lean.zero = [e.beta, e.gamma];      // however the phone is held first counts as level
    lean.ty = REACH * clamp((e.beta - lean.zero[0]) / 30);
    lean.tx = REACH * clamp((e.gamma - lean.zero[1]) / 30);
  }
  var DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission === 'function') {
    // An iPhone gives its tilt only after a tap says so. The first tap on a word asks; the next follows its link, if it has one.
    var asked = false;
    each(function (w) {
      var link = w.host.closest ? w.host.closest('a') : null;
      (link || w.host).addEventListener('click', function (e) {
        if (asked) return;
        asked = true;
        e.preventDefault();
        DOE.requestPermission().then(function (answer) {
          if (answer === 'granted') window.addEventListener('deviceorientation', tilted);
        }).catch(function () {});
      });
    });
  } else if (DOE) {
    window.addEventListener('deviceorientation', tilted);
  }

  var t0 = null, clock = 0, queued = false;
  function frame(now) {
    queued = false;
    var any = false;
    each(function (w) { if (w.seen) any = true; });
    if (!any || document.hidden) { t0 = null; return; }
    if (t0 === null) t0 = now;
    var dt = Math.min(0.1, (now - t0) / 1000);
    t0 = now;
    clock += dt;
    var ease = 1 - Math.exp(-dt * 4), scroll = window.pageYOffset || 0;
    lean.x += (lean.tx - lean.x) * ease; lean.y += (lean.ty - lean.y) * ease;
    each(function (w) {
      w.push.x += (w.push.tx - w.push.x) * ease; w.push.y += (w.push.ty - w.push.y) * ease;
      if (w.seen) w.draw(clock % (TAU * 10000), scroll);
    });
    wake();
  }
  function wake() { if (!queued) { queued = true; requestAnimationFrame(frame); } }

  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        each(function (w) { if (w.svg === en.target) w.seen = en.isIntersecting; });
      });
      wake();
    });
    each(function (w) { io.observe(w.svg); });
  }
  document.addEventListener('visibilitychange', wake);
  each(function (w) { w.draw(0, 0); });
  wake();
})();
