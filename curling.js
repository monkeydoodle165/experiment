/* Drift — The Curling Pond
   A points medal on a frozen Scottish loch, between Christmas and New Year. The player throws one stone at a time
   at six set shots, two stones each, after a trial stone. The stone leaves the crampit straight at the skip's broom,
   loses speed to the ice, curls toward its handle as it slows, and is pushed by the loch's bias. Sweeping lowers the
   friction and the curl until the stone reaches the tee. Stones collide as equal discs. The day's number picks the
   loch, the year, the frost (and so the keenness), the draw, the bias and the side the umpire sets stones on; after
   that nothing is random. At the end the page lists every shot and draws every stone's track on one house. */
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
    var h = s ^ 0x6c75726c;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x1ce5) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function choose(R, arr) { return arr[Math.floor(R() * arr.length)]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- the rink (feet) ---------- */
  var G = 32.17;           // ft/s²
  var T = 114;             // crampit to far tee: thirty-eight yards
  var HOG = T - 19;        // hog score, a sixth of the rink short of the tee
  var BACK = T + 7;        // back score, at the edge of the house
  var SIDE = 7.5;          // brooms laid along each side
  var R = 0.5;             // stone radius
  var RINGS = [7, 4];
  var CLOCK = 2.5;         // ice seconds per real second
  var SWEEP_MU = 0.8, SWEEP_CURL = 0.55;
  var CURL_K = 0.4, CURL_V = 2;
  var MU0 = 0.012;         // the ice the weight scale is reckoned for

  /* ---------- the world ---------- */
  var LOCHS = [
    ['Duddingston Loch', 'Edinburgh', 'Under the crags of Arthur’s Seat, where the Duddingston society wrote down its rules in 1804 and the town walks out on Sunday to watch.'],
    ['Linlithgow Loch', 'West Lothian', 'Below the roofless palace, with the burgh’s rinks marked out along the north shore and a brazier on the bank.'],
    ['Carsebreck', 'Perthshire', 'A flooded meadow beside the railway, made for the great North and South matches, with a halt where the curling trains stop.'],
    ['Castle Semple Loch', 'Lochwinnoch', 'A long shallow loch that freezes early, with the mill hands and the farmers sharing the ice and arguing over the rink.'],
    ['the Castle Loch', 'Lochmaben', 'A Dumfriesshire loch with a curling history older than anyone can prove, and a club that says so at every dinner.'],
    ['Kilconquhar Loch', 'Fife', 'A small loch behind the village, sheltered by trees, where the ice is often the first in the county to bear.']
  ];
  var STONES = [
    ['Ailsa Craig', 'blue hone from the island rock in the Firth of Clyde, close-grained and quick on keen ice'],
    ['Crawfordjohn', 'dark whinstone from the Lanarkshire hills, heavy and steady'],
    ['Burnock Water', 'speckled Ayrshire stone, polished on the sole until it shines'],
    ['Carsphairn', 'grey Galloway granite, a pair the curler’s father played before him']
  ];
  var RIVALS = ['the schoolmaster', 'the smith', 'the minister', 'the miller', 'the laird’s factor', 'the doctor', 'a ploughman from the Mains', 'the innkeeper'];
  var FROSTS = [
    [14, 0.0096, 'A black frost of fourteen degrees. The ice rings underfoot and runs very keen.'],
    [18, 0.0104, 'Eighteen degrees and clear. Keen, hard ice that carries a stone well.'],
    [22, 0.0114, 'A steady frost of twenty-two degrees. Good, true ice.'],
    [25, 0.0122, 'Twenty-five degrees, with a skin of hoar on the ice swept off at nine.'],
    [28, 0.0134, 'A grey morning at twenty-eight degrees. The ice is sound but slow.'],
    [31, 0.0150, 'Barely a degree of frost and the sun on it. Dull, dragging ice; stones die early.']
  ];
  var DRAWS = [
    [0.75, 'The stones take little draw today; the ice is smooth and glassy.'],
    [1.0, 'A fair draw: a dying stone curls about a yard and a half on its last few yards.'],
    [1.25, 'Rough, frosty ice, and the stones draw strongly as they die.']
  ];

  var SHOTS = [
    { key: 'draw', name: 'Drawing', rule: 'No stone on the ice. Draw to the tee: 2 if your stone rests over the four-foot ring, 1 over the seven-foot.' },
    { key: 'guard', name: 'Guarding', rule: 'A stone on the tee. Lie in front of it, between the hog score and the tee stone, without touching it: 2 if your stone is within half a stone’s width of the line, 1 within a stone’s width.' },
    { key: 'strike', name: 'Striking', rule: 'A stone on the tee. Strike it: 2 if it is put clean out of the seven-foot ring, 1 if it is moved a foot or more but stays in.' },
    { key: 'raise', name: 'Raising', rule: 'A stone lies short of the house. Raise it in: 2 if it comes to rest over the four-foot ring, 1 over the seven-foot.' },
    { key: 'chap', name: 'Chap and lie', rule: 'A stone lies in the house. Chap it out and lie: 2 if it leaves the seven-foot ring and your stone stays in it, 1 if only it leaves.' },
    { key: 'wick', name: 'Inwicking', rule: 'A stone on the tee and another at an angle in front, seven feet off. Wick off the angled stone onto the tee stone: 2 if you touch the angled stone and then the tee stone, 1 if you touch the angled stone only.' }
  ];

  function makeWorld(offset) {
    var date = dateFor(offset);
    var Rr = rng(seedFor(date));
    var loch = choose(Rr, LOCHS);
    var year = int(Rr, 1844, 1895);
    var frost = choose(Rr, FROSTS);
    var draw = choose(Rr, DRAWS);
    var stone = choose(Rr, STONES);
    var biasDir = Rr() < 0.5 ? -1 : 1;
    var biasMag = choose(Rr, [0, 0.003, 0.006, 0.01]);
    var sides = SHOTS.map(function () { return Rr() < 0.5 ? -1 : 1; });
    var rival = choose(Rr, RIVALS);
    var rivalPts = int(Rr, 9, 16);
    return {
      date: date, offset: offset, loch: loch, year: year, frost: frost,
      mu: frost[1] * (0.97 + Rr() * 0.06), curl: draw[0], drawWord: draw[1], stone: stone,
      bias: biasDir * biasMag, biasDir: biasDir, biasMag: biasMag, sides: sides,
      rival: rival, rivalPts: rivalPts
    };
  }

  /* ---------- state ---------- */
  var W, shotIdx, stones, thrown, running, sweeping, sweptTime, broomY, hand, weightV, results, contacts, path, allPaths, settled;
  var audio = null;

  function weightFromSlider(v) { return 6.8 + (v / 1000) * 9.7; }       // 6.8 .. 16.5 ft/s
  function stopAt(v) { return v * v / (2 * MU0 * G); }
  function weightWord(v) {
    var d = stopAt(v);
    var where;
    if (d < HOG) where = 'hogged, short of the score';
    else if (d < T - 9) where = 'guard weight, ' + Math.round(T - d) + ' ft short of the tee';
    else if (d < T - 2) where = 'short draw, top of the house';
    else if (d <= T + 2) where = 'draw weight, to the tee';
    else if (d <= BACK) where = 'back-ring weight';
    else if (d < T + 40) where = 'through the house, a gentle chap';
    else if (d < T + 110) where = 'striking weight';
    else where = 'full strike, a running shot';
    return where;
  }
  function ftin(f) {
    var a = Math.abs(f), ft = Math.floor(a + 1e-6), inch = Math.round((a - ft) * 12);
    if (inch === 12) { ft++; inch = 0; }
    return (ft ? ft + ' ft ' : '') + inch + ' in';
  }

  function layout(idx) {
    var s = [];
    if (idx < 0) return s;
    var key = SHOTS[idx].key, side = W.sides[idx];
    function put(x, y, role) { s.push({ x: x, y: y, x0: x, y0: y, vx: 0, vy: 0, spin: 0, moving: false, removed: false, role: role, alpha: 1 }); }
    if (key === 'guard' || key === 'strike') put(T, 0, 'target');
    if (key === 'raise') put(T - 11, 1.1 * side, 'target');
    if (key === 'chap') put(T + 1.5, 2.2 * side, 'target');
    if (key === 'wick') { put(T, 0, 'target'); put(T - 4.95, 4.95 * side, 'wick'); }
    return s;
  }

  /* ---------- physics ---------- */
  function step(dt) {
    var any = false;
    for (var i = 0; i < stones.length; i++) {
      var s = stones[i];
      if (!s.moving || s.removed) continue;
      var v = Math.hypot(s.vx, s.vy);
      if (v < 1e-3) { s.moving = false; s.vx = s.vy = 0; continue; }
      var ux = s.vx / v, uy = s.vy / v;
      var swept = s === thrown && sweeping && s.x < T;
      var dec = W.mu * G * (swept ? SWEEP_MU : 1);
      var lat = s.spin * W.curl * CURL_K * dec / (1 + (v / CURL_V) * (v / CURL_V)) * (swept ? SWEEP_CURL : 1);
      var ax = -dec * ux - lat * uy, ay = -dec * uy + lat * ux + W.bias;
      var nvx = s.vx + ax * dt, nvy = s.vy + ay * dt;
      if (nvx * ux + nvy * uy <= 0) { s.moving = false; s.vx = s.vy = 0; continue; }
      s.vx = nvx; s.vy = nvy;
      s.x += s.vx * dt; s.y += s.vy * dt;
      any = true;
    }
    // collisions
    for (var a = 0; a < stones.length; a++) {
      for (var b = a + 1; b < stones.length; b++) {
        var A = stones[a], B = stones[b];
        if (A.removed || B.removed) continue;
        var dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
        if (d >= 2 * R || d === 0) continue;
        var nx = dx / d, ny = dy / d;
        var rel = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny;
        var overlap = 2 * R - d;
        A.x -= nx * overlap / 2; A.y -= ny * overlap / 2; B.x += nx * overlap / 2; B.y += ny * overlap / 2;
        if (rel <= 0) continue;
        var j = rel * (1 + 0.9) / 2;
        A.vx -= j * nx; A.vy -= j * ny; B.vx += j * nx; B.vy += j * ny;
        A.moving = B.moving = true;
        contacts.push([A.role, B.role]);
        clack(rel);
      }
    }
    // out of play
    for (var k = 0; k < stones.length; k++) {
      var st = stones[k];
      if (st.removed) continue;
      if (st.x - R > BACK || Math.abs(st.y) - R > SIDE) { st.removed = true; st.moving = false; }
    }
    return any || stones.some(function (s) { return s.moving && !s.removed; });
  }

  /* ---------- the throw ---------- */
  function throwStone() {
    if (running || settled) return;
    initAudio();
    var v = weightV;
    var dir = Math.atan2(broomY, T);
    thrown = { x: 0, y: 0, x0: 0, y0: 0, vx: v * Math.cos(dir), vy: v * Math.sin(dir), spin: hand, moving: true, removed: false, role: 'thrown', alpha: 1 };
    stones.push(thrown);
    contacts = []; path = [[0, 0]]; sweptTime = 0;
    running = true;
    $('bThrow').disabled = true; $('bSweep').disabled = false;
    setControls(false);
    $('msg').innerHTML = '';
    last = 0;
    requestAnimationFrame(frame);
  }

  var last = 0;
  function frame(ts) {
    if (!running) return;
    if (!last) last = ts;
    var real = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    var simT = real * CLOCK, n = Math.max(1, Math.round(simT * 240)), dt = simT / n;
    var moving = true;
    for (var i = 0; i < n; i++) {
      if (sweeping && thrown.moving && thrown.x < T) sweptTime += dt;
      moving = step(dt);
      if (!moving) break;
    }
    if (!thrown.removed) {
      var lp = path[path.length - 1];
      if (Math.hypot(thrown.x - lp[0], thrown.y - lp[1]) > 0.4) path.push([thrown.x, thrown.y]);
    }
    roar();
    hud();
    draw();
    if (moving) requestAnimationFrame(frame);
    else finish();
  }

  function finish() {
    running = false; sweeping = false;
    $('bSweep').disabled = true; $('bSweep').classList.remove('sweeping');
    if (audio) audio.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.1);
    if (!thrown.removed && thrown.x < HOG) { thrown.removed = true; thrown.hogged = true; }
    path.push([thrown.x, thrown.y]);
    var res = judge();
    settled = true;
    var weightName = weightWord(weightV);
    if (shotIdx < 0) {
      var stopped = thrown.removed ? (thrown.hogged ? 'hogged, ' + ftin(HOG - thrown.x) + ' short of the hog score' : 'over the back score or past the brooms') :
        (thrown.x < T ? ftin(T - thrown.x) + ' short of the tee' : ftin(thrown.x - T) + ' past the tee') + ', ' + ftin(thrown.y) + (thrown.y >= 0 ? ' right' : ' left');
      var reckon = stopAt(weightV);
      var actual = thrown.hogged || thrown.removed ? null : thrown.x;
      var cmp = actual === null ? '' : (actual < reckon - 4 ? ' The scale said it would go ' + Math.round(reckon - actual) + ' ft farther: <b>the ice is dull today</b>.' :
        actual > reckon + 4 ? ' The scale said it would stop ' + Math.round(actual - reckon) + ' ft shorter: <b>the ice is keen today</b>.' : ' That is about where the scale said: <b>middling ice</b>.');
      $('msg').innerHTML = 'Trial stone, <b>' + esc(weightName) + '</b>: it came to rest ' + stopped + '.' + cmp + (sweptTime > 0.2 ? ' (It was swept for ' + sweptTime.toFixed(0) + ' s, which carries it on.)' : '') + ' Now the medal.';
    } else {
      results.push({ shot: shotIdx, pts: res.pts, why: res.why, weight: weightName, broom: broomY, hand: hand, swept: sweptTime, path: path.slice() });
      allPaths.push({ path: path.slice(), pts: res.pts });
      $('msg').innerHTML = '<b>' + SHOTS[shotIdx].name + ': ' + res.pts + (res.pts === 1 ? ' point' : ' points') + '.</b> ' + esc(res.why);
    }
    hud();
    draw();
    if (results.length >= SHOTS.length * 2) { $('bNext').disabled = true; endGame(); }
    else { $('bNext').disabled = false; $('bNext').focus({ preventScroll: true }); }
  }

  function distTee(s) { return Math.hypot(s.x - T, s.y); }
  function inRing(s, r) { return !s.removed && distTee(s) - R <= r; }
  function judge() {
    if (shotIdx < 0) return { pts: 0, why: '' };
    var key = SHOTS[shotIdx].key;
    var t = stones.filter(function (s) { return s.role === 'target'; })[0];
    var w = stones.filter(function (s) { return s.role === 'wick'; })[0];
    var me = thrown;
    var hogged = me.hogged ? 'Your stone did not cross the hog score. ' : '';
    if (key === 'draw' || key === 'raise') {
      var s = key === 'draw' ? me : t;
      var nm = key === 'draw' ? 'Your stone' : 'The raised stone';
      if (key === 'raise' && !contacts.some(function (c) { return c.indexOf('target') >= 0; })) return { pts: 0, why: hogged + 'You missed the stone you were to raise.' };
      if (inRing(s, 4)) return { pts: 2, why: nm + ' lies ' + ftin(distTee(s)) + ' from the tee, over the four-foot ring.' };
      if (inRing(s, 7)) return { pts: 1, why: nm + ' lies ' + ftin(distTee(s)) + ' from the tee, inside the seven-foot ring.' };
      return { pts: 0, why: hogged + nm + (s.removed ? ' went out of play.' : ' is not in the house: ' + ftin(distTee(s)) + ' from the tee.') };
    }
    if (key === 'guard') {
      var moved = Math.hypot(t.x - t.x0, t.y - t.y0);
      if (me.removed) return { pts: 0, why: hogged || 'Your stone went out of play.' };
      if (moved > 0.08) return { pts: 0, why: 'You touched the tee stone and moved it ' + ftin(moved) + '. A guard must not touch.' };
      if (me.x < HOG || me.x > T - 2 * R + 0.02) return { pts: 0, why: 'A guard must lie between the hog score and the tee stone; yours is ' + (me.x > T ? 'behind the tee.' : 'beside it, not in front.') };
      var off = Math.abs(me.y);
      if (off <= R) return { pts: 2, why: 'A true guard, ' + ftin(T - me.x) + ' in front, ' + ftin(off) + ' off the line.' };
      if (off <= 2 * R) return { pts: 1, why: 'A guard ' + ftin(T - me.x) + ' in front, but ' + ftin(off) + ' off the line: it covers only part of the stone.' };
      return { pts: 0, why: 'Your stone lies ' + ftin(off) + ' off the line, and covers nothing.' };
    }
    if (key === 'strike') {
      var mv = Math.hypot(t.x - t.x0, t.y - t.y0);
      if (!inRing(t, 7)) return { pts: 2, why: 'Struck clean out of the house.' };
      if (mv >= 1) return { pts: 1, why: 'You moved it ' + ftin(mv) + ', but it stays in the house.' };
      return { pts: 0, why: hogged + (mv > 0.05 ? 'Barely a wick on it.' : 'You missed it.') };
    }
    if (key === 'chap') {
      var out = !inRing(t, 7);
      var lie = inRing(me, 7);
      if (out && lie) return { pts: 2, why: 'Chapped out, and your stone lies ' + ftin(distTee(me)) + ' from the tee.' };
      if (out) return { pts: 1, why: 'Chapped out, but your stone ' + (me.removed ? 'followed it off.' : 'ran out of the house.') };
      return { pts: 0, why: hogged + 'The stone is still in the house.' };
    }
    if (key === 'wick') {
      var first = -1, firstT = -1;
      for (var i = 0; i < contacts.length; i++) {
        var c = contacts[i];
        if (c.indexOf('thrown') < 0) continue;
        if (first < 0 && c.indexOf('wick') >= 0) first = i;
        if (firstT < 0 && c.indexOf('target') >= 0) firstT = i;
      }
      var tMoved = Math.hypot(t.x - t.x0, t.y - t.y0) > 0.05;
      if (first >= 0 && firstT > first) return { pts: 2, why: 'In off the angled stone and onto the tee stone: a true inwick.' };
      if (first >= 0) return { pts: 1, why: 'You wicked the angled stone but ' + (tMoved ? 'it was the angled stone, not yours, that reached the tee.' : 'never reached the tee stone.') };
      if (firstT >= 0) return { pts: 0, why: 'Straight onto the tee stone without the wick. Not the shot.' };
      return { pts: 0, why: hogged + 'Touched nothing.' };
    }
    return { pts: 0, why: '' };
  }

  function nextShot() {
    if (running) return;
    if (results.length >= SHOTS.length * 2) return;
    shotIdx = shotIdx < 0 ? 0 : Math.floor(results.length / 2);
    stones = layout(shotIdx);
    thrown = null; settled = false; path = [];
    $('bNext').disabled = true; $('bThrow').disabled = false;
    setControls(true);
    var n = results.length % 2 + 1;
    $('msg').innerHTML = '<b>' + SHOTS[shotIdx].name + ', stone ' + n + ' of 2.</b> ' + esc(SHOTS[shotIdx].rule);
    hud(); draw();
  }

  function setControls(on) {
    ['rWeight', 'bIn', 'bOut', 'bLeft', 'bRight'].forEach(function (id) { $(id).disabled = !on; });
  }

  /* ---------- end ---------- */
  function endGame() {
    var total = results.reduce(function (a, r) { return a + r.pts; }, 0);
    var v = $('verdict');
    var beat = total > W.rivalPts, tie = total === W.rivalPts;
    v.className = 'verdict ' + (beat || tie ? 'good' : 'warn');
    v.innerHTML = '<p><b>' + total + ' points out of ' + SHOTS.length * 4 + '.</b> ' +
      (beat ? 'The medal is yours, and the club will drink your health at the dinner. Last winter ' + esc(W.rival) + ' took it with ' + W.rivalPts + '.' :
        tie ? 'Level with ' + esc(W.rival) + '’s ' + W.rivalPts + ' from last winter. The umpire calls for a tie shot at the tee, and the light is going.' :
          esc(W.rival.charAt(0).toUpperCase() + W.rival.slice(1)) + ' took the medal last winter with ' + W.rivalPts + '; you are ' + (W.rivalPts - total) + ' short of that. There is always the next frost.') + '</p>' +
      '<p>' + verdictLine(total) + '</p>';
    var rows = results.map(function (r) {
      return '<tr><td>' + esc(SHOTS[r.shot].name) + '</td><td>' + esc(r.weight) + '</td><td>' + (r.hand > 0 ? 'in' : 'out') + '</td><td class="n">' +
        (Math.abs(r.broom) < 0.04 ? 'on the tee' : ftin(r.broom) + (r.broom > 0 ? ' R' : ' L')) + '</td><td class="n">' + r.swept.toFixed(0) + ' s</td><td>' + esc(r.why) + '</td><td class="n g' + r.pts + '">' + r.pts + '</td></tr>';
    }).join('');
    var rv = $('reveal');
    rv.style.display = '';
    rv.innerHTML = '<h5>The umpire’s card</h5><div class="tablewrap"><table class="card"><tr><th>Shot</th><th>Weight</th><th>Handle</th><th>Broom</th><th>Swept</th><th>Result</th><th>Pts</th></tr>' + rows + '</table></div>' +
      '<h5>Every stone you threw, on one house</h5><canvas id="tracks" width="760" height="360" aria-label="The last thirty feet of the rink with the track of every scored stone drawn on it, coloured by the points it made."></canvas>' +
      '<p>The ice today: ' + iceTruth() + '</p>';
    drawTracks();
    $('bAgain').style.display = '';
  }
  function verdictLine(total) {
    var by = SHOTS.map(function (s, i) { return results.filter(function (r) { return r.shot === i; }).reduce(function (a, r) { return a + r.pts; }, 0); });
    var best = 0, worst = 0;
    by.forEach(function (p, i) { if (p > by[best]) best = i; if (p < by[worst]) worst = i; });
    if (total >= 20) return 'A curler’s round. The old members will be telling it at the bonspiel for years.';
    return 'Best at <b>' + SHOTS[best].name.toLowerCase() + '</b> (' + by[best] + ' of 4), worst at <b>' + SHOTS[worst].name.toLowerCase() + '</b> (' + by[worst] + ' of 4).';
  }
  function iceTruth() {
    var keen = W.mu < MU0 * 0.95 ? 'keener than the weight scale, so every stone went ' + Math.round((MU0 / W.mu - 1) * 100) + '% farther than it promised' :
      W.mu > MU0 * 1.05 ? 'duller than the weight scale, so every stone went ' + Math.round((1 - MU0 / W.mu) * 100) + '% shorter than it promised' : 'within a few per cent of the weight scale';
    var bias = W.biasMag === 0 ? 'no bias at all' : 'a ' + (W.biasMag < 0.005 ? 'slight' : W.biasMag < 0.008 ? 'steady' : 'strong') + ' bias toward the ' + (W.biasDir > 0 ? 'right' : 'left') + ' bank, about ' + ftin(0.5 * W.biasMag * 600) + ' on a draw';
    return keen + '; ' + W.drawWord.charAt(0).toLowerCase() + W.drawWord.slice(1, -1) + '; and ' + bias + '.';
  }

  /* ---------- drawing ---------- */
  var cv, cx;
  var TOP = { x0: -4, x1: T + 10, py: 8, h: 104 };
  var ZOOM = { x0: T - 24, x1: T + 9, py: 128, h: 344 };
  function topX(x) { return (x - TOP.x0) / (TOP.x1 - TOP.x0) * 760; }
  function topY(y) { return TOP.py + TOP.h / 2 + y / (SIDE + 0.8) * TOP.h / 2; }
  function zs() { return 760 / (ZOOM.x1 - ZOOM.x0); }
  function zX(x) { return (x - ZOOM.x0) * zs(); }
  function zY(y) { return ZOOM.py + ZOOM.h / 2 + y * zs(); }

  function iceBg(c, x, y, w, h, seed) {
    var gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#dbe7f0'); gr.addColorStop(0.5, '#c9dbe8'); gr.addColorStop(1, '#d6e3ec');
    c.fillStyle = gr; c.fillRect(x, y, w, h);
    var Rr = rng(seed);
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1;
    for (var i = 0; i < 40; i++) {
      var sx = x + Rr() * w, sy = y + Rr() * h, l = 10 + Rr() * 50, a = (Rr() - 0.5) * 0.5;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); c.stroke();
    }
    c.strokeStyle = 'rgba(90,120,150,.12)';
    for (var k = 0; k < 6; k++) {
      var bx = x + Rr() * w, by = y + Rr() * h;
      c.beginPath(); c.moveTo(bx, by);
      for (var m = 0; m < 4; m++) { bx += (Rr() - 0.3) * 60; by += (Rr() - 0.5) * 30; c.lineTo(bx, by); }
      c.stroke();
    }
  }
  function snowBank(c, y, h, up) {
    var Rr = rng(77 + (up ? 1 : 0));
    c.fillStyle = '#f4f8fb';
    c.beginPath(); c.moveTo(0, up ? y + h : y);
    for (var x = 0; x <= 760; x += 20) c.lineTo(x, up ? y + h - Rr() * 6 : y + Rr() * 6);
    c.lineTo(760, up ? y : y + h); c.lineTo(0, up ? y : y + h); c.closePath(); c.fill();
  }

  function drawStone(c, px, py, rad, s) {
    c.save();
    c.globalAlpha = s.removed ? 0.25 : 1;
    c.fillStyle = 'rgba(40,60,80,.25)';
    c.beginPath(); c.arc(px + rad * 0.15, py + rad * 0.2, rad, 0, 7); c.fill();
    var gr = c.createRadialGradient(px - rad * 0.3, py - rad * 0.3, rad * 0.1, px, py, rad);
    var thrownStone = s.role === 'thrown';
    gr.addColorStop(0, thrownStone ? '#8a929c' : '#9aa3a8'); gr.addColorStop(1, thrownStone ? '#3d444d' : '#555e66');
    c.fillStyle = gr; c.beginPath(); c.arc(px, py, rad, 0, 7); c.fill();
    c.strokeStyle = 'rgba(20,25,30,.6)'; c.lineWidth = Math.max(1, rad * 0.08); c.stroke();
    if (rad > 6) {
      c.fillStyle = thrownStone ? '#b23a48' : s.role === 'wick' ? '#2f6f8f' : '#2f4f8f';
      c.beginPath(); c.ellipse(px, py, rad * 0.55, rad * 0.22, s.spin < 0 ? 0.5 : -0.5, 0, 7); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.stroke();
    }
    c.restore();
  }

  function drawHouse(c, X, Y, scale) {
    var tx = X(T), ty = Y(0);
    c.lineWidth = Math.max(1, scale * 0.08);
    c.fillStyle = 'rgba(178,58,72,.10)'; c.beginPath(); c.arc(tx, ty, 7 * scale, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(tx, ty, 4 * scale, 0, 7); c.fill();
    c.strokeStyle = '#7a2a34';
    RINGS.forEach(function (r) { c.beginPath(); c.arc(tx, ty, r * scale, 0, 7); c.stroke(); });
    c.strokeStyle = 'rgba(40,50,70,.55)';
    c.beginPath(); c.moveTo(tx - 0.5 * scale, ty); c.lineTo(tx + 0.5 * scale, ty); c.moveTo(tx, ty - 0.5 * scale); c.lineTo(tx, ty + 0.5 * scale); c.stroke();
  }

  function drawScores(c, X, Y, scale, label) {
    c.strokeStyle = 'rgba(60,70,90,.55)'; c.lineWidth = 1;
    // middle line
    c.setLineDash([4, 6]); c.beginPath(); c.moveTo(X(Math.max(0, ZOOM.x0 - 200)), Y(0)); c.lineTo(X(BACK + 2), Y(0)); c.stroke(); c.setLineDash([]);
    // hog score (wavy)
    c.strokeStyle = 'rgba(50,60,80,.75)'; c.lineWidth = Math.max(1.2, scale * 0.06);
    c.beginPath();
    for (var y = -SIDE; y <= SIDE; y += 0.25) { var px = X(HOG) + Math.sin(y * 3) * Math.min(3, scale * 0.08), py = Y(y); if (y === -SIDE) c.moveTo(px, py); else c.lineTo(px, py); }
    c.stroke();
    // back score
    c.beginPath(); c.moveTo(X(BACK), Y(-SIDE)); c.lineTo(X(BACK), Y(SIDE)); c.stroke();
    // tee line
    c.strokeStyle = 'rgba(60,70,90,.35)'; c.beginPath(); c.moveTo(X(T), Y(-SIDE)); c.lineTo(X(T), Y(SIDE)); c.stroke();
    if (label) {
      c.fillStyle = 'rgba(30,40,60,.7)'; c.font = '600 11px ui-monospace,Menlo,monospace';
      c.fillText('HOG SCORE', X(HOG) + 6, Y(-SIDE) + 14);
      c.fillText('TEE', X(T) + 4, Y(-SIDE) + 14);
      c.fillText('BACK SCORE', X(BACK) - 76, Y(SIDE) - 6);
    }
  }

  function drawBroom(c, px, py, scale) {
    c.save();
    c.translate(px, py);
    c.strokeStyle = '#6b4a2a'; c.lineWidth = Math.max(2, scale * 0.12);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(scale * 2.2, -scale * 1.3); c.stroke();
    c.fillStyle = '#9a7a3a';
    c.beginPath(); c.moveTo(-scale * 0.3, scale * 0.45); c.lineTo(scale * 0.35, -scale * 0.55); c.lineTo(-scale * 0.75, -scale * 0.35); c.closePath(); c.fill();
    c.restore();
    c.strokeStyle = 'rgba(178,58,72,.9)'; c.lineWidth = 2;
    c.beginPath(); c.arc(px, py, 4, 0, 7); c.stroke();
  }

  function draw() {
    var c = cx;
    c.clearRect(0, 0, 760, 480);
    c.fillStyle = '#e8eef3'; c.fillRect(0, 0, 760, 480);
    // top strip
    iceBg(c, 0, TOP.py, 760, TOP.h, 11);
    snowBank(c, TOP.py - 8, 8, true); snowBank(c, TOP.py + TOP.h, 8, false);
    drawScores(c, topX, topY, TOP.h / 2 / (SIDE + 0.8), false);
    drawHouse(c, topX, topY, TOP.h / 2 / (SIDE + 0.8));
    // crampit
    c.fillStyle = '#4a4f57'; c.fillRect(topX(-2.2), topY(-0.7), topX(-0.5) - topX(-2.2), topY(0.7) - topY(-0.7));
    // aim line
    if (!running && !settled) {
      c.strokeStyle = 'rgba(178,58,72,.55)'; c.setLineDash([3, 4]); c.lineWidth = 1;
      c.beginPath(); c.moveTo(topX(0), topY(0)); c.lineTo(topX(T), topY(broomY)); c.stroke(); c.setLineDash([]);
    }
    if (path && path.length > 1) {
      c.strokeStyle = 'rgba(178,58,72,.7)'; c.lineWidth = 1.2; c.beginPath();
      path.forEach(function (p, i) { if (i) c.lineTo(topX(p[0]), topY(p[1])); else c.moveTo(topX(p[0]), topY(p[1])); });
      if (thrown && !thrown.removed) c.lineTo(topX(thrown.x), topY(thrown.y));
      c.stroke();
    }
    var ts = TOP.h / 2 / (SIDE + 0.8);
    stones.forEach(function (s) { drawStone(c, topX(s.x), topY(s.y), Math.max(2.5, R * ts * 1.2), s); });
    if (!running && !settled) drawBroom(c, topX(T), topY(broomY), 4);
    // label strip
    c.fillStyle = 'rgba(30,40,60,.65)'; c.font = '600 10px ui-monospace,Menlo,monospace';
    c.fillText('CRAMPIT', 6, TOP.py + TOP.h - 6);
    c.fillText('38 YARDS', topX(T / 2) - 24, TOP.py + TOP.h - 6);

    // zoom view
    var s = zs();
    iceBg(c, 0, ZOOM.py, 760, ZOOM.h, 23);
    c.save(); c.beginPath(); c.rect(0, ZOOM.py, 760, ZOOM.h); c.clip();
    drawScores(c, zX, zY, s, true);
    drawHouse(c, zX, zY, s);
    // side brooms (limits)
    c.strokeStyle = 'rgba(107,74,42,.35)'; c.lineWidth = 3; c.setLineDash([18, 10]);
    c.beginPath(); c.moveTo(0, zY(-SIDE)); c.lineTo(760, zY(-SIDE)); c.moveTo(0, zY(SIDE)); c.lineTo(760, zY(SIDE)); c.stroke(); c.setLineDash([]);
    if (path && path.length > 1) {
      c.strokeStyle = 'rgba(178,58,72,.6)'; c.lineWidth = 2; c.beginPath();
      path.forEach(function (p, i) { if (i) c.lineTo(zX(p[0]), zY(p[1])); else c.moveTo(zX(p[0]), zY(p[1])); });
      if (thrown && !thrown.removed) c.lineTo(zX(thrown.x), zY(thrown.y));
      c.stroke();
    }
    stones.forEach(function (st) {
      if (st.x < ZOOM.x0 - 2) return;
      drawStone(c, zX(st.x), zY(st.y), R * s, st);
      if (st === thrown && running && sweeping && st.x < T) {
        c.strokeStyle = 'rgba(107,74,42,.7)'; c.lineWidth = 2;
        var off = Math.sin(performance.now() / 60) * 0.5 * s;
        c.beginPath(); c.moveTo(zX(st.x + 1.4), zY(st.y) - s * 0.6 + off); c.lineTo(zX(st.x + 1.4), zY(st.y) + s * 0.6 + off); c.stroke();
      }
    });
    if (!running && !settled) drawBroom(c, zX(T), zY(broomY), s * 0.6);
    c.restore();
    // bias arrow
    if (W.biasMag > 0) {
      c.fillStyle = 'rgba(30,40,60,.6)'; c.font = '600 11px ui-monospace,Menlo,monospace';
      c.fillText('BIAS ' + (W.biasDir > 0 ? '↓' : '↑'), 8, ZOOM.py + 16);
    }
    c.fillStyle = 'rgba(30,40,60,.6)'; c.font = '600 11px ui-monospace,Menlo,monospace';
    c.fillText('THE HOUSE', 8, ZOOM.py + ZOOM.h - 8);
  }

  function drawTracks() {
    var tc = $('tracks'); if (!tc) return;
    var c = tc.getContext('2d');
    var x0 = T - 24, x1 = T + 9, sc = 760 / (x1 - x0);
    function X(x) { return (x - x0) * sc; }
    function Y(y) { return 180 + y * sc; }
    iceBg(c, 0, 0, 760, 360, 31);
    drawScores(c, X, Y, sc, true);
    drawHouse(c, X, Y, sc);
    var col = ['#d0384a', '#c89a1e', '#1c9a78'];
    allPaths.forEach(function (p) {
      c.strokeStyle = col[p.pts]; c.lineWidth = 2; c.globalAlpha = 0.8; c.beginPath();
      p.path.forEach(function (q, i) { if (i) c.lineTo(X(q[0]), Y(q[1])); else c.moveTo(X(q[0]), Y(q[1])); });
      c.stroke();
      var e = p.path[p.path.length - 1];
      c.fillStyle = col[p.pts]; c.beginPath(); c.arc(X(e[0]), Y(e[1]), 4, 0, 7); c.fill();
    });
    c.globalAlpha = 1;
    c.font = '600 11px ui-monospace,Menlo,monospace';
    [['2 points', 2], ['1 point', 1], ['none', 0]].forEach(function (l, i) { c.fillStyle = col[l[1]]; c.fillText('— ' + l[0], 12, 40 + i * 16); });
  }

  /* ---------- sound: the roar ---------- */
  function initAudio() {
    if (audio || !$('cSound').checked) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      var ctx = new AC();
      var len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), lastV = 0;
      for (var i = 0; i < len; i++) { lastV = (lastV + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = lastV * 3.5; }
      var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
      var g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(ctx.destination); src.start();
      audio = { ctx: ctx, g: g, f: f };
    } catch (e) { audio = null; }
  }
  function roar() {
    if (!audio) return;
    var on = $('cSound').checked;
    var v = 0;
    stones.forEach(function (s) { if (s.moving && !s.removed) v = Math.max(v, Math.hypot(s.vx, s.vy)); });
    audio.g.gain.setTargetAtTime(on ? Math.min(0.5, v / 18) : 0, audio.ctx.currentTime, 0.08);
    audio.f.frequency.setTargetAtTime(140 + v * 18 + (sweeping ? 200 : 0), audio.ctx.currentTime, 0.1);
  }
  function clack(rel) {
    if (!audio || !$('cSound').checked) return;
    var ctx = audio.ctx, t = ctx.currentTime;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(300, t + 0.08);
    g.gain.setValueAtTime(Math.min(0.6, rel / 10), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.14);
  }

  /* ---------- HUD and controls ---------- */
  function hud() {
    var stoneN = settled ? (results.length - 1) % 2 + 1 : results.length % 2 + 1;
    $('hShot').textContent = shotIdx < 0 ? 'Trial stone' : SHOTS[shotIdx].name + ' · ' + stoneN + '/2';
    var v = thrown && !thrown.removed ? Math.hypot(thrown.vx, thrown.vy) : 0;
    $('hSpeed').textContent = running ? (v > 0.05 ? v.toFixed(1) + ' ft/s' : 'at rest') : (settled ? 'at rest' : 'in hand');
    $('hSwept').textContent = running || settled ? sweptTime.toFixed(1) + ' s' : '—';
    var total = results.reduce(function (a, r) { return a + r.pts; }, 0);
    $('hScore').textContent = total + ' of ' + results.length * 2;
    $('oWeight').textContent = weightWord(weightV);
    $('oBroom').textContent = Math.abs(broomY) < 0.04 ? 'broom on the tee' : ftin(broomY) + (broomY > 0 ? ' right' : ' left');
  }
  function setHand(h) {
    hand = h;
    $('bIn').setAttribute('aria-pressed', h > 0 ? 'true' : 'false');
    $('bOut').setAttribute('aria-pressed', h < 0 ? 'true' : 'false');
    hud();
  }
  function moveBroom(dy) { broomY = clamp(Math.round((broomY + dy) * 12) / 12, -SIDE + 0.5, SIDE - 0.5); hud(); draw(); }
  function sweepOn() { if (!running || !thrown || thrown.x >= T) return; sweeping = true; $('bSweep').classList.add('sweeping'); }
  function sweepOff() { sweeping = false; $('bSweep').classList.remove('sweeping'); }

  function plaque() {
    $('pWho').textContent = 'The points medal · ' + W.year + ' · ' + W.loch[1];
    $('pName').textContent = W.loch[0].charAt(0).toUpperCase() + W.loch[0].slice(1);
    $('pBlurb').innerHTML = esc(W.loch[2]);
    $('pBook').textContent = 'Last winter the medal went to ' + W.rival + ', with ' + W.rivalPts + ' points of a possible ' + SHOTS.length * 4 + '.';
    var crews = [
      ['The frost', W.frost[2]],
      ['The draw', W.drawWord],
      ['The bias', W.biasMag === 0 ? 'The loch lies dead level today; no bias that anyone can find.' : 'The old hands say the ice leans toward the ' + (W.biasDir > 0 ? 'right' : 'left') + ' bank today, ' + (W.biasMag < 0.005 ? 'only a little.' : W.biasMag < 0.008 ? 'enough to notice on a slow stone.' : 'and it will take a slow draw a yard off line.')],
      ['Your stones', 'A pair of ' + W.stone[0] + ', ' + W.stone[1] + '.']
    ];
    $('crews').innerHTML = crews.map(function (c) { return '<div class="crew"><b>' + esc(c[0]) + '</b>' + esc(c[1]) + '</div>'; }).join('');
    $('dayOut').textContent = W.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (W.offset === 0 ? ' (today)' : '');
  }

  function start(offset) {
    running = false; sweeping = false;
    W = makeWorld(offset);
    shotIdx = -1; stones = []; thrown = null; results = []; allPaths = []; path = []; contacts = [];
    settled = false; sweptTime = 0; broomY = 0;
    setHand(1);
    weightV = weightFromSlider(+$('rWeight').value);
    plaque();
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('reveal').innerHTML = '';
    $('bAgain').style.display = 'none';
    $('bThrow').disabled = false; $('bNext').disabled = true; $('bSweep').disabled = true;
    setControls(true);
    $('msg').innerHTML = '<b>The trial stone.</b> Throw one on empty ice to see how the ice runs today. It does not count.';
    hud(); draw();
  }

  function init() {
    cv = $('ice'); cx = cv.getContext('2d');
    var offset = 0;
    $('rWeight').addEventListener('input', function () { weightV = weightFromSlider(+this.value); hud(); });
    $('bIn').addEventListener('click', function () { setHand(1); });
    $('bOut').addEventListener('click', function () { setHand(-1); });
    $('bLeft').addEventListener('click', function () { moveBroom(-0.25); });
    $('bRight').addEventListener('click', function () { moveBroom(0.25); });
    $('bThrow').addEventListener('click', throwStone);
    $('bNext').addEventListener('click', nextShot);
    var sw = $('bSweep');
    sw.addEventListener('pointerdown', function (e) { e.preventDefault(); sweepOn(); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { sw.addEventListener(ev, sweepOff); });
    cv.addEventListener('pointerdown', function (e) {
      if (running || settled) return;
      var r = cv.getBoundingClientRect();
      var py = (e.clientY - r.top) * (480 / r.height);
      var y;
      if (py >= ZOOM.py) y = (py - ZOOM.py - ZOOM.h / 2) / zs();
      else y = (py - TOP.py - TOP.h / 2) / (TOP.h / 2) * (SIDE + 0.8);
      broomY = 0; moveBroom(y);
    });
    document.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
      if (e.key === ' ') { if (running) { e.preventDefault(); sweepOn(); } }
      else if (e.key === 'Enter') { if (!running && !settled && !$('bThrow').disabled) { e.preventDefault(); throwStone(); } else if (!$('bNext').disabled && e.target !== $('bNext')) { e.preventDefault(); nextShot(); } }
      else if (e.key === 'ArrowLeft' && !running && !settled) { e.preventDefault(); moveBroom(-0.25); }
      else if (e.key === 'ArrowRight' && !running && !settled) { e.preventDefault(); moveBroom(0.25); }
    });
    document.addEventListener('keyup', function (e) { if (e.key === ' ') sweepOff(); });
    $('cSound').addEventListener('change', function () { if (this.checked) initAudio(); else if (audio) audio.g.gain.value = 0; });
    $('bAgain').addEventListener('click', function () { start(offset); window.scrollTo({ top: $('ice').getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' }); });
    $('btnDayPrev').addEventListener('click', function () { offset--; start(offset); });
    $('btnDayNext').addEventListener('click', function () { offset++; start(offset); });
    $('btnDayToday').addEventListener('click', function () { offset = 0; start(offset); });
    start(0);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
