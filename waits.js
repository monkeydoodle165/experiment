/* Drift — The Waits
   Christmas week in a nineteenth-century parish. The church band goes round the houses by lantern light, singing at
   every door whose lamp is still lit. Each house pays double for its favourite carol and half for one it has already
   heard tonight from a door within earshot; every carol wears the voices down, and a drink in a warm kitchen brings
   them back at the cost of a quarter of an hour. The day's number lays out the parish, lights the lamps and decides
   when each goes out. No dice after that: the night is a puzzle with one parish and one book. */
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
    var h = s ^ 0x3a17c0d9;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x2c1b5e) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function choose(R, arr) { return arr[Math.floor(R() * arr.length)]; }
  function shuffle(R, arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- the world ---------- */
  var VILLAGES = [
    ['Puddletown', 'Dorset'], ['Long Compton', 'Warwickshire'], ['Sheepscombe', 'Gloucestershire'],
    ['Castleton', 'Derbyshire'], ['Dent', 'the West Riding'], ['Bampton', 'Oxfordshire'],
    ['Hathersage', 'Derbyshire'], ['St Keverne', 'Cornwall'], ['Lavenham', 'Suffolk'], ['Hawkshead', 'Lancashire']
  ];
  var CAROLS = [
    { name: 'While Shepherds Watched', len: 10, line: 'While shepherds watched their flocks by night, all seated on the ground, the angel of the Lord came down, and glory shone around.' },
    { name: 'The First Nowell', len: 11, line: 'The first Nowell the angel did say was to certain poor shepherds in fields as they lay.' },
    { name: 'God Rest You Merry', len: 8, line: 'God rest you merry, gentlemen, let nothing you dismay, remember Christ our Saviour was born on Christmas Day.' },
    { name: 'Christians, Awake', len: 9, line: 'Christians, awake, salute the happy morn whereon the Saviour of the world was born.' },
    { name: 'The Holly and the Ivy', len: 7, line: 'The holly and the ivy, when they are both full grown, of all the trees that are in the wood, the holly bears the crown.' },
    { name: 'Hark! the Herald', len: 7, line: 'Hark! the herald angels sing, glory to the new-born King; peace on earth, and mercy mild, God and sinners reconciled.' },
    { name: 'The Cherry Tree Carol', len: 10, line: 'Joseph was an old man, and an old man was he, when he wedded Mary in the land of Galilee.' },
    { name: 'A Virgin Most Pure', len: 9, line: 'A virgin most pure, as the prophets do tell, hath brought forth a baby, as it hath befell.' },
    { name: 'Remember, O Thou Man', len: 8, line: 'Remember, O thou man, O thou man, O thou man, remember, O thou man, thy time is spent.' }
  ];
  var WEATHER = [
    { name: 'a hard frost under the stars', note: 'Still air and the ground ringing underfoot: a carol carries a long way tonight, so the neighbours will hear it too.', speed: 75, voice: 10, purse: 1.0, ear: 120, fog: false },
    { name: 'snow lying, and more coming down', note: 'Heavy going across the fields, but falling snow swallows the sound, so a carol barely reaches the next door, and people are kind to anyone out in it.', speed: 46, voice: 9, purse: 1.15, ear: 64, fog: false },
    { name: 'raw and wet, a thin rain', note: 'The fiddles are out of tune by eight and the voices go early; purses are tighter for a band that has brought the wet in to the doorstep.', speed: 64, voice: 12, purse: 0.9, ear: 84, fog: false },
    { name: 'a still fog', note: 'You cannot see a lit window across the green tonight: only the doors near the lantern show whether the lamp is still burning. Trust the book.', speed: 56, voice: 10, purse: 1.0, ear: 100, fog: true }
  ];
  /* name, purse low, purse high (pence), kind */
  var TRADES = [['the Doctor’s', 18, 30], ['the Mill House', 12, 24], ['the Forge', 8, 16], ['the Wheelwright’s', 8, 14], ['the Shop', 10, 18], ['the Schoolhouse', 6, 12]];
  var COTTAGES = [['Widow Ashby’s', 2, 5], ['the Almshouses', 3, 6], ['Keeper’s Cottage', 3, 7], ['the Carter’s', 2, 5], ['Rose Cottage', 3, 6], ['the Sexton’s', 2, 5], ['Pound Cottage', 2, 6], ['the Thatcher’s', 3, 6]];
  var FARMS = [['Home Farm', 20, 40], ['Glebe Farm', 16, 32], ['Manor Farm', 22, 42], ['Lower Farm', 14, 28], ['Hill Farm', 14, 30], ['Brook Farm', 16, 30], ['Westfield Farm', 18, 34]];
  var DRINKS = ['hot elder wine', 'mulled ale', 'a posset by the fire', 'ginger wine and a mince pie', 'hot cider'];

  var W = 640, H = 420, YPX = 2.5, END = 360; /* minutes after seven o'clock: one in the morning */
  var CX = 320, CY = 214;

  function build(seed) {
    var R = rng(seed);
    var v = choose(R, VILLAGES);
    var w = choose(R, WEATHER);
    var carols = shuffle(R, CAROLS.slice()).slice(0, 6);
    var houses = [];
    function place(rMin, rMax) {
      for (var tries = 0; tries < 400; tries++) {
        var a = R() * Math.PI * 2, r = rMin + R() * (rMax - rMin);
        var x = CX + Math.cos(a) * r * 1.25, y = CY + Math.sin(a) * r * 0.85;
        if (x < 28 || x > W - 28 || y < 28 || y > H - 24) continue;
        if (Math.hypot(x - CX, y - CY) < 34) continue;
        var ok = true;
        for (var i = 0; i < houses.length; i++) if (Math.hypot(houses[i].x - x, houses[i].y - y) < 36) { ok = false; break; }
        if (ok) return { x: x, y: y };
      }
      return { x: 30 + R() * (W - 60), y: 30 + R() * (H - 60) };
    }
    function add(def, kind, rMin, rMax, bedLo, bedHi) {
      var p = place(rMin, rMax);
      houses.push({ name: def[0], kind: kind, x: p.x, y: p.y, purse: int(R, def[1], def[2]),
        bed: 15 * int(R, bedLo / 15, bedHi / 15), open: 0, fav: null, warm: null });
    }
    add(['the Hall', 60, 110], 'hall', 140, 220, 270, 330);
    add(['the Rectory', 24, 48], 'big', 40, 90, 210, 270);
    add(['the Red Lion', 18, 34], 'inn', 40, 100, 210, 240);
    shuffle(R, TRADES.slice()).slice(0, 4).forEach(function (d) { add(d, 'trade', 50, 160, 150, 240); });
    shuffle(R, COTTAGES.slice()).slice(0, 6).forEach(function (d) { add(d, 'cottage', 40, 170, 75, 180); });
    shuffle(R, FARMS.slice()).slice(0, 5).forEach(function (d) { add(d, 'farm', 190, 280, 120, 210); });
    houses[0].open = 120; /* the Hall dines until nine */
    houses.forEach(function (h) {
      if (h.kind !== 'cottage' || R() < 0.45) h.fav = Math.floor(R() * carols.length);
    });
    houses[2].warm = 'a pint all round';
    var warmers = shuffle(R, houses.map(function (h, i) { return i; }).filter(function (i) { return i !== 2; })).slice(0, 3);
    warmers.forEach(function (i) { houses[i].warm = choose(R, DRINKS); });
    /* number the houses west to east so the map reads like the book */
    houses.sort(function (a, b) { return a.x - b.x; });
    return { seed: seed, village: v[0], county: v[1], year: int(R, 1820, 1885), date: int(R, 21, 24), weather: w, carols: carols, houses: houses };
  }

  /* ---------- the rules ---------- */
  function walkMins(world, ax, ay, h) {
    return Math.max(1, Math.round(Math.hypot(h.x - ax, h.y - ay) * YPX / world.weather.speed)) + 1;
  }
  function heard(world, hi, ci, sung) {
    var h = world.houses[hi], e = world.weather.ear;
    for (var i = 0; i < sung.length; i++) {
      var s = sung[i];
      if (s.carol !== ci) continue;
      var o = world.houses[s.h];
      if (Math.hypot(o.x - h.x, o.y - h.y) <= e) return s.h;
    }
    return -1;
  }
  function voiceCost(world, ci) { return Math.round(world.weather.voice * world.carols[ci].len / 9); }
  function giftFor(world, hi, ci, voice, sung) {
    var h = world.houses[hi];
    var g = h.purse * world.weather.purse * (0.4 + 0.6 * Math.max(0, voice) / 100);
    if (h.fav === ci) g *= 2;
    if (heard(world, hi, ci, sung) >= 0) g *= 0.5;
    return Math.max(h.kind === 'cottage' ? 1 : 2, Math.round(g));
  }
  function lit(h, t) { return t < h.bed; }
  function canSing(world, hi, t, ci) {
    var h = world.houses[hi];
    return t >= h.open && t < h.bed && t + world.carols[ci].len <= END;
  }

  /* ---------- the old leader: many careful rounds, keep the best ---------- */
  function oldHand(world) {
    var R = rng(world.seed ^ 0x9e3779b9);
    var best = null;
    var n = world.houses.length;
    for (var run = 0; run < 2500; run++) {
      var t = 0, x = CX, y = CY, voice = 100, sung = [], done = [], total = 0, route = [];
      var noise = run === 0 ? 0 : 0.15 + R() * 0.9;
      for (;;) {
        var pick = null, pickScore = -1;
        for (var hi = 0; hi < n; hi++) {
          if (done[hi]) continue;
          var arr = t + walkMins(world, x, y, world.houses[hi]);
          for (var ci = 0; ci < world.carols.length; ci++) {
            if (!canSing(world, hi, arr, ci)) continue;
            var g = giftFor(world, hi, ci, voice, sung);
            var urgency = 1 + 40 / Math.max(10, world.houses[hi].bed - arr);
            var sc = g * urgency / (arr - t + world.carols[ci].len) * (1 + noise * (R() - 0.5));
            if (sc > pickScore) { pickScore = sc; pick = { h: hi, c: ci, arr: arr, g: g }; }
          }
        }
        if (!pick) break;
        var H0 = world.houses[pick.h];
        t = pick.arr + world.carols[pick.c].len;
        total += pick.g;
        sung.push({ h: pick.h, carol: pick.c });
        voice -= voiceCost(world, pick.c);
        done[pick.h] = true;
        var drank = false;
        if (H0.warm && voice < 55 + noise * 25 && t + 15 < END) { t += 15; voice = Math.min(100, voice + 35); drank = true; }
        route.push({ h: pick.h, c: pick.c, g: pick.g, drank: drank });
        x = H0.x; y = H0.y;
      }
      if (!best || total > best.total) best = { total: total, route: route };
    }
    return best;
  }

  /* ---------- page ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('map'), ctx = cv.getContext('2d');
  var dayOffset = 0, world = null, st = null, anim = 0, hover = -1;

  function start() {
    $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); });
    $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); });
    $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); });
    $('bAgain').addEventListener('click', load);
    cv.addEventListener('click', function (e) { var i = hit(e); if (i >= 0) walkTo(i); });
    cv.addEventListener('mousemove', function (e) {
      var i = hit(e);
      if (i !== hover) { hover = i; draw(); if (i >= 0 && st.phase === 'choose') describe(i); }
    });
    cv.addEventListener('mouseleave', function () { if (hover !== -1) { hover = -1; draw(); } });
    load();
  }
  function hit(e) {
    var r = cv.getBoundingClientRect();
    var x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
    var best = -1, bd = 20;
    world.houses.forEach(function (h, i) { var d = Math.hypot(h.x - x, h.y - y); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  function load() {
    cancelAnimationFrame(anim);
    var d = dateFor(dayOffset);
    world = build(seedFor(d));
    world.hand = oldHand(world);
    st = { t: 0, x: CX, y: CY, at: -1, voice: 100, sung: [], log: [], done: [], total: 0, phase: 'choose', over: false };
    hover = -1;
    var dl = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    $('rWho').textContent = world.village + ', ' + world.county + ' · ' + world.date + ' December ' + world.year;
    $('rName').textContent = 'The ' + world.village + ' waits';
    $('rBlurb').innerHTML = 'Seven o’clock, and the band is in the church porch with the lantern lit. Eighteen doors in the parish, from the Hall at the end of its drive to the almshouses by the lychgate. Tonight it is <b>' + esc(world.weather.name) + '</b>. ' + esc(world.weather.note) +
      ' The leader calls it a night at <b>one o’clock</b>, and whatever is in the box then is the band’s Christmas supper.';
    $('rBook').textContent = 'Tonight a carol carries about ' + Math.round(world.weather.ear * YPX / 10) * 10 + ' yards, and the band walks about ' + Math.round(world.weather.speed / 5) * 5 + ' yards a minute with the instruments.';
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('reveal').innerHTML = '';
    $('bAgain').style.display = 'none';
    $('msg').innerHTML = 'The book is open below the map. Choose the first door: <b>tap a house</b>, or its name in the book.';
    renderNotes(); renderCarols(); renderActs(); hud(); draw();
  }

  function clock(t) {
    var m = Math.round(t), h = (19 + Math.floor(m / 60)) % 24, mm = m % 60;
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + (mm < 10 ? '0' : '') + mm + (h >= 12 && h < 24 && h !== 0 ? ' pm' : ' am');
  }
  function spoken(t) {
    var h = (19 + Math.floor(t / 60)) % 24, m = t % 60, h12 = h % 12 === 0 ? 12 : h % 12;
    var nx = (h + 1) % 12 === 0 ? 12 : (h + 1) % 12;
    var names = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
    if (m === 0) return names[h12] === 'twelve' ? 'midnight' : names[h12] + ' o’clock';
    if (m === 15) return 'a quarter past ' + names[h12];
    if (m === 30) return 'half past ' + names[h12];
    return 'a quarter to ' + names[nx];
  }
  function money(d) {
    var L = Math.floor(d / 240), s = Math.floor((d % 240) / 12), p = d % 12;
    var out = [];
    if (L) out.push('£' + L);
    if (s || L) out.push(s + 's');
    out.push(p + 'd');
    return out.join(' ');
  }
  function purseWord(h) {
    var p = h.purse;
    if (p <= 6) return 'a few coppers';
    if (p <= 14) return 'sixpence or a shilling';
    if (p <= 30) return 'a shilling or two';
    if (p <= 50) return 'free with it';
    return 'very generous, in a good year';
  }

  function renderNotes() {
    var rows = world.houses.map(function (h, i) {
      var fav = h.fav === null ? '<span>no favourite; anything cheerful</span>' : 'likes <span class="fav">' + esc(world.carols[h.fav].name) + '</span>';
      var when = (h.open ? 'not before nine, they dine late; ' : '') + 'lamp out by ' + spoken(h.bed);
      var warm = h.warm ? '<br><span class="warm">asks the band in: ' + esc(h.warm) + '</span>' : '';
      var done = st.done[i];
      return '<tr' + (done ? ' class="done"' : '') + '><td class="n">' + (i + 1) + '</td><td><button type="button" data-h="' + i + '">' + esc(cap(h.name)) + '</button><br><small>' + esc(purseWord(h)) + '</small></td>' +
        '<td>' + when + '<br>' + fav + warm + '</td></tr>';
    }).join('');
    $('notes').innerHTML = '<table class="card"><tr><th>No.</th><th>Door</th><th>Last Christmas</th></tr>' + rows + '</table>';
    Array.prototype.forEach.call($('notes').querySelectorAll('button[data-h]'), function (b) {
      b.addEventListener('click', function () { walkTo(+b.getAttribute('data-h')); $('map').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    });
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function describe(i) {
    var h = world.houses[i];
    var m = walkMins(world, st.x, st.y, h), arr = st.t + m;
    var heardList = world.carols.map(function (c, ci) { return heard(world, i, ci, st.sung) >= 0 ? c.name : null; }).filter(Boolean);
    var state = st.done[i] ? 'already sung tonight' : arr >= h.bed ? 'dark by the time you get there' : arr < h.open ? 'still at dinner if you go now' : 'lit when you get there';
    $('msg').innerHTML = '<b>' + esc(cap(h.name)) + '</b>: ' + Math.round(Math.hypot(h.x - st.x, h.y - st.y) * YPX / 10) * 10 + ' yards, about ' + m + ' minutes, arriving ' + clock(arr) + ', ' + state + '.' +
      (heardList.length ? ' They have heard <b>' + esc(heardList.join(', ')) + '</b> tonight.' : ' They have heard nothing yet tonight.');
  }

  function renderCarols() {
    var el = $('carols');
    if (st.phase !== 'sing') { el.innerHTML = ''; return; }
    var hi = st.at;
    el.innerHTML = world.carols.map(function (c, ci) {
      var ok = canSing(world, hi, st.t, ci);
      var hh = heard(world, hi, ci, st.sung) >= 0;
      return '<button class="btn ghost" type="button" data-c="' + ci + '"' + (ok ? '' : ' disabled') + '>' + esc(c.name) +
        '<small>' + c.len + ' min' + (hh ? ' · heard next door' : '') + '</small></button>';
    }).join('');
    Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () { sing(+b.getAttribute('data-c')); });
    });
  }
  function renderActs() {
    var el = $('acts'), html = '';
    if (st.over) { el.innerHTML = ''; return; }
    if (st.phase === 'warm') {
      html += '<button class="btn" type="button" id="bDrink">Go in<small style="display:block;font-weight:500;opacity:.8;font-size:.74rem">' + esc(world.houses[st.at].warm) + ', a quarter of an hour</small></button>';
      html += '<button class="btn ghost" type="button" id="bOn">Thank them and move on</button>';
    } else if (st.phase === 'sing') {
      html += '<button class="btn ghost small" type="button" id="bOn">Leave without singing</button>';
    }
    if (st.phase === 'choose') html += '<button class="btn ghost small" type="button" id="bWait">Wait a quarter of an hour</button>';
    html += '<button class="btn ghost small" type="button" id="bEnd">Call it a night</button>';
    el.innerHTML = html;
    if ($('bDrink')) $('bDrink').addEventListener('click', drink);
    if ($('bOn')) $('bOn').addEventListener('click', function () { st.phase = 'choose'; renderCarols(); renderActs(); $('msg').innerHTML = 'Where next? <b>Tap a house.</b>'; checkEnd(); });
    if ($('bWait')) $('bWait').addEventListener('click', function () {
      if (st.t + 15 >= END) { finish(); return; }
      st.t += 15; $('msg').innerHTML = 'Stamping feet in the lane while the clock goes round. It is ' + clock(st.t) + '.'; hud(); draw(); checkEnd();
    });
    $('bEnd').addEventListener('click', finish);
  }
  function hud() {
    $('hClock').textContent = clock(st.t);
    $('hVoice').textContent = Math.max(0, Math.round(st.voice)) + '%';
    $('hVoiceBox').className = st.voice < 45 ? 'alarm' : '';
    $('hPurse').textContent = money(st.total);
    $('hDoors').textContent = st.log.filter(function (l) { return l.g; }).length + ' of ' + world.houses.length;
  }

  function walkTo(i) {
    if (st.over || st.phase === 'walk') return;
    if (st.at === i && st.phase !== 'choose') return;
    if (st.done[i]) { $('msg').innerHTML = 'You have already sung at <b>' + esc(world.houses[i].name) + '</b> tonight. Twice is begging.'; return; }
    var h = world.houses[i];
    var m = walkMins(world, st.x, st.y, h);
    if (st.t + m >= END) { $('msg').innerHTML = 'It is too far: the leader would call it a night before you got there.'; return; }
    st.phase = 'walk'; renderCarols(); renderActs();
    var x0 = st.x, y0 = st.y, t0 = st.t, dur = Math.min(1100, 260 + m * 45), began = 0;
    function step(ts) {
      if (!began) began = ts;
      var k = Math.min(1, (ts - began) / dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      st.x = x0 + (h.x - x0) * e; st.y = y0 + (h.y - y0) * e; st.t = t0 + m * k;
      hud(); draw();
      if (k < 1) { anim = requestAnimationFrame(step); return; }
      st.t = t0 + m; st.x = h.x; st.y = h.y; st.at = i;
      arrive(i);
    }
    anim = requestAnimationFrame(step);
  }
  function arrive(i) {
    var h = world.houses[i];
    hud(); draw();
    if (!lit(h, st.t)) {
      st.log.push({ h: i, c: -1, g: 0, note: 'dark when you got there' });
      st.phase = 'choose';
      $('msg').innerHTML = 'The window at <b>' + esc(h.name) + '</b> is dark. The book said ' + spoken(h.bed) + '; it is ' + clock(st.t) + '. Nobody knocks on a dark door at Christmas. <b>Where next?</b>';
      renderCarols(); renderActs(); checkEnd(); return;
    }
    if (st.t < h.open) {
      st.phase = 'choose';
      $('msg').innerHTML = 'The butler comes out to say <b>' + esc(h.name) + '</b> is still at dinner: come back after nine. <b>Where next?</b>';
      renderCarols(); renderActs(); return;
    }
    var any = world.carols.some(function (c, ci) { return canSing(world, i, st.t, ci); });
    if (!any) { $('msg').innerHTML = 'No time left for a whole carol before one o’clock.'; finish(); return; }
    st.phase = 'sing';
    $('msg').innerHTML = 'The lamp is lit at <b>' + esc(h.name) + '</b>. The band forms up under the window. <b>Which carol?</b>';
    renderCarols(); renderActs();
  }
  function sing(ci) {
    if (st.phase !== 'sing') return;
    var hi = st.at, h = world.houses[hi];
    if (!canSing(world, hi, st.t, ci)) return;
    var c = world.carols[ci];
    var g = giftFor(world, hi, ci, st.voice, st.sung);
    var nb = heard(world, hi, ci, st.sung);
    var fav = h.fav === ci;
    st.sung.push({ h: hi, carol: ci });
    st.t += c.len;
    st.voice -= voiceCost(world, ci);
    st.total += g;
    st.done[hi] = true;
    var note = (fav ? 'their favourite' : '') + (nb >= 0 ? (fav ? ', but ' : '') + 'heard it from ' + world.houses[nb].name : '');
    st.log.push({ h: hi, c: ci, g: g, note: note });
    var said = fav && nb < 0 ? 'The door opens before the last verse is done. “That’s the one!”'
      : nb >= 0 ? '“We heard that one from ' + esc(world.houses[nb].name) + ' not twenty minutes since.”'
      : st.voice < 40 ? 'The trebles are hoarse and it shows.' : 'A face at the window, then the door.';
    $('msg').innerHTML = '<p class="verse">“' + esc(c.line) + '”</p><p style="margin:8px 0 0">' + said + ' <b>' + money(g) + '</b> into the box.' +
      (h.warm ? ' And they want you in for ' + esc(h.warm) + '.' : ' <b>Where next?</b>') + '</p>';
    st.phase = h.warm && st.t + 15 < END ? 'warm' : 'choose';
    renderNotes(); renderCarols(); renderActs(); hud(); draw();
    checkEnd();
  }
  function drink() {
    var h = world.houses[st.at];
    st.t += 15; st.voice = Math.min(100, st.voice + 35);
    st.log[st.log.length - 1].drank = true;
    st.phase = 'choose';
    $('msg').innerHTML = 'A quarter of an hour by the fire with ' + esc(h.warm) + '. The voices come back. <b>Where next?</b>';
    renderActs(); hud(); draw(); checkEnd();
  }
  function checkEnd() {
    if (st.over) return;
    var any = world.houses.some(function (h, i) {
      if (st.done[i]) return false;
      var arr = st.t + walkMins(world, st.x, st.y, h);
      return world.carols.some(function (c, ci) { return canSing(world, i, Math.max(arr, h.open), ci); });
    });
    if (!any) finish();
  }

  function finish() {
    if (st.over) return;
    st.over = true; st.phase = 'over';
    renderCarols(); renderActs(); hud(); draw();
    var hand = world.hand, mine = st.total, ratio = hand.total ? mine / hand.total : 1;
    var v = $('verdict');
    v.className = 'verdict ' + (ratio >= 0.9 ? 'good' : 'warn');
    var line = ratio >= 1 ? 'You did better than the old leader would have done on the same night. They will be talking about it at the supper.'
      : ratio >= 0.9 ? 'Within a whisker of the old leader. Nobody at the supper will notice the difference.'
      : ratio >= 0.7 ? 'A respectable round. The old leader would have got a little more out of the parish.'
      : 'A thin supper. The old leader would have gone a different way round.';
    v.innerHTML = '<p>The band is back in the porch at ' + clock(st.t) + ' with <b>' + money(mine) + '</b> in the box, from ' +
      st.log.filter(function (l) { return l.g; }).length + ' doors. Going round the same parish, the old leader would have brought back <b>' + money(hand.total) + '</b>.</p><p>' + line + '</p>';
    var rows = st.log.map(function (l) {
      return '<tr><td>' + esc(cap(world.houses[l.h].name)) + '</td><td>' + (l.c >= 0 ? esc(world.carols[l.c].name) : '—') + '</td><td>' + esc(l.note || '') + (l.drank ? (l.note ? '; ' : '') + 'went in' : '') + '</td><td class="n">' + (l.g ? money(l.g) : '—') + '</td></tr>';
    }).join('');
    var hrows = hand.route.map(function (l) {
      return '<tr><td>' + esc(cap(world.houses[l.h].name)) + '</td><td>' + esc(world.carols[l.c].name) + '</td><td>' + (world.houses[l.h].fav === l.c ? 'their favourite' : '') + (l.drank ? (world.houses[l.h].fav === l.c ? '; ' : '') + 'went in' : '') + '</td><td class="n">' + money(l.g) + '</td></tr>';
    }).join('');
    var R = $('reveal');
    R.style.display = '';
    R.innerHTML = '<h5>Your round</h5><table class="card"><tr><th>Door</th><th>Carol</th><th></th><th>Given</th></tr>' + (rows || '<tr><td colspan="4">You never left the porch.</td></tr>') +
      '<tr class="tot"><td colspan="3">In the box</td><td class="n">' + money(mine) + '</td></tr></table>' +
      '<h5>The old leader&rsquo;s round</h5><p>Dashed on the map. Two thousand five hundred ways round the parish, and this was the best of them.</p><table class="card"><tr><th>Door</th><th>Carol</th><th></th><th>Given</th></tr>' + hrows +
      '<tr class="tot"><td colspan="3">In the box</td><td class="n">' + money(hand.total) + '</td></tr></table>';
    $('bAgain').style.display = '';
    $('msg').innerHTML = 'The lantern is out. Scroll down for the rounds, or <b>go round again</b>.';
  }

  /* ---------- the map ---------- */
  var STARS = (function () { var R = rng(77), s = []; for (var i = 0; i < 70; i++) s.push([R() * W, R() * H, R()]); return s; })();
  function draw() {
    var w = world, fog = w.weather.fog;
    var g = ctx.createRadialGradient(CX, CY, 40, CX, CY, 420);
    g.addColorStop(0, '#111725'); g.addColorStop(1, '#05070d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (w.weather.name.indexOf('snow') >= 0) { ctx.fillStyle = 'rgba(220,230,245,.07)'; ctx.fillRect(0, 0, W, H); }
    STARS.forEach(function (s) {
      if (fog || w.weather.name.indexOf('frost') < 0) return;
      ctx.fillStyle = 'rgba(233,238,243,' + (0.15 + s[2] * 0.35) + ')'; ctx.fillRect(s[0], s[1], 1.2, 1.2);
    });
    /* lanes out to the farms */
    ctx.strokeStyle = 'rgba(160,150,120,.13)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    w.houses.forEach(function (h) {
      if (h.kind !== 'farm' && h.kind !== 'hall') return;
      ctx.beginPath(); ctx.moveTo(CX, CY); ctx.quadraticCurveTo((CX + h.x) / 2 + 20, (CY + h.y) / 2 - 14, h.x, h.y); ctx.stroke();
    });
    /* earshot rings around doors already sung */
    st.sung.forEach(function (s) {
      var h = w.houses[s.h];
      ctx.strokeStyle = 'rgba(242,211,107,.10)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(h.x, h.y, w.weather.ear, 0, 7); ctx.stroke();
    });
    if (hover >= 0) {
      var hh = w.houses[hover];
      ctx.strokeStyle = 'rgba(127,196,255,.35)'; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.arc(hh.x, hh.y, w.weather.ear, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    /* the old leader's way round, once it is over */
    if (st.over) {
      ctx.strokeStyle = 'rgba(127,196,255,.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(CX, CY);
      w.hand.route.forEach(function (r) { ctx.lineTo(w.houses[r.h].x, w.houses[r.h].y); });
      ctx.stroke(); ctx.setLineDash([]);
    }
    /* your way round */
    ctx.strokeStyle = 'rgba(242,211,107,.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(CX, CY);
    st.log.forEach(function (l) { ctx.lineTo(w.houses[l.h].x, w.houses[l.h].y); });
    if (st.phase === 'walk') ctx.lineTo(st.x, st.y);
    ctx.stroke();
    /* the church */
    ctx.fillStyle = '#2a3140';
    ctx.fillRect(CX - 22, CY - 8, 34, 18); ctx.fillRect(CX + 8, CY - 24, 14, 34);
    ctx.beginPath(); ctx.moveTo(CX + 6, CY - 24); ctx.lineTo(CX + 15, CY - 40); ctx.lineTo(CX + 24, CY - 24); ctx.fill();
    ctx.fillStyle = 'rgba(242,211,107,.35)'; ctx.fillRect(CX - 14, CY - 3, 4, 6); ctx.fillRect(CX - 5, CY - 3, 4, 6);
    /* houses */
    w.houses.forEach(function (h, i) {
      var near = !fog || Math.hypot(h.x - st.x, h.y - st.y) < 90;
      var on = lit(h, st.t);
      var big = h.kind === 'hall' ? 1.6 : h.kind === 'farm' || h.kind === 'big' || h.kind === 'inn' ? 1.25 : 1;
      var bw = 18 * big, bh = 11 * big;
      if (on && near) {
        var glow = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, 26 * big);
        glow.addColorStop(0, 'rgba(242,211,107,.28)'); glow.addColorStop(1, 'rgba(242,211,107,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(h.x, h.y, 26 * big, 0, 7); ctx.fill();
      }
      ctx.fillStyle = i === hover ? '#3a4458' : '#262c37';
      ctx.fillRect(h.x - bw / 2, h.y - bh / 2, bw, bh);
      ctx.beginPath(); ctx.moveTo(h.x - bw / 2 - 2, h.y - bh / 2); ctx.lineTo(h.x, h.y - bh / 2 - 7 * big); ctx.lineTo(h.x + bw / 2 + 2, h.y - bh / 2); ctx.fill();
      ctx.fillStyle = !near ? 'rgba(130,140,160,.35)' : on ? '#f2d36b' : '#11151d';
      ctx.fillRect(h.x - bw / 4 - 2, h.y - 2, 4, 4); ctx.fillRect(h.x + bw / 4 - 2, h.y - 2, 4, 4);
      ctx.font = '600 10px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = st.done[i] ? 'rgba(100,240,200,.9)' : 'rgba(233,238,243,.8)';
      ctx.fillText(String(i + 1) + (st.done[i] ? ' ✓' : ''), h.x, h.y + bh / 2 + 12);
      if (i === hover) {
        ctx.fillStyle = 'rgba(233,238,243,.95)';
        ctx.fillText(h.name.toUpperCase(), h.x, h.y - bh / 2 - 12 * big);
      }
    });
    /* the lantern */
    var lg = ctx.createRadialGradient(st.x, st.y, 1, st.x, st.y, 30);
    lg.addColorStop(0, 'rgba(255,200,110,.75)'); lg.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(st.x, st.y, 30, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(st.x, st.y, 3.5, 0, 7); ctx.fill();
    if (fog) { ctx.fillStyle = 'rgba(160,170,185,.08)'; ctx.fillRect(0, 0, W, H); }
    /* the clock in the corner */
    ctx.font = '600 11px ui-monospace,Menlo,monospace'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(233,238,243,.7)';
    ctx.fillText(clock(st.t).toUpperCase() + '  ·  ' + w.village.toUpperCase(), 12, 20);
  }

  start();
})();
