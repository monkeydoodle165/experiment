/* Drift — The Snow Crystal
   A day-long snowstorm, a black board held out of a shed door, and a bellows camera on a microscope. Every crystal
   that lands has been grown for real: each one is Reiter's hexagonal cellular automaton (vapour diffusing over a
   hexagonal grid, cells freezing when they reach a threshold), with its vapour level and growth rate set by the
   temperature and humidity of the cloud it fell through, following Nakaya's habit diagram. Some fell through two
   layers and changed habit half way; some lost an arm, grew lopsided, picked up rime or stuck to a neighbour. The
   player picks the best one from each fall, focuses on it and exposes a plate while it sublimates away. The day's
   number picks the place, the winter and the storm: how the temperature, humidity and snowfall move through it. */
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
  function dateFor(offset) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + offset);
    return d;
  }
  function seedFor(d) {
    var s = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    var h = s ^ 0x5a0f1ace;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x93c11) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- the world ---------- */
  // [where, who keeps the shed, first year, last year, coldest likely °C, humidity bias, rime chance, blurb]
  var SITES = [
    ['a hill farm at Jericho, Vermont', 'a farmer’s woodshed, door open to the north', 1885, 1925, -19, 0.05, 0.25,
      'Snow comes over the Green Mountains in long soft storms, and a farm boy here once spent fifty winters photographing it.'],
    ['a dairy farm on the Tug Hill plateau, New York', 'an unheated milk house', 1890, 1920, -17, 0.18, 0.2,
      'Lake Ontario never freezes over, so the wind off it drops bands of snow here all winter, deep and heavy.'],
    ['a mining town on the Keweenaw, Michigan', 'the assay office’s back porch', 1888, 1918, -22, 0.12, 0.15,
      'Lake Superior wraps the peninsula on three sides, and the snow is measured in yards.'],
    ['the observatory on the summit of Ben Nevis', 'the observers’ snow porch', 1884, 1904, -12, 0.1, 0.6,
      'The highest building in Britain, staffed all winter; it lives inside cloud, and everything that lands is furred with rime.'],
    ['a sanatorium terrace at Davos', 'a glazed loggia with the windows out', 1895, 1925, -20, -0.05, 0.1,
      'Dry, still Alpine cold, where patients lie out on the balconies wrapped in blankets all through the winter.'],
    ['a forestry station near Lake Simcoe, Ontario', 'a lean-to behind the station', 1892, 1922, -21, 0.08, 0.15,
      'Flat country between two lakes, with snow off Georgian Bay when the wind sets north-west.'],
    ['a parsonage on the Harz, above Braunlage', 'the coach house, doors wedged open', 1888, 1914, -14, 0.0, 0.4,
      'Damp German upland cold, fog and rime in the spruces, and snow that often comes wet off the Brocken.']
  ];
  var FALLS = 8;
  var GR = 72;                // grid radius of every crystal, in cells
  var MAXT = 0.94;            // a crystal stops growing at this fraction of the grid

  /* ---------- crystal habit (after Nakaya's diagram) ---------- */
  function habitOf(T, sg) {
    // returns [name, kind, beta, gamma, size]
    if (T >= -4) {
      if (sg < 0.35) return ['thin hexagonal plate', 'plate', 0.3, 0.09, 0.7];
      if (sg < 0.7) return ['sectored plate', 'plate', 0.33, 0.02, 0.8];
      return ['stellar plate', 'star', 0.4, 0.006, 0.85];
    }
    if (T >= -10) {
      if (sg > 0.62 && T > -6.5) return ['needle', 'needle', 0, 0, 0.9];
      if (sg > 0.4) return ['hollow column, seen end on', 'column', 0.3, 0.13, 0.36];
      return ['solid column, seen end on', 'column', 0.3, 0.15, 0.3];
    }
    if (T >= -12.5 || (T < -17.5 && T >= -22)) {
      if (sg < 0.3) return ['hexagonal plate', 'plate', 0.28, 0.1, 0.75];
      if (sg < 0.62) return ['sectored plate', 'plate', 0.32, 0.022, 0.85];
      return ['stellar plate', 'star', 0.4, 0.005, 0.9];
    }
    if (T >= -17.5) {
      if (sg < 0.22) return ['hexagonal plate', 'plate', 0.28, 0.08, 0.8];
      if (sg < 0.48) return ['stellar plate', 'star', 0.4, 0.004, 0.9];
      if (sg < 0.76) return ['stellar dendrite', 'dendrite', 0.46, 0.0015, 0.95];
      return ['fernlike stellar dendrite', 'dendrite', 0.56, 0.0005, 1];
    }
    return ['small thick plate', 'plate', 0.3, 0.15, 0.45];
  }

  /* ---------- the hexagonal grid ---------- */
  var N = 2 * GR + 1, NN = N * N;
  var NB = [1, -1, N, -N, N - 1, -N + 1];
  var INSIDE = new Uint8Array(NN), INNER = [], CQ = new Int16Array(NN), CR = new Int16Array(NN), DIST = new Uint8Array(NN);
  (function () {
    for (var r = -GR; r <= GR; r++) for (var q = -GR; q <= GR; q++) {
      var i = (r + GR) * N + (q + GR);
      CQ[i] = q; CR[i] = r;
      var d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      DIST[i] = Math.min(255, d);
      if (d <= GR) { INSIDE[i] = 1; if (d < GR) INNER.push(i); }
    }
  })();
  function idx(q, r) { return (r + GR) * N + (q + GR); }
  function rot60(i) { var q = CQ[i], r = CR[i]; return idx(-r, q + r); }

  /* A grower runs Reiter's automaton in slices so the page never stalls. Two parameter sets let a crystal change habit
     half way down (p2 takes over when it reaches r2). grad tilts the vapour field across the grid, making it lopsided. */
  function Grower(p1, p2, r2, target, grad) {
    this.s = new Float32Array(NN); this.u = new Float32Array(NN); this.nx = new Float32Array(NN);
    this.rec = new Uint8Array(NN); this.ft = new Int32Array(NN).fill(-1);
    this.p = p1; this.p2 = p2; this.r2 = r2 || 1e9; this.target = target; this.maxd = 0; this.step = 0; this.done = false;
    this.grad = grad || 0;
    this.setField(p1[0]);
    var c = idx(0, 0); this.s[c] = 1; this.ft[c] = 0;
  }
  Grower.prototype.setField = function (beta) {
    for (var k = 0; k < NN; k++) if (INSIDE[k] && this.ft[k] < 0) {
      var th = Math.atan2(1.5 * CR[k], 1.732 * (CQ[k] + CR[k] / 2));
      this.s[k] = beta * (1 + this.grad * Math.cos(th));
    }
  };
  Grower.prototype.run = function (budget) {
    var s = this.s, u = this.u, nx = this.nx, rec = this.rec, ft = this.ft, L = INNER.length, k, i, j;
    for (var n = 0; n < budget && !this.done; n++) {
      var alpha = 1, gamma = this.p[1];
      this.step++;
      for (k = 0; k < L; k++) {
        i = INNER[k]; var f = s[i] >= 1;
        if (!f) for (j = 0; j < 6; j++) if (s[i + NB[j]] >= 1) { f = true; break; }
        rec[i] = f ? 1 : 0;
      }
      for (k = 0; k < NN; k++) u[k] = (INSIDE[k] && !rec[k]) ? s[k] : 0;
      for (k = 0; k < L; k++) {
        i = INNER[k];
        var su = u[i + 1] + u[i - 1] + u[i + N] + u[i - N] + u[i + N - 1] + u[i - N + 1];
        nx[i] = u[i] + alpha / 12 * (su - 6 * u[i]) + (rec[i] ? s[i] + gamma : 0);
      }
      for (k = 0; k < L; k++) {
        i = INNER[k];
        var was = s[i] >= 1; s[i] = nx[i];
        if (!was && s[i] >= 1) { ft[i] = this.step; if (DIST[i] > this.maxd) this.maxd = DIST[i]; }
      }
      if (this.p2 && this.maxd >= this.r2) {
        this.p = this.p2; this.p2 = null;
        // the vapour level of the new layer: nudge every unfrozen cell toward the new background
        var b0 = this.p[0];
        for (k = 0; k < L; k++) { i = INNER[k]; if (!rec[i] && s[i] < 1) s[i] = s[i] * 0.5 + b0 * 0.5; }
        for (k = 0; k < NN; k++) if (INSIDE[k] && DIST[k] === GR) s[k] = b0;
      }
      if (this.maxd >= this.target || this.step > 6000) this.done = true;
    }
  };

  /* A crystal is the frozen cells, the time each froze, its s value (for the ribs), and which are still there. */
  function crystalFrom(g) {
    var alive = new Uint8Array(NN), n = 0;
    for (var k = 0; k < NN; k++) if (g.ft[k] >= 0) { alive[k] = 1; n++; }
    return { ft: g.ft, s: g.s, steps: g.step, alive: alive, n0: n, n: n, sym: 0 };
  }

  function addBlob(c, q0, r0, rad, t) {
    for (var dr = -rad; dr <= rad; dr++) for (var dq = -rad; dq <= rad; dq++) {
      if (Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)) > rad) continue;
      var q = q0 + dq, r = r0 + dr;
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) >= GR) continue;
      var i = idx(q, r);
      if (!c.alive[i]) { c.alive[i] = 1; c.ft[i] = t; c.s[i] = 1.02; c.n++; }
    }
  }

  function needleCrystal(R) {
    var ft = new Int32Array(NN).fill(-1), s = new Float32Array(NN);
    var c = { ft: ft, s: s, steps: 100, alive: new Uint8Array(NN), n0: 0, n: 0, sym: 0 };
    var count = int(R, 1, 3), cx = 0, cy = 0;
    for (var m = 0; m < count; m++) {
      var th = R() * Math.PI, len = GR * (0.7 + R() * 0.75), w = 1 + R() * 1.4;
      var ox = (R() - 0.5) * GR * 0.5, oy = (R() - 0.5) * GR * 0.5;
      for (var t = -len; t <= len; t += 0.5) for (var o = -w; o <= w; o += 0.5) {
        var x = ox + cx + Math.cos(th) * t - Math.sin(th) * o, y = oy + cy + Math.sin(th) * t + Math.cos(th) * o;
        var r = Math.round(y / 1.5), q = Math.round(x / 1.732 - r / 2);
        if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) >= GR) continue;
        var i = idx(q, r);
        if (!c.alive[i]) { c.alive[i] = 1; ft[i] = Math.round(100 * (1 - Math.abs(t) / len)); s[i] = 1 + 0.05 * (1 - Math.abs(o) / w); c.n++; }
      }
    }
    c.n0 = c.n;
    return c;
  }

  function symmetry(c) {
    var a = c.alive, tot = 0, hit = 0;
    for (var k = 0; k < NN; k++) if (a[k]) {
      tot++;
      var j = k;
      for (var m = 1; m < 6; m++) { j = rot60(j); if (a[j]) hit++; }
    }
    return tot ? hit / (tot * 5) : 0;
  }

  /* Sublimation: the tips go first, then edges recede. Returns cells lost. */
  function erode(c, R) {
    var a = c.alive, kill = [], k, j;
    for (k = 0; k < NN; k++) if (a[k]) {
      var e = 0;
      for (j = 0; j < 6; j++) { var m = k + NB[j]; if (m < 0 || m >= NN || !a[m]) e++; }
      var p = e >= 5 ? 0.9 : e === 4 ? 0.5 : e === 3 ? 0.12 : e === 2 ? 0.015 : 0;
      if (p && R() < p) kill.push(k);
    }
    for (k = 0; k < kill.length; k++) a[kill[k]] = 0;
    c.n -= kill.length;
    return kill.length;
  }

  /* ---------- rendering a crystal to pixels ---------- */
  var MAPS = {};
  function pixMap(sc) {
    if (MAPS[sc]) return MAPS[sc];
    var W = Math.ceil(2 * 1.732 * GR * sc) + 4, h = W / 2, map = new Int32Array(W * W).fill(-1);
    for (var py = 0; py < W; py++) for (var px = 0; px < W; px++) {
      var x = (px - h) / sc, y = (py - h) / sc;
      var X = 1.732 / 3 * x - y / 3, Z = 2 / 3 * y, Y = -X - Z;
      var rx = Math.round(X), rz = Math.round(Z), ry = Math.round(Y);
      var dx = Math.abs(rx - X), dy = Math.abs(ry - Y), dz = Math.abs(rz - Z);
      if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) { /* y largest: nothing to fix */ } else rz = -rx - ry;
      if (Math.max(Math.abs(rx), Math.abs(rz), Math.abs(rx + rz)) >= GR) continue;
      map[py * W + px] = idx(rx, rz);
    }
    MAPS[sc] = { W: W, map: map };
    return MAPS[sc];
  }
  function paint(c, sc, kind) {
    var pm = pixMap(sc), W = pm.W, map = pm.map;
    if (!c.canvas || c.canvas.width !== W) { c.canvas = document.createElement('canvas'); c.canvas.width = c.canvas.height = W; }
    var ctx = c.canvas.getContext('2d'), img = ctx.createImageData(W, W), d = img.data;
    var shade = new Float32Array(NN), a = c.alive, rings = kind === 'plate' || kind === 'column', per = c.steps / 8;
    for (var k = 0; k < NN; k++) if (a[k]) {
      var e = 0;
      for (var j = 0; j < 6; j++) { var m = k + NB[j]; if (m < 0 || m >= NN || !a[m]) e++; }
      var t = c.ft[k] / (c.steps || 1);
      var rib = clamp((c.s[k] - 1) * 7, 0, 1);
      var b = 0.3 + 0.22 * rib + 0.55 * Math.min(1, e / 2) + 0.1 * (1 - t);
      if (rings) { var fr = (c.ft[k] / per) % 1; b += 0.09 * (Math.exp(-fr * fr * 50) + Math.exp(-(1 - fr) * (1 - fr) * 50)); }
      if (kind === 'column' && DIST[k] < GR * 0.18) b *= 0.55;
      shade[k] = Math.min(1, b);
    }
    for (var p = 0, o = 0; p < W * W; p++, o += 4) {
      var i = map[p];
      if (i >= 0 && a[i]) { var v = shade[i]; d[o] = 228 * v; d[o + 1] = 238 * v; d[o + 2] = 255 * v; d[o + 3] = 255; }
    }
    ctx.putImageData(img, 0, 0);
    return c.canvas;
  }

  /* ---------- the storm ---------- */
  var dayOffset = 0, W0, STORM, R0;
  function buildDay() {
    var d = dateFor(dayOffset), R = rng(seedFor(d));
    var site = SITES[int(R, 0, SITES.length - 1)];
    var year = int(R, site[2], site[3]);
    var dayOfMonth = int(R, 19, 30);
    var cold = site[4];
    // a front comes through: it starts mild and ends cold, or the reverse, or holds steady
    var shape = int(R, 0, 2);
    var T1 = -2 - R() * 6, T2 = cold + (R() - 0.5) * 6;
    if (shape === 1) { var tt = T1; T1 = T2; T2 = tt; }
    if (shape === 2) { T1 = cold * (0.55 + R() * 0.35); T2 = T1 + (R() - 0.5) * 6; }
    var sg0 = clamp(0.45 + site[5] + (R() - 0.5) * 0.4, 0.15, 0.9), ph = R() * 6.28, ph2 = R() * 6.28;
    var falls = [];
    for (var k = 0; k < FALLS; k++) {
      var f = k / (FALLS - 1);
      var T = T1 + (T2 - T1) * f + 2.2 * Math.sin(ph + k * 1.1) + (R() - 0.5) * 1.6;
      T = clamp(T, -26, -0.8);
      var sg = clamp(sg0 + 0.28 * Math.sin(ph2 + k * 0.8) + (R() - 0.5) * 0.18, 0.03, 0.98);
      var mins = 9 * 60 + Math.round(k * 52 + R() * 12);
      var heavy = clamp(0.25 + 0.6 * sg + (R() - 0.5) * 0.3, 0.1, 1);
      var hr = mins / 60, day = Math.max(0.06, Math.sin(Math.PI * (hr - 7.6) / 8.8));
      var light = day * (1 - 0.6 * heavy);
      falls.push({ T: T, sg: sg, mins: mins, heavy: heavy, light: light, correct: clamp(5 / light, 2, 110), seed: (R() * 4294967296) >>> 0 });
    }
    return { date: d, site: site, year: year, dom: dayOfMonth, falls: falls, rime: site[6] };
  }

  function fmtTime(m) { var h = Math.floor(m / 60), mm = m % 60; return (h > 12 ? h - 12 : h) + ':' + (mm < 10 ? '0' : '') + mm + (h >= 12 ? ' pm' : ' am'); }
  function fmtT(T) { return T.toFixed(0).replace('-', '−') + '°C (' + Math.round(T * 9 / 5 + 32) + '°F)'; }
  function skyWords(f) {
    var l = f.light, w = l > 0.55 ? 'bright overcast' : l > 0.35 ? 'grey' : l > 0.2 ? 'dull' : l > 0.1 ? 'gloomy' : 'nearly dark';
    var s = f.heavy > 0.75 ? ', snowing hard' : f.heavy > 0.45 ? ', steady snow' : ', light flurries';
    return w + s;
  }
  function humidWords(sg) { return sg < 0.25 ? 'dry' : sg < 0.5 ? 'moderate' : sg < 0.75 ? 'damp' : 'saturated'; }

  /* ---------- building the crystals of one fall ---------- */
  var queue = [], growing = null, board = [], fallNo = 0, state = 'idle', chosen = null, plates = [];
  function makeFall(fall) {
    var R = rng(fall.seed), out = [];
    for (var n = 0; n < 6; n++) {
      var T = fall.T, sg = fall.sg, flaw = 'whole', twoStage = null;
      var x = R();
      if (x < 0.22) flaw = 'broken';
      else if (x < 0.36) flaw = 'lopsided';
      else if (x < 0.36 + STORM.rime * 0.45) flaw = 'rimed';
      else if (x < 0.5 + STORM.rime * 0.45) flaw = 'clump';
      var h = habitOf(T + (R() - 0.5) * 2, clamp(sg + (R() - 0.5) * 0.14, 0, 1));
      if (R() < 0.3 && h[1] !== 'needle') {
        var h2 = habitOf(T + (R() < 0.5 ? -4 : 4) - (R() - 0.5) * 2, clamp(sg + (R() - 0.5) * 0.3, 0, 1));
        if (h2[1] !== 'needle' && h2[0] !== h[0]) twoStage = h2;
      }
      out.push({ habit: h, second: twoStage, flaw: flaw, rnd: (R() * 4294967296) >>> 0,
        size: clamp(h[4] * (0.65 + R() * 0.4), 0.25, 1), jb: (R() - 0.5) * 0.05, jg: 0.7 + R() * 0.7,
        x: 0, y: 0, rot: R() * Math.PI / 3, focus: 18 + R() * 64, c: null });
    }
    // lay them out on the board without overlapping much
    var BW = 640, BH = 380;
    for (n = 0; n < out.length; n++) {
      var it = out[n], best = null, bd = -1;
      for (var tries = 0; tries < 40; tries++) {
        var px = 70 + R() * (BW - 140), py = 66 + R() * (BH - 132), md = 1e9;
        for (var m = 0; m < n; m++) md = Math.min(md, Math.hypot(px - out[m].x, py - out[m].y));
        if (md > bd) { bd = md; best = [px, py]; }
      }
      it.x = best[0]; it.y = best[1];
    }
    return out;
  }
  function startGrowing(item) {
    var h = item.habit, R = rng(item.rnd);
    if (h[1] === 'needle') { item.c = needleCrystal(R); return null; }
    var tgt = Math.round(GR * MAXT * item.size);
    var p1 = [clamp(h[2] + item.jb, 0.25, 0.7), h[3] * item.jg], p2 = null, r2 = 0;
    if (item.second) { p2 = [clamp(item.second[2] + item.jb, 0.25, 0.7), item.second[3] * item.jg]; r2 = Math.round(tgt * (0.35 + R() * 0.3)); }
    // the slow fern-like growth needs a larger vapour level to finish in good time
    return new Grower(p1, p2, r2, tgt, item.flaw === 'lopsided' ? 0.06 + R() * 0.1 : 0);
  }
  function finishItem(item, g) {
    var R = rng(item.rnd ^ 0x777), c = g ? crystalFrom(g) : item.c, k;
    if (item.flaw === 'broken') {
      var th0 = int(R, 0, 5) * Math.PI / 3 + (R() - 0.5) * 0.3, r0 = GR * item.size * (0.25 + R() * 0.45), arms = R() < 0.3 ? 2 : 1;
      for (var a = 0; a < arms; a++) {
        var th = th0 + a * Math.PI / 3 * int(R, 1, 3);
        for (k = 0; k < NN; k++) if (c.alive[k]) {
          var x = 1.732 * (CQ[k] + CR[k] / 2), y = 1.5 * CR[k], rr = Math.hypot(x, y) / 1.5;
          var d = Math.atan2(y, x) - th; d = Math.atan2(Math.sin(d), Math.cos(d));
          if (rr > r0 && Math.abs(d) < 0.5) { c.alive[k] = 0; c.n--; }
        }
      }
      c.n0 = c.n;
    } else if (item.flaw === 'rimed') {
      var edges = [];
      for (k = 0; k < NN; k++) if (c.alive[k]) {
        for (var j = 0; j < 6; j++) { var m = k + NB[j]; if (!c.alive[m]) { edges.push(m); break; } }
      }
      var drops = int(R, 25, 90);
      for (var n = 0; n < drops && edges.length; n++) { var e = edges[int(R, 0, edges.length - 1)]; addBlob(c, CQ[e], CR[e], R() < 0.7 ? 1 : 2, c.steps); }
      c.n0 = c.n;
    } else if (item.flaw === 'clump') {
      // a smaller crystal of the same kind froze on to this one as they fell
      var oq = int(R, -GR / 2, GR / 2), or = int(R, -GR / 2, GR / 2), rad = Math.round(GR * item.size * 0.45);
      for (k = 0; k < NN; k++) if (c.alive[k] && DIST[k] <= rad) {
        var q = Math.round(CQ[k] * 0.55) + oq, r = Math.round(CR[k] * 0.55) + or;
        if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) >= GR - 1) continue;
        var i2 = idx(q, r); if (!c.alive[i2]) { c.alive[i2] = 1; c.ft[i2] = c.ft[k]; c.s[i2] = c.s[k]; c.n++; }
      }
      c.n0 = c.n;
    }
    c.sym = item.habit[1] === 'needle' ? 0.25 : symmetry(c);
    var ext = 1;
    for (k = 0; k < NN; k++) if (c.alive[k] && DIST[k] > ext) ext = DIST[k];
    item.mag = clamp(0.88 / (ext / GR), 1, 2.6);
    item.c = c;
    paint(c, 1, item.habit[1]);
  }

  /* ---------- the canvases ---------- */
  var bc = $('board'), bx = bc.getContext('2d'), vc = $('view'), vx = vc.getContext('2d');
  var velvet = null;
  function makeVelvet() {
    velvet = document.createElement('canvas'); velvet.width = 640; velvet.height = 380;
    var g = velvet.getContext('2d'), R = rng(77);
    g.fillStyle = '#07080c'; g.fillRect(0, 0, 640, 380);
    for (var n = 0; n < 2600; n++) { g.fillStyle = 'rgba(40,44,60,' + (R() * 0.25).toFixed(3) + ')'; g.fillRect(R() * 640, R() * 380, 1, 1 + R() * 2); }
  }
  function drawBoard() {
    if (!velvet) makeVelvet();
    bx.drawImage(velvet, 0, 0);
    if (!board.length) {
      bx.fillStyle = 'rgba(190,200,220,.5)'; bx.font = '15px Georgia, serif'; bx.textAlign = 'center';
      bx.fillText(state === 'growing' ? 'The flakes are landing…' : state === 'done' ? 'The storm is over.' : 'The board is out of the snow, kept cold on the shed shelf.', 320, 196);
      bx.textAlign = 'left';
      return;
    }
    for (var n = 0; n < board.length; n++) {
      var it = board[n]; if (!it.c || !it.c.canvas) continue;
      var dia = 120 * it.size + 30, cv = it.c.canvas;
      bx.save(); bx.translate(it.x, it.y); bx.rotate(it.rot);
      bx.globalAlpha = it.gone ? 0.18 : 1;
      bx.drawImage(cv, -dia / 2, -dia / 2, dia, dia);
      bx.restore();
      if (it === hover && !it.gone && state === 'board') {
        bx.strokeStyle = 'rgba(255,213,106,.7)'; bx.lineWidth = 1.5;
        bx.beginPath(); bx.arc(it.x, it.y, dia * 0.42, 0, 7); bx.stroke();
      }
    }
    if (state === 'growing') {
      bx.fillStyle = 'rgba(190,200,220,.6)'; bx.font = '13px Georgia, serif';
      bx.fillText('More are landing…', 14, 366);
    }
  }
  var hover = null;
  function itemAt(e) {
    var r = bc.getBoundingClientRect(), x = (e.clientX - r.left) * 640 / r.width, y = (e.clientY - r.top) * 380 / r.height, best = null, bd = 1e9;
    for (var n = 0; n < board.length; n++) {
      var it = board[n], d = Math.hypot(x - it.x, y - it.y);
      if (it.c && !it.gone && d < (120 * it.size + 30) * 0.45 && d < bd) { bd = d; best = it; }
    }
    return best;
  }
  bc.addEventListener('mousemove', function (e) { if (state !== 'board') return; var h = itemAt(e); if (h !== hover) { hover = h; bc.style.cursor = h ? 'pointer' : 'default'; drawBoard(); } });
  bc.addEventListener('click', function (e) { if (state !== 'board') return; var it = itemAt(e); if (it) pick(it); });

  /* the microscope view: the crystal, blurred by focus, eroding as you watch */
  function viewSc(it) { return Math.round(1.6 * (it.mag || 1) * 2.5) / 2.5; }
  function blurFor(it) { return Math.abs(+$('sFocus').value - it.focus) * 0.11; }
  function drawView(plateMode) {
    vx.fillStyle = '#000'; vx.fillRect(0, 0, 480, 480);
    if (!chosen) {
      vx.fillStyle = 'rgba(190,200,220,.45)'; vx.font = '14px Georgia, serif'; vx.textAlign = 'center';
      vx.fillText('Lift a crystal on to the slide to see it here.', 240, 244); vx.textAlign = 'left';
      return;
    }
    var cv = chosen.c.canvas, size = 470 * (chosen.mag || 1);
    vx.save(); vx.translate(240, 240); vx.rotate(chosen.rot);
    var b = blurFor(chosen);
    vx.filter = b > 0.15 ? 'blur(' + b.toFixed(2) + 'px)' : 'none';
    vx.drawImage(cv, -size / 2, -size / 2, size, size);
    vx.filter = 'none'; vx.restore();
    // the eyepiece circle
    vx.strokeStyle = 'rgba(80,90,110,.5)'; vx.lineWidth = 1; vx.beginPath(); vx.arc(240, 240, 236, 0, 7); vx.stroke();
  }

  /* ---------- the plate ---------- */
  function plateCanvas(p, size) {
    var cv = document.createElement('canvas'); cv.width = cv.height = size;
    var g = cv.getContext('2d'), gain = Math.pow(2, p.stops);
    var fog = clamp(0.015 * gain * gain, 0, 0.55);
    g.fillStyle = 'rgb(' + Math.round(fog * 255) + ',' + Math.round(fog * 255) + ',' + Math.round(fog * 262) + ')';
    g.fillRect(0, 0, size, size);
    g.save(); g.translate(size / 2, size / 2); g.rotate(p.rot);
    var parts = [];
    if (p.blur > 0.15) parts.push('blur(' + (p.blur * size / 480).toFixed(2) + 'px)');
    parts.push('brightness(' + clamp(gain, 0.08, 4).toFixed(2) + ')');
    if (gain > 1.4) parts.push('contrast(' + clamp(1 / Math.sqrt(gain), 0.35, 1).toFixed(2) + ')');
    g.filter = parts.join(' ');
    var ps = size * 0.98 * (p.mag || 1);
    g.drawImage(p.img, -ps / 2, -ps / 2, ps, ps);
    g.restore();
    // a vignette and a few emulsion specks
    var vg = g.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = vg; g.fillRect(0, 0, size, size);
    return cv;
  }

  /* ---------- the run of play ---------- */
  var meltTimer = null, meltAcc = 0, lastT = 0, meltR = null, exposing = false;
  function meltRate(T) { return clamp(0.16 * Math.exp((T + 15) / 4.5), 0.04, 4); }   // erosion steps per second

  function setButtons() {
    var f = STORM.falls[fallNo];
    $('bFall').disabled = !(state === 'idle');
    $('bFall').innerHTML = state === 'done' ? 'The storm is over<small>Change the day below for another storm.</small>' :
      'Hold the board out' + (f ? ' — ' + fmtTime(f.mins) : '') + '<small>Fall ' + Math.min(fallNo + 1, FALLS) + ' of ' + FALLS + '. A few seconds in the snow, then back under the roof.</small>';
    $('bSkip').disabled = !(state === 'board' || state === 'slide');
    $('bExpose').disabled = state !== 'slide';
    $('sFocus').disabled = state !== 'slide';
    $('sExp').disabled = state !== 'slide';
    $('bBack').disabled = state !== 'slide';
  }
  function hud() {
    var f = STORM.falls[Math.min(fallNo, FALLS - 1)];
    $('hTime').textContent = state === 'done' ? 'dusk' : fmtTime(f.mins);
    $('hTemp').textContent = fmtT(f.T);
    $('hHum').textContent = humidWords(f.sg);
    $('hSky').textContent = skyWords(f);
    if (chosen) {
      $('hHabit').textContent = chosen.habit[0] + (chosen.second ? ', then ' + chosen.second[0] : '');
      var left = chosen.c.n / chosen.c.n0;
      $('hLeft').textContent = Math.round(left * 100) + '% of it left';
      $('hLeftBox').className = left < 0.7 ? 'lit' : '';
    } else { $('hHabit').textContent = '—'; $('hLeft').textContent = '—'; $('hLeftBox').className = ''; }
    $('hPlates').textContent = plates.filter(function (p) { return p.score >= 70; }).length + ' album · ' + plates.length + ' exposed';
  }
  function expSecs() { var v = +$('sExp').value; return Math.round(Math.pow(2, v / 10) * 10) / 10; }
  function showExp() { var s = expSecs(); $('oExp').textContent = (s < 10 ? s.toFixed(1) : Math.round(s)) + ' s'; }
  function showFocus() { $('oFocus').textContent = (+$('sFocus').value).toFixed(0); if (chosen && state === 'slide') drawView(); }

  function holdOut() {
    if (state !== 'idle') return;
    state = 'growing'; board = makeFall(STORM.falls[fallNo]); queue = board.slice(); growing = null; hover = null;
    $('msg').innerHTML = '';
    setButtons(); hud(); drawBoard(); markDiagram();
    requestAnimationFrame(growTick);
  }
  function growTick() {
    if (state !== 'growing') return;
    var t0 = performance.now();
    while (performance.now() - t0 < 14) {
      if (!growing) {
        if (!queue.length) {
          state = 'board'; setButtons(); drawBoard();
          var f = STORM.falls[fallNo];
          $('msg').innerHTML = '<b>' + board.length + ' crystals on the board.</b> ' + esc(fallWords(f)) + ' Pick the best one to lift on to the slide; the rest will sublimate away.';
          return;
        }
        var it = queue.shift(); growing = { it: it, g: startGrowing(it) };
        if (!growing.g) { finishItem(it, null); growing = null; drawBoard(); continue; }
      }
      growing.g.run(20);
      if (growing.g.done) { finishItem(growing.it, growing.g); growing = null; drawBoard(); }
    }
    requestAnimationFrame(growTick);
  }
  function fallWords(f) {
    var h = habitOf(f.T, f.sg)[0];
    return 'At ' + fmtT(f.T) + ' in ' + humidWords(f.sg) + ' air the cloud should be making mostly ' + h + 's.';
  }

  function pick(it) {
    chosen = it; it.gone = true; state = 'slide'; meltR = rng(it.rnd ^ 0x51ab); meltAcc = 0; lastT = performance.now();
    // what is left on the board is gone before you look back
    $('sFocus').value = 50; showFocus();
    paint(chosen.c, viewSc(chosen), chosen.habit[1]);
    setButtons(); drawBoard(); drawView(); hud();
    $('msg').innerHTML = 'On the slide: a <b>' + esc(it.habit[0]) + '</b>. Rack the focus until the edges are sharp, judge the light, and expose before it wastes away. It sublimates faster the warmer the shed.';
    if (it.second) $('msg').innerHTML = 'On the slide: a <b>' + esc(it.habit[0]) + '</b> that finished its fall as a <b>' + esc(it.second[0]) + '</b>, having dropped through a second layer of cloud. Rack the focus until the edges are sharp, judge the light, and expose before it wastes away.';
    loopMelt();
  }
  function loopMelt() {
    if (meltTimer) cancelAnimationFrame(meltTimer);
    meltTimer = requestAnimationFrame(function step(now) {
      if (state !== 'slide' && state !== 'exposing') return;
      var dt = Math.min(0.25, (now - lastT) / 1000); lastT = now;
      var f = STORM.falls[fallNo];
      meltAcc += dt * meltRate(f.T) * (state === 'exposing' ? expSpeed : 1);
      var changed = false;
      while (meltAcc >= 1) { meltAcc -= 1; erode(chosen.c, meltR); changed = true; }
      if (changed) { paint(chosen.c, viewSc(chosen), chosen.habit[1]); drawView(); hud(); }
      if (state === 'exposing') {
        expDone += dt * expSpeed;
        $('expBar').style.width = Math.min(100, expDone / expTotal * 100) + '%';
        if (expDone >= expTotal) { finishPlate(); return; }
      }
      if (chosen.c.n < chosen.c.n0 * 0.18 && state === 'slide') {
        $('msg').innerHTML = '<b>It has gone.</b> Nothing left on the slide but a smear of water vapour. The next fall will bring more.';
        plates.push({ fall: fallNo, score: 0, lost: true, habit: chosen.habit, f: STORM.falls[fallNo] });
        endFall(); return;
      }
      meltTimer = requestAnimationFrame(step);
    });
  }
  var expTotal = 0, expDone = 0, expSpeed = 6;
  function expose() {
    if (state !== 'slide') return;
    expTotal = expSecs(); expDone = 0; expSpeed = Math.max(4, expTotal / 6);   // a long exposure still only takes a few seconds to watch
    state = 'exposing'; setButtons();
    $('expWrap').style.display = 'block'; $('expBar').style.width = '0%';
    $('msg').innerHTML = 'The cap is off: <b>' + expSecs() + ' seconds</b>. Hold your breath — and the crystal keeps wasting while the plate drinks in the light.';
  }
  function finishPlate() {
    $('expWrap').style.display = 'none';
    var f = STORM.falls[fallNo], c = chosen.c;
    var stops = Math.log(expTotal / f.correct) / Math.LN2;
    var blur = blurFor(chosen);
    var sym = symmetry(c), left = c.n / c.n0;
    var symF = clamp((sym - 0.2) / 0.7, 0, 1);
    var detF = Math.pow(clamp(left, 0, 1), 1.6);
    var focF = Math.exp(-Math.pow(blur / 0.9, 2));
    var expF = Math.exp(-stops * stops / 1.1);
    var sizeF = 0.7 + 0.3 * chosen.size;
    var score = Math.round(100 * symF * detF * focF * expF * sizeF);
    var img = document.createElement('canvas'); img.width = img.height = c.canvas.width; img.getContext('2d').drawImage(c.canvas, 0, 0);
    var p = { fall: fallNo, score: score, habit: chosen.habit, second: chosen.second, f: f, stops: stops, blur: blur, rot: chosen.rot, img: img, mag: chosen.mag || 1,
      sym: sym, left: left, flaw: chosen.flaw, secs: expTotal };
    plates.push(p);
    var faults = [];
    if (symF < 0.6) faults.push(chosen.flaw === 'broken' ? 'an arm is snapped off' : chosen.flaw === 'clump' ? 'another crystal is frozen on to it' : chosen.flaw === 'lopsided' ? 'it grew lopsided' : chosen.habit[1] === 'needle' ? 'needles never make a pattern' : 'it is not symmetrical');
    if (chosen.flaw === 'rimed' && symF < 0.85) faults.push('rime droplets spoil the outline');
    if (detF < 0.7) faults.push('the fine tips had sublimated away');
    if (focF < 0.7) faults.push('the focus was soft');
    if (stops > 0.8) faults.push('the plate is over-exposed by ' + stops.toFixed(1) + ' stops');
    if (stops < -0.8) faults.push('the plate is under-exposed by ' + (-stops).toFixed(1) + ' stops');
    var verdict = score >= 70 ? 'A plate for the album.' : score >= 40 ? 'A fair plate.' : 'A spoiled plate.';
    $('msg').innerHTML = '<b>' + verdict + '</b> Plate ' + plates.length + ' scores ' + score + '. ' +
      (faults.length ? 'In the darkroom: ' + esc(faults.join('; ')) + '.' : 'Sharp, whole, symmetrical and well exposed.') +
      ' The light wanted about ' + Math.round(f.correct) + ' seconds.';
    endFall();
  }
  function endFall() {
    if (meltTimer) cancelAnimationFrame(meltTimer);
    chosen = null; board.forEach(function (b) { b.gone = true; });
    fallNo++;
    state = fallNo >= FALLS ? 'done' : 'idle';
    if (state === 'done') board = [];
    drawBoard(); drawView(); setButtons(); hud(); drawAlbum();
    if (state === 'done') finale();
  }
  function skip() {
    if (state === 'board' || state === 'slide') {
      plates.push({ fall: fallNo, score: 0, skipped: true, habit: habitOf(STORM.falls[fallNo].T, STORM.falls[fallNo].sg), f: STORM.falls[fallNo] });
      $('msg').innerHTML = 'You let that fall go and brush the board clean.';
      endFall();
    }
  }
  function back() {
    // put it down and pick another: it is gone, but the others are still there, a little worse for the wait
    if (state !== 'slide') return;
    if (meltTimer) cancelAnimationFrame(meltTimer);
    var f = STORM.falls[fallNo];
    board.forEach(function (b) {
      if (!b.gone && b.c) { var n = Math.round(1 + meltRate(f.T) * 3); var R = rng(b.rnd ^ 0x2222); for (var k = 0; k < n; k++) erode(b.c, R); b.c.n0 = Math.max(b.c.n, b.c.n0 * 0.9); paint(b.c, 1, b.habit[1]); }
    });
    chosen = null; state = 'board';
    if (!board.some(function (b) { return !b.gone; })) { skip(); return; }
    setButtons(); drawBoard(); drawView(); hud();
    $('msg').innerHTML = 'You brush that one off the slide. The others have been wasting on the board while you looked.';
  }

  /* ---------- the album ---------- */
  function drawAlbum() {
    var el = $('album'), html = '';
    for (var k = 0; k < FALLS; k++) {
      var p = plates[k], f = STORM.falls[k];
      html += '<figure class="pl' + (p && p.score >= 70 ? ' keep' : '') + '"><div class="pc" id="pc' + k + '">' +
        (!p ? '<span>' + fmtTime(f.mins) + '</span>' : p.skipped ? '<span>let go</span>' : p.lost ? '<span>gone</span>' : '') + '</div><figcaption>' +
        (p && p.img ? '<b>' + p.score + '</b> ' + esc(p.habit[0]) : p ? esc(fmtTime(f.mins)) : '&nbsp;') + '</figcaption></figure>';
    }
    el.innerHTML = html;
    for (k = 0; k < plates.length; k++) if (plates[k].img) {
      var cv = plateCanvas(plates[k], 150); cv.className = 'pimg';
      $('pc' + k).appendChild(cv);
    }
  }
  function finale() {
    var real = plates.filter(function (p) { return p.img; });
    var keep = real.filter(function (p) { return p.score >= 70; });
    var best = real.slice().sort(function (a, b) { return b.score - a.score; })[0];
    var tot = real.reduce(function (s, p) { return s + p.score; }, 0);
    var v = $('verdict');
    v.className = 'verdict ' + (keep.length >= 3 ? 'good' : 'warn');
    v.innerHTML = '<p><b>Dusk at ' + esc(STORM.site[0]) + '.</b> ' + real.length + ' plates exposed, ' + keep.length + ' good enough for the album, ' + tot + ' points in all.</p>' +
      (best ? '<p>The best of the day: a <b>' + esc(best.habit[0]) + '</b> at ' + fmtTime(best.f.mins) + ', ' + fmtT(best.f.T) + ', scoring ' + best.score + '.</p>' : '<p>Not one plate today. The snow will come again.</p>') +
      '<p>' + (keep.length >= 5 ? 'A day to write up in the notebook: a whole page of the album from one storm.' : keep.length >= 3 ? 'A good storm. Most days give one or two; some give none at all.' : 'A hard day. The perfect ones are rare, and they never wait.') + '</p>';
  }

  /* ---------- the habit diagram and the cloud chamber ---------- */
  var dc = $('diagram'), dx = dc.getContext('2d'), lc = $('lab'), lx = lc.getContext('2d');
  var DW = 480, DH = 300, DL = 44, DR = 12, DT = 14, DB = 34;
  function dX(T) { return DL + (-T) / 25 * (DW - DL - DR); }
  function dY(sg) { return DH - DB - sg * (DH - DT - DB); }
  var REG_COL = { plate: 'rgba(120,170,230,.22)', star: 'rgba(160,140,240,.24)', dendrite: 'rgba(240,200,120,.25)', column: 'rgba(120,220,190,.2)', needle: 'rgba(240,140,140,.25)' };
  function drawDiagram() {
    dx.fillStyle = '#0b0f1a'; dx.fillRect(0, 0, DW, DH);
    for (var T = -0.25; T > -25; T -= 0.5) for (var sg = 0.0125; sg < 1; sg += 0.025) {
      var h = habitOf(T, sg);
      dx.fillStyle = REG_COL[h[1]]; dx.fillRect(dX(T + 0.25), dY(sg + 0.0125), dX(T - 0.25) - dX(T + 0.25) + 0.5, dY(sg - 0.0125) - dY(sg + 0.0125) + 0.5);
    }
    dx.strokeStyle = 'rgba(160,170,190,.4)'; dx.lineWidth = 1; dx.strokeRect(DL, DT, DW - DL - DR, DH - DT - DB);
    dx.fillStyle = 'rgba(190,200,220,.75)'; dx.font = '10px ui-monospace, Menlo, monospace';
    for (T = 0; T >= -25; T -= 5) { dx.fillText((T ? '−' + (-T) : '0') + '°', dX(T) - 8, DH - DB + 14); }
    dx.fillText('temperature in the cloud, °C', DL + 120, DH - 6);
    dx.save(); dx.translate(12, DH / 2 + 50); dx.rotate(-Math.PI / 2); dx.fillText('dry  →  saturated', 0, 0); dx.restore();
    dx.font = '11px Georgia, serif'; dx.fillStyle = 'rgba(230,235,245,.85)';
    dx.fillText('plates', dX(-1.2), dY(0.2)); dx.fillText('columns', dX(-5.6), dY(0.2)); dx.fillText('needles', dX(-4.4), dY(0.85));
    dx.fillText('plates', dX(-10.3), dY(0.12)); dx.fillText('stars', dX(-10.6), dY(0.82));
    dx.fillText('dendrites', dX(-13.4), dY(0.66)); dx.fillText('plates', dX(-19.5), dY(0.14)); dx.fillText('stars', dX(-19.5), dY(0.82));
    markDiagram(true);
  }
  function markDiagram(noClear) {
    if (!noClear) return drawDiagram();
    var pts = STORM.falls.slice(0, Math.min(FALLS, fallNo + (state === 'idle' ? 0 : 1)));
    dx.strokeStyle = 'rgba(255,213,106,.6)'; dx.lineWidth = 1.2; dx.beginPath();
    pts.forEach(function (f, k) { if (k) dx.lineTo(dX(f.T), dY(f.sg)); else dx.moveTo(dX(f.T), dY(f.sg)); });
    dx.stroke();
    pts.forEach(function (f, k) {
      dx.fillStyle = '#ffd56a'; dx.beginPath(); dx.arc(dX(f.T), dY(f.sg), 4, 0, 7); dx.fill();
      dx.fillStyle = '#0b0f1a'; dx.font = '600 8px ui-monospace, Menlo, monospace'; dx.fillText(String(k + 1), dX(f.T) - 2.5, dY(f.sg) + 3);
    });
    if (labPt) { dx.strokeStyle = '#fff'; dx.lineWidth = 1.5; dx.beginPath(); dx.arc(dX(labPt[0]), dY(labPt[1]), 6, 0, 7); dx.stroke(); }
  }
  var labPt = null, labG = null, labItem = null, labRaf = null;
  dc.addEventListener('click', function (e) {
    var r = dc.getBoundingClientRect(), x = (e.clientX - r.left) * DW / r.width, y = (e.clientY - r.top) * DH / r.height;
    var T = -clamp((x - DL) / (DW - DL - DR) * 25, 0.3, 24.8), sg = clamp((DH - DB - y) / (DH - DT - DB), 0.01, 0.99);
    growLab(T, sg);
  });
  function growLab(T, sg) {
    labPt = [T, sg]; drawDiagram();
    var h = habitOf(T, sg);
    labItem = { habit: h, second: null, flaw: 'whole', rnd: 12345, size: Math.max(0.5, h[4]), jb: 0, jg: 1, c: null };
    $('labOut').textContent = 'Growing a ' + h[0] + ' at ' + fmtT(T) + ', ' + humidWords(sg) + ' air…';
    labG = startGrowing(labItem);
    if (labRaf) cancelAnimationFrame(labRaf);
    if (!labG) { finishItem(labItem, null); drawLab(); $('labOut').textContent = 'A ' + h[0] + ' at ' + fmtT(T) + ': needles grow long and thin and lie every which way.'; return; }
    labRaf = requestAnimationFrame(function step() {
      var t0 = performance.now();
      while (performance.now() - t0 < 12 && !labG.done) labG.run(6);
      labItem.c = crystalFrom(labG); paint(labItem.c, 1, h[1]); drawLab();
      if (!labG.done) labRaf = requestAnimationFrame(step);
      else $('labOut').textContent = 'A ' + h[0] + ' at ' + fmtT(T) + ', ' + humidWords(sg) + ' air: ' + labG.step + ' steps of the automaton.';
    });
  }
  function drawLab() {
    lx.fillStyle = '#000'; lx.fillRect(0, 0, 300, 300);
    if (labItem && labItem.c && labItem.c.canvas) lx.drawImage(labItem.c.canvas, 4, 4, 292, 292);
  }

  /* ---------- day handling ---------- */
  function load() {
    STORM = buildDay(); fallNo = 0; state = 'idle'; board = []; chosen = null; plates = []; labPt = null;
    if (meltTimer) cancelAnimationFrame(meltTimer);
    var s = STORM.site;
    $('pWho').textContent = s[1] + ' · ' + STORM.dom + ' December ' + STORM.year;
    $('pName').textContent = s[0].charAt(0).toUpperCase() + s[0].slice(1);
    $('pBlurb').textContent = s[7];
    var a = STORM.falls[0], z = STORM.falls[FALLS - 1];
    var lo = Math.min.apply(null, STORM.falls.map(function (f) { return f.T; })), hi = Math.max.apply(null, STORM.falls.map(function (f) { return f.T; }));
    $('facts').innerHTML =
      '<div class="crew"><b>The storm</b>' + (a.T > z.T + 3 ? 'Turning colder through the day' : z.T > a.T + 3 ? 'Turning milder through the day' : 'Holding steady') + ', ' + fmtT(hi) + ' to ' + fmtT(lo) + '</div>' +
      '<div class="crew"><b>The air</b>' + (STORM.falls.reduce(function (s, f) { return s + f.sg; }, 0) / FALLS > 0.55 ? 'Damp, heavy cloud' : 'Fairly dry cloud') + '</div>' +
      '<div class="crew"><b>Rime</b>' + (STORM.rime > 0.35 ? 'Common: the cloud is full of supercooled droplets' : 'Now and then') + '</div>' +
      '<div class="crew"><b>The camera</b>A bellows camera on a microscope, glass plates, a black board</div>';
    var dl = STORM.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('msg').innerHTML = 'The snow has started. Hold the board out when you are ready; there will be ' + FALLS + ' falls worth catching before dark.';
    $('expWrap').style.display = 'none';
    setButtons(); hud(); drawBoard(); drawView(); drawAlbum(); drawDiagram(); drawLab();
    $('labOut').textContent = 'Click anywhere on the diagram to grow a crystal in those conditions.';
    showExp();
  }

  $('bFall').addEventListener('click', holdOut);
  $('bSkip').addEventListener('click', skip);
  $('bBack').addEventListener('click', back);
  $('bExpose').addEventListener('click', expose);
  $('sFocus').addEventListener('input', showFocus);
  $('sExp').addEventListener('input', showExp);
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      if (e.key !== 'Enter') return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      if (state === 'idle') { e.preventDefault(); holdOut(); }
      else if (state === 'slide') { e.preventDefault(); expose(); }
    }
  });
  $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); });
  $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); });
  $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); });

  load();
})();
