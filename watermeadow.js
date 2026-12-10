/* Drift — The Water Meadow
   Christmas to the first week of March in a chalk-valley water meadow. Each week, open or shut the hatches on six
   beds so a thin sheet of moving river water keeps the frost off the grass, without letting it stand and go sour.
   The day’s number picks the valley, the meadow, the river and the whole winter. No dice after that. No dependencies. */
(function () {
  'use strict';

  /* ---------- the day’s number ---------- */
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
    var h = s ^ 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x5ca1ab) >>> 0;
  }
  function pick(R, weights) {
    var tot = 0, k;
    for (k in weights) tot += weights[k];
    var x = R() * tot;
    for (k in weights) { x -= weights[k]; if (x <= 0) return k; }
    return k;
  }
  function $(id) { return document.getElementById(id); }
  function num(x, d) { return x.toFixed(d === undefined ? 1 : d); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  /* ---------- the valleys ---------- */
  var VALLEYS = [
    { county: 'Wiltshire', river: 'the Wylye', names: ['Wylye', 'Stapleford', 'Steeple Langford'] },
    { county: 'Wiltshire', river: 'the Avon', names: ['Britford', 'Downton', 'Charlton'] },
    { county: 'Hampshire', river: 'the Test', names: ['Longstock', 'Houghton', 'Wherwell'] },
    { county: 'Hampshire', river: 'the Itchen', names: ['Twyford', 'Itchen Abbas', 'Easton'] },
    { county: 'Dorset', river: 'the Frome', names: ['Charminster', 'Stratton', 'West Stafford'] },
    { county: 'Dorset', river: 'the Piddle', names: ['Puddletown', 'Tolpuddle', 'Affpuddle'] },
    { county: 'Berkshire', river: 'the Kennet', names: ['Hungerford', 'Kintbury', 'Ramsbury'] }
  ];
  var MEADS = ['Great Mead', 'Lammas Mead', 'Broad Mead', 'Hatch Mead', 'the Long Drowning', 'Withy Bed Mead',
    'Upper Water Meadow', 'Parsonage Mead'];
  var DROWNERS = ['Job Pike', 'Eli Moody', 'Isaac Haskell', 'Thomas Sly', 'Reuben Gulliver', 'Amos Feltham', 'Noah Chalke'];
  var MASTERS = ['Mr Pinckney', 'Mr Fowle', 'Mr Bennett', 'Mr Toomer', 'Mr Rebbeck', 'Mr Sheppard'];
  var SAYINGS = [
    '“Keep the water moving and the grass will keep growing.”',
    '“Water that stands is water that rots.”',
    '“A drowner wants an eye for a level and no fear of wet feet.”',
    '“Better a thin sheet over all than a flood over half.”',
    '“Shut a hatch on a frosty night and you will see black grass in the morning.”',
    '“The first bite is worth half the hay.”'
  ];
  var BEDS = 6, WEEKS = 10, LIMIT = 2.2, EWE_DAYS = 420;
  var WX = {
    hard: { name: 'hard frost', grow: 0.05, offGrow: 0, burn: 0.26, w: 0.5, col: '#cfe3ff' },
    cold: { name: 'cold, frosty nights', grow: 0.16, offGrow: 0.02, burn: 0.07, w: 0.8, col: '#86a9cf' },
    mild: { name: 'mild and grey', grow: 0.3, offGrow: 0.1, burn: 0, w: 1.0, col: '#7fbf8a' },
    warm: { name: 'soft and warm', grow: 0.42, offGrow: 0.16, burn: 0, w: 1.5, col: '#e3c76b' }
  };
  var FLOW = {
    low: { name: 'low and clear', cap: 2, silt: 0.01, lvl: 0.25 },
    fair: { name: 'running well', cap: 4, silt: 0.025, lvl: 0.5 },
    high: { name: 'bank-full', cap: 6, silt: 0.045, lvl: 0.75 },
    flood: { name: 'in flood, brown with silt', cap: 6, silt: 0.08, lvl: 1 }
  };
  var WINTERS = {
    open: { name: 'an open, wet winter', wx: { hard: 1, cold: 3, mild: 5, warm: 2 }, fl: { low: 1, fair: 3, high: 3, flood: 2 } },
    hard: { name: 'a hard winter', wx: { hard: 5, cold: 4, mild: 2, warm: 1 }, fl: { low: 3, fair: 4, high: 1, flood: 1 } },
    mixed: { name: 'a mixed winter', wx: { hard: 3, cold: 3, mild: 3, warm: 2 }, fl: { low: 2, fair: 4, high: 2, flood: 1 } }
  };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(d) { return d.getDate() + ' ' + MON[d.getMonth()]; }

  function makeMeadow(seed) {
    var R = rng(seed);
    var v = VALLEYS[Math.floor(R() * VALLEYS.length)];
    var F = {
      valley: v,
      place: v.names[Math.floor(R() * v.names.length)],
      mead: MEADS[Math.floor(R() * MEADS.length)],
      drowner: DROWNERS[Math.floor(R() * DROWNERS.length)],
      master: MASTERS[Math.floor(R() * MASTERS.length)],
      saying: SAYINGS[Math.floor(R() * SAYINGS.length)],
      year: 1770 + Math.floor(R() * 110),
      winter: pick(R, { open: 3, hard: 2, mixed: 3 }),
      acres: 6 + Math.floor(R() * 7),
      ewes: 20 * (10 + Math.floor(R() * 16)),
      beds: [], weeks: []
    };
    var tot = 0, i;
    for (i = 0; i < BEDS; i++) {
      var a = 0.75 + 0.5 * R();
      tot += a;
      F.beds.push({ a: a, g0: 0.45 + 0.3 * R(), e0: 0.6 + 0.4 * R() });
    }
    for (i = 0; i < BEDS; i++) F.beds[i].a = F.beds[i].a / tot * F.acres;
    var d = new Date(F.year, 11, 27, 12);
    while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
    for (i = 0; i < WEEKS; i++) {
      var w = pick(R, WINTERS[F.winter].wx);
      if (i >= 7 && w === 'hard' && R() < 0.6) w = 'cold';
      var f = pick(R, WINTERS[F.winter].fl);
      if (w === 'hard' && f === 'flood') f = 'high';
      F.weeks.push({ w: w, f: f, date: new Date(d.getTime()) });
      d.setDate(d.getDate() + 7);
    }
    return F;
  }

  function fresh(F) {
    return { wk: 0, hist: [], beds: F.beds.map(function (b) {
      return { g: b.g0, e: b.e0, silt: 0, sour: 0, on: false, run: 0, dry: 2, burnt: 0, c: 0 };
    }) };
  }
  function noPlan() { var p = []; for (var i = 0; i < BEDS; i++) p.push(false); return p; }

  /* ---------- one week ---------- */
  function step(st, F, plan, dig) {
    var wk = F.weeks[st.wk], W = WX[wk.w], FL = FLOW[wk.f];
    var nOn = 0, i;
    for (i = 0; i < BEDS; i++) if (plan[i]) nOn++;
    var share = nOn ? Math.min(1, FL.cap / nOn) : 0;
    if (dig) share *= 0.85;
    var res = { nOn: nOn, share: share, dug: 0, burnt: [], sour: [], gain: 0 };
    for (i = 0; i < BEDS; i++) {
      var b = st.beds[i], g0 = b.g;
      b.burnt = 0;
      if (dig && !plan[i] && b.e < 0.98) { b.e = 1; res.dug++; }
      if (plan[i]) {
        var c = share * b.e;
        b.c = c;
        b.run = (b.on ? b.run : 0) + W.w;
        b.dry = 0;
        b.silt = Math.min(0.6, b.silt + FL.silt * c);
        if (b.run > LIMIT) { b.sour = Math.min(0.9, b.sour + 0.2 * (b.run - LIMIT)); res.sour.push(i); }
        var loss = c < 0.75 ? W.burn * (0.75 - c) / 0.75 : 0;
        if (loss > 0.02) { b.burnt = loss; res.burnt.push(i); }
        b.g += W.grow * (0.25 + 0.75 * c) * (1 + b.silt) * (1 - b.sour) - loss;
        b.e = Math.max(0.35, b.e - 0.08 - (wk.f === 'flood' ? 0.07 : 0));
      } else {
        var burn = W.burn * (b.dry < 1 ? 1 : 0.45);
        if (burn > 0.02) { b.burnt = burn; res.burnt.push(i); }
        b.g += W.offGrow * (1 - b.sour) - burn;
        b.sour = Math.max(0, b.sour - 0.3);
        b.run = 0;
        b.dry++;
        b.c = 0;
      }
      b.on = !!plan[i];
      b.g = Math.max(0.15, b.g);
      res.gain += (b.g - g0) * F.beds[i].a;
    }
    st.hist.push({ w: wk.w, f: wk.f, n: nOn, dig: !!dig });
    st.wk++;
    return res;
  }

  function feed(st, F) {
    var t = 0;
    for (var i = 0; i < BEDS; i++) t += F.beds[i].a * Math.max(0, st.beds[i].g - 0.5);
    return t * EWE_DAYS;
  }

  /* the old drowner: a fortnight on in the cold, less once it is mild, a dry week between, never shut in a frost */
  function oldHand(st, F) {
    var wk = F.weeks[st.wk], W = WX[wk.w], cap = FLOW[wk.f].cap;
    var want = [];
    st.beds.forEach(function (b, i) {
      var ok = wk.w === 'hard' ? (b.on || b.dry >= 1) : b.on ? b.run + W.w <= LIMIT : b.dry >= 1;
      if (ok) want.push({ i: i, b: b });
    });
    want.sort(function (x, y) { return (y.b.on - x.b.on) || (x.b.g - y.b.g); });
    var plan = noPlan();
    for (var k = 0; k < Math.min(cap, want.length); k++) plan[want[k].i] = true;
    var dig = st.beds.some(function (b, i) { return !plan[i] && b.e < 0.75; });
    return { plan: plan, dig: dig };
  }
  function never() { return { plan: noPlan(), dig: false }; }
  function simulate(F, policy) {
    var s = fresh(F);
    while (s.wk < WEEKS) { var p = policy(s, F); step(s, F, p.plan, p.dig); }
    return s;
  }

  /* ---------- the page ---------- */
  var offset = 0, F, S, plan, OLD, NEVER, hover = -1;
  var cv = $('mead'), ctx = cv.getContext('2d');
  var CW = cv.width, BX0 = 64, BX1 = 556, BY0 = 58, BH = 42, BG = 3, CY0 = 346;

  function newGame() {
    var d = dateFor(offset);
    F = makeMeadow(seedFor(d));
    OLD = simulate(F, oldHand);
    NEVER = simulate(F, never);
    $('dayOut').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
      (offset === 0 ? ' · today' : '');
    $('rWho').textContent = F.valley.county + ' · ' + F.valley.river + ' · ' + F.year + '–' + (F.year + 1);
    $('rName').textContent = F.mead + ', ' + F.place;
    $('rBlurb').innerHTML = '<b>' + F.acres + ' acres</b> in six beds below the head hatch on ' + F.valley.river +
      ', drowned for ' + F.master + ' by <b>' + F.drowner + '</b>. There are <b>' + F.ewes + ' ewes</b> due to lamb on the ' +
      'downs, the hay will be short by March, and the meadow is the only green they will see until April. What kind of ' +
      'winter it is going to be, nobody can say.';
    $('rBook').textContent = F.saying + ' — ' + F.drowner;
    restart();
  }
  function restart() {
    S = fresh(F);
    plan = noPlan();
    $('msg').innerHTML = '';
    $('verdict').innerHTML = '';
    $('verdict').className = 'verdict';
    $('reveal').style.display = 'none';
    $('bAgain').style.display = 'none';
    buildHatches();
    render();
  }

  function buildHatches() {
    var box = $('hatches');
    box.innerHTML = '';
    for (var i = 0; i < BEDS; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ghost hatch';
      b.id = 'h' + i;
      b.setAttribute('data-i', i);
      b.addEventListener('click', function () { toggle(+this.getAttribute('data-i')); });
      box.appendChild(b);
    }
  }
  function toggle(i) {
    if (S.wk >= WEEKS) return;
    plan[i] = !plan[i];
    render();
  }

  function advice() {
    var wk = F.weeks[S.wk], W = WX[wk.w], cap = FLOW[wk.f].cap, out = [], n = 0, i;
    for (i = 0; i < BEDS; i++) if (plan[i]) n++;
    if (n > cap) out.push('Too many hatches for the river this week: each open bed would get about <i>' +
      Math.round(cap / n * 100) + '%</i> of a proper sheet.');
    for (i = 0; i < BEDS; i++) {
      var b = S.beds[i], nm = '<b>Bed ' + (i + 1) + '</b>';
      if (plan[i] && b.on && b.run + W.w > LIMIT) out.push(nm + ' has had the water ' + num(b.run, 1) + ' weeks’ worth; another week ' +
        (W.w >= 1 ? 'in this weather' : '') + ' risks scum.');
      else if (plan[i] && b.sour > 0.05) out.push(nm + ' is still <i>sour</i> and wants drying first.');
      if (!plan[i] && b.burnt === 0 && W.burn > 0 && b.on) out.push(nm + ' is under water now; shut it in ' + W.name + ' and the wet grass will burn.');
      if (b.e < 0.7) out.push(nm + '’s carrier is <i>choked</i> (' + Math.round(b.e * 100) + '% clear).');
    }
    if (!out.length) out.push('Nothing pressing. Set the hatches and let the week run.');
    return out.join(' ');
  }

  function render() {
    var over = S.wk >= WEEKS, i;
    if (!over) {
      var wk = F.weeks[S.wk], W = WX[wk.w], FL = FLOW[wk.f], n = 0, dryDig = 0;
      for (i = 0; i < BEDS; i++) { if (plan[i]) n++; else if (S.beds[i].e < 0.98) dryDig++; }
      $('hWhen').textContent = 'Week ' + (S.wk + 1) + ' of ' + WEEKS + ' · ' + fmtDate(wk.date);
      $('hSky').textContent = W.name;
      $('hSkyBox').className = wk.w === 'hard' ? 'alarm' : '';
      $('hRiver').textContent = FL.name + ' · room for ' + FL.cap;
      $('hWater').textContent = n + ' of 6 beds open';
      $('hWaterBox').className = n > FL.cap ? 'alarm' : '';
      $('plan').innerHTML = advice();
      $('bRun').innerHTML = 'Let the week run<small>' + (n ? n + ' hatch' + (n > 1 ? 'es' : '') + ' open' : 'every hatch shut') + '</small>';
      $('bDig').innerHTML = 'Let it run, and dig out the dry carriers<small>' +
        (dryDig ? dryDig + ' to clear; the water gets less watching this week' : 'no dry carrier needs it') + '</small>';
      $('bDig').disabled = !dryDig;
      $('bRun').disabled = false;
    } else {
      $('hWhen').textContent = 'First bite · ' + fmtDate(new Date(F.weeks[WEEKS - 1].date.getTime() + 7 * 864e5));
      $('hSky').textContent = '—';
      $('hSkyBox').className = '';
      $('hRiver').textContent = '—';
      $('hWater').textContent = 'hatches drawn';
      $('hWaterBox').className = '';
      $('plan').innerHTML = 'The ewes and lambs go down to the meadow.';
      $('bRun').disabled = true;
      $('bDig').disabled = true;
    }
    for (i = 0; i < BEDS; i++) {
      var hb = $('h' + i), bd = S.beds[i];
      hb.setAttribute('aria-pressed', plan[i] ? 'true' : 'false');
      hb.disabled = over;
      hb.innerHTML = 'Bed ' + (i + 1) + (plan[i] ? ' · open' : ' · shut') + '<small>' + num(F.beds[i].a, 1) + ' ac · ' + num(bd.g, 1) + ' in' +
        (bd.sour > 0.05 ? ' · sour' : '') + '</small>';
    }
    draw();
  }

  function go(dig) {
    if (S.wk >= WEEKS) return;
    var wk = F.weeks[S.wk], W = WX[wk.w], FL = FLOW[wk.f];
    var r = step(S, F, plan, dig);
    var names = function (a) { return a.map(function (i) { return i + 1; }).join(', '); };
    var t = '<b>Week ' + S.wk + ', ' + fmtDate(wk.date) + ':</b> ' + W.name + ', the river ' + FL.name + '. ';
    t += r.nOn ? 'Floated ' + r.nOn + ' bed' + (r.nOn > 1 ? 's' : '') + (r.share < 0.95 ? ' on a thin share of water' : '') : 'Every hatch shut';
    t += r.dug ? ', and dug out ' + r.dug + ' carrier' + (r.dug > 1 ? 's' : '') + '. ' : '. ';
    if (r.burnt.length) t += 'Frost burnt the grass on bed' + (r.burnt.length > 1 ? 's ' : ' ') + names(r.burnt) + '. ';
    if (r.sour.length) t += 'White scum on bed' + (r.sour.length > 1 ? 's ' : ' ') + names(r.sour) + ': the water stood too long. ';
    t += 'The meadow ' + (r.gain >= 0 ? 'gained ' : 'lost ') + num(Math.abs(r.gain), 1) + ' acre-inches of grass.';
    $('msg').innerHTML = t;
    plan = S.beds.map(function (b) { return b.on; });
    if (S.wk >= WEEKS) finish();
    render();
  }

  function finish() {
    var you = feed(S, F), old = feed(OLD, F), nev = feed(NEVER, F);
    var good = you >= old * 0.97;
    var v = $('verdict');
    v.className = 'verdict ' + (good ? 'good' : 'warn');
    var cmp = you >= old * 1.03 ? 'That beats the old drowner’s rules on the same winter by <b>' + Math.round(you - old) + ' ewe-days</b>.' :
      good ? 'That is as good as the old drowner’s rules on the same winter.' :
      'The old drowner’s rules, on the same river and the same weather, would have given <b>' + Math.round(old - you) + ' ewe-days</b> more.';
    v.innerHTML = '<p><b>The first week of March.</b> ' + F.mead + ' carries about <b>' + Math.round(you) + ' ewe-days</b> of first bite: ' +
      num(you / F.ewes, 1) + ' days for ' + F.ewes + ' ewes and their lambs, weeks before anything else on the farm is green.</p><p>' + cmp + '</p>';
    var hard = 0, flood = 0;
    F.weeks.forEach(function (w) { if (w.w === 'hard') hard++; if (w.f === 'flood') flood++; });
    var row = function (name, x, cls) {
      return '<tr' + (cls ? ' class=' + cls : '') + '><td>' + name + '</td><td class=n>' + Math.round(x) + '</td><td class=n>' + num(x / F.ewes, 1) + '</td></tr>';
    };
    var beds = '';
    for (var i = 0; i < BEDS; i++) {
      var b = S.beds[i];
      beds += '<tr><td>Bed ' + (i + 1) + '</td><td class=n>' + num(F.beds[i].a, 1) + '</td><td class=n>' + num(b.g, 1) + ' in</td><td class=n>' +
        num(OLD.beds[i].g, 1) + ' in</td><td class=n>' + (b.sour > 0.05 ? 'sour' : b.silt > 0.15 ? 'silted' : '—') + '</td></tr>';
    }
    var rv = $('reveal');
    rv.style.display = '';
    rv.innerHTML = '<h5>The same winter, three ways</h5><table class=card><tr><th>Who</th><th style=text-align:right>Ewe-days</th>' +
      '<th style=text-align:right>Days for the flock</th></tr>' + row('You', you, 'tot') +
      row('The old drowner’s rules', old) + row('Never drowned at all', nev) + '</table>' +
      '<p>The old drowner’s rules: a dry week between floods, the water off before it has stood about a fortnight of cold ' +
      'weather (sooner once it is mild), never shut a bed in a hard frost, open no more beds than the river will cover, and ' +
      'dig out any choked carrier while its bed is dry.</p>' +
      '<h5 style=margin-top:16px>Bed by bed</h5><table class=card><tr><th>Bed</th><th style=text-align:right>Acres</th>' +
      '<th style=text-align:right>Your grass</th><th style=text-align:right>Old drowner</th><th style=text-align:right>State</th></tr>' +
      beds + '</table><p>It was ' + WINTERS[F.winter].name + ': ' + hard + ' week' + (hard === 1 ? '' : 's') + ' of hard frost and ' +
      flood + ' of the river in flood.</p>';
    $('bAgain').style.display = '';
  }

  /* ---------- drawing ---------- */
  function mix(a, b, t) {
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' +
      Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }
  function hash(i, k) { var h = Math.imul(i * 7919 + k * 104729 + 13, 2654435761) >>> 0; return (h % 10000) / 10000; }

  function draw() {
    ctx.clearRect(0, 0, CW, cv.height);
    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(0, 0, CW, cv.height);
    var cur = S.wk < WEEKS ? F.weeks[S.wk] : F.weeks[WEEKS - 1];
    var lvl = FLOW[cur.f].lvl, i, k;
    /* the river */
    ctx.fillStyle = mix([28, 52, 84], cur.f === 'flood' ? [92, 80, 52] : [52, 112, 170], lvl);
    ctx.fillRect(0, 8, CW, 36);
    ctx.strokeStyle = 'rgba(200,230,255,' + (0.15 + 0.3 * lvl) + ')';
    ctx.lineWidth = 1;
    for (k = 0; k < 14; k++) {
      var rx = (k * 53 + S.wk * 17) % CW, ry = 14 + (k * 7) % 26;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 22, ry); ctx.stroke();
    }
    ctx.fillStyle = '#9fb0c4';
    ctx.font = '600 11px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(F.valley.river.replace('the ', '').toUpperCase() + ' · ' + FLOW[cur.f].name, CW - 10, 30);
    /* main carrier and head hatch */
    var anyOn = plan.some(function (p) { return p; });
    ctx.fillStyle = anyOn ? '#3f7fc0' : '#2a3a4c';
    ctx.fillRect(38, 44, 12, BY0 + BEDS * (BH + BG) - 44);
    ctx.fillStyle = '#8a8070';
    ctx.fillRect(32, 40, 24, 6);
    if (anyOn) { ctx.fillStyle = '#7fc4ff'; ctx.fillRect(40, 40, 8, 6); }
    /* beds */
    for (i = 0; i < BEDS; i++) {
      var b = S.beds[i], y = BY0 + i * (BH + BG), t = clamp((b.g - 0.2) / 2.6, 0, 1);
      ctx.fillStyle = mix([84, 80, 50], [112, 204, 92], t);
      ctx.fillRect(BX0, y, BX1 - BX0, BH);
      if (b.on) {
        ctx.fillStyle = 'rgba(110,180,255,' + (0.12 + 0.3 * b.c) + ')';
        ctx.fillRect(BX0, y, BX1 - BX0, BH);
        ctx.strokeStyle = 'rgba(220,240,255,' + (0.15 + 0.3 * b.c) + ')';
        for (k = 0; k < 9; k++) {
          var sx = BX0 + 20 + hash(i, k) * (BX1 - BX0 - 60), sy = y + 6 + hash(k, i) * (BH - 12);
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 26, sy + 3); ctx.stroke();
        }
      }
      var nd = Math.round(b.sour * 70);
      ctx.fillStyle = 'rgba(240,240,230,.85)';
      for (k = 0; k < nd; k++) ctx.fillRect(BX0 + 6 + hash(i + 20, k) * (BX1 - BX0 - 12), y + 3 + hash(k, i + 20) * (BH - 6), 3, 2);
      nd = Math.round(b.burnt * 160);
      ctx.fillStyle = 'rgba(10,10,10,.8)';
      for (k = 0; k < nd; k++) ctx.fillRect(BX0 + 6 + hash(i + 40, k) * (BX1 - BX0 - 12), y + 3 + hash(k, i + 40) * (BH - 6), 3, 3);
      /* carrier on the ridge */
      ctx.strokeStyle = mix([110, 90, 58], [70, 140, 210], clamp((b.e - 0.35) / 0.65, 0, 1));
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(BX0, y + BH / 2); ctx.lineTo(BX1 - 10, y + BH / 2); ctx.stroke();
      /* drain */
      ctx.strokeStyle = '#1c2836';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(BX0, y + BH + 1); ctx.lineTo(BX1, y + BH + 1); ctx.stroke();
      /* the bed’s hatch: what you have set for this week */
      ctx.fillStyle = plan[i] ? '#7fc4ff' : '#6a6458';
      ctx.fillRect(50, y + BH / 2 - 5, 14, 10);
      if (!plan[i]) { ctx.fillStyle = '#c9c2b4'; ctx.fillRect(55, y + BH / 2 - 7, 4, 14); }
      if (i === hover) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.strokeRect(BX0 + 0.5, y + 0.5, BX1 - BX0 - 1, BH - 1); }
      ctx.fillStyle = '#c9d2dd';
      ctx.textAlign = 'left';
      ctx.font = '600 11px ui-monospace, Menlo, monospace';
      ctx.fillText('Bed ' + (i + 1), BX1 + 10, y + 18);
      ctx.fillStyle = '#8b97a6';
      ctx.fillText(num(b.g, 1) + ' in', BX1 + 10, y + 33);
    }
    /* calendar */
    var cw = 60, x0 = 20;
    ctx.font = '600 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    for (i = 0; i < WEEKS; i++) {
      var wk = F.weeks[i], cx = x0 + i * cw, seen = i <= S.wk && S.wk <= WEEKS;
      if (i < S.wk || i === S.wk) {
        ctx.fillStyle = WX[wk.w].col;
        ctx.fillRect(cx + 3, CY0, cw - 6, 20);
        ctx.fillStyle = '#0b0f16';
        ctx.fillText(fmtDate(wk.date), cx + cw / 2, CY0 + 14);
        var bh = FLOW[wk.f].lvl * 26;
        ctx.fillStyle = wk.f === 'flood' ? '#8a7650' : '#3f7fc0';
        ctx.fillRect(cx + 12, CY0 + 52 - bh, cw - 24, bh);
      } else {
        ctx.fillStyle = '#1a2230';
        ctx.fillRect(cx + 3, CY0, cw - 6, 20);
        ctx.fillStyle = '#56627a';
        ctx.fillText(fmtDate(wk.date), cx + cw / 2, CY0 + 14);
      }
      if (i === S.wk) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.strokeRect(cx + 2.5, CY0 - 1.5, cw - 5, 56); }
      if (i < S.wk) {
        var h = S.hist[i];
        ctx.fillStyle = '#c9d2dd';
        ctx.fillText(h.n + ' on' + (h.dig ? ' · dug' : ''), cx + cw / 2, CY0 + 72);
      }
    }
    ctx.textAlign = 'left';
    void seen;
  }

  function bedAt(ev) {
    var r = cv.getBoundingClientRect();
    var y = (ev.clientY - r.top) * cv.height / r.height, x = (ev.clientX - r.left) * CW / r.width;
    if (x < 30 || x > CW) return -1;
    for (var i = 0; i < BEDS; i++) {
      var y0 = BY0 + i * (BH + BG);
      if (y >= y0 && y < y0 + BH + BG) return i;
    }
    return -1;
  }
  function describe(i) {
    if (i < 0) return 'Click a bed to open or shut its hatch for this week.';
    var b = S.beds[i];
    return 'Bed ' + (i + 1) + ' · ' + num(F.beds[i].a, 1) + ' ac · grass ' + num(b.g, 1) + ' in · carrier ' + Math.round(b.e * 100) + '% clear · ' +
      (b.on ? 'water on, ' + num(b.run, 1) + ' weeks’ worth' : 'dry ' + b.dry + ' wk') + (b.silt > 0.02 ? ' · silt +' + Math.round(b.silt * 100) + '%' : '') +
      (b.sour > 0.05 ? ' · SOUR' : '');
  }
  cv.addEventListener('mousemove', function (ev) {
    var i = bedAt(ev);
    if (i !== hover) { hover = i; draw(); }
    $('cellOut').textContent = describe(i);
  });
  cv.addEventListener('mouseleave', function () { hover = -1; draw(); $('cellOut').textContent = describe(-1); });
  cv.addEventListener('click', function (ev) {
    var i = bedAt(ev);
    if (i >= 0) { toggle(i); $('cellOut').textContent = describe(i); }
  });

  $('bRun').addEventListener('click', function () { go(false); });
  $('bDig').addEventListener('click', function () { go(true); });
  $('bAgain').addEventListener('click', restart);
  $('btnDayPrev').addEventListener('click', function () { offset--; newGame(); });
  $('btnDayNext').addEventListener('click', function () { offset++; newGame(); });
  $('btnDayToday').addEventListener('click', function () { offset = 0; newGame(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var k = ev.key;
    if (k >= '1' && k <= '6') { toggle(+k - 1); ev.preventDefault(); }
    else if (k === 'Enter' && tag !== 'BUTTON' && tag !== 'A') { go(false); ev.preventDefault(); }
    else if ((k === 'd' || k === 'D') && !$('bDig').disabled) { go(true); ev.preventDefault(); }
  });

  newGame();
  $('cellOut').textContent = describe(-1);
})();
