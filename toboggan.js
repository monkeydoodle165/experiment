/* Drift — The Toboggan
   Christmas week in the Engadine, and the club is racing head-first down its ice run. The rider lies on a steel
   toboggan and can do only two things: shift their weight to one side, and dig the rakes on their boots into the
   ice to slow down. Speed comes from the gradient, less runner friction and air. In a bend the toboggan climbs the
   outside bank to the height where the bank can hold it: the faster you go, the higher you ride, and if the height
   you need is above the lip of the bank you go over the top. The rider does not sit still on the bank: they swing
   up it and back, so coming out of one bend you swing across the track and into the next. The day's number picks
   the year, the race, the ice, the weather, where the race starts, how low the lip of Shuttlecock is, and the
   field you are racing against. */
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
    var h = s ^ 0x7c15e2a3;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x51d7) >>> 0;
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
  function sgn(v) { return v < 0 ? -1 : v > 0 ? 1 : 0; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  var G = 9.81, DEG = Math.PI / 180;
  var KD = 0.00105;          // air drag per metre: about 80 mph flat out on the steep
  var RAKE = 3.6;            // m/s^2 from both rakes dug in
  var SPRING = 9, DAMP = 3;  // how the toboggan swings up and down the banks
  var COURSES = 3;

  /* ---------- the run ---------- */
  // [label, length m, gradient deg, radius m (+ right, - left, 0 straight), lip (share of the bank's height), kind]
  var SEGS = [
    ['Top', 40, 6.5, 0, 1, 'start'],
    ['Church Leap', 70, 13.5, 0, 1, 'leap'],
    ['', 60, 7, -120, 1, ''],
    ['Junction', 80, 5, 0, 1, 'junction'],
    ['Brabazon', 60, 6.5, 40, 1, 'bend'],
    ['', 70, 8.5, 0, 1, ''],
    ['Battledore', 55, 7.5, -26, 0.99, 'bend'],
    ['', 25, 7.5, 0, 1, ''],
    ['Shuttlecock', 42, 6, 14, 0.88, 'bend'],
    ['', 110, 8, 200, 1, ''],
    ['Bulpetts', 60, 8.5, -45, 1, 'bend'],
    ['', 80, 9, 0, 1, ''],
    ['Scylla', 45, 9, 55, 0.97, 'bend'],
    ['Charybdis', 45, 9, -55, 0.97, 'bend'],
    ['', 90, 9.5, 0, 1, ''],
    ['Cresta Leap', 40, 15.5, 0, 1, 'leap'],
    ['', 100, 7, 0, 1, ''],
    ['Finish', 160, -15, 0, 1, 'finish']
  ];

  var N, GRAD, KAP, LIP, PX, PY, HD, LABELS, FINISH_S, JUNCTION_S, SHUTTLE_END, SHUTTLE_S, SOFT_S;

  function buildRun(shLip) {
    var total = 0;
    SEGS.forEach(function (sg) { total += sg[1]; });
    N = total + 1;
    GRAD = new Float32Array(N); KAP = new Float32Array(N); LIP = new Float32Array(N);
    PX = new Float32Array(N); PY = new Float32Array(N); HD = new Float32Array(N);
    LABELS = [];
    var s = 0;
    SEGS.forEach(function (sg, k) {
      var L = sg[1];
      if (sg[0]) LABELS.push({ s: s, name: sg[0], kind: sg[5], r: sg[3] });
      if (sg[5] === 'junction') JUNCTION_S = s;
      if (sg[5] === 'finish') FINISH_S = s;
      if (sg[0] === 'Shuttlecock') { SHUTTLE_S = s; SHUTTLE_END = s + L; }
      var nextGrad = k + 1 < SEGS.length ? SEGS[k + 1][2] : sg[2];
      var prevGrad = k > 0 ? SEGS[k - 1][2] : sg[2];
      for (var i = 0; i < L; i++) {
        var t = i / L;
        // gradient eases from the neighbours over the first and last 12 m
        var g = sg[2];
        if (i < 12) g = prevGrad + (sg[2] - prevGrad) * smooth((i + 12) / 24);
        if (L - i < 12) g = sg[2] + (nextGrad - sg[2]) * smooth((12 - (L - i)) / 24);
        GRAD[s + i] = g * DEG;
        var k0 = sg[3] ? 1 / sg[3] : 0;
        var ramp = Math.abs(sg[3]) < 100 ? smooth(Math.min(t / 0.3, (1 - t) / 0.3)) : 1;
        KAP[s + i] = k0 * ramp;
        LIP[s + i] = sg[0] === 'Shuttlecock' ? shLip : sg[4];
      }
      s += L;
    });
    GRAD[N - 1] = GRAD[N - 2]; LIP[N - 1] = 1;
    // lay the centre line out on the hillside, running roughly downhill (up the screen on the map)
    var x = 0, y = 0, h = Math.PI / 2;
    for (var j = 0; j < N; j++) {
      PX[j] = x; PY[j] = y; HD[j] = h;
      h -= KAP[j];
      x += Math.cos(h); y += Math.sin(h);
    }
    SOFT_S = FINISH_S - 360;
  }

  function at(arr, s) {
    var i = Math.floor(s);
    if (i < 0) return arr[0];
    if (i >= N - 1) return arr[N - 1];
    var f = s - i;
    return arr[i] * (1 - f) + arr[i + 1] * f;
  }
  function labelAt(s) {
    var name = '';
    for (var i = 0; i < LABELS.length; i++) if (LABELS[i].s <= s + 0.01) name = LABELS[i].name;
    return name;
  }

  // how far up the bank a toboggan rides for a given sideways load (in g): 0 floor, 1 the top of the bank
  function bankFor(r) { return 1.15 * (2 / Math.PI) * Math.atan(r); }
  function loadFor(b) { return Math.tan(b / 1.15 * Math.PI / 2); }

  /* ---------- the world ---------- */
  var RACES = [
    ['the Christmas Cup', 'An old silver cup, three courses, fastest aggregate wins. The club secretary has put it on a table by the finish with a bottle of something beside it.'],
    ['the Boxing Day Sweepstakes', 'Everyone puts five francs in, the fastest aggregate over three courses takes the lot, and the hotel orchestra has come out to play by the finish hut.'],
    ['the Engadine Plate', 'Open to any member who has ridden from the Top this season. Three courses, and the Plate goes on the mantelpiece of the winner\u2019s hotel for a year.'],
    ['the Old Year Handicap', 'The last race before the year turns. Three courses, aggregate time, and a dinner afterwards for which the loser of a private bet is paying.'],
    ['the Holly Stakes', 'A race the club runs every Christmas week for a sprig of holly in a silver frame. Nobody remembers who started it, but everyone wants it.'],
    ['the Visitors\u2019 Cup', 'Open to anyone staying in the valley for the winter. Three courses, and the hotels have sent their guests up in sleighs to watch.'],
    ['the Novices\u2019 Race', 'For riders in their first season. Three courses, and the old hands are lining the bank at Shuttlecock in the hope of seeing somebody go over.']
  ];
  var ICE = [
    { name: 'black ice, swept at dawn and very fast', mu: 0.0095, soft: 1, tone: ['#a8c4dc', '#cfe0ee'] },
    { name: 'hard and fast after a clear night', mu: 0.011, soft: 1, tone: ['#b4cbe0', '#d6e4f0'] },
    { name: 'good, with a little loose snow in the ruts', mu: 0.0135, soft: 1, tone: ['#c2d4e4', '#e0eaf3'] },
    { name: 'hard at the top, soft at the bottom where the sun gets in', mu: 0.011, soft: 1.9, tone: ['#b8cde0', '#d9e6f1'] },
    { name: 'new snow brushed off this morning, a little sticky', mu: 0.018, soft: 1, tone: ['#cdd9e5', '#e8eef4'] }
  ];
  var WEATHER = [
    { name: 'a hard blue sky, fifteen degrees of frost', snow: 0, sky: '#eaf1f8' },
    { name: 'bright sun, the shadows blue on the snow', snow: 0, sky: '#eef3f8' },
    { name: 'grey and still, a little snow drifting down', snow: 50, sky: '#e2e7ec' },
    { name: 'snowing steadily, the far bank hard to see', snow: 140, sky: '#dde2e8' },
    { name: 'a thin mist lying in the valley below the run', snow: 0, sky: '#e4e9ee' }
  ];
  var RIDERS = [
    'Mr A. Fenwick', 'Capt. R. Ord', 'the Hon. E. Leslie', 'Herr K. Bauer', 'M. P. Delaroche', 'Mr J. Tyrrell',
    'Count Valsecchi', 'Mr E. Hartigan', 'Lieut. Mostyn', 'Dr F. Kessler', 'Mr H. Van Loon', 'Mr C. Pemberton',
    'Miss M. Aldridge', 'Mr T. Brett'
  ];

  var day = null, offset = 0;

  function buildDay(off) {
    var d = dateFor(off);
    var R = rng(seedFor(d));
    var year = int(R, 1886, 1912);
    var race = pick(R, RACES);
    var ice = pick(R, ICE);
    var wx = pick(R, WEATHER);
    var fromTop = R() < 0.7;
    var shLip = Math.round((0.84 + R() * 0.07) * 100) / 100;
    buildRun(shLip);
    var seat = year >= 1902;
    var field = shuffle(R, RIDERS).slice(0, 5).map(function (n) {
      return { name: n, skill: 1.025 + R() * 0.105, nerve: R(), times: [], fell: null };
    });
    var trees = [], crowd = [], bales = [];
    var TR = rng(seedFor(d) ^ 0x3171);
    for (var k = 0; k < 520; k++) {
      var si = Math.floor(TR() * (N - 1));
      var side = TR() < 0.5 ? -1 : 1;
      var dist = 9 + TR() * 55;
      var h = HD[si];
      var tx = PX[si] + Math.sin(h) * dist * side, ty = PY[si] - Math.cos(h) * dist * side;
      var ok = true;
      for (var q = 0; q < N; q += 4) {
        var dx = PX[q] - tx, dy = PY[q] - ty;
        if (dx * dx + dy * dy < 196) { ok = false; break; }
      }
      if (ok) trees.push({ x: tx, y: ty, r: 1.6 + TR() * 2.2, t: TR() });
    }
    LABELS.forEach(function (lb) {
      if (lb.kind !== 'bend' && lb.kind !== 'leap' && lb.kind !== 'finish') return;
      var n = lb.name === 'Shuttlecock' ? 40 : 14;
      for (var c = 0; c < n; c++) {
        var si = Math.min(N - 2, Math.floor(lb.s + TR() * 40));
        var outside = lb.r > 0 ? -1 : 1;
        var side = lb.r ? (TR() < 0.75 ? outside : -outside) : (TR() < 0.5 ? -1 : 1);
        if (lb.name === 'Shuttlecock' && side === outside) side = -outside;   // nobody stands where the riders land
        var dist = (HALF + wallW(si, side) + 12 + TR() * 26) / SCL;
        var h = HD[si];
        crowd.push({ x: PX[si] + Math.sin(h) * dist * side, y: PY[si] - Math.cos(h) * dist * side,
          c: pick(TR, ['#2a2a35', '#5a2a2a', '#2a3a5a', '#4a3a28', '#6a1f2a', '#1f3a2f', '#3b2b4f']) });
      }
    });
    for (var b = SHUTTLE_S + 8; b < SHUTTLE_END + 6; b += 2.2) {
      var hh = HD[b | 0], ou = -1, bd = (HALF + wallW(b | 0, -1) + 10) / SCL;
      bales.push({ x: PX[b | 0] + Math.sin(hh) * bd * ou, y: PY[b | 0] - Math.cos(hh) * bd * ou, h: hh });
    }
    day = {
      date: d, year: year, race: race, ice: ice, wx: wx, fromTop: fromTop, shLip: shLip, seat: seat,
      auth: seat ? 0.36 : 0.27, field: field, trees: trees, crowd: crowd, bales: bales
    };
    day.ideal = idealTime();
  }

  function muAt(s) { return day.ice.mu * (s > SOFT_S ? day.ice.soft : 1); }
  function startS() { return day.fromTop ? 0 : JUNCTION_S; }

  // the best a perfect rider could do: as fast as gravity allows, raking just enough to stay below every lip
  function idealTime() {
    var cap = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      var k = Math.abs(KAP[i]);
      cap[i] = k > 0.004 ? Math.sqrt(loadFor(LIP[i] - 0.13) * G / k) : 99;
    }
    for (var j = N - 2; j >= 0; j--) cap[j] = Math.min(cap[j], Math.sqrt(cap[j + 1] * cap[j + 1] + 2 * RAKE));
    var v = 4.5, t = 0;
    for (var s = startS(); s < FINISH_S; s++) {
      var a = G * (Math.sin(GRAD[s]) - muAt(s) * Math.cos(GRAD[s])) - KD * v * v;
      v = Math.min(cap[s + 1], Math.sqrt(Math.max(0.5, v * v + 2 * a)));
      t += 1 / v;
    }
    return t;
  }

  /* ---------- the ride ---------- */
  var S = null;            // the current course
  var race = null;         // the whole race: your times and the field's
  var keys = { l: false, r: false, rake: false };

  function newRace() {
    race = { course: 0, mine: [], fell: null, shuttle: false, best: [] };
    day.field.forEach(function (f) { f.times = []; f.fell = null; });
  }

  function readyCourse() {
    var s0 = startS();
    S = { s: s0, v: 0, x: 0, vx: 0, steer: 0, t: 0, running: false, done: false, crashed: false, fallAt: '',
      splits: {}, peak: 0, peakAt: '', raked: 0, walls: 0, spray: [], fly: 0, finished: false, tumble: 0 };
    $('bGo').style.display = ''; $('bGo').disabled = false;
    $('bNext').style.display = 'none';
    $('bGo').innerHTML = 'Push off from ' + (day.fromTop ? 'the Top' : 'Junction') + ' (Space)<small>Course ' + (race.course + 1) + ' of ' + COURSES + '. A short run, a dive on to the toboggan, and you are away.</small>';
    say('Course <b>' + (race.course + 1) + '</b>. You are lying on the toboggan at ' + (day.fromTop ? 'the Top' : 'Junction') + ', chin over the front. The starter is waiting.');
  }

  function go() {
    if (!S || S.running || S.done) return;
    S.running = true; S.v = 4.5;
    $('bGo').style.display = 'none';
    say('Away. Shift your weight with &larr; &rarr;, and hold <b>&darr;</b> (or S) to dig in the rakes.');
  }

  function step(dt) {
    var s = S.s, v = S.v;
    var gr = at(GRAD, s), kap = at(KAP, s), lip = at(LIP, s);
    var mu = muAt(s);
    if (S.crashed) {
      S.v = Math.max(0, v - 14 * dt);
      S.s += S.v * dt * 0.6;
      S.fly = Math.min(1.9, S.fly + dt * (1.4 + v * 0.06));
      S.tumble += dt * 9 * (S.v / 10 + 0.3);
      if (S.v <= 0) endCourse();
      return;
    }
    var rake = keys.rake || S.finished;
    var a = G * (Math.sin(gr) - mu * Math.cos(gr)) - KD * v * v - (rake ? RAKE : 0) - 0.55 * Math.abs(S.vx);
    if (rake && v > 1 && !S.finished) {
      S.raked += dt;
      if (Math.random() < dt * 60) S.spray.push({ x: S.x, s: s - 0.8, l: 0.5, dx: (Math.random() - 0.5) * 2, ds: -Math.random() * 3 });
    }
    v = Math.max(S.finished ? 0 : 0.8, v + a * dt);
    if (S.finished && v < 0.6) v = 0;
    S.v = v;
    S.s = s + v * dt;
    if (!S.finished) S.t += dt;

    // the bank holds you at the height where its slope can supply the turn
    var load = v * v * Math.abs(kap) / G;
    var xeq = -sgn(kap) * bankFor(load);
    var target = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    S.steer += (target - S.steer) * Math.min(1, dt * 6);
    var xt = xeq + S.steer * day.auth + Math.sin(S.s * 0.37) * 0.015;
    S.vx += (SPRING * (xt - S.x) - DAMP * S.vx) * dt;
    S.x += S.vx * dt;
    S.xeq = xeq; S.load = load;

    var outside = Math.abs(kap) > 0.006 && S.x * kap < 0;
    var lim = outside ? lip : 1;
    if (outside && Math.abs(S.x) / lip > S.peak && !S.finished) { S.peak = Math.abs(S.x) / lip; S.peakAt = labelAt(S.s); }
    if (outside && lip < 0.995 && Math.abs(S.x) > lip) {
      S.crashed = true; S.fallAt = labelAt(S.s) || 'the bank';
      say('<b>Over the top at ' + esc(S.fallAt) + '!</b> The toboggan goes one way and you go the other, ' +
        (S.fallAt === 'Shuttlecock' ? 'into the straw, to a cheer from the bank.' : 'into the snow beyond the lip.'));
      return;
    }
    if (Math.abs(S.x) > lim) {
      var hard = Math.abs(S.vx);
      S.x = sgn(S.x) * lim;
      S.vx = -S.vx * 0.3;
      if (hard > 0.35 && !S.finished) {
        S.v *= 0.9; S.walls++;
        flash('Thump: you hit the wall at ' + (labelAt(S.s) || 'the straight') + ' and lose speed.');
      }
    }
    // splits
    if (!S.splits.junction && day.fromTop && S.s >= JUNCTION_S) S.splits.junction = S.t;
    if (!S.splits.shuttle && S.s >= SHUTTLE_END) S.splits.shuttle = S.t;
    if (!S.finished && S.s >= FINISH_S) {
      S.finished = true; S.splits.finish = S.t; S.finishV = v;
      say('<b>' + S.t.toFixed(2) + ' s</b> through the finish at ' + Math.round(v * 2.237) + ' mph. Rakes in, and the uphill run-out brings you to a stop.');
    }
    if (S.finished && S.v === 0) endCourse();
    if (S.s >= N - 2) { S.s = N - 2; endCourse(); }
  }

  var flashT = 0;
  function flash(t) { if (flashT <= 0) { $('msg2').textContent = t; flashT = 2.2; } }

  function fieldCourse(c) {
    var R = rng(seedFor(day.date) ^ (0x1234 * (c + 1)));
    day.field.forEach(function (f) {
      if (f.fell) return;
      var risk = 0.02 + 0.07 * f.nerve * (f.skill < 1.04 ? 1.4 : 1);
      if (R() < risk) { f.fell = R() < 0.75 ? 'Shuttlecock' : pick(R, ['Battledore', 'Scylla', 'Charybdis']); return; }
      f.times.push(day.ideal * (f.skill + (R() - 0.5) * 0.022));
    });
  }

  function endCourse() {
    if (S.done) return;
    S.running = false; S.done = true;
    fieldCourse(race.course);
    if (S.crashed) {
      race.fell = S.fallAt; race.shuttle = S.fallAt === 'Shuttlecock';
      race.mine.push(null);
    } else {
      race.mine.push({ t: S.splits.finish, j: S.splits.junction, sh: S.splits.shuttle, peak: S.peak, peakAt: S.peakAt, walls: S.walls, raked: S.raked, v: S.finishV });
    }
    race.course++;
    tally();
    if (S.crashed || race.course >= COURSES) { verdict(); return; }
    $('bNext').style.display = ''; $('bNext').textContent = 'Walk back up for course ' + (race.course + 1);
    var m = race.mine[race.mine.length - 1];
    say('Course ' + race.course + ': <b>' + m.t.toFixed(2) + ' s</b>' +
      (m.sh ? ' (Shuttlecock passed at ' + m.sh.toFixed(2) + ' s)' : '') + '. You rode ' + Math.round(m.peak * 100) +
      '% of the way to the lip at ' + esc(m.peakAt || 'the bends') + (m.walls ? ', and hit the wall ' + m.walls + ' time' + (m.walls > 1 ? 's' : '') : '') +
      '. The boy with the sledge is towing your toboggan back up.');
  }

  function fmt(t) { return t == null ? '&mdash;' : t.toFixed(2); }

  function standings() {
    var rows = [];
    var c = race.course;
    var mineAgg = 0, mineOk = !race.fell;
    race.mine.forEach(function (m) { if (m) mineAgg += m.t; });
    rows.push({ name: 'You', you: true, times: race.mine.map(function (m) { return m ? m.t : null; }), agg: mineOk ? mineAgg : null, fell: race.fell });
    day.field.forEach(function (f) {
      var agg = 0; f.times.forEach(function (t) { agg += t; });
      rows.push({ name: f.name, times: f.times.slice(0, c), agg: f.fell ? null : agg, fell: f.fell });
    });
    rows.sort(function (a, b) {
      if (a.agg == null && b.agg == null) return 0;
      if (a.agg == null) return 1; if (b.agg == null) return -1;
      return a.agg - b.agg;
    });
    return rows;
  }

  function tally() {
    var rows = standings();
    var h = '<table class="tally"><tr><th></th><th>Rider</th>';
    for (var c = 0; c < COURSES; c++) h += '<th>Course ' + (c + 1) + '</th>';
    h += '<th>Aggregate</th></tr>';
    rows.forEach(function (r, i) {
      h += '<tr' + (r.you ? ' class="you"' : '') + '><td>' + (r.agg != null ? i + 1 : '') + '</td><td>' + esc(r.name) + '</td>';
      for (var c = 0; c < COURSES; c++) {
        var t = r.times[c];
        h += '<td>' + (t != null ? t.toFixed(2) : (r.fell && c === r.times.length && c < race.course ? 'fell' : '&mdash;')) + '</td>';
      }
      h += '<td>' + (r.fell ? 'out, fell at ' + esc(r.fell) : fmt(r.agg)) + '</td></tr>';
    });
    h += '</table>';
    $('board').innerHTML = h;
  }

  function verdict() {
    var rows = standings();
    var pos = 0;
    rows.forEach(function (r, i) { if (r.you) pos = i + 1; });
    var v = $('verdict'), h = '';
    var place = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][pos - 1];
    if (race.fell) {
      h += '<p><b>You are out of ' + esc(day.race[0]) + '.</b> A fall ends your race, as it always has: you came off at <b>' + esc(race.fell) + '</b> on course ' + race.course + '.</p>';
      if (race.shuttle) h += '<p>There is a consolation. Anyone who comes off at Shuttlecock is entitled to join the <b>Shuttlecock Club</b> and wear its tie. The secretary is already writing your name in the book.</p>';
      h += '<p>The trick at ' + esc(race.fell) + ' is to arrive slower than feels necessary and to be on the inside of the track as you enter it, so that the swing up the bank starts from low down. Dig the rakes in on the straight before it, not in the bend.</p>';
      v.className = 'verdict warn';
    } else {
      var agg = 0; race.mine.forEach(function (m) { agg += m.t; });
      var best = Math.min.apply(null, race.mine.map(function (m) { return m.t; }));
      h += '<p><b>You finish ' + place + ' in ' + esc(day.race[0]) + '</b>, with an aggregate of <b>' + agg.toFixed(2) + ' s</b> for three courses from ' + (day.fromTop ? 'the Top' : 'Junction') + '. Your fastest course was ' + best.toFixed(2) + ' s.</p>';
      h += '<p>' + (pos === 1 ? 'The cup is yours, and so, by tradition, is the bill for what goes in it tonight.' :
        pos <= 3 ? 'A respectable afternoon. The winner was ' + esc(rows[0].name) + ', ' + (agg - rows[0].agg).toFixed(2) + ' s quicker over the three courses.' :
        'The winner was ' + esc(rows[0].name) + ', ' + (agg - rows[0].agg).toFixed(2) + ' s quicker over the three. Time is lost on the straights by raking, and on the bends by riding too high.') + '</p>';
      var raked = 0, walls = 0, peak = 0;
      race.mine.forEach(function (m) { raked += m.raked; walls += m.walls; peak = Math.max(peak, m.peak); });
      h += '<p>You had the rakes in for ' + raked.toFixed(1) + ' s in all, ' + (walls ? 'hit the wall ' + walls + ' time' + (walls === 1 ? '' : 's') : 'never hit the wall') + ', and your closest call took you ' + Math.round(peak * 100) + '% of the way to the lip. A perfect rider on today&rsquo;s ice could manage about <b>' + day.ideal.toFixed(2) + ' s</b> a course.</p>';
      v.className = pos <= 3 ? 'verdict good' : 'verdict warn';
    }
    v.innerHTML = h;
    $('bNext').style.display = ''; $('bNext').textContent = 'Ride the race again';
    say('');
  }

  /* ---------- drawing ---------- */
  var W = 640, H = 440, SCL = 4.2, RY = H - 78, HALF = 15;
  var cv = $('run'), ctx = cv.getContext('2d');
  var xs = $('section'), xctx = xs.getContext('2d');
  var mp = $('map'), mctx = mp.getContext('2d');
  var flakes = [];
  for (var fi = 0; fi < 160; fi++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.6, v: 20 + Math.random() * 40 });

  function frame() {
    var s = S ? clamp(S.s, 0, N - 2) : startS();
    var px = at(PX, s), py = at(PY, s);
    var i = Math.floor(s), f = s - i;
    var h = HD[i] + (HD[Math.min(N - 1, i + 1)] - HD[i]) * f;
    // look a little ahead so the view turns into the bend before you do
    var la = Math.min(N - 1, i + 6);
    h = h * 0.6 + HD[la] * 0.4;
    var c = Math.cos(h), sn = Math.sin(h);
    return {
      tx: function (x, y) { var dx = x - px, dy = y - py; return [W / 2 + (dx * sn - dy * c) * SCL, RY - (dx * c + dy * sn) * SCL]; },
      h: h
    };
  }

  function wallW(j, side) {
    // pixel width of the wall on one side at sample j: outside walls of bends are tall, the rest are low
    var k = KAP[j];
    var out = k > 0 ? -1 : 1;
    var base = 7;
    if (Math.abs(k) > 0.004 && side === out) return base + 30 * clamp(Math.abs(k) * 14, 0, 1) * LIP[j];
    return base + 4 * clamp(Math.abs(k) * 14, 0, 1);
  }

  function render() {
    var F = frame();
    var s = S ? S.s : startS();
    ctx.fillStyle = day.wx.sky; ctx.fillRect(0, 0, W, H);
    var j0 = Math.max(0, Math.floor(s - 30)), j1 = Math.min(N - 1, Math.floor(s + 110));
    // trees
    day.trees.forEach(function (t) {
      var p = F.tx(t.x, t.y);
      if (p[0] < -30 || p[0] > W + 30 || p[1] < -30 || p[1] > H + 30) return;
      ctx.fillStyle = 'rgba(70,90,110,.16)';
      ctx.beginPath(); ctx.ellipse(p[0] + 4, p[1] + 5, t.r * SCL, t.r * SCL * 0.8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = t.t < 0.5 ? '#2f4a3c' : '#36533f';
      ctx.beginPath(); ctx.arc(p[0], p[1], t.r * SCL, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(240,246,250,.75)';
      ctx.beginPath(); ctx.arc(p[0] - t.r, p[1] - t.r, t.r * SCL * 0.55, 0, 7); ctx.fill();
    });
    // the run: snow banks, then walls, then the floor
    function edge(j, side, extra) {
      var p = F.tx(PX[j], PY[j]);
      var q = F.tx(PX[j] + Math.sin(HD[j]), PY[j] - Math.cos(HD[j]));
      var nx = q[0] - p[0], ny = q[1] - p[1], nl = Math.hypot(nx, ny) || 1;
      var w = HALF + extra;
      return [p[0] + nx / nl * w * side, p[1] + ny / nl * w * side];
    }
    function strip(fn0, fn1, fill) {
      ctx.beginPath();
      for (var j = j0; j <= j1; j++) { var e = fn0(j); if (j === j0) ctx.moveTo(e[0], e[1]); else ctx.lineTo(e[0], e[1]); }
      for (var k = j1; k >= j0; k--) { var e2 = fn1(k); ctx.lineTo(e2[0], e2[1]); }
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    }
    // snow shoulders
    strip(function (j) { return edge(j, -1, wallW(j, -1) + 7); }, function (j) { return edge(j, 1, wallW(j, 1) + 7); }, '#f6f9fc');
    // walls
    strip(function (j) { return edge(j, -1, wallW(j, -1)); }, function (j) { return edge(j, 1, wallW(j, 1)); }, '#dbe7f1');
    // inner shading of the walls
    strip(function (j) { return edge(j, -1, wallW(j, -1) * 0.45); }, function (j) { return edge(j, 1, wallW(j, 1) * 0.45); }, '#cbdbe9');
    // floor
    strip(function (j) { return edge(j, -1, 0); }, function (j) { return edge(j, 1, 0); }, day.ice.tone[0]);
    strip(function (j) { return edge(j, -1, -6); }, function (j) { return edge(j, 1, -6); }, day.ice.tone[1]);
    // lips: red where the lip is low and you can go over it
    [-1, 1].forEach(function (side) {
      ctx.lineWidth = 2;
      for (var j = j0; j < j1; j++) {
        var out = KAP[j] > 0 ? -1 : 1;
        var low = Math.abs(KAP[j]) > 0.004 && side === out && LIP[j] < 0.995;
        var a = edge(j, side, wallW(j, side)), b = edge(j + 1, side, wallW(j + 1, side));
        ctx.strokeStyle = low ? 'rgba(200,70,50,' + (0.35 + (1 - LIP[j]) * 4) + ')' : 'rgba(255,255,255,.9)';
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    });
    // ruts
    ctx.strokeStyle = 'rgba(90,120,150,.18)'; ctx.lineWidth = 1;
    [-0.35, 0.3].forEach(function (o) {
      ctx.beginPath();
      for (var j = j0; j <= j1; j++) { var e = edge(j, 1, (o - 1) * HALF + Math.sin(j * 0.05) * 2); if (j === j0) ctx.moveTo(e[0], e[1]); else ctx.lineTo(e[0], e[1]); }
      ctx.stroke();
    });
    // straw at Shuttlecock
    day.bales.forEach(function (b) {
      var p = F.tx(b.x, b.y);
      if (p[1] < -20 || p[1] > H + 20) return;
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(-(b.h - F.h));
      ctx.fillStyle = '#d8b25a'; ctx.fillRect(-5, -4, 10, 8);
      ctx.fillStyle = 'rgba(140,100,30,.5)'; ctx.fillRect(-5, -1, 10, 1.5);
      ctx.restore();
    });
    // the crowd
    day.crowd.forEach(function (m) {
      var p = F.tx(m.x, m.y);
      if (p[1] < -10 || p[1] > H + 10 || p[0] < -10 || p[0] > W + 10) return;
      ctx.fillStyle = 'rgba(60,70,90,.2)'; ctx.beginPath(); ctx.ellipse(p[0] + 2, p[1] + 3, 4, 3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = m.c; ctx.beginPath(); ctx.arc(p[0], p[1], 3.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#e9cdb0'; ctx.beginPath(); ctx.arc(p[0], p[1], 1.5, 0, 7); ctx.fill();
    });
    // names of the corners, painted on boards by the run
    ctx.font = '600 11px ui-monospace, Menlo, monospace';
    LABELS.forEach(function (lb) {
      if (lb.s < j0 || lb.s > j1) return;
      var j = Math.floor(lb.s);
      var side = lb.r > 0 ? 1 : -1;
      var e = edge(j, side, 44);
      var text = lb.name.toUpperCase();
      var tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(40,30,20,.78)';
      ctx.fillRect(e[0] - tw / 2 - 5, e[1] - 9, tw + 10, 16);
      ctx.fillStyle = '#f3e7c8'; ctx.textAlign = 'center'; ctx.fillText(text, e[0], e[1] + 3);
    });
    ctx.textAlign = 'left';
    // finish line and start lines
    [[FINISH_S, '#c9463a'], [JUNCTION_S, 'rgba(60,60,80,.45)'], [0, 'rgba(60,60,80,.45)']].forEach(function (ln) {
      var j = Math.floor(ln[0]);
      if (j < j0 || j > j1) return;
      var a = edge(j, -1, wallW(j, -1)), b = edge(j, 1, wallW(j, 1));
      ctx.strokeStyle = ln[1]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    });
    // the rider
    if (S) drawRider(F, edge);
    // snow falling
    if (day.wx.snow) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      var n = Math.min(flakes.length, day.wx.snow);
      for (var q = 0; q < n; q++) { var fl = flakes[q]; ctx.beginPath(); ctx.arc(fl.x, fl.y, fl.r, 0, 7); ctx.fill(); }
    }
    // speed streaks along the edges at high speed
    if (S && S.v > 22 && !S.crashed) {
      ctx.strokeStyle = 'rgba(255,255,255,' + clamp((S.v - 22) / 30, 0, 0.35) + ')'; ctx.lineWidth = 1;
      for (var z = 0; z < 10; z++) {
        var yy = (z * 47 + (S.s * 37) % 47) % H, xx = z % 2 ? 20 + z * 3 : W - 20 - z * 3;
        ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + 30); ctx.stroke();
      }
    }
  }

  function drawRider(F, edge) {
    var j = clamp(Math.floor(S.s), 0, N - 2);
    var side = S.x < 0 ? -1 : 1;
    var reach = HALF + wallW(j, side) * 0.92;
    // map x: |x|<=0.3 is the floor, beyond that the wall
    var ax = Math.abs(S.x);
    var px = ax <= 0.3 ? ax / 0.3 * HALF * 0.9 : HALF * 0.9 + (ax - 0.3) / 0.7 * (reach - HALF * 0.9);
    if (S.crashed) px = reach + (S.fly - 0) * 26;
    var p = F.tx(at(PX, S.s), at(PY, S.s));
    var q = F.tx(at(PX, S.s) + Math.sin(HD[j]), at(PY, S.s) - Math.cos(HD[j]));
    var nx = q[0] - p[0], ny = q[1] - p[1], nl = Math.hypot(nx, ny) || 1;
    var cx = p[0] + nx / nl * px * side, cy = p[1] + ny / nl * px * side;
    var rot = -(HD[j] - F.h) + S.vx * 0.25 + (S.crashed ? S.tumble : 0);
    // spray from the rakes
    S.spray.forEach(function (sp) {
      var a = F.tx(at(PX, sp.s), at(PY, sp.s));
      var ax2 = Math.abs(sp.x), sd = sp.x < 0 ? -1 : 1;
      var pp = ax2 <= 0.3 ? ax2 / 0.3 * HALF * 0.9 : HALF * 0.9 + (ax2 - 0.3) / 0.7 * 18;
      ctx.fillStyle = 'rgba(255,255,255,' + sp.l + ')';
      ctx.beginPath(); ctx.arc(a[0] + nx / nl * pp * sd + sp.dx * 4, a[1] + ny / nl * pp * sd, 1.6, 0, 7); ctx.fill();
    });
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(rot);
    var shade = !S.crashed;
    ctx.fillStyle = 'rgba(40,60,80,.25)'; ctx.beginPath(); ctx.ellipse(3, 4, 6, 15, 0, 0, 7); ctx.fill();
    if (shade) {
      // runners
      ctx.strokeStyle = '#5b5f66'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-4, -12); ctx.lineTo(-4, 9); ctx.moveTo(4, -12); ctx.lineTo(4, 9); ctx.stroke();
    }
    // body, head first
    ctx.fillStyle = '#3a2a2a'; ctx.beginPath(); ctx.ellipse(0, -1, 5.2, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a1f22'; ctx.fillRect(-5, -6, 10, 2.5);
    ctx.fillStyle = '#e8cfb4'; ctx.beginPath(); ctx.arc(0, -12.5, 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a2a30'; ctx.beginPath(); ctx.arc(0, -13.3, 3.3, Math.PI, 0); ctx.fill();
    // legs and rakes
    ctx.strokeStyle = '#2c2c34'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    var dig = keys.rake && S.running ? 4 : 0;
    ctx.beginPath(); ctx.moveTo(-2.5, 7); ctx.lineTo(-3.5 - dig * 0.3, 17 + dig); ctx.moveTo(2.5, 7); ctx.lineTo(3.5 + dig * 0.3, 17 + dig); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.restore();
  }

  function drawSection() {
    var w = xs.width, h = xs.height;
    xctx.clearRect(0, 0, w, h);
    xctx.fillStyle = '#0e141c'; xctx.fillRect(0, 0, w, h);
    var s = S ? S.s : startS();
    var kap = at(KAP, s), lip = at(LIP, s);
    var out = kap > 0 ? -1 : 1;
    var bend = Math.abs(kap) > 0.006;
    var cx = w / 2, base = h - 22, half = w * 0.36;
    function wallH(x) {
      var ax = Math.abs(x);
      if (ax <= 0.3) return 0;
      var tall = bend && sgn(x) === out ? 1 : 0.35;
      return Math.pow((ax - 0.3) / 0.7, 1.7) * (h - 46) * tall;
    }
    xctx.beginPath();
    for (var k = -100; k <= 100; k++) {
      var x = k / 100;
      var lim = bend && sgn(x) === out ? lip : 1;
      var xx = Math.abs(x) > lim ? sgn(x) * lim : x;
      var X = cx + xx * half, Y = base - wallH(xx);
      if (k === -100) xctx.moveTo(X, Y); else xctx.lineTo(X, Y);
    }
    xctx.strokeStyle = '#cfe0ee'; xctx.lineWidth = 3; xctx.stroke();
    // lip on the outside
    if (bend) {
      var lx = cx + out * lip * half, ly = base - wallH(out * lip);
      xctx.fillStyle = lip < 0.995 ? '#e0614a' : '#cfe0ee';
      xctx.beginPath(); xctx.arc(lx, ly, 4, 0, 7); xctx.fill();
      xctx.font = '600 10px ui-monospace, Menlo, monospace'; xctx.fillStyle = lip < 0.995 ? '#e0614a' : '#8a9bb0';
      xctx.textAlign = out < 0 ? 'left' : 'right';
      xctx.fillText(lip < 0.995 ? 'LIP' : 'TOP', lx + out * -8, ly - 6);
    }
    if (S && S.xeq != null && bend && !S.crashed) {
      var ex = clamp(S.xeq, -1.05, 1.05);
      var EX = cx + ex * half, EY = base - wallH(clamp(ex, -1, 1));
      xctx.strokeStyle = '#ffd56a'; xctx.setLineDash([3, 3]); xctx.lineWidth = 1.2;
      xctx.beginPath(); xctx.moveTo(EX, EY - 16); xctx.lineTo(EX, EY + 6); xctx.stroke(); xctx.setLineDash([]);
    }
    if (S) {
      var rx = S.crashed ? out * (lip + 0.25) : clamp(S.x, -1, 1);
      var RX = cx + rx * half, RYy = base - wallH(clamp(rx, -1, 1)) - 5;
      if (S.crashed) RYy -= 14;
      xctx.fillStyle = '#ffffff'; xctx.beginPath(); xctx.arc(RX, RYy, 5, 0, 7); xctx.fill();
      xctx.fillStyle = '#7a1f22'; xctx.beginPath(); xctx.arc(RX, RYy, 2.2, 0, 7); xctx.fill();
    }
    xctx.font = '600 10px ui-monospace, Menlo, monospace'; xctx.textAlign = 'left'; xctx.fillStyle = '#8a9bb0';
    var nm = labelAt(s);
    xctx.fillText((nm || 'the run').toUpperCase() + (bend ? (kap > 0 ? ' \u00b7 BEARING RIGHT' : ' \u00b7 BEARING LEFT') : ' \u00b7 STRAIGHT'), 8, 14);
    xctx.textAlign = 'left';
  }

  var mapT = null;
  function drawMap() {
    var w = mp.width, h = mp.height;
    if (!mapT) {
      var minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
      for (var i = 0; i < N; i++) { minx = Math.min(minx, PX[i]); maxx = Math.max(maxx, PX[i]); miny = Math.min(miny, PY[i]); maxy = Math.max(maxy, PY[i]); }
      // turn the run on its side so it fits the box, top on the left
      var sc = Math.min((w - 30) / (maxy - miny), (h - 30) / (maxx - minx));
      mapT = function (x, y) { return [15 + (y - miny) * sc, h / 2 + (x - (minx + maxx) / 2) * sc]; };
    }
    mctx.fillStyle = '#0e141c'; mctx.fillRect(0, 0, w, h);
    mctx.strokeStyle = '#5d6f86'; mctx.lineWidth = 3; mctx.beginPath();
    for (var j = 0; j < N; j += 2) { var p = mapT(PX[j], PY[j]); if (j === 0) mctx.moveTo(p[0], p[1]); else mctx.lineTo(p[0], p[1]); }
    mctx.stroke();
    mctx.strokeStyle = '#cfe0ee'; mctx.lineWidth = 3; mctx.beginPath();
    var s0 = startS();
    for (var k = Math.floor(s0); k <= FINISH_S; k += 2) { var p2 = mapT(PX[k], PY[k]); if (k === Math.floor(s0)) mctx.moveTo(p2[0], p2[1]); else mctx.lineTo(p2[0], p2[1]); }
    mctx.stroke();
    mctx.font = '9px ui-monospace, Menlo, monospace';
    LABELS.forEach(function (lb, n) {
      if (!lb.name) return;
      var p3 = mapT(PX[Math.floor(lb.s)], PY[Math.floor(lb.s)]);
      mctx.fillStyle = lb.name === 'Shuttlecock' ? '#e0614a' : '#8a9bb0';
      mctx.beginPath(); mctx.arc(p3[0], p3[1], 2, 0, 7); mctx.fill();
      if (!/^(Top|Junction|Shuttlecock|Finish)$/.test(lb.name)) return;
      mctx.textAlign = 'center';
      mctx.fillText(lb.name, p3[0], p3[1] + (lb.name === 'Shuttlecock' || lb.name === 'Finish' ? -8 : 14));
    });
    if (S) {
      var p4 = mapT(at(PX, S.s), at(PY, S.s));
      mctx.fillStyle = S.crashed ? '#e0614a' : '#ffd56a';
      mctx.beginPath(); mctx.arc(p4[0], p4[1], 4.5, 0, 7); mctx.fill();
    }
    mctx.textAlign = 'left';
  }

  function hud() {
    if (!S) return;
    $('hCourse').textContent = Math.min(race.course + (S.done ? 0 : 1), COURSES) + ' of ' + COURSES;
    $('hClock').textContent = S.t.toFixed(2) + ' s';
    $('hSpeed').textContent = Math.round(S.v * 2.237) + ' mph';
    var kap = at(KAP, S.s), lip = at(LIP, S.s);
    var outside = Math.abs(kap) > 0.006 && S.x * kap < 0;
    var bank = outside ? Math.abs(S.x) / lip : 0;
    $('hBank').textContent = S.crashed ? 'over the top' : outside ? Math.round(bank * 100) + '% of the way to the lip' : 'on the floor';
    $('hBankBox').className = (bank > 0.85 || S.crashed) ? 'hot' : bank > 0.6 ? 'lit' : '';
    $('hRake').textContent = (keys.rake && S.running && !S.finished) ? 'rakes in' : 'rakes up';
    $('hRakeBox').className = keys.rake && S.running && !S.finished ? 'lit' : '';
    $('hSplit').textContent = S.splits.shuttle ? S.splits.shuttle.toFixed(2) + ' s' : S.splits.junction ? 'Junction ' + S.splits.junction.toFixed(2) : '\u2014';
  }

  function say(h) { $('msg').innerHTML = h; }

  var last = 0, acc = 0;
  function loop(now) {
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (S && S.running) {
      acc += dt;
      while (acc > 1 / 240 && S.running) { step(1 / 240); acc -= 1 / 240; }
      S.spray.forEach(function (sp) { sp.l -= dt * 1.4; sp.s += sp.ds * dt; sp.dx *= 1.02; });
      S.spray = S.spray.filter(function (sp) { return sp.l > 0; });
    } else acc = 0;
    if (flashT > 0) { flashT -= dt; if (flashT <= 0) $('msg2').textContent = ''; }
    if (day.wx.snow) {
      var drift = S && S.running ? S.v * SCL * 0.6 : 0;
      flakes.forEach(function (fl) { fl.y += (fl.v + drift) * dt; fl.x += Math.sin(now / 900 + fl.r * 3) * dt * 8; if (fl.y > H) { fl.y = -4; fl.x = Math.random() * W; } });
    }
    render(); drawSection(); drawMap(); hud();
    requestAnimationFrame(loop);
  }

  /* ---------- the plaque ---------- */
  function showDay() {
    $('pWho').textContent = 'Christmas week, ' + day.year + ' \u00b7 St Moritz';
    $('pName').textContent = day.race[0].charAt(0).toUpperCase() + day.race[0].slice(1);
    $('pBlurb').innerHTML = esc(day.race[1]) + ' <b>Today the race starts from ' + (day.fromTop ? 'the Top' : 'Junction') + '.</b> ' +
      (day.fromTop ? 'That means Church Leap first, a steep drop that gives you speed you will have to lose again before Shuttlecock.' : 'The Top is closed today, so the field starts lower down at Junction, with less speed to manage and less time to make up.');
    var facts = [
      ['The ice', day.ice.name],
      ['Weather', day.wx.name],
      ['Toboggan', day.seat ? 'a skeleton with a sliding seat, so you can shift your weight a long way' : 'a fixed-seat skeleton: shifting your weight does less'],
      ['Shuttlecock', 'the lip is cut ' + (day.shLip < 0.865 ? 'very low' : day.shLip < 0.89 ? 'low' : 'a little higher than usual') + ' this year (' + Math.round(day.shLip * 100) + '% of a full bank)'],
      ['The field', day.field.map(function (f) { return f.name; }).join(', ')],
      ['A perfect course', 'about ' + day.ideal.toFixed(1) + ' s on today\u2019s ice']
    ];
    $('facts').innerHTML = facts.map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('dayOut').textContent = day.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (offset === 0 ? ' (today)' : '');
  }

  function setDay(off) {
    offset = off;
    buildDay(off);
    mapT = null;
    newRace();
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('board').innerHTML = '';
    readyCourse();
    showDay();
  }

  /* ---------- input ---------- */
  $('bGo').addEventListener('click', go);
  $('bNext').addEventListener('click', function () {
    if (race.fell || race.course >= COURSES) { newRace(); $('verdict').innerHTML = ''; $('verdict').className = 'verdict'; $('board').innerHTML = ''; }
    readyCourse();
  });
  function holdBtn(id, k) {
    var b = $(id);
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); keys[k] = true; b.setPointerCapture && b.setPointerCapture(e.pointerId); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { keys[k] = false; }); });
  }
  holdBtn('bL', 'l'); holdBtn('bR', 'r'); holdBtn('bRake', 'rake');

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var k = e.key, live = S && (S.running || !S.done);
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.l = true; if (live) e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.r = true; if (live) e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { keys.rake = true; if (live) e.preventDefault(); }
    else if (k === ' ' || k === 'Spacebar') { if (S && !S.running && !S.done) { e.preventDefault(); go(); } else if (S && S.running) e.preventDefault(); }
  });
  document.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.l = false;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.r = false;
    if (k === 'ArrowDown' || k === 's' || k === 'S') keys.rake = false;
  });
  window.addEventListener('blur', function () { keys.l = keys.r = keys.rake = false; });

  // touch: the left third leans left, the right third leans right, the middle digs in the rakes
  var touches = {};
  function touchKeys() {
    keys.l = keys.r = keys.rake = false;
    Object.keys(touches).forEach(function (id) { keys[touches[id]] = true; });
  }
  cv.addEventListener('pointerdown', function (e) {
    if (S && !S.running && !S.done) { go(); return; }
    var r = cv.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width;
    touches[e.pointerId] = fx < 0.34 ? 'l' : fx > 0.66 ? 'r' : 'rake';
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    touchKeys();
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) { cv.addEventListener(ev, function (e) { delete touches[e.pointerId]; touchKeys(); }); });

  $('btnDayPrev').addEventListener('click', function () { setDay(offset - 1); });
  $('btnDayToday').addEventListener('click', function () { setDay(0); });
  $('btnDayNext').addEventListener('click', function () { setDay(offset + 1); });

  window.__toboggan = { lab: function (n) { for (var i = 0; i < LABELS.length; i++) if (LABELS[i].name === n) return LABELS[i].s; return 0; }, keys: keys, state: function () { return S; }, race: function () { return race; }, day: function () { return day; }, go: go, next: function () { $('bNext').click(); } };

  setDay(0);
  requestAnimationFrame(loop);
})();
