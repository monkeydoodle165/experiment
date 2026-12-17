/* Drift — The Roasting Fire
   Christmas Day in a nineteenth-century kitchen. Two joints turn on bottle jacks in front of an open range and the
   pudding boils in the copper in the scullery. Every quarter of an hour the cook has two pairs of hands' worth of work:
   make up the fire, clear the bars, baste, stoke the copper, top it up. Moving a joint nearer the fire or farther
   off is free. The day's number picks the house, the joints, the coal, the chimney, the pudding and the dinner hour;
   after that nothing is random. At dinner the page judges each dish and sets your morning beside the cookery book's. */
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
    var h = s ^ 0x51ed270b;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x7a3c11) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function choose(R, arr) { return arr[Math.floor(R() * arr.length)]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- the world ---------- */
  var HOUSES = [
    ['the Rectory', 'Long Melford', 'Suffolk', 'The rector dines at the hour the bells finish, and has eleven at table including two curates who eat like threshers.'],
    ['Glebe Farm', 'Bampton', 'Oxfordshire', 'The whole farm sits down together: the family, the carter, the two boys and the dairymaid, who has been told she may bring her young man.'],
    ['the George', 'Stamford', 'Lincolnshire', 'The coaching inn keeps a Christmas ordinary for whoever is stranded by the snow, and the coach is due in from the north.'],
    ['a house in Mecklenburgh Square', 'London', 'Middlesex', 'The master likes his beef red and his dinner on the stroke; the mistress has invited her brother, who is particular.'],
    ['the Schoolhouse', 'Hawkshead', 'Lancashire', 'The schoolmaster’s wife cooks for the family, her mother and whichever of the older boys could not get home over the fells.'],
    ['Manor Farm', 'Dent', 'the West Riding', 'Twelve at table, the hired men among them, and the grandmother in the corner who remembers every Christmas since 1790.'],
    ['the Mill House', 'Sturminster Newton', 'Dorset', 'The miller has asked the wheelwright’s family across the lane, which makes fourteen and a baby.'],
    ['a merchant’s house on the Close', 'Exeter', 'Devon', 'Dinner is late in this house, in the London fashion, and the cook has a girl to help her and a range that is older than both of them.']
  ];
  var BIRDS = [
    { name: 'goose', min: 8, max: 13, per: 13, plus: 20, lo: 1.0, hi: 1.12, poultry: true,
      words: 'A goose wants a brisk fire and a lot of basting from its own fat; underdone goose is not eaten.' },
    { name: 'turkey', min: 10, max: 16, per: 13, plus: 20, lo: 1.0, hi: 1.1, poultry: true,
      words: 'A turkey dries in the breast long before the thighs are done: keep it back from the fire and baste it often.' }
  ];
  var JOINTS = [
    { name: 'sirloin of beef', min: 10, max: 18, per: 15, plus: 15, lo: 0.92, hi: 1.06, poultry: false,
      words: 'Beef should be red in the middle and brown outside: a quarter of an hour to the pound and a quarter over, near a clear fire.' },
    { name: 'haunch of mutton', min: 9, max: 14, per: 15, plus: 20, lo: 0.96, hi: 1.1, poultry: false,
      words: 'Mutton wants to be done through but still full of gravy, and a scorched haunch tastes of the chimney.' }
  ];
  var COALS = [
    { name: 'good Wallsend coal', heat: 1.0, burn: 1.0, note: 'Bright, quick and even: the best house coal, from the Tyne.' },
    { name: 'Welsh coal', heat: 1.08, burn: 0.82, note: 'Very hot and slow to burn away, but slow to come up after it is put on.' },
    { name: 'cheap small coal and slack', heat: 0.88, burn: 1.22, note: 'It burns away fast and never quite gets as hot; it will want making up often.' }
  ];
  var CHIMNEYS = [
    { name: 'draws well', draw: 1.0 },
    { name: 'draws hard in this wind', draw: 1.18 },
    { name: 'is sluggish today', draw: 0.86 }
  ];
  var DINNERS = [[14, 0], [14, 30], [15, 0], [15, 30], [16, 0]];

  var START = 8 * 60; /* eight in the morning */
  var DIST = [0, 0.55, 0.85, 1.2]; /* off, far, middle, near */
  var POS = ['Off', 'Far', 'Middle', 'Near'];
  var IREF = 0.65; /* what a middling fire at middle distance gives */

  function build(seed) {
    var R = rng(seed);
    var hs = choose(R, HOUSES);
    var bird = choose(R, BIRDS), joint = choose(R, JOINTS);
    var coal = choose(R, COALS), chim = choose(R, CHIMNEYS);
    var dn = choose(R, DINNERS);
    var pud = choose(R, [2, 2.5, 3, 3, 3.5, 4]);
    function mk(t) {
      var w = Math.round((t.min + R() * (t.max - t.min)) * 4) / 4;
      return { kind: t, weight: w, need: (t.per * w + t.plus) / 60 };
    }
    var dinner = dn[0] * 60 + dn[1];
    return {
      seed: seed, house: hs[0], town: hs[1], county: hs[2], table: hs[3], year: int(R, 1832, 1889),
      joints: [mk(bird), mk(joint)], coal: coal, chimney: chim, dinner: dinner,
      steps: (dinner - START) / 15, pudding: pud, scuttles: int(R, 9, 13) + (coal.burn > 1.1 ? 2 : 0)
    };
  }

  /* ---------- the kitchen ---------- */
  function fresh(w) {
    return {
      step: 0, hands: 2, H: 0.5, F: 1.4, S: w.scuttles,
      Hc: 0, Cf: 0, L: 0.9, pudIn: false, pudAt: -1, boil: 0, off: 0, dry: false,
      j: w.joints.map(function () { return { pos: 0, started: false, p: 0, since: 0, dryness: 0, scorch: 0, plate: 0, track: [] }; }),
      log: [], done: false, fireTrack: []
    };
  }
  function clone(s) { return JSON.parse(JSON.stringify(s)); }

  var ACTIONS = {
    makeup: function (w, s) {
      if (s.S < 1) return 'The coal-hole is empty.';
      s.S -= 1; s.F += 1; s.H = Math.max(0, s.H - 0.12); return null;
    },
    clear: function (w, s) {
      if (s.F < 0.15) return 'There is nothing left in the grate to clear.';
      s.H = Math.min(1.1, s.H + 0.1); s.F = Math.max(0, s.F - 0.12); return null;
    },
    stoke: function (w, s) {
      if (s.S < 0.5) return 'There is not half a scuttle left for the copper.';
      s.S -= 0.5; s.Cf += 0.8; return null;
    },
    topup: function (w, s) {
      if (s.L > 0.95) return 'The copper is full to the brim already.';
      s.L = Math.min(1, s.L + 0.35); return null;
    },
    pudding: function (w, s) {
      if (s.pudIn) return 'The pudding is already in.';
      s.pudIn = true; s.pudAt = s.step;
      if (!boiling(s)) s.off += 2;
      return null;
    },
    baste0: function (w, s) { return baste(s, 0); },
    baste1: function (w, s) { return baste(s, 1); }
  };
  function baste(s, i) {
    var j = s.j[i];
    if (j.pos < 1) return 'It is not at the fire.';
    j.since = 0; return null;
  }
  function boiling(s) { return s.Hc >= 0.45 && s.L >= 0.2; }

  function act(w, s, name) {
    if (s.done) return 'Dinner is served.';
    if (s.hands < 1) return 'Both pairs of hands are busy until the next quarter.';
    var err = ACTIONS[name](w, s);
    if (!err) s.hands -= 1;
    return err;
  }
  function move(w, s, i, pos) {
    if (s.done) return;
    var j = s.j[i];
    j.pos = pos;
    if (pos > 0) j.started = true;
  }

  function advance(w, s) {
    if (s.done) return;
    var ev = [];
    /* the range */
    var target = clamp(0.22 + 0.42 * s.F, 0, 1.05) * w.coal.heat;
    s.H += (0.4 + 0.15 * (w.chimney.draw - 1) * 3) * (target - s.H);
    s.F = Math.max(0, s.F - (0.09 + 0.14 * s.H) * w.coal.burn * w.chimney.draw);
    s.H = clamp(s.H, 0, 1.1);
    /* the copper */
    var tc = clamp(0.15 + 0.6 * s.Cf, 0, 1);
    s.Hc += 0.5 * (tc - s.Hc);
    s.Cf = Math.max(0, s.Cf - (0.1 + 0.1 * s.Hc));
    var b = boiling(s);
    if (s.Hc >= 0.45 && s.L > 0) s.L = Math.max(0, s.L - 0.075);
    if (s.pudIn) {
      if (s.L < 0.12 && !s.dry) { s.dry = true; ev.push('The copper has boiled nearly dry and the pudding cloth has caught on the bottom.'); }
      if (b) s.boil += 0.25;
      else { s.off += 1; ev.push('The copper is off the boil with the pudding in it.'); }
    }
    /* the joints */
    w.joints.forEach(function (J, i) {
      var j = s.j[i];
      if (j.pos >= 1) {
        var I = s.H * DIST[j.pos];
        var eff = Math.min(I, 0.95);
        j.p += 0.25 * (eff / IREF) / J.need;
        j.since += 1;
        j.dryness += 0.02 * I * Math.max(0, j.since - 1);
        var sc = Math.max(0, I - 0.85) * 0.5 * (j.since <= 1 ? 0.35 : 1);
        if (sc > 0.02 && j.scorch < 0.2 && j.scorch + sc >= 0.2) ev.push('The ' + J.kind.name + ' is catching on the fire side.');
        j.scorch += sc;
        j.plate = 0;
      } else if (j.started) {
        j.plate += 1;
        if (j.plate <= 2) j.p += 0.012;
        j.dryness += 0.01;
      }
      j.track.push(j.p);
    });
    s.fireTrack.push(s.H);
    s.step += 1; s.hands = 2;
    if (s.H < 0.35 && s.F < 0.3) ev.push('The fire is going down to nothing.');
    s.log = ev;
    if (s.step >= w.steps) s.done = true;
  }

  /* ---------- judging ---------- */
  function judgeJoint(w, s, i) {
    var J = w.joints[i], j = s.j[i], k = J.kind, lines = [];
    var pts = 35;
    if (!j.started) return { pts: 0, lines: ['Never went to the fire. Cold meat on Christmas Day.'] };
    var p = j.p, d = 0;
    if (p < k.lo) d = (k.lo - p) / (k.poultry ? 0.14 : 0.22);
    else if (p > k.hi) d = (p - k.hi) / 0.3;
    pts *= clamp(1 - d, 0, 1);
    if (p < k.lo) lines.push(k.poultry ? (p < 0.85 ? 'Raw at the bone: it went back to the kitchen.' : 'Pink at the joints. The carver noticed.') : (p < 0.8 ? 'Raw in the middle.' : 'Rather underdone.'));
    else if (p > k.hi) lines.push(p > k.hi + 0.2 ? 'Roasted grey and stringy right through.' : 'A little overdone.');
    else lines.push(k.poultry ? 'Done to the bone and the juice running clear.' : 'Done just right, with gravy in it.');
    var dp = Math.min(12, j.dryness * 22);
    if (dp > 3) lines.push(dp > 8 ? 'Dry: it wanted far more basting.' : 'A little dry outside.');
    var sp = Math.min(14, j.scorch * 26);
    if (sp > 3) lines.push(sp > 8 ? 'Scorched black on the fire side.' : 'Caught in places on the fire side.');
    var pp = j.pos === 0 && j.plate > 4 ? Math.min(10, (j.plate - 4) * 1.5) : 0;
    if (pp > 0) lines.push('It sat on the hot plate for ' + mins(j.plate * 15) + ' and came to table tepid.');
    pts = Math.max(0, pts - dp - sp - pp);
    return { pts: pts, lines: lines };
  }
  function judgePudding(w, s) {
    if (!s.pudIn) return { pts: 0, lines: ['The pudding never went in. There is a cold one from Stir-up Sunday in the larder.'] };
    var pts = 30 * Math.pow(clamp(s.boil / w.pudding, 0, 1), 1.6), lines = [];
    if (s.boil < w.pudding) lines.push('Boiled ' + hrs(s.boil) + ' of the ' + hrs(w.pudding) + ' it wanted: ' + (s.boil < w.pudding * 0.7 ? 'cold and claggy in the middle.' : 'not quite hot through.'));
    else lines.push('Boiled its full ' + hrs(w.pudding) + ' and turned out whole.');
    if (s.off > 0) { pts -= Math.min(14, s.off * 3.5); lines.push(s.off > 2 ? 'It went off the boil and came out heavy as lead.' : 'It went off the boil once and is a little heavy.'); }
    if (s.dry) { pts -= 12; lines.push('It tastes of burnt cloth.'); }
    return { pts: Math.max(0, pts), lines: lines };
  }
  function judge(w, s) {
    var a = judgeJoint(w, s, 0), b = judgeJoint(w, s, 1), c = judgePudding(w, s);
    return { parts: [a, b, c], total: Math.round(a.pts + b.pts + c.pts) };
  }

  /* ---------- the cookery book's way ---------- */
  function bookRun(w) {
    var s = fresh(w);
    var dinnerStep = w.steps;
    var pudStart = dinnerStep - Math.round(w.pudding * 4) - 1;
    var hang = w.joints.map(function (J) { return dinnerStep - Math.ceil(J.need * 4 * 1.08) - 1; });
    while (!s.done) {
      var left = dinnerStep - s.step;
      w.joints.forEach(function (J, i) {
        var j = s.j[i];
        if (!j.started && s.step >= hang[i]) move(w, s, i, 2);
        if (j.started && j.pos > 0 && j.p >= (J.kind.lo + J.kind.hi) / 2 - 0.01) move(w, s, i, 0);
        if (j.started && j.pos === 0 && j.p < J.kind.lo) move(w, s, i, 2);
      });
      if (s.H < 0.7 && s.F < 1.2 && s.S >= 1 && left > 2) act(w, s, 'makeup');
      if (s.step >= pudStart - 3 && (s.pudIn ? s.boil < w.pudding : true)) {
        if (s.Cf < 0.45 && s.hands > 0 && s.S >= 0.5) act(w, s, 'stoke');
        if (s.L < 0.5 && s.hands > 0) act(w, s, 'topup');
      }
      if (!s.pudIn && s.step >= pudStart && boiling(s) && s.hands > 0) act(w, s, 'pudding');
      var order = s.j[0].since >= s.j[1].since ? [0, 1] : [1, 0];
      order.forEach(function (i) { if (s.hands > 0 && s.j[i].pos > 0 && s.j[i].since >= 1) act(w, s, 'baste' + i); });
      if (s.hands > 0 && s.H < 0.8 && s.F > 0.5) act(w, s, 'clear');
      advance(w, s);
    }
    return s;
  }

  /* ---------- words ---------- */
  function clock(m) {
    var h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'pm' : 'am', hh = h % 12 || 12;
    return hh + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap;
  }
  function hourWord(m) {
    var h = Math.floor(m / 60) % 12 || 12, mm = m % 60;
    var n = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][h];
    return mm === 30 ? 'half past ' + n : n + ' o’clock';
  }
  function mins(m) { return m >= 60 ? hrs(m / 60) : m + ' minutes'; }
  function hrs(h) {
    var w = Math.floor(h), q = Math.round((h - w) * 4);
    var f = ['', '¼', '½', '¾'][q];
    if (w === 0) return f ? f + ' hour' : '0 hours';
    return w + f + (w === 1 && !f ? ' hour' : ' hours');
  }
  function doneWord(p) {
    if (p <= 0) return 'raw';
    if (p < 0.15) return 'just warming';
    if (p < 0.3) return 'a quarter done';
    if (p < 0.45) return 'a third done';
    if (p < 0.6) return 'about half done';
    if (p < 0.75) return 'two-thirds done';
    if (p < 0.9) return 'getting on';
    if (p < 0.97) return 'nearly done';
    if (p < 1.06) return 'done';
    if (p < 1.18) return 'well done';
    return 'overdone';
  }
  function fireWord(H) {
    return H < 0.3 ? 'nearly out' : H < 0.5 ? 'low' : H < 0.65 ? 'fair' : H < 0.82 ? 'good and clear' : H < 0.95 ? 'fierce' : 'roaring';
  }

  /* ---------- the page ---------- */
  var dayOffset = 0, world, st, book, flash = '', ended = false;

  function load() {
    var d = dateFor(dayOffset);
    world = build(seedFor(d));
    book = bookRun(world);
    st = fresh(world); ended = false; flash = '';
    var dl = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    $('rWho').textContent = 'Christmas Day, ' + world.year + ' · ' + world.town + ', ' + world.county;
    $('rName').textContent = 'The kitchen at ' + world.house;
    $('rBlurb').innerHTML = esc(world.table) + ' Dinner is at <b>' + esc(hourWord(world.dinner)) + '</b>, and the cook has been up since six.';
    var J = world.joints;
    $('rBook').innerHTML =
      'On the dresser: a <b>' + esc(J[0].kind.name) + '</b> of ' + J[0].weight + ' lb and a <b>' + esc(J[1].kind.name) + '</b> of ' + J[1].weight + ' lb. ' +
      'In the larder: a pudding made on Stir-up Sunday that wants <b>' + esc(hrs(world.pudding)) + '</b> more boiling in the copper. ' +
      'In the coal-hole: <b>' + world.scuttles + ' scuttles</b> of ' + esc(world.coal.name) + '. ' + esc(world.coal.note) + ' The chimney ' + esc(world.chimney.name) + '.';
    $('rRule').innerHTML = esc(J[0].kind.words) + ' ' + esc(J[1].kind.words);
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('bAgain').style.display = 'none';
    render();
  }

  function doAct(name) {
    var e = act(world, st, name);
    flash = e ? e : '';
    render();
  }
  function next(n) {
    for (var k = 0; k < n && !st.done; k++) advance(world, st);
    flash = st.log.join(' ');
    if (st.done) finish();
    render();
  }

  function render() {
    var w = world, s = st;
    var now = START + s.step * 15;
    $('hClock').textContent = clock(now);
    var left = w.dinner - now;
    $('hLeft').textContent = s.done ? 'served' : mins(left);
    $('hFire').textContent = fireWord(s.H);
    $('hFireBox').className = s.H < 0.5 ? 'alarm' : '';
    $('hCoal').textContent = s.S + (s.S === 1 ? ' scuttle' : ' scuttles');
    $('hHands').textContent = s.done ? '—' : s.hands + ' of 2';
    /* joints */
    var jh = '';
    w.joints.forEach(function (J, i) {
      var j = s.j[i];
      var where = j.pos > 0 ? POS[j.pos].toLowerCase() + ' the fire' : j.started ? 'on the hot plate' : 'on the dresser';
      var surf = j.scorch > 0.3 ? 'scorched' : j.scorch > 0.12 ? 'catching' : j.dryness > 0.35 ? 'drying' : 'fine';
      var b = j.pos > 0 ? (j.since === 0 ? 'just basted' : 'basted ' + mins(j.since * 15) + ' ago') : '';
      jh += '<div class="joint"><div class="jhead"><b>' + esc(J.kind.name) + '</b> <small>' + J.weight + ' lb · ' + esc(where) + '</small></div>' +
        '<p class="jstat">' + esc(doneWord(j.p)) + ' · outside ' + surf + (b ? ' · ' + b : '') + '</p>' +
        '<div class="acts tight" role="group" aria-label="Where the ' + esc(J.kind.name) + ' hangs">';
      for (var p = 0; p < 4; p++) {
        var lab = p === 0 ? (j.started ? 'Hot plate' : 'Dresser') : POS[p];
        jh += '<button class="btn small ghost" type="button" data-move="' + i + ':' + p + '" aria-pressed="' + (j.pos === p) + '"' + (s.done ? ' disabled' : '') + '>' + lab + '</button>';
      }
      jh += '<button class="btn small" type="button" data-act="baste' + i + '"' + (s.done || j.pos < 1 || s.hands < 1 ? ' disabled' : '') + '>Baste</button></div></div>';
    });
    $('joints').innerHTML = jh;
    /* the copper */
    var cw = s.Hc < 0.2 ? 'cold' : s.Hc < 0.45 ? 'heating' : s.L < 0.2 ? 'boiling dry!' : 'on the boil';
    var lw = s.L > 0.7 ? 'full' : s.L > 0.45 ? 'two-thirds' : s.L > 0.25 ? 'getting low' : 'very low';
    $('copper').innerHTML = 'Copper <b>' + cw + '</b> · water ' + lw + ' · ' +
      (s.pudIn ? 'pudding in: <b>' + esc(hrs(s.boil)) + '</b> of ' + esc(hrs(w.pudding)) + (s.off ? ' (off the boil ' + s.off + '×)' : '') : 'pudding in the larder, wants ' + esc(hrs(w.pudding)));
    /* hands */
    var dis = s.done || s.hands < 1;
    var ah = '';
    [['makeup', 'Make up the fire', 'a scuttle on the range'], ['clear', 'Clear the bars', 'brighter now, burns faster'],
     ['stoke', 'Stoke the copper', 'half a scuttle'], ['topup', 'Top up the copper', 'boiling water from the kettle'],
     ['pudding', 'Pudding in', s.pudIn ? 'already in' : 'into boiling water']].forEach(function (a) {
      var off = dis || (a[0] === 'pudding' && s.pudIn);
      ah += '<button class="btn small ghost task" type="button" data-act="' + a[0] + '"' + (off ? ' disabled' : '') + '>' + a[1] + '<small>' + a[2] + '</small></button>';
    });
    $('tasks').innerHTML = ah;
    var nx = $('bNext'), nh = $('bHour');
    nx.disabled = nh.disabled = s.done;
    nx.textContent = s.step === w.steps - 1 ? 'Ring for dinner →' : 'Next quarter →';
    $('msg').innerHTML = flash ? esc(flash) : '';
    draw();
  }

  function finish() {
    if (ended) return; ended = true;
    var you = judge(world, st), bk = judge(world, book);
    var names = [world.joints[0].kind.name, world.joints[1].kind.name, 'pudding'];
    var rows = '';
    for (var i = 0; i < 3; i++) {
      rows += '<tr><td><b>' + esc(names[i]) + '</b><br>' + esc(you.parts[i].lines.join(' ')) + '</td><td class="n">' + Math.round(you.parts[i].pts) + '</td><td class="n">' + Math.round(bk.parts[i].pts) + '</td></tr>';
    }
    rows += '<tr class="tot"><td>Out of 100</td><td class="n">' + you.total + '</td><td class="n">' + bk.total + '</td></tr>';
    var v = $('verdict');
    var good = you.total >= bk.total - 3;
    v.className = 'verdict ' + (good ? 'good' : 'warn');
    var head = you.total >= 90 ? 'The master sent his compliments down to the kitchen.' : you.total >= 75 ? 'A good dinner, and nobody said otherwise.' : you.total >= 55 ? 'It was eaten. Some of it was praised.' : 'There was a good deal of bread and cheese at that table.';
    v.innerHTML = '<p><b>' + esc(head) + '</b> You scored ' + you.total + '; the cookery book, followed to the letter in the same kitchen with the same coal, scored ' + bk.total + '.</p>' +
      '<table class="card"><tr><th>Dish</th><th class="n">You</th><th class="n">Book</th></tr>' + rows + '</table>';
    var r = $('reveal');
    r.style.display = '';
    r.innerHTML = '<h5>The morning, quarter by quarter</h5><canvas id="chart" width="640" height="240" aria-label="A chart of the morning. The fire as a shaded band, and each joint’s progress towards done as a line: yours solid, the cookery book’s dashed. The band between the two dotted lines is done right."></canvas>' +
      '<p>The shaded band is your fire. Solid lines are your joints, dashed lines the book&rsquo;s: it hangs each joint at middle distance a quarter of an hour to the pound before dinner and a little over, makes up the fire whenever it falls below good, bastes whichever joint has gone longest, and lights the copper an hour before the pudding goes in.</p>';
    chart(you, bk);
    $('bAgain').style.display = '';
  }

  function chart() {
    var c = $('chart'); if (!c) return;
    var x = c.getContext('2d'), Wc = c.width, Hc = c.height, w = world;
    var L = 34, R = 12, T = 12, B = 26, n = w.steps;
    function X(i) { return L + (Wc - L - R) * i / n; }
    function Y(p) { return T + (Hc - T - B) * (1 - clamp(p, 0, 1.4) / 1.4); }
    x.fillStyle = '#070a12'; x.fillRect(0, 0, Wc, Hc);
    x.fillStyle = 'rgba(255,140,60,.22)';
    x.beginPath(); x.moveTo(X(0), Y(0));
    st.fireTrack.forEach(function (h, i) { x.lineTo(X(i + 1), Y(h * 0.9)); });
    x.lineTo(X(st.fireTrack.length), Y(0)); x.fill();
    x.strokeStyle = 'rgba(233,238,243,.25)'; x.setLineDash([2, 4]);
    [1, 0.92].forEach(function (v) { x.beginPath(); x.moveTo(L, Y(v)); x.lineTo(Wc - R, Y(v)); x.stroke(); });
    var cols = ['#f2d36b', '#ff8f70'];
    [st, book].forEach(function (s, k) {
      x.setLineDash(k ? [6, 5] : []);
      s.j.forEach(function (j, i) {
        x.strokeStyle = cols[i]; x.lineWidth = k ? 1.5 : 2.2; x.beginPath(); x.moveTo(X(0), Y(0));
        j.track.forEach(function (p, t) { x.lineTo(X(t + 1), Y(p)); });
        x.stroke();
      });
    });
    x.setLineDash([]); x.lineWidth = 1;
    x.fillStyle = 'rgba(233,238,243,.6)'; x.font = '600 10px ui-monospace,Menlo,monospace'; x.textAlign = 'center';
    for (var i = 0; i <= n; i += 4) x.fillText(clock(START + i * 15).replace(':00', ''), X(i), Hc - 8);
    x.textAlign = 'left';
    x.fillStyle = cols[0]; x.fillText(w.joints[0].kind.name.toUpperCase(), L + 4, T + 10);
    x.fillStyle = cols[1]; x.fillText(w.joints[1].kind.name.toUpperCase(), L + 4, T + 24);
    x.fillStyle = 'rgba(233,238,243,.6)'; x.textAlign = 'right'; x.fillText('DONE', L - 4, Y(1) + 3);
  }

  /* ---------- the kitchen picture ---------- */
  var cv, ctx, CW = 640, CH = 380, tick = 0;
  var COLX = [470, 395, 325, 255], ROWY = [140, 262];

  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(c1, c2, t) {
    return 'rgb(' + Math.round(lerp(c1[0], c2[0], t)) + ',' + Math.round(lerp(c1[1], c2[1], t)) + ',' + Math.round(lerp(c1[2], c2[2], t)) + ')';
  }
  function meatColour(p, sc) {
    var raw = [214, 150, 140], gold = [196, 128, 58], brown = [110, 62, 26];
    var c = p < 0.8 ? mix(raw, gold, clamp(p / 0.8, 0, 1)) : mix(gold, brown, clamp((p - 0.8) / 0.6, 0, 1));
    return c;
  }

  function draw() {
    if (!ctx) return;
    var w = world, s = st, x = ctx;
    var t = tick / 60;
    /* wall */
    x.fillStyle = '#1b1411'; x.fillRect(0, 0, CW, CH);
    x.strokeStyle = 'rgba(255,255,255,.035)'; x.lineWidth = 1;
    for (var yy = 8; yy < CH - 50; yy += 14) {
      x.beginPath(); x.moveTo(0, yy); x.lineTo(CW, yy); x.stroke();
      for (var xx = (yy / 14) % 2 ? 0 : 20; xx < CW; xx += 40) { x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx, yy + 14); x.stroke(); }
    }
    /* flagstone floor */
    x.fillStyle = '#16181d'; x.fillRect(0, CH - 50, CW, 50);
    /* heat glow across the floor */
    var gl = x.createRadialGradient(115, 235, 10, 115, 235, 120 + 260 * s.H);
    gl.addColorStop(0, 'rgba(255,140,50,' + (0.35 * s.H).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(255,140,50,0)');
    x.fillStyle = gl; x.fillRect(0, 0, CW, CH);
    /* the range */
    x.fillStyle = '#0d0e11'; x.fillRect(22, 70, 190, 270);
    x.fillStyle = '#2a2d33'; x.fillRect(14, 62, 206, 12); /* mantel */
    x.fillStyle = '#1f2228'; x.fillRect(30, 300, 174, 40); /* hob / oven door line */
    x.fillStyle = '#25282e'; x.fillRect(30, 96, 40, 200); x.fillRect(164, 96, 40, 200); /* boiler and oven cheeks */
    /* the fire basket */
    var fx = 76, fy = 140, fw = 84, fh = 120;
    var fg = x.createLinearGradient(0, fy + fh, 0, fy);
    var hot = clamp(s.H, 0, 1.1);
    fg.addColorStop(0, 'rgba(255,' + Math.round(90 + 90 * hot) + ',30,' + (0.25 + 0.7 * hot).toFixed(2) + ')');
    fg.addColorStop(1, 'rgba(255,60,10,' + (0.05 + 0.2 * hot).toFixed(2) + ')');
    x.fillStyle = '#060607'; x.fillRect(fx, fy, fw, fh);
    x.fillStyle = fg; x.fillRect(fx, fy + fh * (0.55 - 0.35 * hot), fw, fh * (0.45 + 0.35 * hot));
    for (var f = 0; f < 7; f++) {
      var ph = Math.sin(t * 6 + f * 1.7) * 0.5 + 0.5;
      var fl = (16 + 40 * hot) * (0.6 + 0.4 * ph);
      x.fillStyle = 'rgba(255,' + Math.round(150 + 80 * ph) + ',60,' + (0.25 + 0.5 * hot).toFixed(2) + ')';
      var bx = fx + 6 + f * 12;
      x.beginPath(); x.moveTo(bx - 5, fy + fh * 0.62); x.quadraticCurveTo(bx + 2 * Math.sin(t * 5 + f), fy + fh * 0.62 - fl, bx + 5, fy + fh * 0.62); x.fill();
    }
    x.strokeStyle = '#3b3f47'; x.lineWidth = 3;
    for (var bb = fy + 18; bb < fy + fh; bb += 16) { x.beginPath(); x.moveTo(fx - 2, bb); x.lineTo(fx + fw + 2, bb); x.stroke(); }
    x.lineWidth = 1;
    /* the jack bar */
    x.fillStyle = '#4a3a24'; x.fillRect(230, 52, 260, 6);
    /* distance marks */
    x.font = '600 10px ui-monospace,Menlo,monospace'; x.textAlign = 'center';
    ['NEAR', 'MIDDLE', 'FAR', ''].forEach(function (lab, k) {
      if (!lab) return;
      x.fillStyle = 'rgba(233,238,243,.35)'; x.fillText(lab, COLX[3 - k], CH - 20);
    });
    /* dripping pan */
    x.fillStyle = '#3a3c42'; x.fillRect(228, 318, 196, 10);
    /* the dresser */
    x.fillStyle = '#3b2a1a'; x.fillRect(440, 200, 70, 8); x.fillRect(446, 208, 6, 92); x.fillRect(498, 208, 6, 92);
    x.fillStyle = 'rgba(233,238,243,.35)'; x.fillText('DRESSER', 475, CH - 20);
    /* joints */
    w.joints.forEach(function (J, i) {
      var j = s.j[i];
      var cx = COLX[j.pos], cy = ROWY[i];
      var onFire = j.pos > 0;
      var sz = 14 + J.weight * 1.3;
      if (!onFire) { cy = j.started ? 176 + i * 2 : 190; cx = 460 + i * 30; sz *= 0.7; }
      if (onFire) {
        x.strokeStyle = 'rgba(200,180,120,.5)'; x.beginPath(); x.moveTo(cx, 58); x.lineTo(cx, cy - sz - 16); x.stroke();
        x.fillStyle = '#b08a3a'; x.fillRect(cx - 6, cy - sz - 30, 12, 16); /* the bottle jack */
      }
      var turn = onFire ? Math.cos(t * 1.4 + i) : 1;
      x.save(); x.translate(cx, cy); x.scale(0.75 + 0.25 * Math.abs(turn), 1);
      x.fillStyle = meatColour(j.p, j.scorch);
      x.beginPath();
      if (J.kind.poultry) x.ellipse(0, 0, sz * 0.8, sz, 0, 0, 7);
      else x.ellipse(0, 0, sz * 0.95, sz * 0.75, 0, 0, 7);
      x.fill();
      if (j.scorch > 0.08) {
        x.fillStyle = 'rgba(20,10,5,' + clamp(j.scorch * 1.6, 0, 0.85).toFixed(2) + ')';
        x.beginPath(); x.ellipse(-sz * 0.35 * turn, 0, sz * 0.35, sz * 0.55, 0, 0, 7); x.fill();
      }
      if (onFire && j.since === 0) { x.fillStyle = 'rgba(255,240,200,.35)'; x.beginPath(); x.ellipse(sz * 0.2, -sz * 0.3, sz * 0.25, sz * 0.15, 0.4, 0, 7); x.fill(); }
      x.restore();
      if (onFire && Math.sin(t * 3 + i * 2) > 0.85) { x.fillStyle = 'rgba(240,200,120,.8)'; x.fillRect(cx - 1, cy + sz + 4 + ((t * 80) % 30), 2, 4); }
      x.fillStyle = 'rgba(233,238,243,.75)'; x.font = '600 10px ui-monospace,Menlo,monospace';
      x.fillText(J.kind.name.split(' ')[0].toUpperCase(), cx, cy + sz + (onFire ? 16 : 12));
    });
    /* the copper */
    var kx = 570, ky = 230;
    x.fillStyle = '#3a2a22'; x.fillRect(kx - 50, ky - 20, 100, 110);
    x.fillStyle = '#b8693a'; x.beginPath(); x.ellipse(kx, ky - 20, 46, 12, 0, 0, 7); x.fill();
    x.fillStyle = '#7a3f20'; x.beginPath(); x.ellipse(kx, ky - 20, 38, 8, 0, 0, 7); x.fill();
    var cg = x.createRadialGradient(kx, ky + 66, 2, kx, ky + 66, 30);
    cg.addColorStop(0, 'rgba(255,130,40,' + (0.85 * s.Hc).toFixed(2) + ')'); cg.addColorStop(1, 'rgba(255,130,40,0)');
    x.fillStyle = '#0b0b0d'; x.fillRect(kx - 16, ky + 56, 32, 20);
    x.fillStyle = cg; x.fillRect(kx - 30, ky + 40, 60, 50);
    if (boiling(s)) {
      for (var q = 0; q < 5; q++) {
        var yy2 = ky - 34 - ((t * 30 + q * 22) % 110);
        var a = 0.25 * (1 - ((t * 30 + q * 22) % 110) / 110);
        x.fillStyle = 'rgba(220,225,235,' + a.toFixed(3) + ')';
        x.beginPath(); x.arc(kx - 16 + q * 8 + Math.sin(t + q) * 6, yy2, 9 + q, 0, 7); x.fill();
      }
    }
    /* water gauge */
    x.fillStyle = '#0b0e14'; x.fillRect(kx + 56, ky - 20, 8, 100);
    x.fillStyle = s.L < 0.25 ? '#ff8f70' : '#7fc4ff'; x.fillRect(kx + 56, ky - 20 + 100 * (1 - s.L), 8, 100 * s.L);
    if (s.pudIn) {
      x.fillStyle = '#e8dcc0'; x.beginPath(); x.arc(kx, ky - 26 + Math.sin(t * 4) * 1.5, 9, Math.PI, 0); x.fill();
    }
    x.fillStyle = 'rgba(233,238,243,.35)'; x.fillText('COPPER', kx, CH - 20);
    /* the clock */
    x.textAlign = 'left'; x.font = '600 11px ui-monospace,Menlo,monospace'; x.fillStyle = 'rgba(233,238,243,.75)';
    x.fillText((clock(START + s.step * 15) + '  ·  DINNER AT ' + clock(w.dinner)).toUpperCase(), 12, 22);
  }

  function frame() {
    tick++;
    draw();
    if (!reduce) requestAnimationFrame(frame);
  }
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function start() {
    cv = $('kitchen'); ctx = cv.getContext('2d');
    document.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.act) doAct(b.dataset.act);
      else if (b.dataset.move) { var m = b.dataset.move.split(':'); move(world, st, +m[0], +m[1]); flash = ''; render(); }
    });
    $('bNext').addEventListener('click', function () { next(1); });
    $('bHour').addEventListener('click', function () { next(4); });
    $('bAgain').addEventListener('click', function () { load(); window.scrollTo({ top: $('kitchen').getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' }); });
    $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); });
    $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); });
    $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); });
    load();
    if (!reduce) requestAnimationFrame(frame);
  }

  window.__roast = { build: build, fresh: fresh, act: act, move: move, advance: advance, judge: judge, bookRun: bookRun, seedFor: seedFor, dateFor: dateFor };
  start();
})();
