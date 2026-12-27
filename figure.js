/* Drift — The Figure
   Christmas week on a frozen pond, and the skating club is judging figures. The skater glides on one edge of one
   blade; the curve they follow is set by how far they lean and how fast they are going, r = v^2 / (g tan(lean)).
   Friction and air slow them all the way round, so a held lean spirals inwards: keeping a circle round means
   easing the lean off as speed falls. An eight is two circles touching at a centre mark, skated three times over,
   changing feet only at the centre. The judges fit a circle to every tracing and mark roundness, size, balance,
   retracing, pushes and flats out of six. The day's number picks the pond, the year, the figure, the ice and its
   rough patches, the wind, the expected size of circle and the three judges. */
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
    var h = s ^ 0x5f3a1c97;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x2b8e3) >>> 0;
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
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

  var G = 9.81, DEG = Math.PI / 180;
  var W = 640, H = 420, SC = 50, CX = W / 2, CY = H / 2;   // 50 px to the metre, centre mark in the middle
  var PASSES = 3;

  /* ---------- the world ---------- */
  var PLACES = [
    ['Duddingston Loch, Edinburgh', 'Under the crags of Arthur\u2019s Seat, where the oldest skating club in the world has met since the 1740s. The reeds are frozen in at the edges and there is a brazier by the curling house.', 1862, 1905],
    ['the Serpentine, Hyde Park', 'The ice has been passed safe by the Royal Humane Society men, and half of London is on it. The club has roped off a square near the boathouse for figures.', 1862, 1895],
    ['Grantchester Meadows, near Cambridge', 'A water meadow flooded on purpose in November and frozen a foot thick. The fen men are racing on the river beyond the willows, and think figures are a waste of good ice.', 1865, 1912],
    ['a flooded tennis ground at Wimbledon', 'The club floods its own lawn when the frost comes, so the ice is thin, flat and very clean, and there is a tent with hot soup at the end.', 1875, 1910],
    ['Rydal Water, Westmorland', 'A lake among the fells, frozen black and clear enough to see the weed beneath. The carts brought the chairs up from Ambleside this morning.', 1870, 1912],
    ['the lake in Central Park, New York', 'A red ball is up on the Arsenal tower to say the ice is bearing, and the skating house is selling cocoa. The club has the west end of the lake until noon.', 1862, 1900],
    ['the Kurpark rink at Davos', 'A flooded field in the Alps, swept every night, under a hard blue sky. The English visitors who come here for their lungs have made it the home of figure skating.', 1880, 1912]
  ];
  var ICE = [
    { name: 'black ice, new and hard', mu: 0.012, rough: 1, tone: ['#1d2a38', '#2b3d50'], scratch: 18 },
    { name: 'good ice, a little cut up by yesterday\u2019s crowd', mu: 0.014, rough: 3, tone: ['#93a7ba', '#b8c8d6'], scratch: 70 },
    { name: 'snow-ice, swept first thing this morning', mu: 0.017, rough: 4, tone: ['#c3cfda', '#e1e8ee'], scratch: 45 },
    { name: 'rink ice, flooded and frozen overnight', mu: 0.011, rough: 0, tone: ['#a9bccc', '#cfdbe5'], scratch: 25 }
  ];
  var FIGURES = [
    { id: 'fo', name: 'Circle eight, forward outside edge', short: 'forward outside eight', pushV: 3.1, mu: 1.0, back: false, turn: false,
      note: 'The first figure anyone learns, and the hardest to do perfectly: two plain circles on the outside edge, one on each foot.' },
    { id: 'fi', name: 'Circle eight, forward inside edge', short: 'forward inside eight', pushV: 3.0, mu: 1.3, back: false, turn: false,
      note: 'The inside edge bites harder and slows you sooner, so the lean has to come off faster on the far side of each circle.' },
    { id: 'bo', name: 'Circle eight, back outside edge', short: 'back outside eight', pushV: 2.9, mu: 1.05, back: true, turn: false,
      note: 'Skated backwards, looking over your shoulder. You cannot push as hard going backwards, so there is less speed to spend on each circle.' },
    { id: 'th', name: 'Three eight, forward outside to back inside', short: 'three eight', pushV: 3.2, mu: 1.0, mu2: 1.3, back: false, turn: true,
      note: 'At the top of each circle you turn on the blade from forwards to backwards, leaving a little mark like a figure 3. The judges want it exactly opposite the centre.' }
  ];
  var JUDGES = [
    ['Mr Ashby', 'cares about roundness above everything', [1.35, 1, 1]],
    ['Dr Fairlie', 'walks out to look at the retracing on his knees', [1, 1.4, 0.9]],
    ['Colonel Prynne', 'marks down every flat and every push off the cross', [0.9, 1, 1.4]],
    ['Mrs Halloran', 'judged at Davos and is very hard to please', [1.15, 1.15, 1.15]],
    ['Mr Tennant', 'is generous with beginners', [0.85, 0.85, 0.9]],
    ['Miss Corbet', 'looks at the size and balance of the circles first', [1.2, 1, 1]],
    ['the Reverend Mr Oakes', 'skated these figures for forty winters', [1, 1.2, 1.1]]
  ];
  var WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

  var day = null, offset = 0;

  function buildDay(off) {
    var d = dateFor(off);
    var R = rng(seedFor(d));
    var pl = PLACES[int(R, 0, PLACES.length - 1)];
    var ice = pick(R, ICE);
    var fig = pick(R, FIGURES);
    var judges = shuffle(R, JUDGES).slice(0, 3).map(function (j) {
      return { name: j[0], how: j[1], w: j[2], bias: Math.round((R() - 0.5) * 4) / 10 };
    });
    var wdir = int(R, 0, 7);
    var wstr = [0, 0.02, 0.035, 0.05][int(R, 0, 3)];
    var ang = wdir * Math.PI / 4 + Math.PI / 2;      // wind blowing from the named direction (north is up)
    var rough = [];
    for (var i = 0; i < ice.rough; i++) {
      var side = R() < 0.5 ? -1 : 1;
      var a = R() * Math.PI * 2;
      var rr = 1.6 + R() * 1.4;
      rough.push({ x: side * 2.4 + Math.cos(a) * rr, y: Math.sin(a) * rr * 0.9, r: 0.45 + R() * 0.45, k: 0.6 + R() * 0.6 });
    }
    var scratches = [];
    for (var s = 0; s < ice.scratch; s++) {
      scratches.push({ x: (R() - 0.5) * 16, y: (R() - 0.5) * 11, r: 1 + R() * 6, a0: R() * 6.3, da: (0.3 + R() * 1.6) * (R() < 0.5 ? -1 : 1), o: 0.05 + R() * 0.12 });
    }
    day = {
      date: d, place: pl, year: int(R, pl[2], pl[3]), ice: ice, fig: fig, judges: judges,
      radius: Math.round((2.2 + R() * 0.45) * 20) / 20,
      wind: { name: wstr === 0 ? 'still air' : (['a breath', 'a light breeze', 'a steady breeze'][[0.02, 0.035, 0.05].indexOf(wstr)] + ' from the ' + WINDS[wdir]),
              x: Math.cos(ang) * wstr, y: Math.sin(ang) * wstr },
      rough: rough, scratches: scratches
    };
  }

  /* ---------- canvases ---------- */
  var cv = $('ice'), ctx = cv.getContext('2d');
  var iceCv = document.createElement('canvas'); iceCv.width = W; iceCv.height = H;
  var trCv = document.createElement('canvas'); trCv.width = W; trCv.height = H;
  var tctx = trCv.getContext('2d');
  function sx(x) { return CX + x * SC; }
  function sy(y) { return CY + y * SC; }

  function paintIce() {
    var g = iceCv.getContext('2d');
    var t = day.ice.tone;
    var grd = g.createRadialGradient(CX, CY, 40, CX, CY, 420);
    grd.addColorStop(0, t[1]); grd.addColorStop(1, t[0]);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    var R = rng(seedFor(day.date) ^ 0x9e37);
    // mottling and air bubbles in the ice
    for (var i = 0; i < 260; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.015 + R() * 0.035) + ')';
      g.beginPath(); g.arc(R() * W, R() * H, 2 + R() * 22, 0, 7); g.fill();
    }
    if (day.ice.mu === 0.012) {
      for (var b = 0; b < 90; b++) {
        g.strokeStyle = 'rgba(220,235,255,' + (0.08 + R() * 0.15) + ')';
        g.beginPath(); g.arc(R() * W, R() * H, 0.6 + R() * 2, 0, 7); g.stroke();
      }
    }
    // other people's skating
    g.lineCap = 'round';
    day.scratches.forEach(function (s) {
      g.strokeStyle = 'rgba(255,255,255,' + s.o + ')';
      g.lineWidth = 0.8;
      g.beginPath(); g.arc(sx(s.x), sy(s.y), s.r * SC, s.a0, s.a0 + s.da, s.da < 0); g.stroke();
    });
    // rough patches
    day.rough.forEach(function (p) {
      var rg = g.createRadialGradient(sx(p.x), sy(p.y), 2, sx(p.x), sy(p.y), p.r * SC);
      rg.addColorStop(0, 'rgba(240,246,252,.55)'); rg.addColorStop(1, 'rgba(240,246,252,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(sx(p.x), sy(p.y), p.r * SC, 0, 7); g.fill();
      for (var k = 0; k < 40; k++) {
        var a = R() * 6.3, d = R() * p.r * SC * 0.85;
        g.fillStyle = 'rgba(255,255,255,' + (0.2 + R() * 0.4) + ')';
        g.fillRect(sx(p.x) + Math.cos(a) * d, sy(p.y) + Math.sin(a) * d, 1.4, 1.4);
      }
    });
    // swept snow at the edges
    for (var e = 0; e < 2; e++) {
      var yy = e ? H : 0;
      var sg = g.createLinearGradient(0, yy, 0, e ? H - 26 : 26);
      sg.addColorStop(0, 'rgba(245,248,252,.95)'); sg.addColorStop(1, 'rgba(245,248,252,0)');
      g.fillStyle = sg; g.fillRect(0, e ? H - 26 : 0, W, 26);
    }
    // the centre cross, scratched with a skate point
    g.strokeStyle = 'rgba(30,40,60,.6)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(CX - 8, CY); g.lineTo(CX + 8, CY); g.moveTo(CX, CY - 8); g.lineTo(CX, CY + 8); g.stroke();
    // a judge's chair at the edge, and the brazier
    g.fillStyle = 'rgba(60,40,30,.8)';
    g.fillRect(W - 46, 4, 14, 12); g.fillRect(W - 66, 4, 14, 12); g.fillRect(W - 86, 4, 14, 12);
  }

  /* ---------- state ---------- */
  var S = null;
  var keys = { l: false, r: false };
  var showGuide = true;

  function lobeKey(n) { return n % 2; }
  function lobeSign(n) { return lobeKey(n) === 0 ? 1 : -1; }
  function lobeCentre(n) { return { x: lobeSign(n) * day.radius, y: 0 }; }

  function freshState() {
    return {
      running: false, done: false, t: 0,
      x: 0, y: 0, th: -Math.PI / 2, v: 0, lean: 0,
      lobe: 0, sweep: 0, lastAng: 0, lobeT: 0, flatT: 0, inFlat: false,
      turned: false, back: day.fig.back, mu: day.fig.mu,
      pushes: [], turns: [], flats: [], pts: [], lastPt: null, end: '', score: null, shake: 0
    };
  }

  function start() {
    S = freshState();
    S.running = true;
    S.v = day.fig.pushV;
    S.lean = Math.atan(S.v * S.v / (G * day.radius)) / DEG;   // strike off at the right lean for this speed
    var c = lobeCentre(0);
    S.lastAng = Math.atan2(S.y - c.y, S.x - c.x);
    S.lastPt = { x: 0, y: 0 };
    tctx.clearRect(0, 0, W, H);
    $('bStart').style.display = 'none';
    $('bAgain').style.display = 'none';
    $('bPush').disabled = false;
    $('bTurn').disabled = !day.fig.turn;
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    say('Off you go on the <b>right ' + (day.fig.back ? 'back ' : '') + (day.fig.id === 'fi' ? 'inside' : 'outside') + ' edge</b>, curving clockwise. Ease the lean off as you slow.');
    cv.focus && cv.focus();
  }

  function say(h) { $('msg').innerHTML = h; }

  function push() {
    if (!S || !S.running) return;
    var prog = S.sweep * lobeSign(S.lobe);
    if (prog < 2 * Math.PI - 0.45) {
      say('Not yet. In a figure you only change feet at the centre cross, once the circle is closed.');
      return;
    }
    var d = Math.hypot(S.x, S.y);
    S.pushes.push(d);
    S.lobe++;
    if (S.lobe >= PASSES * 2) { finish('complete'); return; }
    S.sweep = 0;
    var c = lobeCentre(S.lobe);
    S.lastAng = Math.atan2(S.y - c.y, S.x - c.x);
    S.v = Math.max(S.v, day.fig.pushV);
    S.lean = -S.lean * 0.6 + lobeSign(S.lobe) * 0.4 * Math.atan(S.v * S.v / (G * day.radius)) / DEG;
    S.turned = false; S.back = day.fig.back; S.mu = day.fig.mu;
    S.lobeT = 0; S.flatT = 0; S.inFlat = false;
    var cm = Math.round(d * 100);
    say((cm <= 15 ? 'Clean change of feet on the cross. ' : 'Changed feet ' + cm + ' cm off the cross. ') +
        'Now the ' + (lobeSign(S.lobe) > 0 ? 'right foot, curving clockwise' : 'left foot, curving anticlockwise') +
        ': tracing ' + (Math.floor(S.lobe / 2) + 1) + ' of ' + PASSES + '.');
  }

  function turn() {
    if (!S || !S.running || !day.fig.turn || S.turned) return;
    var prog = S.sweep * lobeSign(S.lobe);
    var err = Math.abs(prog - Math.PI) / DEG;
    S.turns.push(err);
    S.turned = true; S.back = !S.back; S.mu = day.fig.mu2;
    S.v = Math.max(0.2, S.v - 0.12);
    S.shake = 0.25;
    say(err < 12 ? 'A neat three, right at the top of the circle.' : 'Turned ' + Math.round(err) + '\u00b0 ' + (prog < Math.PI ? 'early' : 'late') + '. The judges will see that little 3 is off the top.');
  }

  function finish(why) {
    S.running = false; S.done = true; S.end = why;
    $('bPush').disabled = true; $('bTurn').disabled = true;
    $('bAgain').style.display = '';
    S.score = judge();
    showVerdict();
  }

  /* ---------- the physics ---------- */
  function step(dt) {
    if (keys.l) S.lean -= 32 * dt;
    if (keys.r) S.lean += 32 * dt;
    S.lean = clamp(S.lean, -38, 38);
    S.t += dt; S.lobeT += dt;
    if (S.shake > 0) S.shake -= dt;
    var dirx = Math.cos(S.th), diry = Math.sin(S.th);
    var extra = 0;
    for (var i = 0; i < day.rough.length; i++) {
      var p = day.rough[i];
      var dd = Math.hypot(S.x - p.x, S.y - p.y);
      if (dd < p.r) {
        var f = 1 - dd / p.r;
        extra += 0.12 * f * p.k;
        S.th += (Math.random() - 0.5) * 0.7 * f * p.k * Math.sqrt(dt);
        S.shake = Math.max(S.shake, 0.08);
      }
    }
    var decel = (day.ice.mu * S.mu + extra) * G + 0.006 * S.v * S.v - (day.wind.x * dirx + day.wind.y * diry);
    S.v -= decel * dt;
    if (S.v < 0.3) { S.v = Math.max(S.v, 0); finish('stopped'); return; }
    var k = G * Math.tan(S.lean * DEG) / Math.max(S.v * S.v, 0.05);
    k = clamp(k, -1 / 0.6, 1 / 0.6);
    S.th += k * S.v * dt;
    S.x += Math.cos(S.th) * S.v * dt;
    S.y += Math.sin(S.th) * S.v * dt;

    var c = lobeCentre(S.lobe), s = lobeSign(S.lobe);
    var ang = Math.atan2(S.y - c.y, S.x - c.x);
    S.sweep += wrap(ang - S.lastAng); S.lastAng = ang;
    var prog = S.sweep * s;

    // flats: leaning against the circle, so the edge rolls over
    if (S.lobeT > 0.6 && S.lean * s < -0.5) {
      S.flatT += dt;
      if (!S.inFlat && S.flatT > 0.18) { S.inFlat = true; S.flats.push(S.lobe); say('<b>A flat.</b> You leaned against the circle and the blade rolled over on to the other edge.'); }
    } else { S.flatT = 0; S.inFlat = false; }

    if (day.fig.turn && !S.turned && prog > Math.PI + 0.9) {
      S.turned = true; S.turns.push(90); S.back = !S.back; S.mu = day.fig.mu2;
      say('You went past the top of the circle without the turn. That three is missing.');
    }
    if (prog > 2 * Math.PI + 1.0) { finish('overran'); return; }
    if (Math.abs(S.x) > W / 2 / SC - 0.2 || Math.abs(S.y) > H / 2 / SC - 0.3) { finish('off'); return; }

    // the tracing
    var lp = S.lastPt;
    if (Math.hypot(S.x - lp.x, S.y - lp.y) > 0.04) {
      tctx.strokeStyle = 'rgba(250,253,255,.9)'; tctx.lineWidth = 1.3; tctx.lineCap = 'round';
      tctx.beginPath(); tctx.moveTo(sx(lp.x), sy(lp.y)); tctx.lineTo(sx(S.x), sy(S.y)); tctx.stroke();
      S.pts.push({ x: S.x, y: S.y, key: lobeKey(S.lobe), pass: Math.floor(S.lobe / 2) });
      S.lastPt = { x: S.x, y: S.y };
    }
  }

  /* ---------- the judging ---------- */
  function fitCircle(pts) {
    // Kasa fit: x^2 + y^2 + D x + E y + F = 0, least squares
    var n = pts.length; if (n < 8) return null;
    var sxx = 0, sxy = 0, syy = 0, sx1 = 0, sy1 = 0, sxz = 0, syz = 0, sz = 0;
    pts.forEach(function (p) {
      var z = p.x * p.x + p.y * p.y;
      sxx += p.x * p.x; sxy += p.x * p.y; syy += p.y * p.y; sx1 += p.x; sy1 += p.y;
      sxz += p.x * z; syz += p.y * z; sz += z;
    });
    var A = [[sxx, sxy, sx1], [sxy, syy, sy1], [sx1, sy1, n]], b = [-sxz, -syz, -sz];
    var det = function (m) {
      return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    };
    var D0 = det(A); if (Math.abs(D0) < 1e-9) return null;
    var sol = [0, 1, 2].map(function (c) {
      var M = A.map(function (row, i) { return row.map(function (v, j) { return j === c ? b[i] : v; }); });
      return det(M) / D0;
    });
    var cx = -sol[0] / 2, cy = -sol[1] / 2, r = Math.sqrt(Math.max(0, cx * cx + cy * cy - sol[2]));
    var ss = 0;
    pts.forEach(function (p) { var e = Math.hypot(p.x - cx, p.y - cy) - r; ss += e * e; });
    return { x: cx, y: cy, r: r, rms: Math.sqrt(ss / n) };
  }

  function judge() {
    var out = { keys: [], lobes: S.lobe + (S.end === 'complete' ? 0 : 0), notes: [] };
    var done = S.end === 'complete' ? PASSES * 2 : S.lobe;           // closed circles
    var cats = { shape: 0, retrace: 0, form: 0, place: 0 };
    for (var k = 0; k < 2; k++) {
      var all = S.pts.filter(function (p) { return p.key === k; });
      var fit = fitCircle(all);
      var byPass = [0, 1, 2].map(function (ps) { return all.filter(function (p) { return p.pass === ps; }); });
      var ret = null;
      if (byPass[0].length > 10 && (byPass[1].length > 10 || byPass[2].length > 10)) {
        var sum = 0, cnt = 0, ref = byPass[0];
        [1, 2].forEach(function (ps) {
          byPass[ps].forEach(function (p, i) {
            if (i % 2) return;
            var best = 1e9;
            for (var j = 0; j < ref.length; j++) { var dd = (p.x - ref[j].x) * (p.x - ref[j].x) + (p.y - ref[j].y) * (p.y - ref[j].y); if (dd < best) best = dd; }
            sum += Math.sqrt(best); cnt++;
          });
        });
        ret = cnt ? sum / cnt : null;
      }
      out.keys.push({ fit: fit, ret: ret });
    }
    var A = out.keys[0], B = out.keys[1];
    // roundness
    var rms = [A, B].filter(function (q) { return q.fit; }).map(function (q) { return q.fit.rms * 100; });
    out.rms = rms.length ? rms.reduce(function (a, b) { return a + b; }, 0) / rms.length : null;
    cats.shape += out.rms == null ? 3 : out.rms / 12;
    // retracing
    var rets = [A, B].filter(function (q) { return q.ret != null; }).map(function (q) { return q.ret * 100; });
    out.ret = rets.length ? rets.reduce(function (a, b) { return a + b; }, 0) / rets.length : null;
    cats.retrace += out.ret == null ? 1.5 : out.ret / 14;
    // size, balance, line
    if (A.fit && B.fit) {
      out.bal = Math.abs(A.fit.r - B.fit.r) * 100;
      out.size = ((A.fit.r + B.fit.r) / 2) * 100;
      out.axis = (Math.abs(A.fit.y) + Math.abs(B.fit.y)) / 2 * 100;
      cats.place += out.bal / 20 + Math.max(0, Math.abs(out.size - day.radius * 100) - 20) / 30 + out.axis / 25;
    } else { cats.place += 1.5; }
    // pushes, flats, turns, unskated circles
    out.pushOff = S.pushes.length ? S.pushes.reduce(function (a, b) { return a + b; }, 0) / S.pushes.length * 100 : null;
    cats.form += Math.min(1.5, S.pushes.reduce(function (a, d) { return a + Math.max(0, d * 100 - 15) / 35; }, 0));
    cats.form += S.flats.length * 0.3;
    cats.form += S.turns.reduce(function (a, e) { return a + (e >= 90 ? 0.9 : e / 25); }, 0);
    if (day.fig.turn) cats.form += Math.max(0, done - S.turns.length) * 0.9;
    out.missing = PASSES * 2 - done;
    cats.form += out.missing * 0.7;
    out.cats = cats;
    out.marks = day.judges.map(function (j) {
      var pen = cats.shape * j.w[0] + cats.retrace * j.w[1] + cats.place + cats.form * j.w[2];
      return clamp(Math.round((6 - pen + j.bias) * 10) / 10, 0, 6);
    });
    out.avg = out.marks.reduce(function (a, b) { return a + b; }, 0) / 3;
    out.done = done;
    return out;
  }

  function showVerdict() {
    var sc = S.score;
    var why = { complete: 'You skated the figure through, all three tracings.',
      stopped: 'You ran out of speed and came to a stop on the ice, ' + sc.done + ' of ' + PASSES * 2 + ' circles closed.',
      overran: 'You came round past the centre without changing feet, and ran off the figure.',
      off: 'You wandered right off the figure towards the snow at the edge.' }[S.end];
    var cls = sc.avg >= 5 ? 'First class' : sc.avg >= 4 ? 'Second class' : sc.avg >= 3 ? 'Third class' : null;
    function f(v, u) { return v == null ? '&mdash;' : Math.round(v) + (u || ' cm'); }
    var h = '<p><b>' + why + '</b></p>';
    h += '<div class="marks">' + day.judges.map(function (j, i) {
      return '<div class="mark"><span>' + esc(j.name) + '</span><b>' + sc.marks[i].toFixed(1) + '</b><small>out of 6</small></div>';
    }).join('') + '</div>';
    h += '<table class="tally"><tr><th>What the judges looked at</th><th>Yours</th><th>A clean figure</th></tr>' +
      '<tr><td>Roundness: tracing strays from the best circle by</td><td>' + f(sc.rms) + '</td><td>under 5 cm</td></tr>' +
      '<tr><td>Retracing: second and third tracings off the first by</td><td>' + f(sc.ret) + '</td><td>under 6 cm</td></tr>' +
      '<tr><td>Size of circle (the club asked for ' + Math.round(day.radius * 100) + ' cm radius)</td><td>' + f(sc.size) + '</td><td>within 20 cm</td></tr>' +
      '<tr><td>Two circles differ in size by</td><td>' + f(sc.bal) + '</td><td>under 10 cm</td></tr>' +
      '<tr><td>Circles off the long axis by</td><td>' + f(sc.axis) + '</td><td>under 10 cm</td></tr>' +
      '<tr><td>Changed feet off the cross, on average</td><td>' + f(sc.pushOff) + '</td><td>under 15 cm</td></tr>' +
      '<tr><td>Flats</td><td>' + S.flats.length + '</td><td>none</td></tr>' +
      (day.fig.turn ? '<tr><td>Threes off the top of the circle, on average</td><td>' + (S.turns.length ? Math.round(S.turns.reduce(function (a, b) { return a + b; }, 0) / S.turns.length) + '\u00b0' : '&mdash;') + '</td><td>under 10\u00b0</td></tr>' : '') +
      '</table>';
    h += '<p>Average mark <b>' + sc.avg.toFixed(2) + '</b>. ' + (cls ? 'That passes the club&rsquo;s <b>' + cls + '</b> test for the ' + esc(day.fig.short) + '.' : 'The club wants an average of 3 for even its third-class badge. Try again before the thaw.') + '</p>';
    $('verdict').innerHTML = h;
    $('verdict').className = 'verdict ' + (cls ? 'good' : 'warn');
    say('The judges have walked out to look at your tracings. The fitted circles are drawn in amber, and each tracing in its own colour.');
  }

  /* ---------- drawing ---------- */
  function drawSkater(x, y, th, back) {
    var face = back ? th + Math.PI : th;
    ctx.save();
    ctx.translate(sx(x), sy(y));
    if (S.shake > 0) ctx.translate((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2);
    ctx.fillStyle = 'rgba(10,20,30,.25)';
    ctx.beginPath(); ctx.ellipse(5, 6, 13, 8, face, 0, 7); ctx.fill();
    ctx.rotate(face);
    // lean shows as a sideways shift of the body over the blade
    var off = clamp(S.lean, -38, 38) / 38 * 5 * (back ? -1 : 1);
    ctx.translate(0, off);
    ctx.fillStyle = '#2a2b3a';
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 11, 0, 0, 7); ctx.fill();               // coat, shoulders across
    ctx.fillStyle = '#7a2b2b';
    ctx.fillRect(-2, -9, 4, 18);                                                    // scarf
    ctx.strokeStyle = '#2a2b3a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(-6, -16); ctx.moveTo(0, 10); ctx.lineTo(-6, 16); ctx.stroke(); // arms held back
    ctx.fillStyle = '#e8cfb4';
    ctx.beginPath(); ctx.arc(3, 0, 4.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1b22';
    ctx.beginPath(); ctx.arc(2, 0, 4.4, Math.PI * 0.5, Math.PI * 1.5); ctx.fill();   // hat
    ctx.restore();
  }

  function drawGuide() {
    ctx.save();
    ctx.setLineDash([3, 7]);
    ctx.strokeStyle = 'rgba(110,150,240,.5)'; ctx.lineWidth = 1.2;
    [1, -1].forEach(function (s) { ctx.beginPath(); ctx.arc(sx(s * day.radius), sy(0), day.radius * SC, 0, 7); ctx.stroke(); });
    ctx.restore();
  }

  function drawProjection() {
    var x = S.x, y = S.y, th = S.th, v = S.v, mu = (day.ice.mu * S.mu) * G;
    ctx.fillStyle = 'rgba(255,213,106,.9)';
    var dt = 0.05;
    for (var i = 1; i <= 36; i++) {
      v -= (mu + 0.006 * v * v) * dt; if (v < 0.3) break;
      var k = clamp(G * Math.tan(S.lean * DEG) / (v * v), -1 / 0.6, 1 / 0.6);
      th += k * v * dt; x += Math.cos(th) * v * dt; y += Math.sin(th) * v * dt;
      if (i % 3 === 0) { ctx.beginPath(); ctx.arc(sx(x), sy(y), 1.6, 0, 7); ctx.fill(); }
    }
  }

  function drawGauge() {
    var gx = 70, gy = H - 30;
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,20,.72)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(gx - 60, gy - 50, 120, 60, 8) : ctx.rect(gx - 60, gy - 50, 120, 60); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(gx, gy, 40, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    for (var d = -30; d <= 30; d += 10) {
      var a = -Math.PI / 2 + d * DEG * 1.5;
      ctx.beginPath(); ctx.moveTo(gx + Math.cos(a) * 36, gy + Math.sin(a) * 36); ctx.lineTo(gx + Math.cos(a) * 41, gy + Math.sin(a) * 41); ctx.stroke();
    }
    if (S && S.running && showGuide) {
      var c = lobeCentre(S.lobe);
      var dist = Math.hypot(S.x - c.x, S.y - c.y);
      var want = lobeSign(S.lobe) * Math.atan(S.v * S.v / (G * Math.max(0.6, dist))) / DEG;
      var aw = -Math.PI / 2 + clamp(want, -36, 36) * DEG * 1.5;
      ctx.strokeStyle = 'rgba(143,176,255,.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gx + Math.cos(aw) * 33, gy + Math.sin(aw) * 33); ctx.lineTo(gx + Math.cos(aw) * 44, gy + Math.sin(aw) * 44); ctx.stroke();
    }
    var lean = S ? S.lean : 0;
    var al = -Math.PI / 2 + clamp(lean, -36, 36) * DEG * 1.5;
    ctx.strokeStyle = '#ffd56a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(al) * 38, gy + Math.sin(al) * 38); ctx.stroke();
    ctx.fillStyle = 'rgba(232,237,245,.75)'; ctx.font = '600 9px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
    ctx.fillText('LEAN', gx, gy + 5);
    ctx.restore();
  }

  function drawFinished() {
    var cols = ['#8fb0ff', '#ffd56a', '#ff8a6a'];
    ctx.save();
    ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    for (var ps = 0; ps < PASSES; ps++) {
      ctx.strokeStyle = cols[ps];
      ctx.beginPath();
      var prev = null;
      S.pts.forEach(function (p) {
        if (p.pass !== ps) { prev = null; return; }
        if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 0.2) ctx.lineTo(sx(p.x), sy(p.y)); else ctx.moveTo(sx(p.x), sy(p.y));
        prev = p;
      });
      ctx.stroke();
    }
    ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(255,196,80,.95)'; ctx.lineWidth = 1.6;
    S.score.keys.forEach(function (q) {
      if (!q.fit) return;
      ctx.beginPath(); ctx.arc(sx(q.fit.x), sy(q.fit.y), q.fit.r * SC, 0, 7); ctx.stroke();
      ctx.setLineDash([]); ctx.beginPath(); ctx.arc(sx(q.fit.x), sy(q.fit.y), 2.5, 0, 7); ctx.fillStyle = '#ffc450'; ctx.fill(); ctx.setLineDash([6, 5]);
    });
    ctx.restore();
    ctx.fillStyle = 'rgba(8,12,20,.72)'; ctx.fillRect(W - 168, H - 66, 160, 56);
    ctx.font = '600 10px ui-monospace,Menlo,monospace'; ctx.textAlign = 'left';
    ['first tracing', 'second tracing', 'third tracing'].forEach(function (t, i) {
      ctx.fillStyle = cols[i]; ctx.fillRect(W - 158, H - 56 + i * 15, 14, 3); ctx.fillText(t.toUpperCase(), W - 138, H - 52 + i * 15);
    });
  }

  function render() {
    ctx.drawImage(iceCv, 0, 0);
    if (showGuide) drawGuide();
    if (S && S.done) drawFinished(); else ctx.drawImage(trCv, 0, 0);
    if (S && S.running) {
      drawProjection();
      var prog = S.sweep * lobeSign(S.lobe);
      if (prog >= 2 * Math.PI - 0.45) {
        var pulse = 0.5 + 0.5 * Math.sin(performance.now() / 120);
        ctx.strokeStyle = 'rgba(255,213,106,' + (0.4 + 0.5 * pulse) + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(CX, CY, 6 + 6 * pulse, 0, 7); ctx.stroke();
        ctx.fillStyle = '#ffd56a'; ctx.font = '600 11px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
        ctx.fillText('CHANGE FEET', CX, CY - 22);
      }
      if (day.fig.turn && !S.turned && Math.abs(prog - Math.PI) < 0.5) {
        ctx.fillStyle = '#ffd56a'; ctx.font = '600 11px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
        ctx.fillText('TURN', sx(S.x), sy(S.y) - 22);
      }
    }
    if (S && !S.done) drawSkater(S.running ? S.x : 0, S.running ? S.y : 0, S.th, S.back);
    if (!S) { S = freshState(); drawSkater(0, 0, S.th, S.back); S = null; }
    drawGauge();
  }

  function hud() {
    if (!S || (!S.running && !S.done)) {
      $('hPass').textContent = 'not started'; $('hSpeed').textContent = '\u2014'; $('hLean').textContent = '\u2014'; $('hOff').textContent = '\u2014';
      return;
    }
    var n = Math.min(S.lobe, PASSES * 2 - 1);
    $('hPass').textContent = S.done ? 'finished' : (Math.floor(n / 2) + 1) + ' of ' + PASSES + ', ' + (lobeSign(n) > 0 ? 'right' : 'left') + ' foot';
    $('hSpeed').textContent = S.v.toFixed(2) + ' m/s';
    var L = S.lean, s = lobeSign(n);
    $('hLean').textContent = Math.abs(L).toFixed(1) + '\u00b0 ' + (L >= 0 ? 'right' : 'left');
    $('hLeanBox').className = S.running && L * s < 0 && S.lobeT > 0.6 ? 'hot' : '';
    var c = lobeCentre(n);
    var off = (Math.hypot(S.x - c.x, S.y - c.y) - day.radius) * 100;
    $('hOff').textContent = (off >= 0 ? 'outside by ' : 'inside by ') + Math.abs(Math.round(off)) + ' cm';
    $('hOffBox').className = Math.abs(off) > 20 && S.running ? 'hot' : '';
  }

  var last = 0, acc = 0;
  function loop(now) {
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (S && S.running) {
      acc += dt;
      while (acc > 1 / 240 && S.running) { step(1 / 240); acc -= 1 / 240; }
    } else acc = 0;
    render(); hud();
    requestAnimationFrame(loop);
  }

  /* ---------- the plaque ---------- */
  function showDay() {
    $('pWho').textContent = 'Christmas week, ' + day.year + ' \u00b7 the club\u2019s figure tests';
    $('pName').textContent = day.place[0].charAt(0).toUpperCase() + day.place[0].slice(1);
    $('pBlurb').innerHTML = esc(day.place[1]) + ' <b>Today&rsquo;s figure is the ' + esc(day.fig.short) + '.</b> ' + esc(day.fig.note);
    var facts = [
      ['Figure', day.fig.name],
      ['Circles', Math.round(day.radius * 100) + ' cm radius, three times over'],
      ['The ice', day.ice.name + (day.rough.length ? ', ' + day.rough.length + ' rough patch' + (day.rough.length > 1 ? 'es' : '') : '')],
      ['Wind', day.wind.name]
    ];
    day.judges.forEach(function (j, i) { facts.push(['Judge ' + (i + 1), j.name + ', who ' + j.how]); });
    $('facts').innerHTML = facts.map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('dayOut').textContent = day.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (offset === 0 ? ' (today)' : '');
    $('bTurn').style.display = day.fig.turn ? '' : 'none';
  }

  function setDay(off) {
    offset = off;
    buildDay(off);
    paintIce();
    tctx.clearRect(0, 0, W, H);
    S = null;
    $('bStart').style.display = ''; $('bAgain').style.display = 'none';
    $('bPush').disabled = true; $('bTurn').disabled = true;
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    say('');
    showDay();
  }

  /* ---------- input ---------- */
  $('bStart').addEventListener('click', start);
  $('bAgain').addEventListener('click', start);
  $('bPush').addEventListener('click', push);
  $('bTurn').addEventListener('click', turn);
  $('bGuide').addEventListener('click', function () {
    showGuide = !showGuide;
    this.textContent = showGuide ? 'Rub out the chalk' : 'Chalk the circles';
  });
  function holdBtn(id, k) {
    var b = $(id);
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); keys[k] = true; b.setPointerCapture && b.setPointerCapture(e.pointerId); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { keys[k] = false; }); });
  }
  holdBtn('bL', 'l'); holdBtn('bR', 'r');

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.l = true; if (S && S.running) e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.r = true; if (S && S.running) e.preventDefault(); }
    else if (k === ' ' || k === 'Spacebar') { if (S && S.running) { e.preventDefault(); if (!e.repeat) push(); } }
    else if (k === 't' || k === 'T' || k === 'ArrowUp') { if (S && S.running) { e.preventDefault(); turn(); } }
  });
  document.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.l = false;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.r = false;
  });
  window.addEventListener('blur', function () { keys.l = keys.r = false; });

  var drag = null;
  cv.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX }; cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', function (e) {
    if (!drag || !S || !S.running) return;
    var scale = W / cv.getBoundingClientRect().width;
    S.lean = clamp(S.lean + (e.clientX - drag.x) * scale * 0.12, -38, 38);
    drag.x = e.clientX;
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) { cv.addEventListener(ev, function () { drag = null; }); });
  cv.style.touchAction = 'none';

  $('btnDayPrev').addEventListener('click', function () { setDay(offset - 1); });
  $('btnDayToday').addEventListener('click', function () { setDay(0); });
  $('btnDayNext').addEventListener('click', function () { setDay(offset + 1); });

  setDay(0);
  requestAnimationFrame(loop);
})();
