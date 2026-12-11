// The "RG" in the header, drawn as two glyphs of straight lines and arcs on a small grid,
// lifted onto a curved sheet in six dimensions, turned there, and projected back to the page.
// It always reads RG. Time, the pointer, the page's scroll and a phone's tilt all turn it.
(function () {
  'use strict';

  var host = document.querySelector('.header-img');
  if (!host || !document.createElementNS) return;

  var DIM = 6;            // x, y and four more
  var UNIT = 16;          // CSS pixels to one grid step
  var SWAY = 0.3;         // how far, in radians, x and y lean into each extra axis over time
  var REACH = 0.38;       // the most a pointer, or a phone's tilt, adds
  var DEPTH = 0.13;       // perspective
  var TAU = Math.PI * 2;

  // ---- the letters: ['L', x1, y1, x2, y2] or ['A', cx, cy, r, from, to] in degrees, y down
  var R = [
    ['L', 0, 0, 0, 3],
    ['L', 0, 0, 1, 0],
    ['A', 1, 1, 1, -90, 90],
    ['L', 1, 2, 0, 2],
    ['L', 1, 2, 2, 3]
  ];
  var G = [
    ['A', 1, 1, 1, -45, -180],
    ['L', 0, 1, 0, 2],
    ['A', 1, 2, 1, 180, 0],
    ['L', 2, 2, 1, 2]
  ];
  var GAP = 1.2, WIDE = 2 + GAP + 2, HIGH = 3;

  function trace(stroke, dx) {
    var pts = [], i, n;
    if (stroke[0] === 'L') {
      n = 8;
      for (i = 0; i <= n; i++) {
        pts.push([stroke[1] + (stroke[3] - stroke[1]) * i / n + dx,
                  stroke[2] + (stroke[4] - stroke[2]) * i / n]);
      }
    } else {
      n = Math.max(8, Math.round(Math.abs(stroke[5] - stroke[4]) / 9));
      for (i = 0; i <= n; i++) {
        var a = (stroke[4] + (stroke[5] - stroke[4]) * i / n) * Math.PI / 180;
        pts.push([stroke[1] + stroke[3] * Math.cos(a) + dx, stroke[2] + stroke[3] * Math.sin(a)]);
      }
    }
    return pts;
  }

  // Each point gets four more coordinates from where it sits on the page, so the flat letters
  // lie on a curved sheet. Turning a curved sheet bends what the page sees; a flat one would only tilt.
  function lift(p) {
    var x = p[0] - WIDE / 2, y = p[1] - HIGH / 2;
    return [x, y,
      0.75 * Math.cos(1.1 * x + 0.6 * y),
      0.75 * Math.sin(0.9 * y - 0.7 * x + 0.5),
      0.30 * x * y,
      0.22 * (x * x - y * y) - 0.3];
  }

  var lines = [];
  R.forEach(function (s) { lines.push(trace(s, 0).map(lift)); });
  G.forEach(function (s) { lines.push(trace(s, 2 + GAP).map(lift)); });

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

  var push = { x: 0, y: 0, tx: 0, ty: 0 };     // pointer, eased
  var lean = { x: 0, y: 0, tx: 0, ty: 0, zero: null };   // tilt, eased

  function spinsAt(t, scroll) {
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

  // ---- the drawing
  var NS = 'http://www.w3.org/2000/svg';
  var bx = WIDE / 2 + 0.7, by = HIGH / 2 + 0.6;
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', [-bx, -by, bx * 2, by * 2].join(' '));
  svg.setAttribute('width', bx * 2 * UNIT);
  svg.setAttribute('height', by * 2 * UNIT);
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'display:inline-block;vertical-align:middle;overflow:visible;touch-action:manipulation';

  function path(width, dash, opacity) {
    var el = document.createElementNS(NS, 'path');
    el.setAttribute('fill', 'none');
    el.setAttribute('stroke', 'currentColor');
    el.setAttribute('stroke-width', width);
    el.setAttribute('stroke-linecap', 'square');
    el.setAttribute('stroke-linejoin', 'miter');
    if (dash) el.setAttribute('stroke-dasharray', dash);
    if (opacity) el.setAttribute('opacity', opacity);
    svg.appendChild(el);
    return el;
  }
  var far = path(0.09, '0.02 0.2', 0.75);     // behind the page: dotted and thin
  var near = path(0.17);                      // in front of it: solid

  host.setAttribute('role', 'img');
  host.setAttribute('aria-label', 'RG');
  host.textContent = '';
  host.appendChild(svg);

  function f(n) { return n.toFixed(3); }

  function draw(t, scroll) {
    var spins = spinsAt(t, scroll), dn = '', df = '';
    for (var i = 0; i < lines.length; i++) {
      var prev = null, was = 0;
      for (var j = 0; j < lines[i].length; j++) {
        var q = turn(lines[i][j], spins);
        var depth = q[2] + 0.5 * q[4];
        var k = 1 / (1 - DEPTH * depth);
        var cur = { x: q[0] * k, y: q[1] * k, d: depth };
        if (prev) {
          var side = (prev.d + cur.d) / 2 >= 0 ? 1 : -1;
          var seg = (side === was ? '' : 'M' + f(prev.x) + ' ' + f(prev.y)) + 'L' + f(cur.x) + ' ' + f(cur.y);
          if (side > 0) dn += seg; else df += seg;
          was = side;
        }
        prev = cur;
      }
    }
    near.setAttribute('d', dn);
    far.setAttribute('d', df);
  }

  // ---- what moves it
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) { draw(0, 0); return; }      // flat and plain: every angle is zero at the start

  function clamp(v) { return Math.max(-1, Math.min(1, v)); }

  window.addEventListener('pointermove', function (e) {
    var r = svg.getBoundingClientRect();
    push.tx = REACH * clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2));
    push.ty = REACH * clamp((e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2));
  }, { passive: true });

  function tilted(e) {
    if (e.beta === null || e.gamma === null) return;
    if (!lean.zero) lean.zero = [e.beta, e.gamma];      // however the phone is held first counts as level
    lean.ty = REACH * clamp((e.beta - lean.zero[0]) / 30);
    lean.tx = REACH * clamp((e.gamma - lean.zero[1]) / 30);
  }
  var DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission === 'function') {
    // An iPhone gives its tilt only after a tap says so. The first tap on the letters asks; the next follows the link.
    var link = host.closest ? host.closest('a') : null;
    var asked = false;
    (link || host).addEventListener('click', function (e) {
      if (asked) return;
      asked = true;
      e.preventDefault();
      DOE.requestPermission().then(function (answer) {
        if (answer === 'granted') window.addEventListener('deviceorientation', tilted);
      }).catch(function () {});
    });
  } else if (DOE) {
    window.addEventListener('deviceorientation', tilted);
  }

  var seen = true, t0 = null, clock = 0, queued = false;
  function frame(now) {
    queued = false;
    if (!seen || document.hidden) { t0 = null; return; }
    if (t0 === null) t0 = now;
    var dt = Math.min(0.1, (now - t0) / 1000);
    t0 = now;
    clock += dt;
    var ease = 1 - Math.exp(-dt * 4);
    push.x += (push.tx - push.x) * ease; push.y += (push.ty - push.y) * ease;
    lean.x += (lean.tx - lean.x) * ease; lean.y += (lean.ty - lean.y) * ease;
    draw(clock % (TAU * 10000), window.pageYOffset || 0);
    wake();
  }
  function wake() { if (!queued) { queued = true; requestAnimationFrame(frame); } }

  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      seen = entries[entries.length - 1].isIntersecting;
      if (seen) wake();
    }).observe(svg);
  }
  document.addEventListener('visibilitychange', wake);
  draw(0, 0);
  wake();
})();
