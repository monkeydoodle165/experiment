/* Drift — The Distaff
   St Distaff's Day, the morrow after Twelfth Day. Spin flax (or tow, or wool) with a distaff and a hanging spindle.
   Every turn of the spindle puts a turn of twist into the hanging yarn, shared along it in proportion to how thin each
   bit is. Drawing fibre down from the distaff adds yarn and so spreads the same turns over more length; holding still
   lets the twist build. Too soft anywhere for a moment and the yarn drifts apart; too hard and it snarls. Wind on
   before the spindle reaches the floor. Ploughboys come in with lit candles for the flax: throw the pail.
   The day's number picks the year, the house, the fibre, the spindle, the thread wanted and the ploughboys. */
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
    var h = s ^ 0x5d157aff;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x0d15) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function pick(R, a) { return a[Math.floor(R() * a.length)]; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- constants ---------- */
  var SEG = 0.5;             // cm of yarn per segment
  var LMAX = 90;             // cm of hanging yarn before the spindle is on the floor
  var LEAD = 12;             // cm of leader left hanging after winding on
  var OMAX = 20;             // fastest a spindle turns, rev/s
  var FLICK = 10.5;          // a twirl adds this much, less as it gets faster
  var FR = 0.12;             // friction, rev/s per s
  var VMAX = 7;              // cm/s, drawing out as fast as the fingers go
  var SOFT = 0.45, HARD = 1.9;         // twist ratio where it drifts apart / snarls
  var GOOD0 = 0.75, GOOD1 = 1.35;      // the band that counts as good thread
  var DAYLEN = 160;          // seconds of afternoon
  var WIND_T = 1.5, JOIN_T = 3, THROW_T = 0.7, PAIL_T = 2.6;

  var FIBRES = [
    { k: 'line', name: 'line flax', blurb: 'Long combed line flax, the best of last summer\u2019s crop, dressed smooth on the distaff. It will make fine thread, and it shows every mistake.', slub: 0.012, thin: 0.01, wob: 0.08, col: '#e6d9b0', col2: '#cbbd8e' },
    { k: 'tow', name: 'flax tow', blurb: 'The short tangled tow combed out of the flax, rough and full of knots. Coarse yarn for sacking and towels, and the slubs come thick and often.', slub: 0.045, thin: 0.02, wob: 0.16, col: '#c9b98a', col2: '#a9986a' },
    { k: 'wool', name: 'carded wool', blurb: 'Carded rolags of the house\u2019s own fleece, laid on the distaff. Soft and forgiving, and wanting less twist than flax.', slub: 0.025, thin: 0.015, wob: 0.12, col: '#ece6da', col2: '#cfc6b4' },
    { k: 'hemp', name: 'hemp', blurb: 'Hemp from the plot behind the barn, harsh in the hand. It wants a heavy spindle and plenty of twist, and it breaks where it is thick.', slub: 0.03, thin: 0.018, wob: 0.13, col: '#b9a777', col2: '#9a8a5e' }
  ];
  var THREADS = {
    line: [{ name: 'fine thread for shirts', T0: 5.2 }, { name: 'thread for the best sheets', T0: 4.6 }],
    tow: [{ name: 'yarn for sacking', T0: 2.8 }, { name: 'yarn for kitchen towels', T0: 3.3 }],
    wool: [{ name: 'yarn for stockings', T0: 3.0 }, { name: 'yarn for a winter petticoat', T0: 2.6 }],
    hemp: [{ name: 'yarn for a rope-maker', T0: 3.6 }, { name: 'yarn for sheeting', T0: 4.1 }]
  };
  var SPINDLES = [
    { name: 'a light pear-wood spindle with a bone whorl', tau: 7, heavy: false },
    { name: 'a spindle with a stone whorl from the field', tau: 10.5, heavy: true },
    { name: 'a lead-whorled spindle from the pedlar', tau: 12, heavy: true },
    { name: 'your mother\u2019s old box-wood spindle', tau: 8.5, heavy: false }
  ];
  var PLACES = [
    'a farmhouse kitchen near Honiton', 'a cottage at the edge of the common near Thirsk', 'a yeoman\u2019s hall near Bungay',
    'a farm kitchen below the Wolds near Louth', 'a cottage by the green at Much Wenlock', 'a parsonage kitchen near Dean Prior',
    'a mill-house near Kendal', 'a farmhouse on the levels near Glastonbury'
  ];
  var SPINNERS = ['Joan', 'Bess', 'Margery', 'Alice', 'Prudence', 'Kate', 'Agnes', 'Susan', 'Dorothy', 'Grace'];
  var BOYS = ['Will', 'Tom', 'Hal', 'Kit', 'Ned', 'Dick', 'Jack', 'Robin', 'Hob', 'Nat', 'George', 'Ralph'];

  /* ---------- the day ---------- */
  var offset = 0, day = null, S = null;
  function buildDay(off) {
    var date = dateFor(off), R = rng(seedFor(date));
    day = { date: date };
    day.year = int(R, 1620, 1700);
    day.place = pick(R, PLACES);
    day.spinner = pick(R, SPINNERS);
    day.fibre = pick(R, FIBRES);
    day.thread = pick(R, THREADS[day.fibre.k]);
    day.spindle = pick(R, SPINDLES);
    if (day.fibre.k === 'hemp' && !day.spindle.heavy) day.spindle = SPINDLES[1];
    day.T0 = day.thread.T0;
    // the flax on the distaff, as thickness along its length, one value per segment
    var n = int(R, 1300, 1500), sup = new Float32Array(n), ph1 = R() * 6, ph2 = R() * 6;
    for (var i = 0; i < n; i++) sup[i] = 1 + day.fibre.wob * (Math.sin(i * 0.071 + ph1) * 0.6 + Math.sin(i * 0.23 + ph2) * 0.4);
    i = 40;
    while (i < n) {
      if (R() < day.fibre.slub) {
        var len = int(R, 6, 16), amp = 0.6 + R() * 0.75;
        for (var j = 0; j < len && i + j < n; j++) sup[i + j] += amp * Math.sin(Math.PI * (j + 0.5) / len);
        i += len + 8;
      } else if (R() < day.fibre.thin) {
        var l2 = int(R, 4, 10), dip = 0.25 + R() * 0.15;
        for (var q = 0; q < l2 && i + q < n; q++) sup[i + q] -= dip * Math.sin(Math.PI * (q + 0.5) / l2);
        i += l2 + 6;
      } else i++;
    }
    day.sup = sup;
    // ploughboys
    var nb = int(R, 3, 6), names = BOYS.slice(), t0 = 14, span = (DAYLEN - 24 - t0) / nb;
    day.boys = [];
    for (var b = 0; b < nb; b++) {
      var nm = names.splice(Math.floor(R() * names.length), 1)[0];
      day.boys.push({ name: nm, at: t0 + b * span + R() * span * 0.8, speed: 70 + R() * 45, sneak: R() < 0.35 });
    }
  }

  /* ---------- the spinning ---------- */
  function freshState() {
    S = {
      t: 0, running: false, done: false,
      w: 0, phase: 0, flickCd: 0,
      segs: [], N: 0,            // hanging yarn (index 0 at the spindle), total turns in it
      pos: 0, acc: 0, ramp: 0,   // where we are on the distaff, part segment drawn, how fast the fingers are going
      burnt: 0,                  // segments of flax lost to fire
      cop: [], breaks: [], snarls: 0, snarlCd: 0, weak: 0,
      busy: null, busyT: 0,
      pail: 1, pailCd: 0, splash: [], washed: 0, fires: 0,
      fire: 0, boys: day.boys.map(function (b) { return { name: b.name, at: b.at, speed: b.speed, sneak: b.sneak, x: 700, st: 'wait', t: 0 }; }),
      rec: [], recT: 0
    };
    leader();
  }
  function leader() {
    S.segs = [];
    for (var i = 0; i < LEAD / SEG; i++) S.segs.push({ th: 1, lead: true, age: 9, r: 1, sn: false });
    S.N = day.T0 * weightSum();
  }
  function weightSum() {
    var s = 0;
    for (var i = 0; i < S.segs.length; i++) s += SEG / S.segs[i].th;
    return s;
  }
  function tauFree() { var ws = weightSum(); return ws > 0 ? S.N / ws : 0; }
  function ratio(seg, tf) { return tf / day.T0 / Math.sqrt(seg.th); }   // local twist / wanted twist for its thickness
  function hangLen() { return S.segs.length * SEG; }
  function supplyLeft() { return day.sup.length - S.pos - S.burnt; }

  function go() {
    if (!S || S.running || S.done) return;
    S.running = true;
    S.w = 9;
    $('bGo').style.display = 'none';
    say('');
    flash(day.spinner + ' gives the spindle its first twirl.');
  }

  function flick() {
    if (!S || !S.running || S.busy === 'wind' || S.busy === 'join' || S.flickCd > 0) return;
    S.w = Math.min(OMAX, S.w + FLICK * (1 - S.w / OMAX) + 0.5);
    S.flickCd = 0.28;
  }
  function windOn() {
    if (!S || !S.running || S.busy) return;
    var keep = Math.round(LEAD / SEG), n = S.segs.length;
    if (n <= keep + 2) { flash('There is hardly anything to wind on yet.'); return; }
    var tf = tauFree(), moved = S.segs.slice(0, n - keep), kept = S.segs.slice(n - keep);
    moved.forEach(function (s) { if (!s.lead) S.cop.push({ th: s.th, r: ratio(s, tf), sn: s.sn }); });
    S.segs = kept;
    S.N = tf * weightSum();
    S.busy = 'wind'; S.busyT = WIND_T; S.w = 0; S.ramp = 0;
  }
  function breakYarn(at) {
    S.breaks.push(S.cop.length);
    var left = S.segs.length - at;
    S.busy = 'join'; S.busyT = JOIN_T; S.w = 0; S.ramp = 0;
    S.segs = []; leader();
    flash('The yarn has drifted apart and the spindle has dropped to the floor. ' + Math.round(left * SEG) + ' cm lost. Join it on again.');
  }
  function throwPail() {
    if (!S || !S.running || S.busy === 'join' || S.busy === 'wind') return;
    if (S.pailCd > 0) { flash('The pail is empty. Someone is filling it at the butt.'); return; }
    S.pailCd = PAIL_T; S.busy = 'throw'; S.busyT = THROW_T; S.ramp = 0;
    var hit = null;
    S.boys.forEach(function (b) { if ((b.st === 'come' || b.st === 'light') && b.x < 600 && (!hit || b.x < hit.x)) hit = b; });
    for (var i = 0; i < 26; i++) S.splash.push({ x: 380, y: 250, vx: 260 + Math.random() * 260, vy: -160 - Math.random() * 140, l: 1 });
    if (S.fire > 0) { S.fire = 0; flash('Whoosh. The fire on the flax is out, and so is most of the floor.'); }
    if (hit) {
      hit.st = 'wet'; hit.t = 0; S.washed++;
      S.splash.forEach(function (p) { p.vx = (hit.x - 380) * (1.2 + Math.random() * 0.6); });
      flash(hit.name + ' gets the whole pail. He goes back out dripping, to a cheer from the door.');
    } else if (!S.fire) flash('You throw the pail at nobody. It goes on the dog.');
  }

  function step(dt) {
    if (!S.running) return;
    S.t += dt;
    if (S.flickCd > 0) S.flickCd -= dt;
    if (S.pailCd > 0) S.pailCd -= dt;
    if (S.snarlCd > 0) S.snarlCd -= dt;
    if (S.busy) { S.busyT -= dt; if (S.busyT <= 0) { S.busy = null; } }

    // the spindle
    var L = hangLen(), floor = L >= LMAX - 0.01;
    var tau = day.spindle.tau * (floor ? 0.12 : 1);
    if (S.busy === 'wind' || S.busy === 'join') S.w = 0;
    S.w = Math.max(0, S.w - (S.w / tau + FR) * dt);
    S.phase += S.w * dt;
    S.N += S.w * dt;

    // drawing out
    var drawing = keys.draw && !S.busy && supplyLeft() > 1 && !floor;
    S.ramp = drawing ? Math.min(1, S.ramp + dt * 2.2) : 0;
    if (S.ramp > 0) {
      S.acc += VMAX * S.ramp * dt / SEG;
      while (S.acc >= 1) {
        S.acc -= 1;
        var th = Math.max(0.45, day.sup[Math.min(day.sup.length - 1, Math.floor(S.pos))]);
        S.pos += 1;
        S.segs.push({ th: th, lead: false, age: 0, r: 1, sn: false });
        if (hangLen() >= LMAX) { flash('The spindle is on the floor. Wind on (W).'); break; }
      }
    }

    // twist along the hanging yarn
    var tf = tauFree(), minR = 9, minI = -1, maxR = 0, maxI = -1;
    for (var i = 0; i < S.segs.length; i++) {
      var s = S.segs[i];
      s.age += dt;
      s.r = ratio(s, tf);
      if (s.lead) continue;
      if (s.age > 0.25 && s.r < minR) { minR = s.r; minI = i; }
      if (s.r > maxR) { maxR = s.r; maxI = i; }
    }
    S.minR = minR; S.maxR = maxR; S.tf = tf;
    // too soft under the spindle's weight: it drifts apart
    var hanging = !floor && !S.busy;
    if (hanging && minI >= 0 && minR < SOFT) {
      S.weak += dt * (day.spindle.heavy ? 1.4 : 1);
      if (S.weak > 0.35) { S.weak = 0; breakYarn(minI); }
    } else S.weak = Math.max(0, S.weak - dt * 2);
    // too hard: it kinks into a snarl, which takes some of the twist with it
    if (maxI >= 0 && maxR > HARD && S.snarlCd <= 0) {
      S.segs[maxI].sn = true; S.snarls++; S.snarlCd = 1.2;
      S.N *= 0.86;
      flash('Snarl! The yarn has kinked back on itself. Draw out a little faster.');
    }

    // ploughboys
    S.boys.forEach(function (b) {
      b.t += dt;
      if (b.st === 'wait' && S.t >= b.at) { b.st = 'come'; b.t = 0; b.x = 690; if (!b.sneak) flash(b.name + ' is in from the plough, with a candle.'); }
      else if (b.st === 'come') {
        b.x -= b.speed * dt * (b.sneak && b.x > 520 ? 0.6 : 1);
        if (b.x <= 205) { b.st = 'light'; b.t = 0; }
      } else if (b.st === 'light') {
        if (b.t > 0.6) {
          b.st = 'run'; b.t = 0; S.fire = 3.2; S.fires++;
          flash('The flax is alight! ' + b.name + ' runs for it. Throw the pail!');
        }
      } else if (b.st === 'run' || b.st === 'wet') {
        b.x += (b.st === 'wet' ? 120 : 190) * dt;
        if (b.x > 720) b.st = 'gone';
      }
    });
    if (S.fire > 0) {
      S.fire -= dt;
      var lose = Math.min(supplyLeft(), 38 * dt);
      S.burnt += lose;
      if (S.fire <= 0) flash('The fire has burnt itself out, and taken a good handful of flax with it.');
    }

    if (S.t - S.recT > 0.5) { S.recT = S.t; S.rec.push({ t: S.t, w: S.w, tf: tf }); }

    if (S.t >= DAYLEN) end('dark');
    else if (supplyLeft() <= 1 && !S.busy && S.ramp === 0) end('empty');
  }

  function end(why) {
    S.running = false; S.done = true; keys.draw = false;
    var tf = tauFree();
    S.segs.forEach(function (s) { if (!s.lead) S.cop.push({ th: s.th, r: ratio(s, tf), sn: s.sn }); });
    var n = S.cop.length, good = 0, soft = 0, hard = 0;
    S.cop.forEach(function (c) { if (c.r < GOOD0) soft++; else if (c.r > GOOD1) hard++; else good++; });
    var len = n * SEG, pct = n ? Math.round(good / n * 100) : 0;
    var score = Math.round(good * SEG - S.breaks.length * 8 - S.snarls * 4);
    var words = pct >= 85 && S.breaks.length <= 1 ? ['good', 'Even thread. Your mother looks at it twice and says nothing, which is praise.']
      : pct >= 65 ? ['good', 'Serviceable, for the first day back. The slubs show, but it will weave.']
      : pct >= 40 ? ['warn', 'Lumpy, overspun in places and soft in others. It will do for ' + (day.fibre.k === 'line' ? 'the servants\u2019 sheets' : 'the rough work') + '.']
      : ['warn', 'More play than work. Herrick would approve; the household would not.'];
    $('verdict').className = 'verdict ' + words[0];
    $('verdict').innerHTML = '<p><b>' + (why === 'dark' ? 'It is too dark to spin.' : 'The distaff is bare.') + '</b> ' + esc(words[1]) + '</p>' +
      '<p>' + esc(day.spinner) + ' spun <b>' + (len / 100).toFixed(2) + ' m</b> of ' + esc(day.thread.name) + ', <b>' + pct + '%</b> of it with the twist right, ' +
      Math.round(soft * SEG) + ' cm soft and ' + Math.round(hard * SEG) + ' cm hard. ' +
      S.breaks.length + ' break' + (S.breaks.length === 1 ? '' : 's') + ', ' + S.snarls + ' snarl' + (S.snarls === 1 ? '' : 's') + '. ' +
      S.washed + ' of ' + S.boys.length + ' ploughboys bewashed; the flax caught ' + S.fires + ' time' + (S.fires === 1 ? '' : 's') + ' and lost ' + Math.round(S.burnt * SEG) + ' cm worth.</p>' +
      '<p>Score, good centimetres less breaks and snarls: <b>' + Math.max(0, score) + '</b>.</p>';
    $('bGo').style.display = 'none'; $('bNext').style.display = '';
    drawChart();
  }

  function drawChart() {
    var c = $('chart'), x = c.getContext('2d'), Wc = c.width, Hc = c.height;
    c.style.display = '';
    x.clearRect(0, 0, Wc, Hc);
    var l = 40, r = Wc - 12, t = 14, b = Hc - 26, n = Math.max(1, S.cop.length);
    function Y(v) { return b - clamp(v, 0, 2.2) / 2.2 * (b - t); }
    x.fillStyle = 'rgba(120,200,140,.10)'; x.fillRect(l, Y(GOOD1), r - l, Y(GOOD0) - Y(GOOD1));
    x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 1;
    [0.5, 1, 1.5, 2].forEach(function (v) { x.beginPath(); x.moveTo(l, Y(v)); x.lineTo(r, Y(v)); x.stroke(); });
    x.fillStyle = '#8b97ab'; x.font = '10px ui-monospace,Menlo,monospace';
    x.fillText('right', 4, Y(1) + 3); x.fillText('soft', 4, Y(0.45) + 3); x.fillText('hard', 4, Y(1.9) + 3);
    x.strokeStyle = 'rgba(255,138,106,.35)'; x.setLineDash([3, 3]);
    [SOFT, HARD].forEach(function (v) { x.beginPath(); x.moveTo(l, Y(v)); x.lineTo(r, Y(v)); x.stroke(); });
    x.setLineDash([]);
    x.strokeStyle = '#e6d9b0'; x.lineWidth = 1.2; x.beginPath();
    S.cop.forEach(function (s, i) { var X = l + i / n * (r - l); if (i === 0) x.moveTo(X, Y(s.r)); else x.lineTo(X, Y(s.r)); });
    x.stroke();
    S.cop.forEach(function (s, i) { if (s.sn) { x.fillStyle = '#c38bff'; x.beginPath(); x.arc(l + i / n * (r - l), Y(s.r), 3, 0, 7); x.fill(); } });
    S.breaks.forEach(function (i) { var X = l + i / n * (r - l); x.strokeStyle = '#ff6a5a'; x.lineWidth = 2; x.beginPath(); x.moveTo(X, t); x.lineTo(X, b); x.stroke(); });
    x.fillStyle = '#8b97ab';
    x.fillText('0', l, Hc - 10);
    var tot = (n * SEG / 100).toFixed(2) + ' m along the yarn';
    x.fillText(tot, r - x.measureText(tot).width, Hc - 10);
    x.fillStyle = '#ff6a5a'; x.fillText('| breaks', l + 90, Hc - 10);
    x.fillStyle = '#c38bff'; x.fillText('\u25cf snarls', l + 160, Hc - 10);
  }

  /* ---------- drawing ---------- */
  var cv = $('view'), ctx = cv.getContext('2d'), wall = 0;
  var PIN = { x: 262, y: 150 }, TOP = { x: 146, y: 64 }, PX = 2.5, FLOOR_Y = 422;
  function colFor(r) {
    if (r < SOFT) return '#ff5d4d';
    if (r < GOOD0) return '#f0a35a';
    if (r <= GOOD1) return '#e9dfbf';
    if (r <= HARD) return '#c9a0ff';
    return '#a070ff';
  }
  function render() {
    var Wv = cv.width, Hv = cv.height;
    var light = S ? clamp(1 - Math.max(0, S.t - DAYLEN * 0.6) / (DAYLEN * 0.45), 0.25, 1) : 1;
    // the room
    var g = ctx.createLinearGradient(0, 0, 0, Hv);
    g.addColorStop(0, mix('#3a2e24', '#120e0b', 1 - light)); g.addColorStop(1, mix('#201812', '#0a0806', 1 - light));
    ctx.fillStyle = g; ctx.fillRect(0, 0, Wv, Hv);
    // the window, greying
    ctx.fillStyle = mix('#9fb3c8', '#2a3240', 1 - light); ctx.fillRect(470, 30, 110, 120);
    ctx.strokeStyle = '#2a1f17'; ctx.lineWidth = 5; ctx.strokeRect(470, 30, 110, 120);
    ctx.beginPath(); ctx.moveTo(525, 30); ctx.lineTo(525, 150); ctx.moveTo(470, 90); ctx.lineTo(580, 90); ctx.stroke();
    // the hearth glow at the right as it gets darker
    if (light < 0.8) { var hg = ctx.createRadialGradient(640, 420, 10, 640, 420, 300); hg.addColorStop(0, 'rgba(255,150,60,' + (0.35 * (1 - light)) + ')'); hg.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = hg; ctx.fillRect(0, 0, Wv, Hv); }
    // floor boards
    ctx.fillStyle = mix('#2b2119', '#0d0a08', 1 - light); ctx.fillRect(0, FLOOR_Y, Wv, Hv - FLOOR_Y);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, FLOOR_Y); ctx.lineTo(Wv, FLOOR_Y); ctx.stroke();
    if (!S) return;

    drawDistaff();
    drawRibbon();
    drawYarn();
    drawHand();
    drawGauge();
    drawBoys();
    S.splash.forEach(function (p) { ctx.fillStyle = 'rgba(150,190,240,' + (p.l * 0.8) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, 7); ctx.fill(); });

    if (!S.running && !S.done) {
      ctx.fillStyle = 'rgba(7,9,13,.72)'; ctx.fillRect(Wv / 2 - 160, 196, 320, 30);
      ctx.fillStyle = '#e8edf5'; ctx.font = '600 13px ui-sans-serif,Segoe UI,Helvetica,Arial,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Start spinning (or press Space)', Wv / 2, 216); ctx.textAlign = 'left';
    }
    if (S.busy === 'join' || S.busy === 'wind') {
      ctx.fillStyle = 'rgba(7,9,13,.7)'; ctx.fillRect(300, FLOOR_Y - 40, 190, 24);
      ctx.fillStyle = '#ffd56a'; ctx.font = '600 12px ui-sans-serif,Segoe UI,Helvetica,Arial,sans-serif';
      ctx.fillText(S.busy === 'join' ? 'Joining the yarn again\u2026' : 'Winding on\u2026', 312, FLOOR_Y - 24);
    }
  }
  function drawDistaff() {
    // the staff, from under the arm up to the flax
    ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(60, 440); ctx.lineTo(TOP.x + 6, TOP.y - 40); ctx.stroke(); ctx.lineCap = 'butt';
    // the flax, a cone that shrinks as it is used and burnt
    var left = clamp(supplyLeft() / day.sup.length, 0, 1), s = 0.35 + 0.65 * Math.sqrt(left);
    var cx = TOP.x - 6, cy = TOP.y + 8;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.32);
    ctx.fillStyle = day.fibre.col;
    ctx.beginPath(); ctx.moveTo(0, -70 * s); ctx.bezierCurveTo(34 * s, -50 * s, 38 * s, 40 * s, 8, 62 * s); ctx.lineTo(-8, 62 * s); ctx.bezierCurveTo(-38 * s, 40 * s, -34 * s, -50 * s, 0, -70 * s); ctx.fill();
    ctx.strokeStyle = day.fibre.col2; ctx.lineWidth = 0.8;
    for (var i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 2, -66 * s); ctx.quadraticCurveTo(i * 8 * s, 0, i * 1.5, 60 * s); ctx.stroke(); }
    // the ribbon tied round it
    ctx.strokeStyle = '#b5443a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-26 * s, -10 * s); ctx.lineTo(26 * s, 6 * s); ctx.moveTo(-24 * s, 22 * s); ctx.lineTo(24 * s, 36 * s); ctx.stroke();
    ctx.restore();
    if (S.fire > 0) {
      for (var f = 0; f < 14; f++) {
        var fx = cx + (Math.random() - 0.5) * 40 * s, fy = cy + (Math.random() - 0.3) * 80 * s;
        ctx.fillStyle = 'rgba(255,' + (120 + Math.random() * 100 | 0) + ',40,' + (0.5 + Math.random() * 0.4) + ')';
        ctx.beginPath(); ctx.ellipse(fx, fy, 4 + Math.random() * 5, 8 + Math.random() * 10, 0, 0, 7); ctx.fill();
      }
    }
  }
  function drawRibbon() {
    // the next 40 segments of fibre, coming down from the distaff to the pinch; slubs show as bulges
    var n = 44, x0 = TOP.x + 16, y0 = TOP.y + 46;
    for (var i = n; i >= 0; i--) {
      var idx = Math.floor(S.pos) + i, th = idx < day.sup.length - S.burnt ? day.sup[Math.min(day.sup.length - 1, idx)] : 0;
      if (!th) continue;
      var f = i / n, X = PIN.x + (x0 - PIN.x) * f, Y = PIN.y + (y0 - PIN.y) * f - Math.sin(f * Math.PI) * 10;
      var wdt = (2 + f * 9) * th;
      ctx.fillStyle = th > 1.35 ? '#f0c98a' : day.fibre.col;
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.ellipse(X, Y, wdt / 2, 3.2, -0.6, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (S.running) {
      // mark the next slub
      for (var k = 0; k < 44; k++) {
        var j = Math.floor(S.pos) + k;
        if (j < day.sup.length && day.sup[j] > 1.45) {
          var ff = k / 44, XX = PIN.x + (x0 - PIN.x) * ff, YY = PIN.y + (y0 - PIN.y) * ff - Math.sin(ff * Math.PI) * 10;
          ctx.fillStyle = '#ffb36b'; ctx.font = '600 10px ui-monospace,Menlo,monospace';
          ctx.fillText('slub \u2192', XX + 14, YY + 3);
          break;
        }
      }
    }
  }
  function drawHand() {
    ctx.fillStyle = '#d7a98a';
    ctx.beginPath(); ctx.ellipse(PIN.x + 4, PIN.y - 6, 13, 9, -0.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(PIN.x - 8, PIN.y + 2, 7, 4.5, 0.3, 0, 7); ctx.fill();
    ctx.strokeStyle = '#b8876a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(PIN.x - 3, PIN.y - 2); ctx.lineTo(PIN.x + 8, PIN.y - 11); ctx.stroke();
    // the sleeve
    ctx.fillStyle = '#5c6b80'; ctx.beginPath(); ctx.moveTo(PIN.x + 12, PIN.y - 18); ctx.lineTo(PIN.x + 80, PIN.y - 70); ctx.lineTo(PIN.x + 96, PIN.y - 48); ctx.lineTo(PIN.x + 20, PIN.y + 2); ctx.fill();
    if (S.ramp > 0) { ctx.fillStyle = '#ffd56a'; ctx.font = '600 10px ui-monospace,Menlo,monospace'; ctx.fillText('drawing out', PIN.x + 22, PIN.y + 16); }
  }
  function drawYarn() {
    var n = S.segs.length, x = PIN.x, tf = S.tf || tauFree();
    for (var i = n - 1; i >= 0; i--) {
      var s = S.segs[i], y = PIN.y + 6 + (n - 1 - i) * SEG * PX, w = 1.2 + s.th * 1.6;
      ctx.fillStyle = s.lead ? '#b9ae90' : colFor(s.r);
      ctx.fillRect(x - w / 2, y, w, SEG * PX + 0.3);
      if (s.sn) { ctx.strokeStyle = '#c38bff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x + 4, y, 3, 0, 7); ctx.stroke(); }
    }
    // twist stripes, slanting more the harder the twist, running with the spindle
    var yEnd = PIN.y + 6 + n * SEG * PX;
    ctx.strokeStyle = 'rgba(20,14,10,.55)'; ctx.lineWidth = 0.8;
    var pitch = 14 / Math.max(0.3, tf / day.T0), off = (S.phase * 6) % pitch;
    ctx.beginPath();
    for (var y = PIN.y + 6 + off; y < yEnd; y += pitch) { ctx.moveTo(x - 2.2, y + 1.5); ctx.lineTo(x + 2.2, y - 1.5); }
    ctx.stroke();
    // the spindle
    var sy = yEnd;
    ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 3;
    var floor = hangLen() >= LMAX - 0.01, tilt = floor ? 0.35 : Math.sin(wall * 1.3) * 0.02;
    ctx.save(); ctx.translate(x, sy); ctx.rotate(tilt);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 46); ctx.stroke();
    // the cop of wound yarn
    var cop = clamp(S.cop.length / 600, 0, 1);
    if (cop > 0) { ctx.fillStyle = day.fibre.col2; ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(3 + cop * 11, 10, 0, 22); ctx.quadraticCurveTo(-3 - cop * 11, 10, 0, 2); ctx.fill(); }
    // the whorl, with marks turning
    ctx.fillStyle = day.spindle.heavy ? '#7d7f86' : '#e0d3b8';
    ctx.beginPath(); ctx.ellipse(0, 30, 15, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    for (var m = 0; m < 3; m++) {
      var a = S.phase * Math.PI * 2 * 0.137 + m * 2.094, cx = Math.cos(a) * 11;
      if (Math.sin(a) > 0) { ctx.beginPath(); ctx.arc(cx, 30 + Math.sin(a) * 3, 1.8, 0, 7); ctx.fill(); }
    }
    ctx.restore();
    ctx.fillStyle = '#8b97ab'; ctx.font = '600 10px ui-monospace,Menlo,monospace';
    ctx.fillText(Math.round(S.w * 60) + ' rpm', x + 22, sy + 34);
    if (floor && S.running) { ctx.fillStyle = '#ff8a6a'; ctx.fillText('on the floor', x + 22, sy + 48); }
  }
  function drawGauge() {
    // twist gauge on the right: min, mean and max ratio in the hanging yarn
    var gx = 600, t = 190, b = 400;
    function Y(v) { return b - clamp(v, 0, 2.2) / 2.2 * (b - t); }
    ctx.fillStyle = 'rgba(7,9,13,.6)'; ctx.fillRect(gx - 28, t - 26, 60, b - t + 48);
    ctx.fillStyle = 'rgba(255,93,77,.25)'; ctx.fillRect(gx - 6, Y(SOFT), 12, b - Y(SOFT));
    ctx.fillStyle = 'rgba(120,200,140,.35)'; ctx.fillRect(gx - 6, Y(GOOD1), 12, Y(GOOD0) - Y(GOOD1));
    ctx.fillStyle = 'rgba(195,139,255,.3)'; ctx.fillRect(gx - 6, t, 12, Y(HARD) - t);
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.strokeRect(gx - 6, t, 12, b - t);
    ctx.fillStyle = '#8b97ab'; ctx.font = '600 9px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
    ctx.fillText('TWIST', gx, t - 12); ctx.fillText('hard', gx, t - 2); ctx.fillText('soft', gx, b + 12);
    ctx.textAlign = 'left';
    if (S.minR !== undefined && S.minR < 9) {
      var mean = S.tf / day.T0;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx - 12, Y(mean)); ctx.lineTo(gx + 12, Y(mean)); ctx.stroke();
      ctx.fillStyle = '#ff8a6a'; ctx.beginPath(); ctx.moveTo(gx - 16, Y(S.minR) - 4); ctx.lineTo(gx - 8, Y(S.minR)); ctx.lineTo(gx - 16, Y(S.minR) + 4); ctx.fill();
      ctx.fillStyle = '#c38bff'; ctx.beginPath(); ctx.moveTo(gx + 16, Y(S.maxR) - 4); ctx.lineTo(gx + 8, Y(S.maxR)); ctx.lineTo(gx + 16, Y(S.maxR) + 4); ctx.fill();
    }
  }
  function drawBoys() {
    S.boys.forEach(function (b) {
      if (b.st === 'wait' || b.st === 'gone') return;
      var x = b.x, y = 300, back = b.st === 'run' || b.st === 'wet', bob = Math.sin(b.t * 12) * 2;
      ctx.save(); ctx.translate(x, y + bob); if (back) ctx.scale(-1, 1);
      ctx.fillStyle = '#6b5a3e'; ctx.fillRect(-9, -30, 18, 44);                  // smock
      ctx.fillStyle = '#3d3226'; ctx.fillRect(-8, 14, 6, 30); ctx.fillRect(2, 14, 6, 30);  // legs
      ctx.fillStyle = '#d9ad8c'; ctx.beginPath(); ctx.arc(0, -40, 9, 0, 7); ctx.fill();   // head
      ctx.fillStyle = '#4a3b2a'; ctx.fillRect(-10, -50, 20, 5);                  // hat
      // arm out with the candle
      ctx.strokeStyle = '#6b5a3e'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(-26, -34); ctx.stroke();
      ctx.fillStyle = '#efe6cf'; ctx.fillRect(-30, -48, 4, 14);
      if (b.st !== 'wet') { ctx.fillStyle = 'rgba(255,190,80,.9)'; ctx.beginPath(); ctx.ellipse(-28, -52, 2.5, 5 + Math.random() * 1.5, 0, 0, 7); ctx.fill(); }
      ctx.restore();
      if (b.st === 'wet') { ctx.fillStyle = 'rgba(150,190,240,.8)'; for (var d = 0; d < 4; d++) ctx.fillRect(x - 8 + d * 5, y + 14 + ((b.t * 60 + d * 9) % 30), 1.5, 4); }
      ctx.fillStyle = '#e8edf5'; ctx.font = '600 10px ui-sans-serif,Segoe UI,Helvetica,Arial,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(b.name, x, y + 58); ctx.textAlign = 'left';
    });
  }
  function mix(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    var r = ((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t, g = ((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t, bl = (pa & 255) * (1 - t) + (pb & 255) * t;
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (bl | 0) + ')';
  }

  /* ---------- the panel ---------- */
  var hudT = 0;
  function hud(force) {
    if (!S) return;
    hudT -= 1; if (hudT > 0 && !force) return; hudT = 6;
    var L = hangLen(), mean = (S.tf || tauFree()) / day.T0;
    $('hSpin').textContent = S.busy === 'join' ? 'on the floor, rejoining' : S.busy === 'wind' ? 'stopped, winding on' : Math.round(S.w * 60) + ' rpm' + (S.w < 3 && S.running ? ', slowing' : '');
    $('hTw').textContent = (mean * day.T0).toFixed(1) + ' turns/cm, ' + (mean < SOFT ? 'falling apart' : mean < GOOD0 ? 'soft' : mean <= GOOD1 ? 'right' : mean <= HARD ? 'hard' : 'snarling');
    $('hTwBox').className = mean < GOOD0 || mean > GOOD1 ? 'hot' : 'lit';
    $('hLen').textContent = Math.round(L) + ' cm' + (L >= LMAX - 0.01 ? ', on the floor' : '');
    $('hCop').textContent = (S.cop.length * SEG / 100).toFixed(2) + ' m, ' + S.breaks.length + ' br, ' + S.snarls + ' sn';
    $('hFlax').textContent = Math.max(0, Math.round(supplyLeft() / day.sup.length * 100)) + '%' + (S.fire > 0 ? ', ALIGHT' : '');
    $('hLight').textContent = S.done ? 'gone' : Math.max(0, Math.round((DAYLEN - S.t) / DAYLEN * 100)) + '% left';
    $('bDraw').disabled = !S.running; $('bFlick').disabled = !S.running; $('bWind').disabled = !S.running;
    $('bPail').disabled = !S.running;
    $('bPail').textContent = S.pailCd > 0 ? 'Pail filling\u2026' : 'Throw the pail (B)';
  }
  function say(h) { $('msg').innerHTML = h; }
  var flashT = 0;
  function flash(t) { $('msg2').textContent = t; flashT = 4; }

  var last = 0, acc = 0;
  function loop(now) {
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; wall += dt;
    if (S && S.running) {
      acc += dt;
      while (acc > 1 / 60 && S.running) { step(1 / 60); acc -= 1 / 60; }
    } else acc = 0;
    if (S) {
      S.splash.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt; p.l -= dt * 1.4; });
      S.splash = S.splash.filter(function (p) { return p.l > 0 && p.y < 440; });
    }
    if (flashT > 0) { flashT -= dt; if (flashT <= 0) $('msg2').textContent = ''; }
    render(); hud();
    requestAnimationFrame(loop);
  }

  /* ---------- the plaque ---------- */
  function showDay() {
    $('pWho').textContent = 'St Distaff\u2019s Day, 7 January ' + day.year + ' \u00b7 ' + day.place;
    $('pName').textContent = day.spinner + ' is spinning ' + day.thread.name;
    $('pBlurb').innerHTML = esc(day.fibre.blurb) + ' <b>' + day.boys.length + ' ploughboys are out in the fields, and will be let off early.</b>';
    var facts = [['On the distaff', day.fibre.name], ['The spindle', day.spindle.name], ['Twist wanted', day.T0.toFixed(1) + ' turns to the cm, for ' + day.thread.name],
      ['The ploughboys', day.boys.map(function (b) { return b.name; }).join(', ')]];
    $('facts').innerHTML = facts.map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('dayOut').textContent = day.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (offset === 0 ? ' (today)' : '');
    $('bGo').innerHTML = 'Start spinning<small>' + esc(day.fibre.name) + ', ' + esc(day.thread.name) + '</small>';
  }
  function setDay(off) {
    offset = off;
    buildDay(off);
    freshState();
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('chart').style.display = 'none';
    $('bGo').style.display = ''; $('bNext').style.display = 'none';
    showDay();
    say('');
    hud(true);
  }

  /* ---------- input ---------- */
  var keys = { draw: false };
  $('bGo').addEventListener('click', go);
  $('bNext').addEventListener('click', function () { setDay(offset); });
  $('bFlick').addEventListener('click', flick);
  $('bWind').addEventListener('click', windOn);
  $('bPail').addEventListener('click', throwPail);
  var db = $('bDraw');
  db.addEventListener('pointerdown', function (e) { e.preventDefault(); keys.draw = true; db.setPointerCapture && db.setPointerCapture(e.pointerId); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { db.addEventListener(ev, function () { keys.draw = false; }); });
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var k = e.key;
    if (k === ' ' || k === 'Spacebar') {
      if (S && !S.running && !S.done) { e.preventDefault(); go(); }
      else if (S && S.running) { e.preventDefault(); keys.draw = true; }
    } else if (S && S.running && !e.repeat) {
      if (k === 'f' || k === 'F') flick();
      else if (k === 'w' || k === 'W') windOn();
      else if (k === 'b' || k === 'B') throwPail();
    }
  });
  document.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Spacebar') keys.draw = false; });
  window.addEventListener('blur', function () { keys.draw = false; });
  cv.addEventListener('pointerdown', function (e) {
    if (!S) return;
    if (!S.running && !S.done) { go(); return; }
    if (!S.running) return;
    var r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * cv.width, my = (e.clientY - r.top) / r.height * cv.height;
    var hitBoy = S.boys.some(function (b) { return (b.st === 'come' || b.st === 'light') && Math.abs(mx - b.x) < 34 && my > 230 && my < 370; });
    if (hitBoy || (S.fire > 0 && mx < 230 && my < 200)) { throwPail(); return; }
    flick();
  });

  $('btnDayPrev').addEventListener('click', function () { setDay(offset - 1); });
  $('btnDayToday').addEventListener('click', function () { setDay(0); });
  $('btnDayNext').addEventListener('click', function () { setDay(offset + 1); });

  window.__distaff = { keys: keys, state: function () { return S; }, day: function () { return day; }, go: go, step: function (dt) { step(dt); }, setDay: setDay, flick: flick, windOn: windOn, throwPail: throwPail };

  setDay(0);
  requestAnimationFrame(loop);
})();
