/* Drift — The Snapdragon
   Christmas night, some time in the nineteenth century. A wide dish of raisins and almonds in burning spirit sits
   in the middle of the table with the lamps out, and the family round it snatch the fruit out of the blue flames.
   The dish is a grid of cells, each holding a depth of spirit (deepest in the middle) that its flame uses up; where
   the flames show at any moment is a drifting noise field, so the dark gaps are real and they move. Fruit that
   sits in the flame catches alight and counts double. Your fingertips are stung by whatever flame they pass
   through, most at the bottom of the reach. The day's number picks the house, the year, the dish, the spirit,
   how much fruit, and who else is at the table. */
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
    var h = s ^ 0x5a9d4c3b;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x1d2c3) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function pick(R, a) { return a[Math.floor(R() * a.length)]; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sstep(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

  /* ---------- constants ---------- */
  var CW = 640, CH = 520;
  var DCX = 320, DCY = 250;   // centre of the dish on screen
  var N = 40;                 // fuel grid cells across
  var GRAB = 0.085;           // how close the fingertips must come to a raisin, in dish radii
  var YOU_ANGLE = Math.PI / 2; // you sit at the front of the dish

  /* ---------- the world ---------- */
  var PLACES = [
    ['a farmhouse kitchen near Tiverton, Devon', 1818, 1850, 'The long table has been scrubbed after dinner and the dish set in the middle on a tin tray, in case. The farmhands have been allowed in from the back kitchen.'],
    ['a vicarage parlour in Cheshire', 1832, 1868, 'The vicar disapproves of it every year and then plays. His wife has put the good cloth away and laid an old one.'],
    ['a merchant\u2019s house on Queen Square, Bristol', 1825, 1860, 'Dessert was oranges and walnuts from the merchant\u2019s own ships. The dining room is panelled, and once the candles go out it is as black as a cellar.'],
    ['a sea captain\u2019s house in Whitby', 1840, 1880, 'The captain is home for Christmas for once, and has supplied the rum himself. The dish is a pewter charger he says came off a Dutch prize.'],
    ['a lodging house off Upper Street, Islington', 1850, 1890, 'The landlady lets the lodgers into her own back parlour on Christmas night. The clerk on the second floor has never played and does not believe it does not hurt.'],
    ['a parlour on Beacon Hill, Boston', 1835, 1875, 'The family keeps an English Christmas, which here means plum pudding, holly from the Common and snap-dragon after supper for the cousins.'],
    ['the servants\u2019 hall of a house in Northamptonshire', 1855, 1899, 'Upstairs has had its dinner. Down here the butler pours the brandy, the cook has saved the raisins, and the hall boy is already kneeling on his chair.']
  ];
  var SPIRITS = [
    { name: 'brandy', note: 'a steady blue flame that burns a good long while', S: 1.0, fuel: 44, th: 0.40, hue: 222 },
    { name: 'brandy, warmed in a saucepan first', note: 'it caught with a whoomph and burns all over at once', S: 1.12, fuel: 36, th: 0.30, hue: 228 },
    { name: 'rum', note: 'hotter than brandy and quicker to burn away', S: 1.22, fuel: 32, th: 0.36, hue: 215 },
    { name: 'cheap brandy, well watered', note: 'it barely caught, and burns in ragged, shifting patches', S: 0.82, fuel: 46, th: 0.52, hue: 232 }
  ];
  var DISHES = [
    { name: 'a wide earthenware dish', R: 1.0, raisins: [32, 42], col: '#5a4330', rim: '#7a5c40' },
    { name: 'a pewter charger', R: 1.06, raisins: [36, 46], col: '#55585d', rim: '#8a8e95' },
    { name: 'a willow-pattern meat plate', R: 0.94, raisins: [30, 38], col: '#3e4c66', rim: '#c9d2e2' },
    { name: 'a copper preserving pan', R: 0.9, raisins: [28, 36], col: '#6a3c22', rim: '#b8743f' }
  ];
  var FAMILY = [
    ['Cousin Tom', 0.85, 1.15], ['Aunt Hester', 0.25, 0.85], ['Uncle Robert', 0.6, 0.95], ['little Kitty', 0.9, 0.75],
    ['Grandfather', 0.45, 0.7], ['Lucy', 0.55, 1.05], ['the curate', 0.2, 0.9], ['Jem from the yard', 0.95, 1.2],
    ['Miss Pringle', 0.3, 1.0], ['the midshipman', 0.8, 1.1], ['Mother', 0.4, 0.95], ['Ned', 0.7, 1.0]
  ];
  var TINTS = ['#d98b6a', '#6ab2d9', '#9bd96a', '#d96ab8', '#d9c96a', '#8a7ad9'];

  /* ---------- value noise ---------- */
  var NS = 1;
  function hash3(i, j, k) {
    var h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177) ^ NS;
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise3(x, y, z) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    var xf = x - xi, yf = y - yi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    function L(a, b, t) { return a + (b - a) * t; }
    var a0 = L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), a1 = L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u);
    var b0 = L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), b1 = L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u);
    return L(L(a0, a1, v), L(b0, b1, v), w);
  }

  /* ---------- building a night ---------- */
  function build(seed) {
    var R = rng(seed);
    var P = pick(R, PLACES);
    var W = {
      seed: seed,
      place: P[0], year: int(R, P[1], P[2]), blurb: P[3],
      spirit: pick(R, SPIRITS),
      dish: pick(R, DISHES)
    };
    W.RX = 232 * W.dish.R; W.RY = W.RX * 0.6;
    var nr = int(R, W.dish.raisins[0], W.dish.raisins[1]);
    W.nAlm = int(R, 3, 6);
    W.nRai = nr;
    var pool = FAMILY.slice(), n = int(R, 3, 5);
    W.rivals = [];
    for (var i = 0; i < n; i++) {
      var k = Math.floor(R() * pool.length), f = pool.splice(k, 1)[0];
      W.rivals.push({ name: f[0], bold: clamp(f[1] + (R() - 0.5) * 0.2, 0.1, 1), deft: clamp(f[2] + (R() - 0.5) * 0.15, 0.6, 1.3), tint: TINTS[i % TINTS.length] });
    }
    // seats spread round the back and sides of the dish
    var span = Math.PI * 1.45, a0 = YOU_ANGLE + (Math.PI * 2 - span) / 2;
    for (i = 0; i < n; i++) W.rivals[i].angle = a0 + span * (i + 0.5) / n;
    W.fruitSeed = Math.floor(R() * 4294967296);
    W.noiseSeed = Math.floor(R() * 4294967296) | 1;
    W.swirl = (R() < 0.5 ? -1 : 1) * (0.03 + R() * 0.04);
    return W;
  }

  /* ---------- state ---------- */
  var W, st, dayOffset = 0, raf = 0, last = 0;
  function fresh() {
    var R = rng(W.fruitSeed);
    NS = W.noiseSeed;
    var s = {
      phase: 'ready', t: 0, tLit: 0,
      fuel: new Float32Array(N * N), f0: new Float32Array(N * N), I: new Float32Array(N * N), inDish: new Uint8Array(N * N), ign: new Float32Array(N * N),
      cells: 0, fruit: [], snatches: [], players: [], cover: 0, maxCover: 0,
      smart: 0, outUntil: 0, cool: 0, burns: 0, tries: 0, misses: 0,
      samples: [], marks: [], lastSample: -1, hover: null, msgAt: -9, endAt: 0
    };
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var u = (i + 0.5) / N * 2 - 1, v = (j + 0.5) / N * 2 - 1, r2 = u * u + v * v, c = j * N + i;
      if (r2 < 0.97) {
        s.inDish[c] = 1; s.cells++;
        var depth = 0.34 + 0.66 * (1 - r2) + (R() - 0.5) * 0.08;
        s.fuel[c] = s.f0[c] = W.spirit.fuel * depth;
      }
    }
    var total = W.nRai + W.nAlm;
    for (var k = 0; k < total; k++) {
      var a = R() * Math.PI * 2, rr = Math.sqrt(R()) * 0.85;
      s.fruit.push({ u: Math.cos(a) * rr, v: Math.sin(a) * rr, vu: 0, vv: 0, h: 0, alm: k >= W.nRai, rot: R() * Math.PI, taken: null, held: null });
    }
    s.players.push({ name: 'You', you: true, angle: YOU_ANGLE, score: 0, n: 0, flaming: 0, burns: 0, tint: '#ffd56a' });
    W.rivals.forEach(function (r) {
      s.players.push({ name: r.name, bold: r.bold, deft: r.deft, angle: r.angle, score: 0, n: 0, flaming: 0, burns: 0, tint: r.tint, next: 3 + R() * 3 / r.bold, outUntil: 0 });
    });
    s.R = R;
    return s;
  }

  /* ---------- geometry ---------- */
  function toScreen(u, v) { return [DCX + u * W.RX, DCY + v * W.RY]; }
  function toDish(x, y) { return [(x - DCX) / W.RX, (y - DCY) / W.RY]; }
  function cellOf(u, v) {
    var i = Math.floor((u + 1) / 2 * N), j = Math.floor((v + 1) / 2 * N);
    if (i < 0 || j < 0 || i >= N || j >= N) return -1;
    return j * N + i;
  }
  function flameAt(u, v) { var c = cellOf(u, v); return c < 0 ? 0 : st.I[c]; }
  function rimPoint(a, r) { return [Math.cos(a) * r, Math.sin(a) * r]; }

  /* ---------- the flames ---------- */
  function stepFlames(dt) {
    var S = W.spirit.S, th = W.spirit.th, t = st.t, lt = t - st.tLit, sum = 0, lit = 0;
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var c = j * N + i;
      if (!st.inDish[c]) continue;
      var f = st.fuel[c];
      if (f <= 0 || lt < st.ign[c]) { st.I[c] = 0; continue; }
      var u = (i + 0.5) / N * 2 - 1, v = (j + 0.5) / N * 2 - 1;
      var n = 0.62 * noise3(u * 2.1 + t * 0.13, v * 2.1 - t * 0.09, t * 0.55) + 0.38 * noise3(u * 5.3, v * 5.3 + t * 0.4, t * 1.7);
      var thc = th + 0.22 * (1 - f / st.f0[c]);
      var flick = sstep((n - thc) / 0.2);
      var catchUp = sstep((lt - st.ign[c]) / 0.6);
      var I = S * flick * clamp(f / 3.5, 0, 1) * catchUp;
      st.I[c] = I;
      st.fuel[c] = Math.max(0, f - (0.35 + flick) * dt);
      sum += I; if (I > 0.12) lit++;
    }
    st.cover = lit / st.cells;
    st.heat = sum / st.cells;
    if (st.cover > st.maxCover) st.maxCover = st.cover;
  }

  /* ---------- the fruit ---------- */
  function stepFruit(dt) {
    var F = st.fruit, R = st.R;
    for (var a = 0; a < F.length; a++) {
      var p = F[a];
      if (p.taken) continue;
      if (p.held) { var tip = p.held.tip; p.u = tip[0]; p.v = tip[1]; continue; }
      var r = Math.sqrt(p.u * p.u + p.v * p.v) || 1e-6;
      // slow swirl, a little jitter, and a push from the flames boiling under it
      var I = flameAt(p.u, p.v);
      p.vu += (-p.v / r * W.swirl * r - p.vu * 1.2) * dt + (R() - 0.5) * (0.05 + 0.25 * I) * dt;
      p.vv += (p.u / r * W.swirl * r - p.vv * 1.2) * dt + (R() - 0.5) * (0.05 + 0.25 * I) * dt;
      for (var b = a + 1; b < F.length; b++) {
        var q = F[b];
        if (q.taken || q.held) continue;
        var du = q.u - p.u, dv = q.v - p.v, d2 = du * du + dv * dv, md = (p.alm || q.alm) ? 0.075 : 0.06;
        if (d2 < md * md && d2 > 1e-8) {
          var d = Math.sqrt(d2), push = (md - d) * 2.5;
          p.vu -= du / d * push * dt; p.vv -= dv / d * push * dt;
          q.vu += du / d * push * dt; q.vv += dv / d * push * dt;
        }
      }
      p.u += p.vu * dt; p.v += p.vv * dt;
      r = Math.sqrt(p.u * p.u + p.v * p.v);
      if (r > 0.88) { p.u *= 0.88 / r; p.v *= 0.88 / r; p.vu *= 0.3; p.vv *= 0.3; }
      // soaking in the flame warms it until it burns itself
      var target = I > 0.15 ? 1 : 0;
      p.h += (target - p.h) * (target ? 0.55 : 0.35) * dt;
      p.rot += p.vu * dt * 4;
    }
  }
  function freeFruit() { return st.fruit.filter(function (p) { return !p.taken && !p.held; }); }
  function nearestFree(u, v, rad) {
    var best = null, bd = rad * rad;
    st.fruit.forEach(function (p) {
      if (p.taken || p.held) return;
      var du = p.u - u, dv = p.v - v, d = du * du + dv * dv, rr = p.alm ? rad * 1.15 : rad;
      if (d < rr * rr && d <= bd * 1.3) { if (!best || d < bd) { best = p; bd = d; } }
    });
    return best;
  }

  /* ---------- snatching ---------- */
  function snatch(pl, u, v) {
    var from = rimPoint(pl.angle, 1.0), du = u - from[0], dv = v - from[1];
    var dist = Math.sqrt(du * du + dv * dv);
    var dur = (0.22 + 0.3 * dist) / (pl.deft || 1);
    var s = { pl: pl, from: from, to: [u, v], p: 0, dur: dur, sting: 0, got: null, tip: from.slice(), grabbed: false, t0: st.t };
    st.snatches.push(s);
    pl.busy = s;
    return s;
  }
  function stepSnatches(dt) {
    for (var k = st.snatches.length - 1; k >= 0; k--) {
      var s = st.snatches[k];
      var before = s.p;
      s.p = Math.min(1, s.p + dt / s.dur);
      var e = s.p < 0.5 ? sstep(s.p * 2) : sstep((1 - s.p) * 2);
      s.tip = [s.from[0] + (s.to[0] - s.from[0]) * e, s.from[1] + (s.to[1] - s.from[1]) * e];
      if (!s.grabbed) {
        // the fingers dip only near the bottom of the reach; on the way in they are above the flame
        var dip = 0.5 + 2.0 * Math.max(0, 1 - Math.abs(2 * s.p - 1) * 2.2);
        s.sting += flameAt(s.tip[0], s.tip[1]) * dip * dt;
      } else {
        s.sting += flameAt(s.tip[0], s.tip[1]) * 0.25 * dt;
      }
      if (before < 0.5 && s.p >= 0.5) {
        s.grabbed = true;
        var f = nearestFree(s.tip[0], s.tip[1], GRAB);
        if (f) { f.held = s; s.got = f; s.alight = f.h > 0.5; }
      }
      if (s.p >= 1) { st.snatches.splice(k, 1); finish(s); }
    }
  }
  function finish(s) {
    var pl = s.pl;
    pl.busy = null;
    var burnt = s.sting > 0.2;
    if (s.got) {
      s.got.held = null; s.got.taken = pl;
      var pts = (s.got.alm ? 2 : 1) * (s.alight ? 2 : 1);
      pl.score += pts; pl.n++; if (s.alight) pl.flaming++;
    }
    if (burnt) pl.burns++;
    if (pl.you) {
      st.tries++;
      if (!s.got) st.misses++;
      st.smart = Math.min(100, st.smart + s.sting * 95);
      st.cool = st.t + 0.3;
      st.marks.push({ t: st.t - st.tLit, got: !!s.got, burnt: burnt });
      if (st.smart >= 100) {
        st.outUntil = st.t + 3.5; st.burns++;
        say('<b>Ow!</b> You snatch your hand back and suck your fingers. Nobody is sympathetic.');
      } else if (burnt) {
        st.burns++;
        say(s.got ? (s.alight ? 'A burning ' + fruitName(s.got) + ', and it singed you on the way. You shut your mouth on it. <b>Worth it.</b>' : 'You got the ' + fruitName(s.got) + ', and the flame got you.') : '<b>Ow.</b> Nothing in your fingers but brandy.');
      } else if (s.got) {
        say(s.alight ? '<b>A flaming ' + fruitName(s.got) + '!</b> Straight in, mouth shut, and the flame is out. That one counts double.' : 'Got one: a ' + fruitName(s.got) + ', cold and sticky.');
      } else {
        say('Missed. It had drifted.');
      }
    } else {
      if (burnt && s.sting > 0.38) { pl.outUntil = st.t + 4 + 4 * (1 - pl.bold); say(esc(cap(pl.name)) + ' yelps and sits on both hands for a bit.', true); }
      else if (s.alight) say(esc(cap(pl.name)) + ' snaps a burning ' + fruitName(s.got) + ' out of the dish and shuts ' + (/(Aunt|Kitty|Lucy|Pringle|Mother)/.test(pl.name) ? 'her' : 'his') + ' mouth on it.', true);
      pl.next = st.t + (2.8 + st.R() * 4) / (0.5 + pl.bold * 0.7) / pl.deft;
    }
  }
  function fruitName(f) { return f.alm ? 'almond' : 'raisin'; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function stepRivals() {
    st.players.forEach(function (pl) {
      if (pl.you || pl.busy || st.t < pl.next || st.t < pl.outUntil) return;
      var seat = rimPoint(pl.angle, 1.0), best = null, bs = -1e9;
      freeFruit().forEach(function (f) {
        var du = f.u - seat[0], dv = f.v - seat[1], d = Math.sqrt(du * du + dv * dv);
        var fl = flameAt(f.u, f.v);
        var sc = -d * 1.1 - fl * (1.4 - pl.bold) * 1.6 + (f.h > 0.5 ? 0.5 * pl.bold : 0) + (f.alm ? 0.15 : 0);
        if (sc > bs) { bs = sc; best = f; }
      });
      if (!best) return;
      var fl = flameAt(best.u, best.v);
      if (fl > 0.12 + pl.bold * 0.75 && st.R() > pl.bold * 0.35) { pl.next = st.t + 0.5; return; }
      // aim where it will be, roughly, and not quite perfectly
      var lead = 0.2, err = 0.03 + 0.04 * (1.2 - pl.deft);
      snatch(pl, best.u + best.vu * lead + (st.R() - 0.5) * err, best.v + best.vv * lead + (st.R() - 0.5) * err);
    });
  }

  /* ---------- the loop ---------- */
  function run() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function frame(now) {
    raf = 0;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (st.phase === 'burning') {
      st.t += dt;
      stepFlames(dt);
      stepFruit(dt);
      stepSnatches(dt);
      stepRivals();
      st.smart = Math.max(0, st.smart - 11 * dt);
      var lt = st.t - st.tLit;
      if (lt - st.lastSample >= 0.25) {
        st.lastSample = lt;
        st.samples.push({ t: lt, cover: st.cover, score: st.players[0].score });
      }
      var left = freeFruit().length;
      if ((lt > 3 && st.heat < 0.004) || (left === 0 && !st.snatches.length)) end(left);
      syncHud();
    }
    render();
    if (st.phase === 'burning') raf = requestAnimationFrame(frame);
  }

  /* ---------- drawing ---------- */
  var cv = $('dish'), cx = cv.getContext('2d');
  var spr = document.createElement('canvas'); spr.width = spr.height = 64;
  function makeSprite(hue) {
    var g = spr.getContext('2d');
    g.clearRect(0, 0, 64, 64);
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'hsla(' + (hue - 10) + ',100%,82%,1)');
    gr.addColorStop(0.35, 'hsla(' + hue + ',95%,62%,0.5)');
    gr.addColorStop(1, 'hsla(' + (hue + 8) + ',90%,42%,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }

  function render() {
    var lit = st.phase === 'burning' ? 1 : 0, heat = lit ? st.heat || 0 : 0;
    var dark = st.phase === 'ready' ? 0 : 1;
    // the room
    cx.globalCompositeOperation = 'source-over';
    cx.fillStyle = dark ? '#05070c' : '#1c1712';
    cx.fillRect(0, 0, CW, CH);
    var gl = cx.createRadialGradient(DCX, DCY, 20, DCX, DCY, 360);
    if (dark) {
      gl.addColorStop(0, 'rgba(70,100,220,' + (0.08 + heat * 0.9).toFixed(3) + ')');
      gl.addColorStop(1, 'rgba(10,14,30,0)');
    } else {
      gl.addColorStop(0, 'rgba(255,200,120,0.22)');
      gl.addColorStop(1, 'rgba(40,30,20,0)');
    }
    cx.fillStyle = gl; cx.fillRect(0, 0, CW, CH);
    // the table cloth
    cx.fillStyle = dark ? 'rgba(160,170,200,' + (0.04 + heat * 0.35).toFixed(3) + ')' : 'rgba(230,220,200,0.16)';
    cx.beginPath(); cx.ellipse(DCX, DCY + 18, W.RX * 1.55, W.RY * 1.7, 0, 0, Math.PI * 2); cx.fill();

    // the family's faces, lit from below
    st.players.forEach(function (pl) {
      if (pl.you) return;
      var hp = toScreen(Math.cos(pl.angle) * 1.32, Math.sin(pl.angle) * 1.45);
      var b = dark ? 0.12 + heat * 2.2 : 0.55;
      var r = 17;
      var g = cx.createRadialGradient(hp[0], hp[1] + 8, 2, hp[0], hp[1], r);
      if (dark) { g.addColorStop(0, 'rgba(150,180,255,' + clamp(b, 0, 0.95).toFixed(3) + ')'); g.addColorStop(1, 'rgba(40,60,140,' + clamp(b * 0.5, 0, 0.6).toFixed(3) + ')'); }
      else { g.addColorStop(0, 'rgba(240,200,170,0.8)'); g.addColorStop(1, 'rgba(150,110,90,0.7)'); }
      cx.fillStyle = g; cx.beginPath(); cx.arc(hp[0], hp[1], r, 0, Math.PI * 2); cx.fill();
      // eyes, wide when the flames are high
      cx.fillStyle = 'rgba(5,6,10,0.85)';
      var eo = pl.busy ? 2.4 : 1.7;
      cx.beginPath(); cx.arc(hp[0] - 5, hp[1] - 2, eo, 0, 7); cx.arc(hp[0] + 5, hp[1] - 2, eo, 0, 7); cx.fill();
      cx.beginPath(); cx.ellipse(hp[0], hp[1] + 7, 3.5, pl.busy ? 3 : 1.4, 0, 0, 7); cx.fill();
      cx.font = '600 11px ui-monospace,Menlo,monospace'; cx.textAlign = 'center';
      cx.fillStyle = dark ? 'rgba(180,195,240,' + clamp(0.35 + heat * 2, 0, 0.95).toFixed(2) + ')' : 'rgba(240,230,210,0.85)';
      var ty = hp[1] < DCY ? hp[1] - 24 : hp[1] + 32;
      cx.fillText(pl.name + (pl.n ? '  ' + pl.score : ''), hp[0], ty);
      if (st.t < pl.outUntil) { cx.fillText('(sulking)', hp[0], ty + (hp[1] < DCY ? -13 : 13)); }
    });

    // the dish
    cx.fillStyle = 'rgba(0,0,0,0.5)';
    cx.beginPath(); cx.ellipse(DCX, DCY + 10, W.RX * 1.08, W.RY * 1.1, 0, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = W.dish.rim; cx.globalAlpha = dark ? 0.35 + heat * 1.6 : 0.9;
    cx.beginPath(); cx.ellipse(DCX, DCY, W.RX * 1.08, W.RY * 1.08, 0, 0, Math.PI * 2); cx.fill();
    cx.globalAlpha = 1;
    cx.fillStyle = W.dish.col;
    cx.beginPath(); cx.ellipse(DCX, DCY, W.RX, W.RY, 0, 0, Math.PI * 2); cx.fill();
    // the spirit pool, darkening where it has burnt away
    cx.save();
    cx.beginPath(); cx.ellipse(DCX, DCY, W.RX, W.RY, 0, 0, Math.PI * 2); cx.clip();
    var cw = W.RX * 2 / N, ch = W.RY * 2 / N;
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var c = j * N + i;
      if (!st.inDish[c]) continue;
      var fr = st.fuel[c] / W.spirit.fuel;
      cx.fillStyle = 'rgba(150,95,35,' + (fr * (dark ? 0.25 : 0.55)).toFixed(3) + ')';
      cx.fillRect(DCX - W.RX + i * cw, DCY - W.RY + j * ch, cw + 0.6, ch + 0.6);
    }
    if (dark) { cx.fillStyle = 'rgba(4,6,12,' + clamp(0.62 - heat * 2.5, 0.2, 0.62).toFixed(3) + ')'; cx.fillRect(DCX - W.RX, DCY - W.RY, W.RX * 2, W.RY * 2); }
    cx.restore();

    // the fruit
    st.fruit.forEach(function (p) {
      if (p.taken || p.held) return;
      drawFruit(p, dark, heat);
    });

    // the flames
    if (lit) {
      cx.globalCompositeOperation = 'lighter';
      var t = st.t;
      for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
        c = j * N + i;
        var I = st.I[c];
        if (I < 0.03) continue;
        var sx = DCX - W.RX + (i + 0.5) * cw, sy = DCY - W.RY + (j + 0.5) * ch;
        var h = hash3(i, j, 99);
        var h2 = hash3(i, j, 7), lick = 0.5 + 0.5 * Math.sin(t * (7 + h * 6) + h * 40);
        sx += (h2 - 0.5) * cw * 1.2 + Math.sin(t * 3 + h * 9) * cw * 0.3; sy += (h - 0.5) * ch;
        var ww = cw * (1.6 + I * 0.7 + h2), hh = ch * (1.6 + I * (2.2 + 2.2 * lick) + h);
        cx.globalAlpha = clamp(I * (0.22 + 0.14 * h2), 0, 0.4);
        cx.drawImage(spr, sx - ww / 2, sy - hh * 0.8, ww, hh);
      }
      // burning fruit carry their own small yellow-tipped flames
      st.fruit.forEach(function (p) {
        if (p.taken || p.h < 0.5) return;
        var s = toScreen(p.u, p.v), k = (p.h - 0.5) * 2, fl = 0.6 + 0.4 * Math.sin(st.t * 13 + p.rot * 5);
        var g = cx.createRadialGradient(s[0], s[1] - 8, 0, s[0], s[1] - 8, 12);
        g.addColorStop(0, 'rgba(255,220,140,' + (0.5 * k * fl).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,120,40,0)');
        cx.globalAlpha = 1; cx.fillStyle = g;
        cx.beginPath(); cx.ellipse(s[0], s[1] - 8, 6, 12 * fl, 0, 0, 7); cx.fill();
      });
      cx.globalAlpha = 1;
      cx.globalCompositeOperation = 'source-over';
    }

    // hands
    st.snatches.forEach(function (s) { drawHand(s, dark, heat); });

    // where your hand would go
    if (st.hover && st.phase === 'burning' && !st.players[0].busy) {
      var hs = toScreen(st.hover[0], st.hover[1]);
      var ready = st.t >= st.outUntil && st.t >= st.cool;
      cx.strokeStyle = ready ? 'rgba(255,213,106,0.7)' : 'rgba(160,160,170,0.4)';
      cx.lineWidth = 1.5;
      cx.beginPath(); cx.ellipse(hs[0], hs[1], GRAB * W.RX, GRAB * W.RY, 0, 0, 7); cx.stroke();
    }

    // your side of the table
    cx.font = '600 11px ui-monospace,Menlo,monospace'; cx.textAlign = 'center';
    cx.fillStyle = 'rgba(255,213,106,0.85)';
    cx.fillText('YOU  ' + st.players[0].score, DCX, CH - 14);

    if (st.phase === 'ready') {
      cx.fillStyle = 'rgba(240,230,210,0.85)'; cx.font = '600 13px ui-monospace,Menlo,monospace';
      cx.fillText(W.nRai + ' raisins and ' + W.nAlm + ' almonds in ' + W.spirit.name.split(',')[0] + '. The lamps are still up.', DCX, CH - 36);
    } else if (st.phase === 'done') {
      cx.fillStyle = 'rgba(240,230,210,0.85)'; cx.font = '600 13px ui-monospace,Menlo,monospace';
      cx.fillText('The last flicker has gone out. Somebody finds the matches.', DCX, CH - 36);
    }
  }
  function drawFruit(p, dark, heat) {
    var s = toScreen(p.u, p.v), lum = dark ? clamp(0.6 + heat * 2.4, 0, 1) : 1;
    cx.save(); cx.translate(s[0], s[1]); cx.rotate(p.rot);
    if (p.alm) {
      cx.fillStyle = 'rgba(' + Math.round(210 * lum) + ',' + Math.round(180 * lum) + ',' + Math.round(140 * lum) + ',0.95)';
      cx.beginPath(); cx.ellipse(0, 0, 8.5, 4.5, 0, 0, 7); cx.fill();
    } else {
      cx.fillStyle = 'rgba(' + Math.round(90 * lum + 10) + ',' + Math.round(40 * lum + 6) + ',' + Math.round(40 * lum + 10) + ',0.98)';
      cx.beginPath(); cx.ellipse(0, 0, 6, 4.6, 0, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(20,6,6,0.6)'; cx.lineWidth = 1;
      cx.beginPath(); cx.moveTo(-3, -1); cx.quadraticCurveTo(0, 1.5, 3, -0.5); cx.stroke();
    }
    cx.fillStyle = 'rgba(200,210,255,' + (dark ? 0.12 + heat : 0.3).toFixed(3) + ')';
    cx.beginPath(); cx.arc(-1.8, -1.8, 1.3, 0, 7); cx.fill();
    cx.restore();
  }
  function drawHand(s, dark, heat) {
    var a = s.pl.angle, base = toScreen(Math.cos(a) * 1.5, Math.sin(a) * 1.5), tip = toScreen(s.tip[0], s.tip[1]);
    var lum = dark ? clamp(0.3 + heat * 2.6, 0, 1) : 1;
    var col = s.pl.you ? [235, 200, 170] : [225, 190, 165];
    var c = 'rgba(' + Math.round(col[0] * lum) + ',' + Math.round(col[1] * lum) + ',' + Math.round(col[2] * lum * 1.08) + ',0.96)';
    cx.strokeStyle = c; cx.lineCap = 'round';
    cx.lineWidth = 14; cx.beginPath(); cx.moveTo(base[0], base[1]); cx.lineTo(tip[0], tip[1]); cx.stroke();
    var dx = tip[0] - base[0], dy = tip[1] - base[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / L, ny = dx / L, ux = dx / L, uy = dy / L;
    cx.lineWidth = 4;
    for (var f = -1; f <= 1; f++) {
      cx.beginPath(); cx.moveTo(tip[0] + nx * f * 4, tip[1] + ny * f * 4);
      cx.lineTo(tip[0] + nx * f * 5 + ux * 8, tip[1] + ny * f * 5 + uy * 8); cx.stroke();
    }
    // a sleeve
    cx.strokeStyle = s.pl.you ? 'rgba(60,70,110,0.95)' : s.pl.tint;
    cx.globalAlpha = s.pl.you ? 1 : 0.5 + lum * 0.4;
    cx.lineWidth = 20; cx.beginPath(); cx.moveTo(base[0] - ux * 40, base[1] - uy * 40); cx.lineTo(base[0] + ux * Math.min(L * 0.35, 40), base[1] + uy * Math.min(L * 0.35, 40)); cx.stroke();
    cx.globalAlpha = 1;
    if (s.got) drawFruit(s.got, dark, heat);
  }

  /* ---------- HUD and words ---------- */
  function say(html, minor) {
    if (minor && st.t - st.msgAt < 1.4) return;
    st.msgAt = st.t;
    $('msg').innerHTML = html;
  }
  function setMsg(html) { $('msg').innerHTML = html; }
  function syncHud() {
    var me = st.players[0];
    $('hFlame').textContent = st.phase === 'ready' ? 'not lit' : st.phase === 'done' ? 'out' : Math.round(st.cover * 100) + '% of the dish';
    $('hMine').textContent = me.n + (me.n ? ' (' + me.score + ' pts' + (me.flaming ? ', ' + me.flaming + ' alight' : '') + ')' : '');
    var out = st.t < st.outUntil;
    $('hFing').textContent = out ? 'in your mouth' : st.smart < 8 ? 'fine' : st.smart < 45 ? 'tingling' : st.smart < 75 ? 'smarting' : 'about to give up';
    $('hFingBox').className = st.smart >= 45 || out ? 'hot' : '';
    $('hLeft').textContent = freeFruit().length + ' of ' + st.fruit.length;
  }
  function syncButtons() {
    $('bLight').style.display = st.phase === 'ready' ? '' : 'none';
    $('bAgain').style.display = st.phase === 'done' ? '' : 'none';
  }

  function end(left) {
    st.phase = 'done';
    st.snatches.forEach(function (s) { if (s.got) s.got.held = null; });
    st.snatches = [];
    st.players.forEach(function (p) { p.busy = null; });
    for (var c = 0; c < st.I.length; c++) st.I[c] = 0;
    syncButtons(); syncHud();
    var ranked = st.players.slice().sort(function (a, b) { return b.score - a.score || a.burns - b.burns; });
    var me = st.players[0], place = ranked.indexOf(me) + 1, top = ranked[0];
    var words;
    if (me.score === 0) words = 'You kept your hands in your lap the whole time. Very sensible, says Aunt Hester, who would have said so anyway. Everyone else has sticky blue-lit grins.';
    else if (place === 1 && st.burns <= 1) words = 'Champion of the dish, and with fingers to spare. ' + (me.flaming ? 'You took ' + me.flaming + ' of them still burning, which is the only way that really counts.' : 'Not a burning one among them, mind, which somebody is bound to point out.');
    else if (place === 1) words = 'Champion of the dish, and you will be holding a cold spoon for the rest of the evening. ' + st.burns + ' stings for ' + me.score + ' points.';
    else if (place <= 2) words = 'A close second to ' + top.name + ', who is being insufferable about it.';
    else words = top.name + ' cleared the dish while you were waiting for a dark patch. Next Christmas, then.';
    var v = $('verdict');
    v.className = 'verdict ' + (place === 1 && me.score > 0 ? 'good' : 'warn');
    var rows = ranked.map(function (p) {
      return '<tr' + (p.you ? ' class="you"' : '') + '><td>' + esc(cap(p.name)) + '</td><td>' + p.n + '</td><td>' + p.flaming + '</td><td>' + p.score + '</td><td>' + p.burns + '</td></tr>';
    }).join('');
    v.innerHTML = '<p>' + esc(words) + '</p>' +
      '<table class="tally"><tr><th>At the table</th><th>Snatched</th><th>Still alight</th><th>Points</th><th>Stings</th></tr>' + rows + '</table>' +
      '<p>The ' + esc(W.spirit.name.split(',')[0]) + ' burnt for <b>' + Math.round(st.t - st.tLit) + ' seconds</b> and at its height covered <b>' + Math.round(st.maxCover * 100) + '%</b> of the dish. ' +
      'You reached in <b>' + st.tries + '</b> times and came out empty-handed <b>' + st.misses + '</b>. ' +
      (left ? left + ' ' + (left === 1 ? 'piece is' : 'pieces are') + ' left in the cold dish, and the little ones are allowed those.' : 'Not a raisin left in the dish.') + '</p>';
    $('chartBox').style.display = '';
    renderChart();
    render();
  }

  function renderChart() {
    var c = $('chart'), g = c.getContext('2d'), w = c.width, h = c.height;
    var L = 40, Rr = 40, T = 14, B = 30, pw = w - L - Rr, ph = h - T - B;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#0b0f1a'; g.fillRect(0, 0, w, h);
    var S = st.samples; if (!S.length) return;
    var tmax = Math.max(S[S.length - 1].t, 1), smax = Math.max(4, st.players.reduce(function (m, p) { return Math.max(m, p.score); }, 0));
    function X(t) { return L + pw * t / tmax; }
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
    for (var k = 0; k <= 4; k++) { var y = T + ph * k / 4; g.beginPath(); g.moveTo(L, y); g.lineTo(L + pw, y); g.stroke(); }
    // flame cover
    g.beginPath(); g.moveTo(X(0), T + ph);
    S.forEach(function (s) { g.lineTo(X(s.t), T + ph * (1 - s.cover)); });
    g.lineTo(X(tmax), T + ph); g.closePath();
    g.fillStyle = 'rgba(111,143,255,0.35)'; g.fill();
    // your score
    g.beginPath();
    S.forEach(function (s, i) { var y = T + ph * (1 - s.score / smax); if (i) g.lineTo(X(s.t), y); else g.moveTo(X(s.t), y); });
    g.strokeStyle = '#ffd56a'; g.lineWidth = 2; g.stroke();
    // snatches
    st.marks.forEach(function (m) {
      var x = X(m.t), y = T + ph + 12;
      g.fillStyle = m.got ? '#ffd56a' : 'rgba(160,170,190,0.6)';
      g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
      if (m.burnt) { g.strokeStyle = '#ff6a5a'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.stroke(); }
    });
    g.fillStyle = 'rgba(200,210,230,0.7)'; g.font = '11px ui-monospace,Menlo,monospace';
    g.textAlign = 'left'; g.fillText('dish alight', L + 4, T + 12);
    g.textAlign = 'right'; g.fillText(smax + ' pts', w - 4, T + 10); g.fillText(Math.round(tmax) + ' s', L + pw, h - 4);
    g.textAlign = 'left'; g.fillText('0 s', L, h - 4);
    g.fillText('100%', 4, T + 10);
  }

  /* ---------- input ---------- */
  function evtDish(e) {
    var r = cv.getBoundingClientRect();
    var x = (e.clientX - r.left) * CW / r.width, y = (e.clientY - r.top) * CH / r.height;
    return toDish(x, y);
  }
  cv.addEventListener('pointermove', function (e) {
    var d = evtDish(e);
    st.hover = d[0] * d[0] + d[1] * d[1] < 1 ? d : null;
    if (!raf) render();
  });
  cv.addEventListener('pointerleave', function () { st.hover = null; if (!raf) render(); });
  cv.addEventListener('pointerdown', function (e) {
    var d = evtDish(e);
    if (d[0] * d[0] + d[1] * d[1] > 1) return;
    if (st.phase === 'ready') { setMsg('Not yet! The brandy is not even lit. <b>Hands in your lap.</b>'); return; }
    if (st.phase !== 'burning') return;
    e.preventDefault();
    var me = st.players[0];
    if (me.busy) return;
    if (st.t < st.outUntil) { say('Your fingers are still in your mouth.'); return; }
    if (st.t < st.cool) return;
    snatch(me, d[0], d[1]);
  });

  /* ---------- loading ---------- */
  function load() {
    stop();
    var d = dateFor(dayOffset);
    W = build(seedFor(d));
    makeSprite(W.spirit.hue);
    st = fresh();
    var dl = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    $('pWho').textContent = 'Christmas night, ' + W.year;
    $('pName').textContent = 'Snap-dragon in ' + W.place;
    $('pBlurb').innerHTML = esc(W.blurb) + ' <b>Round the table with you: ' + esc(W.rivals.map(function (r) { return r.name; }).join(', ').replace(/, ([^,]*)$/, ' and $1')) + '.</b>';
    var bold = W.rivals.slice().sort(function (a, b) { return b.bold - a.bold; });
    $('facts').innerHTML = [
      ['The dish', cap(W.dish.name) + ', with ' + W.nRai + ' raisins and ' + W.nAlm + ' almonds in it. An almond counts two.'],
      ['The spirit', cap(W.spirit.name) + ': ' + W.spirit.note + '.'],
      ['The boldest', cap(bold[0].name) + ' will go straight into the flames. ' + cap(bold[bold.length - 1].name) + ' will wait until they are nearly out.'],
      ['The trick', 'Be quick, go in where it is dark, and shut your mouth on a burning one. Anything taken still alight counts double.']
    ].map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('chartBox').style.display = 'none';
    setMsg('The dish is on the table and everyone is leaning in. When you are ready, put out the lamps and set the brandy alight.');
    syncButtons(); syncHud(); render();
  }
  function restart() {
    stop();
    st = fresh();
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('chartBox').style.display = 'none';
    setMsg('The dish is wiped, the same raisins are tipped in, and the same bottle comes out. Everyone swears they will do better.');
    syncButtons(); syncHud(); render();
  }

  $('bLight').addEventListener('click', function () {
    if (st.phase !== 'ready') return;
    st.phase = 'burning'; st.tLit = st.t;
    // the taper touches the middle and the flame runs out to the rim
    var iu = (st.R() - 0.5) * 0.3, iv = (st.R() - 0.5) * 0.3;
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var u = (i + 0.5) / N * 2 - 1, v = (j + 0.5) / N * 2 - 1;
      st.ign[j * N + i] = Math.sqrt((u - iu) * (u - iu) + (v - iv) * (v - iv)) / (W.spirit.th < 0.35 ? 2.2 : 1.1);
    }
    setMsg('The lamps go out, the taper goes in, and a pale blue sheet of flame runs out across the dish. <b>Snap-dragon!</b> Click a raisin to snatch it.');
    syncButtons(); run();
  });
  $('bAgain').addEventListener('click', restart);
  $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); });
  $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); });
  $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); });

  load();
})();
