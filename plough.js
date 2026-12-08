/* Drift — The Plough
   From Plough Monday to Candlemas: three weeks to turn a field of stubble so the frost can get into it before the
   spring corn goes in. Each working day, plough shallow, fair or deep, rest the team, or take the share to the smith.
   The day's number picks the parish and its soil, the team, the field, the ground and the whole winter's weather.
   Everything after that follows from your choices, with no dice. No dependencies. */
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
    return ((h ^ (h >>> 16)) ^ 0x91a7c) >>> 0;
  }
  function pick(R, weights) {
    var tot = 0, k;
    for (k in weights) tot += weights[k];
    var x = R() * tot;
    for (k in weights) { x -= weights[k]; if (x <= 0) return k; }
    return k;
  }

  /* ---------- the country ---------- */
  var SOILS = {
    clay:  { name: 'heavy clay',  lo: 0.30, hi: 0.55, speed: 0.72, tire: 1.30, wear: 0.12, wetK: 0.40, dryK: 0.14, frostK: 0.08,
             base: 32, depth: { shallow: 0.86, fair: 1.0, deep: 1.09 }, col: '#6b4a32', stub: '#8f7c4a' },
    loam:  { name: 'good loam',   lo: 0.22, hi: 0.65, speed: 1.0,  tire: 1.0,  wear: 0.14, wetK: 0.24, dryK: 0.05, frostK: 0.045,
             base: 36, depth: { shallow: 0.92, fair: 1.0, deep: 1.04 }, col: '#5a4030', stub: '#a08a52' },
    chalk: { name: 'thin chalk',  lo: 0.15, hi: 0.75, speed: 1.05, tire: 0.95, wear: 0.32, wetK: 0.16, dryK: 0.04, frostK: 0.02,
             base: 28, depth: { shallow: 1.0, fair: 1.0, deep: 0.84 }, col: '#8a7a66', stub: '#b8a670' },
    sand:  { name: 'light sand',  lo: 0.10, hi: 0.85, speed: 1.2,  tire: 0.85, wear: 0.24, wetK: 0.12, dryK: 0.02, frostK: 0.015,
             base: 27, depth: { shallow: 0.97, fair: 1.0, deep: 0.95 }, col: '#7d6248', stub: '#c2ad74' }
  };
  var TEAMS = {
    pair:  { name: 'a pair of horses',   speed: 1.0,  tire: 1.0 },
    three: { name: 'three horses at length', speed: 1.1, tire: 0.85 },
    oxen:  { name: 'four oxen',          speed: 0.8,  tire: 0.72 }
  };
  var PARISHES = [
    { county: 'Essex', names: ['Great Bardfield', 'Thaxted', 'Felsted'], soil: 'clay', team: 'three', plough: 'a wooden Essex plough with a long beam' },
    { county: 'Suffolk', names: ['Framlingham', 'Debenham', 'Laxfield'], soil: 'clay', team: 'pair', plough: 'an iron Ransome plough' },
    { county: 'Sussex', names: ['Laughton', 'Chiddingly', 'Hellingly'], soil: 'clay', team: 'oxen', plough: 'a Sussex turnwrest' },
    { county: 'Nottinghamshire', names: ['Laxton', 'Eakring', 'Egmanton'], soil: 'clay', team: 'three', plough: 'a Rotherham swing plough' },
    { county: 'Norfolk', names: ['Holkham', 'Docking', 'Burnham Market'], soil: 'sand', team: 'pair', plough: 'a Norfolk wheel plough' },
    { county: 'Wiltshire', names: ['Aldbourne', 'Avebury', 'Urchfont'], soil: 'chalk', team: 'three', plough: 'a heavy Wiltshire wheel plough' },
    { county: 'the East Riding', names: ['Sledmere', 'Driffield', 'Hunmanby'], soil: 'chalk', team: 'pair', plough: 'a Rotherham swing plough' },
    { county: 'Lincolnshire', names: ['Alford', 'Spilsby', 'Louth'], soil: 'loam', team: 'pair', plough: 'an iron swing plough' },
    { county: 'Herefordshire', names: ['Weobley', 'Pembridge', 'Eardisland'], soil: 'loam', team: 'oxen', plough: 'a Herefordshire wooden plough' },
    { county: 'Cambridgeshire', names: ['Burwell', 'Swaffham Prior', 'Soham'], soil: 'loam', team: 'pair', plough: 'a Cambridge iron plough' }
  ];
  var FIELDS = ['Long Furlong', 'Mill Field', 'Stony Piece', 'the Breach', 'Church Field', 'Windmill Hill', 'Great Ley',
    'Pease Croft', 'Hither Field', 'Far Stockings', 'Brick Kiln Field', 'the Slade'];
  var MASTERS = ['Mr Fenn', 'Mr Rayner', 'Mr Goodchild', 'Mr Tebbutt', 'Mr Wakelin', 'Mr Cornell', 'Mr Brand', 'Mr Leeder'];
  var SAYINGS = [
    '“The frost is the best ploughman in the parish, and he works for nothing.”',
    '“Plough clay wet and you will curse it all year.”',
    '“A crooked furrow is a crooked crop.”',
    '“Spare the horses in January and they will spare you in March.”',
    '“A sharp share is half a day’s work.”',
    '“Plough deep while sluggards sleep.”'
  ];
  var WX = {
    fair:  { name: 'fair, a drying wind', short: 'Fair, drying', dm: -0.12, frozen: false, col: '#f2d36b' },
    dull:  { name: 'dull and still',      short: 'Dull, still',  dm: -0.04, frozen: false, col: '#9aa4b2' },
    rain:  { name: 'rain all day',        short: 'Rain',         dm:  0.22, frozen: false, col: '#6aa8ff' },
    frost: { name: 'a hard frost',        short: 'Hard frost',   dm:  0,    frozen: true,  col: '#cfe6ff' },
    snow:  { name: 'snow on the frost',   short: 'Snow',         dm:  0,    frozen: true,  col: '#ffffff' }
  };
  var WINTERS = [
    { name: 'an open winter', w: { fair: 3, dull: 3, rain: 4, frost: 1, snow: 0 }, after: [0, 3],
      line: 'An open winter: grey, mild and wet, the furrows full of water and hardly a frost to speak of.' },
    { name: 'a hard winter', w: { fair: 3, dull: 2, rain: 1, frost: 3, snow: 1 }, after: [3, 7],
      line: 'A hard winter: the ground like iron most mornings and the snow lying in the furrows.' },
    { name: 'a mixed winter', w: { fair: 3, dull: 2, rain: 3, frost: 2, snow: 0.5 }, after: [1, 5],
      line: 'A winter that cannot settle: rain on frost, frost on rain, and a drying wind now and then.' }
  ];
  var DAYS = 18;
  var DEPTH = {
    shallow: { name: 'shallow', inch: 4, speed: 1.2,  tire: 0.75 },
    fair:    { name: 'a fair depth', inch: 6, speed: 1.0, tire: 1.0 },
    deep:    { name: 'deep', inch: 8, speed: 0.76, tire: 1.35 }
  };
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar'];

  function makeField(seed) {
    var R = rng(seed);
    var par = PARISHES[Math.floor(R() * PARISHES.length)];
    var parish = par.names[Math.floor(R() * par.names.length)];
    var year = 1800 + Math.floor(R() * 80);
    var winter = WINTERS[Math.floor(R() * WINTERS.length)];
    var acres = 8 + Math.floor(R() * 5);
    var field = FIELDS[Math.floor(R() * FIELDS.length)];
    var master = MASTERS[Math.floor(R() * MASTERS.length)];
    var m0 = 0.32 + R() * 0.4;
    var wear0 = 0.1 + R() * 0.3;
    // Plough Monday: the first Monday after Twelfth Day
    var d = new Date(year, 0, 7, 12);
    while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
    var days = [];
    var prevFrozen = false;
    for (var i = 0; i < DAYS; i++) {
      if (i > 0) { d.setDate(d.getDate() + 1); if (d.getDay() === 0) d.setDate(d.getDate() + 1); }
      var w = pick(R, winter.w);
      // spells: weather tends to hold
      if (i > 0 && R() < 0.42) w = days[i - 1].w;
      days.push({ w: w, date: new Date(d.getTime()), thaw: prevFrozen && !WX[w].frozen, sunday: i > 0 && i % 6 === 0 });
      prevFrozen = WX[w].frozen;
    }
    var after = winter.after[0] + Math.floor(R() * (winter.after[1] - winter.after[0] + 1));
    return { seed: seed, par: par, parish: parish, year: year, winter: winter, acres: acres, field: field, master: master,
      soil: par.soil, team: par.team, m0: m0, wear0: wear0, days: days, after: after,
      saying: SAYINGS[Math.floor(R() * SAYINGS.length)] };
  }

  /* ---------- the work, which is all arithmetic ---------- */
  function newState(F) {
    var lands = [];
    for (var i = 0; i < F.acres; i++) lands.push({ done: 0, segs: [] });
    return { day: 0, m: F.m0, tired: 0, wear: F.wear0, lands: lands, log: [], done: false, ploughed: 0 };
  }
  function morning(F, S) {
    // the ground as it is when you go out, after today's weather has started
    var day = F.days[S.day], wx = WX[day.w];
    var m = S.m;
    if (day.thaw) m = Math.min(1, m + 0.1);
    return { frozen: wx.frozen, m: m, thaw: day.thaw };
  }
  function groundWord(F, m, frozen) {
    var so = SOILS[F.soil];
    if (frozen) return 'frozen hard';
    if (m > so.hi + 0.15) return 'sodden';
    if (m > so.hi) return 'too wet';
    if (m < so.lo) return F.soil === 'clay' ? 'dry and cloddy' : 'dry';
    return 'fit to plough';
  }
  function tilthAt(F, m) {
    var so = SOILS[F.soil];
    if (m > so.hi) return 1 - so.wetK * Math.min(1, (m - so.hi) / 0.25 + 0.3);
    if (m < so.lo) return 1 - so.dryK;
    return 1;
  }
  function teamWord(t) { return t < 1.5 ? 'fresh' : t < 3 ? 'going well' : t < 4.5 ? 'tiring' : t < 6 ? 'tired' : 'done in'; }
  function shareWord(w) { return w < 0.35 ? 'sharp' : w < 0.65 ? 'wearing' : 'blunt'; }
  function remaining(S) { var r = 0; for (var i = 0; i < S.lands.length; i++) r += 1 - S.lands[i].done; return r; }

  function preview(F, S, depth) {
    var g = morning(F, S), so = SOILS[F.soil], tm = TEAMS[F.team], dp = DEPTH[depth];
    if (g.frozen) return { can: false, why: 'the ground is frozen' };
    if (S.tired >= 6) return { can: false, why: 'the team will not go another day' };
    var wet = g.m > so.hi;
    var sp = tm.speed * so.speed * dp.speed * (wet ? 0.85 : 1) * (S.wear >= 0.65 ? 0.84 : 1) * (S.tired >= 4.5 ? 0.8 : 1) * (g.thaw ? 0.6 : 1);
    var tire = tm.tire * so.tire * dp.tire * (wet ? 1.25 : 1);
    var q = tilthAt(F, g.m) * (S.tired >= 4.5 ? 0.94 : 1) * (S.wear >= 0.65 ? 0.95 : 1);
    return { can: true, acres: Math.min(sp, remaining(S)), tire: tire, q: q, wet: wet, g: g };
  }

  function act(F, S, kind) {
    if (S.done) return null;
    var day = F.days[S.day], wx = WX[day.w], g = morning(F, S);
    var res = { kind: kind, day: S.day, acres: 0 };
    if (kind === 'shallow' || kind === 'fair' || kind === 'deep') {
      var p = preview(F, S, kind);
      if (!p.can) return null;
      var left = p.acres;
      for (var i = 0; i < S.lands.length && left > 1e-6; i++) {
        var L = S.lands[i];
        if (L.done >= 1 - 1e-6) continue;
        var take = Math.min(left, 1 - L.done);
        L.segs.push({ frac: take, from: L.done, depth: kind, q: p.q, day: S.day, frost: 0 });
        L.done += take; left -= take;
      }
      res.acres = p.acres; res.q = p.q;
      S.tired += p.tire;
      S.wear = Math.min(1, S.wear + SOILS[F.soil].wear * (kind === 'deep' ? 1.3 : kind === 'shallow' ? 0.8 : 1));
      S.ploughed += p.acres;
    } else if (kind === 'rest') {
      S.tired = Math.max(0, S.tired - 1.2);
    } else if (kind === 'smith') {
      S.wear = 0.05;
      S.tired = Math.max(0, S.tired - 0.6);
    } else return null;
    S.log.push(res);
    // the night: weather works on the ground and the ploughed land
    if (!wx.frozen) S.m = Math.max(0, Math.min(1, g.m + wx.dm));
    else S.m = g.m;
    if (wx.frozen) {
      for (var j = 0; j < S.lands.length; j++)
        for (var k = 0; k < S.lands[j].segs.length; k++) S.lands[j].segs[k].frost++;
    }
    S.tired = Math.max(0, S.tired - 0.6 - (day.sunday ? 0.8 : 0));
    S.day++;
    if (S.day >= DAYS) S.done = true;
    return res;
  }

  function evaluate(F, S) {
    var so = SOILS[F.soil], per = [], tot = 0, late = 0;
    for (var i = 0; i < S.lands.length; i++) {
      var L = S.lands[i], y = 0;
      for (var k = 0; k < L.segs.length; k++) {
        var s = L.segs[k], fr = Math.min(6, s.frost + F.after);
        y += s.frac * so.base * so.depth[s.depth] * s.q * (1 + so.frostK * fr);
      }
      var rest = Math.max(0, 1 - L.done);
      if (rest > 1e-6) { y += rest * so.base * 0.78 * (1 + so.frostK * Math.floor(F.after / 2)); late += rest; }
      per.push(y); tot += y;
    }
    return { per: per, tot: tot, late: late };
  }

  /* ---------- two other ways to plough the same field in the same weather ---------- */
  function policyEager(F, S) {
    var g = morning(F, S);
    if (g.frozen) return 'rest';
    if (S.tired >= 6) return 'rest';
    if (S.wear >= 0.85) return 'smith';
    return 'fair';
  }
  function policyOld(F, S) {
    var g = morning(F, S), so = SOILS[F.soil];
    if (g.frozen) return S.wear >= 0.35 ? 'smith' : 'rest';
    if (remaining(S) < 1e-6) return 'rest';
    if (S.tired >= 4.5) return 'rest';
    var daysLeft = DAYS - S.day;
    var need = remaining(S) / (TEAMS[F.team].speed * so.speed);
    var behind = need * 1.35 >= daysLeft;
    if (g.m > so.hi && !behind) return 'rest';
    if (S.wear >= 0.65 && !behind) return 'smith';
    var d = F.soil === 'clay' ? 'deep' : F.soil === 'chalk' ? 'shallow' : 'fair';
    if (d === 'deep' && (behind || g.m > so.hi)) d = 'fair';
    return d;
  }
  function runPolicy(F, pol) {
    var S = newState(F);
    while (!S.done) {
      var k = pol(F, S);
      if (!act(F, S, k)) act(F, S, 'rest');
    }
    return { S: S, E: evaluate(F, S) };
  }

  /* ---------- the page ---------- */
  function $(id) { return document.getElementById(id); }
  var cv = $('field'), ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  var FX0 = 24, FX1 = W - 24, FY0 = 16, FY1 = 286, CY0 = 306, CY1 = H - 24;
  var offset = 0, F, S, E, hover = null;

  function fmtDate(d) { return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; }
  function num(x, p) { return x.toFixed(p == null ? 1 : p); }

  function newGame() {
    F = makeField(seedFor(dateFor(offset)));
    S = newState(F);
    E = null;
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
    var so = SOILS[F.soil];
    $('rWho').textContent = F.par.county + ' · ' + F.winter.name + ', ' + F.year;
    $('rName').textContent = F.field + ', ' + F.parish;
    $('rBlurb').innerHTML = '<b>' + F.acres + ' acres</b> of last year&rsquo;s wheat stubble on <b>' + so.name + '</b>, in ' +
      F.acres + ' lands of an acre each. You have <b>' + TEAMS[F.team].name + '</b> and ' + F.par.plough + '. ' +
      F.master + ' wants it all turned by <b>Candlemas</b>, eighteen working days from Plough Monday, so the frost can ' +
      'break it down before the barley goes in. ' + F.winter.line;
    $('rBook').textContent = F.saying + ' — what the old ploughmen say';
  }
  function dayLabel() {
    var d = dateFor(offset);
    var t = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = t + (offset === 0 ? ' · today' : '');
  }
  function setBtn(id, on, small) {
    var b = $(id);
    b.disabled = !on;
    var s = b.querySelector('small');
    if (s && small != null) s.textContent = small;
  }

  function refresh() {
    var so = SOILS[F.soil];
    if (S.done) {
      $('hWhen').textContent = 'Candlemas';
      $('hSky').textContent = '—';
      $('hTeam').textContent = teamWord(S.tired);
      $('hShare').textContent = shareWord(S.wear);
      ['bShallow', 'bFair', 'bDeep', 'bRest', 'bSmith'].forEach(function (id) { setBtn(id, false, 'Candlemas: the ploughing is over.'); });
      $('plan').innerHTML = '<b>' + num(S.ploughed) + ' of ' + F.acres + ' acres</b> turned before Candlemas.';
      draw();
      return;
    }
    var day = F.days[S.day], g = morning(F, S);
    $('hWhen').textContent = 'Day ' + (S.day + 1) + ' of ' + DAYS + ' · ' + fmtDate(day.date);
    $('hSky').textContent = WX[day.w].short + (day.thaw ? ', thawing' : '') + ' · ' + groundWord(F, g.m, g.frozen);
    $('hSkyBox').className = g.frozen || g.m > so.hi ? 'alarm' : '';
    $('hTeam').textContent = teamWord(S.tired);
    $('hTeamBox').className = S.tired >= 4.5 ? 'alarm' : '';
    $('hShare').textContent = shareWord(S.wear);
    $('hShareBox').className = S.wear >= 0.65 ? 'alarm' : '';
    ['shallow', 'fair', 'deep'].forEach(function (k) {
      var id = k === 'shallow' ? 'bShallow' : k === 'fair' ? 'bFair' : 'bDeep';
      var p = preview(F, S, k);
      if (!p.can) { setBtn(id, false, 'Not today: ' + p.why + '.'); return; }
      var qWord = p.q >= 0.995 ? 'a good tilth' : p.q >= 0.9 ? 'a rough tilth' : 'smeared and kneaded';
      setBtn(id, remaining(S) > 1e-6, remaining(S) > 1e-6 ? 'About ' + num(p.acres) + ' acres, ' + qWord + ', ' +
        (p.tire > 1.3 ? 'hard on the team' : p.tire < 0.9 ? 'easy on the team' : 'a fair day for the team') + '.' : 'The field is all turned.');
    });
    setBtn('bRest', true, g.frozen ? 'Nothing to be done on the land: feed up, mend harness.' : 'Let the ground and the horses mend.');
    setBtn('bSmith', true, 'A day lost, but the share comes back ' + (S.wear < 0.35 ? 'no sharper than it is.' : 'sharp.'));
    var rem = remaining(S), left = DAYS - S.day, rate = TEAMS[F.team].speed * so.speed;
    $('plan').innerHTML = rem < 1e-6
      ? '<b>The field is all turned.</b> Every frost from now until Candlemas works for you. Rest the team.'
      : '<b>' + num(rem) + ' acres</b> to turn in <b>' + left + ' working days</b>. On a fit day at a fair depth the team turns about <i>' +
        num(rate) + ' acres</i>, so you need <i>' + Math.ceil(rem / rate - 1e-9) + '</i> good days. Ground: <i>' + groundWord(F, g.m, g.frozen) + '</i>.';
    draw();
  }

  function doIt(kind) {
    if (S.done) return;
    var day = F.days[S.day], res = act(F, S, kind);
    if (!res) return;
    var t;
    if (res.acres) {
      var qw = res.q >= 0.995 ? 'it fell away from the breast clean and crumbly' : res.q >= 0.9 ? 'it turned up rough' :
        'it came off the mouldboard in shining slices that will set like brick';
      t = '<b>' + fmtDate(day.date) + ':</b> turned ' + num(res.acres) + ' acres ' + DEPTH[kind].name + ' (' + DEPTH[kind].inch + ' in), and ' + qw + '.';
    } else if (kind === 'smith') t = '<b>' + fmtDate(day.date) + ':</b> to the smith. The share is laid and sharpened.';
    else t = '<b>' + fmtDate(day.date) + ':</b> ' + (WX[day.w].frozen ? 'the ground was iron. The team stood in.' : 'kept the team in the stable.');
    $('msg').innerHTML = t;
    if (S.done) finish();
    refresh();
  }

  function finish() {
    E = evaluate(F, S);
    var eager = runPolicy(F, policyEager), old = runPolicy(F, policyOld);
    var best = Math.max(eager.E.tot, old.E.tot);
    var good = E.tot >= best * 0.98;
    var v = $('verdict');
    v.className = 'verdict ' + (good ? 'good' : 'warn');
    v.innerHTML = '<p><b>Candlemas.</b> ' + (E.late > 1e-6 ? num(E.late) + ' acres were still stubble and went in late, in a hurry, in February. ' :
      'The whole field was turned in time. ') + 'After ' + F.after + ' more frost' + (F.after === 1 ? '' : 's') +
      ' before Lady Day and the barley in, the field should give about <b>' + Math.round(E.tot) + ' bushels</b>, ' +
      num(E.tot / F.acres) + ' to the acre.</p><p>' + (good ? 'As good as the old ploughman, or better.' :
      (old.E.tot >= eager.E.tot ? 'The old ploughman' : 'Ploughing every day the ground allowed') + ' would have had about ' + Math.round(best) + ' bushels off the same field in the same weather.') + '</p>';
    var rows = [
      ['You', E.tot, S.ploughed, E.late],
      ['Plough every day the ground allows, at a fair depth', eager.E.tot, eager.S.ploughed, eager.E.late],
      ['The old ploughman: wait for the ground unless behind, spare the team, keep the share sharp, plough to suit the soil', old.E.tot, old.S.ploughed, old.E.late]
    ];
    var html = '<h5>The barley, on the same field and the same winter</h5><table class="card">';
    rows.forEach(function (r, i) {
      html += '<tr' + (i === 0 ? ' class="tot"' : '') + '><td>' + r[0] + '</td><td class="n">' + num(r[2]) + ' ac by Candlemas</td><td class="n">' +
        Math.round(r[1]) + ' bu</td></tr>';
    });
    html += '</table><p>Every acre counts the frosts that fell on it after it was turned (up to six, and they help clay far more than sand), ' +
      'how deep it went for this soil, and whether it was ploughed fit, wet or cloddy. Acres not turned by Candlemas are ploughed in a hurry ' +
      'in February and lose more than a fifth.</p>';
    $('reveal').innerHTML = html;
    $('reveal').style.display = '';
    $('bAgain').style.display = '';
  }

  /* ---------- drawing ---------- */
  function landX(i) { return FX0 + (FX1 - FX0) * i / F.acres; }
  function draw() {
    var so = SOILS[F.soil];
    var cur = F.days[Math.min(S.day, DAYS - 1)], frozenNow = !S.done && WX[cur.w].frozen, snowNow = !S.done && cur.w === 'snow';
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0b0f16'; ctx.fillRect(0, 0, W, H);
    // headland
    ctx.fillStyle = '#2c3a26'; ctx.fillRect(FX0 - 14, FY0 - 10, FX1 - FX0 + 28, FY1 - FY0 + 20);
    var lw = (FX1 - FX0) / F.acres;
    for (var i = 0; i < F.acres; i++) {
      var x0 = landX(i), L = S.lands[i];
      // stubble
      ctx.fillStyle = so.stub; ctx.fillRect(x0 + 1, FY0, lw - 2, FY1 - FY0);
      ctx.strokeStyle = 'rgba(70,55,25,.45)'; ctx.lineWidth = 1;
      var R = rng(F.seed ^ (i * 7919));
      for (var s = 0; s < 70; s++) {
        var sx = x0 + 3 + R() * (lw - 6), sy = FY0 + 3 + R() * (FY1 - FY0 - 8);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 1, sy - 4); ctx.stroke();
      }
      // ploughed segments, filled across the land from the left
      for (var k = 0; k < L.segs.length; k++) {
        var sg = L.segs[k], a = x0 + 1 + (lw - 2) * sg.from, b = a + (lw - 2) * sg.frac;
        var q = sg.q;
        ctx.fillStyle = so.col; ctx.fillRect(a, FY0, b - a, FY1 - FY0);
        if (q < 0.9) { ctx.fillStyle = 'rgba(150,150,170,.28)'; ctx.fillRect(a, FY0, b - a, FY1 - FY0); }
        var step = sg.depth === 'deep' ? 6 : sg.depth === 'shallow' ? 3.5 : 4.5;
        for (var fx = a + step / 2; fx < b; fx += step) {
          ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(fx, FY0); ctx.lineTo(fx + (q < 0.95 ? Math.sin(fx) * 1.5 : 0), FY1); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,230,200,.12)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(fx + 1.4, FY0); ctx.lineTo(fx + 1.4, FY1); ctx.stroke();
        }
        // frost-mould: pale crumbs, more with every frost on it
        var fr = Math.min(6, sg.frost + (S.done ? F.after : 0));
        if (fr > 0) {
          var R2 = rng(F.seed ^ (i * 131 + k * 17));
          ctx.fillStyle = 'rgba(225,215,195,.5)';
          var n = Math.round((b - a) * 1.4 * fr);
          for (var c = 0; c < n; c++) ctx.fillRect(a + R2() * (b - a), FY0 + R2() * (FY1 - FY0), 1.5, 1.5);
        }
      }
      if (hover === i) { ctx.strokeStyle = '#9be37a'; ctx.lineWidth = 2; ctx.strokeRect(x0 + 1, FY0, lw - 2, FY1 - FY0); }
      ctx.fillStyle = 'rgba(230,236,245,.7)'; ctx.font = '600 10px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), x0 + lw / 2, FY1 + 13);
    }
    // the team at work, at the edge of the ploughing
    if (!S.done && remaining(S) > 1e-6) {
      var tot = S.ploughed, li = Math.min(F.acres - 1, Math.floor(tot + 1e-9)), fr2 = tot - li;
      var tx = landX(li) + 1 + ((FX1 - FX0) / F.acres - 2) * fr2, ty = FY0 + 30 + (S.day % 2 ? 160 : 40);
      ctx.fillStyle = '#3b2a1c';
      var nT = F.team === 'oxen' ? 4 : F.team === 'three' ? 3 : 2;
      for (var h = 0; h < nT; h++) { ctx.beginPath(); ctx.ellipse(tx + (h % 2 ? 4 : -4), ty - 14 - Math.floor(h / (nT === 3 ? 1 : 2)) * 14, 3.5, 7, 0, 0, 7); ctx.fill(); }
      ctx.strokeStyle = '#c9c2b4'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx, ty - 6); ctx.lineTo(tx, ty + 8); ctx.stroke();
      ctx.fillStyle = '#e6dccb'; ctx.beginPath(); ctx.arc(tx, ty + 12, 3, 0, 7); ctx.fill();
    }
    // weather over the field
    if (frozenNow) { ctx.fillStyle = snowNow ? 'rgba(240,244,250,.55)' : 'rgba(200,225,255,.18)'; ctx.fillRect(FX0 - 14, FY0 - 10, FX1 - FX0 + 28, FY1 - FY0 + 20); }
    if (!S.done && cur.w === 'rain') {
      ctx.strokeStyle = 'rgba(140,180,255,.35)'; ctx.lineWidth = 1;
      var R3 = rng(F.seed ^ S.day);
      for (var r = 0; r < 90; r++) { var rx = FX0 + R3() * (FX1 - FX0), ry = FY0 + R3() * (FY1 - FY0); ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 9); ctx.stroke(); }
    }
    // the calendar: eighteen days, weather above, what you did below
    var cw = (W - 48) / DAYS;
    ctx.font = '600 9px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center';
    for (var d = 0; d < DAYS; d++) {
      var cx = 24 + d * cw, dy = F.days[d], seen = d <= S.day || S.done;
      ctx.fillStyle = d === S.day && !S.done ? 'rgba(155,227,122,.18)' : 'rgba(255,255,255,.04)';
      ctx.fillRect(cx + 1, CY0, cw - 2, CY1 - CY0);
      if (seen) {
        ctx.fillStyle = WX[dy.w].col; ctx.globalAlpha = 0.85;
        ctx.fillRect(cx + 3, CY0 + 4, cw - 6, 8); ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(cx + 3, CY0 + 4, cw - 6, 8);
      }
      ctx.fillStyle = 'rgba(230,236,245,.55)';
      ctx.fillText(DOW[dy.date.getDay()][0], cx + cw / 2, CY0 + 25);
      ctx.fillText(String(dy.date.getDate()), cx + cw / 2, CY0 + 37);
      var lg = S.log[d];
      if (lg) {
        var lab = lg.kind === 'rest' ? '–' : lg.kind === 'smith' ? '⚒' : lg.kind === 'deep' ? 'D' : lg.kind === 'shallow' ? 'S' : 'F';
        ctx.fillStyle = lg.acres ? (lg.q >= 0.995 ? '#9be37a' : lg.q >= 0.9 ? '#f2d36b' : '#ffb27a') : 'rgba(230,236,245,.6)';
        ctx.font = '700 12px ui-monospace, Menlo, monospace';
        ctx.fillText(lab, cx + cw / 2, CY0 + 58);
        if (lg.acres) { ctx.font = '600 9px ui-monospace, Menlo, monospace'; ctx.fillText(num(lg.acres), cx + cw / 2, CY0 + 72); }
        ctx.font = '600 9px ui-monospace, Menlo, monospace';
      }
    }
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(230,236,245,.5)';
    ctx.fillText('← Plough Monday', 24, H - 8);
    ctx.textAlign = 'right'; ctx.fillText('Candlemas →', W - 24, H - 8);
  }

  /* ---------- pointing ---------- */
  function locate(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  cv.addEventListener('pointermove', function (e) {
    var m = locate(e), out = '—';
    hover = null;
    if (m.y >= FY0 && m.y <= FY1 && m.x >= FX0 && m.x <= FX1) {
      var i = Math.min(F.acres - 1, Math.floor((m.x - FX0) / ((FX1 - FX0) / F.acres)));
      hover = i;
      var L = S.lands[i];
      if (!L.segs.length) out = 'Land ' + (i + 1) + ': still stubble.';
      else {
        var parts = L.segs.map(function (s) {
          return num(s.frac, 2) + ' ac ' + DEPTH[s.depth].name + ' on ' + fmtDate(F.days[s.day].date) + (s.q >= 0.995 ? ', clean' : s.q >= 0.9 ? ', rough' : ', smeared wet') +
            ', ' + s.frost + ' frost' + (s.frost === 1 ? '' : 's') + ' on it';
        });
        out = 'Land ' + (i + 1) + ': ' + parts.join('; ') + (L.done < 1 - 1e-6 ? '; the rest still stubble.' : '.') +
          (E ? ' About ' + Math.round(E.per[i]) + ' bushels.' : '');
      }
    } else if (m.y >= CY0) {
      var d = Math.floor((m.x - 24) / ((W - 48) / DAYS));
      if (d >= 0 && d < DAYS && (d <= S.day || S.done)) {
        var dy = F.days[d];
        out = fmtDate(dy.date) + ': ' + WX[dy.w].name + (dy.thaw ? ', thawing' : '') + '.';
      }
    }
    $('cellOut').textContent = out;
    draw();
  });
  cv.addEventListener('pointerleave', function () { hover = null; $('cellOut').textContent = '—'; draw(); });

  $('bShallow').addEventListener('click', function () { doIt('shallow'); });
  $('bFair').addEventListener('click', function () { doIt('fair'); });
  $('bDeep').addEventListener('click', function () { doIt('deep'); });
  $('bRest').addEventListener('click', function () { doIt('rest'); });
  $('bSmith').addEventListener('click', function () { doIt('smith'); });
  $('bAgain').addEventListener('click', newGame);
  $('btnDayPrev').addEventListener('click', function () { offset--; newGame(); });
  $('btnDayNext').addEventListener('click', function () { offset++; newGame(); });
  $('btnDayToday').addEventListener('click', function () { offset = 0; newGame(); });
  document.addEventListener('keydown', function (e) {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key.toLowerCase();
    if (k === '1') doIt('shallow');
    else if (k === '2') doIt('fair');
    else if (k === '3') doIt('deep');
    else if (k === 'r') doIt('rest');
    else if (k === 's') doIt('smith');
  });

  newGame();
})();
