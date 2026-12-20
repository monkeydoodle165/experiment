/* Drift — The First Foot
   Hogmanay in a Scottish burgh. When the bells ring midnight the player sets out from the Cross as the first foot,
   the first person over each household's threshold in the new year, carrying a basket packed before the bells: coal,
   salt, black bun, shortbread and a bottle. Every household hopes for particular gifts, every one offers a dram, and
   every one is also expecting somebody else, a cousin or a neighbour, at a rough time. Arrive after them and you are
   only a visitor. Drams make the streets longer. The day's number lays out the town, the snow, the households, their
   wishes and the true times of the rivals; after that nothing is random. */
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
    var h = s ^ 0x1f00f007;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x7a11c3) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function choose(R, arr) { return arr[Math.floor(R() * arr.length)]; }
  function shuffle(R, arr) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- the world ---------- */
  var TOWNS = [
    ['Kirkcaldy', 'the Mercat Cross', 'A long town strung out along the Forth, linoleum and flax, and every close running down to the shore.'],
    ['Perth', 'the Cross', 'The Fair City, with the Tay black beside it and the North Inch white under snow.'],
    ['Dumfries', 'the Midsteeple', 'A Border market town where they still point out the house the poet died in.'],
    ['Arbroath', 'the Cross', 'A fishing town where half the doors smell of smokies and the other half of jute.'],
    ['Stirling', 'the Mercat Cross', 'The old town climbs the hill to the castle, and the wynds are steep enough to want a rope on a frosty night.'],
    ['Elgin', 'the Muckle Cross', 'A cathedral town in the Laigh of Moray, quiet all year except tonight.'],
    ['Hawick', 'the Horse', 'A mill town of tweed and hosiery, where the frames stop for two days and nobody pretends otherwise.'],
    ['Dunfermline', 'the Cross', 'A weaving town of damask linen, with the abbey bells answering the steeple.']
  ];
  var SNOWS = [
    [1.0, 'A hard, dry frost and swept causeways: the walking is easy.'],
    [1.15, 'An inch of fresh snow on the setts, crunching but sure.'],
    [1.3, 'Snow lying deep in the wynds and drifting at the corners.'],
    [1.45, 'Snow over ice. Every step down a close is a negotiation.']
  ];
  var GIFTS = [
    ['coal', 'coal', 'A lump of coal for the fire, so the house is warm all year.'],
    ['salt', 'salt', 'A twist of salt, for flavour and plenty.'],
    ['bun', 'black bun', 'Black bun, the dense fruit cake in pastry kept for New Year.'],
    ['short', 'shortbread', 'A round of shortbread, so the house never goes hungry.'],
    ['dram', 'a dram', 'A dram poured from your own bottle for the head of the house.']
  ];
  var GIDX = { coal: 0, salt: 1, bun: 2, short: 3, dram: 4 };
  /* [kind, wishes, said, talk minutes, offers dram?, dislikes] */
  var KINDS = [
    ['a widow', ['coal', 'bun'], 'She has not had a fire worth the name since October, and she was always fond of a bit of bun.', 18, true, null],
    ['a fisher house', ['salt', 'coal', 'dram'], 'Salt on the table and a dram for the skipper, or the boats will not fish this year.', 20, true, null],
    ['the schoolmaster', ['short', 'dram'], 'He keeps a decent whisky and judges yours. His wife bakes, and judges your shortbread.', 22, true, null],
    ['a Free Kirk elder', ['coal', 'bun', 'salt'], 'A temperance house: tea and a scone, and he will take a bottle over his step as an insult.', 15, false, 'dram'],
    ['the cooper', ['dram', 'coal'], 'A man who makes barrels for a distillery expects you to know what goes in them.', 16, true, null],
    ['a weaver’s family', ['short', 'bun', 'coal'], 'Six bairns, all awake, all hoping you have something sweet in that basket.', 25, true, null],
    ['the baker', ['coal', 'salt'], 'He has made black bun for half the town and does not need yours.', 14, true, 'bun'],
    ['the carter', ['dram', 'short'], 'He has been out in the cold with the horse all day and wants warming on both sides.', 16, true, null],
    ['the sailmaker', ['salt', 'dram'], 'A loft full of canvas and a man who has crossed the line four times.', 18, true, null],
    ['a newly married pair', ['coal', 'salt', 'bun', 'dram'], 'Their first New Year in the house. Everything you bring counts double in their eyes, and they will tell you so.', 24, true, null],
    ['the minister’s man', ['bun', 'short'], 'He keeps the manse boiler and the manse secrets, and has a sweet tooth.', 15, true, null],
    ['two mill girls in lodgings', ['short', 'coal'], 'They have a grate the size of a book and laugh at everything.', 20, true, null]
  ];
  var NAMES = ['Grant', 'Murray', 'Paterson', 'Lindsay', 'Baxter', 'Hendry', 'Rennie', 'Keillor', 'Sime', 'Doig', 'Moffat', 'Laing', 'Imrie', 'Bruce', 'Christie', 'Fyfe', 'Lumsden', 'Ogilvie'];
  var RIVALS = ['a cousin from Leith', 'the lad from next door', 'the sweep', 'a brother-in-law off the boats', 'the doctor’s groom', 'an uncle from the country', 'the beadle', 'a fair-haired neighbour'];
  var CAP = 12, BOTTLE = 8, END = 180, DRUNK = 7;

  var COLS = 7, ROWS = 4, CW = 640, CH = 440;

  function build(seed) {
    var R = rng(seed);
    var t = choose(R, TOWNS);
    var W = {
      town: t[0], cross: t[1], blurb: t[2], year: int(R, 1848, 1899),
      snow: choose(R, SNOWS)
    };
    /* street grid */
    var nodes = [];
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
      nodes.push({ id: nodes.length, r: r, c: c,
        x: 52 + c * 89 + (r === 1 ? 0 : int(R, -16, 16)),
        y: 62 + r * 104 + (r === 1 ? int(R, -4, 4) : int(R, -14, 14)) });
    }
    var edges = [], cand = [];
    function key(a, b) { return a < b ? a + '-' + b : b + '-' + a; }
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
      var i = r * COLS + c;
      if (c < COLS - 1) cand.push([i, i + 1, r === 1 ? 1 : 0.8]);
      if (r < ROWS - 1) cand.push([i, i + COLS, 0.7]);
    }
    var par = nodes.map(function (n) { return n.id; });
    function find(x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }
    var have = {};
    cand.forEach(function (e) { if (R() < e[2]) { edges.push([e[0], e[1]]); have[key(e[0], e[1])] = 1; par[find(e[0])] = find(e[1]); } });
    shuffle(R, cand).forEach(function (e) {
      if (find(e[0]) !== find(e[1])) { edges.push([e[0], e[1]]); have[key(e[0], e[1])] = 1; par[find(e[0])] = find(e[1]); }
    });
    W.nodes = nodes; W.edges = edges;
    W.adj = nodes.map(function () { return []; });
    edges.forEach(function (e) {
      var a = nodes[e[0]], b = nodes[e[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
      W.adj[e[0]].push([e[1], d]); W.adj[e[1]].push([e[0], d]);
    });
    W.start = 1 * COLS + 3;
    /* households */
    var spots = nodes.map(function (n) { return n.id; }).filter(function (id) { return id !== W.start; });
    shuffle(R, spots);
    var kinds = shuffle(R, KINDS.slice()), names = shuffle(R, NAMES.slice()), rivals = shuffle(R, RIVALS.slice().concat(RIVALS));
    W.houses = [];
    for (var h = 0; h < 9; h++) {
      var k = kinds[h], hint = 15 * int(R, 3, 11);
      W.houses.push({
        node: spots[h], name: 'the ' + names[h] + 's', sur: names[h], kind: k[0], wishes: k[1], said: k[2],
        talk: Math.round(k[3] * 0.6) + int(R, -2, 2), dram: k[4], dislike: k[5],
        rival: rivals[h], hint: hint, rivalAt: Math.max(12, hint + int(R, -12, 12)),
        side: R() < 0.5 ? -1 : 1
      });
    }
    W.houses.sort(function (a, b) { return a.hint - b.hint; });
    W.flakes = [];
    for (var f = 0; f < 120; f++) W.flakes.push([R() * CW, R() * CH, 0.4 + R() * 1.4, R()]);
    return W;
  }

  function dijkstra(W, from) {
    var n = W.nodes.length, dist = [], prev = [], done = [];
    for (var i = 0; i < n; i++) { dist.push(Infinity); prev.push(-1); done.push(false); }
    dist[from] = 0;
    for (var k = 0; k < n; k++) {
      var u = -1;
      for (i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0 || dist[u] === Infinity) break;
      done[u] = true;
      W.adj[u].forEach(function (e) { if (dist[u] + e[1] < dist[e[0]]) { dist[e[0]] = dist[u] + e[1]; prev[e[0]] = u; } });
    }
    return { dist: dist, prev: prev };
  }
  function pathTo(D, to) { var p = []; for (var v = to; v >= 0; v = D.prev[v]) p.unshift(v); return p; }

  function clock(m) {
    var h = Math.floor(m / 60), mm = Math.floor(m % 60);
    return (h === 0 ? 12 : h) + ':' + (mm < 10 ? '0' : '') + mm + ' am';
  }
  function roughly(m) {
    var h = Math.floor(m / 60), q = m % 60;
    var hs = ['midnight', 'one', 'two', 'three'][h];
    if (q === 0) return h === 0 ? 'just after the bells' : hs + ' o’clock';
    if (q === 15) return 'a quarter past ' + (h === 0 ? 'twelve' : hs);
    if (q === 30) return 'half past ' + (h === 0 ? 'twelve' : hs);
    return 'a quarter to ' + ['one', 'two', 'three', 'four'][h];
  }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /* ---------- the page ---------- */
  var dayOffset = 0, W, st, actx = null, raf = 0, lastT = 0;
  var PER_BLOCK = 2.4; /* minutes per 89px on swept causeway, sober, unladen */

  function fresh() {
    return { phase: 'pack', pack: { coal: 4, salt: 2, bun: 2, short: 2 }, bottle: BOTTLE,
      basket: null, t: 0, at: W.start, drams: 0, luck: 0, route: [W.start], walk: null, house: null,
      log: [], msg: '' };
  }
  function used() { var p = st.pack; return p.coal + p.salt + p.bun + p.short; }
  function walkFactor() {
    var f = W.snow[0] * (1 + 0.13 * st.drams + (st.drams >= 5 ? 0.25 : 0));
    if (st.basket) f *= 1 + 0.025 * st.basket.coal;
    return f;
  }

  function load() {
    stop();
    var d = dateFor(dayOffset);
    W = build(seedFor(d));
    st = fresh();
    var dl = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    $('pWho').textContent = 'Hogmanay, ' + W.year + ' · ' + W.town;
    $('pName').textContent = 'From ' + W.cross + ', when the bells stop';
    $('pBlurb').innerHTML = esc(W.blurb) + ' <b>' + esc(W.snow[1]) + '</b>';
    $('crews').innerHTML = W.houses.map(function (h, i) {
      return '<div class="crew"><b>' + (i + 1) + '. ' + esc(h.name) + ' · ' + esc(h.kind) + '</b>' + esc(h.said) +
        ' <i>Expecting ' + esc(h.rival) + ' about ' + esc(roughly(h.hint)) + '.</i></div>';
    }).join('');
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('bAgain').style.display = 'none';
    st.msg = 'Pack the basket before the bells. It holds ' + CAP + ' things, and coal is heavy. The bottle is full: ' + BOTTLE + ' drams, for pouring and for taking.';
    render();
  }
  function restart() {
    stop();
    st = fresh();
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('bAgain').style.display = 'none';
    st.msg = 'Back to the Cross. Same town, same households, same rivals on the same clock.';
    render();
  }

  /* ---------- controls ---------- */
  function render() {
    hud();
    var p = $('panel'), h = '';
    if (st.phase === 'pack') {
      h += '<h5>The basket · ' + used() + ' of ' + CAP + '</h5><div class="pack">';
      ['coal', 'salt', 'bun', 'short'].forEach(function (g) {
        var G = GIFTS[GIDX[g]];
        h += '<div class="packrow"><span><b>' + esc(G[1]) + '</b><small>' + esc(G[2]) + '</small></span>' +
          '<button class="btn small ghost" type="button" data-dec="' + g + '"' + (st.pack[g] ? '' : ' disabled') + ' aria-label="One less ' + esc(G[1]) + '">−</button>' +
          '<output>' + st.pack[g] + '</output>' +
          '<button class="btn small ghost" type="button" data-inc="' + g + '"' + (used() < CAP ? '' : ' disabled') + ' aria-label="One more ' + esc(G[1]) + '">+</button></div>';
      });
      h += '</div><div class="acts"><button class="btn big" type="button" id="bBells">Ring in the year <small>twelve strokes, then out of the door</small></button></div>';
    } else if (st.phase === 'map') {
      h += '<h5>Where next? Click a house on the map, or choose here</h5><div class="doors">';
      var D = dijkstra(W, st.at);
      W.houses.forEach(function (hs, i) {
        if (hs.visited) return;
        var mins = Math.round(D.dist[hs.node] / 89 * PER_BLOCK * walkFactor());
        h += '<button class="btn small ghost door" type="button" data-go="' + i + '"><b>' + esc(hs.name) + '</b><small>' +
          (hs.node === st.at ? 'here' : '~' + mins + ' min walk') + ' · ' + esc(roughly(hs.hint)) + '</small></button>';
      });
      h += '</div><div class="acts"><button class="btn" type="button" id="bHome">Go home to bed</button></div>';
    } else if (st.phase === 'door') {
      var hs = st.house, first = st.t < hs.rivalAt;
      h += '<h5>' + esc(hs.name) + ' · ' + esc(hs.kind) + ' · ' + clock(st.t) + '</h5>';
      h += '<p class="door-say">' + (first
        ? 'The step is clean: nobody has crossed it this year. ' + esc(hs.said)
        : esc(cap(hs.rival)) + ' got here first, at ' + clock(hs.rivalAt) + '. You are welcome, but you are not the first foot, and nothing you bring now will carry the year.') + '</p>';
      if (first) {
        h += '<div class="gifts">';
        GIFTS.forEach(function (G) {
          var g = G[0], have = g === 'dram' ? st.bottle : st.basket[g], on = !!st.give[g];
          h += '<button class="btn small' + (on ? '' : ' ghost') + '" type="button" aria-pressed="' + on + '" data-give="' + g + '"' + (have || on ? '' : ' disabled') + '>' +
            esc(G[1]) + ' <small>(' + have + ' left)</small></button>';
        });
        h += '</div>';
      }
      h += '<div class="acts"><button class="btn big" type="button" id="bStep">' + (first ? 'Cross the threshold <small>right foot first, gifts in hand</small>' : 'Go in anyway <small>a visit, not a first-footing</small>') + '</button></div>';
    } else if (st.phase === 'host') {
      var hh = st.house;
      h += '<h5>' + esc(hh.name) + ' · ' + clock(st.t) + '</h5><p class="door-say">' + st.hostSaid + '</p><div class="acts">';
      if (hh.dram) {
        h += '<button class="btn big" type="button" id="bTake">Take the dram <small>it would be rude not to</small></button>' +
          '<button class="btn big ghost" type="button" id="bRefuse">Refuse, kindly <small>keeps your legs, costs a little luck</small></button>';
      } else {
        h += '<button class="btn big" type="button" id="bTea">Drink the tea <small>and away</small></button>';
      }
      h += '</div>';
    } else if (st.phase === 'walk') {
      h += '<h5>Walking</h5><p class="door-say">' + esc(st.walkSay) + '</p>';
    } else {
      h = '';
    }
    p.innerHTML = h;
    p.style.display = h ? '' : 'none';
    $('msg').innerHTML = st.msg;
    draw();
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function hud() {
    $('hTime').textContent = st.phase === 'pack' ? '11:58 pm' : clock(st.t);
    $('hDrams').textContent = st.drams + (st.drams >= 5 ? ' · unsteady' : st.drams >= 3 ? ' · merry' : '');
    $('hBasket').textContent = st.phase === 'pack' ? used() + ' packed' : (st.basket.coal + st.basket.salt + st.basket.bun + st.basket.short) + ' · bottle ' + st.bottle;
    $('hLuck').textContent = st.luck;
  }

  $('panel').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    var d = b.dataset;
    if (d.inc && used() < CAP) { st.pack[d.inc]++; render(); focusBack('[data-inc="' + d.inc + '"]'); return; }
    if (d.dec && st.pack[d.dec] > 0) { st.pack[d.dec]--; render(); focusBack('[data-dec="' + d.dec + '"]'); return; }
    if (d.go) { goTo(+d.go); return; }
    if (d.give) { st.give[d.give] = !st.give[d.give]; render(); focusBack('[data-give="' + d.give + '"]'); return; }
    if (b.id === 'bBells') bells();
    else if (b.id === 'bHome') finish('You turn for home at ' + clock(st.t) + ', with the town still singing behind you.');
    else if (b.id === 'bStep') step();
    else if (b.id === 'bTake') host(true);
    else if (b.id === 'bRefuse') host(false);
    else if (b.id === 'bTea') host(false);
  });
  function focusBack(sel) { var el = $('panel').querySelector(sel); if (el && !el.disabled) el.focus(); }

  /* ---------- the night ---------- */
  function bells() {
    st.basket = { coal: st.pack.coal, salt: st.pack.salt, bun: st.pack.bun, short: st.pack.short };
    st.phase = 'map'; st.t = 0;
    st.msg = 'The steeple strikes twelve and the Cross erupts: hands shaken, bottles passed, “A guid New Year!” in every direction. Now be somebody’s first foot.';
    ring();
    render();
  }
  function goTo(i) {
    var hs = W.houses[i];
    if (hs.visited || st.phase !== 'map') return;
    if (hs.node === st.at) { arrive(hs); return; }
    var D = dijkstra(W, st.at), path = pathTo(D, hs.node);
    st.walk = { path: path, seg: 0, u: 0, target: hs };
    st.phase = 'walk';
    st.walkSay = 'Off to ' + hs.name + (st.drams >= 5 ? ', taking the corners wide.' : st.drams >= 3 ? ', humming.' : '.');
    render();
    lastT = performance.now();
    loop();
  }
  function arrive(hs) {
    st.at = hs.node; st.house = hs; st.give = {}; st.phase = 'door';
    st.msg = '';
    render();
  }
  function step() {
    var hs = st.house, first = st.t < hs.rivalAt, luck = 0, notes = [], given = [];
    hs.visited = true; hs.arrived = st.t; hs.first = first;
    if (first) {
      luck = 1; notes.push('first foot +1');
      GIFTS.forEach(function (G) {
        var g = G[0]; if (!st.give[g]) return;
        if (g === 'dram') st.bottle--; else st.basket[g]--;
        given.push(G[1]);
        if (hs.dislike === g) { luck -= 2; notes.push(G[1] + ' unwelcome −2'); }
        else if (hs.wishes.indexOf(g) >= 0) { luck += 1; notes.push(G[1] + ' +1'); }
      });
      if (!st.give.coal) { luck -= 1; notes.push('no coal −1'); }
    }
    hs.given = given; hs.notes = notes; hs.luck = luck;
    st.luck += luck;
    var missed = first ? hs.wishes.filter(function (g) { return !st.give[g]; }).map(function (g) { return GIFTS[GIDX[g]][1]; }) : [];
    st.hostSaid = first
      ? (luck >= hs.wishes.length ? 'They are delighted with you. ' : missed.length ? 'They thank you warmly, and someone glances at the basket for the ' + esc(list(missed)) + '. ' : 'They thank you. ')
      : 'They make room for you by the fire. ';
    st.hostSaid += hs.dram ? 'The head of the house pours you a dram and stands waiting with it.' : 'There is tea, very strong, and a scone.';
    st.t += hs.talk;
    st.phase = 'host';
    render();
  }
  function host(took) {
    var hs = st.house;
    if (hs.dram && !took && hs.first) { st.luck -= 1; hs.luck -= 1; hs.notes.push('refused a dram −1'); hs.refused = true; }
    if (took) st.drams++;
    hs.drank = took;
    if (st.drams >= DRUNK) { finish('The ' + hs.sur + 's put you to bed in the box bed by the fire at ' + clock(st.t) + '. You will hear about this for years.'); return; }
    if (st.t >= END) { finish('By the time you leave the ' + hs.sur + 's it is ' + clock(st.t) + ' and the town is going to bed.'); return; }
    st.phase = 'map';
    st.msg = 'Out into the cold again. ' + (st.drams >= 5 ? 'The street is wider than it was.' : st.drams >= 3 ? 'You feel splendid.' : '');
    render();
  }

  function loop() {
    stop();
    raf = requestAnimationFrame(function tick(now) {
      var dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
      if (st.phase === 'walk') {
        var w = st.walk, a = W.nodes[w.path[w.seg]], b = W.nodes[w.path[w.seg + 1]];
        var len = Math.hypot(b.x - a.x, b.y - a.y);
        var mins = dt * 9; /* game minutes per real second */
        var px = mins / (PER_BLOCK * walkFactor()) * 89;
        w.u += px / len; st.t += mins;
        if (w.u >= 1) { w.seg++; w.u = 0; st.at = w.path[w.seg]; st.route.push(st.at); }
        if (st.t >= END) { stop(); finish('Three o’clock strikes while you are still in the street. The lights go out one by one.'); return; }
        if (w.seg >= w.path.length - 1) { stop(); arrive(w.target); idle(); return; }
        hud();
      }
      W.flakes.forEach(function (f) { f[1] += f[2] * 0.6; f[0] += Math.sin(now / 900 + f[3] * 6) * 0.25; if (f[1] > CH) { f[1] = -2; } });
      draw();
      raf = requestAnimationFrame(tick);
    });
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function idle() { lastT = performance.now(); if (!raf) loop(); }

  /* ---------- drawing ---------- */
  var cv = $('town'), g = cv.getContext('2d');
  function playerPos() {
    if (st.phase === 'walk') {
      var w = st.walk, a = W.nodes[w.path[w.seg]], b = W.nodes[w.path[w.seg + 1]];
      return [a.x + (b.x - a.x) * w.u, a.y + (b.y - a.y) * w.u];
    }
    var n = W.nodes[st.at]; return [n.x, n.y];
  }
  function housePos(hs) { var n = W.nodes[hs.node]; return [n.x + hs.side * 24, n.y - 20]; }
  function draw() {
    g.fillStyle = '#0a1120'; g.fillRect(0, 0, CW, CH);
    /* streets */
    g.lineCap = 'round';
    W.edges.forEach(function (e) {
      var a = W.nodes[e[0]], b = W.nodes[e[1]], main = a.r === 1 && b.r === 1;
      g.strokeStyle = main ? '#cbd8e6' : '#8fa3ba'; g.lineWidth = main ? 13 : 8;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = main ? 6 : 3;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    });
    /* route walked */
    if (st.route.length > 1 || st.phase === 'walk') {
      g.strokeStyle = 'rgba(70,60,40,.7)'; g.lineWidth = 2; g.setLineDash([2, 5]);
      g.beginPath();
      st.route.forEach(function (id, i) { var n = W.nodes[id]; if (i) g.lineTo(n.x, n.y); else g.moveTo(n.x, n.y); });
      if (st.phase === 'walk') { var pp = playerPos(); g.lineTo(pp[0], pp[1]); }
      g.stroke(); g.setLineDash([]);
    }
    /* the cross */
    var s = W.nodes[W.start];
    g.fillStyle = '#e8d9b0'; g.fillRect(s.x - 3, s.y - 30, 6, 26); g.fillRect(s.x - 9, s.y - 26, 18, 4);
    g.fillStyle = '#e8d9b0'; g.font = '600 10px ui-monospace,Menlo,monospace'; g.textAlign = 'center';
    g.fillText(W.cross.replace(/^the /, '').toUpperCase(), s.x, s.y + 22);
    /* houses */
    var tNow = st.phase === 'pack' ? -1 : st.t;
    W.houses.forEach(function (hs, i) {
      var p = housePos(hs), x = p[0], y = p[1];
      var rivalIn = tNow >= hs.rivalAt && !hs.visited;
      g.fillStyle = '#2a3445';
      g.beginPath(); g.moveTo(x - 15, y + 12); g.lineTo(x - 15, y - 4); g.lineTo(x, y - 16); g.lineTo(x + 15, y - 4); g.lineTo(x + 15, y + 12); g.closePath(); g.fill();
      g.fillStyle = '#eef4fb'; g.beginPath(); g.moveTo(x - 17, y - 3); g.lineTo(x, y - 18); g.lineTo(x + 17, y - 3); g.lineTo(x + 13, y - 3); g.lineTo(x, y - 14); g.lineTo(x - 13, y - 3); g.closePath(); g.fill();
      var lit = hs.visited ? (hs.first ? '#ffd56a' : '#b98f5a') : rivalIn ? '#6a5a44' : '#ffcf70';
      if (!hs.visited && !rivalIn) { g.fillStyle = 'rgba(255,200,90,.18)'; g.beginPath(); g.arc(x, y + 3, 22, 0, 7); g.fill(); }
      g.fillStyle = lit; g.fillRect(x - 10, y, 7, 7); g.fillRect(x + 3, y, 7, 7);
      g.fillStyle = hs.visited && hs.first ? '#64f0c8' : '#d6dde8';
      g.font = '600 10px ui-monospace,Menlo,monospace'; g.textAlign = 'center';
      g.fillText((i + 1) + ' ' + hs.sur.toUpperCase(), x, y + 25);
      if (hs.visited) { g.fillStyle = hs.first ? '#64f0c8' : '#ff9a7a'; g.fillText(hs.first ? (hs.luck >= 0 ? '+' : '') + hs.luck : 'late', x, y - 22); }
      else if (rivalIn) { g.fillStyle = '#ff9a7a'; g.fillText('taken', x, y - 22); }
    });
    /* snow */
    g.fillStyle = 'rgba(255,255,255,.75)';
    W.flakes.forEach(function (f) { g.fillRect(f[0], f[1], f[2], f[2]); });
    /* player */
    if (st.phase !== 'pack' && st.phase !== 'done') {
      var pp2 = playerPos(), wob = st.drams >= 3 ? Math.sin(performance.now() / 260) * st.drams * 0.7 : 0;
      g.fillStyle = 'rgba(255,214,110,.25)'; g.beginPath(); g.arc(pp2[0] + wob, pp2[1], 13, 0, 7); g.fill();
      g.fillStyle = '#141414'; g.beginPath(); g.arc(pp2[0] + wob, pp2[1] - 4, 5, 0, 7); g.fill();
      g.fillRect(pp2[0] + wob - 4, pp2[1], 8, 9);
      g.fillStyle = '#ffd56a'; g.fillRect(pp2[0] + wob + 5, pp2[1] + 2, 3, 4);
    }
    /* clock face */
    g.fillStyle = 'rgba(10,17,32,.75)'; g.fillRect(CW - 118, 8, 110, 24);
    g.fillStyle = '#ffd56a'; g.font = '600 13px ui-monospace,Menlo,monospace'; g.textAlign = 'right';
    g.fillText(st.phase === 'pack' ? '11:58 pm' : clock(Math.min(st.t, END)), CW - 14, 25);
  }
  cv.addEventListener('click', function (e) {
    if (st.phase !== 'map') return;
    var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * CW / r.width, y = (e.clientY - r.top) * CH / r.height;
    var best = -1, bd = 30;
    W.houses.forEach(function (hs, i) { if (hs.visited) return; var p = housePos(hs), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) goTo(best);
  });

  /* ---------- bells ---------- */
  function ring() {
    if (!$('cSound').checked) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { actx = null; return; }
    var t0 = actx.currentTime + 0.1;
    for (var i = 0; i < 12; i++) {
      var t = t0 + i * 0.55;
      [[220, 0.5], [440 * 1.19, 0.18], [440 * 1.5, 0.12], [880, 0.08]].forEach(function (p) {
        var o = actx.createOscillator(), v = actx.createGain();
        o.frequency.value = p[0]; o.type = 'sine';
        v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(p[1] * 0.35, t + 0.01);
        v.gain.exponentialRampToValueAtTime(0.0005, t + 2.4);
        o.connect(v); v.connect(actx.destination); o.start(t); o.stop(t + 2.5);
      });
    }
  }

  /* ---------- the morning after ---------- */
  function best() {
    var m = 0; W.houses.forEach(function (h) { m += 1 + h.wishes.length; }); return m;
  }
  function finish(why) {
    stop();
    st.phase = 'done';
    var firsts = W.houses.filter(function (h) { return h.visited && h.first; }).length;
    var rating = st.luck >= 19 ? 'They will be asking for you by name next Hogmanay.' :
      st.luck >= 12 ? 'A good year let in at a good many doors.' :
      st.luck >= 6 ? 'Some luck carried, and a great deal of shortbread eaten.' :
      'A quiet year for the households you reached. There is always next Hogmanay.';
    var v = $('verdict');
    v.className = 'verdict ' + (st.luck >= 12 ? 'good' : 'warn');
    v.innerHTML = '<p>' + esc(why) + '</p><p>You were first foot at <b>' + firsts + '</b> of nine doors and let in <b>' + st.luck +
      ' luck</b> (a perfect night, every door first with every wish and nothing unwelcome, would be ' + best() + '). You took <b>' + st.drams +
      '</b> dram' + (st.drams === 1 ? '' : 's') + '. ' + esc(rating) + '</p>';
    var rows = W.houses.map(function (h, i) {
      var cls = !h.visited ? 'g0' : !h.first ? 'g1' : h.luck >= h.wishes.length ? 'g3' : 'g2';
      return '<tr><td>' + (i + 1) + '. ' + esc(h.name) + '<br><small>' + esc(h.kind) + '</small></td><td>' +
        esc(list(h.wishes.map(function (g) { return GIFTS[GIDX[g]][1]; }))) + (h.dislike ? '; not ' + esc(GIFTS[GIDX[h.dislike]][1]) : '') + '</td><td class="n">' +
        clock(h.rivalAt) + '<br><small>said ' + esc(roughly(h.hint)) + '</small></td><td class="n">' + (h.visited ? clock(h.arrived) : '—') + '</td><td>' +
        (h.visited ? (h.first ? esc(h.notes.join(', ')) : 'beaten by ' + esc(h.rival)) : 'not reached') + '</td><td class="n ' + cls + '">' + (h.visited ? h.luck : '—') + '</td></tr>';
    }).join('');
    var rv = $('reveal');
    rv.style.display = '';
    rv.innerHTML = '<h5>The doors, and when the others really came</h5><div class="tablewrap"><table class="card"><tr><th>Household</th><th>Hoped for</th><th>Rival</th><th>You</th><th>Reckoning</th><th>Luck</th></tr>' + rows + '</table></div>' +
      '<p>' + (W.snow[0] > 1 ? 'The snow cost you ' + Math.round((W.snow[0] - 1) * 100) + '% on every street before a single dram.' : 'The causeways were swept, so the snow cost you nothing.') + ' Each dram added thirteen per cent more, and five or more put a quarter on top; every lump of coal still in the basket added two and a half. The rivals’ times were within twelve minutes of what the households said.</p>';
    $('bAgain').style.display = '';
    render();
    idle();
  }

  /* ---------- wiring ---------- */
  $('bAgain').addEventListener('click', function () { restart(); idle(); });
  $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); idle(); });
  $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); idle(); });
  $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); idle(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) idle(); });

  load();
  idle();
})();
