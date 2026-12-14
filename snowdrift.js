/* Drift — The Snowdrift
   The morning after a blizzard on a hill farm. The flock went to the walls for shelter, as sheep do, and the snow
   piled up in exactly the places they went. Read the drifts, look for the small yellow breathing holes, work the
   dog, probe with the stick and dig them out before the cold, the weight of snow or the thaw gets them. The day's
   number picks the farm, the winter, the wind, the walls, the beck and where every ewe lies. No dice after that. */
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
    var h = s ^ 0x5e0d71f3;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x2b41c9) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function choose(R, arr) { return arr[Math.floor(R() * arr.length)]; }

  /* ---------- the hill ---------- */
  var W = 20, H = 13;
  var DAY1_END = 480, DAY2 = 1440, DAY2_END = 1920;   // minutes after 08:00 on the first morning
  var DOG_PER_DAY = 4;
  var WINDS = [ // where the wind comes FROM, and the step the snow travels
    ['north', 0, 1], ['north-east', -1, 1], ['east', -1, 0], ['south-east', -1, -1],
    ['south', 0, -1], ['south-west', 1, -1], ['west', 1, 0], ['north-west', 1, 1]
  ];
  var PLACES = [
    { dale: 'the head of Swaledale', county: 'Yorkshire', breed: 'Swaledale', beck: 'Whitsundale Beck' },
    { dale: 'upper Teesdale', county: 'Durham', breed: 'Swaledale', beck: 'Harwood Beck' },
    { dale: 'upper Weardale', county: 'Durham', breed: 'Swaledale', beck: 'Killhope Burn' },
    { dale: 'Eskdale', county: 'Cumberland', breed: 'Herdwick', beck: 'Lingcove Beck' },
    { dale: 'the Coquet valley', county: 'Northumberland', breed: 'Cheviot', beck: 'Usway Burn' },
    { dale: 'the Ettrick hills', county: 'Selkirkshire', breed: 'Blackface', beck: 'Ettrick Water' },
    { dale: 'the moor above Edale', county: 'Derbyshire', breed: 'Gritstone', beck: 'Grinds Brook' },
    { dale: 'Upper Wharfedale', county: 'Yorkshire', breed: 'Swaledale', beck: 'Cam Beck' },
    { dale: 'Dentdale', county: 'Yorkshire', breed: 'Rough Fell', beck: 'Deepdale Beck' },
    { dale: 'Longdendale', county: 'Cheshire', breed: 'Gritstone', beck: 'Crowden Brook' }
  ];
  var FARMS = ['Hollin Gill', 'Black Syke', 'Fell End', 'Low Rigg', 'Crag Foot', 'Coldside', 'Hareshaw', 'High Birks',
    'Mossy Ings', 'Scar Top', 'Whinny Hill', 'Ling Riggs'];
  var WINTERS = [
    { when: 'January 1940', note: 'the winter the newspapers were not allowed to report, because the weather was a war secret' },
    { when: 'February 1947', note: 'the great snow of 1947, when drifts lay on the fell tops into April and the hill farms lost sheep by the hundred thousand' },
    { when: 'March 1947', note: 'the March blizzard of 1947, the worst of that whole long winter, which came after six weeks of snow already lying' },
    { when: 'December 1962', note: 'the Boxing Day snow that began the Big Freeze, the coldest English winter for two hundred years' },
    { when: 'January 1963', note: 'the blizzards of the Big Freeze, when the snow did not leave the hills until March' }
  ];
  var DOGS = ['Moss', 'Fly', 'Gyp', 'Nell', 'Glen', 'Cap', 'Floss', 'Sweep'];

  function key(x, y) { return y * W + x; }
  function inb(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }

  function build(seed) {
    var R = rng(seed);
    var w = {};
    w.place = choose(R, PLACES);
    w.farm = choose(R, FARMS);
    w.winter = choose(R, WINTERS);
    w.dog = choose(R, DOGS);
    var wi = int(R, 0, 7);
    w.wind = WINDS[wi];
    w.dx = w.wind[1]; w.dy = w.wind[2];
    w.home = { x: 1, y: H - 1 };

    // the beck comes down from the top of the allotment to the bottom
    w.beck = {}; w.beckPath = [];
    var bx = int(R, 7, 12);
    for (var y = 0; y < H; y++) {
      if (y > 0) bx = Math.max(3, Math.min(W - 4, bx + choose(R, [-1, 0, 0, 1])));
      w.beck[key(bx, y)] = true; w.beckPath.push({ x: bx, y: y });
    }

    // dry-stone walls: at least two across the wind
    w.walls = []; w.wallAt = {};
    var across = w.dx === 0 ? 'h' : w.dy === 0 ? 'v' : null;
    var want = int(R, 5, 6), tries = 0;
    while (w.walls.length < want && tries++ < 400) {
      var o = (w.walls.length < 2 && across) ? across : (R() < 0.5 ? 'h' : 'v');
      var len = int(R, 4, 9);
      var sx = int(R, 0, W - 1), sy = int(R, 0, H - 1);
      var cells = [], ok = true;
      for (var i = 0; i < len; i++) {
        var cx = o === 'h' ? sx + i : sx, cy = o === 'h' ? sy : sy + i;
        if (!inb(cx, cy) || w.wallAt[key(cx, cy)] || (Math.abs(cx - w.home.x) < 2 && Math.abs(cy - w.home.y) < 2)) { ok = false; break; }
        // keep walls apart so the drifts read
        for (var j = 0; j < w.walls.length && ok; j++) {
          var ow = w.walls[j];
          if (ow.o === o) for (var m = 0; m < ow.cells.length; m++) {
            var c = ow.cells[m];
            if (Math.abs(c.x - cx) + Math.abs(c.y - cy) < 3) { ok = false; break; }
          }
        }
        if (!ok) break;
        cells.push({ x: cx, y: cy });
      }
      if (!ok) continue;
      var wall = { o: o, cells: cells };
      w.walls.push(wall);
      cells.forEach(function (c) { w.wallAt[key(c.x, c.y)] = o; });
    }

    // the snow: thin where it scours, piled up in the lee of every wall and in the gill
    w.depth = [];
    w.lee = {};
    var base = 0.8 + R() * 0.6;
    for (var k = 0; k < W * H; k++) w.depth[k] = base + (R() - 0.5) * 0.5;
    var drift = [];
    for (k = 0; k < W * H; k++) drift[k] = 0;
    w.walls.forEach(function (wl) {
      var f = wl.o === 'h' ? Math.abs(w.dy) : Math.abs(w.dx);
      if (w.dx !== 0 && w.dy !== 0) f = 0.75;
      if (!f) return;
      wl.cells.forEach(function (c) {
        for (var s = 1; s <= 7; s++) {
          var x = c.x + w.dx * s, y = c.y + w.dy * s;
          if (!inb(x, y) || w.wallAt[key(x, y)]) break;
          var amt = 7.5 * f * Math.pow(1 - s / 8, 1.25);
          if (amt > drift[key(x, y)]) drift[key(x, y)] = amt;
          if (s <= 2) w.lee[key(x, y)] = true;
        }
        var ux = c.x - w.dx, uy = c.y - w.dy;
        if (inb(ux, uy)) drift[key(ux, uy)] = Math.min(drift[key(ux, uy)], -0.5);
      });
    });
    for (k = 0; k < W * H; k++) {
      var x0 = k % W, y0 = Math.floor(k / W);
      var d = w.depth[k] + drift[k];
      if (w.beck[k]) d += 3 + R() * 1.2;
      else if (w.beck[key(x0 - 1, y0)] || w.beck[key(x0 + 1, y0)]) d += 1;
      if (w.wallAt[k]) d = Math.max(0.6, d * 0.4);
      w.depth[k] = Math.max(0.3, Math.min(11, d));
    }
    w.depth[key(w.home.x, w.home.y)] = 0.5;

    // the flock: they turned tail to the wind and went to the walls
    var n = int(R, 10, 13);
    var leeCells = [], gillCells = [], anyCells = [];
    for (k = 0; k < W * H; k++) {
      var hx = k % W, hy = Math.floor(k / W);
      if (w.wallAt[k] || (Math.abs(hx - w.home.x) < 2 && Math.abs(hy - w.home.y) < 2)) continue;
      anyCells.push(k);
      if (w.lee[k]) leeCells.push(k);
      if (w.beck[k]) gillCells.push(k);
    }
    w.thaw = DAY2 + int(R, 8, 18) * 15;            // the beck comes up in the gill on the second morning
    w.sheep = []; w.sheepAt = {};
    var guard = 0;
    while (w.sheep.length < n && guard++ < 2000) {
      var r = R(), pool = r < 0.66 ? leeCells : r < 0.82 ? gillCells : anyCells;
      if (!pool.length) pool = anyCells;
      var kk = choose(R, pool);
      if (w.sheepAt[kk] !== undefined) continue;
      var dep = w.depth[kk];
      var hours = 6 + R() * 34 - (dep > 7 ? 5 : 0) + (dep < 2 ? 8 : 0);
      var dl = Math.round(hours * 60) - 120;          // the storm blew itself out at six
      var where = w.beck[kk] ? 'gill' : w.lee[kk] ? 'lee' : 'open';
      if (where === 'gill') dl = Math.min(dl, w.thaw);
      var s = { k: kk, x: kk % W, y: Math.floor(kk / W), depth: dep, deadline: dl, where: where,
        hole: dep <= 6.5 && R() < 0.9 - dep * 0.1 };
      w.sheepAt[kk] = w.sheep.length;
      w.sheep.push(s);
    }
    // hare forms and fox holes look like breathing holes from a few yards off
    w.hole = {};
    w.sheep.forEach(function (s) { if (s.hole) w.hole[s.k] = 'sheep'; });
    var decoys = int(R, 2, 4);
    guard = 0;
    while (decoys > 0 && guard++ < 500) {
      var dk = choose(R, anyCells);
      if (w.sheepAt[dk] !== undefined || w.hole[dk]) continue;
      w.hole[dk] = 'hare'; decoys--;
    }
    return w;
  }

  /* ---------- the work ---------- */
  function stepCost(w, x, y) { return 2 + 0.75 * w.depth[key(x, y)] + (w.wallAt[key(x, y)] ? 2 : 0); }
  function line(x0, y0, x1, y1) {
    var pts = [], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (var i = 1; i <= n; i++) pts.push({ x: Math.round(x0 + (x1 - x0) * i / n), y: Math.round(y0 + (y1 - y0) * i / n) });
    return pts;
  }
  function walkCost(w, from, x, y) {
    var c = 0;
    line(from.x, from.y, x, y).forEach(function (p) { c += stepCost(w, p.x, p.y); });
    return Math.round(c);
  }
  function digCost(depth) { return Math.round(6 + depth * 4); }
  var PROBE = 3, DOG = 12;

  function newState(w) {
    var st = { t: 0, pos: { x: w.home.x, y: w.home.y }, probed: {}, seen: {}, dogMark: {}, found: [], dogLeft: DOG_PER_DAY,
      over: false, log: [], track: [{ x: w.home.x, y: w.home.y }] };
    look(w, st, st.pos.x, st.pos.y);
    return st;
  }
  function look(w, st, x, y) {
    for (var yy = y - 2; yy <= y + 2; yy++) for (var xx = x - 2; xx <= x + 2; xx++) {
      if (inb(xx, yy) && w.hole[key(xx, yy)]) st.seen[key(xx, yy)] = true;
    }
  }
  function dayEnd(t) { return t < DAY2 ? DAY1_END : DAY2_END; }

  // what one click costs, before doing it
  function plan(w, st, x, y) {
    var k = key(x, y);
    var walk = walkCost(w, st.pos, x, y);
    var probe = st.probed[k] ? 0 : PROBE;
    var dig = (!st.probed[k] && w.sheepAt[k] !== undefined) ? digCost(w.depth[k]) : 0;
    return { walk: walk, probe: probe, dig: dig, total: walk + probe };
  }

  function act(w, st, x, y) {
    if (st.over) return { ok: false, text: '' };
    if (w.wallAt[key(x, y)]) return { ok: false, text: 'That is the wall itself. Nothing is buried in a wall; try the cells either side of it.' };
    var p = plan(w, st, x, y), end = dayEnd(st.t);
    if (st.t + p.total > end) return { ok: false, text: 'Not enough light left to get there and probe. ' + (st.t < DAY2 ? 'Go home for the night.' : 'Call it a day.') };
    line(st.pos.x, st.pos.y, x, y).forEach(function (q) { look(w, st, q.x, q.y); });
    st.t += p.walk; st.pos = { x: x, y: y }; st.track.push({ x: x, y: y });
    var k = key(x, y);
    if (st.probed[k]) return { ok: true, text: 'Walked over. (' + p.walk + ' min)' };
    st.t += PROBE;
    var si = w.sheepAt[k];
    if (si === undefined) {
      st.probed[k] = 'empty';
      var hint = w.hole[k] === 'hare' ? ' The hole was a hare’s form, nothing under it.' : '';
      return { ok: true, text: 'The stick goes down ' + ft(w.depth[k]) + ' and finds only grass.' + hint };
    }
    var s = w.sheep[si];
    var alive = st.t <= s.deadline;
    var dig = digCost(s.depth);
    st.t = Math.min(end, st.t + dig);
    st.probed[k] = alive ? 'alive' : 'dead';
    st.found.push({ i: si, t: st.t, alive: alive });
    var cause = s.where === 'gill' && s.deadline === w.thaw ? 'drowned when the beck came up under the snow' : 'smothered under the weight of it';
    return { ok: true, sheep: true, alive: alive,
      text: alive ? '<b>Something soft and warm at ' + ft(s.depth) + '.</b> You dig her out in ' + dig + ' minutes; she stands up steaming, eats snow, and walks off to the others.'
        : '<b>A ewe at ' + ft(s.depth) + ', too late.</b> She has ' + cause + '. ' + dig + ' minutes to dig her out all the same.' };
  }

  function sendDog(w, st) {
    if (st.over || st.dogLeft <= 0) return { ok: false, text: '' };
    if (st.t + DOG > dayEnd(st.t)) return { ok: false, text: 'Not enough light left to work the dog.' };
    st.t += DOG; st.dogLeft--;
    var hits = [];
    for (var y = st.pos.y - 2; y <= st.pos.y + 2; y++) for (var x = st.pos.x - 2; x <= st.pos.x + 2; x++) {
      if (!inb(x, y)) continue;
      var k = key(x, y);
      if (w.sheepAt[k] !== undefined && !st.probed[k]) hits.push({ k: k, d: Math.abs(x - st.pos.x) + Math.abs(y - st.pos.y) });
    }
    if (!hits.length) return { ok: true, text: w.dog + ' casts round the ground within two lengths of you, nose down, and comes back to heel. Nothing here.' };
    hits.sort(function (a, b) { return a.d - b.d; });
    st.dogMark[hits[0].k] = true;
    var more = hits.length > 1 ? ' She is still restless when she comes back: there is more than one here (' + hits.length + ').' : '';
    return { ok: true, text: '<b>' + w.dog + ' stops and scrapes at the snow.</b> She has marked a place.' + more };
  }

  function night(w, st) {
    if (st.over || st.t >= DAY2) return;
    st.t = DAY2; st.pos = { x: w.home.x, y: w.home.y }; st.dogLeft = DOG_PER_DAY; st.track.push({ x: w.home.x, y: w.home.y, night: true });
    look(w, st, st.pos.x, st.pos.y);
  }

  function ft(d) { var f = Math.round(d * 2) / 2; return f <= 1 ? 'a foot' : (f % 1 ? Math.floor(f) + '½' : f) + ' feet'; }

  /* ---------- the old shepherd: read the drifts, look for holes, probe the lee of every wall ---------- */
  function shepherd(w) {
    var st = newState(w);
    var prior = [];
    for (var k = 0; k < W * H; k++) {
      prior[k] = 0.4 + (w.lee[k] ? 6 : 0) + (w.beck[k] ? (st.t < w.thaw ? 4 : 0) : 0);
      if (w.wallAt[k]) prior[k] = -1;
    }
    for (var guard = 0; guard < 600 && !st.over; guard++) {
      var best = -1, bs = 0, end = dayEnd(st.t);
      for (k = 0; k < W * H; k++) {
        if (prior[k] < 0 || st.probed[k]) continue;
        var x = k % W, y = Math.floor(k / W);
        var pr = prior[k] + (st.seen[k] ? 12 : 0);
        if (w.beck[k] && st.t > w.thaw) pr = 0.4;
        var c = walkCost(w, st.pos, x, y) + PROBE;
        if (st.t + c > end) continue;
        var sc = pr / (c + 6);
        if (sc > bs) { bs = sc; best = k; }
      }
      if (best < 0) { if (st.t < DAY2) { night(w, st); continue; } break; }
      act(w, st, best % W, Math.floor(best / W));
    }
    var alive = st.found.filter(function (f) { return f.alive; }).length;
    return { alive: alive, found: st.found.length };
  }

  var core = { build: build, newState: newState, act: act, sendDog: sendDog, night: night, shepherd: shepherd, W: W, H: H };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document === 'undefined') return;

  /* ---------- the page ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('fell'), ctx = cv.getContext('2d');
  var CW = cv.width / W, CH = cv.height / H;
  var offset = 0, world, st, hover = null, mode = 'probe', bench = null;

  function clock(t) {
    var day = t >= DAY2 ? 2 : 1;
    var m = t - (day - 1) * DAY2 + 480;
    var h = Math.floor(m / 60), mm = m % 60;
    return (day === 1 ? 'First day' : 'Second day') + ' · ' + (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function clockShort(t) {
    if (t >= DAY2_END + 2000) return 'later';
    var day = t >= DAY2 ? 2 : 1;
    if (t >= DAY2 + 1440) return 'after the second day';
    if (t < 0) return 'before light on the first day';
    var m = t - (day - 1) * DAY2 + 480;
    if (m >= 24 * 60) return 'in the night';
    var h = Math.floor(m / 60), mm = m % 60;
    if (h >= 16 && day === 1) return 'in the first night';
    return (day === 1 ? 'day 1 ' : 'day 2 ') + (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  }

  function start() {
    var d = dateFor(offset);
    world = build(seedFor(d));
    st = newState(world);
    bench = shepherd(world);
    var opts = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    $('dayOut').textContent = (offset === 0 ? 'Today: ' : offset < 0 ? 'Earlier: ' : 'Later: ') + d.toLocaleDateString('en-GB', opts);
    $('rWho').textContent = world.winter.when + ' · ' + world.place.dale + ', ' + world.place.county;
    $('rName').textContent = world.farm;
    $('rBlurb').innerHTML = 'The blizzard blew all night out of the <b>' + world.wind[0] + '</b> and stopped at six. Somewhere on the intake under ' +
      'this snow are <b>' + world.sheep.length + ' ' + world.place.breed + ' ewes</b>. You have the light of two short days, a long stick, a shovel and ' +
      world.dog + '. The forecast says thaw by the middle of the second morning, and when it comes ' + world.place.beck + ' will rise under the drifts in the gill.';
    $('rBook').textContent = 'This is ' + world.winter.note + '.';
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('reveal').innerHTML = '';
    $('bAgain').style.display = 'none';
    setMsg('You are at the farm gate, bottom left. Click any part of the hillside to wade there and probe it with the stick.');
    mode = 'probe';
    hud(); draw();
  }

  function setMsg(h) { $('msg').innerHTML = h; }

  function hud() {
    $('hWhen').textContent = st.over ? 'Finished' : clock(st.t);
    var left = st.over ? 0 : dayEnd(st.t) - st.t;
    $('hLight').textContent = st.over ? '—' : Math.floor(left / 60) + 'h ' + (left % 60) + 'm';
    $('hLightBox').className = !st.over && left < 60 ? 'alarm' : '';
    var alive = st.found.filter(function (f) { return f.alive; }).length;
    $('hFound').textContent = alive + ' out · ' + (st.found.length - alive) + ' dead · ' + (world.sheep.length - st.found.length) + ' under';
    $('hWind').textContent = 'from the ' + world.wind[0];
    var bd = $('bDog');
    bd.innerHTML = 'Work ' + world.dog + ' round here<small>' + DOG + ' min · ' + st.dogLeft + ' left today</small>';
    bd.disabled = st.over || st.dogLeft <= 0;
    var bn = $('bNight');
    bn.innerHTML = st.t < DAY2 ? 'Home for the night<small>skip to 08:00 tomorrow</small>' : 'Call it a day<small>finish and count them</small>';
    bn.disabled = st.over;
    var thawIn = world.thaw - st.t;
    $('plan').innerHTML = st.over ? 'The day is over.' :
      thawIn > 0 ? 'The thaw is due <b>' + clockShort(world.thaw).replace('day 2 ', 'at ') + ' on the second day</b>; anything still in the gill then will drown. ' +
        'Breathing holes show up within two lengths of where you walk, <i>yellow-stained</i> by the ewe’s breath. Some are hare forms.' :
        'The thaw has come. The beck is running under the gill drifts. Whatever is left is on the open hill and in the lee of the walls.';
  }

  function cellAt(ev) {
    var r = cv.getBoundingClientRect();
    var x = Math.floor((ev.clientX - r.left) / r.width * W), y = Math.floor((ev.clientY - r.top) / r.height * H);
    return inb(x, y) ? { x: x, y: y } : null;
  }

  function describe(c) {
    if (!c) return '—';
    var k = key(c.x, c.y), d = world.depth[k];
    var look = world.wallAt[k] ? 'the wall, its top just showing' : d < 1.2 ? 'scoured almost bare' : d < 2.5 ? 'knee-deep' : d < 4 ? 'thigh-deep' : d < 6 ? 'a drift over your waist' : d < 8.5 ? 'a deep drift, over your head' : 'a cornice of snow, very deep';
    if (world.beck[k]) look += ', in the gill';
    var out = look;
    if (st.probed[k]) out += ' · probed: ' + (st.probed[k] === 'empty' ? ft(d) + ', nothing' : st.probed[k] === 'alive' ? 'ewe dug out alive' : 'ewe found dead');
    else if (!st.over && !world.wallAt[k]) { var p = plan(world, st, c.x, c.y); out += ' · ' + (p.walk + p.probe) + ' min to wade there and probe'; }
    if (st.seen[k] && !st.probed[k]) out += ' · a small hole in the crust';
    if (st.dogMark[k] && !st.probed[k]) out += ' · ' + world.dog + ' marked here';
    return out;
  }

  cv.addEventListener('mousemove', function (ev) { hover = cellAt(ev); $('cellOut').textContent = describe(hover); draw(); });
  cv.addEventListener('mouseleave', function () { hover = null; draw(); });
  cv.addEventListener('click', function (ev) {
    var c = cellAt(ev); if (!c || st.over) return;
    var r = act(world, st, c.x, c.y);
    if (r.text) setMsg(r.text);
    hover = c; $('cellOut').textContent = describe(c);
    if (st.found.length === world.sheep.length) finish('Every ewe on the intake is accounted for.');
    hud(); draw();
  });
  $('bDog').addEventListener('click', function () { var r = sendDog(world, st); if (r.text) setMsg(r.text); hud(); draw(); });
  $('bNight').addEventListener('click', function () {
    if (st.t < DAY2) {
      night(world, st);
      var died = world.sheep.filter(function (s, i) { return s.deadline < DAY2 && !st.found.some(function (f) { return f.i === i; }); }).length;
      setMsg('You go down in the dark, eat, and sleep in your clothes. ' + (died ? 'You do not know it, but the night has done for some of them.' : 'The night is still and very cold.') +
        ' At eight you are back at the gate with ' + world.dog + ' fresh again.');
      hud(); draw();
    } else finish('You call it a day as the light goes.');
  });
  $('bAgain').addEventListener('click', function () { var o = offset; offset = o; st = newState(world); $('verdict').innerHTML = ''; $('verdict').className = 'verdict'; $('reveal').style.display = 'none'; $('bAgain').style.display = 'none'; setMsg('Back at the gate on the first morning, with the same snow and the same flock under it.'); hud(); draw(); });
  $('btnDayPrev').addEventListener('click', function () { offset--; start(); });
  $('btnDayToday').addEventListener('click', function () { offset = 0; start(); });
  $('btnDayNext').addEventListener('click', function () { offset++; start(); });

  function finish(why) {
    st.over = true;
    var n = world.sheep.length;
    var alive = st.found.filter(function (f) { return f.alive; }).length;
    var dead = st.found.length - alive;
    var left = n - st.found.length;
    var good = alive >= bench.alive;
    var v = $('verdict');
    v.className = 'verdict ' + (good ? 'good' : 'warn');
    v.innerHTML = '<p>' + why + ' <b>' + alive + ' of ' + n + '</b> ewes dug out alive, ' + dead + ' found dead, ' + left + ' still under the snow.</p>' +
      '<p>An old shepherd on the same hill, with no dog, going by the drifts and the holes alone — probing the lee of every wall first and the gill before the thaw — got <b>' +
      bench.alive + '</b> out alive. ' + (alive > bench.alive ? 'You beat the old rule.' : alive === bench.alive ? 'You matched the old rule.' : 'The old rule did better.') + '</p>';
    var rows = world.sheep.map(function (s, i) {
      var f = st.found.filter(function (q) { return q.i === i; })[0];
      var where = s.where === 'lee' ? 'In the lee of a wall' : s.where === 'gill' ? 'In the gill by the beck' : 'Out on the open hill';
      var out = f ? (f.alive ? 'dug out alive' : 'found dead') : 'not found';
      return '<tr><td>' + where + '</td><td class="n">' + ft(s.depth) + '</td><td>' + (s.hole ? 'yes' : 'no') + '</td><td>' + clockShort(s.deadline) + '</td><td>' + out + '</td></tr>';
    }).join('');
    var lee = world.sheep.filter(function (s) { return s.where === 'lee'; }).length;
    var rv = $('reveal');
    rv.style.display = '';
    rv.innerHTML = '<h5>Where they were</h5><p>The map now shows every ewe. ' + lee + ' of ' + n + ' went to the lee of a wall, where the snow lay deepest — the instinct that keeps a sheep alive in the storm is the one that buries her after it.</p>' +
      '<table class="card"><tr><th>Where</th><th>Snow</th><th>Hole</th><th>Lasted until</th><th>You</th></tr>' + rows + '</table>';
    $('bAgain').style.display = '';
    hud(); draw();
  }

  /* ---------- drawing ---------- */
  var snowCanvas = document.createElement('canvas');
  snowCanvas.width = W; snowCanvas.height = H;
  function snowPaint() {
    var sc = snowCanvas.getContext('2d'), img = sc.createImageData(W, H);
    for (var k = 0; k < W * H; k++) {
      var d = world.depth[k], t = Math.pow(Math.min(1, Math.max(0, (d - 0.5) / 7.5)), 0.8);
      var g = Math.max(0, 1 - d / 1.4);            // ground showing through where it scoured
      var r = 112 + 140 * t, gg = 128 + 125 * t, b = 152 + 103 * t;
      r = r * (1 - g * 0.45) + 92 * g * 0.45; gg = gg * (1 - g * 0.45) + 104 * g * 0.45; b = b * (1 - g * 0.45) + 88 * g * 0.45;
      img.data[k * 4] = r; img.data[k * 4 + 1] = gg; img.data[k * 4 + 2] = b; img.data[k * 4 + 3] = 255;
    }
    sc.putImageData(img, 0, 0);
  }

  function cx(x) { return (x + 0.5) * CW; }
  function cy(y) { return (y + 0.5) * CH; }

  function draw() {
    snowPaint();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(snowCanvas, -CW / 2, -CH / 2, cv.width + CW, cv.height + CH);
    // wind-ripples on the snow
    ctx.strokeStyle = 'rgba(120,140,170,.18)'; ctx.lineWidth = 1;
    var px = -world.dy, py = world.dx, nn = Math.hypot(px, py) || 1; px /= nn; py /= nn;
    for (var i = 0; i < 70; i++) {
      var rx = ((i * 97) % 640) / 640 * cv.width, ry = ((i * 61) % 416) / 416 * cv.height;
      ctx.beginPath(); ctx.moveTo(rx - px * 7, ry - py * 7); ctx.quadraticCurveTo(rx + world.dx * 2, ry + world.dy * 2, rx + px * 7, ry + py * 7); ctx.stroke();
    }
    // the beck, buried
    ctx.strokeStyle = st.t >= world.thaw ? 'rgba(70,130,190,.85)' : 'rgba(100,130,170,.45)';
    ctx.lineWidth = st.t >= world.thaw ? 4 : 2; ctx.setLineDash(st.t >= world.thaw ? [] : [5, 5]);
    ctx.beginPath();
    world.beckPath.forEach(function (p, j) { var X = cx(p.x), Y = j === 0 ? 0 : cy(p.y); if (j) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
    var lastB = world.beckPath[world.beckPath.length - 1]; ctx.lineTo(cx(lastB.x), cv.height);
    ctx.stroke(); ctx.setLineDash([]);
    // walls
    world.walls.forEach(function (wl) {
      var a = wl.cells[0], b = wl.cells[wl.cells.length - 1];
      var x0 = wl.o === 'h' ? a.x * CW + 2 : cx(a.x), y0 = wl.o === 'h' ? cy(a.y) : a.y * CH + 2;
      var x1 = wl.o === 'h' ? (b.x + 1) * CW - 2 : cx(b.x), y1 = wl.o === 'h' ? cy(b.y) : (b.y + 1) * CH - 2;
      ctx.strokeStyle = '#3a3936'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,244,250,.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0, y0 - (wl.o === 'h' ? 2 : 0)); ctx.lineTo(x1, y1 - (wl.o === 'h' ? 2 : 0)); ctx.stroke();
      ctx.lineCap = 'butt';
    });
    // farm
    var hx = cx(world.home.x), hy = cy(world.home.y);
    ctx.fillStyle = '#4a3a30'; ctx.fillRect(hx - 11, hy - 4, 22, 12);
    ctx.fillStyle = '#eef3f8'; ctx.beginPath(); ctx.moveTo(hx - 14, hy - 3); ctx.lineTo(hx, hy - 14); ctx.lineTo(hx + 14, hy - 3); ctx.fill();
    ctx.fillStyle = '#f2d36b'; ctx.fillRect(hx - 3, hy + 1, 5, 5);
    // track
    ctx.strokeStyle = 'rgba(60,70,90,.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 4]);
    ctx.beginPath();
    st.track.forEach(function (p, j) { if (!j || p.night) ctx.moveTo(cx(p.x), cy(p.y)); else ctx.lineTo(cx(p.x), cy(p.y)); });
    ctx.stroke(); ctx.setLineDash([]);
    // holes seen
    for (var k in st.seen) {
      if (st.probed[k]) continue;
      var x = k % W, y = Math.floor(k / W);
      ctx.fillStyle = 'rgba(205,170,80,.9)'; ctx.beginPath(); ctx.arc(cx(x) + 3, cy(y) - 2, 3.2, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(80,60,30,.8)'; ctx.beginPath(); ctx.arc(cx(x) + 3, cy(y) - 2, 1.4, 0, 7); ctx.fill();
    }
    for (k in st.dogMark) {
      if (st.probed[k]) continue;
      x = k % W; y = Math.floor(k / W);
      ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx(x), cy(y), 11, 0, 7); ctx.stroke();
    }
    // probes and ewes
    for (k in st.probed) {
      x = k % W; y = Math.floor(k / W);
      var pr = st.probed[k];
      if (pr === 'empty') { ctx.fillStyle = 'rgba(60,70,90,.55)'; ctx.beginPath(); ctx.arc(cx(x), cy(y), 2.2, 0, 7); ctx.fill(); }
      else ewe(cx(x), cy(y), pr === 'alive');
    }
    if (st.over) world.sheep.forEach(function (s, j) {
      if (st.found.some(function (f) { return f.i === j; })) return;
      ctx.strokeStyle = '#d0453a'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(cx(s.x), cy(s.y), 10, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(208,69,58,.85)'; ctx.font = '600 9px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
      ctx.fillText(Math.round(s.depth) + "'", cx(s.x), cy(s.y) + 3);
    });
    // hover
    if (hover && !st.over) {
      ctx.strokeStyle = 'rgba(20,40,70,.6)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(hover.x * CW + 1, hover.y * CH + 1, CW - 2, CH - 2);
    }
    // shepherd
    if (!st.over) {
      var sx = cx(st.pos.x), sy = cy(st.pos.y);
      ctx.fillStyle = '#b3332b'; ctx.beginPath(); ctx.arc(sx, sy, 6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2a2520'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx + 7, sy + 8); ctx.lineTo(sx + 7, sy - 10); ctx.arc(sx + 10, sy - 10, 3, Math.PI, 0); ctx.stroke();
    }
    // wind
    var ax = cv.width - 40, ay = 30;
    ctx.fillStyle = 'rgba(11,15,22,.55)'; ctx.beginPath(); ctx.arc(ax, ay, 20, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e9eef3'; ctx.fillStyle = '#e9eef3'; ctx.lineWidth = 2;
    var ux = world.dx, uy = world.dy, un = Math.hypot(ux, uy); ux /= un; uy /= un;
    ctx.beginPath(); ctx.moveTo(ax - ux * 13, ay - uy * 13); ctx.lineTo(ax + ux * 9, ay + uy * 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax + ux * 14, ay + uy * 14); ctx.lineTo(ax + ux * 6 - uy * 5, ay + uy * 6 + ux * 5); ctx.lineTo(ax + ux * 6 + uy * 5, ay + uy * 6 - ux * 5); ctx.fill();
    ctx.font = '600 9px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = '#0b0f16'; ctx.fillText('WIND', ax, ay + 32);
    // dusk
    if (!st.over) {
      var left = dayEnd(st.t) - st.t;
      if (left < 90) { ctx.fillStyle = 'rgba(20,24,48,' + ((90 - left) / 90 * 0.35) + ')'; ctx.fillRect(0, 0, cv.width, cv.height); }
    }
  }

  function ewe(x, y, alive) {
    ctx.fillStyle = alive ? '#f6f0e0' : '#9aa0a8';
    ctx.strokeStyle = alive ? '#2f9e6e' : '#555'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, 9, 6, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a2520'; ctx.beginPath(); ctx.ellipse(x + 9, y - 2, 3.5, 3, 0, 0, 7); ctx.fill();
    if (!alive) { ctx.strokeStyle = '#333'; ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); }
  }

  start();
})();
