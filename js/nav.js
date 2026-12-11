// The nav icons, each with one small gesture that suits what it links to:
// the envelope seals its letter, the camera's shutter clicks, the code runs, the pen writes,
// the knight is moved and the king falls, the typewriter feeds its page, the eye blinks, the key turns.
// Every gesture starts and ends on the icon as drawn.
//
// What drives them: how many of the page's videos you have actually watched (kept in this browser only).
// With none watched a gesture comes rarely; each video watched makes them come more often.
// The pointer moves them too, the way it moves the RG in the header: every icon leans toward it,
// harder the nearer it is, and an icon it is close to gestures sooner and quicker.
// Pointing at an icon plays its gesture at once, scrolling sets one off now and then,
// and the eye follows the pointer.
(function () {
  'use strict';

  var list = document.querySelector('nav .nav');
  if (!list || !document.createElementNS || !window.requestAnimationFrame) return;

  var NS = 'http://www.w3.org/2000/svg';
  var PI = Math.PI;

  // ---- small tools
  function make(tag, attrs, parent, before) {
    var el = document.createElementNS(NS, tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.insertBefore(el, before || null);
    return el;
  }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function seg(u, a, b) { return clamp((u - a) / (b - a)); }          // 0 before a, 1 after b
  function smooth(t) { return t * t * (3 - 2 * t); }
  function ramp(u, a, b) { return smooth(seg(u, a, b)); }
  function bump(u, a, b) { var t = seg(u, a, b); return Math.sin(PI * t) * Math.sin(PI * t); }
  function n(v) { return (Math.round(v * 100) / 100).toString(); }
  var uid = 0;
  function clip(svg, shape, attrs) {
    var defs = svg.querySelector('defs') || make('defs', {}, svg, svg.firstChild);
    var c = make('clipPath', { id: 'nv-clip-' + (++uid) }, defs);
    var s = make(shape, attrs, c);
    return { url: 'url(#' + c.id + ')', shape: s };
  }
  function wrap(el, attrs) {
    var g = make('g', attrs, el.parentNode, el);
    g.appendChild(el);
    return g;
  }
  function part(svg, name) { return svg.querySelector('[data-part="' + name + '"]'); }

  // ---- the gestures. Each returns { dur: seconds, draw: function (u) }, u from 0 to 1; draw(0) is the icon at rest.
  var build = {};

  // The letter slides into the envelope, the flap folds down over it and is sealed; then it opens again.
  build.contact = function (svg) {
    var flap = part(svg, 'flap'), letter = part(svg, 'letter'), sheet = part(svg, 'sheet');
    var strokes = flap.parentNode;
    sheet.setAttribute('d', 'M6.5 70V5.5H43.5V70');
    var mouth = clip(svg, 'path', { d: 'M-9-20H59V17H48.5L25 37L1.5 17H-9Z' });      // the letter shows only above the front fold
    wrap(letter, { 'clip-path': mouth.url });
    var behind = clip(svg, 'path', { 'clip-rule': 'evenodd', d: '' });                // the open flap is behind the letter
    var edge = make('path', { d: 'M1.5 17H48.5', opacity: 0 }, strokes);
    var seal = make('circle', { cx: 25, cy: 37, r: 2.4, fill: 'currentColor', stroke: 'none', opacity: 0 }, strokes);
    return {
      dur: 4.6,
      draw: function (u) {
        var down = ramp(u, 0, 0.2) - ramp(u, 0.84, 1);
        var shut = ramp(u, 0.22, 0.42) - ramp(u, 0.68, 0.82);
        var d = 13.5 * down;
        var apex = 17 - (shut < 0.5 ? 15.3 : 20) * Math.cos(PI * shut);
        letter.setAttribute('transform', 'translate(0 ' + n(d) + ')');
        letter.setAttribute('opacity', n(1 - seg(shut, 0.5, 0.85)));
        behind.shape.setAttribute('d', 'M-20-30H70V70H-20ZM5.5 ' + n(4.5 + d) + 'H44.5V70H5.5Z');
        flap.setAttribute('d', 'M1.5 17L25 ' + n(apex) + 'L48.5 17');
        if (shut < 0.5) flap.setAttribute('clip-path', behind.url); else flap.removeAttribute('clip-path');
        edge.setAttribute('opacity', n(seg(shut, 0.5, 0.6)));
        seal.setAttribute('opacity', n(seg(shut, 0.9, 1)));
      }
    };
  };

  // The shutter's blades close across the lens and open again, and the flash fires.
  build.insta = function (svg) {
    var cx = 24.7, cy = 26, OPEN = 8.6, SHUT = 0.7;
    var lens = clip(svg, 'ellipse', { cx: cx, cy: cy, rx: 7.2, ry: 6.5 });
    var blades = make('path', { fill: 'none', stroke: 'currentColor', 'stroke-width': 0.9, 'clip-path': lens.url }, svg);
    var flash = make('circle', { cx: 36.6, cy: 12.6, r: 1.7, fill: 'currentColor', opacity: 0 }, svg);
    return {
      dur: 1.8,
      draw: function (u) {
        var shut = ramp(u, 0, 0.2) - ramp(u, 0.36, 0.9);
        var a = OPEN + (SHUT - OPEN) * shut, turn = shut * 0.9, d = '';
        for (var i = 0; i < 6 && shut > 0.001; i++) {
          var p = turn + i * PI / 3, q = p + PI / 3;
          var x0 = cx + a * Math.cos(p), y0 = cy + a * Math.sin(p);
          var dx = Math.cos(q) * a - Math.cos(p) * a, dy = Math.sin(q) * a - Math.sin(p) * a;
          var len = Math.sqrt(dx * dx + dy * dy) || 1;
          d += 'M' + n(x0) + ' ' + n(y0) + 'L' + n(x0 + dx / len * 18) + ' ' + n(y0 + dy / len * 18);
        }
        blades.setAttribute('d', d);
        flash.setAttribute('opacity', n(bump(u, 0.12, 0.5)));
      }
    };
  };

  // The code runs: a marker steps down the gutter line by line, and goes round a loop once on the way.
  build.github = function (svg) {
    var edges = [10.5, 14.5, 19.5, 23.5, 27.5, 32.5, 36.5, 40.5, 45.5];
    var order = [0, 1, 2, 3, 4, 5, 2, 3, 4, 5, 6, 7];
    var rows = [], marks = [], rest = [];
    for (var i = 0; i < 8; i++) {
      rows[i] = svg.querySelector('[data-row="' + i + '"]');
      rest[i] = parseFloat(rows[i].getAttribute('fill-opacity')) || 0;
      marks[i] = make('rect', { x: 0.5, y: edges[i], width: 4, height: edges[i + 1] - edges[i],
        fill: 'currentColor', stroke: 'none', opacity: 0 }, rows[i].parentNode);
    }
    return {
      dur: 3.8,
      draw: function (u) {
        var at = u * (order.length + 2.5);
        for (var r = 0; r < 8; r++) {
          var glow = 0, here = 0;
          for (var k = 0; k < order.length; k++) {
            if (order[k] !== r) continue;
            var x = at - k;
            if (x >= 0 && x < 1) { glow = 1; here = 1; }
            else if (x >= 1) glow = Math.max(glow, 1 - (x - 1) / 1.5);
          }
          rows[r].setAttribute('fill-opacity', n(rest[r] + (0.9 - rest[r]) * Math.max(0, glow)));
          marks[r].setAttribute('opacity', here ? 0.9 : 0);
        }
      }
    };
  };

  // The pen writes a line of loops above itself, its foot staying put, and the ink dries away.
  build.essays = function (svg) {
    var HINGE = 92, TIP = 1.2;
    var whole = svg.querySelector('path');
    var foot = whole.cloneNode(true);
    svg.appendChild(foot);
    var upper = clip(svg, 'rect', { x: -60, y: -60, width: 170, height: 60 + HINGE });
    var lower = clip(svg, 'rect', { x: -60, y: HINGE, width: 170, height: 80 });
    wrap(whole, { 'clip-path': upper.url });
    wrap(foot, { 'clip-path': lower.url });
    var ink = make('path', { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.1,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    function line(s) { return [15 + 20 * s - 2.2 * Math.sin(6 * PI * s), -3 - 2.4 * Math.cos(6 * PI * s)]; }
    var from = line(0), to = line(1);
    return {
      dur: 3.6,
      draw: function (u) {
        var s = ramp(u, 0.16, 0.7), tx, ty;
        if (u < 0.16) { var a = ramp(u, 0, 0.16); tx = 25 + (from[0] - 25) * a; ty = TIP + (from[1] - TIP) * a; }
        else if (u < 0.7) { var p = line(s); tx = p[0]; ty = p[1]; }
        else { var b = ramp(u, 0.7, 1); tx = to[0] + (25 - to[0]) * b; ty = to[1] + (TIP - to[1]) * b; }
        // lean and stretch everything above the hinge so the tip lands on (tx, ty)
        var sy = (HINGE - ty) / (HINGE - TIP), k = (tx - 25) / (HINGE - TIP);
        whole.setAttribute('transform', 'matrix(1 0 ' + n(-k) + ' ' + (Math.round(sy * 1000) / 1000) + ' ' + n(k * HINGE) + ' ' + n(HINGE * (1 - sy)) + ')');
        var d = '';
        if (u >= 0.16 && u < 0.999) {
          for (var i = 0; i <= 60; i++) {
            var q = line(s * i / 60);
            d += (i ? 'L' : 'M') + n(q[0]) + ' ' + n(q[1]);
          }
        }
        ink.setAttribute('d', d);
        ink.setAttribute('opacity', n(1 - seg(u, 0.72, 0.97)));
      }
    };
  };

  // The knight is picked up and set back down: checkmate. The king falls over, lies there, and the board is reset.
  build.chess = function (svg) {
    var king = part(svg, 'king'), knight = part(svg, 'knight');
    return {
      dur: 6,
      draw: function (u) {
        var lift = ramp(u, 0, 0.1) - Math.pow(seg(u, 0.2, 0.27), 2);
        var tap = bump(u, 0.27, 0.33);
        var moved = ramp(u, 0.08, 0.2) - ramp(u, 0.84, 1);       // it comes down a little to the right, clear of where the king will lie
        knight.setAttribute('transform', 'translate(' + n(8 * moved) + ' ' + n(-7 * lift + 0.6 * tap) + ') rotate(' + n(-7 * lift) + ' 38 47)');
        var wobble = bump(u, 0.3, 0.38) * 4;
        var fall = Math.pow(seg(u, 0.38, 0.5), 2) - 0.07 * bump(u, 0.5, 0.58) - ramp(u, 0.82, 1);
        king.setAttribute('transform', 'translate(' + n(32 * fall) + ' 0) rotate(' + n(wobble * (1 - fall) - 90 * fall) + ' 1 47.3)');
      }
    };
  };

  // Four lines are typed; after each the page feeds up a line. Then the page is pulled out and a fresh one rolls in.
  build.blog = function (svg) {
    var carriage = part(svg, 'carriage'), paper = part(svg, 'paper'), sheet = part(svg, 'sheet');
    var keys = svg.querySelectorAll('[data-part="key"]');
    var LINES = 4, FEED = 2;
    sheet.setAttribute('d', 'M13.5 80V6.5H36.5Q37.5 6.5 37.5 7.5V9.5H18.5L17.5 6.5M36.5 9.5V80M11.5 80V13.5H13.5');
    var above = clip(svg, 'rect', { x: -30, y: -40, width: 110, height: 67.5 });   // the page shows only above the roller
    wrap(paper, { 'clip-path': above.url });
    var typed = [];
    for (var i = 0; i < LINES; i++) typed[i] = make('path', { 'stroke-opacity': 0.5, d: '' }, paper);
    return {
      dur: 12,
      draw: function (u) {
        var at = seg(u, 0, 0.8) * LINES, line = Math.min(LINES - 1, Math.floor(at)), part = at - line;
        if (u >= 0.8) { line = LINES - 1; part = 1; }
        var across = seg(part, 0, 0.78), fed = ramp(part, 0.8, 1);
        var up = (line + fed) * FEED, fade = 1;
        if (u >= 0.8 && u < 0.9) { var out = Math.pow(seg(u, 0.8, 0.9), 2); up += 24 * out; fade = 1 - out; }
        if (u >= 0.9) { up = -21 * (1 - ramp(u, 0.9, 1)); }
        for (var i = 0; i < LINES; i++) {
          var w = u >= 0.9 || u === 0 ? 0 : i < line ? 1 : i === line ? across : 0;
          typed[i].setAttribute('d', w ? 'M16 ' + (22.5 + FEED * i) + 'h' + n(18 * w) : '');
        }
        paper.setAttribute('transform', 'translate(0 ' + n(-up) + ')');
        paper.setAttribute('opacity', n(fade));
        carriage.setAttribute('transform', 'translate(' + n(u < 0.8 ? -1.5 * across * (1 - fed) : 0) + ' 0)');
        var typing = u > 0 && u < 0.8 && part < 0.78;
        var struck = typing ? (Math.floor(u * 12 * 9) * 7) % keys.length : -1;
        for (var k = 0; k < keys.length; k++) {
          keys[k].setAttribute('fill-opacity', k === struck ? 0.95 : 0.3);
          keys[k].setAttribute('transform', k === struck ? 'translate(0 0.5)' : '');
        }
      }
    };
  };

  // The eye blinks twice. (It also follows the pointer; see below.)
  build.photoblog = function (svg) {
    var eye = part(svg, 'eye'), iris = part(svg, 'iris');
    var look = { x: 0, y: 0, tx: 0, ty: 0 };
    return {
      dur: 1.7,
      look: look,
      draw: function (u) {
        var open = 1 - 0.86 * Math.max(bump(u, 0.05, 0.4), bump(u, 0.5, 0.9));
        eye.setAttribute('transform', 'translate(0 22) scale(1 ' + n(open) + ') translate(0 -22)');   // the upper lid comes down to the lower
        iris.setAttribute('transform', 'translate(' + n(look.x) + ' ' + n(look.y) + ')');
      }
    };
  };

  // The key is pushed in, turned, turned back and drawn out.
  build.old = function (svg) {
    var key = part(svg, 'key');
    return {
      dur: 2.6,
      draw: function (u) {
        var into = ramp(u, 0, 0.14) - ramp(u, 0.86, 1);
        var angle = (ramp(u, 0.16, 0.42) - ramp(u, 0.6, 0.84)) * 1.26;
        key.setAttribute('transform', 'translate(' + n(2 * into) + ' 10) scale(1 ' + n(Math.cos(angle)) + ') translate(0 -10)');
      }
    };
  };

  // ---- how many videos have been watched: a video counts once it has played for ten seconds
  var KEY = 'rg-watched', NEED = 10;
  var watched = [];
  try { watched = JSON.parse(window.localStorage.getItem(KEY)) || []; } catch (e) { watched = []; }
  if (!Array.isArray(watched)) watched = [];
  var pretend = /[?&]watched=(\d+)/.exec(window.location.search);     // ?watched=6 shows how the page is after six

  function count() { return pretend ? parseInt(pretend[1], 10) : watched.length; }
  function level() { return 1 - Math.exp(-count() / 4); }             // 0 with none watched, nearing 1 with many
  function gap() { return (36 - 28 * level()) * (0.5 + Math.random()); }   // seconds between one icon's gestures

  var players = [];
  [].forEach.call(document.querySelectorAll('iframe'), function (frame) {
    var src = frame.getAttribute('src') || '';
    var yt = /youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/.exec(src), vm = /player\.vimeo\.com\/video\/(\d+)/.exec(src);
    if (!yt && !vm) return;
    var p = { frame: frame, id: yt ? 'yt:' + yt[1] : 'vm:' + vm[1], kind: yt ? 'yt' : 'vm', since: null, played: 0, heard: false };
    players.push(p);
    function hello() {
      if (p.heard || !frame.contentWindow) return;
      try {
        if (p.kind === 'yt') {
          frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: p.id, channel: 'widget' }), '*');
        } else {
          ['play', 'pause', 'ended'].forEach(function (name) {
            frame.contentWindow.postMessage(JSON.stringify({ method: 'addEventListener', value: name }), 'https://player.vimeo.com');
          });
        }
      } catch (e) {}
    }
    frame.addEventListener('load', hello);
    var tries = 0, again = setInterval(function () { hello(); if (p.heard || ++tries > 40) clearInterval(again); }, 750);
  });

  function playing(p, on) {
    var now = Date.now();
    if (p.since !== null) { p.played += (now - p.since) / 1000; p.since = null; }
    if (on) p.since = now;
  }
  window.addEventListener('message', function (e) {
    if (!/^https:\/\/(www\.youtube(-nocookie)?\.com|player\.vimeo\.com)$/.test(e.origin)) return;
    var p = null, data = e.data;
    for (var i = 0; i < players.length; i++) if (players[i].frame.contentWindow === e.source) p = players[i];
    if (!p) return;
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch (err) { return; } }
    if (!data) return;
    if (p.kind === 'yt') {
      if (!p.heard) {       // it answered: ask to be told each time it starts or stops
        try { p.frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'], id: p.id, channel: 'widget' }), '*'); } catch (err) {}
      }
      p.heard = true;
      if (data.event === 'onStateChange' && typeof data.info === 'number') playing(p, data.info === 1);
      else if (data.info && typeof data.info.playerState === 'number') playing(p, data.info.playerState === 1);
    } else if (data.event === 'ready') {
      p.heard = false;      // ask again now that it can answer
    } else if (data.event === 'play') { p.heard = true; playing(p, true); }
    else if (data.event === 'pause' || data.event === 'ended') { p.heard = true; playing(p, false); }
  });
  setInterval(function () {
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      var total = p.played + (p.since !== null ? (Date.now() - p.since) / 1000 : 0);
      if (total >= NEED && watched.indexOf(p.id) < 0) {
        watched.push(p.id);
        try { window.localStorage.setItem(KEY, JSON.stringify(watched)); } catch (e) {}
        hurry();
      }
    }
  }, 1000);

  // ---- running them
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var icons = [], eye = null;
  [].forEach.call(list.querySelectorAll('svg[data-icon]'), function (svg) {
    var name = svg.getAttribute('data-icon');
    if (!build[name]) return;
    var g = build[name](svg);
    g.name = name; g.svg = svg; g.t = null; g.next = 0;
    g.near = 0; g.lx = 0; g.ly = 0; g.tx = 0; g.ty = 0;      // how close the pointer is, and the lean it causes
    svg.style.transformOrigin = '50% 100%';
    g.draw(0);
    icons.push(g);
    if (name === 'photoblog') eye = g;
    var link = svg.closest ? svg.closest('a') : svg.parentNode;
    link.addEventListener('mouseenter', function () { play(g); });
    link.addEventListener('focus', function () { play(g); });
  });
  if (!icons.length) return;

  var clock = 0, last = null, queued = false, timer = null;
  function time() { return (window.performance && performance.now ? performance.now() : Date.now()) / 1000; }
  function schedule(g, first) {
    var wait = gap() * (1 - 0.85 * g.near);                  // right under the pointer it hardly waits at all
    g.next = time() + (first ? 1.5 + Math.random() * wait : 0.6 + wait);
  }
  icons.forEach(function (g) { schedule(g, true); });

  function inView(g) {
    var r = g.svg.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }
  function play(g) {
    if (g.t !== null) return;
    g.t = 0;
    wake();
  }
  function hurry() {      // a video was just counted: bring every wait forward to the new pace
    icons.forEach(function (g) { g.next = Math.min(g.next, time() + gap()); });
    wake();
  }

  function frame(now) {
    queued = false;
    if (document.hidden) { last = null; return; }
    if (last === null) last = now;
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock = time();
    var busy = false, soonest = Infinity;
    if (eye) {
      var l = eye.look, ease = 1 - Math.exp(-dt * 6);
      l.x += (l.tx - l.x) * ease; l.y += (l.ty - l.y) * ease;
      if (Math.abs(l.tx - l.x) + Math.abs(l.ty - l.y) > 0.01) { busy = true; if (eye.t === null) eye.draw(0); }
    }
    var lean = 1 - Math.exp(-dt * 5);
    for (var i = 0; i < icons.length; i++) {
      var g = icons[i];
      g.lx += (g.tx - g.lx) * lean; g.ly += (g.ty - g.ly) * lean;
      var moved = Math.abs(g.tx - g.lx) + Math.abs(g.ty - g.ly) > 0.002;
      if (moved || g.leaning) {
        var size = Math.sqrt(g.lx * g.lx + g.ly * g.ly);
        g.leaning = moved;
        g.svg.style.transform = size < 0.003 ? '' :
          'translate(' + n(REACH * g.lx) + 'px,' + n(REACH * g.ly) + 'px) rotate(' + n(TILT * g.lx) + 'deg) scale(' + (1 + SWELL * size).toFixed(3) + ')';
        if (moved) busy = true;
      }
      if (g.t === null && clock >= g.next) {
        if (inView(g)) g.t = 0;
        schedule(g);
      }
      if (g.t !== null) {
        g.t += dt / g.dur * (1 + 0.6 * g.near);
        if (g.t >= 1) { g.t = null; g.draw(0); schedule(g); }
        else { g.draw(g.t); busy = true; }
      }
      if (g.t === null) soonest = Math.min(soonest, g.next);
    }
    if (busy) { wake(); return; }
    // nothing is moving: sleep until the next gesture is due
    last = null;
    clearTimeout(timer);
    timer = setTimeout(wake, Math.max(0, soonest - clock) * 1000 + 20);
  }
  function wake() {
    clearTimeout(timer);
    if (!queued) { queued = true; requestAnimationFrame(frame); }
  }

  // scrolling a fair way sets off one icon that is in view and at rest
  var lastY = window.pageYOffset || 0, travelled = 0;
  window.addEventListener('scroll', function () {
    var y = window.pageYOffset || 0;
    travelled += Math.abs(y - lastY);
    lastY = y;
    if (travelled < 600) return;
    travelled = 0;
    var idle = icons.filter(function (g) { return g.t === null && inView(g); });
    if (idle.length) play(idle[Math.floor(Math.random() * idle.length)]);
  }, { passive: true });

  // the pointer: each icon leans toward it, more the nearer it is
  var RANGE = 280, REACH = 5, TILT = 11, SWELL = 0.07;       // px it is felt from; px, degrees and growth at the closest
  function point(x, y) {
    for (var i = 0; i < icons.length; i++) {
      var g = icons[i];
      if (x === null) { g.near = g.tx = g.ty = 0; if (g.look) g.look.tx = g.look.ty = 0; continue; }
      var r = g.svg.getBoundingClientRect();
      var dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
      var far = Math.sqrt(dx * dx + dy * dy) || 1;
      var was = g.near;
      g.near = Math.pow(clamp(1 - far / RANGE), 2);
      var pull = g.near * Math.min(1, far / 24);              // no direction to lean in when it is dead centre
      g.tx = pull * dx / far; g.ty = pull * dy / far;
      // coming close brings the next gesture forward
      if (g.near > was && g.t === null) g.next = Math.min(g.next, time() + 0.4 + gap() * (1 - 0.85 * g.near) * Math.random());
    }
    wake();
  }
  window.addEventListener('pointermove', function (e) { point(e.clientX, e.clientY); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { point(null); });
  // over an embedded video the page is told nothing more about the pointer, so let go there too
  document.addEventListener('pointerover', function (e) { if (e.target && e.target.tagName === 'IFRAME') point(null); });
  window.addEventListener('blur', function () { point(null); });

  if (eye) {
    window.addEventListener('pointermove', function (e) {
      var r = eye.svg.getBoundingClientRect();
      var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      var far = Math.sqrt(dx * dx + dy * dy) || 1, reach = Math.min(1, far / 250);
      eye.look.tx = 2.2 * reach * dx / far;
      eye.look.ty = 1 * reach * dy / far;
      if (!queued && eye.t === null) { clearTimeout(timer); last = null; wake(); }
    }, { passive: true });
  }

  document.addEventListener('visibilitychange', function () {
    // back from another tab: spread the gestures out again instead of playing everything that came due
    if (!document.hidden) icons.forEach(function (g) { if (g.t === null) schedule(g, true); });
    wake();
  });
  wake();
})();
