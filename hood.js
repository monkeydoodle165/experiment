/* Drift — The Hood
   Twelfth Day at Haxey. The Hood is thrown up on the hill and goes wherever the sway goes, a ring of men around it,
   each working round to the side opposite his pub and pushing inwards. Men in the inner rings push hardest; men on the
   wrong side only lean. Heaving together is stronger but blows a crowd. Mud, slope and hedges slow the sway, a hedge
   leant on long enough gives way, and the nearer the sway comes to a pub the more of its regulars come out. You drink
   at one of the four pubs: choose when your lads heave, where they aim, and when to send for more.
   The day's number picks the year, the weather, the fields and hedges, the pubs and which one is yours. */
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
    var h = s ^ 0x48a0d6b1;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x7a05) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function pick(R, a) { return a[Math.floor(R() * a.length)]; }
  function shuffle(R, a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function hyp(x, y) { return Math.sqrt(x * x + y * y); }
  function fmtClock(t) {
    var m = Math.floor(15 * 60 + t), h = Math.floor(m / 60) % 24, mm = m % 60;
    var h12 = h % 12 || 12;
    return h12 + ':' + (mm < 10 ? '0' : '') + mm + (h < 12 ? ' am' : ' pm');
  }
  var COMPASS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  function compass(x, y) { var a = Math.atan2(y, x); return COMPASS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]; }

  /* ---------- the ground ---------- */
  var W = 96, H = 64, CS = 4, MW = W * CS, MH = H * CS;   // 384 m by 256 m of fields
  var CX = MW / 2, CY = MH / 2;
  var B = 36, SLOTS = 2;        // bins round the sway, men per bin per ring
  var VMAX = 12;                // m per (game) minute, if every man pushed the same way
  var VCAP = 4, FOOT = 0.75;     // fastest a sway goes; how much footing the losing side loses
  var KG = 3.2;                 // how much the slope helps, m/min per unit gradient
  var HEDGE_BREAK = 5;          // metres of shove a hedge takes before it goes
  var WIN_R = 7;                // the landlord's reach from his step, near enough
  var HEAVE = 1.5, DRAIN = 0.08, RECOVER = 0.12;   // a heave adds up to HEAVE times a man's push, fresh

  var GROUNDS = [
    { k: 'plough', name: 'ploughland', drag: 1.8, frost: 1.2, col: '#5e4731', col2: '#4f3b29', p: 0.34 },
    { k: 'pasture', name: 'old pasture', drag: 1.15, frost: 1.05, col: '#4f6a3c', col2: '#496236', p: 0.26 },
    { k: 'stubble', name: 'stubble', drag: 1.3, frost: 1.1, col: '#8a7a50', col2: '#7a6b45', p: 0.2 },
    { k: 'wheat', name: 'winter wheat', drag: 1.5, frost: 1.15, col: '#5b7246', col2: '#64804c', p: 0.2 }
  ];
  var LANE = { k: 'lane', name: 'the lane', drag: 0.8, frost: 0.75, col: '#948b77' };

  var WEATHER = [
    { k: 'frost', name: 'a hard frost', mud: 0, blurb: 'The ground is iron-hard and the ploughland, for once, will carry a crowd. Breath hangs over the field.' },
    { k: 'rain', name: 'thaw and rain', mud: 0.45, blurb: 'It has rained since dinner-time and the ploughland is ankle-deep already. It will be knee-deep by dark.' },
    { k: 'fog', name: 'fog off the Isle', mud: 0.15, blurb: 'Fog has come up off the carrs and the far hedges are grey shapes. The sway will steam into it.' },
    { k: 'snow', name: 'snow lying', mud: 0.2, blurb: 'There is snow on the fields, trodden to slush at the gateways, and the sway will leave a brown road across the white.' },
    { k: 'dry', name: 'dry and grey', mud: 0.08, blurb: 'A grey still afternoon, dry for January. The mud is only the usual mud.' }
  ];

  var PUBS = ['The Plough', 'The Black Bull', 'The Wheatsheaf', 'The Blue Bell', 'The Fleece', 'The Nag\u2019s Head',
    'The Rose and Crown', 'The Three Horseshoes', 'The Barley Mow', 'The Green Man', 'The Sun', 'The Bay Horse'];
  var LANDLORDS = ['Tom Brumby', 'Walter Maw', 'Jack Cressey', 'Harry Sanderson', 'Fred Oxley', 'Sam Tonge', 'Will Barnard',
    'George Coggon', 'Albert Pashley', 'Ernest Wressle', 'Isaac Maltby', 'Joe Tindall'];
  var COLS = ['#e8705a', '#6fa0ea', '#86c97e', '#d9b24a'];

  var day = null, offset = 0, S = null;
  var field, ground, lane, hedgeE, hedgeS, pressE, pressS, gaps;

  function cellOf(x, y) { return clamp(Math.floor(y / CS), 0, H - 1) * W + clamp(Math.floor(x / CS), 0, W - 1); }
  function dragAt(c) {
    var g = lane[c] ? LANE : GROUNDS[ground[c]];
    var base = day.weather.k === 'frost' ? g.frost : g.drag;
    return base + day.weather.mud * (lane[c] ? 0.3 : (g.k === 'plough' ? 1.3 : 1));
  }
  function heightAt(x, y) {
    var dx = x - day.hill.x, dy = y - day.hill.y;
    return day.hill.h * Math.exp(-(dx * dx + dy * dy) / (2 * day.hill.s * day.hill.s)) + day.tilt.x * x + day.tilt.y * y;
  }
  function gradAt(x, y) {
    var dx = x - day.hill.x, dy = y - day.hill.y, s2 = day.hill.s * day.hill.s;
    var e = day.hill.h * Math.exp(-(dx * dx + dy * dy) / (2 * s2));
    return { x: -e * dx / s2 + day.tilt.x, y: -e * dy / s2 + day.tilt.y };
  }
  function hedgeBetween(c, n) {
    if (n === c + 1) return hedgeE[c] === 1;
    if (n === c - 1) return hedgeE[n] === 1;
    if (n === c + W) return hedgeS[c] === 1;
    if (n === c - W) return hedgeS[n] === 1;
    return false;
  }
  function anyHedge(c, n) {   // intact or broken: used to tell a broken gap from open ground when drawing
    if (n === c + 1) return hedgeE[c] > 0;
    if (n === c + W) return hedgeS[c] > 0;
    return false;
  }

  /* ---------- building the day ---------- */
  function buildDay(off) {
    var d = dateFor(off), R = rng(seedFor(d));
    day = { date: d, R: R };
    day.year = int(R, 1880, 1935);
    if (d.getMonth() === 0 && d.getDate() === 6) day.year = 1880 + (d.getFullYear() % 56);
    day.weather = pick(R, WEATHER);
    day.wind = R() * Math.PI * 2;

    // fields: enclosure-style rectangles, split and split again
    field = new Int16Array(W * H); ground = new Uint8Array(W * H); lane = new Uint8Array(W * H);
    hedgeE = new Uint8Array(W * H); hedgeS = new Uint8Array(W * H);
    pressE = new Float32Array(W * H); pressS = new Float32Array(W * H);
    var rects = [], todo = [{ x: 0, y: 0, w: W, h: H }];
    while (todo.length) {
      var r = todo.pop();
      if (r.w * r.h < 170 || (r.w < 16 && r.h < 16)) { rects.push(r); continue; }
      if (r.w > r.h * 1.2 || (r.w >= r.h / 1.2 && R() < 0.5)) {
        var cx = Math.round(r.w * (0.33 + R() * 0.34));
        todo.push({ x: r.x, y: r.y, w: cx, h: r.h }, { x: r.x + cx, y: r.y, w: r.w - cx, h: r.h });
      } else {
        var cy = Math.round(r.h * (0.33 + R() * 0.34));
        todo.push({ x: r.x, y: r.y, w: r.w, h: cy }, { x: r.x, y: r.y + cy, w: r.w, h: r.h - cy });
      }
    }
    day.fields = rects.map(function (r, i) {
      var u = R(), g = 0, acc = 0;
      for (var j = 0; j < GROUNDS.length; j++) { acc += GROUNDS[j].p; if (u < acc) { g = j; break; } }
      for (var y = r.y; y < r.y + r.h; y++) for (var x = r.x; x < r.x + r.w; x++) { field[y * W + x] = i; ground[y * W + x] = g; }
      r.g = g; r.stripe = R() < 0.5;
      return r;
    });

    // the hill the Hood is thrown up on, and the lie of the land
    day.hill = { x: CX + (R() - 0.5) * 30, y: CY + (R() - 0.5) * 20, h: 9 + R() * 6, s: 95 + R() * 30 };
    var ta = R() * Math.PI * 2, tm = 0.006 + R() * 0.012;
    day.tilt = { x: Math.cos(ta) * tm, y: Math.sin(ta) * tm };
    day.start = { x: day.hill.x, y: day.hill.y };

    // four pubs round the edge of the fields
    var names = shuffle(R, PUBS), lords = shuffle(R, LANDLORDS);
    day.pubs = [];
    for (var k = 0; k < 4; k++) {
      var a = Math.PI / 4 + k * Math.PI / 2 + (R() - 0.5) * 0.6;
      var px = clamp(CX + Math.cos(a) * 172, 16, MW - 16), py = clamp(CY + Math.sin(a) * 112, 16, MH - 16);
      var pub = { name: names[k], lord: lords[k], x: px, y: py, col: COLS[k], a: a };
      pub.d0 = hyp(px - day.start.x, py - day.start.y);
      pub.base = Math.round(26 + R() * 8 + (pub.d0 - 140) / 6);
      pub.hi = 0.7 + R() * 0.25; pub.lo = 0.08 + R() * 0.2;
      pub.callAt = 50 + R() * 120;
      day.pubs.push(pub);
    }
    day.mine = int(R, 0, 3);

    // a lane from each pub up towards the hill, stopping short of the Hood field
    day.lanes = day.pubs.map(function (p) {
      var sx = day.start.x + Math.cos(p.a) * (38 + R() * 16), sy = day.start.y + Math.sin(p.a) * (30 + R() * 14);
      var mx = (sx + p.x) / 2, my = (sy + p.y) / 2, nx = -(p.y - sy), ny = p.x - sx, nl = hyp(nx, ny) || 1, bend = (R() - 0.5) * 70;
      mx += nx / nl * bend; my += ny / nl * bend;
      var pts = [];
      for (var i = 0; i <= 60; i++) {
        var t = i / 60, u = 1 - t;
        pts.push({ x: u * u * sx + 2 * u * t * mx + t * t * p.x, y: u * u * sy + 2 * u * t * my + t * t * p.y });
      }
      pts.forEach(function (q, i) {
        if (i === pts.length - 1) return;
        var nq = pts[i + 1], L = hyp(nq.x - q.x, nq.y - q.y);
        for (var s = 0; s <= L; s += 1) {
          var x = q.x + (nq.x - q.x) * s / L, y = q.y + (nq.y - q.y) * s / L;
          for (var yy = Math.floor((y - 4) / CS); yy <= Math.floor((y + 4) / CS); yy++)
            for (var xx = Math.floor((x - 4) / CS); xx <= Math.floor((x + 4) / CS); xx++) {
              if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
              if (hyp((xx + 0.5) * CS - x, (yy + 0.5) * CS - y) < 4.2) lane[yy * W + xx] = 1;
            }
        }
      });
      return pts;
    });

    // hedges between fields, with a gateway or two in each
    var pairs = {};
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var c = y * W + x;
      if (x < W - 1 && field[c] !== field[c + 1]) { hedgeE[c] = 1; var kE = Math.min(field[c], field[c + 1]) + '_' + Math.max(field[c], field[c + 1]); (pairs[kE] = pairs[kE] || []).push({ e: 0, c: c }); }
      if (y < H - 1 && field[c] !== field[c + W]) { hedgeS[c] = 1; var kS = Math.min(field[c], field[c + W]) + '_' + Math.max(field[c], field[c + W]); (pairs[kS] = pairs[kS] || []).push({ e: 1, c: c }); }
    }
    gaps = [];
    Object.keys(pairs).forEach(function (key) {
      var list = pairs[key];
      if (list.length < 3) return;
      var n = list.length > 18 && R() < 0.5 ? 2 : 1;
      for (var g = 0; g < n; g++) {
        var i = int(R, 0, list.length - 2), a0 = list[i], a1 = list[i + 1];
        [a0, a1].forEach(function (ed) { if (ed.e === 0) hedgeE[ed.c] = 0; else hedgeS[ed.c] = 0; });
        gaps.push(a0);
      }
    });
    for (var c2 = 0; c2 < W * H; c2++) {
      if (lane[c2] || (c2 % W < W - 1 && lane[c2 + 1])) hedgeE[c2] = 0;
      if (lane[c2] || (c2 + W < W * H && lane[c2 + W])) hedgeS[c2] = 0;
    }
    day.hedgeCount = 0;
    for (var c3 = 0; c3 < W * H; c3++) day.hedgeCount += (hedgeE[c3] === 1) + (hedgeS[c3] === 1);

    var sc = cellOf(day.start.x, day.start.y);
    day.startGround = lane[sc] ? LANE.name : GROUNDS[ground[sc]].name;
    computeDist();
    terrainDirty = true;
  }

  /* ---------- the way to each door, around or through the hedges ---------- */
  var DIST = [];
  function computeDist() {
    DIST = day.pubs.map(function (p) { return dijkstra(cellOf(p.x, p.y)); });
  }
  function stepCost(c, n, diag) {
    var base = CS * dragAt(n) * (diag ? 1.414 : 1);
    if (!diag && hedgeBetween(c, n)) base += 45;
    return base;
  }
  function neighbours(c, out) {
    var x = c % W, y = (c / W) | 0, n = 0;
    if (x > 0) out[n++] = c - 1;
    if (x < W - 1) out[n++] = c + 1;
    if (y > 0) out[n++] = c - W;
    if (y < H - 1) out[n++] = c + W;
    // diagonals only where neither way round crosses a hedge
    if (x > 0 && y > 0 && !hedgeBetween(c, c - 1) && !hedgeBetween(c, c - W) && !hedgeBetween(c - 1, c - 1 - W) && !hedgeBetween(c - W, c - W - 1)) out[n++] = c - W - 1;
    if (x < W - 1 && y > 0 && !hedgeBetween(c, c + 1) && !hedgeBetween(c, c - W) && !hedgeBetween(c + 1, c + 1 - W) && !hedgeBetween(c - W, c - W + 1)) out[n++] = c - W + 1;
    if (x > 0 && y < H - 1 && !hedgeBetween(c, c - 1) && !hedgeBetween(c, c + W) && !hedgeBetween(c - 1, c - 1 + W) && !hedgeBetween(c + W, c + W - 1)) out[n++] = c + W - 1;
    if (x < W - 1 && y < H - 1 && !hedgeBetween(c, c + 1) && !hedgeBetween(c, c + W) && !hedgeBetween(c + 1, c + 1 + W) && !hedgeBetween(c + W, c + W + 1)) out[n++] = c + W + 1;
    return n;
  }
  function dijkstra(goal) {
    var D = new Float64Array(W * H).fill(1e9), heap = [], nb = new Int32Array(8);
    function push(c, d) {
      heap.push([d, c]); var i = heap.length - 1;
      while (i > 0) { var p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; var t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; }
    }
    function pop() {
      var top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last; var i = 0;
        for (;;) {
          var l = 2 * i + 1, r = l + 1, m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          var t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m;
        }
      }
      return top;
    }
    D[goal] = 0; push(goal, 0);
    while (heap.length) {
      var it = pop(), d = it[0], c = it[1];
      if (d > D[c]) continue;
      var n = neighbours(c, nb);
      for (var i = 0; i < n; i++) {
        var m = nb[i], diag = Math.abs(m - c) !== 1 && Math.abs(m - c) !== W;
        var nd = d + stepCost(m, c, diag);     // cost of going from m into c
        if (nd < D[m]) { D[m] = nd; push(m, nd); }
      }
    }
    return D;
  }
  function routeAim(k, px, py) {
    var p = day.pubs[k], dx = p.x - px, dy = p.y - py, L = hyp(dx, dy);
    if (L < 22) return { x: dx / (L || 1), y: dy / (L || 1), via: null };
    var D = DIST[k], c = cellOf(px, py), nb = new Int32Array(8), hedge = null;
    for (var s = 0; s < 6; s++) {
      var n = neighbours(c, nb), best = -1, bv = D[c];
      for (var i = 0; i < n; i++) { if (D[nb[i]] < bv) { bv = D[nb[i]]; best = nb[i]; } }
      if (best < 0) break;
      if (hedgeBetween(c, best) && !hedge) hedge = best;
      c = best;
    }
    var tx = (c % W + 0.5) * CS, ty = (((c / W) | 0) + 0.5) * CS;
    dx = tx - px; dy = ty - py; L = hyp(dx, dy) || 1;
    return { x: dx / L, y: dy / L, via: hedge };
  }

  /* ---------- the sway ---------- */
  function ready() {
    S = {
      t: 0, running: false, done: false, P: { x: day.start.x, y: day.start.y }, v: { x: 0, y: 0 }, wob: { x: 0, y: 0 },
      bins: [], men: [], teams: [], path: [{ x: day.start.x, y: day.start.y }], rec: [], steam: [], flag: null,
      calls: 2, pending: [], broke: [], joinT: 0, recT: 0, pathT: 0, msgT: 0, winner: -1, F: { x: 0, y: 0 }, teamF: [],
      heaveLog: [], lastHedge: null, stuck: 0
    };
    for (var b = 0; b < B; b++) S.bins.push([]);
    day.pubs.forEach(function (p, k) {
      S.teams.push({ S: 1, heave: false, extra: 0, heaveTime: 0, peak: 0, near: p.d0, d: p.d0, zeal: 1, called: false, n: 0 });
      S.teamF.push({ x: 0, y: 0 });
    });
    // the Hood goes up into the middle of everyone: men start anywhere round it
    var R = rng(seedFor(day.date) ^ 0x51);
    day.pubs.forEach(function (p, k) {
      for (var i = 0; i < p.base; i++) addMan(k, int(R, 0, B - 1));
    });
    S.R = R;
    fresh();
  }
  function addMan(k, bin) { var m = { k: k }; S.men.push(m); S.bins[bin].push(m); S.teams[k].n++; }
  function removeMan(k) {
    // the one furthest out goes home first
    var best = -1, bi = -1, depth = -1;
    for (var b = 0; b < B; b++) for (var i = S.bins[b].length - 1; i >= 0; i--) if (S.bins[b][i].k === k) { if (i > depth) { depth = i; best = b; bi = i; } break; }
    if (best < 0) return;
    var m = S.bins[best].splice(bi, 1)[0];
    S.men.splice(S.men.indexOf(m), 1);
    S.teams[k].n--;
  }
  function binAng(b) { return (b + 0.5) / B * Math.PI * 2; }
  function idealBin(g) {
    var a = Math.atan2(g.y, g.x) + Math.PI;
    a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(a / (Math.PI * 2) * B) % B;
  }
  function bdiff(a, b) { var d = b - a; d = ((d % B) + B) % B; if (d > B / 2) d -= B; return d; }

  function go() {
    if (!S || S.running || S.done) return;
    S.running = true;
    $('bGo').style.display = 'none';
    say('<b>Up it goes.</b> The Hood comes down into the crowd and the sway closes round it. Your lads are working their way round behind it. Hold Space to heave.');
    fresh();
  }

  function aims() {
    return day.pubs.map(function (p, k) {
      if (k === day.mine && S.flag) {
        var dx = S.flag.x - S.P.x, dy = S.flag.y - S.P.y, L = hyp(dx, dy);
        if (L < 6) { S.flag = null; flash('Your lads have got it to the mark. They are going their own way again.'); }
        else return { x: dx / L, y: dy / L, via: null, flag: true };
      }
      return routeAim(k, S.P.x, S.P.y);
    });
  }

  function step(dt) {
    var R = S.R;
    S.t += dt;
    var A = aims(); S.aims = A;
    var ideal = A.map(idealBin);

    // breath: heave until blown, rest until ready
    S.teams.forEach(function (tm, k) {
      var p = day.pubs[k], dNow = hyp(p.x - S.P.x, p.y - S.P.y);
      if (tm.S < 0.04) { tm.blown = true; tm.heave = false; }
      if (tm.blown && tm.S > 0.3) tm.blown = false;
      if (k === day.mine) {
        if (tm.blown && tm.heave === false && keys.heave && !S.blownSaid) { S.blownSaid = true; flash('Your lads are blown. They cannot heave again until they have got their breath back.'); }
        tm.heave = keys.heave && !tm.blown;
        if (!keys.heave) S.blownSaid = false;
      } else if (!tm.blown) {
        var hi = dNow < 45 ? Math.min(p.hi, 0.5) : p.hi;
        if (tm.heave && tm.S < p.lo) tm.heave = false;
        else if (!tm.heave && tm.S > hi) tm.heave = true;
      }
      tm.S = clamp(tm.S + (tm.heave ? -DRAIN : RECOVER * (1 - 0.3 * tm.S)) * dt, 0, 1);
      if (tm.heave) tm.heaveTime += dt;
      tm.near = Math.min(tm.near, dNow);
      tm.zeal = 1 + 0.6 * smooth((70 - dNow) / 60);   // within sight of their own door, men find more
      tm.d = dNow;
    });

    // men work their way round the ring
    var moves = [];
    for (var b = 0; b < B; b++) {
      var bin = S.bins[b];
      for (var i = 0; i < bin.length; i++) {
        var m = bin[i], dd = bdiff(b, ideal[m.k]);
        var dir = 0;
        if (Math.abs(dd) > 1) dir = dd > 0 ? 1 : -1;
        else if (i >= SLOTS * 2) {   // stuck far out: try a less crowded place close by
          var l = (b + B - 1) % B, r = (b + 1) % B;
          var side = S.bins[l].length < S.bins[r].length ? -1 : 1, nb2 = side < 0 ? l : r;
          if (S.bins[nb2].length < bin.length - 1 && Math.abs(bdiff(nb2, ideal[m.k])) <= 2) dir = side;
        }
        if (!dir) continue;
        var to = (b + dir + B) % B;
        var rate = 2.4 / (1 + S.bins[to].length / 5) / (1 + i * 0.12);
        if (R() < rate * dt) moves.push([b, m, to]);
      }
    }
    moves.forEach(function (mv) {
      var from = S.bins[mv[0]], j = from.indexOf(mv[1]);
      if (j < 0) return;
      from.splice(j, 1);
      // a man slipping round goes in on the outside, unless there is room further in
      var dest = S.bins[mv[2]];
      dest.splice(Math.min(dest.length, Math.floor(j * 0.6)), 0, mv[1]);
    });

    // the push
    var F = { x: 0, y: 0 }, Asum = 0, Ptot = 0;
    var spd = hyp(S.v.x, S.v.y), vux = spd > 1e-6 ? S.v.x / spd : 0, vuy = spd > 1e-6 ? S.v.y / spd : 0, slip = smooth(spd / 1.0);
    S.teamF.forEach(function (f) { f.x = 0; f.y = 0; });
    for (b = 0; b < B; b++) {
      var ang = binAng(b), nx = -Math.cos(ang), ny = -Math.sin(ang);
      var binB = S.bins[b];
      for (i = 0; i < binB.length; i++) {
        var mm = binB[i], ring = Math.floor(i / SLOTS), eff = 1 / (1 + 0.45 * ring);
        Asum += eff;
        var g = A[mm.k], will = nx * g.x + ny * g.y;
        if (will <= 0) continue;
        var tm2 = S.teams[mm.k];
        var mag = eff * (0.5 + 0.5 * tm2.S) * (tm2.heave ? 1 + HEAVE * tm2.S : 1) * tm2.zeal * will;
        // men pushing against a sway that is already going the other way lose their footing
        var back = nx * vux + ny * vuy;
        if (back < 0) mag *= 1 - FOOT * slip * (-back);
        Ptot += mag;
        F.x += nx * mag; F.y += ny * mag;
        S.teamF[mm.k].x += nx * mag; S.teamF[mm.k].y += ny * mag;
      }
    }
    S.F = F;
    var c = cellOf(S.P.x, S.P.y), drag = dragAt(c), gr = gradAt(S.P.x, S.P.y);
    // the sway surges about on its own
    S.wob.x += (-S.wob.x * 0.6 + (R() - 0.5) * 2.2) * dt; S.wob.y += (-S.wob.y * 0.6 + (R() - 0.5) * 2.2) * dt;
    var tx = VMAX * F.x / (Ptot + 4) / drag - KG * gr.x + S.wob.x * 0.35;
    var ty = VMAX * F.y / (Ptot + 4) / drag - KG * gr.y + S.wob.y * 0.35;
    var sp = hyp(tx, ty); if (sp > VCAP) { tx *= VCAP / sp; ty *= VCAP / sp; }
    var kk = Math.min(1, dt * 1.6);
    S.v.x += (tx - S.v.x) * kk; S.v.y += (ty - S.v.y) * kk;

    // move, stopping at hedges and wearing them down
    var nxp = clamp(S.P.x + S.v.x * dt, 1, MW - 1), nyp = clamp(S.P.y + S.v.y * dt, 1, MH - 1);
    var cx0 = Math.floor(S.P.x / CS), cy0 = Math.floor(S.P.y / CS), cx1 = Math.floor(nxp / CS), cy1 = Math.floor(nyp / CS);
    var against = false;
    if (cx1 !== cx0) {
      var e = cy0 * W + Math.min(cx0, cx1);
      if (hedgeE[e] === 1) { pressE[e] += Math.abs(S.v.x) * dt; against = true; if (pressE[e] > HEDGE_BREAK) breakHedge(0, e); else { nxp = S.P.x; S.v.x *= 0.2; } }
    }
    var cxn = Math.floor(nxp / CS);
    if (cy1 !== cy0) {
      var e2 = Math.min(cy0, cy1) * W + cxn;
      if (hedgeS[e2] === 1) { pressS[e2] += Math.abs(S.v.y) * dt; against = true; if (pressS[e2] > HEDGE_BREAK) breakHedge(1, e2); else { nyp = S.P.y; S.v.y *= 0.2; } }
    }
    S.against = against;
    S.P.x = nxp; S.P.y = nyp;

    // who comes out of the pubs: more the nearer it gets, fewer as the night goes on
    S.joinT += dt;
    if (S.joinT > 0.5) {
      S.joinT = 0;
      var dark = 1 - 0.3 * smooth((S.t - 90) / 240), nearK = 0;
      S.teams.forEach(function (tm, k) { if (tm.d < S.teams[nearK].d) nearK = k; });
      S.teams.forEach(function (tm, k) {
        var p = day.pubs[k], close = clamp(1 - tm.d / p.d0, -0.35, 1);
        // as it gets late, men whose pub is a long way off start to drift home
        var drift = 1 - 0.55 * smooth((S.t - 140) / 200) * clamp(tm.d / p.d0, 0, 1.3);
        // and by nine o'clock only the men from the nearest pub still think they can win
        if (k !== nearK) drift *= 1 - 0.6 * smooth((S.t - 200) / 100);
        var target = p.base * (0.9 + (close > 0 ? 2.4 : 1.6) * close) * dark * drift + tm.extra;
        if (tm.n < target - 0.5) addMan(k, (ideal[k] + int(R, -2, 2) + B) % B);
        else if (tm.n > target + 1.5) removeMan(k);
        tm.peak = Math.max(tm.peak, tm.n);
        if (k !== day.mine && !tm.called && S.t > p.callAt) { tm.called = true; S.pending.push({ k: k, at: S.t + 20 }); }
      });
    }
    S.pending = S.pending.filter(function (q) {
      if (S.t < q.at) return true;
      S.teams[q.k].extra += 10;
      if (q.k === day.mine) flash('Ten more from ' + day.pubs[q.k].name + ' have come up the lane and got stuck in.');
      else flash('Ten more men from ' + day.pubs[q.k].name + ' have turned up.');
      return false;
    });

    S.recT += dt;
    if (S.recT >= 1) {
      S.recT = 0;
      S.rec.push({ t: S.t, d: S.teams.map(function (tm) { return tm.d; }), heave: S.teams[day.mine].heave, n: S.teams[day.mine].n });
    }
    S.pathT += dt;
    if (S.pathT > 0.5) { S.pathT = 0; S.path.push({ x: S.P.x, y: S.P.y }); }

    // the landlord on his step
    for (var k2 = 0; k2 < 4; k2++) {
      if (S.teams[k2].d < WIN_R) { finish(k2, false); return; }
    }
    if (S.t >= 420) {
      var bestK = 0;
      S.teams.forEach(function (tm, k) { if (tm.d < S.teams[bestK].d) bestK = k; });
      finish(bestK, true);
    }
  }

  function breakHedge(o, e) {
    if (o === 0) { hedgeE[e] = 2; pressE[e] = 0; } else { hedgeS[e] = 2; pressS[e] = 0; }
    // a hedge goes in a stretch, not a twig at a time
    var step = o === 0 ? W : 1;
    [e - step, e + step].forEach(function (n) {
      if (n < 0 || n >= W * H) return;
      if (o === 0 && hedgeE[n] === 1) hedgeE[n] = 2;
      if (o === 1 && hedgeS[n] === 1) hedgeS[n] = 2;
    });
    S.broke.push({ t: S.t, x: (e % W + (o === 0 ? 1 : 0.5)) * CS, y: (((e / W) | 0) + (o === 1 ? 1 : 0.5)) * CS });
    flash('Crack! The sway has gone straight through the hedge.');
    computeDist();
    terrainDirty = true;
  }

  function finish(k, late) {
    S.running = false; S.done = true; S.winner = k; S.late = late;
    S.path.push({ x: S.P.x, y: S.P.y });
    keys.heave = false;
    end();
  }

  /* ---------- the end ---------- */
  function end() {
    var p = day.pubs[S.winner], mine = day.pubs[day.mine], won = S.winner === day.mine;
    var tmM = S.teams[day.mine];
    var v = $('verdict');
    var html = '<p><b>' + esc(p.name) + '.</b> ' + (S.late
      ? 'By ten there were hardly enough men left to call it a sway, and the Boggins walked the Hood the last ' + Math.round(S.teams[S.winner].d) + ' m down to ' + esc(p.name) + ', the nearest door, where ' + esc(p.lord) + ' put his hand on it.'
      : 'At ' + fmtClock(S.t) + ' the sway came up against the wall of ' + esc(p.name) + ' and ' + esc(p.lord) + ', standing on his step, reached down and touched the Hood.') + ' It will hang behind his bar until next Twelfth Day.</p>';
    if (won) html += '<p>That is your pub. Your lads got it there: drinks are on the house tonight, and the Hood gets a pint of beer poured over it.</p>';
    else html += '<p>Your pub, ' + esc(mine.name) + ', had it within <b>' + Math.round(tmM.near) + ' m</b> of the door at the closest. ' +
      (tmM.near < 30 ? 'That close, and it got away. They will be talking about it all year.' : tmM.near < 80 ? 'Not far enough.' : 'It never really came your way.') + '</p>';
    html += '<p>Your lads heaved for ' + Math.round(tmM.heaveTime) + ' minutes of the afternoon, and at most ' + tmM.peak + ' of them were in the sway. ' +
      (S.broke.length ? 'It went through ' + S.broke.length + ' hedge' + (S.broke.length > 1 ? 's' : '') + ' on the way.' : 'Every hedge survived, which the farmers will be glad of.') + '</p>';
    v.innerHTML = html;
    v.className = 'verdict ' + (won ? 'good' : 'warn');
    var rows = day.pubs.map(function (q, k) { return { q: q, k: k, tm: S.teams[k] }; });
    rows.sort(function (a, b) { return a.tm.d - b.tm.d; });
    $('board').innerHTML = '<table class="tally"><tr><th>Pub</th><th>Landlord</th><th>Closest</th><th>Most men</th><th>Heaving</th></tr>' +
      rows.map(function (r) {
        return '<tr' + (r.k === day.mine ? ' class="you"' : '') + '><td><span style="color:' + r.q.col + '">\u25cf</span> ' + esc(r.q.name) + (r.k === day.mine ? ' (yours)' : '') +
          '</td><td>' + esc(r.q.lord) + '</td><td>' + (r.k === S.winner ? 'the step' : Math.round(r.tm.near) + ' m') + '</td><td>' + r.tm.peak + '</td><td>' + Math.round(r.tm.heaveTime) + ' min</td></tr>';
      }).join('') + '</table>';
    $('bNext').style.display = '';
    say('');
    drawChart();
  }

  function drawChart() {
    var cv2 = $('chart'); cv2.style.display = 'block';
    var x = cv2.getContext('2d'), Wc = cv2.width, Hc = cv2.height, pl = 44, pr = 12, pt = 14, pb = 26;
    x.clearRect(0, 0, Wc, Hc);
    var L = S.rec; if (L.length < 2) return;
    var t1 = L[L.length - 1].t, dmax = 0;
    L.forEach(function (r) { r.d.forEach(function (d) { dmax = Math.max(dmax, d); }); });
    dmax = Math.ceil(dmax / 50) * 50;
    function X(t) { return pl + t / Math.max(1, t1) * (Wc - pl - pr); }
    function Y(d) { return pt + d / dmax * (Hc - pt - pb); }
    x.fillStyle = 'rgba(255,213,106,.12)';
    L.forEach(function (r, i) { if (r.heave && i) x.fillRect(X(L[i - 1].t), pt, X(r.t) - X(L[i - 1].t) + 0.5, Hc - pt - pb); });
    x.strokeStyle = 'rgba(255,255,255,.08)'; x.fillStyle = '#8b97ab'; x.font = '10px ui-monospace,Menlo,monospace'; x.lineWidth = 1;
    for (var d = 0; d <= dmax; d += 50) { x.beginPath(); x.moveTo(pl, Y(d)); x.lineTo(Wc - pr, Y(d)); x.stroke(); x.fillText(d + ' m', 4, Y(d) + 3); }
    for (var t = 0; t <= t1; t += 60) { x.fillText(fmtClock(t), X(t) - 16, Hc - 8); }
    day.pubs.forEach(function (p, k) {
      x.strokeStyle = p.col; x.lineWidth = k === day.mine ? 2.6 : 1.4; x.beginPath();
      L.forEach(function (r, i) { if (i) x.lineTo(X(r.t), Y(r.d[k])); else x.moveTo(X(r.t), Y(r.d[k])); });
      x.stroke();
    });
    x.fillStyle = '#e8edf5'; x.fillText('distance from each door (yours is the thick line; your heaves shaded)', pl + 4, pt + 10);
  }

  /* ---------- drawing ---------- */
  var cv = $('map'), ctx = cv.getContext('2d'), SC = cv.width / MW;
  var terr = document.createElement('canvas'); terr.width = cv.width; terr.height = cv.height;
  var terrainDirty = true;
  function paintTerrain() {
    var x = terr.getContext('2d'), R = rng(seedFor(day.date) ^ 0x77);
    var snow = day.weather.k === 'snow', frost = day.weather.k === 'frost';
    x.fillStyle = '#3a3a2c'; x.fillRect(0, 0, terr.width, terr.height);
    day.fields.forEach(function (f) {
      var g = GROUNDS[f.g], X0 = f.x * CS * SC, Y0 = f.y * CS * SC, Wf = f.w * CS * SC, Hf = f.h * CS * SC;
      x.fillStyle = snow ? mix(g.col, '#e8ecef', 0.78) : frost ? mix(g.col, '#c9d3d8', 0.22) : g.col;
      x.fillRect(X0, Y0, Wf, Hf);
      // furrows and drills
      x.strokeStyle = snow ? 'rgba(120,120,110,.18)' : g.k === 'pasture' ? 'rgba(0,0,0,.05)' : mix(g.col2, '#000', 0.1);
      x.lineWidth = g.k === 'plough' ? 1.6 : 1;
      var gap = g.k === 'plough' ? 4 : g.k === 'pasture' ? 11 : 5;
      x.beginPath();
      if (f.stripe) for (var xx = X0 + 2; xx < X0 + Wf; xx += gap) { x.moveTo(xx, Y0 + 2); x.lineTo(xx, Y0 + Hf - 2); }
      else for (var yy = Y0 + 2; yy < Y0 + Hf; yy += gap) { x.moveTo(X0 + 2, yy); x.lineTo(X0 + Wf - 2, yy); }
      if (g.k !== 'pasture') x.stroke();
      if (g.k === 'pasture') { x.fillStyle = 'rgba(0,0,0,.08)'; for (var i = 0; i < Wf * Hf / 90; i++) x.fillRect(X0 + R() * Wf, Y0 + R() * Hf, 1.5, 1.5); }
    });
    // the hill, as a few faint contours
    x.strokeStyle = snow ? 'rgba(80,90,100,.18)' : 'rgba(255,255,255,.07)'; x.lineWidth = 1;
    for (var lev = 2; lev < 30; lev += 2) {
      for (var cy = 0; cy < H; cy++) for (var cx = 0; cx < W; cx++) {
        var h0 = heightAt(cx * CS, cy * CS), h1 = heightAt((cx + 1) * CS, cy * CS), h2 = heightAt(cx * CS, (cy + 1) * CS);
        var min = Math.min(h0, h1, h2) - day.tilt.x * 0, max = Math.max(h0, h1, h2);
        if (min < lev && max >= lev) x.fillRect(cx * CS * SC, cy * CS * SC, 1.2, 1.2);
      }
    }
    // lanes
    day.lanes.forEach(function (pts) {
      x.strokeStyle = snow ? '#9c948a' : '#877d69'; x.lineWidth = 8.5 * SC * 1.6; x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); pts.forEach(function (q, i) { if (i) x.lineTo(q.x * SC, q.y * SC); else x.moveTo(q.x * SC, q.y * SC); }); x.stroke();
      x.strokeStyle = snow ? '#b7b0a6' : LANE.col; x.lineWidth = 6 * SC * 1.6;
      x.beginPath(); pts.forEach(function (q, i) { if (i) x.lineTo(q.x * SC, q.y * SC); else x.moveTo(q.x * SC, q.y * SC); }); x.stroke();
    });
    // hedges
    var hc = snow ? '#3d4d36' : '#243a1f';
    for (var c = 0; c < W * H; c++) {
      var ex = c % W, ey = (c / W) | 0;
      if (hedgeE[c] === 1) hedgeSeg(x, (ex + 1) * CS * SC, ey * CS * SC, (ex + 1) * CS * SC, (ey + 1) * CS * SC, hc, R);
      if (hedgeS[c] === 1) hedgeSeg(x, ex * CS * SC, (ey + 1) * CS * SC, (ex + 1) * CS * SC, (ey + 1) * CS * SC, hc, R);
      if (hedgeE[c] === 2) brokenSeg(x, (ex + 1) * CS * SC, (ey + 0.5) * CS * SC, R);
      if (hedgeS[c] === 2) brokenSeg(x, (ex + 0.5) * CS * SC, (ey + 1) * CS * SC, R);
    }
    // gateposts
    x.fillStyle = '#c9bfa6';
    gaps.forEach(function (g) {
      var gx = (g.c % W), gy = (g.c / W) | 0;
      if (g.e === 0) { x.fillRect((gx + 1) * CS * SC - 1.5, gy * CS * SC - 1.5, 3, 3); x.fillRect((gx + 1) * CS * SC - 1.5, (gy + 2) * CS * SC - 1.5, 3, 3); }
      else { x.fillRect(gx * CS * SC - 1.5, (gy + 1) * CS * SC - 1.5, 3, 3); x.fillRect((gx + 2) * CS * SC - 1.5, (gy + 1) * CS * SC - 1.5, 3, 3); }
    });
    terrainDirty = false;
  }
  function hedgeSeg(x, x0, y0, x1, y1, col, R) {
    x.strokeStyle = col; x.lineWidth = 3.6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
    x.fillStyle = 'rgba(20,40,18,.9)';
    x.beginPath(); x.arc((x0 + x1) / 2 + (R() - 0.5) * 2, (y0 + y1) / 2 + (R() - 0.5) * 2, 2 + R() * 1.4, 0, Math.PI * 2); x.fill();
  }
  function brokenSeg(x, cx, cy, R) {
    x.strokeStyle = '#5b4327'; x.lineWidth = 1;
    for (var i = 0; i < 4; i++) { var a = R() * Math.PI, l = 2 + R() * 3; x.beginPath(); x.moveTo(cx - Math.cos(a) * l, cy - Math.sin(a) * l); x.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); x.stroke(); }
  }
  function mix(a, b, t) {
    var A = parseInt(a.slice(1), 16), Bc = parseInt(b.slice(1), 16);
    var r = Math.round(((A >> 16) & 255) * (1 - t) + ((Bc >> 16) & 255) * t), g = Math.round(((A >> 8) & 255) * (1 - t) + ((Bc >> 8) & 255) * t), bl = Math.round((A & 255) * (1 - t) + (Bc & 255) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  var wall = 0;
  function render() {
    if (terrainDirty) paintTerrain();
    var Wv = cv.width, Hv = cv.height;
    ctx.drawImage(terr, 0, 0);
    var t = S ? S.t : 0;
    // the track so far
    if (S && S.path.length > 1) {
      ctx.strokeStyle = 'rgba(70,45,22,.75)'; ctx.lineWidth = 9 * SC * 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); S.path.forEach(function (q, i) { if (i) ctx.lineTo(q.x * SC, q.y * SC); else ctx.moveTo(q.x * SC, q.y * SC); }); ctx.lineTo(S.P.x * SC, S.P.y * SC); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,210,.35)'; ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.stroke(); ctx.setLineDash([]);
    }
    // the start stone
    ctx.fillStyle = '#d8d0c0'; ctx.beginPath(); ctx.arc(day.start.x * SC, day.start.y * SC, 2.4, 0, Math.PI * 2); ctx.fill();
    // pubs
    var dark = smooth((t - 75) / 90);
    day.pubs.forEach(function (p, k) {
      var X = p.x * SC, Y = p.y * SC, ox = Math.cos(p.a) * 10, oy = Math.sin(p.a) * 10;
      ctx.save(); ctx.translate(X + ox, Y + oy); ctx.rotate(p.a + Math.PI / 2);
      ctx.fillStyle = '#8c8070'; ctx.fillRect(-14, -7, 28, 14);
      ctx.fillStyle = '#5b4a40'; ctx.fillRect(-14, -7, 28, 5);
      ctx.fillStyle = dark > 0.2 ? 'rgba(255,200,110,' + (0.4 + dark * 0.6) + ')' : '#3a3f48';
      ctx.fillRect(-9, 1, 4, 3); ctx.fillRect(5, 1, 4, 3);
      ctx.restore();
      if (dark > 0.2) {
        var gl = ctx.createRadialGradient(X + ox, Y + oy, 2, X + ox, Y + oy, 40);
        gl.addColorStop(0, 'rgba(255,190,100,' + (0.25 * dark) + ')'); gl.addColorStop(1, 'rgba(255,190,100,0)');
        ctx.fillStyle = gl; ctx.fillRect(X + ox - 40, Y + oy - 40, 80, 80);
      }
      ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y, WIN_R * SC + 2, 0, Math.PI * 2); ctx.stroke();
    });
    if (S) drawSway(t);
    // the flag your lads are aiming at
    if (S && S.flag) {
      var fx = S.flag.x * SC, fy = S.flag.y * SC;
      ctx.strokeStyle = '#ffd56a'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(S.P.x * SC, S.P.y * SC); ctx.lineTo(fx, fy); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 14); ctx.stroke();
      ctx.fillStyle = '#ffd56a'; ctx.beginPath(); ctx.moveTo(fx, fy - 14); ctx.lineTo(fx + 9, fy - 11); ctx.lineTo(fx, fy - 8); ctx.fill();
    }
    // weather and the failing light
    if (day.weather.k === 'fog') {
      var fg = ctx.createRadialGradient(S ? S.P.x * SC : Wv / 2, S ? S.P.y * SC : Hv / 2, 40, Wv / 2, Hv / 2, Wv * 0.7);
      fg.addColorStop(0, 'rgba(190,196,200,.05)'); fg.addColorStop(1, 'rgba(190,196,200,.5)');
      ctx.fillStyle = fg; ctx.fillRect(0, 0, Wv, Hv);
    }
    if (dark > 0) { ctx.fillStyle = 'rgba(8,12,28,' + (dark * 0.55) + ')'; ctx.fillRect(0, 0, Wv, Hv); }
    if (day.weather.k === 'snow' || day.weather.k === 'rain') {
      var R2 = rng(Math.floor(wall * 20) + 3);
      ctx.strokeStyle = day.weather.k === 'snow' ? 'rgba(255,255,255,.55)' : 'rgba(180,200,230,.25)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (var i = 0; i < 90; i++) {
        var rx = R2() * Wv, ry = R2() * Hv;
        if (day.weather.k === 'snow') { ctx.moveTo(rx, ry); ctx.arc(rx, ry, 0.9, 0, Math.PI * 2); }
        else { ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 7); }
      }
      if (day.weather.k === 'snow') { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill(); } else ctx.stroke();
    }
    // pub names on top of the dark
    ctx.font = '600 11px ui-sans-serif,Segoe UI,Helvetica,Arial,sans-serif';
    day.pubs.forEach(function (p, k) {
      var X = p.x * SC - Math.cos(p.a) * 22, Y = p.y * SC - Math.sin(p.a) * 16 + 4;
      var label = p.name + (k === day.mine ? ' \u2605 yours' : '');
      var w = ctx.measureText(label).width;
      X = clamp(X - w / 2, 4, Wv - w - 4);
      ctx.fillStyle = 'rgba(7,9,13,.7)'; ctx.fillRect(X - 4, Y - 11, w + 8, 15);
      ctx.fillStyle = p.col; ctx.fillText(label, X, Y);
    });
    if (S) drawInset();
    if (S && !S.running && !S.done) {
      var py0 = day.start.y * SC - 52;
      ctx.fillStyle = 'rgba(7,9,13,.7)'; ctx.fillRect(Wv / 2 - 150, py0, 300, 28);
      ctx.fillStyle = '#e8edf5'; ctx.font = '600 13px ui-sans-serif,Segoe UI,Helvetica,Arial,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Throw up the Hood to start (or press Space)', Wv / 2, py0 + 19); ctx.textAlign = 'left';
    }
  }

  function manPos(b, i, t) {
    var ring = Math.floor(i / SLOTS), slot = i % SLOTS;
    var a = binAng(b) + ((slot + 0.5) / SLOTS - 0.5) * (Math.PI * 2 / B) * (ring % 2 ? 0.7 : 1);
    var r = 2.4 + ring * 1.35 + Math.sin(t * 3 + b * 1.7 + i) * 0.15;
    return { a: a, r: r };
  }
  function drawSway(t) {
    var X = S.P.x * SC, Y = S.P.y * SC, k = SC * 1.9;
    // steam off the sway in the cold
    if (S.running && Math.random() < 0.25) S.steam.push({ x: S.P.x + (Math.random() - 0.5) * 12, y: S.P.y + (Math.random() - 0.5) * 12, l: 1, s: 1.5 + Math.random() * 2 });
    for (var b = 0; b < B; b++) {
      var bin = S.bins[b];
      for (var i = 0; i < bin.length; i++) {
        var q = manPos(b, i, t), m = bin[i];
        ctx.fillStyle = S.teams[m.k].heave ? day.pubs[m.k].col : mix(day.pubs[m.k].col, '#1a1a1a', 0.35);
        ctx.fillRect(X + Math.cos(q.a) * q.r * k - 1.6, Y + Math.sin(q.a) * q.r * k - 1.6, 3.2, 3.2);
      }
    }
    ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.ellipse(X, Y, 3, 1.8, 0.6, 0, Math.PI * 2); ctx.fill();
    var wx = Math.cos(day.wind) * 3, wy = Math.sin(day.wind) * 3;
    S.steam.forEach(function (p) {
      ctx.fillStyle = 'rgba(235,238,240,' + (p.l * 0.07) + ')';
      ctx.beginPath(); ctx.arc(p.x * SC, p.y * SC, p.s * (2 - p.l) * SC * 2, 0, Math.PI * 2); ctx.fill();
      p.x += wx * 0.03; p.y += wy * 0.03;
    });
  }
  function drawInset() {
    var Wv = cv.width, Hv = cv.height, R0 = 58, t = S.t;
    // keep the close-up out of the way: top or bottom middle, whichever is further from the sway
    if (S.insetTop === undefined || (S.insetTop && S.P.y < MH * 0.38) || (!S.insetTop && S.P.y > MH * 0.62)) S.insetTop = S.P.y > MH / 2;
    var ix = Wv / 2, iy = S.insetTop ? R0 + 10 : Hv - R0 - 24;
    ctx.fillStyle = 'rgba(7,9,13,.82)'; ctx.beginPath(); ctx.arc(ix, iy, R0 + 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; ctx.stroke();
    var maxR = 2.4 + 6 * 1.35, sc = R0 / maxR;
    for (var b = 0; b < B; b++) {
      var bin = S.bins[b];
      for (var i = 0; i < bin.length; i++) {
        var q = manPos(b, i, t), m = bin[i];
        if (q.r > maxR) continue;
        var g = S.aims ? S.aims[m.k] : { x: 0, y: 0 }, will = -Math.cos(binAng(b)) * g.x - Math.sin(binAng(b)) * g.y;
        var col = day.pubs[m.k].col;
        ctx.fillStyle = will > 0 ? (S.teams[m.k].heave ? col : mix(col, '#101010', 0.25)) : mix(col, '#101010', 0.65);
        ctx.beginPath(); ctx.arc(ix + Math.cos(q.a) * q.r * sc, iy + Math.sin(q.a) * q.r * sc, m.k === day.mine ? 3 : 2.5, 0, Math.PI * 2); ctx.fill();
        if (m.k === day.mine) { ctx.strokeStyle = '#ffd56a'; ctx.lineWidth = 0.8; ctx.stroke(); }
      }
    }
    ctx.fillStyle = '#a0703f'; ctx.beginPath(); ctx.ellipse(ix, iy, 6, 3.4, 0.6, 0, Math.PI * 2); ctx.fill();
    // each pub's push, and the sum
    var sum = hyp(S.F.x, S.F.y);
    S.teamF.forEach(function (f, k) { arrow(ix, iy, f.x, f.y, 1.4, day.pubs[k].col, 1.5); });
    if (sum > 0.5) arrow(ix, iy, S.F.x, S.F.y, 4, '#ffffff', 2.4);
    ctx.fillStyle = '#8b97ab'; ctx.font = '600 9px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
    ctx.fillText('THE SWAY, CLOSE UP', ix, iy + R0 + 20); ctx.textAlign = 'left';
  }
  function arrow(x0, y0, fx, fy, s, col, lw) {
    var L = hyp(fx, fy); if (L < 0.3) return;
    var len = Math.min(58, L * s), ux = fx / L, uy = fy / L, x1 = x0 + ux * len, y1 = y0 + uy * len;
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1 + ux * 5, y1 + uy * 5); ctx.lineTo(x1 - uy * 3.5, y1 + ux * 3.5); ctx.lineTo(x1 + uy * 3.5, y1 - ux * 3.5); ctx.fill();
  }

  /* ---------- the panel ---------- */
  function fresh() {
    $('teams').innerHTML = day.pubs.map(function (p, k) {
      return '<div class="tm' + (k === day.mine ? ' you' : '') + '" style="--c:' + p.col + '"><b>' + esc(p.name) + (k === day.mine ? ' \u2605 yours' : '') +
        '</b><span id="tmN' + k + '">&mdash;</span><div class="bar"><i id="tmB' + k + '"></i></div><span class="st" id="tmS' + k + '">&mdash;</span></div>';
    }).join('');
    hud(true);
  }
  var hudT = 0;
  function hud(force) {
    if (!S) return;
    hudT -= 1; if (hudT > 0 && !force) return; hudT = 6;
    var c = cellOf(S.P.x, S.P.y), sp = hyp(S.v.x, S.v.y), mine = S.teams[day.mine];
    $('hClock').textContent = fmtClock(S.t);
    $('hMove').textContent = !S.running ? (S.done ? 'at the door' : 'waiting') : S.against ? 'against a hedge' : sp < 0.25 ? 'locked solid' : sp.toFixed(1) + ' m/min ' + compass(S.v.x, S.v.y);
    $('hGround').textContent = (lane[c] ? LANE.name : GROUNDS[ground[c]].name) + (dragAt(c) > 1.9 ? ', deep mud' : '');
    $('hYou').textContent = Math.round(mine.d === undefined ? day.pubs[day.mine].d0 : mine.d) + ' m';
    var nk = 0; S.teams.forEach(function (tm, k) { var d = tm.d === undefined ? day.pubs[k].d0 : tm.d; var dn = S.teams[nk].d === undefined ? day.pubs[nk].d0 : S.teams[nk].d; if (d < dn) nk = k; });
    var nd = S.teams[nk].d === undefined ? day.pubs[nk].d0 : S.teams[nk].d;
    $('hNear').textContent = day.pubs[nk].name + ', ' + Math.round(nd) + ' m';
    $('hAim').textContent = S.flag ? 'at your flag' : S.aims && S.aims[day.mine].via != null ? 'through a hedge' : 'by the gaps';
    $('hYouBox').className = nk === day.mine ? 'lit' : '';
    S.teams.forEach(function (tm, k) {
      var strength = hyp(S.teamF[k].x, S.teamF[k].y);
      $('tmN' + k).textContent = tm.n + ' men, pushing ' + Math.round(strength);
      $('tmB' + k).style.width = Math.round(tm.S * 100) + '%';
      var st = $('tmS' + k);
      st.textContent = tm.heave ? 'heaving!' : tm.S < 0.3 ? 'blown' : tm.S < 0.7 ? 'getting their breath' : 'ready';
      st.className = 'st' + (tm.heave ? ' hv' : '');
    });
    $('bCall').disabled = !S.running || S.calls <= 0;
    $('bCall').textContent = S.calls > 0 ? 'Send a lad for more (' + S.calls + ' left)' : 'No one left to send';
    $('bLane').disabled = !S.flag;
    $('bHeave').disabled = !S.running;
  }

  function say(h) { $('msg').innerHTML = h; }
  var flashT = 0;
  function flash(t) { $('msg2').textContent = t; flashT = 4; }

  var last = 0, acc = 0;
  function loop(now) {
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; wall += dt;
    if (S && S.running) {
      acc += dt;
      while (acc > 1 / 30 && S.running) { step(1 / 30); acc -= 1 / 30; }
    } else acc = 0;
    if (S) { S.steam.forEach(function (p) { p.l -= dt * 0.5; }); S.steam = S.steam.filter(function (p) { return p.l > 0; }); }
    if (flashT > 0) { flashT -= dt; if (flashT <= 0) $('msg2').textContent = ''; }
    render(); hud();
    requestAnimationFrame(loop);
  }

  /* ---------- the plaque ---------- */
  function showDay() {
    var mine = day.pubs[day.mine];
    $('pWho').textContent = 'Twelfth Day, ' + day.year + ' \u00b7 Haxey, in the Isle of Axholme';
    $('pName').textContent = 'You drink at ' + mine.name;
    $('pBlurb').innerHTML = esc(day.weather.blurb) + ' <b>' + esc(mine.name) + ' is ' + Math.round(mine.d0) + ' m from the Hood field, as the crow flies, and ' +
      esc(mine.lord) + ' will be waiting on the step.</b>';
    var facts = [['The weather', day.weather.name], ['Where it goes up', day.startGround + ', on the top of the hill']];
    day.pubs.forEach(function (p, k) {
      facts.push([p.name + (k === day.mine ? ' (yours)' : ''), Math.round(p.d0) + ' m ' + compass(p.x - day.start.x, p.y - day.start.y) + ', about ' + p.base + ' regulars']);
    });
    $('facts').innerHTML = facts.map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('dayOut').textContent = day.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (offset === 0 ? ' (today)' : '');
    $('bGo').innerHTML = 'Throw up the Hood<small>three o\u2019clock, ' + esc(day.weather.name) + '</small>';
  }

  function setDay(off) {
    offset = off;
    buildDay(off);
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('board').innerHTML = ''; $('chart').style.display = 'none';
    $('bGo').style.display = ''; $('bNext').style.display = 'none';
    ready();
    showDay();
    say('');
  }

  /* ---------- input ---------- */
  var keys = { heave: false };
  $('bGo').addEventListener('click', go);
  $('bNext').addEventListener('click', function () { setDay(offset); });
  $('bCall').addEventListener('click', function () {
    if (!S || !S.running || S.calls <= 0) return;
    S.calls--;
    S.pending.push({ k: day.mine, at: S.t + 20 });
    flash('A lad is running back to ' + day.pubs[day.mine].name + ' to turn out everyone still at the bar. Give it twenty minutes.');
  });
  $('bLane').addEventListener('click', function () { if (S) { S.flag = null; flash('Your lads go their own way again.'); } });
  var hb = $('bHeave');
  hb.addEventListener('pointerdown', function (e) { e.preventDefault(); keys.heave = true; hb.setPointerCapture && hb.setPointerCapture(e.pointerId); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { hb.addEventListener(ev, function () { keys.heave = false; }); });
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === ' ' || e.key === 'Spacebar') {
      if (S && !S.running && !S.done) { e.preventDefault(); go(); }
      else if (S && S.running) { e.preventDefault(); keys.heave = true; }
    }
  });
  document.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Spacebar') keys.heave = false; });
  window.addEventListener('blur', function () { keys.heave = false; });
  cv.addEventListener('pointerdown', function (e) {
    if (!S) return;
    if (!S.running && !S.done) { go(); return; }
    if (!S.running) return;
    var r = cv.getBoundingClientRect();
    var mx = (e.clientX - r.left) / r.width * MW, my = (e.clientY - r.top) / r.height * MH;
    if (hyp(mx - S.P.x, my - S.P.y) < 8) { S.flag = null; flash('Your lads go their own way again.'); return; }
    S.flag = { x: mx, y: my };
    flash('Your lads are working round to drive it towards the flag.');
  });

  $('btnDayPrev').addEventListener('click', function () { setDay(offset - 1); });
  $('btnDayToday').addEventListener('click', function () { setDay(0); });
  $('btnDayNext').addEventListener('click', function () { setDay(offset + 1); });

  window.__hood = { keys: keys, state: function () { return S; }, day: function () { return day; }, go: go, step: function (dt) { step(dt); }, setDay: setDay };

  setDay(0);
  requestAnimationFrame(loop);
})();
