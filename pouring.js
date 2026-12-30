/* Drift — The Pouring
   New Year's Eve, a little before midnight, and the household is pouring lead (or tin) to see what the coming year
   holds. Melt a nugget in an old iron spoon over the candle, tip it into a bowl of cold water, where it freezes in a
   hiss into a lump, a spray of branches or a long drip, depending on how hot it was and how slowly you poured. Then
   hold the piece up between the candle and the wall and turn it in your fingers until its shadow looks like
   something: a ship, a heart, a pig. The page compares the shadow with each traditional sign, so a reading is only
   as convincing as the shadow really is. The day's number picks the house, the year, the metal, the candle and the
   guests, each of whom has something they hope the year will bring. */
(function () {
  'use strict';

  /* ---------- the day's number ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), 1 | t);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seedFor(d) {
    var s = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    var h = s ^ 0x2f6a91c3;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x9e37) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function pick(R, a) { return a[Math.floor(R() * a.length)]; }
  function shuffle(R, a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- the signs ---------- */
  // Each sign is a list of primitives applied in order: '+' adds to the shape, '-' cuts out of it.
  // c: circle [x,y,r]; e: ellipse [x,y,rx,ry]; p: polygon [[x,y]...]; r: rectangle [x0,y0,x1,y1]. y points down.
  function starPts(n, ro, ri) {
    var p = [];
    for (var i = 0; i < n * 2; i++) {
      var a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? ri : ro;
      p.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return p;
  }
  var SIGNS = [
    { id: 'heart', name: 'a heart', short: 'Heart', means: 'love, and soon', kind: 'love',
      prims: [['+', 'c', [-0.36, -0.22, 0.42]], ['+', 'c', [0.36, -0.22, 0.42]], ['+', 'p', [[-0.76, -0.08], [0.76, -0.08], [0, 0.86]]]] },
    { id: 'ring', name: 'a ring', short: 'Ring', means: 'a betrothal before the year is out', kind: 'love',
      prims: [['+', 'c', [0, 0.08, 0.72]], ['-', 'c', [0, 0.08, 0.46]], ['+', 'e', [0, -0.68, 0.22, 0.16]]] },
    { id: 'bell', name: 'a bell', short: 'Bell', means: 'a wedding, or good news rung out', kind: 'love',
      prims: [['+', 'c', [0, -0.36, 0.36]], ['+', 'p', [[-0.36, -0.36], [0.36, -0.36], [0.5, 0.36], [0.74, 0.56], [-0.74, 0.56], [-0.5, 0.36]]], ['+', 'c', [0, 0.7, 0.13]]] },
    { id: 'ship', name: 'a ship', short: 'Ship', means: 'a journey over water', kind: 'away',
      prims: [['+', 'p', [[-0.98, 0.26], [0.98, 0.26], [0.66, 0.62], [-0.66, 0.62]]], ['+', 'r', [-0.05, -0.9, 0.05, 0.26]], ['+', 'p', [[0.09, -0.84], [0.09, 0.18], [0.74, 0.18]]], ['+', 'p', [[-0.09, -0.6], [-0.09, 0.18], [-0.58, 0.18]]]] },
    { id: 'bird', name: 'a bird', short: 'Bird', means: 'a letter from far away', kind: 'away',
      prims: [['+', 'e', [0, 0.12, 0.36, 0.16]], ['+', 'p', [[-0.12, 0.06], [-0.98, -0.56], [-0.5, 0.18]]], ['+', 'p', [[0.12, 0.06], [0.98, -0.56], [0.5, 0.18]]], ['+', 'c', [0, -0.08, 0.15]], ['+', 'p', [[-0.14, 0.24], [0.14, 0.24], [0, 0.62]]]] },
    { id: 'key', name: 'a key', short: 'Key', means: 'a new place, a new post, a door opening', kind: 'work',
      prims: [['+', 'c', [-0.6, 0, 0.36]], ['-', 'c', [-0.6, 0, 0.15]], ['+', 'r', [-0.3, -0.08, 0.9, 0.08]], ['+', 'r', [0.52, 0.08, 0.64, 0.34]], ['+', 'r', [0.76, 0.08, 0.88, 0.28]]] },
    { id: 'house', name: 'a house', short: 'House', means: 'a home of your own', kind: 'work',
      prims: [['+', 'p', [[0, -0.9], [0.86, -0.08], [-0.86, -0.08]]], ['+', 'r', [-0.62, -0.1, 0.62, 0.78]], ['+', 'r', [0.36, -0.74, 0.54, -0.3]], ['-', 'r', [-0.14, 0.32, 0.14, 0.8]]] },
    { id: 'pig', name: 'a pig', short: 'Pig', means: 'luck, and plenty to eat', kind: 'money',
      prims: [['+', 'e', [-0.1, 0.06, 0.68, 0.44]], ['+', 'c', [0.56, -0.06, 0.3]], ['+', 'e', [0.88, 0.0, 0.11, 0.14]], ['+', 'r', [-0.56, 0.3, -0.38, 0.72]], ['+', 'r', [0.16, 0.3, 0.34, 0.72]], ['+', 'p', [[0.44, -0.3], [0.58, -0.62], [0.7, -0.28]]], ['+', 'c', [-0.82, -0.12, 0.08]]] },
    { id: 'fish', name: 'a fish', short: 'Fish', means: 'money coming in', kind: 'money',
      prims: [['+', 'e', [-0.14, 0, 0.66, 0.36]], ['+', 'p', [[0.38, 0], [0.98, -0.44], [0.9, 0], [0.98, 0.44]]]] },
    { id: 'purse', name: 'a money bag', short: 'Purse', means: 'a full purse', kind: 'money',
      prims: [['+', 'c', [0, 0.28, 0.6]], ['+', 'p', [[-0.2, -0.24], [0.2, -0.24], [0.44, -0.72], [-0.44, -0.72]]], ['+', 'r', [-0.24, -0.3, 0.24, -0.18]]] },
    { id: 'horseshoe', name: 'a horseshoe', short: 'Horseshoe', means: 'luck that stays with you', kind: 'luck',
      prims: [['+', 'c', [0, -0.1, 0.72]], ['-', 'c', [0, -0.1, 0.4]], ['-', 'r', [-1, -0.1, 1, 1]], ['+', 'r', [-0.72, -0.1, -0.42, 0.74]], ['+', 'r', [0.42, -0.1, 0.72, 0.74]]] },
    { id: 'star', name: 'a star', short: 'Star', means: 'good fortune all year', kind: 'luck',
      prims: [['+', 'p', starPts(5, 0.98, 0.4)]] },
    { id: 'tree', name: 'a fir tree', short: 'Tree', means: 'good health and a long life', kind: 'health',
      prims: [['+', 'p', [[0, -0.96], [0.44, -0.36], [-0.44, -0.36]]], ['+', 'p', [[0, -0.62], [0.66, 0.14], [-0.66, 0.14]]], ['+', 'p', [[0, -0.22], [0.86, 0.6], [-0.86, 0.6]]], ['+', 'r', [-0.12, 0.6, 0.12, 0.96]]] }
  ];

  function inPoly(x, y, P) {
    var c = false;
    for (var i = 0, j = P.length - 1; i < P.length; j = i++) {
      var xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function inPrim(t, a, x, y) {
    if (t === 'c') { var dx = x - a[0], dy = y - a[1]; return dx * dx + dy * dy <= a[2] * a[2]; }
    if (t === 'e') { var ex = (x - a[0]) / a[2], ey = (y - a[1]) / a[3]; return ex * ex + ey * ey <= 1; }
    if (t === 'r') return x >= a[0] && x <= a[2] && y >= a[1] && y <= a[3];
    return inPoly(x, y, a);
  }
  function inSign(sg, x, y) {
    var v = false;
    for (var i = 0; i < sg.prims.length; i++) {
      var p = sg.prims[i];
      if (p[0] === '+') { if (!v && inPrim(p[1], p[2], x, y)) v = true; }
      else if (v && inPrim(p[1], p[2], x, y)) v = false;
    }
    return v;
  }

  /* ---------- normalised silhouettes ---------- */
  // Both the shadow and each sign are reduced to a GN x GN grid centred on their centroid and scaled by the square root of
  // their area, so the comparison does not care how big the shadow is or where it falls on the wall.
  var GN = 40, SPAN = 2.5;
  function normGrid(test, x0, y0, x1, y1) {
    var CN = 64, sx = 0, sy = 0, n = 0, dx = (x1 - x0) / CN, dy = (y1 - y0) / CN;
    for (var j = 0; j < CN; j++) for (var i = 0; i < CN; i++) {
      var x = x0 + (i + 0.5) * dx, y = y0 + (j + 0.5) * dy;
      if (test(x, y)) { sx += x; sy += y; n++; }
    }
    var area = n * dx * dy;
    if (!n) return { grid: new Uint8Array(GN * GN), cx: 0, cy: 0, area: 0, count: 0 };
    var cx = sx / n, cy = sy / n, L = SPAN * Math.sqrt(area), g = new Uint8Array(GN * GN), cnt = 0;
    for (var b = 0; b < GN; b++) for (var a = 0; a < GN; a++) {
      var px = cx + ((a + 0.5) / GN - 0.5) * L, py = cy + ((b + 0.5) / GN - 0.5) * L;
      if (test(px, py)) { g[b * GN + a] = 1; cnt++; }
    }
    return { grid: g, cx: cx, cy: cy, area: area, count: cnt };
  }
  SIGNS.forEach(function (sg) {
    var r = normGrid(function (x, y) { return inSign(sg, x, y); }, -1.05, -1.05, 1.05, 1.05);
    sg.grid = r.grid; sg.cx = r.cx; sg.cy = r.cy; sg.area = r.area; sg.count = r.count;
  });
  function iou(a, b) {
    var i = 0, u = 0;
    for (var k = 0; k < a.length; k++) { var x = a[k], y = b[k]; if (x | y) { u++; if (x & y) i++; } }
    return u ? i / u : 0;
  }
  // How a raw overlap is turned into the likeness the table sees. A plain lump overlaps a heart far better than it
  // overlaps a key, so each sign is measured against what chance gives: the first number is the overlap a random
  // piece held any old way usually manages, the second what a good piece turned just right can reach. These were
  // found by pouring a few thousand pieces in advance and turning each of them hundreds of ways.
  var CAL = [[0.554, 0.819], [0.215, 0.289], [0.53, 0.78], [0.444, 0.641], [0.34, 0.526], [0.23, 0.402], [0.528, 0.757],
    [0.507, 0.743], [0.434, 0.69], [0.542, 0.801], [0.215, 0.325], [0.5, 0.667], [0.518, 0.732]];
  function likeness(o, i) { return clamp((o - CAL[i][0]) / (CAL[i][1] - CAL[i][0]), 0, 1); }

  /* ---------- rotations ---------- */
  function rot(axis, a) {
    var c = Math.cos(a), s = Math.sin(a);
    if (axis === 0) return [1, 0, 0, 0, c, -s, 0, s, c];
    if (axis === 1) return [c, 0, s, 0, 1, 0, -s, 0, c];
    return [c, -s, 0, s, c, 0, 0, 0, 1];
  }
  function mul(A, B) {
    var C = new Array(9);
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++)
      C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
    return C;
  }
  function apply(M, p) {
    return [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[3] * p[0] + M[4] * p[1] + M[5] * p[2], M[6] * p[0] + M[7] * p[1] + M[8] * p[2]];
  }
  function reortho(M) {
    var a = [M[0], M[1], M[2]], b = [M[3], M[4], M[5]];
    var la = Math.hypot(a[0], a[1], a[2]); a = [a[0] / la, a[1] / la, a[2] / la];
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; b = [b[0] - d * a[0], b[1] - d * a[1], b[2] - d * a[2]];
    var lb = Math.hypot(b[0], b[1], b[2]); b = [b[0] / lb, b[1] / lb, b[2] / lb];
    var c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    return [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]];
  }

  /* ---------- the piece ---------- */
  // heat: how far above its melting point the metal was (0..1); drip: how slowly it was poured (0..1);
  // mass: share of the spoonful that reached the water; dross: oxide skin from overheating (0..1).
  function makePiece(R, heat, drip, mass, dross) {
    var S = [];
    var nCore = 2 + Math.round((1 - heat) * 3 + drip * 5);
    for (var i = 0; i < nCore; i++) {
      var t = nCore > 1 ? i / (nCore - 1) - 0.5 : 0;
      S.push({ p: [(R() - 0.5) * 0.3 + t * drip * 0.5 * (R() - 0.5), t * drip * 1.9 + (R() - 0.5) * 0.2, (R() - 0.5) * 0.3],
        r: (0.4 - 0.13 * heat) * (0.75 + 0.5 * R()) * (1 - 0.35 * drip) });
    }
    var nLump = Math.round((1 - heat) * (2 + R() * 3));
    for (i = 0; i < nLump; i++) {
      var q = S[int(R, 0, S.length - 1)], a = R() * Math.PI * 2, b = (R() - 0.5) * 1.6;
      var d = q.r * (0.7 + R() * 0.5);
      S.push({ p: [q.p[0] + Math.cos(a) * Math.cos(b) * d, q.p[1] + Math.sin(b) * d, q.p[2] + Math.sin(a) * Math.cos(b) * d], r: q.r * (0.55 + R() * 0.35) });
    }
    function branch(from, dir, len, r0, depth) {
      var p = from.slice(), steps = Math.max(3, Math.ceil(len / 0.07)), r = r0, curl = (0.25 + heat * 0.9);
      for (var k = 0; k < steps; k++) {
        dir = [dir[0] + (R() - 0.5) * curl, dir[1] + (R() - 0.5) * curl, dir[2] + (R() - 0.5) * curl * 0.6];
        var l = Math.hypot(dir[0], dir[1], dir[2]) || 1; dir = [dir[0] / l, dir[1] / l, dir[2] / l];
        var step = Math.max(0.035, r * 0.75);
        p = [p[0] + dir[0] * step, p[1] + dir[1] * step, p[2] + dir[2] * step];
        r = r0 + (0.03 + 0.03 * (1 - heat) - r0) * (k / steps);
        S.push({ p: p.slice(), r: r });
        if (depth < 2 && R() < heat * 0.09) {
          var nd = [dir[0] + (R() - 0.5) * 1.6, dir[1] + (R() - 0.5) * 1.6, dir[2] + (R() - 0.5) * 0.8];
          branch(p, nd, len * (0.3 + R() * 0.35), r * 0.85, depth + 1);
        }
      }
      if (R() < 0.5) S.push({ p: p.slice(), r: r * 1.7 }); // a drop on the end
    }
    var nb = Math.round(1 + heat * 8 + R() * 2 - drip * 1.5);
    for (i = 0; i < nb; i++) {
      var o = S[int(R, 0, Math.min(S.length, nCore + nLump) - 1)], th = R() * Math.PI * 2, ph = (R() - 0.5) * 1.2;
      var dv = [Math.cos(th) * Math.cos(ph), Math.sin(th) * Math.cos(ph) * 0.9, Math.sin(ph)];
      branch([o.p[0] + dv[0] * o.r * 0.8, o.p[1] + dv[1] * o.r * 0.8, o.p[2] + dv[2] * o.r * 0.8], dv,
        (0.35 + 1.1 * heat) * (0.55 + 0.9 * R()), o.r * (0.32 + 0.2 * R()), 0);
    }
    var nd2 = Math.round(dross * 26);
    for (i = 0; i < nd2; i++) {
      var w = S[int(R, 0, S.length - 1)], u = [R() - 0.5, R() - 0.5, R() - 0.5], lu = Math.hypot(u[0], u[1], u[2]) || 1;
      S.push({ p: [w.p[0] + u[0] / lu * w.r, w.p[1] + u[1] / lu * w.r, w.p[2] + u[2] / lu * w.r], r: 0.03 + R() * 0.06, dross: true });
    }
    // centre it and scale by how much metal arrived
    var cx = 0, cy = 0, cz = 0, wt = 0;
    S.forEach(function (s) { var m = s.r * s.r * s.r; cx += s.p[0] * m; cy += s.p[1] * m; cz += s.p[2] * m; wt += m; });
    cx /= wt; cy /= wt; cz /= wt;
    var k = Math.cbrt(clamp(mass, 0.15, 1));
    S.forEach(function (s) { s.p = [(s.p[0] - cx) * k, (s.p[1] - cy) * k, (s.p[2] - cz) * k]; s.r *= k; });
    return S;
  }

  function shadowOf(S, M) {
    var C = S.map(function (s) { var q = apply(M, s.p); return [q[0], q[1], s.r]; });
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    C.forEach(function (c) { x0 = Math.min(x0, c[0] - c[2]); x1 = Math.max(x1, c[0] + c[2]); y0 = Math.min(y0, c[1] - c[2]); y1 = Math.max(y1, c[1] + c[2]); });
    var w = Math.max(x1 - x0, y1 - y0) * 0.5 + 0.02, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    // bucket circles for a faster point test
    var BN = 12, bx0 = mx - w, by0 = my - w, bs = 2 * w / BN, B = [];
    for (var i = 0; i < BN * BN; i++) B.push([]);
    C.forEach(function (c) {
      var a0 = clamp(Math.floor((c[0] - c[2] - bx0) / bs), 0, BN - 1), a1 = clamp(Math.floor((c[0] + c[2] - bx0) / bs), 0, BN - 1);
      var b0 = clamp(Math.floor((c[1] - c[2] - by0) / bs), 0, BN - 1), b1 = clamp(Math.floor((c[1] + c[2] - by0) / bs), 0, BN - 1);
      for (var b = b0; b <= b1; b++) for (var a = a0; a <= a1; a++) B[b * BN + a].push(c);
    });
    function test(x, y) {
      var a = Math.floor((x - bx0) / bs), b = Math.floor((y - by0) / bs);
      if (a < 0 || b < 0 || a >= BN || b >= BN) return false;
      var L = B[b * BN + a];
      for (var k = 0; k < L.length; k++) { var c = L[k], dx = x - c[0], dy = y - c[1]; if (dx * dx + dy * dy <= c[2] * c[2]) return true; }
      return false;
    }
    var g = normGrid(test, mx - w, my - w, mx + w, my + w);
    g.circles = C;
    g.scores = SIGNS.map(function (sg) { return iou(g.grid, sg.grid); });
    return g;
  }

  // exported for testing outside a browser
  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') module.exports = { SIGNS: SIGNS, makePiece: makePiece, shadowOf: shadowOf, rot: rot, mul: mul, rng: rng, likeness: likeness };
    return;
  }

  function $(id) { return document.getElementById(id); }

  /* ---------- houses, metals, guests ---------- */
  var HOUSES = [
    ['A flat over a bakery, Berlin', 'Berlin', 'de', 'The bakery downstairs has been at it since four; up here the punch is on the stove and the window is open a crack so that you will hear the bells of the Marienkirche.'],
    ['A merchant&rsquo;s parlour, Leipzig', 'Leipzig', 'de', 'The tree is still up, a little bare now, and the doors to the dining room are open. Someone has put the old toy soldiers out for melting.'],
    ['A farmhouse kitchen, the Allg&auml;u', 'Allg&auml;u', 'de', 'The cows are shut in, the stove is roaring, and there is snow on the window ledge. The bowl of water came straight from the trough and has a skin of ice on it.'],
    ['A Josefstadt apartment, Vienna', 'Vienna', 'de', 'Dinner is over, the Pummerin will ring from the Stephansdom, and the little lead pigs, chimney sweeps and horseshoes for luck have come out of their box.'],
    ['A guild house, Z&uuml;rich', 'Z&uuml;rich', 'ch', 'The guild&rsquo;s long table has been cleared and a bowl of water put at the end of it. The young members are pouring first; their elders say they have seen it all before.'],
    ['A wooden house in Kallio, Helsinki', 'Helsinki', 'fi', 'Uudenvuodenaatto. The tin horseshoe has been melted down from last year, the sauna is still warm, and someone will read the shadows aloud.'],
    ['A manor kitchen near Tartu', 'Tartu', 'ee', 'The servants and the family are pouring together tonight. The water is in a wooden bucket and the candle is a fat one of tallow that gives a yellow, smoky light.']
  ];
  var METALS = [
    ['lead', 'Lead', 327, 'a nugget of lead', 'Lead melts at about 327 &deg;C and freezes the moment it touches the water.'],
    ['tin', 'Tin', 232, 'a piece of tin', 'Tin melts at about 232 &deg;C, sooner than lead, but it gives up its heat to the water just as fast.'],
    ['soldier', 'Old toy soldiers', 255, 'an old tin soldier', 'Old toy soldiers are a soft alloy of tin and lead, melting a little above 250 &deg;C.']
  ];
  var CANDLES = [
    ['a beeswax candle', 1.0, '#ffd27a'],
    ['a stearin candle', 0.92, '#ffe0a0'],
    ['a fat tallow candle', 0.8, '#ffc067'],
    ['an oil lamp with the glass off', 1.12, '#ffd890']
  ];
  var NAMES = {
    de: ['Gretel', 'Hans', 'Lotte', 'Friedrich', 'Minna', 'Karl', 'Tante Ilse', 'Onkel Bernd', 'Liesel', 'Otto', 'Grandmother', 'Frieda', 'Paul', 'Emmi'],
    ch: ['Vreni', 'Ueli', 'Ruedi', 'Annemarie', 'Beat', 'Trudi', 'Hansj&ouml;rg', 'Grandmother', 'Margrit', 'K&auml;thi'],
    fi: ['Aino', 'Eino', 'Helmi', 'V&auml;in&ouml;', 'Lyyli', 'Toivo', 'Tyyne', 'Uuno', 'Grandmother', 'Martta', 'Kalle'],
    ee: ['Liisa', 'Jaan', 'Mari', 'Peeter', 'Anu', 'T&otilde;nu', 'Grandmother', 'Kadri', 'Mihkel', 'Leena']
  };
  var WISHES = {
    love: ['wants to know whether there will be a wedding this year', 'has been walking out with someone and will not say who', 'asks, going pink, whether the year holds a sweetheart'],
    away: ['dreams of going to America', 'has a brother at sea and wants word of him', 'wants to know whether they will travel at last'],
    work: ['is hoping for a post as a clerk', 'wants a place of their own after years in lodgings', 'is waiting to hear about an apprenticeship'],
    money: ['would like, just once, not to be short at the end of the month', 'has bought a lottery ticket', 'hopes the shop does better this year'],
    luck: ['says they only want luck, any kind', 'had a terrible year and wants a better one', 'wants something to carry in their pocket for luck'],
    health: ['has been ill all autumn', 'asks for good health and nothing else', 'is eighty-one and would like to see eighty-two']
  };
  var KINDS = ['love', 'away', 'work', 'money', 'luck', 'health'];

  var day = null, offset = 0;
  function dateFor(o) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + o); return d; }

  function buildDay() {
    var d = dateFor(offset), R = rng(seedFor(d));
    var h = pick(R, HOUSES), lang = h[2];
    var year = int(R, 1860, 1913);
    var metal = (lang === 'fi' || lang === 'ee') ? (R() < 0.7 ? METALS[1] : METALS[2]) : pick(R, METALS);
    var candle = pick(R, CANDLES);
    var names = shuffle(R, NAMES[lang]).slice(0, 5);
    var kinds = shuffle(R, KINDS);
    var guests = names.map(function (n, i) {
      var k = kinds[i % kinds.length];
      return { name: n, kind: k, wish: pick(R, WISHES[k]), nerve: 0.4 + R() * 0.5 };
    });
    var cold = 4 + R() * 8;
    day = { date: d, house: h, year: year, metal: metal, candle: candle, guests: guests, waterC: cold, seed: seedFor(d) };
  }

  /* ---------- the evening ---------- */
  var ST = null;
  function newEvening() {
    ST = { guest: 0, phase: 'melt', readings: [], clock: 23 * 60 + 14 };
    startGuest();
  }
  function startGuest() {
    var g = day.guests[ST.guest];
    ST.phase = 'melt';
    ST.T = 18; ST.melt = 0; ST.heat = false; ST.dross = 0; ST.tilt = 0; ST.pouring = false;
    ST.left = 1; ST.poured = 0; ST.flowT = 0; ST.heatSum = 0; ST.flowStart = -1; ST.flowEnd = -1;
    ST.spoonX = 330; ST.spoonY = 252; ST.t = 0; ST.stream = []; ST.steam = []; ST.frozen = 0;
    ST.piece = null; ST.M = mul(rot(0, -0.5), rot(1, 0.4)); ST.shadow = null; ST.hover = -1;
    say('<b>' + g.name + '</b> ' + g.wish + '. A ' + esc(day.metal[1].toLowerCase()) + ' nugget is in the spoon. Hold it in the flame until it is all melted, then tip it into the water.');
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    showButtons();
    renderSigns();
  }
  function showButtons() {
    var m = ST.phase === 'melt', r = ST.phase === 'read';
    $('bHeat').style.display = m ? '' : 'none';
    $('bPour').style.display = m ? '' : 'none';
    $('readBox').style.display = r ? '' : 'none';
    $('bNext').style.display = ST.phase === 'done' ? '' : 'none';
    $('bAgain').style.display = ST.phase === 'end' ? '' : 'none';
  }

  var MP = function () { return day.metal[2]; };
  function step(dt) {
    ST.t += dt;
    var mp = MP(), flame = 620 * day.candle[1];
    if (ST.phase === 'melt' || ST.phase === 'pour') {
      var over = ST.heat && ST.phase === 'melt';
      // heat from the flame, lost to the air; the melting plateau holds the temperature while the metal melts
      var q = over ? (flame - ST.T) * 0.4 : -(ST.T - 18) * 0.05;
      if (ST.T >= mp - 0.01 && ST.melt < 1 && q > 0) { ST.melt = Math.min(1, ST.melt + q * dt / 110); ST.T = mp; }
      else if (ST.T <= mp + 0.01 && ST.melt > 0 && q < 0 && ST.phase !== 'pour') { ST.melt = Math.max(0, ST.melt + q * dt / 140); ST.T = mp; }
      else ST.T += q * dt;
      if (ST.T > mp + 140) ST.dross = Math.min(1, ST.dross + (ST.T - mp - 140) * dt / 900);
      var tx = over ? 236 : ST.phase === 'pour' ? 446 : 330, ty = over ? 196 : ST.phase === 'pour' ? 196 : 252;
      ST.spoonX += (tx - ST.spoonX) * Math.min(1, dt * 6); ST.spoonY += (ty - ST.spoonY) * Math.min(1, dt * 6);
    }
    if (ST.phase === 'pour') {
      if (ST.pouring) ST.tilt = Math.min(1, ST.tilt + dt * 1.4);
      var atBowl = Math.abs(ST.spoonX - 446) < 20;
      var rate = atBowl ? Math.max(0, ST.tilt - 0.15) * 2.2 : 0;
      if (rate > 0 && ST.left > 0) {
        if (ST.T < mp) { // it froze in the spoon
          ST.frozen = ST.left; ST.left = 0;
        } else {
          var f = Math.min(ST.left, rate * dt);
          ST.left -= f; ST.poured += f;
          ST.heatSum += f * clamp((ST.T - mp) / 190, 0, 1);
          if (ST.flowStart < 0) ST.flowStart = ST.t;
          ST.flowEnd = ST.t;
          ST.stream.push({ x: 0, y: 0, v: 0, life: 0 });
          if (Math.random() < 0.6) ST.steam.push({ x: 470 + (Math.random() - 0.5) * 30, y: 288, life: 0, s: 4 + Math.random() * 6 });
          hiss(f);
        }
      }
      if (ST.left <= 0.0001) finishPour();
    }
    ST.stream.forEach(function (s) { s.life += dt; });
    ST.stream = ST.stream.filter(function (s) { return s.life < 0.35; });
    ST.steam.forEach(function (s) { s.life += dt; s.y -= dt * 40; s.x += Math.sin(s.life * 5 + s.s) * dt * 10; });
    ST.steam = ST.steam.filter(function (s) { return s.life < 1.8; });
  }

  function finishPour() {
    if (ST.phase !== 'pour') return;
    var g = day.guests[ST.guest];
    if (ST.poured < 0.08) {
      say('The metal froze in the spoon before any of it reached the water. ' + g.name + ' laughs. Warm it through again and pour sooner.');
      ST.phase = 'melt'; ST.left = 1; ST.poured = 0; ST.frozen = 0; ST.tilt = 0; ST.pouring = false; ST.melt = 0; ST.T = MP() - 20;
      ST.flowStart = -1; ST.heatSum = 0; showButtons(); return;
    }
    var heat = ST.heatSum / ST.poured, dur = ST.flowEnd - ST.flowStart;
    var drip = clamp((dur - 0.6) / 2.2, 0, 1);
    var R = rng(day.seed ^ (0x9151 * (ST.guest + 1)) ^ Math.floor(heat * 977 + drip * 131));
    ST.piece = makePiece(R, heat, drip, ST.poured, ST.dross);
    ST.pieceInfo = { heat: heat, drip: drip, mass: ST.poured, dross: ST.dross };
    ST.phase = 'read';
    ST.clock += 6;
    var desc = heat < 0.18 ? 'a heavy, knobbly lump' : heat < 0.45 ? 'a lumpy piece with a few arms' : heat < 0.75 ? 'a branching thing, all fingers' : 'a fine spray of twigs and needles';
    if (drip > 0.5) desc += ', drawn out long where you poured it slowly';
    if (ST.frozen > 0.05) desc += '; ' + Math.round(ST.frozen * 100) + '% of it froze in the spoon';
    if (ST.dross > 0.3) desc += ', dull and crusted from being overheated';
    say('Hiss. ' + g.name + ' fishes out ' + desc + '. Now hold it up between the candle and the wall and turn it until the shadow looks like something.');
    showButtons();
    updateShadow();
  }

  function updateShadow() {
    ST.shadow = shadowOf(ST.piece, ST.M);
    renderSigns();
  }

  function renderSigns() {
    var box = $('signs');
    if (!ST || ST.phase !== 'read' || !ST.shadow) {
      box.innerHTML = SIGNS.map(function (sg) {
        return '<div class="sign idle"><img alt="" width="44" height="44" src="' + icon(sg) + '"><span><b>' + sg.short + '</b><small>' + esc(sg.means) + '</small></span></div>';
      }).join('');
      return;
    }
    var order = SIGNS.map(function (sg, i) { return i; }).sort(function (a, b) { return ST.shadow.scores[b] - ST.shadow.scores[a]; });
    var g = day.guests[ST.guest];
    box.innerHTML = order.map(function (i) {
      var sg = SIGNS[i], L = likeness(ST.shadow.scores[i], i), suits = sg.kind === g.kind;
      return '<button type="button" class="sign' + (suits ? ' suits' : '') + '" data-i="' + i + '"><img alt="" width="44" height="44" src="' + icon(sg) + '">' +
        '<span><b>' + sg.short + (suits ? ' <em>&#9733;</em>' : '') + '</b><small>' + esc(sg.means) + '</small><i style="--w:' + Math.round(L * 100) + '%"></i></span>' +
        '<strong>' + Math.round(L * 100) + '%</strong></button>';
    }).join('');
  }
  var ICONS = {};
  function icon(sg) {
    if (ICONS[sg.id]) return ICONS[sg.id];
    var cv = document.createElement('canvas'), W = 44; cv.width = cv.height = W;
    var c = cv.getContext('2d'), img = c.createImageData(W, W);
    for (var y = 0; y < W; y++) for (var x = 0; x < W; x++) {
      if (inSign(sg, (x + 0.5) / W * 2.2 - 1.1, (y + 0.5) / W * 2.2 - 1.1)) {
        var k = (y * W + x) * 4; img.data[k] = 230; img.data[k + 1] = 200; img.data[k + 2] = 140; img.data[k + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    return (ICONS[sg.id] = cv.toDataURL());
  }

  function read(i) {
    if (ST.phase !== 'read') return;
    var g = day.guests[ST.guest], sg = SIGNS[i], L = likeness(ST.shadow.scores[i], i), suits = sg.kind === g.kind;
    var pts = Math.round(L * 100) + (suits && L >= 0.35 ? 25 : 0);
    var line;
    if (L >= 0.66) line = 'Everyone sees it at once. &ldquo;' + cap(sg.name) + '! Look, it really is!&rdquo;';
    else if (L >= 0.4) line = 'They tilt their heads and squint, and one by one they agree that, yes, it could be ' + sg.name + '.';
    else if (L >= 0.2) line = 'Somebody snorts. &ldquo;If that is ' + sg.name + ', I am the Kaiser.&rdquo; ' + g.name + ' decides to believe you anyway.';
    else line = 'Nobody can see it at all, and the table laughs at you.';
    var verdict = suits && L >= 0.35 ? ' It is exactly what ' + g.name + ' hoped for: ' + esc(sg.means) + '.' :
      (suits ? ' It would be just what ' + g.name + ' wanted, if only anyone believed it.' : ' ' + cap(esc(sg.means)) + ', then. ' + g.name + ' had hoped for something else, but takes it.');
    ST.readings.push({ guest: g, sign: sg, L: L, suits: suits, pts: pts, grid: ST.shadow, circles: ST.shadow.circles });
    ST.clock += 3;
    $('verdict').innerHTML = '<p>You read it as <b>' + sg.name + '</b> (' + Math.round(L * 100) + '% alike). ' + line + verdict + '</p><p>' + pts + ' points.</p>';
    $('verdict').className = 'verdict ' + (L >= 0.4 ? 'good' : 'warn');
    ST.phase = 'done';
    ST.guest++;
    if (ST.guest >= day.guests.length) { endEvening(); return; }
    $('bNext').textContent = 'Pass the spoon to ' + day.guests[ST.guest].name.replace(/&[a-z]+;/g, function (m) { var t = document.createElement('textarea'); t.innerHTML = m; return t.value; });
    showButtons();
    renderSill();
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function endEvening() {
    ST.phase = 'end';
    ST.clock = 24 * 60;
    showButtons();
    renderSill();
    bells();
    var tot = 0, hits = 0, best = null;
    ST.readings.forEach(function (r) { tot += r.pts; if (r.suits && r.L >= 0.35) hits++; if (!best || r.L > best.L) best = r; });
    var h = '<p><b>Midnight.</b> The bells start, the window goes up, and everyone shakes hands and wishes everyone a happy New Year ' + (day.year + 1) + '.</p>' +
      '<p>You read five pieces for <b>' + tot + ' points</b> out of a possible 625. ' + hits + ' of the five got the sign they were hoping for. The most convincing shadow of the night was ' +
      best.guest.name + '&rsquo;s ' + best.sign.short.toLowerCase() + ', at ' + Math.round(best.L * 100) + '% alike.</p>' +
      '<p>' + (tot >= 400 ? 'People will be talking about your readings until Twelfth Night.' : tot >= 250 ? 'A good evening. Grandmother says she has seen better, but she says that every year.' : 'Next year someone else will be holding the spoon.') + '</p>';
    $('verdict').innerHTML += h;
    $('verdict').className = 'verdict good';
    say('The pieces are lined up on the windowsill to cool, each in front of the shadow it was read from.');
  }

  function renderSill() {
    var cv = $('sill'), c = cv.getContext('2d'), W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#1a130d'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#3a2a1c'; c.fillRect(0, H - 22, W, 22);
    var n = day.guests.length, cw = W / n;
    for (var i = 0; i < n; i++) {
      var r = ST.readings[i], x0 = i * cw;
      c.fillStyle = 'rgba(214,160,96,.22)'; c.fillRect(x0 + 6, 8, cw - 12, H - 36);
      c.fillStyle = '#c9b08a'; c.font = '600 10px ui-monospace,Menlo,monospace'; c.textAlign = 'center';
      c.fillText(plain(day.guests[i].name).toUpperCase(), x0 + cw / 2, H - 8);
      if (!r) continue;
      var g = r.grid, s = (cw - 24) / GN;
      c.fillStyle = 'rgba(25,14,6,.9)';
      for (var b = 0; b < GN; b++) for (var a = 0; a < GN; a++) if (g.grid[b * GN + a]) c.fillRect(x0 + 12 + a * s, 14 + b * s * 0.8, s + 0.4, s * 0.8 + 0.4);
      c.fillStyle = '#ffd56a'; c.font = '11px Georgia,serif';
      c.fillText(r.sign.short + ' · ' + Math.round(r.L * 100) + '%', x0 + cw / 2, H - 30);
    }
  }
  function plain(s) { var t = document.createElement('textarea'); t.innerHTML = s; return t.value; }

  /* ---------- drawing ---------- */
  var cv, ctx, pcv, pctx;
  function flick(t) { return 1 + Math.sin(t * 11.3) * 0.04 + Math.sin(t * 23.7 + 1) * 0.03 + Math.sin(t * 5.1) * 0.05; }

  function drawScene() {
    var W = cv.width, H = cv.height, t = performance.now() / 1000, f = flick(t), col = day.candle[2];
    if (ST.phase === 'read' || ST.phase === 'done' || ST.phase === 'end') { drawWall(W, H, t, f, col); return; }
    // wall and table
    var gw = ctx.createRadialGradient(236, 190, 10, 236, 190, 420 * f);
    gw.addColorStop(0, '#5a3f24'); gw.addColorStop(0.45, '#2a1d12'); gw.addColorStop(1, '#0d0906');
    ctx.fillStyle = gw; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1e140c'; ctx.fillRect(0, 300, W, H - 300);
    var gt = ctx.createRadialGradient(236, 300, 5, 236, 300, 330 * f);
    gt.addColorStop(0, 'rgba(255,190,110,.28)'); gt.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = gt; ctx.fillRect(0, 300, W, H - 300);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 300, W, 3);
    // the bowl of water
    ctx.fillStyle = '#3b3f45'; ctx.beginPath(); ctx.ellipse(470, 300, 78, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#262a30'; ctx.beginPath(); ctx.moveTo(392, 300); ctx.quadraticCurveTo(400, 352, 470, 354); ctx.quadraticCurveTo(540, 352, 548, 300); ctx.fill();
    ctx.fillStyle = '#0f1820'; ctx.beginPath(); ctx.ellipse(470, 298, 70, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,150,.18)'; ctx.lineWidth = 1;
    for (var k = 0; k < 3; k++) { var rr = ((t * 30 + k * 22) % 66); ctx.beginPath(); ctx.ellipse(470, 298, rr, rr * 0.24, 0, 0, Math.PI * 2); ctx.stroke(); }
    // the candle
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(224, 236, 24, 66);
    ctx.fillStyle = '#c9b894'; ctx.fillRect(242, 236, 6, 66);
    ctx.fillStyle = '#7a6a50'; ctx.beginPath(); ctx.ellipse(236, 302, 34, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(236, 236); ctx.lineTo(236, 228); ctx.stroke();
    drawFlame(ctx, 236, 228, 1, f, t, col);
    // steam
    ST.steam.forEach(function (s) {
      ctx.fillStyle = 'rgba(220,220,230,' + (0.25 * (1 - s.life / 1.8)) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s + s.life * 12, 0, Math.PI * 2); ctx.fill();
    });
    // the spoon
    var sx = ST.spoonX, sy = ST.spoonY, tilt = ST.phase === 'pour' ? ST.tilt : 0, ang = tilt * 0.9;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang);
    ctx.strokeStyle = '#4a4a4e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(22, -2); ctx.lineTo(230, -40); ctx.stroke();
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(160, -27); ctx.lineTo(240, -42); ctx.stroke();
    ctx.fillStyle = '#3e3e42'; ctx.beginPath(); ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2b2e'; ctx.beginPath(); ctx.ellipse(0, -2, 21, 8, 0, 0, Math.PI * 2); ctx.fill();
    // the metal in it
    var amt = ST.left, m = ST.melt;
    if (amt > 0.01) {
      var rx = 15 * Math.sqrt(amt) * (0.6 + 0.4 * m), ry = 6 * Math.sqrt(amt) * (0.75 + 0.25 * m);
      if (m < 1) { // a solid nugget slumping into a pool
        ctx.fillStyle = '#8a8d92';
        ctx.beginPath();
        for (var a = 0; a <= 12; a++) {
          var aa = a / 12 * Math.PI * 2, wob = 1 + (1 - m) * 0.25 * Math.sin(aa * 3 + 1.3);
          var px = Math.cos(aa) * rx * wob, py = -2 + Math.sin(aa) * ry * wob - (1 - m) * 5 * (Math.sin(aa) < 0 ? 1 : 0);
          a ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.fill();
      }
      if (m > 0) {
        var gm = ctx.createLinearGradient(-rx, -8, rx, 4);
        gm.addColorStop(0, '#f4f1ea'); gm.addColorStop(0.4, '#b7b9bf'); gm.addColorStop(0.7, '#5c5f66'); gm.addColorStop(1, '#d7d4cc');
        ctx.globalAlpha = m; ctx.fillStyle = gm;
        ctx.beginPath(); ctx.ellipse(0, -2, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,230,180,.8)'; ctx.beginPath(); ctx.ellipse(-rx * 0.3, -4, rx * 0.25, ry * 0.25, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (ST.dross > 0.02) {
        ctx.fillStyle = 'rgba(170,150,90,' + Math.min(0.85, ST.dross) + ')';
        for (var dI = 0; dI < 9; dI++) { var da = dI * 2.3; ctx.beginPath(); ctx.arc(Math.cos(da) * rx * 0.6, -2 + Math.sin(da) * ry * 0.5, 2 + ST.dross * 2, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    ctx.restore();
    // the stream
    if (ST.phase === 'pour' && ST.flowEnd > ST.t - 0.05 && ST.left > 0) {
      var lipX = sx - 24 * Math.cos(ang), lipY = sy - 24 * Math.sin(ang) + 2;
      ctx.strokeStyle = '#d9dade'; ctx.lineWidth = 2 + (ST.tilt - 0.15) * 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(lipX, lipY); ctx.quadraticCurveTo(lipX - 6, (lipY + 296) / 2, 466, 296); ctx.stroke();
    }
    // glow over everything
    var gl = ctx.createRadialGradient(236, 214, 2, 236, 214, 90 * f);
    gl.addColorStop(0, 'rgba(255,200,120,.22)'); gl.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
  }

  function drawFlame(c, x, y, s, f, t, col) {
    var h = 26 * s * f, w = 7 * s;
    var g = c.createRadialGradient(x, y - h * 0.4, 1, x, y - h * 0.4, 60 * s * f);
    g.addColorStop(0, 'rgba(255,210,130,.45)'); g.addColorStop(1, 'rgba(255,210,130,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y - h * 0.4, 60 * s * f, 0, Math.PI * 2); c.fill();
    var sway = Math.sin(t * 3.1) * 1.5 * s;
    c.fillStyle = col; c.beginPath();
    c.moveTo(x + sway, y - h); c.quadraticCurveTo(x + w, y - h * 0.35, x, y + 1); c.quadraticCurveTo(x - w, y - h * 0.35, x + sway, y - h); c.fill();
    c.fillStyle = '#fff6dc'; c.beginPath();
    c.moveTo(x + sway * 0.6, y - h * 0.62); c.quadraticCurveTo(x + w * 0.45, y - h * 0.25, x, y); c.quadraticCurveTo(x - w * 0.45, y - h * 0.25, x + sway * 0.6, y - h * 0.62); c.fill();
    c.fillStyle = 'rgba(90,130,255,.6)'; c.beginPath(); c.ellipse(x, y - 2, w * 0.45, 3 * s, 0, 0, Math.PI * 2); c.fill();
  }

  // The shadow on the wall: each little sphere throws a round shadow. The light is a candle flame, not a point, so the edge is soft.
  var SH = { cx: 320, cy: 160, k: 112 };
  function drawWall(W, H, t, f, col) {
    var g = ctx.createRadialGradient(320, 330, 20, 320, 220, 430 * f);
    g.addColorStop(0, '#8a6638'); g.addColorStop(0.5, '#4a3520'); g.addColorStop(1, '#130d08');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // faint wallpaper
    ctx.fillStyle = 'rgba(0,0,0,.06)';
    for (var x = 20; x < W; x += 40) for (var y = 20; y < 300; y += 40) { ctx.beginPath(); ctx.arc(x + (y / 40 % 2) * 20, y, 3, 0, Math.PI * 2); ctx.fill(); }
    if (ST.shadow) {
      var C = ST.shadow.circles, jx = Math.sin(t * 2.3) * 1.5, jy = Math.sin(t * 3.7) * 1;
      var scale = SH.k / Math.sqrt(Math.max(0.05, ST.shadow.area)) * (0.97 + 0.03 * f), cx = SH.cx + jx - ST.shadow.cx * scale, cy = SH.cy + jy - ST.shadow.cy * scale;
      ctx.save();
      try { ctx.filter = 'blur(' + (2.2 * f).toFixed(1) + 'px)'; } catch (e) { /* older browsers draw it sharp */ }
      ctx.fillStyle = 'rgba(22,13,6,.86)';
      ctx.beginPath();
      C.forEach(function (c) { ctx.moveTo(cx + c[0] * scale + c[2] * scale, cy + c[1] * scale); ctx.arc(cx + c[0] * scale, cy + c[1] * scale, c[2] * scale + 0.6, 0, Math.PI * 2); });
      ctx.fill();
      ctx.restore();
      // the outline of a sign, laid over the shadow at the same size, when you point at one
      if (ST.hover >= 0) {
        var sg = SIGNS[ST.hover], ks = Math.sqrt(ST.shadow.area / sg.area) * scale;
        ctx.save(); ctx.globalAlpha = 0.85;
        ctx.fillStyle = 'rgba(255,213,106,.9)';
        var ox = SH.cx + jx, oy = SH.cy + jy, half = 1.1 * ks, stepPx = 2;
        for (var py = -half; py < half; py += stepPx) {
          for (var px = -half; px < half; px += stepPx) {
            var sx = px / ks + sg.cx, sy = py / ks + sg.cy;
            var inn = inSign(sg, sx, sy);
            if (!inn) continue;
            var e = 2 / ks;
            if (!inSign(sg, sx + e, sy) || !inSign(sg, sx - e, sy) || !inSign(sg, sx, sy + e) || !inSign(sg, sx, sy - e)) ctx.fillRect(ox + px - 1, oy + py - 1, 2, 2);
          }
        }
        ctx.restore();
      }
    }
    // the hand, the piece and the candle in front of the wall
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 336, W, H - 336);
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(310, 344, 20, 60);
    drawFlame(ctx, 320, 340, 0.9, f, t, col);
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath(); ctx.moveTo(420, 400); ctx.quadraticCurveTo(390, 320, 344, 300); ctx.lineTo(340, 290); ctx.quadraticCurveTo(372, 300, 446, 330); ctx.lineTo(460, 400); ctx.fill();
    ctx.fillStyle = '#9a9ca2'; ctx.beginPath(); ctx.arc(334, 292, 7, 0, Math.PI * 2); ctx.fill();
  }

  function drawPiece() {
    var W = pcv.width, H = pcv.height, c = pctx;
    c.fillStyle = '#100b07'; c.fillRect(0, 0, W, H);
    var gl = c.createRadialGradient(W / 2, H, 10, W / 2, H, H * 1.1);
    gl.addColorStop(0, 'rgba(255,190,110,.25)'); gl.addColorStop(1, 'rgba(255,190,110,0)');
    c.fillStyle = gl; c.fillRect(0, 0, W, H);
    if (!ST.piece) {
      c.fillStyle = '#8b7a62'; c.font = '13px Georgia,serif'; c.textAlign = 'center';
      c.fillText('Nothing poured yet', W / 2, H / 2);
      return;
    }
    var P = ST.piece.map(function (s) { var q = apply(ST.M, s.p); return { x: q[0], y: q[1], z: q[2], r: s.r, d: s.dross }; });
    var ext = 0.1; P.forEach(function (p) { ext = Math.max(ext, Math.abs(p.x) + p.r, Math.abs(p.y) + p.r); });
    var k = (W * 0.42) / ext;
    P.sort(function (a, b) { return a.z - b.z; });
    P.forEach(function (p) {
      var x = W / 2 + p.x * k, y = H / 2 + p.y * k, r = Math.max(1, p.r * k);
      var gg = c.createRadialGradient(x - r * 0.35, y + r * 0.35, r * 0.1, x, y, r);
      if (p.d) { gg.addColorStop(0, '#b0a070'); gg.addColorStop(1, '#3a3424'); }
      else {
        var lit = clamp(0.55 + p.z * 0.25, 0.25, 1);
        gg.addColorStop(0, 'rgba(255,236,200,' + lit + ')'); gg.addColorStop(0.35, '#a7a9ae'); gg.addColorStop(1, '#2c2e33');
      }
      c.fillStyle = gg; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    });
  }

  function hud() {
    var mp = MP();
    var state = ST.phase === 'melt' || ST.phase === 'pour' ?
      (ST.melt <= 0 ? 'Solid' : ST.melt < 1 ? 'Melting, ' + Math.round(ST.melt * 100) + '%' : ST.T > mp + 140 ? 'Too hot, crusting' : 'Molten') : 'In the hand';
    $('hState').textContent = state;
    var box = $('hStateBox'); box.className = ST.T > mp + 140 && ST.phase !== 'read' ? 'hot' : ST.melt >= 1 ? 'lit' : '';
    $('hTemp').textContent = ST.phase === 'read' || ST.phase === 'done' || ST.phase === 'end' ? '\u2014' : Math.round(ST.T) + ' \u00b0C';
    var over = Math.max(0, ST.T - mp);
    $('hHeat').textContent = ST.melt >= 1 ? (over < 25 ? 'barely' : over < 80 ? 'warm' : over < 140 ? 'hot' : 'very hot') + ' (+' + Math.round(over) + ')' : '\u2014';
    $('hPoured').textContent = Math.round(ST.poured * 100) + '%';
    var hh = Math.floor(ST.clock / 60) % 24, mm = ST.clock % 60;
    $('hClock').textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
    $('hGuest').innerHTML = ST.guest < day.guests.length ? day.guests[ST.guest].name + ' (' + (ST.guest + 1) + ' of 5)' : 'All five';
  }

  var last = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (day && ST) {
      step(dt);
      drawScene();
      drawPiece();
      hud();
    }
    requestAnimationFrame(frame);
  }

  /* ---------- sound ---------- */
  var AC = null, lastHiss = 0;
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = false; } } return AC; }
  function hiss(f) {
    var a = ac(); if (!a || !$('snd').checked) return;
    var now = a.currentTime; if (now - lastHiss < 0.12) return; lastHiss = now;
    var len = Math.floor(a.sampleRate * 0.4), b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    var s = a.createBufferSource(); s.buffer = b;
    var hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    var g = a.createGain(); g.gain.value = 0.12;
    s.connect(hp); hp.connect(g); g.connect(a.destination); s.start();
  }
  function bells() {
    var a = ac(); if (!a || !$('snd').checked) return;
    var now = a.currentTime;
    for (var i = 0; i < 12; i++) {
      [1, 2.4, 3, 4.2].forEach(function (m, j) {
        var o = a.createOscillator(), g = a.createGain();
        o.frequency.value = 196 * m; o.type = 'sine';
        var t0 = now + 0.3 + i * 1.6;
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.08 / (j + 1), t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.5);
        o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + 3.6);
      });
    }
  }

  /* ---------- controls ---------- */
  function say(h) { $('msg').innerHTML = h; }
  function turn(axis, a) { ST.M = reortho(mul(rot(axis, a), ST.M)); updateShadow(); }

  function hold(el, on, off) {
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); ac(); on(); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, off); });
  }

  function setup() {
    cv = $('scene'); ctx = cv.getContext('2d'); pcv = $('piece'); pctx = pcv.getContext('2d');
    hold($('bHeat'), function () { if (ST.phase === 'melt') ST.heat = true; }, function () { ST.heat = false; });
    hold($('bPour'), startPour, function () { ST.pouring = false; });
    $('bNext').addEventListener('click', startGuest);
    $('bAgain').addEventListener('click', function () { newEvening(); renderSill(); });
    $('signs').addEventListener('click', function (e) { var b = e.target.closest('button.sign'); if (b) read(+b.getAttribute('data-i')); });
    $('signs').addEventListener('pointerover', function (e) { var b = e.target.closest('button.sign'); ST.hover = b ? +b.getAttribute('data-i') : -1; });
    $('signs').addEventListener('pointerleave', function () { ST.hover = -1; });
    $('signs').addEventListener('focusin', function (e) { var b = e.target.closest('button.sign'); ST.hover = b ? +b.getAttribute('data-i') : -1; });
    $('signs').addEventListener('focusout', function () { ST.hover = -1; });
    [['bYL', 1, -0.18], ['bYR', 1, 0.18], ['bPU', 0, -0.18], ['bPD', 0, 0.18], ['bRL', 2, -0.18], ['bRR', 2, 0.18]].forEach(function (b) {
      $(b[0]).addEventListener('click', function () { if (ST.phase === 'read') turn(b[1], b[2]); });
    });
    // drag the piece on either canvas to turn it
    [cv, pcv].forEach(function (el) {
      var drag = null;
      el.addEventListener('pointerdown', function (e) {
        if (ST.phase !== 'read') return;
        drag = { x: e.clientX, y: e.clientY, roll: e.shiftKey || e.button === 2 };
        el.setPointerCapture(e.pointerId); e.preventDefault();
      });
      el.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
        var M = ST.M;
        if (drag.roll) M = mul(rot(2, dx * 0.01), M);
        else M = mul(rot(0, -dy * 0.01), mul(rot(1, dx * 0.01), M));
        ST.M = reortho(M);
        if (!drag.pend) { drag.pend = true; requestAnimationFrame(function () { if (drag) drag.pend = false; updateShadow(); }); }
      });
      ['pointerup', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, function () { if (drag) { drag = null; updateShadow(); } }); });
      el.addEventListener('contextmenu', function (e) { if (ST.phase === 'read') e.preventDefault(); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.target.closest && e.target.closest('input,textarea')) return;
      var k = e.key;
      if (ST.phase === 'melt' && (k === 'h' || k === 'H' || k === ' ')) { if (!e.repeat) { ac(); ST.heat = true; } e.preventDefault(); }
      else if ((ST.phase === 'melt' || ST.phase === 'pour') && (k === 'p' || k === 'P' || k === 'Enter')) { if (!e.repeat) startPour(); e.preventDefault(); }
      else if (ST.phase === 'read') {
        var m = { ArrowLeft: [1, -0.12], ArrowRight: [1, 0.12], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12], q: [2, -0.12], e: [2, 0.12], Q: [2, -0.12], E: [2, 0.12] }[k];
        if (m) { turn(m[0], m[1]); e.preventDefault(); }
      } else if (ST.phase === 'done' && (k === 'Enter' || k === ' ')) { startGuest(); e.preventDefault(); }
    });
    document.addEventListener('keyup', function (e) {
      var k = e.key;
      if (k === 'h' || k === 'H' || k === ' ') ST.heat = false;
      if (k === 'p' || k === 'P' || k === 'Enter') ST.pouring = false;
    });
    $('btnDayPrev').addEventListener('click', function () { offset--; load(); });
    $('btnDayNext').addEventListener('click', function () { offset++; load(); });
    $('btnDayToday').addEventListener('click', function () { offset = 0; load(); });
    load();
    requestAnimationFrame(frame);
  }
  function startPour() {
    ac();
    if (ST.phase === 'melt' && ST.melt < 1) { say('It is not all melted yet. There is still a solid lump in the spoon; keep it in the flame.'); return; }
    if (ST.phase === 'melt') { ST.heat = false; ST.phase = 'pour'; }
    if (ST.phase === 'pour') ST.pouring = true;
  }

  function load() {
    buildDay();
    var h = day.house;
    $('pWho').innerHTML = h[1] + ' &middot; New Year&rsquo;s Eve ' + day.year;
    $('pName').innerHTML = h[0];
    $('pBlurb').innerHTML = h[3] + ' The light is ' + day.candle[0] + '. ' + day.metal[4];
    $('facts').innerHTML = day.guests.map(function (g) {
      return '<div class="crew"><b>' + g.name + '</b>' + g.wish + '.</div>';
    }).join('');
    var d = day.date;
    $('dayOut').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    newEvening();
    renderSill();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
