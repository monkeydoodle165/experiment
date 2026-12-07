/* Drift — The Hedge
   Three short winter days laying a chain of overgrown hedge: cut each stem to a hinge, lay it along the line,
   stake and bind it, and have it stockproof before the stock go in. The day's number picks the county and its
   style, the stems, the winter and the farmer's stock. No dependencies. */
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
    return ((h ^ (h >>> 16)) ^ 0x4ed6e) >>> 0;
  }
  /* a fixed roll for one stem and one question, so the same cut on the same stem always goes the same way */
  function roll(seed, i, salt) {
    var h = (seed ^ Math.imul(i + 1, 0x85ebca6b) ^ Math.imul(salt + 7, 0xc2b2ae35)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /* ---------- the country ---------- */
  var SPECIES = {
    hawthorn:   { name: 'hawthorn',    brittle: 1.0,  regrow: 1.0,  col: '#9a7656', stakes: 0, binders: 0 },
    blackthorn: { name: 'blackthorn',  brittle: 1.55, regrow: 1.0,  col: '#56505a', stakes: 0, binders: 0 },
    hazel:      { name: 'hazel',       brittle: 0.5,  regrow: 1.05, col: '#b98a5c', stakes: 3, binders: 4 },
    maple:      { name: 'field maple', brittle: 0.9,  regrow: 0.96, col: '#8f8a62', stakes: 1, binders: 0, tree: true },
    ash:        { name: 'ash',         brittle: 1.35, regrow: 0.92, col: '#a9a59a', stakes: 2, binders: 0, tree: true },
    oak:        { name: 'oak',         brittle: 1.45, regrow: 0.86, col: '#7d6a4d', stakes: 1, binders: 0, tree: true },
    elder:      { name: 'elder',       brittle: 0.8,  regrow: 0.9,  col: '#b7ab8c', stakes: 0, binders: 0, useless: true },
    dead:       { name: 'dead wood',   brittle: 2.0,  regrow: 0,    col: '#5c5348', stakes: 0, binders: 0, useless: true, dead: true }
  };
  var REGIONS = [
    { style: 'Midland', county: 'Leicestershire', parishes: ['Hallaton', 'Medbourne', 'Burrough on the Hill', 'Owston'],
      stock: 'cattle', mix: { hawthorn: 6, blackthorn: 2, hazel: 2, ash: 1.5, maple: 1, oak: 0.6, elder: 1, dead: 0.6 } },
    { style: 'Midland', county: 'Northamptonshire', parishes: ['Naseby', 'Clipston', 'Guilsborough', 'Lilbourne'],
      stock: 'cattle', mix: { hawthorn: 6, blackthorn: 2.5, hazel: 1.5, ash: 1.5, maple: 1.2, oak: 0.5, elder: 1, dead: 0.6 } },
    { style: 'South of England', county: 'Sussex', parishes: ['Alfriston', 'Firle', 'Ditchling', 'Bury'],
      stock: 'sheep', mix: { hawthorn: 4, blackthorn: 2, hazel: 4, ash: 1, maple: 1.5, oak: 0.8, elder: 1.2, dead: 0.5 } },
    { style: 'South of England', county: 'Hampshire', parishes: ['Selborne', 'Chawton', 'Hambledon', 'Upham'],
      stock: 'sheep', mix: { hawthorn: 3.5, blackthorn: 1.5, hazel: 5, ash: 1.2, maple: 1.5, oak: 0.8, elder: 1, dead: 0.5 } },
    { style: 'Welsh Border', county: 'Herefordshire', parishes: ['Clun', 'Kington', 'Weobley', 'Pembridge'],
      stock: 'both', mix: { hawthorn: 5, blackthorn: 2, hazel: 3, ash: 1.5, maple: 1, oak: 1, elder: 1, dead: 0.6 } },
    { style: 'Derbyshire', county: 'Derbyshire', parishes: ['Tissington', 'Parwich', 'Bradbourne', 'Hartington'],
      stock: 'sheep', mix: { hawthorn: 7, blackthorn: 1, hazel: 1.5, ash: 2, maple: 0.5, oak: 0.4, elder: 1.2, dead: 0.8 } },
    { style: 'Lancashire and Westmorland', county: 'Westmorland', parishes: ['Crosby Ravensworth', 'Orton', 'Kirkby Thore', 'Brough'],
      stock: 'both', mix: { hawthorn: 5, blackthorn: 1.5, hazel: 3, ash: 2, maple: 0.4, oak: 0.8, elder: 0.8, dead: 0.7 } },
    { style: 'Yorkshire', county: 'the North Riding', parishes: ['Coxwold', 'Hovingham', 'Lastingham', 'Kirkby Moorside'],
      stock: 'cattle', mix: { hawthorn: 6, blackthorn: 2, hazel: 2, ash: 2, maple: 0.6, oak: 0.8, elder: 1.2, dead: 0.7 } }
  ];
  var CLOSES = ['Long Close', 'the Hovel Field', 'Cow Pasture', 'the lane', 'Upper Leys', 'the Bull Piece', 'Great Ground',
    'the Glebe', 'Broad Meadow', 'Spinney Close', 'the Ox Pasture', 'Hill Leys'];
  var FARMERS = ['Bostock', 'Hartopp', 'Pochin', 'Denshire', 'Wigley', 'Throsby', 'Cheney', 'Ashby', 'Fawkes', 'Garle'];
  var SAYINGS = [
    '“Lay it low and lay it uphill, and leave the stool a clean slope to shed the rain.”',
    '“Cut it so you can just see daylight through the hinge, and no more.”',
    '“A hedge is laid for the beast on the other side, not for the man on the road.”',
    '“Never lay blackthorn with frost on it. Go and cut stakes.”',
    '“Elder in a hedge is a hole waiting to happen. Have it out.”',
    '“The hedge you lay this winter, your grandson lays again.”'
  ];
  var MONTHS = [
    { name: 'December', short: 'Dec', mins: 420, start: 8 },
    { name: 'January', short: 'Jan', mins: 450, start: 12 },
    { name: 'February', short: 'Feb', mins: 540, start: 9 }
  ];
  var WEATHER = {
    mild:  { name: 'mild and grey',   short: 'Mild, grey',   slow: 1.0,  frost: false },
    wet:   { name: 'wet and raw',     short: 'Wet, raw',     slow: 1.2,  frost: false },
    frost: { name: 'a hard frost',    short: 'Hard frost',   slow: 1.05, frost: true },
    snow:  { name: 'snow on a frost', short: 'Snow, frost',  slow: 1.35, frost: true }
  };
  var WINTERS = [
    { name: 'an open winter', w: { mild: 4, wet: 5, frost: 1, snow: 0 }, line: 'An open winter: mild, wet and muddy, the clay pulling your boots off.' },
    { name: 'a hard winter', w: { mild: 1, wet: 0.5, frost: 5, snow: 2 }, line: 'A hard winter: a white frost every morning, and the blackthorn like glass.' },
    { name: 'a mixed winter', w: { mild: 3, wet: 2, frost: 3, snow: 1 }, line: 'A winter that cannot make its mind up: rain one day, iron frost the next.' }
  ];
  var N = 16, P = 11, YARDS = 22, DAYS = 3;
  var NEED = { cattle: 1.0, sheep: 1.15 };
  var STRENGTH = { cattle: [0.5, 0.85, 1.0], sheep: [0.75, 0.92, 1.0] };
  var HINGES = ['deep', 'good', 'shallow'];

  function pick(R, weights) {
    var tot = 0, k;
    for (k in weights) tot += weights[k];
    var x = R() * tot;
    for (k in weights) { x -= weights[k]; if (x <= 0) return k; }
    return k;
  }

  function makeHedge(seed) {
    var R = rng(seed);
    var region = REGIONS[Math.floor(R() * REGIONS.length)];
    var parish = region.parishes[Math.floor(R() * region.parishes.length)];
    var a = Math.floor(R() * CLOSES.length), b = (a + 1 + Math.floor(R() * (CLOSES.length - 1))) % CLOSES.length;
    var month = MONTHS[Math.floor(R() * MONTHS.length)];
    var winter = WINTERS[Math.floor(R() * WINTERS.length)];
    var year = 1790 + Math.floor(R() * 110);
    var farmer = FARMERS[Math.floor(R() * FARMERS.length)];
    var stock = region.stock === 'both' ? (R() < 0.5 ? 'cattle' : 'sheep') : region.stock;
    var stems = [];
    var bigs = 1 + Math.floor(R() * 2);
    for (var i = 0; i < N; i++) {
      var sp = pick(R, region.mix);
      var t = 1.3 + R() * 3.4;
      if (sp === 'dead') t = 1.5 + R() * 2.5;
      stems.push({ sp: sp, t: t, lean: (R() - 0.5) * 0.3, x: 0.45 + i * (YARDS - 0.9) / (N - 1) + (R() - 0.5) * 0.5, br: R() });
    }
    for (var k = 0; k < bigs; k++) {
      var j = 2 + Math.floor(R() * (N - 4));
      stems[j].t = 5.7 + R() * 1.6;
      if (stems[j].sp === 'dead' || stems[j].sp === 'elder') stems[j].sp = R() < 0.5 ? 'ash' : 'oak';
    }
    var days = [];
    for (var d = 0; d < DAYS; d++) {
      var w = pick(R, winter.w);
      days.push({ w: w, mins: Math.round(month.mins * (w === 'snow' ? 0.9 : 1)), date: month.start + d * (1 + Math.floor(R() * 3)) });
    }
    return {
      seed: seed, region: region, parish: parish, between: CLOSES[a], and: CLOSES[b], month: month, winter: winter, year: year,
      farmer: farmer, stock: stock, stems: stems, days: days,
      stakes: 12 + Math.floor(R() * 13), binders: 14 + Math.floor(R() * 14),
      saying: SAYINGS[Math.floor(R() * SAYINGS.length)]
    };
  }

  /* ---------- the work ---------- */
  function pSnap(F, i, hinge, frost) {
    var st = F.stems[i], sp = SPECIES[st.sp];
    if (sp.dead) return 0.75;
    var p = { deep: 0.04, good: 0.09, shallow: 0.28 }[hinge] * sp.brittle * (frost ? 2.1 : 1);
    if (hinge === 'shallow' && st.t > 4) p += 0.15;
    if (st.t > 5.5) p += 0.14;
    return Math.max(0, Math.min(0.9, p));
  }
  function pLive(F, i, hinge, frost) {
    var st = F.stems[i], sp = SPECIES[st.sp];
    if (sp.dead) return 0;
    var p = { deep: 0.68, good: 0.93, shallow: 0.97 }[hinge] * sp.regrow;
    if (hinge === 'deep' && st.t > 4.5) p -= 0.2;
    if (hinge === 'deep' && frost) p -= 0.08;
    if (st.t > 5.5) p -= 0.12;
    return Math.max(0, Math.min(0.99, p));
  }
  function hingeCode(h) { return HINGES.indexOf(h); }

  function newState(F) {
    var stems = [];
    for (var i = 0; i < N; i++) stems.push({ act: null });
    var staked = [], bound = [];
    for (var p = 0; p < P; p++) { staked.push(false); bound.push(false); }
    return { day: 0, left: F.days[0].mins, stakes: F.stakes, binders: F.binders, stems: stems, staked: staked, bound: bound,
      done: false, log: [], spent: 0 };
  }
  function today(F, S) { return F.days[Math.min(S.day, DAYS - 1)]; }
  function panelOf(F, i) { return Math.min(P - 1, Math.floor(F.stems[i].x / (YARDS / P))); }
  function panelReady(F, S, p) {
    for (var i = 0; i < N; i++) if (panelOf(F, i) === p && !S.stems[i].act) return false;
    return true;
  }
  function nextStake(F, S) {
    for (var p = 0; p < P; p++) if (!S.staked[p] && panelReady(F, S, p)) return p;
    return -1;
  }
  function nextBind(S) {
    for (var p = 0; p < P; p++) if (S.staked[p] && !S.bound[p]) return p;
    return -1;
  }
  function cost(F, S, kind, i) {
    var slow = WEATHER[today(F, S).w].slow, m;
    if (kind === 'lay') {
      var t = F.stems[i].t;
      m = 12 + 6 * t;
    } else if (kind === 'deep') m = (12 + 6 * F.stems[i].t) * 0.9;
    else if (kind === 'good') m = 12 + 6 * F.stems[i].t;
    else if (kind === 'shallow') m = (12 + 6 * F.stems[i].t) * 1.2;
    else if (kind === 'cut') m = 6 + 3 * F.stems[i].t;
    else if (kind === 'tree') m = 8;
    else if (kind === 'stake') m = 24;
    else if (kind === 'bind') m = 18;
    else if (kind === 'cutStakes') m = 45;
    else if (kind === 'cutBinders') m = 35;
    else m = 0;
    return Math.round(m * slow);
  }
  function can(F, S, kind, i) {
    if (S.done) return false;
    var c = cost(F, S, kind, i);
    if (c > S.left) return false;
    if (kind === 'deep' || kind === 'good' || kind === 'shallow' || kind === 'cut' || kind === 'tree') return i >= 0 && !S.stems[i].act;
    if (kind === 'stake') return nextStake(F, S) >= 0 && S.stakes >= 3;
    if (kind === 'bind') return nextBind(S) >= 0 && S.binders >= 3;
    return true;
  }
  /* returns a sentence about what happened */
  function act(F, S, kind, i) {
    if (!can(F, S, kind, i)) return '';
    var c = cost(F, S, kind, i), day = today(F, S), frost = WEATHER[day.w].frost, msg = '';
    S.left -= c; S.spent += c;
    if (kind === 'deep' || kind === 'good' || kind === 'shallow') {
      var st = F.stems[i], sp = SPECIES[st.sp];
      var snapped = roll(F.seed, i, 10 + hingeCode(kind)) < pSnap(F, i, kind, frost);
      S.stems[i] = { act: 'lay', hinge: kind, snapped: snapped, frost: frost, day: S.day };
      if (sp.dead) msg = 'Stem ' + (i + 1) + ' was dead wood and broke off at the foot as it went over. It is only brash now.';
      else if (snapped) msg = 'Stem ' + (i + 1) + ', ' + sp.name + ', ' + (frost ? 'stiff with frost, ' : '') + 'cracked right across ' +
        (kind === 'shallow' ? 'where the cut was too shallow to let it bend' : 'at the hinge') + ' and came away in your hands.';
      else msg = 'Stem ' + (i + 1) + ', ' + sp.name + ', went over ' + (kind === 'deep' ? 'easily on a thin hinge' :
        kind === 'shallow' ? 'grudgingly, and stands up high' : 'sweetly on a good hinge') + ' and lies along the line.';
    } else if (kind === 'cut') {
      var s2 = F.stems[i], sp2 = SPECIES[s2.sp], gs = 0, gb = 0;
      if (s2.t <= 4.6) { gs = sp2.stakes; gb = sp2.binders; }
      S.stakes += gs; S.binders += gb;
      S.stems[i] = { act: 'cut' };
      msg = 'Stem ' + (i + 1) + ', ' + sp2.name + ', cut out at the stool' + (gs || gb ? ': it gives ' +
        [gs ? gs + ' stake' + (gs > 1 ? 's' : '') : '', gb ? gb + ' binders' : ''].filter(Boolean).join(' and ') + '.' : '.');
    } else if (kind === 'tree') {
      S.stems[i] = { act: 'tree' };
      msg = 'Stem ' + (i + 1) + ' is left standing to grow on as a hedgerow ' + SPECIES[F.stems[i].sp].name + '.';
    } else if (kind === 'stake') {
      var p = nextStake(F, S);
      S.staked[p] = true; S.stakes -= 3;
      msg = 'Three stakes driven down the middle of yards ' + (p * 2 + 1) + '–' + (p * 2 + 2) + '.';
    } else if (kind === 'bind') {
      var q = nextBind(S);
      S.bound[q] = true; S.binders -= 3;
      msg = 'Yards ' + (q * 2 + 1) + '–' + (q * 2 + 2) + ' bound along the top with three hazel binders.';
    } else if (kind === 'cutStakes') {
      S.stakes += 6;
      msg = 'Six stakes cut and pointed in the copse.';
    } else if (kind === 'cutBinders') {
      S.binders += 6;
      msg = 'Six long hazel binders cut in the copse.';
    }
    S.log.push(msg);
    if (allDone(F, S)) S.done = true;
    return msg;
  }
  function allDone(F, S) {
    for (var i = 0; i < N; i++) if (!S.stems[i].act) return false;
    for (var p = 0; p < P; p++) if (!S.bound[p]) return false;
    return true;
  }
  function goHome(F, S) {
    S.day++;
    if (S.day >= DAYS) { S.done = true; S.day = DAYS - 1; S.left = 0; }
    else S.left = F.days[S.day].mins;
  }

  /* ---------- the hedge next summer ---------- */
  function overlap(a0, a1, b0, b1) { return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)); }
  function evaluate(F, S, expected) {
    var w = YARDS / P, dens = [];
    for (var p = 0; p < P; p++) dens.push(p === 0 ? 0.6 : 0.15);
    function add(x0, x1, weight) {
      for (var q = 0; q < P; q++) dens[q] += weight * overlap(x0, x1, q * w, (q + 1) * w) / w;
    }
    var alive = [], layable = 0, laidAlive = 0, good = 0, trees = 0;
    for (var i = 0; i < N; i++) {
      var st = F.stems[i], sp = SPECIES[st.sp], s = S.stems[i], x = st.x, live = 0;
      var isLayable = !sp.useless && st.t <= 5.5;
      if (isLayable) layable++;
      if (!s.act) { add(x - 1, x + 1, 0.35); }
      else if (s.act === 'cut') { add(x - 1, x + 1, 0.35); if (sp.useless || st.t > 5.5) good++; }
      else if (s.act === 'tree') {
        add(x - 1, x + 1, 0.25); trees++;
        if (sp.tree && st.t >= 3.5 && trees <= 2) good++;
        live = 1;
      } else if (s.act === 'lay') {
        if (s.snapped || sp.dead) { add(x - 1, x + 1, 0.2); }
        else {
          var pl = pLive(F, i, s.hinge, s.frost);
          live = expected ? pl : (roll(F.seed, i, 20) < pl ? 1 : 0);
          var wt = s.hinge === 'shallow' ? 0.35 : 0.5;
          if (st.sp === 'elder') wt = 0.2;
          var x0 = x - (s.hinge === 'shallow' ? 0.3 : 0.6), x1 = x + (s.hinge === 'shallow' ? 3 : 4);
          add(x0, x1, wt * live + 0.15 * (1 - live));
          if (st.sp === 'blackthorn') add(x - 1, x + 1, 0.1 * live);
          laidAlive += isLayable ? live : 0;
          if (isLayable) good += live;
        }
      }
      alive.push(live);
    }
    var need = NEED[F.stock], proof = [], nProof = 0, nStaked = 0, nBound = 0;
    for (var r = 0; r < P; r++) {
      var lvl = S.bound[r] ? 2 : S.staked[r] ? 1 : 0;
      var strength = STRENGTH[F.stock][lvl];
      var ok = dens[r] * strength >= need;
      proof.push(ok); if (ok) nProof++;
      if (S.staked[r]) nStaked++;
      if (S.bound[r]) nBound++;
    }
    var card = {
      pleach: Math.round(30 * good / N),
      proof: Math.round(30 * nProof / P),
      stakes: Math.round(10 * nStaked / P),
      bind: Math.round(10 * nBound / P),
      regrow: Math.round(20 * laidAlive / Math.max(1, layable))
    };
    card.total = card.pleach + card.proof + card.stakes + card.bind + card.regrow;
    return { dens: dens, proof: proof, nProof: nProof, alive: alive, card: card, laidAlive: laidAlive, layable: layable };
  }

  /* ---------- the old hedger, on the same hedge and the same weather ---------- */
  function hedgerPlan(F, S, i) {
    var st = F.stems[i], sp = SPECIES[st.sp];
    if (sp.useless) return 'cut';
    if (st.t > 5.5) {
      var trees = 0;
      for (var k = 0; k < N; k++) if (S.stems[k].act === 'tree') trees++;
      return sp.tree && trees < 1 ? 'tree' : 'cut';
    }
    return 'good';
  }
  function hedgerPlay(F) {
    var S = newState(F), guard = 0;
    while (!S.done && guard++ < 400) {
      var frost = WEATHER[today(F, S).w].frost, did = false, thawLater = false;
      for (var dd = S.day + 1; dd < DAYS; dd++) if (!WEATHER[F.days[dd].w].frost) thawLater = true;
      if (can(F, S, 'stake')) { act(F, S, 'stake'); continue; }
      if (can(F, S, 'bind')) { act(F, S, 'bind'); continue; }
      for (var i = 0; i < N && !did; i++) {
        if (S.stems[i].act) continue;
        var a = hedgerPlan(F, S, i);
        if (a === 'good' && frost && SPECIES[F.stems[i].sp].brittle >= (thawLater ? 0.9 : 1.3)) continue;
        if (can(F, S, a, i)) { act(F, S, a, i); did = true; }
      }
      if (did) continue;
      var unstaked = 0, unbound = 0;
      for (var p = 0; p < P; p++) { if (!S.staked[p]) unstaked++; if (!S.bound[p]) unbound++; }
      if (S.stakes < 3 * unstaked && S.stakes < 9 && can(F, S, 'cutStakes')) { act(F, S, 'cutStakes'); continue; }
      if (S.binders < 3 * unbound && S.binders < 9 && can(F, S, 'cutBinders')) { act(F, S, 'cutBinders'); continue; }
      goHome(F, S);
    }
    return S;
  }
  function leftAlone(F) {
    var S = newState(F);
    S.done = true;
    return S;
  }

  /* ---------- words ---------- */
  function chance(p) {
    return p < 0.06 ? 'hardly ever' : p < 0.15 ? 'now and then' : p < 0.3 ? 'often' : p < 0.5 ? 'very often' : 'usually';
  }
  function liveWord(p) {
    return p > 0.9 ? 'sure to grow' : p > 0.75 ? 'likely to grow' : p > 0.5 ? 'may grow' : p > 0 ? 'may well die' : 'dead already';
  }
  function hm(m) { m = Math.max(0, Math.round(m)); return Math.floor(m / 60) + 'h ' + ('0' + (m % 60)).slice(-2) + 'm'; }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function stemWord(F, i) {
    var st = F.stems[i], sp = SPECIES[st.sp];
    return sp.name + (sp.dead ? '' : ', ' + st.t.toFixed(1) + ' in') + (st.t > 5.5 ? ', too thick to lay well' : '') +
      (st.sp === 'elder' ? ', soft and no use in a hedge' : '');
  }

  /* ---------- page ---------- */
  function $(id) { return document.getElementById(id); }
  var cv = $('hedgerow'), ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  var X0 = 30, XS = (W - 60) / YARDS, GROUND = 262, BAR0 = 300, BARH = 92;
  var offset = 0, F = null, S = null, E = null, sel = 0, hover = null;

  function newGame() {
    F = makeHedge(seedFor(dateFor(offset)));
    S = newState(F);
    E = null;
    sel = firstOpen();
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
  function firstOpen() {
    for (var i = 0; i < N; i++) if (!S.stems[i].act) return i;
    return sel;
  }

  function plaque() {
    var sp = {}, k;
    for (var i = 0; i < N; i++) sp[F.stems[i].sp] = (sp[F.stems[i].sp] || 0) + 1;
    var parts = [];
    for (k in sp) parts.push(sp[k] + ' ' + SPECIES[k].name);
    $('rWho').textContent = F.region.style + ' style · ' + F.region.county + ', ' + F.month.name + ' ' + F.year;
    $('rName').textContent = 'The hedge between ' + F.between + ' and ' + F.and + ', ' + F.parish;
    $('rBlurb').innerHTML = 'One chain, twenty-two yards, of hedge left to grow for twenty years: ' + parts.join(', ') + '. ' +
      'Mr ' + F.farmer + ' wants it laid and <b>stockproof for his ' + F.stock + '</b> by Lady Day, and has left a bundle of <b>' +
      F.stakes + ' stakes</b> and <b>' + F.binders + ' binders</b> at the gate. ' + F.winter.line;
    $('rBook').textContent = F.saying + ' — what the old hedgers say';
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
    var day = today(F, S), wx = WEATHER[day.w], frost = wx.frost;
    $('hWhen').textContent = S.done ? 'Work over' : 'Day ' + (S.day + 1) + ' of ' + DAYS + ' · ' + ord(day.date) + ' ' + F.month.short;
    $('hSky').textContent = wx.short;
    $('hSkyBox').className = frost ? 'alarm' : '';
    $('hLight').textContent = S.done ? '—' : hm(S.left);
    $('hLightBox').className = !S.done && S.left < 60 ? 'alarm' : '';
    $('hStore').textContent = S.stakes + ' · ' + S.binders;
    var openStems = 0, unbound = 0;
    for (var i = 0; i < N; i++) if (!S.stems[i].act) openStems++;
    for (var p = 0; p < P; p++) if (!S.bound[p]) unbound++;
    $('hStoreBox').className = S.stakes < 3 || S.binders < 3 ? 'alarm' : '';

    var est = evaluate(F, S, true), proofNow = 0;
    for (var q = 0; q < P; q++) if (est.proof[q]) proofNow++;
    $('plan').innerHTML = S.done ? 'The hedge is done with. Read the verdict below.' :
      '<b>' + openStems + '</b> stem' + (openStems === 1 ? '' : 's') + ' still to deal with and <b>' + unbound +
      '</b> of ' + P + ' lengths still to bind. As it stands, <i>' + proofNow + ' of ' + P + '</i> lengths look likely to turn the ' +
      F.stock + '. ' + (frost ? 'There is frost on everything: brittle wood will snap if you try to lay it.' :
        day.w === 'wet' ? 'Everything is slow in the wet.' : '') +
      (S.day < DAYS - 1 ? ' Tomorrow looks ' + WEATHER[F.days[S.day + 1].w].name + '.' : ' This is the last day.');

    var st = F.stems[sel], ss = S.stems[sel];
    $('stemHead').textContent = 'Stem ' + (sel + 1) + ': ' + stemWord(F, sel) + (ss.act ? ' (done)' : '');
    var lays = { deep: 'bDeep', good: 'bGood', shallow: 'bShallow' };
    for (var h in lays) {
      var dead = SPECIES[st.sp].dead;
      setBtn(lays[h], can(F, S, h, sel), cost(F, S, h, sel) + ' min · snaps ' + chance(pSnap(F, sel, h, frost)) +
        (dead ? '' : ' · ' + liveWord(pLive(F, sel, h, frost))));
    }
    var gs = st.t <= 4.6 ? SPECIES[st.sp].stakes : 0, gb = st.t <= 4.6 ? SPECIES[st.sp].binders : 0;
    setBtn('bCut', can(F, S, 'cut', sel), cost(F, S, 'cut', sel) + ' min' + (gs || gb ? ' · gives ' + [gs ? gs + ' stakes' : '', gb ? gb + ' binders' : ''].filter(Boolean).join(', ') : '') + ' · regrows from the stool');
    setBtn('bTree', can(F, S, 'tree', sel), cost(F, S, 'tree', sel) + ' min · ' + (SPECIES[st.sp].tree && st.t >= 3.5 ? 'a good hedgerow tree' : 'a poor tree, and a gap at the bottom'));
    var ns = nextStake(F, S), nb = nextBind(S);
    setBtn('bStake', can(F, S, 'stake'), cost(F, S, 'stake') + ' min · 3 stakes · ' + (ns < 0 ? 'no length is ready' : 'yards ' + (ns * 2 + 1) + '–' + (ns * 2 + 2)));
    setBtn('bBind', can(F, S, 'bind'), cost(F, S, 'bind') + ' min · 3 binders · ' + (nb < 0 ? 'nothing staked to bind' : 'yards ' + (nb * 2 + 1) + '–' + (nb * 2 + 2)));
    setBtn('bCutStakes', can(F, S, 'cutStakes'), cost(F, S, 'cutStakes') + ' min · 6 stakes');
    setBtn('bCutBinders', can(F, S, 'cutBinders'), cost(F, S, 'cutBinders') + ' min · 6 binders');
    var bh = $('bHome');
    bh.disabled = S.done;
    bh.textContent = S.day === DAYS - 1 ? 'Finish: that was the last day' : 'Go home for the day';
    draw();
    if (S.done && !E) finish();
  }

  function doIt(kind) {
    if (S.done) return;
    var m = act(F, S, kind, sel);
    if (!m) return;
    if (kind !== 'stake' && kind !== 'bind' && kind !== 'cutStakes' && kind !== 'cutBinders') {
      var n = firstOpen();
      if (n !== sel && S.stems[sel].act) sel = n;
    }
    $('msg').innerHTML = m;
    refresh();
  }
  function home() {
    if (S.done) return;
    var was = S.day;
    goHome(F, S);
    $('msg').innerHTML = S.done ? 'The light goes, and so does the winter\'s hedging time.' :
      'Home in the dark. Day ' + (was + 2) + ' dawns ' + WEATHER[today(F, S).w].name + '.';
    refresh();
  }

  function finish() {
    E = evaluate(F, S, false);
    var Hs = hedgerPlay(F), He = evaluate(F, Hs, false);
    var La = leftAlone(F), Le = evaluate(F, La, false);
    var gaps = P - E.nProof;
    var good = E.card.total >= He.card.total - 5 && gaps <= 1;
    var v = $('verdict');
    v.className = 'verdict ' + (good ? 'good' : 'warn');
    v.innerHTML = '<p><b>Lady Day, and the ' + F.stock + ' go in.</b> ' +
      (gaps === 0 ? 'They walk the whole chain and find no way through. Mr ' + F.farmer + ' says nothing, which is praise.' :
        'They find ' + (gaps === 1 ? 'one weak place' : gaps + ' weak places') + ' along the chain' +
        (gaps > 4 ? ', and by May they are in the lane.' : ', and the boy spends the spring stopping gaps with thorns.')) + '</p>' +
      '<p>By summer ' + Math.round(E.laidAlive) + ' of the ' + E.layable + ' stems worth laying are growing from the hinge. ' +
      'A judge at the hedging match would give you <b>' + E.card.total + ' of 100</b>; an old hedger working the same three days ' +
      'by the old rules scores ' + He.card.total + ', and the hedge left as it was ' + Le.card.total + '.</p>';
    var row = function (name, k, max) {
      return '<tr><td>' + name + '</td><td class="n">' + E.card[k] + '/' + max + '</td><td class="n">' + He.card[k] + '/' + max +
        '</td><td class="n">' + Le.card[k] + '/' + max + '</td></tr>';
    };
    var fates = [];
    for (var i = 0; i < N; i++) {
      var s = S.stems[i], sp = SPECIES[F.stems[i].sp], f;
      if (!s.act) f = 'never reached; still a bare stem with daylight under it';
      else if (s.act === 'cut') f = 'cut out; the stool shoots again';
      else if (s.act === 'tree') f = 'left as a tree';
      else if (sp.dead) f = 'dead, laid for brash';
      else if (s.snapped) f = 'snapped' + (s.frost ? ' in the frost' : '');
      else f = 'laid with a ' + (s.hinge === 'good' ? 'good' : s.hinge === 'deep' ? 'thin' : 'thick') + ' hinge, and ' + (E.alive[i] ? 'grew' : 'died');
      fates.push('<b>' + (i + 1) + '</b> ' + sp.name + ': ' + f);
    }
    var hd = [];
    for (var d = 0; d < DAYS; d++) hd.push(WEATHER[F.days[d].w].name);
    var r = $('reveal');
    r.style.display = '';
    r.innerHTML = '<h5>The judge’s card</h5>' +
      '<table class="card"><tr><td></td><td class="n">You</td><td class="n">Old hedger</td><td class="n">Left alone</td></tr>' +
      row('Pleachers: laid and growing, the right ones cut out or kept', 'pleach', 30) +
      row('Stockproof lengths against the ' + F.stock, 'proof', 30) +
      row('Staked', 'stakes', 10) + row('Bound', 'bind', 10) + row('Regrowth from the hinge', 'regrow', 20) +
      '<tr class="tot"><td>Total</td><td class="n">' + E.card.total + '</td><td class="n">' + He.card.total + '</td><td class="n">' + Le.card.total + '</td></tr></table>' +
      '<p>The three days were ' + hd.join(', then ') + '. The old hedger would not lay brittle wood on a frosty day if a thaw was still to come: he cut out the elder ' +
      'and the dead wood, staked and bound what was ready, cut stakes in the copse, and kept one thick ash, oak or maple as a tree. ' +
      'He made ' + He.nProof + ' of ' + P + ' lengths stockproof; left alone the hedge turns the stock along ' + Le.nProof + '.</p>' +
      '<p>' + fates.join(' · ') + '</p>';
    $('bAgain').style.display = '';
    draw();
  }

  /* ---------- drawing ---------- */
  function sx(yd) { return X0 + yd * XS; }
  function draw() {
    var day = today(F, S), w = day.w;
    var light = S.done ? 1 : Math.max(0.25, S.left / day.mins);
    var g = ctx.createLinearGradient(0, 0, 0, GROUND);
    var top = w === 'frost' ? [150, 175, 205] : w === 'snow' ? [175, 180, 190] : w === 'wet' ? [96, 106, 118] : [120, 135, 150];
    if (S.done && E) top = [140, 180, 205];
    var k = 0.35 + 0.65 * light;
    g.addColorStop(0, 'rgb(' + Math.round(top[0] * k * 0.6) + ',' + Math.round(top[1] * k * 0.6) + ',' + Math.round(top[2] * k * 0.7) + ')');
    g.addColorStop(1, 'rgb(' + Math.round(top[0] * k) + ',' + Math.round(top[1] * k) + ',' + Math.round(top[2] * k) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, GROUND);
    // weather
    var R = rng(F.seed + S.day * 31);
    if (!(S.done && E)) {
      if (w === 'wet') {
        ctx.strokeStyle = 'rgba(200,215,230,.25)'; ctx.lineWidth = 1;
        for (var r = 0; r < 70; r++) { var rx = R() * W, ry = R() * GROUND; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 12); ctx.stroke(); }
      } else if (w === 'snow') {
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        for (var f = 0; f < 80; f++) { ctx.beginPath(); ctx.arc(R() * W, R() * GROUND, 1 + R() * 1.5, 0, 7); ctx.fill(); }
      }
    }
    // bank
    ctx.fillStyle = (S.done && E) ? '#3f5a2e' : w === 'snow' ? '#c9ccd2' : w === 'frost' ? '#6f7f74' : '#4a4230';
    ctx.beginPath();
    ctx.moveTo(0, GROUND + 4);
    for (var bx = 0; bx <= W; bx += 20) ctx.lineTo(bx, GROUND - 3 * Math.sin(bx / 37));
    ctx.lineTo(W, BAR0 - 12); ctx.lineTo(0, BAR0 - 12); ctx.closePath(); ctx.fill();

    // stakes behind
    for (var p = 0; p < P; p++) {
      if (!S.staked[p]) continue;
      for (var s3 = 0; s3 < 3; s3++) {
        var x = sx(p * 2 + 0.33 + s3 * 0.67);
        ctx.strokeStyle = '#a27c52'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, GROUND + 6); ctx.lineTo(x, GROUND - 74); ctx.stroke();
      }
    }
    // stems
    for (var i = 0; i < N; i++) drawStem(i);
    // binders on top
    for (var q = 0; q < P; q++) {
      if (!S.bound[q]) continue;
      ctx.lineWidth = 2;
      for (var b = 0; b < 2; b++) {
        ctx.strokeStyle = b ? '#c49a68' : '#8e6a44';
        ctx.beginPath();
        for (var t = 0; t <= 20; t++) {
          var xx = sx(q * 2 + t / 10), yy = GROUND - 70 + Math.sin(t * 0.95 + b * Math.PI) * 4;
          if (t) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy);
        }
        ctx.stroke();
      }
    }
    // labels
    ctx.font = '600 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    for (var j = 0; j < N; j++) {
      var lx = sx(F.stems[j].x);
      if (j === sel && !S.done) {
        ctx.fillStyle = '#9be37a';
        ctx.beginPath(); ctx.moveTo(lx, GROUND + 5); ctx.lineTo(lx - 5, GROUND + 12); ctx.lineTo(lx + 5, GROUND + 12); ctx.fill();
      }
      ctx.fillStyle = j === sel && !S.done ? '#9be37a' : 'rgba(230,236,245,.75)';
      ctx.fillText(String(j + 1), lx, GROUND + 23);
    }
    // the bottom of the hedge
    var ev = E || evaluate(F, S, true);
    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(0, BAR0 - 12, W, H - BAR0 + 12);
    var need = NEED[F.stock];
    for (var pp = 0; pp < P; pp++) {
      var x0 = sx(pp * 2) + 2, ww = 2 * XS - 4;
      var lvl = S.bound[pp] ? 2 : S.staked[pp] ? 1 : 0;
      var val = ev.dens[pp] * STRENGTH[F.stock][lvl];
      var hgt = Math.min(1, val / 2) * BARH;
      ctx.fillStyle = 'rgba(255,255,255,.04)';
      ctx.fillRect(x0, BAR0, ww, BARH);
      ctx.fillStyle = ev.proof[pp] ? 'rgba(155,227,122,.75)' : 'rgba(255,178,122,.7)';
      if (hover && hover.p === pp) ctx.fillStyle = ev.proof[pp] ? '#9be37a' : '#ffb27a';
      ctx.fillRect(x0, BAR0 + BARH - hgt, ww, hgt);
      ctx.fillStyle = lvl === 2 ? '#c49a68' : lvl === 1 ? '#a27c52' : 'rgba(255,255,255,.15)';
      ctx.fillRect(x0, BAR0 + BARH + 3, ww, 3);
    }
    var ny = BAR0 + BARH - Math.min(1, need / 2) * BARH;
    ctx.strokeStyle = 'rgba(255,233,168,.8)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X0, ny); ctx.lineTo(W - 30, ny); ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,233,168,.85)';
    ctx.fillText('turns the ' + F.stock, X0 + 2, ny - 4);
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(230,236,245,.55)';
    ctx.fillText(E ? 'next summer' : 'the bottom of the hedge, as it stands', W - 30, BAR0 - 2);
  }

  function drawStem(i) {
    var st = F.stems[i], sp = SPECIES[st.sp], s = S.stems[i];
    var x = sx(st.x), y = GROUND, h = 120 + st.t * 15, lw = 1.2 + st.t * 0.9;
    var col = sp.col;
    var after = S.done && E;
    if (i === sel && !S.done) { ctx.shadowColor = 'rgba(155,227,122,.8)'; ctx.shadowBlur = 8; }
    ctx.lineCap = 'round';
    if (!s.act || s.act === 'tree') {
      var tx = x + st.lean * h, ty = y - h * (s.act === 'tree' ? 1.05 : 1);
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + st.lean * h * 0.3, y - h * 0.5, tx, ty); ctx.stroke();
      ctx.lineWidth = Math.max(1, lw * 0.35);
      var R = rng(F.seed ^ (i * 977));
      for (var b = 0; b < 5; b++) {
        var f = 0.4 + b * 0.12, bx = x + (tx - x) * f, by = y + (ty - y) * f, dir = R() < 0.5 ? -1 : 1;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + dir * (14 + R() * 16), by - 12 - R() * 14); ctx.stroke();
      }
      if (s.act === 'tree' && after && E.alive[i]) {
        ctx.fillStyle = 'rgba(110,170,80,.75)';
        ctx.beginPath(); ctx.arc(tx, ty + 10, 30, 0, 7); ctx.fill();
      }
      if (sp.dead) { ctx.strokeStyle = 'rgba(0,0,0,.25)'; }
    } else if (s.act === 'cut') {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 9); ctx.stroke();
      if (after && !sp.dead) {
        ctx.strokeStyle = '#8fd26a'; ctx.lineWidth = 1.5;
        for (var c = -1; c <= 1; c++) { ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + c * 7, y - 30); ctx.stroke(); }
      }
    } else if (s.act === 'lay') {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 8); ctx.stroke();
      if (s.snapped || sp.dead) {
        ctx.beginPath(); ctx.moveTo(x + 4, y - 5); ctx.lineTo(x + 2 + h * 0.55, y + 2); ctx.stroke();
        ctx.strokeStyle = '#ffb27a'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x - 3, y - 11); ctx.lineTo(x + 3, y - 6); ctx.lineTo(x - 1, y - 3); ctx.stroke();
      } else {
        var ang = s.hinge === 'shallow' ? 0.62 : s.hinge === 'deep' ? 0.26 : 0.34;
        var L = h * 0.85, ex = x + 2 + L * Math.cos(ang), ey = y - 8 - L * Math.sin(ang);
        ctx.beginPath(); ctx.moveTo(x + 2, y - 8); ctx.lineTo(ex, ey); ctx.stroke();
        if (after) {
          ctx.strokeStyle = E.alive[i] ? '#8fd26a' : 'rgba(170,170,170,.6)'; ctx.lineWidth = 1.5;
          for (var k = 1; k <= 6; k++) {
            var px = x + 2 + (ex - x - 2) * k / 7, py = y - 8 + (ey - y + 8) * k / 7;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 3, py - (E.alive[i] ? 14 : 5)); ctx.stroke();
          }
        }
      }
    }
    ctx.shadowBlur = 0;
  }

  /* ---------- pointing ---------- */
  function locate(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function stemAt(x, y) {
    if (y > BAR0 - 12) return -1;
    var best = -1, bd = 16;
    for (var i = 0; i < N; i++) { var d = Math.abs(sx(F.stems[i].x) - x); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  function point(e) {
    var m = locate(e), out = '—';
    hover = null;
    var i = stemAt(m.x, m.y);
    if (i >= 0) {
      hover = { s: i };
      var s = S.stems[i];
      out = 'Stem ' + (i + 1) + ': ' + stemWord(F, i) + '. ' + (!s.act ? 'Not touched yet.' : s.act === 'cut' ? 'Cut out.' :
        s.act === 'tree' ? 'Left as a tree.' : s.snapped ? 'Snapped.' : 'Laid with a ' + (s.hinge === 'good' ? 'good' : s.hinge === 'deep' ? 'thin' : 'thick') + ' hinge.');
    } else if (m.y >= BAR0 - 12) {
      var p = Math.floor((m.x - X0) / (2 * XS));
      if (p >= 0 && p < P) {
        hover = { p: p };
        var ev = E || evaluate(F, S, true);
        out = 'Yards ' + (p * 2 + 1) + '–' + (p * 2 + 2) + ': ' + (S.bound[p] ? 'staked and bound' : S.staked[p] ? 'staked, not bound' : 'not staked') +
          '. ' + (ev.proof[p] ? 'Thick enough to turn the ' + F.stock + '.' : 'Too thin at the bottom: the ' + F.stock + ' would find a way through.');
      }
    }
    $('cellOut').textContent = out;
    draw();
  }
  cv.addEventListener('pointermove', point);
  cv.addEventListener('pointerleave', function () { hover = null; $('cellOut').textContent = '—'; draw(); });
  cv.addEventListener('click', function (e) {
    var m = locate(e), i = stemAt(m.x, m.y);
    if (i >= 0 && !S.done) { sel = i; refresh(); }
  });

  $('bDeep').addEventListener('click', function () { doIt('deep'); });
  $('bGood').addEventListener('click', function () { doIt('good'); });
  $('bShallow').addEventListener('click', function () { doIt('shallow'); });
  $('bCut').addEventListener('click', function () { doIt('cut'); });
  $('bTree').addEventListener('click', function () { doIt('tree'); });
  $('bStake').addEventListener('click', function () { doIt('stake'); });
  $('bBind').addEventListener('click', function () { doIt('bind'); });
  $('bCutStakes').addEventListener('click', function () { doIt('cutStakes'); });
  $('bCutBinders').addEventListener('click', function () { doIt('cutBinders'); });
  $('bHome').addEventListener('click', home);
  $('bAgain').addEventListener('click', newGame);
  $('btnDayPrev').addEventListener('click', function () { offset--; newGame(); });
  $('btnDayNext').addEventListener('click', function () { offset++; newGame(); });
  $('btnDayToday').addEventListener('click', function () { offset = 0; newGame(); });
  document.addEventListener('keydown', function (e) {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key.toLowerCase();
    if (k === 'arrowleft' && !S.done) { sel = (sel + N - 1) % N; refresh(); e.preventDefault(); }
    else if (k === 'arrowright' && !S.done) { sel = (sel + 1) % N; refresh(); e.preventDefault(); }
    else if (k === '1') doIt('deep');
    else if (k === '2') doIt('good');
    else if (k === '3') doIt('shallow');
    else if (k === 'x') doIt('cut');
    else if (k === 't') doIt('tree');
    else if (k === 'k') doIt('stake');
    else if (k === 'b') doIt('bind');
    else if (k === 'h') home();
  });

  newGame();
})();
