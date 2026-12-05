/* Drift — The Seed Field
   Eight weeks of spring sowing from Lady Day, on fields that dry at their own pace.
   The day's number picks the parish, the fields, the spring and the market. No dependencies. */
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
    var h = s ^ 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x5eed) >>> 0;
  }

  /* ---------- the country ---------- */
  var PARISHES = [
    { name: 'Burwell', county: 'Cambridgeshire' },
    { name: 'Wymondham', county: 'Norfolk' },
    { name: 'Blewbury', county: 'Berkshire' },
    { name: 'Long Melford', county: 'Suffolk' },
    { name: 'Aldbourne', county: 'Wiltshire' },
    { name: 'Hunmanby', county: 'the East Riding' },
    { name: 'Heckington', county: 'Lincolnshire' },
    { name: 'Thaxted', county: 'Essex' },
    { name: 'Cholsey', county: 'Berkshire' },
    { name: 'Great Tew', county: 'Oxfordshire' },
    { name: 'Docking', county: 'Norfolk' },
    { name: 'Wing', county: 'Buckinghamshire' }
  ];
  var FIELD_NAMES = ['Church Piece', 'Long Furlong', 'Windmill Field', 'Bottom Close', 'Hill Ground', 'The Pightle',
    'Gallows Hill', 'Thirty Acres', 'Broad Shot', 'Clay Pits', 'Hollow Field', 'Starve Acre', 'Mill Furlong', 'Upper Breck'];
  var SOILS = {
    clay:  { name: 'heavy clay', hold: 1.1,  dry: 0.55, cap: 1.0, wet0: 0.12,  col: [96, 74, 54],  base: { barley: 30, oats: 44 } },
    loam:  { name: 'loam',       hold: 1.0,  dry: 0.8,  cap: 0.6, wet0: 0.02,  col: [104, 80, 56], base: { barley: 36, oats: 46 } },
    chalk: { name: 'thin chalk', hold: 0.85, dry: 1.0,  cap: 0.5, wet0: -0.08, col: [140, 126, 104], base: { barley: 31, oats: 38 } },
    sand:  { name: 'light sand', hold: 0.8,  dry: 1.35, cap: 0.2, wet0: -0.16, col: [150, 118, 78], base: { barley: 26, oats: 36 } }
  };
  var SOIL_KEYS = ['clay', 'loam', 'chalk', 'sand'];
  var SPRINGS = [
    { name: 'a kind spring', rain: 0.36, t0: 41, frost: 0, line: 'Showers and sun in turn, and the ground drying steadily.' },
    { name: 'a wet spring', rain: 0.6, t0: 41, frost: 0, line: 'Rain on rain: the clay will not carry a horse for weeks.' },
    { name: 'a dry spring', rain: 0.2, t0: 42, frost: 0.5, line: 'East winds and no rain to speak of: the light land blows.' },
    { name: 'a late, cold spring', rain: 0.4, t0: 37.5, frost: 1.5, line: 'Frosts into May, and the soil slow to warm.' }
  ];
  var WEEKS = 8, LOOK = 13, BOY = 2, DRILL_HIRE = 2.5;
  var SEED_RATE = { broadcast: { barley: 4, oats: 5 }, drill: { barley: 2.5, oats: 3.5 } };
  var ROOKS = { broadcast: 0.08, drill: 0.025 };
  var TIMING = {
    barley: [0.96, 1, 1, 0.98, 0.93, 0.87, 0.8, 0.72],
    oats:   [1, 1, 0.97, 0.93, 0.88, 0.82, 0.76, 0.7]
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];

  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function weekDate(i) {
    var d = new Date(2001, 2, 25 + i * 7);
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function money(s) {
    var neg = s < 0;
    s = Math.round(Math.abs(s));
    return (neg ? '−' : '') + '£' + Math.floor(s / 20) + ' ' + (s % 20) + 's';
  }
  function wetWord(w) {
    if (w > 0.8) return 'waterlogged';
    if (w > 0.62) return 'sticky';
    if (w < 0.25) return 'dry, cloddy';
    if (w >= 0.35 && w <= 0.55) return 'in good heart';
    return 'fit';
  }
  function rainWord(r) {
    if (r > 0.7) return 'very wet';
    if (r > 0.5) return 'wet';
    if (r > 0.3) return 'showery';
    if (r > 0.15) return 'mostly dry';
    return 'dry';
  }

  /* ---------- a spring from a number ---------- */
  function makeFarm(seed) {
    var R = rng(seed);
    var F = {};
    F.parish = PARISHES[Math.floor(R() * PARISHES.length)];
    F.year = 1820 + Math.floor(R() * 50);
    F.spring = SPRINGS[Math.floor(R() * SPRINGS.length)];
    var n = R() < 0.35 ? 3 : 4;
    var names = FIELD_NAMES.slice();
    F.fields = [];
    var cropsLeft = ['barley', 'oats'];
    for (var i = 0; i < n; i++) {
      var nm = names.splice(Math.floor(R() * names.length), 1)[0];
      var sk = SOIL_KEYS[Math.floor(R() * SOIL_KEYS.length)];
      var crop = cropsLeft.length ? cropsLeft.splice(Math.floor(R() * cropsLeft.length), 1)[0] : (R() < 0.6 ? 'barley' : 'oats');
      F.fields.push({ name: nm, soil: sk, crop: crop, acres: 7 + Math.floor(R() * 13), spk: Math.floor(R() * 1e9) });
    }
    /* weather, a few weeks past the end so late sowings can be judged */
    var sp = F.spring;
    F.rain = []; F.temp = []; F.frost = []; F.wind = [];
    var prev = sp.rain;
    for (var k = 0; k < LOOK; k++) {
      var r = clamp(sp.rain + (R() - 0.5) * 0.62 + 0.35 * (prev - sp.rain), 0, 1);
      prev = r;
      var wd = R();
      var T = sp.t0 + k * 1.8 + (R() - 0.5) * 3.2 - (r - 0.4) * 1.5;
      var fr = clamp(Math.round((45 - T) / 2 + sp.frost + (R() - 0.5) * 2), 0, 6);
      F.rain.push(r); F.wind.push(wd); F.temp.push(Math.round(T * 10) / 10); F.frost.push(fr);
    }
    /* the soil of each field, week by week: wet[f][k] is its state at the start of week k */
    F.wet = F.fields.map(function (fd) {
      var s = SOILS[fd.soil];
      var w = clamp(0.7 + (sp.rain - 0.36) * 0.4 + s.wet0 + R() * 0.1, 0.3, 0.95);
      var arr = [w];
      for (var k = 0; k < LOOK; k++) {
        w = clamp(w + F.rain[k] * 0.42 * s.hold - (0.1 + 0.08 * F.wind[k] + 0.006 * Math.max(0, F.temp[k] - 40)) * s.dry, 0.05, 1);
        arr.push(w);
      }
      return arr;
    });
    /* the drill man's round */
    F.drill = [];
    var noDrill = R() < (F.year < 1840 ? 0.4 : 0.15);
    var d0 = Math.floor(R() * 5), dl = 2 + Math.floor(R() * 2);
    for (var j = 0; j < WEEKS; j++) F.drill.push(!noDrill && j >= d0 && j < d0 + dl);
    F.price = { barley: 28 + Math.round(R() * 14), oats: 18 + Math.round(R() * 10) };
    /* the old man's word on next week's weather: mostly right */
    F.word = [];
    for (var q = 0; q < WEEKS; q++) {
      var truth = F.rain[q];
      var guess = R() < 0.75 ? truth : clamp(truth + (R() < 0.5 ? -1 : 1) * (0.25 + R() * 0.25), 0, 1);
      F.word.push(guess);
    }
    return F;
  }

  /* ---------- what a field gives, sown in week s ---------- */
  function germ(F, f, s) {
    var fd = F.fields[f], so = SOILS[fd.soil];
    var w = F.wet[f][s], g = 1, why = [];
    if (w > 0.62) { var p = Math.max(0.35, 1 - (w - 0.62) * 1.6); g *= p; why.push('sown into mud (' + Math.round((1 - p) * 100) + '% lost)'); }
    if (w < 0.25) {
      var rn = F.rain[s] + F.rain[s + 1];
      var p2 = 1 - (0.25 - w) * 2.2 * Math.max(0, 1 - rn);
      g *= p2;
      if (p2 < 0.97) why.push('lay in dry ground waiting for rain (' + Math.round((1 - p2) * 100) + '%)');
    }
    var cp = 1 - Math.max(0, F.rain[s] - 0.35) * 0.45 * so.cap;
    g *= cp;
    if (cp < 0.97) why.push('rain capped the surface (' + Math.round((1 - cp) * 100) + '%)');
    var T = F.temp[s];
    if (T < 43) { var p3 = 1 - (43 - T) * 0.035; g *= p3; why.push('cold soil, slow to come (' + Math.round((1 - p3) * 100) + '%)'); }
    var fl = 1;
    for (var k = s + 2; k <= s + 4 && k < LOOK; k++) fl *= 1 - F.frost[k] * (fd.crop === 'barley' ? 0.018 : 0.009);
    g *= fl;
    if (fl < 0.97) why.push('frost on the young ' + fd.crop + ' (' + Math.round((1 - fl) * 100) + '%)');
    return { g: g, why: why };
  }
  function fieldResult(F, f, s, method, boy) {
    var fd = F.fields[f], so = SOILS[fd.soil];
    var ge = germ(F, f, s);
    var tm = TIMING[fd.crop][s];
    var rk = ROOKS[method] * ((boy[s] ? 0.35 : 1) + (boy[s + 1] ? 0.35 : 1)) / 2;
    var bus = so.base[fd.crop] * fd.acres * ge.g * tm * (1 - rk) * (method === 'drill' ? 1.04 : 1);
    var price = F.price[fd.crop];
    var value = bus / 8 * price;
    var seed = fd.acres * SEED_RATE[method][fd.crop] / 8 * price * 1.1;
    var hire = method === 'drill' ? fd.acres * DRILL_HIRE : 0;
    return { bus: bus, value: value, seed: seed, hire: hire, net: value - seed - hire, g: ge.g, why: ge.why, timing: tm, rooks: rk };
  }
  function totalOf(F, plan) {
    /* plan: { week: [s or -1], method: [..], boy: [bool x WEEKS+1] } */
    var t = { bus: 0, value: 0, seed: 0, hire: 0, boy: 0, net: 0, per: [] };
    for (var f = 0; f < F.fields.length; f++) {
      if (plan.week[f] < 0) { t.per.push(null); continue; }
      var r = fieldResult(F, f, plan.week[f], plan.method[f], plan.boy);
      t.per.push(r);
      t.bus += r.bus; t.value += r.value; t.seed += r.seed; t.hire += r.hire;
    }
    for (var k = 0; k < WEEKS; k++) if (plan.boy[k]) t.boy += BOY;
    t.net = t.value - t.seed - t.hire - t.boy;
    return t;
  }
  function bestBoy(F, week, method) {
    var boy = [];
    for (var k = 0; k <= WEEKS; k++) boy.push(false);
    for (var k2 = 0; k2 < WEEKS; k2++) {
      var gain = 0;
      for (var f = 0; f < F.fields.length; f++) {
        var s = week[f];
        if (s === k2 || s === k2 - 1) {
          var r = fieldResult(F, f, s, method[f], boy);
          gain += r.value / (1 - r.rooks) * ROOKS[method[f]] * 0.65 / 2;
        }
      }
      if (gain > BOY) boy[k2] = true;
    }
    return boy;
  }

  /* ---------- three other farmers on the same spring ---------- */
  function planCalendar(F) {
    var week = [], method = [], boy = [];
    for (var f = 0; f < F.fields.length; f++) { week.push(f); method.push('broadcast'); }
    for (var k = 0; k <= WEEKS; k++) boy.push(false);
    return { week: week, method: method, boy: boy };
  }
  function planSoil(F) {
    var n = F.fields.length, week = [], method = [];
    for (var f = 0; f < n; f++) { week.push(-1); method.push('broadcast'); }
    var left = n;
    for (var k = 0; k < WEEKS && left > 0; k++) {
      var best = -1, bd = 9;
      for (var f2 = 0; f2 < n; f2++) {
        if (week[f2] >= 0) continue;
        var w = F.wet[f2][k];
        var ok = w >= 0.25 && w <= 0.62 && F.temp[k] >= 42;
        var d = Math.abs(w - 0.45);
        if ((ok || WEEKS - k <= left) && d < bd) { bd = d; best = f2; }
      }
      if (best >= 0) { week[best] = k; method[best] = F.drill[k] ? 'drill' : 'broadcast'; left--; }
    }
    var p = { week: week, method: method, boy: null };
    p.boy = bestBoy(F, week, method);
    return p;
  }
  function planHindsight(F) {
    var n = F.fields.length, best = null, bestNet = -1e9;
    var week = [], used = [];
    for (var k = 0; k < WEEKS; k++) used.push(false);
    var noBoy = [];
    for (var b = 0; b <= WEEKS; b++) noBoy.push(false);
    function rec(f) {
      if (f === n) {
        var method = [];
        for (var i = 0; i < n; i++) {
          var m = 'broadcast';
          if (F.drill[week[i]]) {
            if (fieldResult(F, i, week[i], 'drill', noBoy).net > fieldResult(F, i, week[i], 'broadcast', noBoy).net) m = 'drill';
          }
          method.push(m);
        }
        var boy = bestBoy(F, week, method);
        var plan = { week: week.slice(), method: method, boy: boy };
        var t = totalOf(F, plan);
        if (t.net > bestNet) { bestNet = t.net; best = plan; }
        return;
      }
      for (var s = 0; s < WEEKS; s++) {
        if (used[s]) continue;
        used[s] = true; week[f] = s;
        rec(f + 1);
        used[s] = false;
      }
    }
    rec(0);
    return best;
  }

  /* ---------- page ---------- */
  function $(id) { return document.getElementById(id); }
  var cv = $('field'), ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  var offset = 0, F = null, S = null, hover = null;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function newGame() {
    F = makeFarm(seedFor(dateFor(offset)));
    var boy = [];
    for (var k = 0; k <= WEEKS; k++) boy.push(false);
    var week = [], method = [];
    for (var f = 0; f < F.fields.length; f++) { week.push(-1); method.push('broadcast'); }
    S = { k: 0, week: week, method: method, boy: boy, useDrill: false, keepBoy: false, done: false, sowAnim: null };
    $('verdict').innerHTML = '';
    $('verdict').className = 'verdict';
    $('reveal').style.display = 'none';
    $('reveal').innerHTML = '';
    $('bAgain').style.display = 'none';
    $('msg').innerHTML = '';
    plaque();
    dayLabel();
    refresh();
  }

  function plaque() {
    $('rWho').textContent = F.parish.name + ', ' + F.parish.county + ' · spring ' + F.year;
    $('rName').textContent = F.fields.length + ' fields to sow, ' + F.spring.name;
    var acres = 0, list = F.fields.map(function (fd, i) {
      acres += fd.acres;
      return '<b>' + (i + 1) + '. ' + fd.name + '</b>, ' + fd.acres + ' acres of ' + SOILS[fd.soil].name + ' for ' + fd.crop;
    });
    $('rBlurb').innerHTML = 'Ploughed before winter and left to the frost; now ' + acres + ' acres want harrowing and sowing with spring corn. ' +
      list.join('; ') + '. Barley is ' + F.price.barley + 's a quarter, oats ' + F.price.oats + 's. ' +
      (F.drill.indexOf(true) < 0 ? 'No seed drill comes to the parish this spring: everything is sown by hand.' :
        'The drill man has the parish booked for ' + F.drill.filter(Boolean).length + ' weeks from ' + weekDate(F.drill.indexOf(true)) + '.');
    $('rBook').textContent = F.spring.line;
  }

  function dayLabel() {
    var d = dateFor(offset);
    var t = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (offset === 0 ? 'Today’s spring: ' : 'The spring for ') + t;
  }

  function refresh() {
    var k = S.k;
    var last = k > 0 ? k - 1 : -1;
    $('hWhen').textContent = S.done ? 'Sowing over' : 'Week ' + (k + 1) + ' of ' + WEEKS + ' · ' + weekDate(k);
    $('hSky').textContent = last < 0 ? 'a wet winter behind' : rainWord(F.rain[last]) + (F.frost[last] ? ', ' + F.frost[last] + ' frosts' : '');
    $('hSoil').textContent = (S.done ? F.temp[WEEKS - 1] : F.temp[k]).toFixed(0) + '°F';
    $('hSoilBox').className = !S.done && F.temp[k] < 43 ? 'alarm' : '';
    var t = totalOf(F, { week: S.week, method: S.method, boy: S.boy });
    $('hCash').textContent = money(-(t.seed + t.hire + t.boy));

    var plan = $('plan');
    if (S.done) plan.innerHTML = 'The sowing is over. The verdict is below.';
    else {
      plan.innerHTML = 'The old man at the gate says next week will be <b>' + rainWord(F.word[k]) + '</b>. ' +
        (F.drill[k] ? '<i>The drill is in the parish this week.</i> ' : '') +
        (F.temp[k] < 43 ? 'The soil is still cold, about ' + F.temp[k].toFixed(0) + '°F.' : 'The soil is warm enough to bring the seed on.');
    }

    var plots = $('plots');
    plots.innerHTML = '';
    F.fields.forEach(function (fd, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ghost plot';
      var w = F.wet[i][Math.min(k, WEEKS)];
      if (S.week[i] >= 0) {
        b.disabled = true;
        b.innerHTML = (i + 1) + '. ' + fd.name + '<small>sown ' + weekDate(S.week[i]) + (S.method[i] === 'drill' ? ', drilled' : ', by hand') + '</small>';
      } else {
        b.disabled = S.done;
        b.innerHTML = (i + 1) + '. Sow ' + fd.name + '<small>' + fd.acres + ' ac ' + fd.crop + ' · ' + SOILS[fd.soil].name + ' · ' + wetWord(w) + '</small>';
        b.addEventListener('click', function () { act(i); });
      }
      plots.appendChild(b);
    });
    var bd = $('bDrill');
    bd.disabled = S.done || !F.drill[k];
    if (!F.drill[k]) S.useDrill = false;
    bd.setAttribute('aria-pressed', S.useDrill ? 'true' : 'false');
    bd.innerHTML = S.useDrill ? 'Drilling this field<small>' + DRILL_HIRE + 's an acre, less seed, fewer rooks</small>' :
      'Hire the drill<small>' + (F.drill[k] ? DRILL_HIRE + 's an acre, less seed, fewer rooks' : 'not in the parish this week') + '</small>';
    var bb = $('bBoy');
    bb.disabled = S.done;
    bb.setAttribute('aria-pressed', S.keepBoy ? 'true' : 'false');
    bb.innerHTML = (S.keepBoy ? 'Crow-boy kept on' : 'Keep the crow-boy on') + '<small>' + BOY + 's for the week, scares the rooks off new sowings</small>';
    $('bRest').disabled = S.done;
    draw();
  }

  function act(f) {
    if (S.done) return;
    var k = S.k;
    var msg = [];
    if (f >= 0 && S.week[f] < 0) {
      S.week[f] = k;
      S.method[f] = S.useDrill && F.drill[k] ? 'drill' : 'broadcast';
      var fd = F.fields[f], w = F.wet[f][k];
      msg.push('<b>' + fd.name + '</b>: ' + fd.acres + ' acres of ' + fd.crop + ' ' + (S.method[f] === 'drill' ? 'drilled in rows' : 'broadcast by hand from the seedlip') +
        ' on ground that was ' + wetWord(w) + '.');
      S.sowAnim = { f: f, t0: performanceNow() };
    } else {
      msg.push('You let the week go by.');
    }
    S.boy[k] = S.keepBoy;
    var r = F.rain[k];
    msg.push('The week was ' + rainWord(r) + (F.frost[k] ? ', with ' + F.frost[k] + ' frosty nights' : '') + '.');
    S.k++;
    S.useDrill = false;
    var unsown = S.week.filter(function (x) { return x < 0; }).length;
    if (S.k >= WEEKS || unsown === 0) {
      S.done = true;
      if (unsown) msg.push('Whitsun is near and ' + unsown + (unsown === 1 ? ' field is' : ' fields are') + ' still unsown; too late for corn this year.');
    }
    $('msg').innerHTML = msg.join(' ');
    refresh();
    if (S.done) finish();
  }
  function performanceNow() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  function finish() {
    var mine = { week: S.week, method: S.method, boy: S.boy };
    var tm = totalOf(F, mine);
    var others = [
      { name: 'Sow by the calendar', note: 'one field a week from Lady Day, in order, by hand, no crow-boy', plan: planCalendar(F) },
      { name: 'Wait on the soil', note: 'sow whichever field crumbles best once the soil is warm, drill when it comes', plan: planSoil(F) },
      { name: 'With hindsight', note: 'the best weeks for every field, knowing the whole spring', plan: planHindsight(F) }
    ];
    others.forEach(function (o) { o.t = totalOf(F, o.plan); });
    var best = others[2].t.net;
    var v = $('verdict');
    var share = best > 0 ? tm.net / best : 0;
    v.className = 'verdict ' + (share >= 0.9 ? 'good' : 'warn');
    var line = share >= 0.97 ? 'As near the best as anyone could have done without knowing the weather.' :
      share >= 0.9 ? 'A good spring&rsquo;s work: very little left in the field.' :
      share >= 0.75 ? 'A fair crop, but the weather beat you on one field or another.' :
      'A thin harvest coming: the ground and the season were against your choices.';
    v.innerHTML = '<p><b>At harvest, about ' + Math.round(tm.bus / 8) + ' quarters</b> of corn worth ' + money(tm.value) +
      ', against ' + money(tm.seed + tm.hire + tm.boy) + ' spent on seed, the drill and the boy: ' + '<b>' + money(tm.net) + '</b> to the good.</p>' +
      '<p>' + line + ' Hindsight makes ' + money(best) + ' from the same fields and the same spring.</p>';

    var rows = F.fields.map(function (fd, i) {
      var r = tm.per[i];
      if (!r) return '<tr><td>' + fd.name + '</td><td>never sown</td><td class=n>—</td></tr>';
      var notes = r.why.length ? r.why.join('; ') : 'came up well';
      if (r.timing < 0.95) notes += '; late for ' + fd.crop;
      return '<tr><td>' + fd.name + '</td><td>' + weekDate(S.week[i]) + ', ' + (S.method[i] === 'drill' ? 'drilled' : 'by hand') + '. ' + notes +
        '</td><td class=n>' + (r.bus / fd.acres).toFixed(0) + ' bu/ac</td></tr>';
    }).join('');
    var cmp = '<tr class=tot><td>You</td><td></td><td class=n>' + money(tm.net) + '</td></tr>' + others.map(function (o) {
      return '<tr><td>' + o.name + '</td><td>' + o.note + ': ' + o.plan.week.map(function (s, i) {
        return F.fields[i].name + ' ' + (s < 0 ? 'unsown' : weekDate(s));
      }).join(', ') + '</td><td class=n>' + money(o.t.net) + '</td></tr>';
    }).join('');
    var rv = $('reveal');
    rv.style.display = 'block';
    rv.innerHTML = '<h5>Your fields at harvest</h5><table class=card>' + rows + '</table>' +
      '<h5>Three other farmers, the same spring</h5><table class=card>' + cmp + '</table>' +
      '<p>' + F.spring.name.charAt(0).toUpperCase() + F.spring.name.slice(1) + ' in ' + F.parish.name + '. The strip under the fields now shows ' +
      'all eight weeks: rain as blue bars, the soil warming as the gold line, frosts as white dots, the drill&rsquo;s weeks outlined.</p>';
    $('bAgain').style.display = 'inline-block';
    draw();
  }

  /* ---------- drawing ---------- */
  function fieldRect(i) {
    var n = F.fields.length, col = i % 2, row = Math.floor(i / 2);
    var x = 16 + col * 308, y = 104 + row * 102, w = 300, h = 94;
    if (n === 3 && i === 2) { x = 16; w = 608; }
    return { x: x, y: y, w: w, h: h };
  }
  function rgb(c, k) { return 'rgb(' + Math.round(c[0] * k) + ',' + Math.round(c[1] * k) + ',' + Math.round(c[2] * k) + ')'; }

  function draw(now) {
    now = now || performanceNow();
    var k = Math.min(S.k, WEEKS), last = S.k - 1;
    ctx.clearRect(0, 0, W, H);
    /* sky */
    var r = last >= 0 ? F.rain[Math.min(last, LOOK - 1)] : 0.6;
    var sky = ctx.createLinearGradient(0, 0, 0, 96);
    sky.addColorStop(0, r > 0.5 ? '#2a3442' : '#2b4f78');
    sky.addColorStop(1, r > 0.5 ? '#5a6574' : '#9cc2dc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 96);
    if (r < 0.35) {
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(560, 34, 16, 0, Math.PI * 2); ctx.fill();
    }
    var t = reduce ? 0 : now / 1000;
    ctx.fillStyle = r > 0.5 ? 'rgba(200,206,214,.55)' : 'rgba(255,255,255,.6)';
    for (var c = 0; c < 4; c++) {
      var cx = ((c * 190 + t * 8 * (1 + c * 0.2)) % (W + 160)) - 80, cy = 22 + (c % 2) * 22;
      ctx.beginPath(); ctx.ellipse(cx, cy, 46, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 22, cy - 7, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (r > 0.5) {
      ctx.strokeStyle = 'rgba(170,200,230,.35)'; ctx.lineWidth = 1;
      for (var d = 0; d < 60; d++) {
        var rx = (d * 53 + t * 40) % W, ry = (d * 37 + t * 160) % 96;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 9); ctx.stroke();
      }
    }
    /* rooks over the newest sowing */
    var rookCount = 0;
    for (var f0 = 0; f0 < F.fields.length; f0++) {
      var s0 = S.week[f0];
      if (s0 >= 0 && S.k - s0 <= 2 && !S.done) rookCount += S.method[f0] === 'drill' ? 3 : 8;
    }
    if (S.keepBoy || S.boy[last]) rookCount = Math.round(rookCount * 0.35);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6;
    for (var b = 0; b < rookCount; b++) {
      var bx = (b * 71 + t * (22 + b % 5 * 4)) % W, by = 30 + (b * 29) % 50 + Math.sin(t * 2 + b) * 4, flap = Math.sin(t * 7 + b) * 3;
      ctx.beginPath(); ctx.moveTo(bx - 6, by - flap); ctx.lineTo(bx, by); ctx.lineTo(bx + 6, by - flap); ctx.stroke();
    }
    /* hedges */
    ctx.fillStyle = '#1d3a24';
    ctx.fillRect(0, 96, W, 206);

    F.fields.forEach(function (fd, i) {
      var R = fieldRect(i), so = SOILS[fd.soil];
      var w = F.wet[i][k];
      ctx.save();
      ctx.beginPath(); ctx.rect(R.x, R.y, R.w, R.h); ctx.clip();
      ctx.fillStyle = rgb(so.col, 1.15 - w * 0.55);
      ctx.fillRect(R.x, R.y, R.w, R.h);
      var sown = S.week[i];
      /* furrows, or drill rows once sown */
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1;
      var step = sown >= 0 && S.method[i] === 'drill' ? 7 : 11;
      for (var x = R.x - R.h; x < R.x + R.w; x += step) {
        ctx.beginPath(); ctx.moveTo(x, R.y + R.h); ctx.lineTo(x + R.h * 0.5, R.y); ctx.stroke();
      }
      if (w > 0.8) {
        ctx.fillStyle = 'rgba(150,190,220,.35)';
        var pr = rng(fd.spk);
        for (var p = 0; p < 6; p++) { ctx.beginPath(); ctx.ellipse(R.x + pr() * R.w, R.y + pr() * R.h, 10 + pr() * 18, 3 + pr() * 4, 0, 0, Math.PI * 2); ctx.fill(); }
      }
      if (sown >= 0) {
        var since = S.k - sown;
        var g = germ(F, i, sown).g * TIMING[fd.crop][sown];
        var e = clamp((since - 1) / 3, 0, 1) * g;
        var gr = rng(fd.spk + 7);
        var dots = Math.round(e * 900);
        ctx.fillStyle = fd.crop === 'barley' ? 'rgba(150,210,110,.85)' : 'rgba(110,190,130,.85)';
        if (S.method[i] === 'drill') {
          for (var q = 0; q < dots; q++) {
            var u = gr(), v = gr();
            var row = Math.floor(u * (R.w + R.h) / 7);
            var xx = R.x - R.h + row * 7 + v * R.h * 0.5, yy = R.y + R.h - v * R.h;
            ctx.fillRect(xx, yy, 2, 2);
          }
        } else {
          for (var q2 = 0; q2 < dots; q2++) ctx.fillRect(R.x + gr() * R.w, R.y + gr() * R.h, 2, 2);
        }
        if (since <= 1) {
          ctx.fillStyle = 'rgba(232,214,150,.5)';
          var sr = rng(fd.spk + 3);
          for (var q3 = 0; q3 < 160; q3++) ctx.fillRect(R.x + sr() * R.w, R.y + sr() * R.h, 1.5, 1.5);
        }
      }
      /* the sower crossing the field he has just sown */
      if (S.sowAnim && S.sowAnim.f === i) {
        var age = (now - S.sowAnim.t0) / 2600;
        if (age < 1 && !reduce) {
          var px = R.x + 10 + age * (R.w - 20), py = R.y + R.h * 0.6;
          ctx.fillStyle = '#e8dcc0'; ctx.fillRect(px - 3, py - 16, 6, 12);
          ctx.fillStyle = '#2c2218'; ctx.fillRect(px - 3, py - 4, 2, 8); ctx.fillRect(px + 1, py - 4, 2, 8);
          ctx.beginPath(); ctx.arc(px, py - 19, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#d9b68c'; ctx.fill();
          ctx.fillStyle = 'rgba(232,214,150,.8)';
          for (var z = 0; z < 8; z++) {
            var a = Math.sin(now / 90 + z) * 0.9;
            ctx.fillRect(px + Math.cos(a) * (8 + z * 2), py - 10 + Math.sin(a) * 8 + z, 1.5, 1.5);
          }
        } else if (age >= 1) { S.sowAnim = null; }
      }
      ctx.restore();
      if (hover && hover.f === i) { ctx.strokeStyle = '#64f0c8'; ctx.lineWidth = 2; ctx.strokeRect(R.x + 1, R.y + 1, R.w - 2, R.h - 2); }
      /* label */
      ctx.fillStyle = 'rgba(7,9,13,.62)';
      ctx.fillRect(R.x + 6, R.y + 6, 176, 36);
      ctx.fillStyle = '#e8edf5'; ctx.font = '600 12px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText((i + 1) + ' · ' + fd.name, R.x + 12, R.y + 21);
      ctx.fillStyle = '#b4bfd0'; ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText(fd.acres + ' ac · ' + so.name + ' · ' + fd.crop, R.x + 12, R.y + 36);
      var tag = sown >= 0 ? 'sown ' + weekDate(sown) : wetWord(w);
      ctx.font = '600 11px ui-monospace, Menlo, monospace';
      var tw = ctx.measureText(tag).width;
      ctx.fillStyle = 'rgba(7,9,13,.62)'; ctx.fillRect(R.x + R.w - tw - 18, R.y + 6, tw + 12, 20);
      ctx.fillStyle = sown >= 0 ? '#9be37a' : (w > 0.62 || w < 0.25 ? '#ffb27a' : '#64f0c8');
      ctx.fillText(tag, R.x + R.w - tw - 12, R.y + 20);
    });

    /* the strip: eight weeks */
    var top = 312, x0 = 40, cw = (W - x0 - 16) / WEEKS;
    ctx.fillStyle = '#0b0f16'; ctx.fillRect(0, 302, W, H - 302);
    ctx.font = '10px ui-monospace, Menlo, monospace';
    var shown = S.done ? WEEKS : S.k;
    for (var j = 0; j < WEEKS; j++) {
      var X = x0 + j * cw;
      if (F.drill[j]) { ctx.strokeStyle = 'rgba(242,211,107,.55)'; ctx.setLineDash([3, 3]); ctx.strokeRect(X + 2, top, cw - 4, 92); ctx.setLineDash([]); }
      if (j === S.k && !S.done) { ctx.fillStyle = 'rgba(100,240,200,.08)'; ctx.fillRect(X + 2, top, cw - 4, 92); }
      if (hover && hover.w === j) { ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(X + 2, top, cw - 4, 92); }
      if (j < shown) {
        var rh = F.rain[j] * 60;
        ctx.fillStyle = 'rgba(122,162,255,.7)'; ctx.fillRect(X + cw * 0.3, top + 70 - rh, cw * 0.4, rh);
        ctx.fillStyle = '#e8edf5';
        for (var fz = 0; fz < F.frost[j]; fz++) { ctx.beginPath(); ctx.arc(X + 10 + fz * 7, top + 8, 2, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.fillStyle = '#8b97ab'; ctx.fillText(weekDate(j), X + 6, top + 86);
    }
    /* soil warmth */
    ctx.strokeStyle = '#f2d36b'; ctx.lineWidth = 2; ctx.beginPath();
    for (var j2 = 0; j2 < Math.max(1, Math.min(shown + 1, WEEKS)); j2++) {
      var yv = top + 70 - (F.temp[j2] - 34) / 22 * 60;
      if (j2 === 0) ctx.moveTo(x0 + cw / 2, yv); else ctx.lineTo(x0 + j2 * cw + cw / 2, yv);
    }
    ctx.stroke();
    ctx.fillStyle = '#8b97ab'; ctx.fillText('rain', 4, top + 64); ctx.fillText('°F', 4, top + 30);
    /* sowings */
    F.fields.forEach(function (fd, i) {
      var s = S.week[i];
      if (s < 0) return;
      var X = x0 + s * cw + cw / 2;
      ctx.fillStyle = '#9be37a'; ctx.beginPath(); ctx.arc(X, top + 104 + 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#07090d'; ctx.font = '600 10px ui-monospace, Menlo, monospace'; ctx.fillText(String(i + 1), X - 3, top + 108);
    });
  }

  function loop(now) {
    draw(now);
    if (!reduce) requestAnimationFrame(loop);
  }

  /* ---------- pointing ---------- */
  function point(e) {
    var r = cv.getBoundingClientRect();
    var x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    hover = null;
    var out = '—';
    for (var i = 0; i < F.fields.length; i++) {
      var R = fieldRect(i);
      if (x >= R.x && x <= R.x + R.w && y >= R.y && y <= R.y + R.h) {
        var fd = F.fields[i], k = Math.min(S.k, WEEKS);
        hover = { f: i };
        out = fd.name + ': ' + fd.acres + ' acres of ' + SOILS[fd.soil].name + ' for ' + fd.crop + '. ' +
          (S.week[i] >= 0 ? 'Sown ' + weekDate(S.week[i]) + (S.method[i] === 'drill' ? ' with the drill.' : ' by hand.') :
            'The ground is ' + wetWord(F.wet[i][k]) + '. ' + (SOILS[fd.soil].dry < 0.7 ? 'Clay dries slowly and caps in heavy rain.' :
              SOILS[fd.soil].dry > 1.2 ? 'Sand dries fast and can be too dry for the seed.' : ''));
      }
    }
    var cw = (W - 56) / WEEKS;
    if (y > 306) {
      var j = Math.floor((x - 40) / cw);
      if (j >= 0 && j < WEEKS) {
        hover = { w: j };
        var known = S.done || j < S.k;
        out = 'Week of ' + weekDate(j) + ': ' + (known ? rainWord(F.rain[j]) + ', soil ' + F.temp[j].toFixed(0) + '°F' + (F.frost[j] ? ', ' + F.frost[j] + ' frosts' : '') : 'still to come') +
          (F.drill[j] ? '. The drill is in the parish.' : '.');
      }
    }
    $('cellOut').textContent = out;
    if (reduce) draw();
  }
  cv.addEventListener('pointermove', point);
  cv.addEventListener('pointerleave', function () { hover = null; $('cellOut').textContent = '—'; if (reduce) draw(); });
  cv.addEventListener('click', function (e) {
    point(e);
    if (hover && hover.f != null && S.week[hover.f] < 0 && !S.done) act(hover.f);
  });

  $('bDrill').addEventListener('click', function () { if (F.drill[S.k]) { S.useDrill = !S.useDrill; refresh(); } });
  $('bBoy').addEventListener('click', function () { S.keepBoy = !S.keepBoy; refresh(); });
  $('bRest').addEventListener('click', function () { act(-1); });
  $('bAgain').addEventListener('click', newGame);
  $('btnDayPrev').addEventListener('click', function () { offset--; newGame(); });
  $('btnDayNext').addEventListener('click', function () { offset++; newGame(); });
  $('btnDayToday').addEventListener('click', function () { offset = 0; newGame(); });
  document.addEventListener('keydown', function (e) {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= F.fields.length && S.week[n - 1] < 0) act(n - 1);
    else if (e.key === '0') act(-1);
    else if (e.key === 'd' || e.key === 'D') $('bDrill').click();
    else if (e.key === 'b' || e.key === 'B') $('bBoy').click();
  });

  newGame();
  if (!reduce) requestAnimationFrame(loop);
})();
