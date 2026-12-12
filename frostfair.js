/* Drift — The Frost Fair
   The Thames has frozen above London Bridge and the town has walked out onto it. Each day of the fair, pitch a booth
   on one of four stretches of ice, buy in stock, trade, and at dusk decide whether to leave the booth standing or carry
   it ashore. The day’s number picks the winter, the trade, the ice and every day’s weather. No dice after that. */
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
    var h = s ^ 0x85ebca6b;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0xf0f7ea) >>> 0;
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

  /* pounds, shillings and pence, from pence */
  function lsd(p) {
    var neg = p < 0;
    p = Math.round(Math.abs(p) * 2) / 2;
    var L = Math.floor(p / 240), s = Math.floor((p % 240) / 12), d = p % 12, out = [];
    if (L) out.push('£' + L);
    if (s) out.push(s + 's');
    if (d || !out.length) out.push((d % 1 ? (Math.floor(d) || '') + '½' : d) + 'd');
    return (neg ? '−' : '') + out.join(' ');
  }

  /* ---------- the winters, the trades, the ice ---------- */
  var WINTERS = [
    { y: 1683, m: 11, d: 27, name: 'the Great Frost of 1683–84', wx: { hard: 5, frost: 4, still: 2 } },
    { y: 1716, m: 0, d: 9, name: 'the frost of 1715–16', wx: { hard: 3, frost: 4, still: 2 } },
    { y: 1740, m: 0, d: 8, name: 'the Great Frost of 1739–40', wx: { hard: 5, frost: 3, still: 2 } },
    { y: 1788, m: 11, d: 29, name: 'the frost of 1788–89', wx: { hard: 3, frost: 4, still: 3 } },
    { y: 1814, m: 0, d: 31, name: 'the last frost fair, 1814', wx: { hard: 2, frost: 4, still: 3 } }
  ];
  var TRADES = {
    purl: { name: 'hot purl, gin and brandy', unit: 'cups', price: 2, cost: 1, load: 40, share: 0.5, cold: true, strike: 12 },
    ginger: { name: 'gingerbread, hot codlins and toys', unit: 'pieces', price: 1.5, cost: 0.75, load: 50, share: 0.6, cold: false, strike: 12 },
    press: { name: 'a printing press: names printed on the Thames', unit: 'cards', price: 6, cost: 1.5, load: 12, share: 0.09, cold: false, strike: 36 }
  };
  var PITCHES = [
    { name: 'Temple Stairs', short: 'Stairs', crowd: 0.65, rent: 6, g: 1.1, m: 0.7, x: 34, y: 78, w: 150, h: 64,
      blurb: 'hard by the north bank, thick and slow to rot, but out of the way' },
    { name: 'Freezing Street', short: 'Street', crowd: 1.35, rent: 24, g: 0.9, m: 1.0, x: 168, y: 156, w: 236, h: 58,
      blurb: 'the street of booths from the Temple to Southwark, where everybody walks' },
    { name: 'Queenhithe channel', short: 'Channel', crowd: 1.0, rent: 12, g: 0.7, m: 1.3, x: 286, y: 232, w: 160, h: 50,
      blurb: 'over the old run of the stream, cheaper, thinner, always a little soft' },
    { name: 'Bridge ice', short: 'Bridge', crowd: 1.1, rent: 12, g: 1.3, m: 1.5, x: 462, y: 74, w: 104, h: 210,
      blurb: 'floes jammed against the starlings and frozen solid, until the tide gets under them' }
  ];
  var WX = {
    hard: { name: 'hard frost, bright and still', ice: 1.1, crowd: 1.0, cold: 1.35, col: '#cfe3ff', sky: '❄' },
    frost: { name: 'frost', ice: 0.55, crowd: 1.1, cold: 1.15, col: '#86a9cf', sky: '✳' },
    still: { name: 'grey and still', ice: -0.4, crowd: 0.9, cold: 1.0, col: '#8b95a3', sky: '☁' },
    thaw: { name: 'thaw, wind south-west', ice: -2.4, crowd: 0.55, cold: 0.8, col: '#e3c76b', sky: '≈' },
    rain: { name: 'rain', ice: -3.4, crowd: 0.3, cold: 0.7, col: '#6fa0d8', sky: '☂' }
  };
  var SIGNS = {
    cold: ['the stars are sharp and the smoke goes straight up', 'the wind is in the north-east and the old men are cheerful',
      'rooks high and quiet, ice ringing under a boot'],
    warm: ['a ring round the moon and the wind backing south-west', 'the gutters dripping at noon and the rooks low',
      'a smell of the sea coming up on the flood tide'],
    none: ['a grey lid on the sky and nothing to read in it', 'the watermen argue and agree on nothing']
  };
  var NAMES = ['Ned Halsey', 'Jacob Ware', 'Sam Toovey', 'Will Rumbold', 'Tom Fenner', 'Kit Ladd', 'Joe Prickett', 'Dick Mabey'];
  var SAYINGS = [
    '“The river gives you a street for a fortnight and takes it back in a night.”',
    '“Strike the booth when the wind goes soft, not when the ice does.”',
    '“Ice that rings will bear a coach. Ice that sings is talking about leaving.”',
    '“A waterman with no water must sell something else.”',
    '“Sunday on the ice is worth a week on the stairs.”'
  ];
  var DAYS = 14, BREAK = 3, BOOTH = 360, BASE = 200, WAGE = 8;
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(d) { return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; }
  function warmW(w) { return w === 'thaw' || w === 'rain'; }

  function makeFair(seed) {
    var R = rng(seed);
    var wi = WINTERS[Math.floor(R() * WINTERS.length)];
    var tk = pick(R, { purl: 4, ginger: 3, press: 2 });
    var F = {
      winter: wi, trade: tk, T: TRADES[tk],
      who: NAMES[Math.floor(R() * NAMES.length)],
      saying: SAYINGS[Math.floor(R() * SAYINGS.length)],
      thawDay: 6 + Math.floor(R() * 7),
      h0: [], days: []
    };
    var base = 4.5 + R() * 3;
    F.h0 = [base + 1.5 + R(), base + R() * 0.8, base - 1 - R() * 0.8, base + 0.5 + R() * 1.5].map(function (h) { return Math.round(h * 10) / 10; });
    var d = new Date(wi.y, wi.m, wi.d, 12);
    for (var i = 0; i < DAYS; i++) {
      var w;
      if (i < F.thawDay) {
        w = pick(R, wi.wx);
        if (i > 1 && R() < 0.09) w = 'thaw';
      } else {
        w = pick(R, { thaw: 5, rain: 3, still: 1, frost: 1 });
      }
      F.days.push({ w: w, date: new Date(d.getTime()), sunday: d.getDay() === 0, sat: d.getDay() === 6 });
      d.setDate(d.getDate() + 1);
    }
    /* what the watermen read in the sky each evening: right three times in four */
    for (i = 0; i < DAYS; i++) {
      var nx = F.days[i + 1], truth = !nx ? 'none' : warmW(nx.w) ? 'warm' : nx.w === 'still' ? 'none' : 'cold';
      var sign = truth;
      if (R() < 0.25) sign = truth === 'warm' ? (R() < 0.5 ? 'none' : 'cold') : truth === 'cold' ? (R() < 0.5 ? 'none' : 'warm') : (R() < 0.5 ? 'cold' : 'warm');
      F.days[i].sign = sign;
      F.days[i].signText = SIGNS[sign][Math.floor(R() * SIGNS[sign].length)];
    }
    return F;
  }

  function fresh(F) {
    return { day: 0, net: 0, take: 0, spent: 0, rent: 0, porters: 0, lost: 0, booths: 0, stock: 0, pitch: -1, standing: false,
      h: F.h0.slice(), broken: [false, false, false, false], brokeOn: [-1, -1, -1, -1], hist: [], over: false, salvage: 0 };
  }
  function iceChange(w, p, h) { var x = WX[w].ice; return x > 0 ? x * PITCHES[p].g * Math.max(0.1, 1 - h / 13) : x * PITCHES[p].m; }
  function novelty(i) { return 0.75 + 0.45 * Math.min(1, i / 3) - 0.025 * i; }
  function demandFor(F, S, p, setup) {
    var day = F.days[S.day], W = WX[day.w], T = F.T;
    var dow = day.sunday ? 1.6 : day.sat ? 1.2 : 1;
    var crowd = BASE * PITCHES[p].crowd * W.crowd * dow * novelty(S.day) * (setup ? 0.8 : 1);
    return Math.floor(crowd * T.share * (T.cold ? W.cold : 1));
  }
  function needsSetup(S, p) { return !(S.standing && S.pitch === p); }
  function fairOpen(S) { return S.broken.some(function (b) { return !b; }); }

  /* ---------- one day ---------- */
  function step(F, S, dec) {
    var day = F.days[S.day], T = F.T, p = dec.pitch, r = { day: S.day, w: day.w, pitch: p, events: [] };
    var setup = needsSetup(S, p);
    if (S.standing && S.pitch !== p) { S.porters += T.strike; S.net -= T.strike; r.events.push('moved'); }
    var buy = dec.loads * T.load;
    S.stock += buy; S.spent += buy * T.cost; S.net -= buy * T.cost;
    S.rent += PITCHES[p].rent; S.net -= PITCHES[p].rent;
    var want = demandFor(F, S, p, setup), sold = Math.min(S.stock, want);
    S.stock -= sold; S.take += sold * T.price; S.net += sold * T.price;
    r.sold = sold; r.want = want; r.bought = buy; r.setup = setup;
    S.pitch = p;

    /* the day’s half of the weather */
    var i;
    for (i = 0; i < 4; i++) if (!S.broken[i]) S.h[i] = Math.max(0, S.h[i] + 0.5 * iceChange(day.w, i, S.h[i]));
    for (i = 0; i < 4; i++) if (!S.broken[i] && S.h[i] < BREAK) {
      S.broken[i] = true; S.brokeOn[i] = S.day;
      if (i === p) {
        r.events.push('dusk');
        S.lost += BOOTH + S.stock * T.cost; S.net -= BOOTH; S.booths++;
        S.stock = 0; S.pitch = -1; S.standing = false;
      }
    }
    /* night: leave it or carry it ashore */
    if (S.pitch >= 0) {
      if (dec.strike) { S.standing = false; S.porters += T.strike; S.net -= T.strike; r.events.push('struck'); }
      else S.standing = true;
    }
    var nx = F.days[S.day + 1];
    if (nx) {
      for (i = 0; i < 4; i++) if (!S.broken[i]) S.h[i] = Math.max(0, S.h[i] + 0.5 * iceChange(nx.w, i, S.h[i]));
      for (i = 0; i < 4; i++) if (!S.broken[i] && S.h[i] < BREAK) {
        S.broken[i] = true; S.brokeOn[i] = S.day + 0.5;
        if (i === S.pitch && S.standing) {
          r.events.push('night');
          S.lost += BOOTH + S.stock * T.cost; S.net -= BOOTH; S.booths++;
          S.stock = 0; S.pitch = -1; S.standing = false;
        } else if (i === S.pitch) S.pitch = -1;
      }
    }
    r.net = S.net;
    S.hist.push(r);
    S.day++;
    if (S.day >= DAYS || !fairOpen(S)) finish(F, S);
    return r;
  }
  function finish(F, S) {
    S.over = true;
    S.salvage = Math.round(S.stock * F.T.cost * 0.5);
    S.net += S.salvage;
  }

  /* an old waterman’s rules: the Street while it is thick, otherwise the thickest ice; buy for the crowd you expect;
     leave the booth up on a frosty night and strike it on any other */
  function oldHand(F, S) {
    var p = -1, best = -1, i;
    if (!S.broken[1] && S.h[1] >= 6) p = 1;
    else for (i = 0; i < 4; i++) if (!S.broken[i] && S.h[i] > best) { best = S.h[i]; p = i; }
    var want = demandFor(F, S, p, needsSetup(S, p));
    var loads = Math.max(0, Math.min(4, Math.ceil((want - S.stock) / F.T.load)));
    var w = F.days[S.day].w;
    return { pitch: p, loads: loads, strike: !(w === 'hard' || w === 'frost') };
  }
  function simulate(F, policy) {
    var s = fresh(F);
    while (!s.over) step(F, s, policy(F, s));
    return s;
  }
  function neverNet(F) {
    var s = fresh(F), days = 0;
    while (!s.over) { days++; step(F, s, { pitch: firstOpen(s), loads: 0, strike: true }); }
    return { days: days, net: days * WAGE };
  }
  function firstOpen(S) {
    var best = -1, p = 0;
    for (var i = 0; i < 4; i++) if (!S.broken[i] && S.h[i] > best) { best = S.h[i]; p = i; }
    return p;
  }

  /* ---------- the page ---------- */
  var offset = 0, F, S, OLD, NEVER, hover = -1, sel = 1, loads = 2, last = null;
  var cv = $('fair'), ctx = cv.getContext('2d');
  var CW = cv.width, CY0 = 344;

  function newGame() {
    var d = dateFor(offset);
    F = makeFair(seedFor(d));
    OLD = simulate(F, oldHand);
    NEVER = neverNet(F);
    $('dayOut').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
      (offset === 0 ? ' · today' : '');
    $('rWho').textContent = 'The Thames above London Bridge · ' + F.winter.name;
    $('rName').textContent = F.who + '’s booth';
    $('rBlurb').innerHTML = 'The river has stopped. <b>' + F.who + '</b> is a waterman with a frozen-in wherry and no fares, so ' +
      'he has knocked up a booth of oars and sailcloth and will sell <b>' + F.T.name + '</b> on the ice. A booth costs <b>' +
      lsd(BOOTH) + '</b> to build again if the river takes it; a load of stock is ' + F.T.load + ' ' + F.T.unit + ' at ' +
      lsd(F.T.load * F.T.cost) + ', sold at ' + lsd(F.T.price) + ' apiece' +
      '. How long the frost will hold, nobody can say.';
    $('rBook').textContent = F.saying + ' — ' + F.who;
    restart();
  }
  function restart() {
    S = fresh(F);
    sel = 1; loads = 2; last = null;
    $('msg').innerHTML = '';
    $('verdict').innerHTML = '';
    $('verdict').className = 'verdict';
    $('reveal').style.display = 'none';
    $('bAgain').style.display = 'none';
    buildPitches();
    render();
  }

  function buildPitches() {
    var box = $('pitches');
    box.innerHTML = '';
    PITCHES.forEach(function (P, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ghost pitch';
      b.id = 'p' + i;
      b.addEventListener('click', function () { choose(i); });
      box.appendChild(b);
    });
    var lb = $('loads');
    lb.innerHTML = '';
    for (var n = 0; n <= 4; n++) (function (n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ghost load';
      b.id = 'l' + n;
      b.addEventListener('click', function () { if (!S.over) { loads = n; render(); } });
      lb.appendChild(b);
    })(n);
  }
  function choose(i) {
    if (S.over || S.broken[i]) return;
    sel = i;
    render();
  }

  function advice() {
    var day = F.days[S.day], out = [], P = PITCHES[sel];
    var setup = needsSetup(S, sel), want = demandFor(F, S, sel, setup), have = S.stock + loads * F.T.load;
    var dusk = S.h[sel] + 0.5 * iceChange(day.w, sel, S.h[sel]);
    out.push('At <b>' + P.name + '</b> the crowd should want about <i>' + want + ' ' + F.T.unit + '</i>' +
      (day.sunday ? ' (it is Sunday, and all London is on the ice)' : '') + '; you will have ' + have + '.');
    if (setup && S.day > 0) out.push('The booth has to be ' + (S.standing ? 'carried over from ' + PITCHES[S.pitch].name + ' (' + lsd(F.T.strike) + ' to the porters)' : 'set up again from the stairs') +
      ', which costs you the first of the crowd.');
    if (dusk < BREAK) out.push('<b>The ice here will not last the day</b>: ' + num(S.h[sel]) + ' in now, about ' + num(Math.max(0, dusk)) + ' by dusk in a ' + WX[day.w].name.split(',')[0] + '.');
    else if (dusk < BREAK + 1.8) out.push('By dusk this ice will be about <i>' + num(dusk) + ' in</i>. One soft night could finish it.');
    if (S.day < DAYS - 1) out.push('Evening sky: ' + day.signText + '.');
    return out.join(' ');
  }

  function render() {
    var day = F.days[Math.min(S.day, DAYS - 1)];
    $('hWhen').textContent = S.over ? 'Fair over' : 'Day ' + (S.day + 1) + ' · ' + fmtDate(day.date);
    $('hSky').textContent = S.over ? '—' : WX[day.w].name;
    $('hSkyBox').className = !S.over && warmW(day.w) ? 'alarm' : '';
    var mine = S.pitch >= 0 ? PITCHES[S.pitch].short + ' · ' + num(S.h[S.pitch]) + ' in' + (S.standing ? ', standing' : '') : 'ashore';
    $('hBooth').textContent = mine;
    $('hBoothBox').className = S.pitch >= 0 && S.h[S.pitch] < BREAK + 2 ? 'alarm' : '';
    $('hPurse').textContent = lsd(S.net) + (S.stock ? ' · ' + S.stock + ' ' + F.T.unit : '');
    $('hPurseBox').className = S.net < 0 ? 'alarm' : '';
    PITCHES.forEach(function (P, i) {
      var b = $('p' + i);
      b.disabled = S.over || S.broken[i];
      b.setAttribute('aria-pressed', String(!S.over && sel === i));
      b.innerHTML = (i + 1) + ' · ' + P.name + '<small>' + (S.broken[i] ? 'open water' : num(S.h[i]) + ' in · rent ' + lsd(P.rent) + ' · trade ×' + P.crowd) + '</small>';
    });
    for (var n = 0; n <= 4; n++) {
      var lb = $('l' + n);
      lb.disabled = S.over;
      lb.setAttribute('aria-pressed', String(!S.over && loads === n));
      lb.innerHTML = n + (n === 1 ? ' load' : ' loads') + '<small>' + (n ? lsd(n * F.T.load * F.T.cost) : 'sell what is left') + '</small>';
    }
    $('bStay').disabled = $('bStrike').disabled = S.over;
    $('bStay').querySelector('small').textContent = 'free, and the booth is ready at first light';
    $('bStrike').querySelector('small').textContent = lsd(F.T.strike) + ' to the porters; tomorrow starts slow';
    $('plan').innerHTML = S.over ? 'The fair is over.' : advice();
    draw();
    if (S.over) verdict();
  }

  function go(strike) {
    if (S.over) return;
    if (S.broken[sel]) sel = firstOpen(S);
    var r = step(F, S, { pitch: sel, loads: loads, strike: strike });
    last = r;
    var P = PITCHES[r.pitch], t = [];
    t.push('<b>' + fmtDate(F.days[r.day].date) + '</b>, ' + WX[r.w].name + ': sold <b>' + r.sold + '</b> of ' + r.want + ' wanted at ' + P.name + '.');
    if (r.sold === r.want && r.want > 0 && S.stock === 0) t.push('Sold out; there were more who would have bought.');
    if (r.events.indexOf('dusk') >= 0) t.push('<b>At dusk the ice at ' + P.name + ' parted with a noise like a gun.</b> You got ashore with the takings; the booth and the stock went down the river.');
    if (r.events.indexOf('night') >= 0) t.push('<b>In the night the ice at ' + P.name + ' went out on the ebb, and the booth with it.</b>');
    for (var i = 0; i < 4; i++) if (i !== r.pitch && S.brokeOn[i] >= r.day && S.brokeOn[i] < r.day + 1) t.push('The ice at ' + PITCHES[i].name + ' has gone to open water.');
    if (S.pitch >= 0 && !S.broken[S.pitch]) sel = S.pitch; else if (!S.over) sel = firstOpen(S);
    loads = S.over ? 0 : Math.min(loads, 4);
    $('msg').innerHTML = t.join(' ');
    render();
  }

  function verdict() {
    var me = S.net, old = OLD.net, nv = NEVER.net, v = $('verdict');
    var good = me >= old;
    v.className = 'verdict ' + (good ? 'good' : 'warn');
    v.innerHTML = '<p>The fair lasted <b>' + S.hist.length + ' day' + (S.hist.length === 1 ? '' : 's') + '</b>. ' + F.who + ' cleared <b>' + lsd(me) +
      '</b>' + (S.booths ? ', having lost ' + S.booths + (S.booths === 1 ? ' booth' : ' booths') + ' to the river' : '') + '.</p>' +
      '<p>An old waterman&rsquo;s rules on the same ice and the same weather cleared <b>' + lsd(old) + '</b>' +
      (OLD.booths ? ' (and lost ' + OLD.booths + ' booth' + (OLD.booths === 1 ? '' : 's') + ')' : '') + '. Never going on the ice at all, and taking ' +
      lsd(WAGE) + ' a day for laying planks at the stairs, would have made <b>' + lsd(nv) + '</b>.</p>' +
      '<p>' + (me > old ? 'You beat the old rules.' : me === old ? 'You matched the old rules to the penny.' : me > nv ? 'Better than staying ashore, short of the old rules.' : 'The planks would have paid better.') + '</p>';
    var rows = S.hist.map(function (h) {
      var d = F.days[h.day];
      return '<tr><td>' + fmtDate(d.date) + '</td><td>' + WX[h.w].name.split(',')[0] + '</td><td>' + PITCHES[h.pitch].short +
        (h.events.indexOf('dusk') >= 0 || h.events.indexOf('night') >= 0 ? ' · lost' : h.events.indexOf('struck') >= 0 ? ' · struck' : '') +
        '</td><td class="n">' + h.sold + '/' + h.want + '</td><td class="n">' + lsd(h.net) + '</td></tr>';
    }).join('');
    var R = $('reveal');
    R.style.display = '';
    R.innerHTML = '<h5>The fair, day by day</h5><table class="card"><tr><th>Day</th><th>Weather</th><th>Booth</th><th style="text-align:right">Sold</th><th style="text-align:right">Purse</th></tr>' + rows +
      '<tr class="tot"><td colspan="4">Takings ' + lsd(S.take) + ' · stock ' + lsd(S.spent) + ' · rent ' + lsd(S.rent) + ' · porters ' + lsd(S.porters) +
      ' · booths ' + lsd(S.booths * BOOTH) + (S.salvage ? ' · leftovers sold off ' + lsd(S.salvage) : '') + '</td><td class="n">' + lsd(S.net) + '</td></tr></table>' +
      '<p>The thaw was set for day ' + (F.thawDay + 1) + ' from the start. ' + PITCHES.map(function (P, i) {
        return P.name + ' ' + (S.brokeOn[i] < 0 && OLD.brokeOn[i] < 0 ? 'held to the end' : 'went on day ' + (Math.floor(Math.max(S.brokeOn[i], OLD.brokeOn[i])) + 1));
      }).join(', ') + '.</p>';
    $('bAgain').style.display = '';
  }

  /* ---------- drawing ---------- */
  function iceCol(h) {
    var t = Math.max(0, Math.min(1, (h - BREAK) / 7));
    var r = Math.round(120 + 110 * t), g = Math.round(140 + 98 * t), b = Math.round(160 + 90 * t);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function tent(x, y, s, col, flag) {
    ctx.fillStyle = '#3a2a1e';
    ctx.fillRect(x - s * 0.55, y - s * 0.1, s * 1.1, s * 0.55);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.7, y); ctx.lineTo(x, y - s * 0.7); ctx.lineTo(x + s * 0.7, y); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    if (flag) {
      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y - s * 0.7); ctx.lineTo(x, y - s * 1.25); ctx.stroke();
      ctx.fillStyle = flag; ctx.fillRect(x, y - s * 1.25, s * 0.45, s * 0.25);
    }
  }
  function draw() {
    var i;
    ctx.clearRect(0, 0, CW, cv.height);
    ctx.fillStyle = '#0b0f16'; ctx.fillRect(0, 0, CW, cv.height);
    /* north bank, the City */
    ctx.fillStyle = '#1b2230'; ctx.fillRect(0, 0, CW, 60);
    ctx.fillStyle = '#2a3242';
    for (i = 0; i < 26; i++) { var hx = i * 25, hh = 12 + ((i * 37) % 17); ctx.fillRect(hx, 60 - hh, 22, hh); }
    ctx.beginPath(); ctx.arc(250, 34, 14, Math.PI, 0); ctx.fill(); ctx.fillRect(236, 34, 28, 26); ctx.fillRect(248, 12, 4, 10);
    for (i = 0; i < 6; i++) { var sx = 70 + i * 95; ctx.beginPath(); ctx.moveTo(sx, 60); ctx.lineTo(sx + 4, 18 + (i * 13) % 20); ctx.lineTo(sx + 8, 60); ctx.fill(); }
    ctx.fillStyle = '#8b95a3'; ctx.font = '600 10px ui-monospace, Menlo, monospace';
    ctx.fillText('THE CITY', 12, 14);
    /* south bank */
    ctx.fillStyle = '#1b2230'; ctx.fillRect(0, 298, CW, 32);
    ctx.fillStyle = '#8b95a3'; ctx.fillText('SOUTHWARK', 12, 322);
    /* the frozen river */
    ctx.fillStyle = S.day >= F.thawDay ? '#3a4f66' : '#56697f';
    ctx.fillRect(0, 60, 576, 238);
    ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1;
    for (i = 0; i < 30; i++) { ctx.beginPath(); var cx0 = (i * 97) % 560, cy0 = 70 + (i * 53) % 220; ctx.moveTo(cx0, cy0); ctx.lineTo(cx0 + 18 + (i % 5) * 6, cy0 + ((i % 3) - 1) * 9); ctx.stroke(); }
    /* the pitches */
    PITCHES.forEach(function (P, k) {
      var br = S.broken[k];
      ctx.fillStyle = br ? '#13263c' : iceCol(S.h[k]);
      ctx.beginPath(); roundRect(P.x, P.y, P.w, P.h, 10); ctx.fill();
      if (br) {
        ctx.fillStyle = 'rgba(200,220,240,.55)';
        for (var f = 0; f < 7; f++) { var fx = P.x + 10 + ((f * 41 + k * 13) % (P.w - 26)), fy = P.y + 8 + ((f * 29 + k * 7) % (P.h - 18)); ctx.fillRect(fx, fy, 10 + f % 3 * 4, 5 + f % 2 * 3); }
      }
      if (!S.over && sel === k) { ctx.strokeStyle = '#7fc4ff'; ctx.lineWidth = 2; ctx.beginPath(); roundRect(P.x - 2, P.y - 2, P.w + 4, P.h + 4, 12); ctx.stroke(); }
      else if (hover === k) { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.beginPath(); roundRect(P.x - 1, P.y - 1, P.w + 2, P.h + 2, 11); ctx.stroke(); }
      ctx.fillStyle = br ? '#9fb3c8' : '#0b0f16';
      ctx.font = '600 10px ui-monospace, Menlo, monospace';
      ctx.fillText((k + 1) + ' ' + P.short.toUpperCase(), P.x + 8, P.y + 14);
      ctx.fillText(br ? 'OPEN WATER' : num(S.h[k]) + ' in', P.x + 8, P.y + 27);
    });
    /* the other booths along Freezing Street, fewer as the fair dies */
    var others = S.broken[1] ? 0 : Math.max(1, Math.round(9 * Math.min(1, (S.h[1] - BREAK) / 4)));
    for (i = 0; i < others; i++) tent(196 + i * 22, 206, 11, i % 2 ? '#8a5a44' : '#6d7b5a', i % 3 === 0 ? '#c94b4b' : null);
    /* your booth */
    if (S.pitch >= 0 && !S.broken[S.pitch]) {
      var Q = PITCHES[S.pitch];
      tent(Q.x + Q.w - 30, Q.y + Q.h - 12, 20, S.standing ? '#d9534f' : '#a33', '#f2d36b');
    } else {
      tent(120, 326, 12, '#7a3a36', null);
      ctx.fillStyle = '#c9d2dd'; ctx.font = '600 9px ui-monospace, Menlo, monospace'; ctx.fillText('your booth, ashore', 136, 326);
    }
    /* London Bridge, its houses and starlings */
    ctx.fillStyle = '#2b2f3a'; ctx.fillRect(576, 40, 48, 280);
    ctx.fillStyle = '#3a404e';
    for (i = 0; i < 9; i++) { var ay = 70 + i * 25; ctx.fillStyle = '#0d1a2a'; ctx.fillRect(576, ay, 10, 14); ctx.fillStyle = S.day >= F.thawDay ? '#5b8fc4' : '#9fb3c8'; ctx.fillRect(577, ay + 4, 8, 6); }
    ctx.fillStyle = '#8b95a3'; ctx.save(); ctx.translate(608, 180); ctx.rotate(Math.PI / 2); ctx.font = '600 10px ui-monospace, Menlo, monospace'; ctx.fillText('LONDON BRIDGE', -44, 3); ctx.restore();
    /* snow, if it is a frost day */
    var today = F.days[Math.min(S.day, DAYS - 1)];
    if (!S.over && (today.w === 'hard' || today.w === 'frost')) {
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (i = 0; i < 40; i++) ctx.fillRect((i * 137 + S.day * 31) % 570, 62 + (i * 71) % 234, 1.5, 1.5);
    }
    /* calendar */
    var cw = CW / DAYS;
    ctx.font = '600 9px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center';
    for (i = 0; i < DAYS; i++) {
      var d = F.days[i], x = i * cw, seen = i <= S.day && !(S.over && i >= S.hist.length);
      ctx.fillStyle = seen ? WX[d.w].col : '#1b2230';
      ctx.globalAlpha = seen ? 0.85 : 1;
      ctx.fillRect(x + 2, CY0, cw - 4, 30);
      ctx.globalAlpha = 1;
      ctx.fillStyle = seen ? '#0b0f16' : '#5b6575';
      ctx.font = seen ? '14px sans-serif' : '600 9px ui-monospace, Menlo, monospace';
      ctx.fillText(seen ? WX[d.w].sky : '?', x + cw / 2, CY0 + 20);
      ctx.font = '600 9px ui-monospace, Menlo, monospace';
      ctx.fillStyle = d.sunday ? '#f2d36b' : '#8b95a3';
      ctx.fillText(DOW[d.date.getDay()].charAt(0) + d.date.getDate(), x + cw / 2, CY0 + 44);
      if (i === S.day && !S.over) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 2.5, CY0 - 1.5, cw - 5, 33); }
      var h = S.hist[i];
      if (h) {
        var lost = h.events.indexOf('dusk') >= 0 || h.events.indexOf('night') >= 0;
        ctx.fillStyle = lost ? '#ff8a6a' : '#c9d2dd';
        ctx.fillText(lost ? 'LOST' : h.sold, x + cw / 2, CY0 + 60);
        ctx.fillStyle = '#5b6575';
        ctx.fillText(PITCHES[h.pitch].short.charAt(0) + (h.events.indexOf('struck') >= 0 ? '↑' : ''), x + cw / 2, CY0 + 74);
      }
    }
    ctx.textAlign = 'left';
  }
  function roundRect(x, y, w, h, r) {
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function pitchAt(ev) {
    var r = cv.getBoundingClientRect();
    var x = (ev.clientX - r.left) * CW / r.width, y = (ev.clientY - r.top) * cv.height / r.height;
    for (var i = 0; i < 4; i++) { var P = PITCHES[i]; if (x >= P.x && x <= P.x + P.w && y >= P.y && y <= P.y + P.h) return i; }
    return -1;
  }
  function describe(i) {
    if (i < 0) return 'Click a stretch of ice to pitch there today.';
    var P = PITCHES[i];
    return P.name + ' · ' + P.blurb + ' · ' + (S.broken[i] ? 'open water now' : num(S.h[i]) + ' in of ice') + ' · rent ' + lsd(P.rent) + ' a day';
  }
  cv.addEventListener('mousemove', function (ev) {
    var i = pitchAt(ev);
    if (i !== hover) { hover = i; draw(); }
    $('cellOut').textContent = describe(i);
  });
  cv.addEventListener('mouseleave', function () { hover = -1; draw(); $('cellOut').textContent = describe(-1); });
  cv.addEventListener('click', function (ev) {
    var i = pitchAt(ev);
    if (i >= 0) { choose(i); $('cellOut').textContent = describe(i); }
  });

  $('bStay').addEventListener('click', function () { go(false); });
  $('bStrike').addEventListener('click', function () { go(true); });
  $('bAgain').addEventListener('click', restart);
  $('btnDayPrev').addEventListener('click', function () { offset--; newGame(); });
  $('btnDayNext').addEventListener('click', function () { offset++; newGame(); });
  $('btnDayToday').addEventListener('click', function () { offset = 0; newGame(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var k = ev.key;
    if (k >= '1' && k <= '4') { choose(+k - 1); ev.preventDefault(); }
    else if ((k === '+' || k === '=') && !S.over) { loads = Math.min(4, loads + 1); render(); ev.preventDefault(); }
    else if ((k === '-' || k === '_') && !S.over) { loads = Math.max(0, loads - 1); render(); ev.preventDefault(); }
    else if (k === 'Enter' && tag !== 'BUTTON' && tag !== 'A') { go(false); ev.preventDefault(); }
    else if (k === 's' || k === 'S') { go(true); ev.preventDefault(); }
  });

  newGame();
  $('cellOut').textContent = describe(-1);
})();
