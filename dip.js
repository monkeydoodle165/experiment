/* Drift — The Dip
   New Year's Day, and the swimming club is racing out round a buoy and back in water a few degrees above freezing.
   Getting in sets off the cold shock: the faster new skin goes under, especially the chest, the harder it hits, and
   the shock drives an air hunger you cannot ignore. In the water you breathe for yourself (hold to breathe in, let go
   to breathe out). Breathe too seldom and the cold makes you gasp; breathe too fast for too long and you go dizzy;
   breathe in while a crest is over your face and you swallow the sea. Long breaths out settle the shock faster.
   Meanwhile your arms cool and every stroke gets weaker. The race is on handicap, so everyone should arrive together.
   The day's number picks the place, the year, the water, the swell, the sea bed, the buoy and the field. */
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
    var h = s ^ 0x2d1f9a07;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x6e11) >>> 0;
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
  function lerp(a, b, t) { return a + (b - a) * t; }
  function fmtT(t) { var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }

  /* ---------- the body ---------- */
  var KSHOCK = 1.25;        // how hard newly wet skin hits, per unit of "coldness"
  var TAU = 22;             // seconds for the shock to fade by about two thirds, breathing normally
  var KMUSCLE = 0.0011;     // how fast the arms cool, per second per degree, fully in
  var KCORE = 0.00004;      // how fast the core cools in the water
  var STROKE_GAP = 0.7;     // a breaststroke takes this long; tapping sooner does nothing
  var START_X = -6;         // where the swimmers line up on the beach, m from the water's edge
  var SWIM_DEPTH = 1.15, STAND_DEPTH = 1.0;

  // how much of the body's cold-sensitive skin is under water, from the depth of water on the body
  function wetFrom(h, swimming) {
    if (swimming) return 1;
    return 0.22 * smooth(h / 0.75) + 0.23 * smooth((h - 0.7) / 0.35) + 0.43 * smooth((h - 1.0) / 0.35) + 0.12 * smooth((h - 1.3) / 0.25);
  }
  function strengthFrom(tm) { return 0.1 + 0.9 * smooth((tm - 29.5) / 5.5); }

  /* ---------- places ---------- */
  // name, where, kind, water temp range, swell amp range (m), sea-bed slope, buoy range (m), years, sky, sea, sand, blurb
  var PLACES = [
    { name: 'Brighton', where: 'the shingle below the West Pier', lake: false, tw: [6.5, 9], amp: [0.16, 0.32], slope: 0.13, buoy: [34, 42],
      yr: [1895, 1930], sky: ['#9fb2c4', '#dfe4e6'], sea: '#3f6272', sand: '#8d8576', pebble: true,
      blurb: 'The club changes in the arches under the promenade and walks down the steep shingle barefoot, which is the worst part, everyone says, until the water. The beach shelves fast: two strides from the edge you are up to your knees and four more to your chest.' },
    { name: 'The Serpentine', where: 'Hyde Park, London', lake: true, tw: [1, 3.5], amp: [0, 0], slope: 0.08, buoy: [30, 38],
      yr: [1895, 1930], sky: ['#a7b1bb', '#d9dcdc'], sea: '#45585c', sand: '#6d6a5a', ice: true,
      blurb: 'There was ice on the lake this morning and the keepers have broken a channel for the race with poles. The water is as still as a bath and very much colder than one. There are no waves to worry about; there is the cold.' },
    { name: 'Sandycove', where: 'the bathing place south of Dublin', lake: false, tw: [8, 9.5], amp: [0.12, 0.26], slope: 0.2, buoy: [32, 40],
      yr: [1895, 1930], sky: ['#94a8bb', '#dce2e4'], sea: '#2f5a6a', sand: '#7b7d77', rock: true,
      blurb: 'Steps go down off the granite into deep water, so there is no wading to speak of: a couple of steps and you are in up to your neck. The water is not the coldest on this list, but there is no getting used to it gradually either.' },
    { name: 'Portobello', where: 'the sands east of Edinburgh', lake: false, tw: [5, 7], amp: [0.2, 0.34], slope: 0.05, buoy: [44, 52],
      yr: [1895, 1930], sky: ['#8d9eb0', '#d5d9db'], sea: '#3a5664', sand: '#b8a98a',
      blurb: 'Flat sand runs a long way out, so the wade is long and the swim starts a fair way from the promenade. A north-easterly swell is coming in off the Forth and the crests are short and slapping.' },
    { name: 'Coney Island', where: 'the beach by the iron pier, Brooklyn', lake: false, tw: [3.5, 6], amp: [0.14, 0.3], slope: 0.07, buoy: [38, 46],
      yr: [1903, 1930], sky: ['#a3b5c7', '#e2e5e6'], sea: '#3d5f70', sand: '#c4b494',
      blurb: 'A crowd in fur collars has come down from the boardwalk to watch, and a photographer from one of the papers has his tripod in the sand. The Atlantic is grey and the swell is long.' },
    { name: 'English Bay', where: 'Vancouver', lake: false, tw: [6, 8], amp: [0.06, 0.15], slope: 0.06, buoy: [38, 46],
      yr: [1920, 1930], sky: ['#a9b9c3', '#e4e7e6'], sea: '#3c6068', sand: '#b0a48a',
      blurb: 'The mountains across the water have snow down to the trees. The bay is sheltered and the swell is low and lazy, but the wade out over the sand is long and the water is properly cold.' },
    { name: 'Scheveningen', where: 'the beach by the Kurhaus', lake: false, tw: [4, 6.5], amp: [0.22, 0.38], slope: 0.045, buoy: [44, 52],
      yr: [1895, 1930], sky: ['#9aa9b6', '#dadee0'], sea: '#425e68', sand: '#c9bc9e',
      blurb: 'The North Sea is running a short steep swell on to the flat sand, the bathing machines are drawn up for the winter, and the band from the Kurhaus has come out on the terrace in its greatcoats.' }
  ];
  var NAMES = [
    'Mr W. Hale', 'Miss D. Carr', 'Mr P. O\u2019Rourke', 'Mr S. Lindqvist', 'Mrs A. Forbes', 'Mr J. Moretti', 'Mr F. Abbott',
    'Miss E. Grant', 'Mr K. Vos', 'Mr L. Brennan', 'Mr T. Okafor', 'Miss R. Dunne', 'Mr H. Strachan', 'Mr B. Kowalski'
  ];
  var CAPS = ['#e0614a', '#7fb4d8', '#e8e3d6', '#7bc47f', '#c58ae6', '#f0a050'];

  var day = null, offset = 0;

  function buildDay(off) {
    var d = dateFor(off);
    var R = rng(seedFor(d));
    var pl = pick(R, PLACES);
    var year = int(R, pl.yr[0], pl.yr[1]);
    var tw = Math.round(lerp(pl.tw[0], pl.tw[1], R()) * 10) / 10;
    var amp = Math.round(lerp(pl.amp[0], pl.amp[1], R()) * 100) / 100;
    var period = 4.2 + R() * 2.6;
    var lambda = 1.56 * period * period * 0.55;        // shortened by the shallows
    var buoy = int(R, pl.buoy[0], pl.buoy[1]);
    var air = Math.round((tw - 4 + R() * 7) * 10) / 10;
    var field = shuffle(R, NAMES).slice(0, 5).map(function (n, i) {
      return { name: n, cap: CAPS[i + 1], swim: 0.66 + R() * 0.34, wade: 0.75 + R() * 0.45, hardy: 0.7 + R() * 0.6, slip: (R() - 0.5) * 0.12 };
    });
    var crowd = [], TR = rng(seedFor(d) ^ 0x5a11);
    for (var k = 0; k < 46; k++) crowd.push({ x: -8 - TR() * 22, h: 1.55 + TR() * 0.25, c: pick(TR, ['#2a2a35', '#4a2a2a', '#2a3a5a', '#4a3a28', '#5a1f2a', '#1f3a2f', '#3b2b4f', '#555049']), hat: TR() < 0.6, sway: TR() * 6 });
    var floes = [];
    if (pl.ice) for (var f = 0; f < 22; f++) floes.push({ x: -1 + TR() * (buoy + 30), w: 0.6 + TR() * 2.2, p: TR() * 6 });
    day = { date: d, place: pl, year: year, tw: tw, amp: amp, period: period, k: 2 * Math.PI / lambda, w: 2 * Math.PI / period,
      buoy: buoy, air: air, field: field, crowd: crowd, floes: floes, phi: R() * 6.28 };
    day.cold = (15 - tw) / 12;
    handicap();
  }

  function depthAt(x) { return x <= 0 ? 0 : Math.min(x * day.place.slope, day.place.rock ? 3.2 : 2.6); }
  function swellAt(x, t) {
    if (!day.amp) return 0;
    var sh = clamp(1 + (1.4 - depthAt(x)) * 0.35, 1, 1.45);   // waves stand up a little in the shallows
    var ph = day.k * x + day.w * t + day.phi;
    return day.amp * sh * (Math.sin(ph) + 0.18 * Math.sin(2 * ph + 1.1)) * (x < 0 ? 0 : smooth(x / 3));
  }
  // a crest is breaking over a swimmer's face near the top of each swell
  function crestOver(x, t) {
    if (day.amp < 0.1) return false;
    var ph = day.k * x + day.w * t + day.phi;
    return Math.sin(ph) > 1 - 0.2 * smooth((day.amp - 0.08) / 0.2);
  }

  /* ---------- the field, and the handicap ---------- */
  // a simple swimmer: wades at a pace, swims at a pace that fades as the arms cool
  function rivalAt(r, t) {
    var x = START_X, tm = 35.5, el = 0, dt = 0.25, back = false;
    while (el < t) {
      var dep = depthAt(x);
      var v;
      if (dep < SWIM_DEPTH && !(back && dep > STAND_DEPTH)) v = r.wade * (x < 0 ? 1.4 : 1 - 0.55 * clamp(dep / SWIM_DEPTH, 0, 1));
      else {
        tm -= KMUSCLE * (tm - day.tw) * dt / r.hardy;
        v = r.swim * (0.35 + 0.65 * strengthFrom(tm));
      }
      x += (back ? -v : v) * dt;
      if (!back && x >= day.buoy) back = true;
      el += dt;
      if (back && x <= 0) return { x: 0, done: true, back: true, swimming: false };
    }
    var d2 = depthAt(x);
    return { x: x, done: false, back: back, swimming: d2 >= SWIM_DEPTH || (back && d2 > STAND_DEPTH) };
  }
  function rivalFinish(r) {
    var lo = 10, hi = 900;
    for (var i = 0; i < 40; i++) { var m = (lo + hi) / 2; if (rivalAt(r, m).done) hi = m; else lo = m; }
    return hi;
  }
  function handicap() {
    // the handicapper's guess at your time: a steady club swimmer with a little cold in the arms
    var me = { swim: 0.86, wade: 1.0, hardy: 1 };
    day.myGuess = rivalFinish(me);
    day.field.forEach(function (r) { r.est = rivalFinish(r); });
    var all = day.field.map(function (r) { return r.est; }).concat([day.myGuess]);
    var M = Math.max.apply(null, all);
    day.field.forEach(function (r) { r.start = Math.round(M - r.est * (1 + r.slip)); });
    day.myStart = Math.round(M - day.myGuess);
    var m0 = Math.min.apply(null, day.field.map(function (r) { return r.start; }).concat([day.myStart]));
    day.field.forEach(function (r) { r.start -= m0; r.finish = r.start + rivalFinish(r); });
    day.myStart -= m0;
  }

  /* ---------- the swim ---------- */
  var S = null;
  var keys = { up: false, breath: false };

  function ready() {
    S = { t: 0, x: START_X, v: 0, swimming: false, back: false, running: false, done: false, out: false, rescued: '',
      L: 0.45, inhaling: false, U: 0, shock: 0, maxWet: 0, wet: 0, H: 0, tm: 35.5, tc: 37.0, breaths: [], cough: 0,
      lastStroke: -9, strokeT: 9, gasps: 0, swallows: 0, peakShock: 0, peakH: 0, inAt: null, swimAt: null, buoyAt: null,
      push: 0, trace: [], log: [], marks: [], puff: [], waitMsg: false, finishT: null, places: null, strokes: 0, overfast: 0, lastLog: -1 };
    $('bGo').style.display = ''; $('bGo').disabled = false;
    $('bGo').innerHTML = 'Line up on the beach (Space)<small>You go off ' + (day.myStart ? day.myStart + ' s after the first swimmer' : 'first, with the limit swimmers') + '. Your handicap time is about ' + fmtT(day.myGuess) + '.</small>';
    $('bNext').style.display = 'none';
    say('The starter has the field in a line on the ' + (day.place.pebble ? 'shingle' : day.place.rock ? 'granite' : 'sand') + ', each with a start time chalked on a board. <b>You go off at ' + day.myStart + ' s.</b> Wade in at whatever pace you dare, swim once the water is at your chest, round the buoy by the boat and come back to the flag.');
  }

  function go() {
    if (!S || S.running || S.done) return;
    S.running = true;
    $('bGo').disabled = true;
    say('The flag drops and the first swimmers go. ' + (day.myStart > 0 ? 'Your turn in ' + day.myStart + ' s. The air is ' + day.air.toFixed(1) + '&deg;C and the water ' + day.tw.toFixed(1) + '&deg;C.' : 'You are off with them.'));
  }

  function breathRate() {
    var n = 0;
    for (var i = S.breaths.length - 1; i >= 0; i--) { if (S.t - S.breaths[i] < 15) n++; else break; }
    var span = Math.min(15, Math.max(5, S.inAt === null ? 15 : S.t - S.inAt));
    return n * 60 / span;
  }

  function inhaleStart(forced) {
    S.breaths.push(S.t);
    var under = S.swimming && crestOver(S.x, S.t);
    if (forced) { S.gasps++; S.marks.push({ t: S.t, k: 'gasp' }); }
    if (under) {
      S.swallows++; S.marks.push({ t: S.t, k: 'swallow' });
      S.cough = 1.6; S.L = 0.3; S.U = Math.min(0.7, S.U + 0.2); S.shock = Math.min(1.8, S.shock + 0.12);
      flash(forced ? 'You gasped with a crest over your face and took in a mouthful of sea.' : 'You breathed in under a crest. A mouthful of salt water; you cough and splutter.');
      return false;
    }
    return true;
  }

  function step(dt) {
    S.t += dt;
    var myGo = S.t >= day.myStart;
    if (!myGo) return;
    if (S.inAt === null && S.x > 0) S.inAt = S.t;
    var inWater = S.x > 0 && !S.out;

    // where the water comes to on you
    var dep = depthAt(S.x), eta = swellAt(S.x, S.t);
    var h = Math.max(0, dep + eta);
    if (!S.out) {
      if (!S.swimming && !S.back && h >= SWIM_DEPTH) { S.swimming = true; S.swimAt = S.t; S.v = Math.max(S.v, 0.3); flash('Off your feet. You are swimming now: tap \u2191 for each stroke.'); }
      if (S.swimming && S.back && dep < STAND_DEPTH) { S.swimming = false; S.v = 0; flash('Your feet touch the bottom. Hold \u2191 and wade for the flag.'); }
    }
    S.wet = S.out ? 0 : wetFrom(h, S.swimming);

    // cold shock: new skin going under, especially the chest
    if (S.wet > S.maxWet) {
      var dw = S.wet - S.maxWet;
      S.shock += KSHOCK * day.cold * dw * (1 - S.shock / 1.9);
      S.maxWet = S.wet;
    }
    var exhaling = !S.inhaling && S.L > 0.2 && inWater;
    S.shock -= S.shock / (TAU / (1 + 1.1 * (exhaling ? 1 : 0))) * dt;
    S.shock = Math.max(0, S.shock);
    S.peakShock = Math.max(S.peakShock, S.shock);

    // breathing
    if (S.cough > 0) S.cough -= dt;
    if (!inWater) {
      // on land you breathe by yourself
      S.L = 0.45 + 0.25 * Math.sin(S.t * 2 * Math.PI / 4.5);
      S.U = Math.max(0, S.U - dt);
      S.inhaling = false;
    } else {
      var want = keys.breath && S.cough <= 0;
      if (want && !S.inhaling && S.L < 0.85) { if (!inhaleStart(false)) want = false; }
      S.inhaling = want && S.L < 1;
      if (S.inhaling) {
        var dl = Math.min(1 - S.L, 0.6 * dt);
        S.L += dl; S.U = Math.max(0, S.U - 2.0 * dl);
      } else {
        S.L = Math.max(0.12, S.L - 0.3 * dt);
      }
      S.U += (0.05 + 0.42 * S.shock + (S.L <= 0.13 ? 0.18 : 0) + (S.cough > 0 ? 0.08 : 0)) * dt;
      if (S.U >= 1) {
        S.U = 0.25; S.shock = Math.min(1.9, S.shock + 0.04);
        if (inhaleStart(true)) { S.L = Math.min(1, S.L + 0.5); flash('A gasp you could not stop. Breathe out slowly.'); }
      }
      var rate = breathRate();
      if (rate > 18) { S.H += (rate - 18) / 30 * 0.13 * dt; S.overfast += dt; }
      else S.H -= 0.05 * dt;
      S.H = clamp(S.H, 0, 1.3);
      S.peakH = Math.max(S.peakH, S.H);
    }

    // cooling
    var armsIn = S.swimming ? 1 : clamp((h - 0.9) / 0.6, 0, 0.5);
    if (inWater) {
      S.tm -= KMUSCLE * (S.tm - day.tw) * armsIn * dt;
      S.tc -= KCORE * (S.tc - day.tw) * S.wet * dt;
    }
    var str = strengthFrom(S.tm);
    var dizzy = smooth((S.H - 0.3) / 0.7);

    // moving
    S.strokeT += dt;
    if (S.out) { S.v = 0; }
    else if (S.swimming) {
      S.v -= (0.42 * S.v + 0.55 * S.v * S.v) * dt;
      // breaststroke: the push comes through the first part of the stroke
      if (S.strokeT < 0.35) S.v += S.push * dt / 0.35;
      S.v = Math.max(0, S.v);
      var drift = day.amp ? -0.05 * day.amp / 0.3 * (S.back ? -1 : 1) : 0;   // the swell sets you back going out, helps coming in
      var adv = S.v + drift + (day.amp ? 0.12 * Math.cos(day.k * S.x + day.w * S.t + day.phi) * day.amp : 0);
      S.x += (S.back ? -1 : 1) * Math.max(-0.05, adv) * dt;
      if (!S.back && S.x >= day.buoy) { S.back = true; S.buoyAt = S.t; S.x = day.buoy; flash('Round the buoy. The boatman says something encouraging. Now back to the flag.'); }
      if (str < 0.18 && !S.rescued) rescue('Your arms had stopped answering: the strokes were barely moving you. The boatman rowed over and hauled you in over the gunwale.');
      if (S.swallows >= 6 && !S.rescued) rescue('After the sixth mouthful of sea you were coughing more than swimming, and the boatman rowed over and pulled you in.');
    } else if (keys.up) {
      var wv = (S.x < 0 ? 1.6 : 1.25 * (1 - 0.62 * clamp(dep / SWIM_DEPTH, 0, 1))) * (1 - 0.4 * dizzy) * (0.55 + 0.45 * str);
      S.v = wv;
      S.x += (S.back ? -1 : 1) * wv * dt;
    } else S.v = 0;

    if (S.back && S.x <= 0 && !S.out) finish();

    // the log, for the chart afterwards
    if (S.t - S.lastLog >= 0.25 && S.inAt !== null) {
      S.lastLog = S.t;
      S.log.push({ t: S.t, shock: S.shock, rate: inWater ? breathRate() : 0, str: str, H: S.H, x: S.x });
    }
    S.trace.push({ t: S.t, L: S.L, under: S.swimming && crestOver(S.x, S.t) });
    while (S.trace.length && S.t - S.trace[0].t > 20) S.trace.shift();
    if (exhaling && Math.random() < dt * 9) S.puff.push({ x: S.x, sw: S.swimming, l: 1 });
  }

  function stroke() {
    if (!S || !S.running || S.done || S.out || !S.swimming || S.t < day.myStart) return;
    if (S.strokeT < STROKE_GAP) return;
    var str = strengthFrom(S.tm), dizzy = smooth((S.H - 0.3) / 0.7);
    var power = 0.8 * str * (1 - 0.55 * dizzy) * (S.cough > 0 ? 0.3 : 1) * (S.H >= 1 ? 0.3 : 1);
    S.push = power; S.strokeT = 0; S.strokes++;
  }

  function rescue(why) {
    S.rescued = why; S.out = true; S.swimming = false; S.finishT = S.t;
    end();
  }
  function finish() {
    S.out = true; S.finishT = S.t; S.x = 0;
    end();
  }

  /* ---------- the end ---------- */
  function end() {
    S.done = true; S.running = false; S.puff = [];
    $('bGo').style.display = 'none';
    var myT = S.finishT - day.myStart;
    var rows = day.field.map(function (r) { return { name: r.name, cap: r.cap, at: r.finish, time: r.finish - r.start, you: false }; });
    rows.push({ name: 'You', cap: '#ffd56a', at: S.rescued ? Infinity : S.finishT, time: S.rescued ? null : myT, you: true });
    rows.sort(function (a, b) { return a.at - b.at; });
    var place = 0; rows.forEach(function (r, i) { if (r.you) place = i + 1; });
    var h = '<table class="tally"><tr><th></th><th>Swimmer</th><th>Started</th><th>Back at the flag</th><th>Own time</th></tr>';
    rows.forEach(function (r, i) {
      var st = r.you ? day.myStart : day.field.filter(function (f) { return f.name === r.name; })[0].start;
      h += '<tr' + (r.you ? ' class="you"' : '') + '><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + r.cap + '"></span></td><td>' +
        (r.at === Infinity ? '&mdash;' : (i + 1) + '. ') + esc(r.name) + '</td><td>' + st + ' s</td><td>' + (r.at === Infinity ? 'in the boat' : fmtT(r.at)) + '</td><td>' + (r.time === null ? '&mdash;' : fmtT(r.time)) + '</td></tr>';
    });
    h += '</table><canvas id="chart" width="640" height="200" aria-label="A chart of your swim: cold shock, breathing rate and arm strength over time, with gasps and mouthfuls of water marked."></canvas>' +
      '<div class="gauge-legend"><span><i style="background:#ffb067"></i>Cold shock</span><span><i style="background:#7fb4d8"></i>Breaths a minute (18 dashed)</span><span><i style="background:#e8e3d6"></i>Arm strength</span><span><i style="background:#e0614a"></i>Gasps</span><span><i style="background:#4aa3ff"></i>Mouthfuls</span></div>';
    $('board').innerHTML = h;
    drawChart();

    var drop = 0.11 * Math.max(0, 36 - S.tm) + 0.05;
    var lowest = S.tc - drop;
    var v = '';
    if (S.rescued) {
      v += '<p><b>Pulled out.</b> ' + S.rescued + ' Nobody minds; it happens every year, and there is a blanket in the boat.</p>';
    } else {
      v += '<p><b>You finish ' + ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][place - 1] + '</b> in ' + fmtT(myT) + ', against a handicap time of ' + fmtT(day.myGuess) + '.' +
        (place === 1 ? ' The club secretary pins a medal to your towel.' : place === 2 ? ' Close; the winner gets the medal and you get the bigger cheer.' : '') + '</p>';
    }
    v += '<p>The shock peaked at <b>' + Math.round(S.peakShock * 100) + '</b> on the page&rsquo;s scale (' + (S.peakShock < 0.45 ? 'gently in' : S.peakShock < 0.8 ? 'a hard first minute' : 'a full gasping cold shock') + '). ' +
      'You gasped <b>' + S.gasps + '</b> time' + (S.gasps === 1 ? '' : 's') + ', swallowed <b>' + S.swallows + '</b> mouthful' + (S.swallows === 1 ? '' : 's') + ' of ' + (day.place.lake ? 'lake' : 'sea') + ', and spent ' + Math.round(S.overfast) + ' s breathing faster than eighteen a minute' + (S.peakH > 0.6 ? ', enough to make your head swim' : '') + '. ' +
      'Your arms came out at ' + S.tm.toFixed(1) + '&deg;C, with ' + Math.round(strengthFrom(S.tm) * 100) + '% of their strength.</p>';
    v += '<p>On the beach your core is ' + S.tc.toFixed(2) + '&deg;C, but it will keep falling for a quarter of an hour as the blood from your arms and legs comes back cold: the after-drop. Expect about <b>' + lowest.toFixed(1) + '&deg;C</b> at the lowest' + (lowest < 35.6 ? ', which is the shivering, clumsy-fingered kind of cold: get dressed before the tea.' : '; dress first, then the tea.') + '</p>';
    $('verdict').innerHTML = v;
    $('verdict').className = 'verdict ' + (S.rescued ? 'warn' : 'good');
    $('bNext').style.display = '';
    say(S.rescued ? 'They row you ashore and someone puts a coat round you.' : 'Out, up the ' + (day.place.pebble ? 'shingle' : day.place.rock ? 'steps' : 'sand') + ', and into a towel that someone has been keeping warm inside their coat.');
  }

  function drawChart() {
    var c = $('chart'); if (!c) return;
    var x = c.getContext('2d'), W = c.width, H = c.height;
    var L = S.log; if (L.length < 2) return;
    var t0 = L[0].t, t1 = L[L.length - 1].t, pl = 36, pr = 10, pt = 12, pb = 26;
    function X(t) { return pl + (t - t0) / Math.max(1, t1 - t0) * (W - pl - pr); }
    function Y(v) { return pt + (1 - v) * (H - pt - pb); }
    x.fillStyle = '#0e141c'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1;
    for (var g = 0; g <= 4; g++) { x.beginPath(); x.moveTo(pl, Y(g / 4)); x.lineTo(W - pr, Y(g / 4)); x.stroke(); }
    x.fillStyle = 'rgba(200,210,220,.6)'; x.font = '10px ui-monospace,Menlo,monospace'; x.textAlign = 'center';
    for (var s = 0; s <= t1 - t0; s += 20) x.fillText(Math.round(s) + 's', X(t0 + s), H - 8);
    if (S.swimAt) { x.fillStyle = 'rgba(127,180,216,.08)'; x.fillRect(X(S.swimAt), pt, X(S.buoyAt || t1) - X(S.swimAt), H - pt - pb); }
    if (S.buoyAt) { x.strokeStyle = 'rgba(224,97,74,.5)'; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(X(S.buoyAt), pt); x.lineTo(X(S.buoyAt), H - pb); x.stroke(); x.fillStyle = '#e0614a'; x.textAlign = 'left'; x.fillText('round the buoy', X(S.buoyAt) + 4, H - pb - 22); x.textAlign = 'center'; }
    x.strokeStyle = 'rgba(127,180,216,.45)'; x.beginPath(); x.moveTo(pl, Y(18 / 40)); x.lineTo(W - pr, Y(18 / 40)); x.stroke(); x.setLineDash([]);
    function line(f, col) {
      x.strokeStyle = col; x.lineWidth = 2; x.beginPath();
      L.forEach(function (p, i) { var yy = Y(clamp(f(p), 0, 1)); if (i) x.lineTo(X(p.t), yy); else x.moveTo(X(p.t), yy); });
      x.stroke();
    }
    line(function (p) { return p.str; }, '#e8e3d6');
    line(function (p) { return p.rate / 40; }, '#7fb4d8');
    line(function (p) { return p.shock / 1.5; }, '#ffb067');
    S.marks.forEach(function (m) {
      if (m.t < t0) return;
      x.fillStyle = m.k === 'gasp' ? '#e0614a' : '#4aa3ff';
      x.beginPath(); x.arc(X(m.t), m.k === 'gasp' ? H - pb - 4 : H - pb - 12, 4, 0, 7); x.fill();
    });
    x.textAlign = 'left';
  }

  /* ---------- drawing ---------- */
  var cv = $('sea'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
  var lc = $('lungs'), lx = lc.getContext('2d');
  var SX = 11, SY = 42, SURF = 190;
  var camX = 0;

  function render() {
    var t = S ? S.t : 0;
    var px = S ? S.x : START_X;
    var target = clamp(px + 10, START_X + 18, day.buoy + 6);
    camX += (target - camX) * 0.06;
    if (Math.abs(target - camX) > 40) camX = target;
    function X(x) { return W / 2 + (x - camX) * SX; }
    function Yd(d) { return SURF + d * SY; }
    var dizzy = S ? smooth((S.H - 0.3) / 0.7) : 0;
    ctx.save();
    if (dizzy > 0) { ctx.translate(W / 2, H / 2); ctx.rotate(Math.sin(t * 1.7) * 0.025 * dizzy); ctx.translate(-W / 2, -H / 2); }

    var pl = day.place;
    var g = ctx.createLinearGradient(0, 0, 0, SURF);
    g.addColorStop(0, pl.sky[0]); g.addColorStop(1, pl.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, SURF + 20);
    // far shore / horizon
    ctx.fillStyle = pl.lake ? '#7d8880' : 'rgba(80,100,115,.5)';
    ctx.fillRect(-20, SURF - 26, W + 40, 6);
    if (pl.lake) { ctx.fillStyle = '#6a7368'; for (var tr = 0; tr < 14; tr++) { var tx = ((tr * 61 - camX * 2) % (W + 60) + W + 60) % (W + 60) - 30; ctx.beginPath(); ctx.arc(tx, SURF - 30, 12 + (tr % 3) * 4, Math.PI, 0); ctx.fill(); } }
    if (pl.name === 'English Bay') { ctx.fillStyle = '#8f9ca6'; ctx.beginPath(); ctx.moveTo(-20, SURF - 20); for (var mx = 0; mx <= W + 40; mx += 40) ctx.lineTo(mx, SURF - 40 - 26 * Math.abs(Math.sin(mx * 0.013 + 1))); ctx.lineTo(W + 20, SURF - 20); ctx.fill(); ctx.fillStyle = '#eef1f2'; for (var sm = 20; sm < W; sm += 80) { ctx.beginPath(); ctx.moveTo(sm - 10, SURF - 44); ctx.lineTo(sm, SURF - 56); ctx.lineTo(sm + 10, SURF - 44); ctx.fill(); } }

    // water, cut away
    var x0 = camX - W / 2 / SX - 1, x1 = camX + W / 2 / SX + 1;
    ctx.beginPath(); ctx.moveTo(X(Math.max(0, x0)), Yd(0));
    for (var xx = Math.max(0, x0); xx <= x1; xx += 0.4) ctx.lineTo(X(xx), SURF - swellAt(xx, t) * SY);
    ctx.lineTo(X(x1), H + 10);
    for (var xb = x1; xb >= Math.max(0, x0); xb -= 1) ctx.lineTo(X(xb), Yd(depthAt(xb)));
    ctx.closePath();
    var wg = ctx.createLinearGradient(0, SURF - 20, 0, H);
    wg.addColorStop(0, pl.sea); wg.addColorStop(1, '#13232c');
    ctx.fillStyle = wg; ctx.fill();
    // foam on crests in the shallows
    if (day.amp) {
      ctx.strokeStyle = 'rgba(235,240,240,.7)'; ctx.lineWidth = 2;
      for (var fx = Math.max(0, x0); fx <= x1; fx += 0.4) {
        if (crestOver(fx, t)) { ctx.beginPath(); ctx.moveTo(X(fx), SURF - swellAt(fx, t) * SY - 1); ctx.lineTo(X(fx + 0.4), SURF - swellAt(fx + 0.4, t) * SY - 1); ctx.stroke(); }
      }
    }
    // ice
    day.floes.forEach(function (f) {
      if (f.x > x1 || f.x + f.w < x0) return;
      var bob = Math.sin(t * 0.8 + f.p) * 1.2;
      ctx.fillStyle = 'rgba(232,240,244,.9)';
      ctx.fillRect(X(f.x), SURF - 2 + bob, f.w * SX, 4);
    });
    // the beach and the sea bed
    ctx.beginPath(); ctx.moveTo(X(x0), H + 10);
    for (var xs = x0; xs <= x1; xs += 0.5) ctx.lineTo(X(xs), xs <= 0 ? SURF + xs * 0.035 * SY * 3 : Yd(depthAt(xs)));
    ctx.lineTo(X(x1), H + 10); ctx.closePath();
    ctx.fillStyle = pl.sand; ctx.fill();
    if (pl.rock) { ctx.fillStyle = '#8a8c86'; ctx.fillRect(X(x0), SURF - 10, X(0) - X(x0), 12); ctx.fillStyle = '#6f716c'; for (var st = 0; st < 3; st++) ctx.fillRect(X(-0.2 - st * 0.4), SURF + 2 + st * 8, 0.6 * SX + st * SX * 0.4, 8); }

    function beachY(x) { return x <= 0 ? SURF + x * 0.035 * SY * 3 : Yd(depthAt(x)); }
    // the crowd
    day.crowd.forEach(function (m) {
      if (m.x < x0 - 1 || m.x > x1) return;
      var bx = X(m.x), by = beachY(m.x) - (pl.rock ? 10 : 0), hh = m.h * SY * 0.55;
      ctx.fillStyle = m.c;
      ctx.fillRect(bx - 4, by - hh, 8, hh * 0.82);
      ctx.beginPath(); ctx.arc(bx + Math.sin(t * 0.6 + m.sway) * 0.6, by - hh - 4, 4, 0, 7); ctx.fillStyle = '#d9b49a'; ctx.fill();
      if (m.hat) { ctx.fillStyle = '#1d1d22'; ctx.fillRect(bx - 5, by - hh - 9, 10, 3); ctx.fillRect(bx - 3, by - hh - 13, 6, 4); }
    });
    // the flag at the water's edge
    var fX = X(0), fY = beachY(0) - (pl.rock ? 10 : 0);
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fX, fY); ctx.lineTo(fX, fY - 52); ctx.stroke();
    ctx.fillStyle = '#c9332b'; ctx.beginPath(); ctx.moveTo(fX, fY - 52); ctx.lineTo(fX + 18 + Math.sin(t * 3) * 2, fY - 46); ctx.lineTo(fX, fY - 40); ctx.fill();

    // the buoy and the boat
    var by2 = SURF - swellAt(day.buoy, t) * SY;
    ctx.fillStyle = '#d23a2c'; ctx.beginPath(); ctx.arc(X(day.buoy), by2 - 3, 7, 0, 7); ctx.fill();
    var bt = day.buoy + 4, bty = SURF - swellAt(bt, t) * SY;
    ctx.fillStyle = '#5b3b24'; ctx.beginPath(); ctx.moveTo(X(bt - 2.4), bty - 10); ctx.lineTo(X(bt + 2.4), bty - 12); ctx.lineTo(X(bt + 1.8), bty + 4); ctx.lineTo(X(bt - 1.9), bty + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c3440'; ctx.fillRect(X(bt) - 4, bty - 28, 9, 17);
    ctx.fillStyle = '#d9b49a'; ctx.beginPath(); ctx.arc(X(bt) + 0.5, bty - 32, 4.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8b6a48'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(bt - 1.2), bty - 18); ctx.lineTo(X(bt - 3.4), bty + 6); ctx.stroke();

    // swimmers
    if (S) {
      day.field.forEach(function (r) {
        var p;
        if (!S.running && !S.done) p = { x: START_X - 0.4 - day.field.indexOf(r) * 0.7, swimming: false };
        else if (S.t < r.start) p = { x: START_X - 0.4 - day.field.indexOf(r) * 0.7, swimming: false };
        else if (S.t >= r.finish) p = { x: -2.5 - day.field.indexOf(r) * 0.8, swimming: false };
        else p = rivalAt(r, S.t - r.start);
        drawSwimmer(p.x, p.swimming, r.cap, t + r.start * 0.37, false);
      });
      drawSwimmer(S.out && !S.rescued ? -1.5 : S.rescued ? day.buoy + 4 : S.x, S.swimming && !S.out, '#ffd56a', t, true);
    }
    // breath on the cold air
    if (S) {
      S.puff.forEach(function (p) {
        var hx = X(p.x) + 6 + (1 - p.l) * 14, hy = (p.sw ? SURF - swellAt(p.x, t) * SY - 8 : (p.x <= 0 ? beachY(p.x) : Yd(depthAt(p.x))) - 1.7 * SY * 0.82 - 2) - (1 - p.l) * 10;
        ctx.fillStyle = 'rgba(245,248,250,' + (p.l * 0.35) + ')'; ctx.beginPath(); ctx.arc(hx, hy, 3 + (1 - p.l) * 6, 0, 7); ctx.fill();
      });
    }

    function drawSwimmer(x, swimming, cap, tt, me) {
      if (me && S.rescued) return;
      var eta = swellAt(x, tt === t ? t : t);
      if (swimming) {
        var sy = SURF - eta * SY;
        var ph = me ? clamp(S.strokeT / STROKE_GAP, 0, 1) : (tt * 1.1) % 1;
        // arms
        ctx.strokeStyle = '#e8c9b0'; ctx.lineWidth = 3;
        var reach = Math.sin(ph * Math.PI) * 10;
        var dir = (me ? (S.back ? -1 : 1) : 1);
        ctx.beginPath(); ctx.moveTo(X(x), sy + 3); ctx.lineTo(X(x) + dir * (6 + reach), sy + 2 + Math.cos(ph * Math.PI) * 3); ctx.stroke();
        ctx.fillStyle = '#e8c9b0'; ctx.beginPath(); ctx.arc(X(x), sy - 4, 5.5, 0, 7); ctx.fill();
        ctx.fillStyle = cap; ctx.beginPath(); ctx.arc(X(x), sy - 5, 5.8, Math.PI, 0); ctx.fill();
        if (me && crestOver(x, t)) { ctx.fillStyle = 'rgba(240,246,248,.85)'; ctx.beginPath(); ctx.arc(X(x) + 2, sy - 6, 8, 0, 7); ctx.fill(); }
      } else {
        var gy = x <= 0 ? beachY(x) - (pl.rock ? 10 : 0) : Yd(depthAt(x));
        var hgt = 1.7 * SY * 0.82;
        ctx.fillStyle = '#e8c9b0';
        ctx.fillRect(X(x) - 3, gy - hgt * 0.5, 2.5, hgt * 0.5); ctx.fillRect(X(x) + 0.5, gy - hgt * 0.5, 2.5, hgt * 0.5);
        ctx.fillStyle = me ? '#26324a' : '#3a2a2a';
        ctx.fillRect(X(x) - 4, gy - hgt * 0.85, 8, hgt * 0.4);
        ctx.fillStyle = '#e8c9b0';
        ctx.fillRect(X(x) - 6, gy - hgt * 0.83, 2, hgt * 0.3); ctx.fillRect(X(x) + 4, gy - hgt * 0.83, 2, hgt * 0.3);
        ctx.beginPath(); ctx.arc(X(x), gy - hgt - 1, 5, 0, 7); ctx.fill();
        ctx.fillStyle = cap; ctx.beginPath(); ctx.arc(X(x), gy - hgt - 2, 5.3, Math.PI, 0); ctx.fill();
        // water over the legs
        if (x > 0) {
          var sl = SURF - eta * SY;
          if (sl < gy) { ctx.fillStyle = 'rgba(63,98,114,.55)'; ctx.fillRect(X(x) - 8, sl, 16, gy - sl); }
        }
      }
      if (me) { ctx.fillStyle = '#ffd56a'; ctx.font = '600 10px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center'; ctx.fillText('you', X(x), (swimming ? SURF - eta * SY - 16 : (x <= 0 ? beachY(x) - (pl.rock ? 10 : 0) : Yd(depthAt(x))) - 1.7 * SY * 0.82 - 12)); ctx.textAlign = 'left'; }
    }

    // distance markers along the bottom
    ctx.fillStyle = 'rgba(230,235,240,.55)'; ctx.font = '10px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
    for (var m = 10; m < day.buoy; m += 10) if (m > x0 && m < x1) ctx.fillText(m + ' m', X(m), H - 8);
    ctx.textAlign = 'left';
    ctx.restore();

    if (S && S.running && S.t < day.myStart) {
      ctx.fillStyle = 'rgba(11,15,26,.6)'; ctx.fillRect(W / 2 - 90, 16, 180, 34);
      ctx.fillStyle = '#ffd56a'; ctx.font = '600 15px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
      ctx.fillText('You go in ' + Math.ceil(day.myStart - S.t) + ' s', W / 2, 38); ctx.textAlign = 'left';
    }
  }

  function drawLungs() {
    var W2 = lc.width, H2 = lc.height;
    lx.fillStyle = '#0e141c'; lx.fillRect(0, 0, W2, H2);
    if (!S) return;
    var tr = S.trace, tn = S.t;
    function X(tt) { return W2 - 8 - (tn - tt) / 20 * (W2 - 16); }
    function Y(L) { return H2 - 10 - L * (H2 - 22); }
    tr.forEach(function (p) { if (p.under) { lx.fillStyle = 'rgba(127,180,216,.16)'; lx.fillRect(X(p.t) - 1, 0, 3, H2); } });
    lx.strokeStyle = 'rgba(255,255,255,.08)'; lx.beginPath(); lx.moveTo(0, Y(0.45)); lx.lineTo(W2, Y(0.45)); lx.stroke();
    lx.strokeStyle = '#e8e3d6'; lx.lineWidth = 2; lx.beginPath();
    tr.forEach(function (p, i) { if (i) lx.lineTo(X(p.t), Y(p.L)); else lx.moveTo(X(p.t), Y(p.L)); });
    lx.stroke();
    S.marks.forEach(function (m) {
      if (tn - m.t > 20) return;
      lx.fillStyle = m.k === 'gasp' ? '#e0614a' : '#4aa3ff';
      lx.beginPath(); lx.arc(X(m.t), m.k === 'gasp' ? 12 : 24, 5, 0, 7); lx.fill();
    });
    // air hunger as a bar on the left
    lx.fillStyle = 'rgba(255,255,255,.08)'; lx.fillRect(8, 10, 6, H2 - 20);
    lx.fillStyle = S.U > 0.75 ? '#e0614a' : '#ffb067'; lx.fillRect(8, 10 + (H2 - 20) * (1 - S.U), 6, (H2 - 20) * S.U);
    lx.fillStyle = 'rgba(200,210,220,.6)'; lx.font = '10px ui-monospace,Menlo,monospace';
    lx.fillText(S.x > 0 && !S.out ? (S.inhaling ? 'breathing in' : S.cough > 0 ? 'coughing' : 'breathing out') : 'on land: breathing by yourself', 22, 14);
  }

  function hud() {
    if (!S) return;
    var inW = S.x > 0 && !S.out;
    $('hClock').textContent = fmtT(S.t);
    $('hWhere').textContent = S.rescued ? 'in the boat' : S.out ? 'back at the flag' : S.x <= 0 ? (S.back ? 'on the beach' : 'on the beach') : S.swimming ? (S.back ? Math.round(S.x) + ' m to the flag' : Math.round(day.buoy - S.x) + ' m to the buoy') : 'wading, ' + Math.round(Math.max(0, depthAt(S.x) + swellAt(S.x, S.t)) * 100) + ' cm deep';
    $('hSpeed').textContent = (S.swimming ? S.v : S.v).toFixed(2) + ' m/s';
    var sh = S.shock;
    $('hShock').textContent = !S.inAt ? 'dry' : sh < 0.15 ? 'settled' : sh < 0.45 ? 'sharp' : sh < 0.85 ? 'hard' : 'overwhelming';
    $('hShockBox').className = sh > 0.85 ? 'hot' : sh > 0.45 ? 'lit' : '';
    var rate = inW ? breathRate() : 0;
    $('hRate').textContent = inW ? Math.round(rate) + ' a minute' : 'easy';
    $('hRateBox').className = rate > 26 ? 'hot' : rate > 18 ? 'lit' : '';
    $('hAir').textContent = inW ? Math.round(S.U * 100) + '%' : '\u2014';
    $('hAirBox').className = S.U > 0.75 && inW ? 'hot' : '';
    var str = strengthFrom(S.tm);
    $('hArms').textContent = Math.round(str * 100) + '% \u00b7 ' + S.tm.toFixed(1) + '\u00b0C';
    $('hArmsBox').className = str < 0.4 ? 'hot' : str < 0.75 ? 'cold' : '';
    var under = S.swimming && crestOver(S.x, S.t), soon = false;
    if (S.swimming && !under) for (var k = 0.1; k <= 0.8; k += 0.1) if (crestOver(S.x, S.t + k)) { soon = true; break; }
    $('hFace').textContent = !S.swimming ? 'clear' : under ? 'crest over it' : soon ? 'crest coming' : 'clear';
    $('hFaceBox').className = under ? 'hot' : soon ? 'lit' : '';
    $('hHead').textContent = S.H < 0.3 ? 'clear' : S.H < 0.7 ? 'light' : S.H < 1 ? 'swimming' : 'tingling, clumsy';
    $('hHeadBox').className = S.H >= 0.7 ? 'hot' : S.H >= 0.3 ? 'lit' : '';
  }

  function say(h) { $('msg').innerHTML = h; }
  var flashT = 0;
  function flash(t) { $('msg2').textContent = t; flashT = 3.5; }

  var last = 0, acc = 0, shownGo = false;
  function loop(now) {
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (S && S.running) {
      acc += dt;
      while (acc > 1 / 120 && S.running) { step(1 / 120); acc -= 1 / 120; }
      if (!shownGo && S.t >= day.myStart) { shownGo = true; say('<b>Go.</b> Hold \u2191 to wade in. In the water, hold Space to breathe in and let go to breathe out, slowly.'); }
    } else acc = 0;
    if (S) { S.puff.forEach(function (p) { p.l -= dt * 0.9; }); S.puff = S.puff.filter(function (p) { return p.l > 0; }); }
    if (flashT > 0) { flashT -= dt; if (flashT <= 0) $('msg2').textContent = ''; }
    render(); drawLungs(); hud();
    requestAnimationFrame(loop);
  }

  /* ---------- the plaque ---------- */
  function showDay() {
    var pl = day.place;
    $('pWho').textContent = 'New Year\u2019s Day, ' + day.year + ' \u00b7 ' + pl.where;
    $('pName').textContent = pl.name;
    $('pBlurb').innerHTML = esc(pl.blurb) + ' <b>The buoy is ' + day.buoy + ' m out.</b>';
    var facts = [
      ['The water', day.tw.toFixed(1) + '\u00b0C' + (day.tw < 3 ? ', with ice at the edges' : day.tw < 6 ? ', bitter' : ', cold enough')],
      ['The air', day.air.toFixed(1) + '\u00b0C'],
      [pl.lake ? 'The surface' : 'The swell', day.amp < 0.05 ? 'flat calm' : Math.round(day.amp * 200) + ' cm crest to trough, every ' + day.period.toFixed(1) + ' s'],
      ['The bottom', pl.rock ? 'steps into deep water' : pl.slope > 0.1 ? 'shelving steeply: chest-deep ' + Math.round(SWIM_DEPTH / pl.slope) + ' m out' : 'shelving gently: chest-deep ' + Math.round(SWIM_DEPTH / pl.slope) + ' m out'],
      ['The field', day.field.map(function (r) { return r.name + ' (' + r.start + ' s)'; }).join(', ')],
      ['Your start', day.myStart + ' s, handicap time ' + fmtT(day.myGuess)]
    ];
    $('facts').innerHTML = facts.map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('dayOut').textContent = day.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (offset === 0 ? ' (today)' : '');
  }

  function setDay(off) {
    offset = off;
    buildDay(off);
    camX = START_X + 18;
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('board').innerHTML = '';
    shownGo = false;
    ready();
    showDay();
  }

  /* ---------- input ---------- */
  $('bGo').addEventListener('click', go);
  $('bNext').addEventListener('click', function () {
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict'; $('board').innerHTML = ''; shownGo = false; ready();
  });
  function holdBtn(id, k, onDown) {
    var b = $(id);
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); keys[k] = true; if (onDown) onDown(); b.setPointerCapture && b.setPointerCapture(e.pointerId); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { keys[k] = false; }); });
  }
  holdBtn('bBreath', 'breath');
  holdBtn('bStroke', 'up', stroke);

  function isUp(k) { return k === 'ArrowUp' || k === 'w' || k === 'W'; }
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var k = e.key, live = S && S.running;
    if (isUp(k)) { if (live) e.preventDefault(); keys.up = true; if (!e.repeat) stroke(); }
    else if (k === ' ' || k === 'Spacebar') {
      if (S && !S.running && !S.done) { e.preventDefault(); go(); }
      else if (live) { e.preventDefault(); keys.breath = true; }
    }
  });
  document.addEventListener('keyup', function (e) {
    if (isUp(e.key)) keys.up = false;
    if (e.key === ' ' || e.key === 'Spacebar') keys.breath = false;
  });
  window.addEventListener('blur', function () { keys.up = keys.breath = false; });

  var touches = {};
  function touchKeys() {
    keys.up = keys.breath = false;
    Object.keys(touches).forEach(function (id) { keys[touches[id]] = true; });
  }
  cv.addEventListener('pointerdown', function (e) {
    if (S && !S.running && !S.done) { go(); return; }
    var r = cv.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width;
    touches[e.pointerId] = fx < 0.5 ? 'breath' : 'up';
    if (fx >= 0.5) stroke();
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    touchKeys();
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) { cv.addEventListener(ev, function (e) { delete touches[e.pointerId]; touchKeys(); }); });

  $('btnDayPrev').addEventListener('click', function () { setDay(offset - 1); });
  $('btnDayToday').addEventListener('click', function () { setDay(0); });
  $('btnDayNext').addEventListener('click', function () { setDay(offset + 1); });

  window.__dip = { keys: keys, state: function () { return S; }, day: function () { return day; }, go: go, stroke: stroke, step: function (dt) { step(dt); }, setDay: setDay, under: function () { return S.swimming && crestOver(S.x, S.t + 0.3); } };

  setDay(0);
  requestAnimationFrame(loop);
})();
