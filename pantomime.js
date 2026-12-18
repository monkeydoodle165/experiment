/* Drift — The Transformation Scene
   Boxing Night at a Victorian pantomime. The player stands in the prompt corner and calls the transformation scene:
   gas, gauzes, limes, traps and red fire, each on the first beat of a given bar of the band's music. Every department
   answers a fixed number of beats behind the word, more if it was not warned a bar ahead. The conductor's tempo is
   his own. The day's number picks the theatre, the pantomime, the crews, the conductor and the exact bars of the
   cue sheet; after that nothing is random. At the end the page sets each call beside the prompt book's. */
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
    var h = s ^ 0x2f6b1c93;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x51a7e3) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function choose(R, arr) { return arr[Math.floor(R() * arr.length)]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- the world ---------- */
  var THEATRES = [
    ['the Theatre Royal', 'Bath', 1852, 'A Georgian house with a deep stage and a gallery that knows its pantomime better than the actors do.'],
    ['the Theatre Royal', 'Norwich', 1852, 'The county comes in from the farms for Boxing Night, and the gallery is full of dragoons from the barracks.'],
    ['the Prince’s Theatre', 'Manchester', 1864, 'The Prince’s spends more on its transformation than on the rest of the pantomime together, and says so on the bills.'],
    ['the Grand Theatre', 'Leeds', 1878, 'A new house with a stage big enough to swallow a cathedral, and a fly tower the crew are still getting used to.'],
    ['the Theatre Royal', 'Glasgow', 1869, 'Scotland keeps New Year rather than Christmas, but the pantomime opens on Boxing Night like everywhere else.'],
    ['the Lyceum', 'Sunderland', 1856, 'Shipyard families in the pit and the gallery, and the manager in the wings counting the house.'],
    ['the Alexandra Theatre', 'Liverpool', 1867, 'The Alexandra borrows a scene painter from London every winter and never quite pays him.'],
    ['the Theatre Royal', 'Bristol', 1852, 'The oldest working stage in the country, with grooves for the wings that have been greased since 1766.']
  ];
  var PANTOS = [
    'Aladdin; or, the Wonderful Lamp', 'Cinderella; or, the Little Glass Slipper', 'Jack and the Beanstalk',
    'Puss in Boots', 'The Babes in the Wood', 'Dick Whittington and his Cat', 'The Sleeping Beauty', 'Mother Goose'
  ];
  var SCENES = [
    ['The Realms of the Frost Queen', '#9fd0ff', '#e8f4ff'],
    ['The Palace of Pearls beneath the Sea', '#7fe0d0', '#f0e6ff'],
    ['The Bower of Golden Ferns', '#f2d36b', '#fff3c8'],
    ['The Home of the Butterflies', '#ff9ec4', '#ffe6a0'],
    ['The Glittering Grotto of the Gnome King', '#d0a0ff', '#ffd27a'],
    ['The Birth of the Rose', '#ff8f9e', '#ffe0e8']
  ];
  var CONDUCTORS = [
    { word: 'keeps strict time', said: 'Mr Pell keeps strict time; you could set the gas meter by him.',
      f: function (bar, b) { return b; } },
    { word: 'rushes the finish', said: 'Mr Calloway takes the last fifteen bars at a gallop, every night, whatever is written.',
      f: function (bar, b) { return bar < 27 ? b : b * (1 + 0.16 * Math.min(1, (bar - 27) / 9)); } },
    { word: 'drags the slow waltz', said: 'Mr Ferrers lingers over the waltz in the middle, which is lovely, and a bother.',
      f: function (bar, b) { return bar >= 12 && bar < 23 ? b * 0.84 : b; } },
    { word: 'takes a long rallentando', said: 'Mr Dalby likes a big rallentando into the tableau, and it gets bigger as the run goes on.',
      f: function (bar, b) { return bar < 35 ? b : b * (1 - 0.26 * Math.min(1, (bar - 35) / 7)); } },
    { word: 'pushes on, then pulls back', said: 'Mr Okey hurries the opening to get the gauzes going, then holds back for the fairies.',
      f: function (bar, b) { return bar >= 6 && bar < 17 ? b * 1.1 : bar >= 27 && bar < 39 ? b * 0.9 : b; } }
  ];
  var FLIES = [
    [1.5, 'Old Harris and his three are quick on the lines; they have done this since the old Queen’s coronation.'],
    [2, 'The fly men are steady: two beats from the bell to the gauze moving.'],
    [2.5, 'The fly floor is short a hand tonight, and every gauze comes away a little late.'],
    [3, 'New men on the fly floor, and the head carpenter has told them to take it gently.']
  ];
  var GAS = [
    [2, 'The gasman has a new table with every batten on one cock, and it answers fast.'],
    [3, 'The gas comes up at the speed of the old table: three beats behind the word.'],
    [4, 'The gas main is low tonight with every house in the street lit; the battens are slow to answer.']
  ];
  var TRAPS = [
    [1.5, 'The traps are counterweighted and the trap men are quick.'],
    [2, 'Two men to a trap, hauling on the word: two beats to the fairy showing.'],
    [2.5, 'The star trap sticks in frost; give the trap men a little longer.']
  ];
  var DEPT = {
    gas: { name: 'Gas', pen: 2, warnWord: 'Stand by, gas table.' },
    flies: { name: 'Flies', pen: 2, warnWord: 'Stand by, flies.' },
    limes: { name: 'Limes', pen: 3, warnWord: 'Stand by, limes. Trim your lamps.' },
    traps: { name: 'Traps', pen: 2, warnWord: 'Stand by, traps.' },
    fire: { name: 'Red fire', pen: 2, warnWord: 'Stand by, red fire in both wings.' }
  };
  var SHEET = [
    ['gas', 'Gas: battens down to half', 5, 'gasHalf'],
    ['flies', 'Flies: first gauze out', 8, 'gauze1'],
    ['limes', 'Limes: blue on the bower', 11, 'limeBlue'],
    ['flies', 'Flies: second gauze out', 13, 'gauze2'],
    ['traps', 'Traps: the Fairy Queen rises', 16, 'queen'],
    ['flies', 'Flies: third gauze out', 19, 'gauze3'],
    ['limes', 'Limes: amber from the perches', 22, 'limeAmber'],
    ['flies', 'Flies: the last gauze out', 25, 'gauze4'],
    ['traps', 'Traps: fairies up on the irons', 28, 'fairies'],
    ['gas', 'Gas: battens full up', 31, 'gasFull'],
    ['limes', 'Limes: every lamp white', 34, 'limeWhite'],
    ['fire', 'Red fire in both wings', 37, 'fire'],
    ['flies', 'Flies: the tableau curtain in', 42, 'curtain']
  ];
  var BARS = 44;
  var NB = BARS * 4;

  function build(seed) {
    var R = rng(seed);
    var th = choose(R, THEATRES);
    var W = {
      theatre: th[0], town: th[1], blurb: th[3], year: int(R, th[2], 1889),
      panto: choose(R, PANTOS), scene: choose(R, SCENES), cond: choose(R, CONDUCTORS),
      base: int(R, 88, 108), flies: choose(R, FLIES), gas: choose(R, GAS), traps: choose(R, TRAPS),
      melody: []
    };
    var lags = { gas: W.gas[0], flies: W.flies[0], limes: 1, traps: W.traps[0], fire: 1 };
    W.cues = [];
    var prev = 3;
    for (var i = 0; i < SHEET.length; i++) {
      var s = SHEET[i];
      var bar = i === SHEET.length - 1 ? s[2] : s[2] + int(R, -1, 1);
      bar = Math.max(bar, prev + 2);
      prev = bar;
      W.cues.push({ dept: s[0], label: s[1], bar: bar, fx: s[3], lag: lags[s[0]], target: (bar - 1) * 4 });
    }
    /* the conductor's beat times, seconds from the downbeat of bar 1 */
    W.bt = [0];
    for (var k = 0; k < NB + 8; k++) {
      var b = Math.floor(k / 4) + 1;
      W.bt.push(W.bt[k] + 60 / W.cond.f(b, W.base));
    }
    var scale = [0, 2, 4, 7, 9, 12, 14, 16];
    for (var m = 0; m < NB; m++) W.melody.push(scale[int(R, 0, scale.length - 1)]);
    return W;
  }
  function timeAt(W, beat) {
    if (beat <= 0) return beat * 60 / W.base;
    var k = Math.floor(beat), f = beat - k;
    if (k >= W.bt.length - 1) return W.bt[W.bt.length - 1] + (beat - (W.bt.length - 1)) * 60 / W.base;
    return W.bt[k] + f * (W.bt[k + 1] - W.bt[k]);
  }
  function beatAt(W, t) {
    if (t <= 0) return t * W.base / 60;
    var lo = 0, hi = W.bt.length - 1;
    if (t >= W.bt[hi]) return hi + (t - W.bt[hi]) * W.base / 60;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (W.bt[mid] <= t) lo = mid; else hi = mid; }
    return lo + (t - W.bt[lo]) / (W.bt[lo + 1] - W.bt[lo]);
  }
  function barBeat(beat) {
    var b = Math.floor(beat + 1e-6);
    return 'bar ' + (Math.floor(b / 4) + 1) + ', beat ' + ((b % 4 + 4) % 4 + 1);
  }
  function grade(err) {
    var a = Math.abs(err);
    if (a <= 0.5) return 3;
    if (a <= 1.25) return 2;
    if (a <= 2.5) return 1;
    return 0;
  }
  var GWORD = ['missed the music', 'the gallery noticed', 'near enough', 'on the music'];

  /* ---------- the page ---------- */
  var dayOffset = 0, W, st, actx = null, raf = 0;
  var COUNT_IN = 4; /* beats of the conductor's count before bar 1 */

  function fresh() {
    return { running: false, done: false, t0: 0, idx: 0, sched: -COUNT_IN, pencil: false, flash: [], msg: '' };
  }
  function now() { return performance.now() / 1000; }
  function curBeat() {
    if (!st.running && !st.done) return -COUNT_IN;
    if (st.done) return st.endBeat;
    return beatAt(W, now() - st.t0);
  }

  function load() {
    stop();
    var d = dateFor(dayOffset);
    W = build(seedFor(d));
    st = fresh();
    W.cues.forEach(function (c) { c.warnAt = null; c.goAt = null; c.land = null; c.err = null; c.warned = 0; });
    var dl = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    $('pWho').textContent = 'Boxing Night, ' + W.year + ' · ' + W.town;
    $('pName').textContent = W.panto + ', at ' + W.theatre;
    $('pBlurb').innerHTML = esc(W.blurb) + ' The transformation is <b>' + esc(W.scene[0]) + '</b>, thirteen cues to ' + BARS + ' bars of music.';
    $('pBook').innerHTML = esc(W.cond.said) + ' The band is marked to play it at <b>' + W.base + ' beats a minute</b>.';
    $('crews').innerHTML =
      crew('Flies · ' + W.flies[0] + ' beats', W.flies[1]) +
      crew('Gas · ' + W.gas[0] + ' beats', W.gas[1]) +
      crew('Traps · ' + W.traps[0] + ' beats', W.traps[1]) +
      crew('Limes · 1 beat', 'One man to each lamp on the perches. An unwarned lime has not been trimmed and comes up three beats late.') +
      crew('Red fire · 1 beat', 'A boy with a taper in each wing. The pans are set; he only needs the word.');
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('bAgain').style.display = 'none';
    $('bStart').disabled = false;
    st.msg = 'The house lights are down and the fairy story is nearly over. When you are ready, strike up the band: the conductor gives one bar for nothing.';
    hud(); draw();
  }
  function crew(h, t) { return '<div class="crew"><b>' + esc(h) + '</b>' + esc(t) + '</div>'; }
  function restart() {
    stop();
    st = fresh();
    W.cues.forEach(function (c) { c.warnAt = null; c.goAt = null; c.land = null; c.err = null; c.warned = 0; });
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('bAgain').style.display = 'none';
    $('bStart').disabled = false;
    st.msg = 'Second house. Same band, same crew, same conductor.';
    hud(); draw();
  }

  function start() {
    if (st.running) return;
    if ($('cSound').checked) {
      try {
        if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
        if (actx.state === 'suspended') actx.resume();
      } catch (e) { actx = null; }
    }
    st.pencil = $('cPencil').checked;
    st.running = true;
    st.t0 = now() + COUNT_IN * 60 / W.base + 0.25;
    st.sched = -COUNT_IN;
    $('bStart').disabled = true;
    st.msg = 'One bar for nothing…';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    loop();
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (st) st.running = false;
  }

  function warn() {
    if (!st.running || st.idx >= W.cues.length) return;
    var c = W.cues[st.idx];
    if (c.warnAt !== null) return;
    c.warnAt = curBeat();
    st.msg = '<b>' + esc(DEPT[c.dept].warnWord) + '</b> (for ' + esc(c.label.toLowerCase()) + ', ' + barBeat(c.target) + ')';
    hud();
  }
  function go() {
    if (!st.running || st.idx >= W.cues.length) return;
    var c = W.cues[st.idx], b = curBeat();
    var pen = DEPT[c.dept].pen;
    if (c.warnAt === null) c.warned = 0;
    else if (b - c.warnAt >= 4) c.warned = 2;
    else c.warned = 1;
    var extra = c.warned === 2 ? 0 : c.warned === 1 ? pen / 2 : pen;
    c.goAt = b;
    c.land = b + c.lag + extra;
    c.err = c.land - c.target;
    st.idx++;
    var lateWord = c.warned === 2 ? '' : c.warned === 1 ? ' They were only just warned.' : ' Nobody warned them; they lose ' + pen + ' beats finding their places.';
    st.msg = '<b>Go ' + esc(DEPT[c.dept].name.toLowerCase()) + '.</b> ' + esc(c.label) + ' is coming.' + lateWord;
    if (st.idx < W.cues.length) st.msg += ' Next: ' + esc(W.cues[st.idx].label) + ' on ' + barBeat(W.cues[st.idx].target) + '.';
    hud();
  }

  /* ---------- the band ---------- */
  var CHORDS = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]]; /* I vi IV V */
  function note(semi, t, dur, vol, type) {
    if (!actx) return;
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'triangle';
    o.frequency.value = 293.66 * Math.pow(2, semi / 12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function schedule() {
    if (!actx || !$('cSound').checked) { st.sched = Math.max(st.sched, Math.ceil(curBeat())); return; }
    var nowT = now();
    while (st.sched <= NB) {
      var bt = st.t0 + timeAt(W, st.sched);
      if (bt > nowT + 0.2) break;
      var at = actx.currentTime + Math.max(0, bt - nowT);
      var k = st.sched;
      if (k < 0) {
        note(24, at, 0.08, 0.05, 'square');
      } else if (k < NB) {
        var bar = Math.floor(k / 4), beat = k % 4;
        var ch = CHORDS[Math.floor(bar / 2) % 4];
        var bright = 1 + 0.6 * fxP('gasFull', k);
        if (beat === 0) {
          note(ch[0] - 12, at, 0.9, 0.09, 'sine');
          note(ch[1], at, 0.5, 0.03 * bright);
          note(ch[2], at, 0.5, 0.03 * bright);
        } else {
          note(ch[1] + (beat % 2 ? 0 : 12), at, 0.2, 0.025);
        }
        note(W.melody[k] + 12, at, 0.35, 0.04 * bright, 'triangle');
      } else {
        note(-12, at, 2.2, 0.1, 'sine'); note(0, at, 2.2, 0.05); note(4, at, 2.2, 0.05); note(7, at, 2.2, 0.05); note(12, at, 2.2, 0.04);
      }
      st.sched++;
    }
  }

  function loop() {
    raf = 0;
    if (!st.running) return;
    var b = curBeat();
    schedule();
    if (b >= NB + 2) { finish(); return; }
    hud(); draw();
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    st.running = false; st.done = true; st.endBeat = NB + 2;
    $('bStart').disabled = true;
    st.msg = '';
    hud(); draw();
    verdict();
  }

  /* ---------- effects ---------- */
  function fxCue(name) { for (var i = 0; i < W.cues.length; i++) if (W.cues[i].fx === name) return W.cues[i]; return null; }
  var FXDUR = { gasHalf: 4, gasFull: 4, gauze1: 3, gauze2: 3, gauze3: 3, gauze4: 3, limeBlue: 1.5, limeAmber: 1.5, limeWhite: 1.5, queen: 4, fairies: 4, fire: 2, curtain: 3 };
  function fxP(name, beat) {
    var c = fxCue(name);
    if (!c || c.land === null) return 0;
    return clamp((beat - c.land) / FXDUR[name], 0, 1);
  }
  function ease(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }

  /* ---------- drawing ---------- */
  var cv = $('theatre'), g = cv.getContext('2d');
  var SX = 70, SY = 34, SW = 500, SH = 236, FLOOR = SY + SH;
  function draw() {
    var b = curBeat(), T = now();
    g.clearRect(0, 0, 640, 420);
    g.fillStyle = '#140a10'; g.fillRect(0, 0, 640, 420);

    /* ---- the stage picture ---- */
    g.save();
    g.beginPath(); g.rect(SX, SY, SW, SH); g.clip();
    var sc = W.scene;
    var sky = g.createLinearGradient(0, SY, 0, FLOOR);
    sky.addColorStop(0, '#120a24'); sky.addColorStop(1, '#2a1838');
    g.fillStyle = sky; g.fillRect(SX, SY, SW, SH);
    /* stars */
    for (var s = 0; s < 40; s++) {
      var sx = SX + ((s * 97) % SW), sy = SY + ((s * 53) % (SH - 60));
      g.fillStyle = 'rgba(255,255,240,' + (0.25 + 0.25 * Math.sin(T * 2 + s)) + ')';
      g.fillRect(sx, sy, 2, 2);
    }
    /* the bower: golden arches and a great fan */
    var fan = ease(fxP('gauze4', b));
    var cx = SX + SW / 2;
    for (var r = 0; r < 4; r++) {
      g.strokeStyle = sc[1]; g.globalAlpha = 0.5 + 0.12 * r; g.lineWidth = 5 - r;
      g.beginPath(); g.arc(cx, FLOOR, 220 - r * 42, Math.PI, 2 * Math.PI); g.stroke();
    }
    g.globalAlpha = 1;
    var ribs = 13, spread = 0.15 + 0.85 * fan;
    for (var i = 0; i < ribs; i++) {
      var a = Math.PI * (1.5 - spread / 2 + spread * i / (ribs - 1));
      g.fillStyle = i % 2 ? sc[1] : sc[2];
      g.globalAlpha = 0.55;
      g.beginPath(); g.moveTo(cx, FLOOR - 40);
      g.arc(cx, FLOOR - 40, 150, a - 0.09 * spread, a + 0.09 * spread); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
    /* rostrum */
    g.fillStyle = '#5a3a20'; g.fillRect(cx - 60, FLOOR - 40, 120, 40);
    g.fillStyle = sc[1]; g.fillRect(cx - 60, FLOOR - 42, 120, 4);

    /* fairies on irons */
    var fp = ease(fxP('fairies', b));
    var irons = [SX + 70, SX + 150, SX + SW - 150, SX + SW - 70];
    for (var j = 0; j < 4; j++) {
      var top = FLOOR + 30 - fp * (110 + (j % 2) * 40);
      g.strokeStyle = '#6b5a4a'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(irons[j], FLOOR + 40); g.lineTo(irons[j], top + 18); g.stroke();
      fairy(irons[j], top, 0.7, sc[2], T + j);
    }
    /* the Fairy Queen */
    var qp = ease(fxP('queen', b));
    fairy(cx, FLOOR - 40 + 70 - qp * 140, 1.1, '#ffffff', T);

    /* gas level */
    var gas = 1 - 0.55 * ease(fxP('gasHalf', b)) + 0.55 * ease(fxP('gasFull', b));
    g.fillStyle = 'rgba(0,0,0,' + (0.62 * (1 - gas)).toFixed(3) + ')';
    g.fillRect(SX, SY, SW, SH);

    /* limes */
    var lw = fxP('limeWhite', b), la = fxP('limeAmber', b), lb = fxP('limeBlue', b);
    if (lb > 0) pool(cx, FLOOR - 70, 130, 'rgba(120,170,255,', 0.32 * lb * (1 - la));
    if (la > 0) { pool(SX + 110, FLOOR - 60, 110, 'rgba(255,190,90,', 0.3 * la * (1 - lw)); pool(SX + SW - 110, FLOOR - 60, 110, 'rgba(255,190,90,', 0.3 * la * (1 - lw)); }
    if (la > 0 && lw === 0) pool(cx, FLOOR - 70, 130, 'rgba(255,200,120,', 0.25 * la);
    if (lw > 0) { pool(cx, FLOOR - 80, 190, 'rgba(255,255,245,', 0.32 * lw); pool(SX + 90, FLOOR - 70, 100, 'rgba(255,255,245,', 0.22 * lw); pool(SX + SW - 90, FLOOR - 70, 100, 'rgba(255,255,245,', 0.22 * lw); }

    /* red fire */
    var fr = fxP('fire', b);
    if (fr > 0) {
      var flick = 0.8 + 0.2 * Math.sin(T * 23) * Math.sin(T * 7);
      var rg = g.createRadialGradient(SX, FLOOR, 10, SX, FLOOR, 320);
      rg.addColorStop(0, 'rgba(255,40,60,' + (0.55 * fr * flick) + ')'); rg.addColorStop(1, 'rgba(255,40,60,0)');
      g.fillStyle = rg; g.fillRect(SX, SY, SW, SH);
      rg = g.createRadialGradient(SX + SW, FLOOR, 10, SX + SW, FLOOR, 320);
      rg.addColorStop(0, 'rgba(255,40,60,' + (0.55 * fr * flick) + ')'); rg.addColorStop(1, 'rgba(255,40,60,0)');
      g.fillStyle = rg; g.fillRect(SX, SY, SW, SH);
      var smokeAge = b - fxCue('fire').land;
      for (var p = 0; p < 14; p++) {
        var side = p % 2 ? SX + SW - 20 : SX + 20;
        var yy = FLOOR - ((smokeAge * 14 + p * 17) % 200);
        g.fillStyle = 'rgba(200,160,170,' + (0.08 * fr) + ')';
        g.beginPath(); g.arc(side + (p % 2 ? -1 : 1) * (FLOOR - yy) * 0.3, yy, 18 + (FLOOR - yy) * 0.12, 0, 7); g.fill();
      }
    }

    /* the gauzes, front of everything, flying out one by one */
    var GZ = [['gauze4', '#2b4a3a', '#3e6a50'], ['gauze3', '#3b3a5a', '#56548a'], ['gauze2', '#4a3550', '#6e4e78'], ['gauze1', '#2c3b52', '#43597a']];
    for (var q = 0; q < 4; q++) {
      var gp = ease(fxP(GZ[q][0], b));
      if (gp >= 1) continue;
      var off = -gp * (SH + 20);
      var alpha = (0.55 + 0.1 * q) * (1 - 0.35 * gp) * (0.6 + 0.4 * (1 - lb * 0.5));
      g.globalAlpha = alpha;
      gauze(SY + off, GZ[q][1], GZ[q][2], q);
      g.globalAlpha = 1;
    }

    /* tableau curtain */
    var cp = ease(fxP('curtain', b));
    if (cp > 0) {
      g.fillStyle = '#7a1428'; g.fillRect(SX, SY, SW, SH * cp);
      g.fillStyle = '#b08a3a'; g.fillRect(SX, SY + SH * cp - 6, SW, 6);
      for (var f = 0; f < 12; f++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(SX + f * 42 + 10, SY, 8, SH * cp - 6); }
    }
    g.restore();

    /* ---- the proscenium ---- */
    g.fillStyle = '#5c0f20';
    g.fillRect(0, 0, SX, FLOOR + 10); g.fillRect(SX + SW, 0, 640 - SX - SW, FLOOR + 10); g.fillRect(0, 0, 640, SY);
    g.fillStyle = '#7a1428';
    g.beginPath(); g.moveTo(SX, SY); g.quadraticCurveTo(SX + 40, SY + 70, SX + 6, FLOOR); g.lineTo(SX, FLOOR); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(SX + SW, SY); g.quadraticCurveTo(SX + SW - 40, SY + 70, SX + SW - 6, FLOOR); g.lineTo(SX + SW, FLOOR); g.closePath(); g.fill();
    for (var v = 0; v < 5; v++) {
      g.beginPath(); g.moveTo(SX + v * SW / 5, SY);
      g.quadraticCurveTo(SX + (v + 0.5) * SW / 5, SY + 26, SX + (v + 1) * SW / 5, SY);
      g.fill();
    }
    g.strokeStyle = '#b08a3a'; g.lineWidth = 4; g.strokeRect(SX - 2, SY - 2, SW + 4, SH + 4);
    g.fillStyle = '#3a2614'; g.fillRect(SX - 20, FLOOR, SW + 40, 10);
    /* footlights */
    for (var fl = 0; fl < 16; fl++) {
      g.fillStyle = 'rgba(255,220,140,' + (0.4 + 0.4 * gas) + ')';
      g.beginPath(); g.arc(SX + 16 + fl * 31, FLOOR + 5, 2.5, 0, 7); g.fill();
    }
    g.fillStyle = '#b08a3a'; g.font = '600 10px ui-monospace,Menlo,monospace'; g.textAlign = 'center';
    g.fillText(W.scene[0].toUpperCase(), 320, 22);

    /* ---- the pit: conductor and the music strip ---- */
    var PY = FLOOR + 16;
    g.fillStyle = '#0d0710'; g.fillRect(0, PY, 640, 420 - PY);
    conductor(46, PY + 70, b);
    strip(96, PY + 8, 530, 112, b);
  }

  function fairy(x, y, s, col, t) {
    g.save(); g.translate(x, y); g.scale(s, s);
    var w = Math.sin(t * 6) * 0.3 + 0.7;
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.ellipse(-9, 2, 9 * w, 5, -0.5, 0, 7); g.fill();
    g.beginPath(); g.ellipse(9, 2, 9 * w, 5, 0.5, 0, 7); g.fill();
    g.fillStyle = col;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-8, 22); g.lineTo(8, 22); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, -4, 4, 0, 7); g.fill();
    g.fillStyle = '#f2d36b'; g.fillRect(-1, -12, 2, 4);
    g.restore();
  }
  function pool(x, y, r, rgb, a) {
    var rg = g.createRadialGradient(x, y, 4, x, y, r);
    rg.addColorStop(0, rgb + a.toFixed(3) + ')'); rg.addColorStop(1, rgb + '0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function gauze(y, c1, c2, q) {
    var gr = g.createLinearGradient(0, y, 0, y + SH);
    gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fillRect(SX, y, SW, SH);
    g.fillStyle = 'rgba(0,0,0,.25)';
    if (q === 0 || q === 3) { /* painted trees */
      for (var i = 0; i < 7; i++) {
        var x = SX + 20 + i * 76 + (q * 23) % 40;
        g.fillRect(x, y + 70, 8, SH - 70);
        g.beginPath(); g.arc(x + 4, y + 70, 34, 0, 7); g.fill();
      }
    } else { /* painted clouds */
      g.fillStyle = 'rgba(255,255,255,.08)';
      for (var k = 0; k < 6; k++) { g.beginPath(); g.ellipse(SX + 40 + k * 90, y + 40 + (k % 3) * 50, 60, 22, 0, 0, 7); g.fill(); }
    }
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(SX, y + SH - 1); g.lineTo(SX + SW, y + SH - 1); g.stroke();
  }
  function conductor(x, y, b) {
    var ph = b - Math.floor(b), beat = ((Math.floor(b) % 4) + 4) % 4;
    var pts = [[0, 26], [-18, 6], [18, 6], [0, -22]];
    var from = pts[(beat + 3) % 4], to = pts[beat];
    var e = 1 - Math.pow(1 - Math.min(1, ph * 2.2), 2);
    var hx = x + from[0] + (to[0] - from[0]) * e, hy = y - 30 + from[1] + (to[1] - from[1]) * e;
    g.fillStyle = '#2a1e28';
    g.beginPath(); g.arc(x, y - 30, 9, 0, 7); g.fill();
    g.fillRect(x - 12, y - 20, 24, 40);
    g.strokeStyle = '#2a1e28'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x + 8, y - 16); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = '#e8edf5'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + 10, hy - 14); g.stroke();
    g.fillStyle = '#8b97ab'; g.font = '600 9px ui-monospace,Menlo,monospace'; g.textAlign = 'center';
    g.fillText(b < 0 ? 'COUNT' : 'BEAT ' + (beat + 1), x, y + 34);
  }
  function strip(x, y, w, h, b) {
    g.save();
    g.fillStyle = '#16101a'; g.fillRect(x, y, w, h);
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    var PX = x + 90, PB = 10; /* pixels per beat */
    function bx(beat) { return PX + (beat - b) * PB; }
    /* staff lines */
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
    for (var l = 0; l < 5; l++) { g.beginPath(); g.moveTo(x, y + 50 + l * 7); g.lineTo(x + w, y + 50 + l * 7); g.stroke(); }
    var first = Math.max(0, Math.floor((b - 12) / 4)), last = Math.min(BARS, Math.ceil((b + 50) / 4));
    g.font = '600 9px ui-monospace,Menlo,monospace'; g.textAlign = 'left';
    for (var bar = first; bar <= last; bar++) {
      var xx = bx(bar * 4);
      g.strokeStyle = 'rgba(255,255,255,.22)';
      g.beginPath(); g.moveTo(xx, y + 50); g.lineTo(xx, y + 78); g.stroke();
      if (bar < BARS && (bar + 1) % 2 === 1) { g.fillStyle = '#5c6678'; g.fillText(String(bar + 1), xx + 2, y + 92); }
    }
    /* cues */
    var latest = -1;
    for (var li = 0; li < W.cues.length; li++) if (W.cues[li].land !== null && W.cues[li].land <= b && (latest < 0 || W.cues[li].land > W.cues[latest].land)) latest = li;
    for (var i = 0; i < W.cues.length; i++) {
      var c = W.cues[i], tx = bx(c.target);
      if (tx < x - 40 || tx > x + w + 40) continue;
      var done = c.land !== null, nextc = i === st.idx && st.running;
      g.fillStyle = done ? 'rgba(139,151,171,.5)' : nextc ? '#f2d36b' : '#c9a0b8';
      g.beginPath(); g.moveTo(tx, y + 46); g.lineTo(tx - 5, y + 38); g.lineTo(tx + 5, y + 38); g.closePath(); g.fill();
      g.fillRect(tx - 1, y + 46, 2, 34);
      g.fillText('Q' + (i + 1) + ' ' + DEPT[c.dept].name.toUpperCase(), tx - 4, y + 32 - (i % 2) * 12);
      if (st.pencil && !done) {
        var call = bx(c.target - c.lag), wn = bx(c.target - c.lag - 4);
        g.strokeStyle = 'rgba(242,211,107,.6)'; g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(call, y + 48); g.lineTo(call, y + 80); g.stroke();
        g.strokeStyle = 'rgba(100,240,200,.5)';
        g.beginPath(); g.moveTo(wn, y + 48); g.lineTo(wn, y + 80); g.stroke();
        g.setLineDash([]);
        g.fillStyle = 'rgba(242,211,107,.8)'; g.fillText('go', call - 6, y + 104);
        g.fillStyle = 'rgba(100,240,200,.7)'; g.fillText('sb', wn - 6, y + 104);
      }
      if (done) {
        var lx = bx(c.land), gr = grade(c.err);
        var col = ['#ff7a8a', '#ffb27a', '#f2d36b', '#64f0c8'][gr];
        g.fillStyle = col;
        g.beginPath(); g.arc(lx, y + 64, 4, 0, 7); g.fill();
        if (i === latest && b - c.land < 10) { g.fillText(GWORD[gr], lx + 6, y + 104); }
      }
    }
    /* playhead */
    g.fillStyle = 'rgba(100,240,200,.9)'; g.fillRect(PX - 1, y + 4, 2, h - 8);
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.1)'; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  /* ---------- the HUD ---------- */
  function hud() {
    var b = curBeat();
    $('hBar').textContent = b < 0 ? 'count-in' : b >= NB ? 'the chord' : barBeat(b);
    var bar = Math.max(1, Math.min(BARS, Math.floor(b / 4) + 1));
    $('hTempo').textContent = Math.round(W.cond.f(bar, W.base)) + ' a minute';
    var c = W.cues[st.idx];
    $('hNext').textContent = c ? 'Q' + (st.idx + 1) + ' ' + c.label + ' · bar ' + c.bar : 'all called';
    $('hNextBox').className = c && c.warnAt !== null ? 'warned' : '';
    var pts = 0, n = 0;
    W.cues.forEach(function (q) { if (q.land !== null && q.land <= b) { pts += grade(q.err); n++; } });
    $('hScore').textContent = n + ' of ' + W.cues.length + ' · ' + pts + ' pts';
    $('bWarn').disabled = !st.running || !c || c.warnAt !== null;
    $('bGo').disabled = !st.running || !c;
    $('msg').innerHTML = st.msg;
  }

  /* ---------- the notices ---------- */
  function verdict() {
    var pts = 0, max = W.cues.length * 3, on = 0, missed = 0, unwarned = 0;
    W.cues.forEach(function (c) {
      if (c.land === null) { missed++; c.err = null; return; }
      var gr = grade(c.err); pts += gr; if (gr === 3) on++;
      if (c.warned < 2) unwarned++;
    });
    var r = pts / max, word, cls;
    if (r >= 0.9) { word = 'The house rose to it. The gallery stamped until the scene painter was dragged on to take a bow, and the manager is already writing &ldquo;the most gorgeous transformation ever seen in ' + esc(W.town) + '&rdquo; for the bills.'; cls = 'good'; }
    else if (r >= 0.7) { word = 'A good transformation. Most of it melted the way it should; the gallery cheered the Fairy Queen and the papers will be kind.'; cls = 'good'; }
    else if (r >= 0.45) { word = 'It got there. Some of it moved before the music and some after, and a few people in the pit laughed at the wrong moment.'; cls = 'warn'; }
    else { word = 'The house saw how it was done, which is the one thing a transformation must never allow. The manager wants a word in the green room.'; cls = 'warn'; }
    var html = '<p><b>' + pts + ' of ' + max + '.</b> ' + word + '</p><p>' + on + ' of ' + W.cues.length + ' cues landed on the music.';
    if (missed) html += ' ' + missed + ' were never called at all.';
    if (unwarned) html += ' ' + unwarned + ' went to a department that had not been warned a bar ahead.';
    if (st.pencil) html += ' You had the prompter&rsquo;s pencil marks.';
    html += '</p>';
    $('verdict').innerHTML = html; $('verdict').className = 'verdict ' + cls;

    var rows = '';
    W.cues.forEach(function (c, i) {
      var ideal = c.target - c.lag;
      var gr = c.land === null ? 0 : grade(c.err);
      rows += '<tr><td>Q' + (i + 1) + ' ' + esc(c.label) + '</td><td class="n">' + c.bar + '</td>' +
        '<td class="n">' + barBeatFrac(ideal) + '</td>' +
        '<td class="n">' + (c.goAt === null ? '—' : barBeatFrac(c.goAt)) + (c.goAt !== null && c.warned < 2 ? (c.warned ? ' ·' : ' ✕') : '') + '</td>' +
        '<td class="n">' + (c.err === null ? '—' : (c.err > 0 ? '+' : '') + c.err.toFixed(1)) + '</td>' +
        '<td class="g' + gr + '">' + (c.land === null ? 'never called' : GWORD[gr]) + '</td></tr>';
    });
    var R = $('reveal');
    R.style.display = '';
    R.innerHTML = '<h5>The prompt book against the night</h5>' +
      '<div class="tablewrap"><table class="card"><tr><th>Cue</th><th>Bar</th><th>Book says call</th><th>You called</th><th>Beats off</th><th></th></tr>' + rows + '</table></div>' +
      '<p>Times are bar and beat, with tenths of a beat. ✕ marks a department that was not warned at all, · one warned less than a bar ahead. The book allows for each crew&rsquo;s lag and assumes every department was warned in good time.</p>' +
      '<h5>Where each effect landed</h5><canvas id="chart" width="640" height="200" aria-label="Each cue as a dot, early below the line and late above, against the band of half a beat either side that counts as on the music."></canvas>' +
      '<p>Dots inside the green band landed within half a beat of the bar line. Above the line is late, below is early. ' + esc(W.cond.said) + '</p>';
    chart();
    $('bAgain').style.display = '';
  }
  function barBeatFrac(beat) {
    var bar = Math.floor(beat / 4) + 1, rem = beat - (bar - 1) * 4;
    return bar + '.' + (rem + 1).toFixed(1);
  }
  function chart() {
    var c = $('chart'); if (!c) return;
    var x = c.getContext('2d'), w = 640, h = 200, L = 46, Rr = 14, T = 14, B = 30;
    x.fillStyle = '#0b0f16'; x.fillRect(0, 0, w, h);
    function Y(e) { return T + (h - T - B) / 2 - clamp(e, -5, 5) / 5 * (h - T - B) / 2; }
    function X(i) { return L + (i + 0.5) * (w - L - Rr) / W.cues.length; }
    x.fillStyle = 'rgba(100,240,200,.12)'; x.fillRect(L, Y(0.5), w - L - Rr, Y(-0.5) - Y(0.5));
    x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1;
    x.font = '600 10px ui-monospace,Menlo,monospace'; x.fillStyle = '#8b97ab'; x.textAlign = 'right';
    [-4, -2, 0, 2, 4].forEach(function (e) {
      x.beginPath(); x.moveTo(L, Y(e)); x.lineTo(w - Rr, Y(e)); x.stroke();
      x.fillText((e > 0 ? '+' : '') + e, L - 6, Y(e) + 3);
    });
    x.textAlign = 'center';
    W.cues.forEach(function (q, i) {
      x.fillStyle = '#8b97ab'; x.fillText('Q' + (i + 1), X(i), h - 10);
      if (q.err === null) { x.fillStyle = '#ff7a8a'; x.fillText('✕', X(i), Y(0) + 4); return; }
      x.fillStyle = ['#ff7a8a', '#ffb27a', '#f2d36b', '#64f0c8'][grade(q.err)];
      x.beginPath(); x.arc(X(i), Y(q.err), 5, 0, 7); x.fill();
    });
    x.save(); x.translate(12, h / 2 - 8); x.rotate(-Math.PI / 2); x.fillStyle = '#8b97ab'; x.fillText('beats late', 0, 0); x.restore();
  }

  /* ---------- wiring ---------- */
  $('bStart').addEventListener('click', start);
  $('bWarn').addEventListener('click', function () { warn(); });
  $('bGo').addEventListener('click', function () { go(); });
  $('bAgain').addEventListener('click', restart);
  $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); });
  $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); });
  $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); });
  $('cPencil').addEventListener('change', function () { if (!st.running && !st.done) { st.pencil = this.checked; draw(); } });
  document.addEventListener('keydown', function (e) {
    if (!st.running || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === ' ' || e.code === 'Space' || e.key === 'g' || e.key === 'G') { e.preventDefault(); if (!e.repeat) go(); }
    else if (e.key === 's' || e.key === 'S') { e.preventDefault(); if (!e.repeat) warn(); }
  });
  load();
})();
