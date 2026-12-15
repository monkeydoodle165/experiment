/* Drift — The Sorting Carriage
   A Travelling Post Office in the week before Christmas. Letters come up out of the bags one at a time and go into
   the frame by the office that will deliver them; at each lineside apparatus the made-up pouch is hung on the arm
   and swung out, and the net takes in the pouch waiting on the standard, without the train slowing. The day's number
   picks the line, the year, the weather, the speed past every standard, the landmark the book times it from and the
   bridge or platform you must be past before the arm goes out. No dice after that. */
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
    var h = s ^ 0x7a11b0c5;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x51d3e7) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function choose(R, arr) { return arr[Math.floor(R() * arr.length)]; }
  function shuffle(R, arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- the lines ---------- */
  var LINES = [
    { name: 'the Down Special', co: 'London and North Western', from: 'Euston', fwd: 'Rugby and beyond',
      beyond: ['Rugby', 'Crewe', 'Preston', 'Carlisle', 'Glasgow', 'Perth', 'Aberdeen'],
      pts: [
        ['Berkhamsted', ['Northchurch', 'Potten End', 'Ashley Green']],
        ['Tring', ['Aldbury', 'Wigginton', 'Long Marston']],
        ['Leighton Buzzard', ['Linslade', 'Heath and Reach', 'Stanbridge']],
        ['Bletchley', ['Fenny Stratford', 'Newton Longville', 'Simpson']],
        ['Wolverton', ['Stony Stratford', 'Haversham', 'Cosgrove']],
        ['Roade', ['Ashton', 'Hartwell', 'Courteenhall']],
        ['Weedon', ['Flore', 'Dodford', 'Everdon']]
      ] },
    { name: 'the Great Western TPO', co: 'Great Western', from: 'Paddington', fwd: 'Swindon and the West',
      beyond: ['Swindon', 'Bath', 'Bristol', 'Exeter', 'Plymouth', 'Truro', 'Penzance'],
      pts: [
        ['Slough', ['Upton', 'Langley', 'Stoke Poges']],
        ['Maidenhead', ['Cookham', 'Bray', 'Taplow']],
        ['Twyford', ['Wargrave', 'Hurst', 'Ruscombe']],
        ['Pangbourne', ['Tidmarsh', 'Purley', 'Whitchurch']],
        ['Goring', ['Streatley', 'South Stoke', 'Basildon']],
        ['Wantage Road', ['Wantage', 'Grove', 'Letcombe Regis']],
        ['Shrivenham', ['Watchfield', 'Bourton', 'Ashbury']]
      ] },
    { name: 'the Midland TPO', co: 'Midland', from: 'Derby', fwd: 'Sheffield and the North',
      beyond: ['Sheffield', 'Leeds', 'York', 'Darlington', 'Durham', 'Newcastle', 'Berwick'],
      pts: [
        ['Duffield', ['Hazelwood', 'Little Eaton', 'Makeney']],
        ['Belper', ['Milford', 'Heage', 'Bargate']],
        ['Ambergate', ['Crich', 'Fritchley', 'Holloway']],
        ['Wingfield', ['South Wingfield', 'Oakerthorpe', 'Pentrich']],
        ['Clay Cross', ['Tupton', 'Pilsley', 'Stretton']],
        ['Chesterfield', ['Brimington', 'Newbold', 'Whittington']],
        ['Dronfield', ['Unstone', 'Coal Aston', 'Holmesfield']]
      ] },
    { name: 'the Great Northern TPO', co: 'Great Northern', from: "King's Cross", fwd: 'Peterborough and the North',
      beyond: ['Peterborough', 'Grantham', 'Newark', 'Doncaster', 'York', 'Edinburgh', 'Inverness'],
      pts: [
        ['Hatfield', ['North Mymms', 'Essendon', 'Colney Heath']],
        ['Welwyn', ['Digswell', 'Codicote', 'Ayot St Lawrence']],
        ['Knebworth', ['Woolmer Green', 'Datchworth', 'Old Knebworth']],
        ['Stevenage', ['Shephall', 'Aston', 'Graveley']],
        ['Hitchin', ['Ickleford', 'Pirton', 'Offley']],
        ['Biggleswade', ['Northill', 'Langford', 'Stratton']],
        ['Huntingdon', ['Godmanchester', 'Brampton', 'Hartford']]
      ] }
  ];
  var YEARS = [1903, 1909, 1913, 1922, 1927, 1931, 1936, 1938, 1949, 1953];
  var WEATHERS = [
    { name: 'a clear, hard frost', vis: 230, snow: false, note: 'You can see the standard a long way off, though by then it is far too late to do anything about it.' },
    { name: 'river mist in the low places', vis: 120, snow: false, note: 'The lamps come up out of the white only when they are almost on you.' },
    { name: 'thick fog', vis: 55, snow: false, note: 'Nothing outside the window is real until it is going past. The book and your watch are all you have.' },
    { name: 'a snow shower blowing across the line', vis: 90, snow: true, note: 'Snow in the lamp-light and on the window. The landmarks are white shapes.' }
  ];
  var MARKS = ['the signal box', 'the level-crossing gates', 'the distant signal', 'the goods-yard lamp', 'the brickworks chimney', 'the water troughs', 'the milepost'];
  var OBST = ['the overbridge', 'the platform ramp', 'the signal post', 'the footbridge', 'the lamp hut', 'the cutting wall'];
  var NAMES = ['Mrs Harker', 'J. Pennington Esq.', 'Miss Ada Coles', 'The Revd T. Laycock', 'Mr & Mrs Burrows', 'W. Tuffnell', 'Miss E. Gaunt',
    'Mrs Lightfoot', 'Mr A. Starkey', 'The Misses Royle', 'Capt. H. Dimmock', 'Mrs Ollerenshaw', 'G. Fairweather', 'Master Tom Rudd',
    'Mrs Prentice', 'Dr C. Hollis', 'Mr Bertram Lowe', 'Miss May Pettit', 'The Schoolmaster', 'Mrs Abbott', 'F. Kettle & Sons',
    'Mr J. Sowerby', 'Miss Lily Crane', 'Mrs Woodhouse', 'The Station Master', 'Mr & Mrs Gill'];
  var KINDS = ['a Christmas card', 'a Christmas card', 'a Christmas card', 'a letter', 'a letter', 'a small packet', 'a card from abroad', 'a calendar in a tube'];
  var STREETS = ['The Green', 'Church Lane', 'High Street', 'Mill Cottages', 'Station Road', 'The Laurels', 'Back Lane', 'Rose Cottage', 'Vicarage Road', 'Manor Farm'];

  var YPS = 1760 / 3600;      // yards a second for each mile an hour
  var LEAD = 6;               // seconds of approach before the landmark goes by
  var LATE = 90;              // yards: the arm must be fully out this far before the standard
  var RUNIN = 12;             // seconds after the last standard to finish the forward box
  var HAND = 1.05;            // seconds a letter for an old hand

  function build(seed) {
    var R = rng(seed);
    var w = {};
    w.line = choose(R, LINES);
    w.year = choose(R, YEARS);
    w.date = int(R, 17, 24);
    w.weather = choose(R, WEATHERS);
    w.rail = w.year < 1920 ? 45 : 60;
    w.window = w.rail === 60 ? 41 : 31;     // count the joints for this many seconds and you have the speed
    w.pts = [];
    var t = 0;
    for (var i = 0; i < 7; i++) {
      var p = { name: w.line.pts[i][0], vill: w.line.pts[i][1], i: i };
      p.mph = int(R, 38, 74);
      p.gap = int(R, 10, 16);
      p.mark = choose(R, MARKS);
      p.obst = choose(R, OBST);
      p.vy = p.mph * YPS;
      p.safe = Math.round(int(R, 230, 470) / 10) * 10;          // obstruction this far short of the standard
      p.markYds = p.safe + Math.round(int(R, 180, 460) / 10) * 10;   // landmark to standard
      p.gapStart = t;
      p.appStart = t + p.gap;
      p.markT = p.appStart + LEAD;
      p.stdT = p.markT + p.markYds / p.vy;
      p.endT = p.stdT + 3;
      t = p.endT;
      w.pts.push(p);
    }
    w.endT = t + RUNIN;
    // the bags as they come aboard at the start
    var letters = [];
    function letter(dest, R2) {
      var L = { dest: dest, name: choose(R2, NAMES), kind: choose(R2, KINDS), street: choose(R2, STREETS) };
      if (dest < 7) {
        L.place = choose(R2, w.pts[dest].vill);
        L.town = R2() < 0.5 ? w.pts[dest].name : null;
      } else {
        L.place = choose(R2, w.line.beyond);
        L.town = null;
      }
      return L;
    }
    var counts = [7, 7, 6, 6, 5, 4, 4, 9];
    counts.forEach(function (n, d) { for (var k = 0; k < n; k++) letters.push(letter(d, R)); });
    w.bags = shuffle(R, letters);
    // what waits on each standard for the net, all for further down the line
    w.pickups = w.pts.map(function (p, i) {
      var n = i === 6 ? int(R, 3, 5) : int(R, 4, 7), out = [];
      for (var k = 0; k < n; k++) {
        var d = int(R, i + 1, 7);
        if (i < 5 && R() < 0.35) d = Math.min(6, i + 1);
        out.push(letter(d, R));
      }
      return out;
    });
    var id = 0;
    w.bags.forEach(function (L) { L.id = id++; });
    w.pickups.forEach(function (arr) { arr.forEach(function (L) { L.id = id++; }); });
    return w;
  }

  /* ---------- an old hand on the same run ---------- */
  function oldHand(w) {
    var queue = w.bags.slice(), boxes = [[], [], [], [], [], [], [], []], t = 0, delivered = 0, late = 0;
    for (var i = 0; i < 7; i++) {
      var p = w.pts[i];
      var hang = p.stdT - (p.safe - 40) / p.vy;
      while (queue.length && t + HAND <= hang) {
        var L = queue.shift(); t += HAND;
        if (L.dest < i) late++; else boxes[L.dest].push(L);
      }
      if (t < hang) t = hang;
      delivered += boxes[i].length; boxes[i] = [];
      queue = queue.concat(w.pickups[i]);
    }
    while (queue.length && t + HAND <= w.endT) { var M = queue.shift(); t += HAND; if (M.dest === 7) boxes[7].push(M); else late++; }
    delivered += boxes[7].length;
    var total = w.bags.length + w.pickups.reduce(function (a, b) { return a + b.length; }, 0);
    return { delivered: delivered, total: total };
  }

  /* ---------- page ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('window'), ctx = cv.getContext('2d');
  var dayOffset = 0, world = null, st = null, raf = 0, lastTs = 0;

  function start() {
    $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); });
    $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); });
    $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); });
    $('bGo').addEventListener('click', go);
    $('bAgain').addEventListener('click', function () { load(); go(); });
    $('bArm').addEventListener('click', swing);
    $('bPause').addEventListener('click', function () { if (st && st.running) setPaused(!st.paused); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && st && st.running) setPaused(true); });
    document.addEventListener('keydown', function (e) {
      if (!st || !st.running || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); swing(); return; }
      if (e.key === 'p' || e.key === 'P') { setPaused(!st.paused); return; }
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= 8) { e.preventDefault(); sortTo(n - 1); }
    });
    load();
  }

  function load() {
    cancelAnimationFrame(raf);
    var d = dateFor(dayOffset);
    world = build(seedFor(d));
    world.hand = oldHand(world);
    st = { t: 0, running: false, over: false, paused: false, queue: world.bags.slice(), boxes: [[], [], [], [], [], [], [], []],
      armOut: false, armAt: null, next: 0, results: [], delivered: [], delayed: [], missort: 0, flash: null, beat: 0, swingFx: null };
    var dl = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    var L = world.line;
    $('rWho').textContent = L.co + ' Railway · ' + world.date + ' December ' + world.year;
    $('rName').textContent = 'Out of ' + L.from + ' on ' + L.name;
    $('rBlurb').innerHTML = 'Christmas week, and the bags are coming up three times their weight. The carriage is a long lit room with a frame of pigeonholes down one side and the apparatus doors down the other. Tonight it is <b>' + esc(world.weather.name) + '</b>. ' + esc(world.weather.note) +
      ' Seven lineside standards before <b>' + esc(L.fwd) + '</b>, and you are the man on the apparatus as well as on the frame.';
    $('rBook').textContent = 'The rails on this line are ' + world.rail + ' feet long, so the beats you count in ' + world.window + ' seconds are the speed in miles an hour. A mile an hour is half a yard a second, near enough (0.49).';
    renderBook();
    renderFrame();
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('reveal').innerHTML = '';
    $('bAgain').style.display = 'none';
    $('bGo').style.display = ''; $('bGo').disabled = false;
    $('bArm').disabled = true; $('bPause').disabled = true;
    $('msg').innerHTML = 'The bags are on, the doors are shut. <b>Start the run</b> when you are ready: the train will not wait once it is moving.';
    hud();
    draw();
  }

  function renderBook() {
    var rows = world.pts.map(function (p, i) {
      return '<tr><td class="n">' + (i + 1) + '</td><td><b>' + esc(p.name) + '</b><br><small>' + esc(p.vill.join(', ')) + '</small></td>' +
        '<td>Pass ' + esc(p.mark) + ', then <b>' + p.markYds + ' yd</b> to the standard. ' + cap(esc(p.obst)) + ' stands <b>' + p.safe + ' yd</b> short of it.</td></tr>';
    }).join('');
    rows += '<tr><td class="n">8</td><td><b>' + esc(world.line.fwd) + '</b><br><small>' + esc(world.line.beyond.join(', ')) + '</small></td><td>Made up in bags and put out at the end of the run.</td></tr>';
    $('book').innerHTML = '<table class="card"><tr><th>Box</th><th>Office and the places it serves</th><th>The apparatus book</th></tr>' + rows + '</table>';
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function renderFrame() {
    var html = '';
    for (var b = 0; b < 8; b++) {
      var name = b < 7 ? world.pts[b].name : 'Forward';
      var gone = b < 7 && (b < st.next || (b === st.next && st.armOut));
      html += '<button class="btn ghost" type="button" data-box="' + b + '"' + (gone || !st.running ? ' disabled' : '') + '>' +
        '<span class="k">' + (b + 1) + '</span> ' + esc(name) + '<small>' + (gone ? 'gone' : st.boxes[b].length + ' in') + '</small></button>';
    }
    $('frame').innerHTML = html;
    Array.prototype.forEach.call($('frame').querySelectorAll('button'), function (btn) {
      btn.addEventListener('click', function () { sortTo(+btn.getAttribute('data-box')); });
    });
    var L = st.queue[0];
    if (!L) { $('letter').innerHTML = '<p class="empty">The bags are empty. Wait for the next pouch.</p>'; return; }
    $('letter').innerHTML = '<p class="kind">' + esc(L.kind) + '</p><p class="addr">' + esc(L.name) + '<br>' + esc(L.street) + '<br><b>' + esc(L.place) + '</b>' +
      (L.town ? '<br>' + esc(L.town) : '') + '</p><p class="left">' + st.queue.length + ' in the bags</p>';
  }

  function go() {
    if (st.running || st.over) return;
    st.running = true;
    $('bGo').style.display = 'none';
    $('bArm').disabled = false; $('bPause').disabled = false;
    $('msg').innerHTML = 'Moving. Sort the letters with the box buttons or the keys <b>1</b> to <b>8</b>; swing the arm out with the button or <b>space</b>.';
    renderFrame();
    lastTs = 0;
    raf = requestAnimationFrame(tick);
  }

  function setPaused(p) {
    st.paused = p;
    $('bPause').textContent = p ? 'Carry on' : 'Pause';
    if (!p) { lastTs = 0; raf = requestAnimationFrame(tick); }
    else { cancelAnimationFrame(raf); draw(); }
  }

  function sortTo(b) {
    if (!st.running || st.paused) return;
    var L = st.queue[0];
    if (!L) return;
    var gone = b < 7 && (b < st.next || (b === st.next && st.armOut));
    if (gone) return;
    st.queue.shift();
    L.box = b;
    if (L.dest !== b) st.missort++;
    if (L.dest < st.next || (L.dest === st.next && st.armOut && L.dest < 7)) { /* already past: whatever happens it is late */ }
    st.boxes[b].push(L);
    renderFrame();
  }

  function cur() { return world.pts[st.next]; }
  function yardsToStd(p, t) { return (p.stdT - t) * p.vy; }

  function swing() {
    if (!st.running || st.paused || st.armOut) return;
    var p = cur();
    if (!p || st.t < p.appStart - 2) { $('msg').innerHTML = 'Nothing near yet. Swinging the arm out between stations would only take it off on the first bridge.'; return; }
    st.armOut = true;
    st.armAt = yardsToStd(p, st.t);
    st.hung = st.boxes[p.i].slice();   // the pouch is tied up and hung now
    st.boxes[p.i] = [];
    st.swingFx = st.t;
    renderFrame();
    hud();
  }

  function tick(ts) {
    if (!st.running || st.paused) return;
    var dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    st.t += dt;
    var p = cur();
    if (p) {
      // the arm meets the obstruction?
      if (st.armOut && st.armAt > p.safe && !st.struck && yardsToStd(p, st.t) <= p.safe) {
        st.struck = true;
        st.flash = { t: st.t, text: 'CRACK — the arm hit ' + p.obst };
      }
      if (st.t >= p.stdT && !p.done) exchange(p);
      if (st.t >= p.endT) { st.next++; st.armOut = false; st.struck = false; st.hung = null; renderFrame(); }
    } else if (st.t >= world.endT) { finish(); return; }
    hud();
    draw();
    raf = requestAnimationFrame(tick);
  }

  function exchange(p) {
    p.done = true;
    var r = { p: p, at: st.armOut ? st.armAt : null };
    var leftInBox = st.boxes[p.i].slice(); st.boxes[p.i] = [];
    if (!st.armOut) { r.res = 'missed'; r.why = 'The arm never went out.'; }
    else if (st.armAt > p.safe) { r.res = 'struck'; r.why = 'Out ' + Math.round(st.armAt) + ' yd early: it hit ' + p.obst + '.'; }
    else if (st.armAt < LATE) { r.res = 'late'; r.why = 'Out only ' + Math.round(st.armAt) + ' yd short: not home in time.'; }
    else { r.res = 'caught'; r.why = 'Out at ' + Math.round(st.armAt) + ' yd. Pouch off, pouch in.'; }
    var hung = st.hung || [];
    r.sent = 0; r.lost = 0;
    if (r.res === 'caught') {
      hung.forEach(function (L) { if (L.dest === p.i) { st.delivered.push(L); r.sent++; } else { st.delayed.push(L); r.lost++; } });
    } else {
      hung.forEach(function (L) { st.delayed.push(L); r.lost++; });
    }
    leftInBox.forEach(function (L) { st.delayed.push(L); r.lost++; });
    r.inbound = 0;
    if (r.res === 'caught' || r.res === 'struck') { st.queue = st.queue.concat(world.pickups[p.i]); r.inbound = world.pickups[p.i].length; }
    st.results.push(r);
    st.flash = { t: st.t, text: r.res === 'caught' ? p.name.toUpperCase() + ' — THUMP, pouch in the net' : r.res === 'struck' ? p.name + ': pouch gone down the bank' : p.name + ': MISSED' };
    $('msg').innerHTML = '<b>' + esc(p.name) + '.</b> ' + esc(r.why) + (r.inbound ? ' ' + r.inbound + ' more letters tipped out of the incoming pouch.' : r.res === 'struck' ? '' : ' The pouch for the train is still hanging on the standard.');
    renderFrame();
  }

  function finish() {
    st.running = false; st.over = true;
    cancelAnimationFrame(raf);
    // the forward box goes out at the end; anything else left is late
    st.boxes[7].forEach(function (L) { if (L.dest === 7) st.delivered.push(L); else st.delayed.push(L); });
    st.boxes[7] = [];
    st.queue.forEach(function (L) { st.delayed.push(L); });
    var unsorted = st.queue.length; st.queue = [];
    // the pouches never picked up
    var stranded = 0;
    st.results.forEach(function (r) { if (r.res === 'missed' || r.res === 'late') stranded += world.pickups[r.p.i].length; });
    var total = world.hand.total;
    var got = st.delivered.length;
    $('bArm').disabled = true; $('bPause').disabled = true;
    renderFrame();
    $('msg').innerHTML = 'Into the terminus. The doors open and the bags go out onto the platform.';
    var caught = st.results.filter(function (r) { return r.res === 'caught'; }).length;
    var v = $('verdict');
    v.className = 'verdict ' + (got >= world.hand.delivered * 0.9 ? 'good' : 'warn');
    v.innerHTML = '<p><b>' + got + ' of ' + total + '</b> letters and cards went where they were going on the morning of the ' + ord(world.date + 1) + '. ' +
      caught + ' of 7 exchanges made cleanly.</p><p>' +
      (st.missort ? st.missort + ' were put in the wrong box. ' : 'Nothing went in the wrong box. ') +
      (unsorted ? unsorted + ' were still in the bags. ' : '') +
      (stranded ? stranded + ' never got on the train at all, left hanging on standards you missed. ' : '') +
      'Everything late goes back by the morning train and arrives a day after it should, which in Christmas week is the whole point lost.</p>' +
      '<p>An old hand on this same run, sorting a letter a second and never wrong about the arm, would have got <b>' + world.hand.delivered + '</b> through.</p>';
    var rows = st.results.map(function (r) {
      return '<tr><td><b>' + esc(r.p.name) + '</b></td><td class="n">' + r.p.mph + ' mph</td><td class="n">' + (r.p.safe) + '–' + LATE + ' yd</td><td class="n">' +
        (r.at == null ? '—' : Math.round(r.at) + ' yd') + '</td><td>' + esc(r.why) + '</td><td class="n">' + r.sent + '</td></tr>';
    }).join('');
    $('reveal').style.display = '';
    $('reveal').innerHTML = '<h5>The run</h5><div style="overflow-x:auto"><table class="card"><tr><th>Standard</th><th>Speed</th><th>Arm out between</th><th>You</th><th>What happened</th><th>Delivered</th></tr>' + rows +
      '<tr class="tot"><td>Forward</td><td></td><td></td><td></td><td>Put out at the end of the run</td><td class="n">' + st.delivered.filter(function (L) { return L.dest === 7; }).length + '</td></tr></table></div>' +
      '<p>The landmark was always ' + LEAD + ' seconds up the line when each approach began. To get the arm out in the safe stretch you needed to wait (landmark distance minus the obstruction distance) divided by half the speed, in seconds, after passing the landmark, and no longer than (landmark distance minus ' + LATE + ') divided by the same.</p>';
    $('bAgain').style.display = '';
    draw();
  }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

  /* ---------- the readouts ---------- */
  function clock(t) {
    var base = 22 * 3600 + 41 * 60;     // the run starts at 22:41
    var s = Math.floor(base + t * 12);  // the miles between stations are shortened; the clock runs on with them
    var h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }
  function speedNow() {
    var p = cur();
    if (!p) return 50;
    if (st.t < p.appStart) {         // running between: drift towards the speed you'll pass the standard at
      var prev = st.next > 0 ? world.pts[st.next - 1].mph : 50;
      var f = Math.min(1, (st.t - p.gapStart) / Math.max(1, p.gap));
      return prev + (p.mph - prev) * f;
    }
    return p.mph;
  }
  function hud() {
    var p = cur();
    var mph = speedNow();
    var beats = Math.round(mph + (st.running ? Math.sin(st.t * 0.7) * 0.6 : 0));
    $('hClock').textContent = clock(st.t);
    $('hBeats').textContent = beats + ' in ' + world.window + ' s';
    var since = p && st.t >= p.markT ? (st.t - p.markT).toFixed(1) + ' s' : '—';
    $('hSince').textContent = p ? (st.t >= p.markT ? since + ' past' : st.t >= p.appStart ? 'watching for ' + p.mark : 'between stations') : 'running in';
    $('hNext').textContent = p ? (st.next + 1) + '. ' + p.name : world.line.fwd;
    $('hArm').textContent = st.armOut ? 'OUT' : 'in';
    $('hArmBox').className = st.armOut ? 'alarm' : '';
  }

  /* ---------- the window ---------- */
  var PX = 3.0;   // pixels a yard
  function draw() {
    var Wd = cv.width, Ht = cv.height, me = 180;
    var g = ctx.createLinearGradient(0, 0, 0, Ht);
    g.addColorStop(0, '#05070d'); g.addColorStop(1, '#10141d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, Wd, Ht);
    var p = cur();
    var t = st.t, mph = speedNow(), vy = mph * YPS;
    // a running "odometer" in yards so poles and joints scroll at the true speed
    var travelled = travelledAt(t);
    var ground = Ht - 46;
    // far skyline
    ctx.fillStyle = '#0c1018';
    for (var x = -40; x < Wd + 40; x += 40) {
      var off = ((travelled * PX * 0.12) % 40);
      var hh = 18 + 10 * Math.sin((x + Math.floor(travelled * PX * 0.12 / 40) * 40) * 0.013);
      ctx.fillRect(x - off, ground - 40 - hh, 41, hh + 40);
    }
    // ground and ballast
    ctx.fillStyle = '#151a22'; ctx.fillRect(0, ground, Wd, Ht - ground);
    ctx.fillStyle = '#232a35'; ctx.fillRect(0, ground + 26, Wd, 4);
    // telegraph poles every 58 yards
    var first = Math.ceil((travelled - me / PX) / 58) * 58;
    ctx.strokeStyle = '#2c3442'; ctx.lineWidth = 3;
    for (var y = first; (y - travelled) * PX + me < Wd + 20; y += 58) {
      var px = me + (y - travelled) * PX;
      ctx.beginPath(); ctx.moveTo(px, ground + 4); ctx.lineTo(px, ground - 110); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px - 10, ground - 102); ctx.lineTo(px + 10, ground - 102); ctx.stroke();
    }
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(80,90,110,.5)';
    ctx.beginPath(); ctx.moveTo(0, ground - 100); ctx.lineTo(Wd, ground - 100); ctx.stroke();
    // landmark, obstruction and standard on the current approach
    var vis = world.weather.vis;
    if (p && st.running && t >= p.appStart - 1) {
      var dStd = (p.stdT - t) * p.vy;
      drawThing('mark', me + (dStd - p.markYds) * PX, ground, dStd - p.markYds, vis, p);
      if (st.struck || p.done) drawThing('obst', me + (dStd - p.safe) * PX, ground, dStd - p.safe, 400, p);   // unlit: you only know it was there afterwards
      drawThing('std', me + dStd * PX, ground, dStd, Math.min(vis, 130), p);
    }
    // weather
    if (world.weather.vis < 200) {
      var fg = ctx.createLinearGradient(me, 0, Wd, 0);
      var a = world.weather.vis < 80 ? 0.92 : world.weather.snow ? 0.7 : 0.78;
      fg.addColorStop(0, 'rgba(150,160,175,0)');
      fg.addColorStop(Math.min(0.95, (vis * PX) / (Wd - me)), 'rgba(120,128,140,' + a + ')');
      fg.addColorStop(1, 'rgba(120,128,140,' + a + ')');
      ctx.fillStyle = fg; ctx.fillRect(me, 0, Wd - me, Ht);
    }
    if (world.weather.snow) {
      ctx.fillStyle = 'rgba(235,240,248,.75)';
      for (var k = 0; k < 70; k++) {
        var sx = ((k * 97 + 13) * 7 - travelled * PX * 1.6) % Wd; if (sx < 0) sx += Wd;
        var sy = ((k * 53) % Ht + t * 40 * (0.5 + (k % 5) / 5)) % Ht;
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
    // the carriage side, the door and the arm
    ctx.fillStyle = '#3d2a1f'; ctx.fillRect(0, Ht - 18, Wd, 18);
    ctx.fillStyle = 'rgba(242,211,107,.16)'; ctx.fillRect(0, Ht - 18, Wd, 2);
    ctx.fillStyle = '#5b3f2e'; ctx.fillRect(me - 22, ground - 70, 44, Ht - ground + 70 - 18);
    ctx.fillStyle = 'rgba(242,211,107,.35)'; ctx.fillRect(me - 16, ground - 64, 32, 30);
    var armF = st.armOut ? Math.min(1, (t - (st.swingFx || t)) / 0.35) : 0;
    if (armF > 0) {
      ctx.strokeStyle = '#b9b2a6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(me + 22, ground - 52); ctx.lineTo(me + 22 + 34 * armF, ground - 58); ctx.stroke();
      if (st.hung && !(p && p.done)) { pouch(me + 22 + 34 * armF, ground - 50); }
      ctx.strokeStyle = '#8a8172'; ctx.lineWidth = 2;   // the net
      ctx.beginPath(); ctx.moveTo(me + 22, ground - 12); ctx.lineTo(me + 22 + 30 * armF, ground - 30); ctx.lineTo(me + 22 + 30 * armF, ground + 4); ctx.stroke();
    }
    // the rail joints, for counting
    var beatPhase = (travelled / (world.rail / 3)) % 1;
    ctx.fillStyle = beatPhase < 0.12 ? '#f2d36b' : 'rgba(242,211,107,.18)';
    ctx.beginPath(); ctx.arc(26, 24, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#9aa6b5'; ctx.font = '600 10px ui-monospace,Menlo,monospace'; ctx.textAlign = 'left';
    ctx.fillText('RAIL JOINTS', 40, 28);
    // flash
    if (st.flash && t - st.flash.t < 2.2) {
      ctx.fillStyle = 'rgba(11,15,22,.75)'; ctx.fillRect(0, 40, Wd, 30);
      ctx.fillStyle = '#f2d36b'; ctx.font = '600 14px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
      ctx.fillText(st.flash.text, Wd / 2, 60);
    }
    if (!st.running && !st.over) {
      ctx.fillStyle = 'rgba(233,238,243,.75)'; ctx.font = '600 13px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
      ctx.fillText('STANDING AT ' + world.line.from.toUpperCase(), Wd / 2, 60);
    }
    if (st.paused) {
      ctx.fillStyle = 'rgba(11,15,22,.6)'; ctx.fillRect(0, 0, Wd, Ht);
      ctx.fillStyle = '#e9eef3'; ctx.font = '600 16px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED', Wd / 2, Ht / 2);
    }
  }
  function travelledAt(t) {
    // integrate the speed over the timeline; it is piecewise simple so sum it up
    var y = 0, prev = 50;
    for (var i = 0; i < world.pts.length; i++) {
      var p = world.pts[i];
      if (t <= p.gapStart) break;
      var gEnd = Math.min(t, p.appStart), gl = gEnd - p.gapStart, f = gl / Math.max(1, p.gap);
      y += gl * YPS * (prev + (p.mph - prev) * f / 2);
      if (t > p.appStart) y += (Math.min(t, p.endT) - p.appStart) * p.vy;
      prev = p.mph;
    }
    if (t > world.pts[6].endT) y += (t - world.pts[6].endT) * prev * YPS;
    return y;
  }
  function drawThing(kind, x, ground, dist, vis, p) {
    if (x < -60 || x > cv.width + 60) return;
    var seen = dist < vis ? 1 : Math.max(0, 1 - (dist - vis) / 40);
    if (dist < 0) seen = 1;
    if (seen <= 0) return;
    ctx.globalAlpha = seen;
    if (kind === 'mark') {
      ctx.fillStyle = '#2a3140'; ctx.fillRect(x - 16, ground - 52, 32, 52);
      ctx.fillStyle = '#f2d36b'; ctx.fillRect(x - 10, ground - 44, 20, 10);
      ctx.fillStyle = '#ff6a4a'; ctx.beginPath(); ctx.arc(x + 20, ground - 70, 4, 0, 7); ctx.fill();
      label(p.mark, x, ground - 84);
    } else if (kind === 'obst') {
      ctx.fillStyle = '#262c37';
      ctx.fillRect(x - 6, ground - 120, 12, 120);
      ctx.fillRect(x - 40, ground - 124, 80, 10);
      label(p.obst, x, ground - 132);
    } else {
      ctx.strokeStyle = '#6b7383'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, ground); ctx.lineTo(x, ground - 74); ctx.lineTo(x - 18, ground - 74); ctx.stroke();
      if (!p.done) pouch(x - 18, ground - 66);
      ctx.fillStyle = 'rgba(242,211,107,.8)'; ctx.beginPath(); ctx.arc(x + 6, ground - 80, 3, 0, 7); ctx.fill();
      label('the standard', x, ground - 92);
    }
    ctx.globalAlpha = 1;
  }
  function pouch(x, y) {
    ctx.fillStyle = '#7a4a2a'; ctx.beginPath(); ctx.ellipse(x, y, 6, 11, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3a2416'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 6, y - 2); ctx.lineTo(x + 6, y - 2); ctx.stroke();
  }
  function label(s, x, y) {
    ctx.font = '600 10px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(233,238,243,.85)'; ctx.fillText(s.toUpperCase(), x, y);
  }

  start();
})();
