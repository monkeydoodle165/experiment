/* Drift — The Magic Lantern
   A Christmas-week lantern show in a darkened hall. Two limelight lanterns (a biunial) throw their pictures on
   the same patch of sheet; a dissolving tap fades one out as the other fades in. You load each painted slide
   upside down into whichever lantern is dark, dissolve when the lecturer asks for the next slide, keep the
   picture sharp as the brass tubes warm and creep, and turn the lime when the jet has pitted it and the light
   goes dull and yellow. Every slide is drawn by the page. The day's number picks the hall, the year, the show,
   the lecturer's pace, the lime and the way the focus creeps. */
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
    var h = s ^ 0x1a77e4b3;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x4c11d) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function pick(R, a) { return a[Math.floor(R() * a.length)]; }
  function shuffle(R, a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- the world ---------- */
  var HALLS = [
    ['the Mechanics\u2019 Institute, Keighley', 'The lecture room on the first floor, with benches for two hundred and a stove that roars at one end and does nothing at the other. The mill children have come in their Sunday clothes.', 1858, 1905],
    ['the schoolroom of St Mary\u2019s, Whitby', 'A Sunday-school treat: buns and tea first, then the lantern. The fishermen have come in at the back to stand along the wall, smelling of tar.', 1860, 1910],
    ['the Temperance Hall, Bolton', 'A long hall with a gallery, smelling of gas and wet wool. The Band of Hope has sold every ticket, and the front three rows are under ten.', 1862, 1908],
    ['the Royal Polytechnic Institution, Regent Street', 'The most famous lantern theatre in London, where the dissolving view made its name. The audience has seen everything, and expects the pictures to be perfect.', 1858, 1880],
    ['the Corn Exchange, Bury St Edmunds', 'A great glass-roofed hall, cold as a barn, with the sheet hung between two pillars. Farmers\u2019 families have driven in from twenty miles round.', 1865, 1910],
    ['a drawing room in Royal Crescent, Bath', 'A children\u2019s party: thirty small guests on cushions, their nurses on chairs behind, and the lantern hired with its operator for the evening.', 1870, 1910],
    ['the Assembly Rooms, Penzance', 'A room with a sprung floor and a chandelier tied up out of the beam. Half the audience has relations at sea.', 1860, 1905]
  ];
  var LECTURERS = [
    ['Professor Ambrose Kettle', 'reads slowly, and loves a long pause', 2.3],
    ['Mr Septimus Hale', 'rattles along and hates to wait', 3.0],
    ['the Reverend Mr Dunstan', 'reads beautifully and never looks up', 2.5],
    ['Mr Josiah Penrose', 'gives the show every winter and knows it by heart', 2.8],
    ['Miss Eliza Thorne', 'speaks clearly enough to be heard in the gallery', 2.6],
    ['Captain Hartley Moss', 'tells it as though he were there', 2.7]
  ];
  var LIMES = [
    { name: 'a hard Nottingham lime, new this evening', rate: 1 / 70, base: 1.0 },
    { name: 'a soft lime that pits quickly', rate: 1 / 38, base: 0.98 },
    { name: 'a good lime, but the oxygen bag is half empty', rate: 1 / 55, base: 0.86 },
    { name: 'a lime cut this afternoon and kept from the damp', rate: 1 / 50, base: 0.95 }
  ];

  var SHOWS = [
    { name: 'The Lighthouse Keeper\u2019s Christmas', sub: 'a tale in eight views', slides: [
      ['title', 'Title', ['Ladies and gentlemen, boys and girls, good evening, and a merry Christmas to you all.', 'Tonight\u2019s views were painted by hand, and the story is a true one, or very nearly.']],
      ['lh_day', 'The Black Rock light, by day', ['Here is the Black Rock lighthouse, eleven miles from the nearest shore.', 'Old Abel Pengelly has kept it for twenty-two years, and his son Tom keeps it with him.']],
      ['sea_day', 'The supply boat', ['Every fortnight the supply boat comes out with oil, bread and letters.', 'This Christmas she is to bring them a goose, a pudding, and news from home.']],
      ['sea_storm', 'The storm', ['But on Christmas Eve the glass falls, and the wind gets up from the south-west.', 'See how the boat labours! Every wave breaks green over her bows.']],
      ['lh_night', 'The light, by night', ['Abel and Tom light the great lamp an hour early, and keep it burning all night.', 'Out in the dark the boat\u2019s crew see it flash, and know which way to steer.']],
      ['cot_snow', 'The cottage at home', ['At home in the village the snow has come in on the wind,', 'and the women wait by the fire, watching the light flash on the horizon every half minute.']],
      ['church', 'Christmas morning', ['On Christmas morning the bells ring, and who should walk up the church path', 'but the boat\u2019s crew, every man of them safe, with Abel\u2019s letters in their pockets.']],
      ['end', 'Good night', ['And so the light kept them all. Thank you, and good night.', 'Please mind the step on your way out, and a happy new year to every one of you.']]
    ] },
    { name: 'A Voyage to the Arctic Regions', sub: 'in eight dissolving views', slides: [
      ['title', 'Title', ['Good evening. Tonight we sail north, further north than any of you will ever go, I hope.', 'Wrap up warm, for the hall is cold enough already.']],
      ['sea_day', 'Leaving harbour', ['Our good ship leaves harbour in May, with every sail set and three years\u2019 stores aboard.', 'The crew cheer, and their wives wave from the pier until she is out of sight.']],
      ['ice', 'Among the icebergs', ['By July we are among the bergs, some of them taller than the cathedral.', 'The sun never sets now; it only wheels round the sky and dips towards the ice.']],
      ['bear', 'A visitor on the floe', ['Here is a visitor. The great white bear comes to look at us, and we at him.', 'He decides we are not worth eating, and wanders off, much to the relief of the cook.']],
      ['aurora', 'The long night', ['Then the sun goes, and does not come back for four months.', 'Instead the sky is lit by the aurora, shaking like a curtain in a draught.']],
      ['sea_storm', 'The ice breaks up', ['In spring the ice breaks up with a noise like cannon, and a gale drives us south.', 'For three days nobody sleeps, and the pumps are never still.']],
      ['cot_snow', 'Home at last', ['And here, two winters later, is home: a village in the snow, and every window lit.', 'The bells will ring tonight, for the ship is in.']],
      ['end', 'Good night', ['That is the end of our voyage. Thank you for coming so far with me.', 'Good night, and a happy new year.']]
    ] },
    { name: 'Wonders of the Heavens', sub: 'astronomical views, by limelight', slides: [
      ['title', 'Title', ['Good evening. Tonight I shall show you the heavens as the great telescopes see them.', 'Every view is copied from the drawings of real astronomers.']],
      ['cot_sum', 'A village by day', ['First, a quiet village on a summer afternoon. Look at it carefully.', 'Now watch, as the sun goes down and the year turns.']],
      ['cot_snow', 'The same village by night', ['Here it is again in winter, at night. That is the magic of the dissolving view.', 'And above it, if we only look up, is the whole of the sky.']],
      ['moon', 'The Moon', ['Here is the Moon, as seen in a large telescope.', 'Those rings are craters, some sixty miles across, and the grey plains were once thought to be seas.']],
      ['saturn', 'Saturn', ['Here is the planet Saturn, nearly ten times as far from the Sun as we are,', 'with its wonderful rings, which are not solid at all, but made of countless little moons.']],
      ['comet', 'A great comet', ['And here is a great comet, such as was seen in 1858, its tail stretched halfway up the sky.', 'The tail always points away from the Sun, whichever way the comet is going.']],
      ['eclipse', 'Total eclipse of the Sun', ['Last, the grandest sight in nature: the Sun wholly hidden by the Moon,', 'and around it the pearly corona, which can be seen for only a minute or two.']],
      ['end', 'Good night', ['And now the Sun has set on our heavens. Thank you, and good night.', 'If the sky is clear as you walk home, do look up.']]
    ] },
    { name: 'London by Day and by Night', sub: 'a walk in eight views', slides: [
      ['title', 'Title', ['Good evening. Tonight we take a walk through the greatest city in the world.', 'Do keep close; it is very easy to get lost in the fog.']],
      ['bridge_day', 'The river at noon', ['Here is the river at noon, crowded with barges, steamers and wherries.', 'Beyond the bridge you can see the great dome, high above the smoke.']],
      ['bridge_night', 'The river at night', ['And here is the very same view at night, with the lamps lit along the bridge.', 'Every lamp has its own long reflection in the water.']],
      ['street', 'A street in the snow', ['Here is a street of shops on Christmas Eve, with the snow coming down.', 'The windows are full of geese, oranges and toys, and the crossing-sweeper is doing good business.']],
      ['church', 'The midnight bells', ['At midnight the bells ring out from every steeple in the city,', 'and you could hardly hear yourself speak for them.']],
      ['cot_snow', 'Out of town', ['But on Boxing Day we take the train out of town, to a village white with snow,', 'where the only sound is a robin in the hedge.']],
      ['cot_sum', 'And in summer', ['And here is that same village, come summer, when we are all a year older.', 'Which of the two do you like the better?']],
      ['end', 'Good night', ['And so our walk is over. Thank you, and good night.', 'Do keep close on the way home; the fog is coming down.']]
    ] }
  ];
  var ALL_SCENES = ['lh_day', 'lh_night', 'sea_day', 'sea_storm', 'ice', 'aurora', 'bear', 'cot_sum', 'cot_snow', 'church',
                    'moon', 'saturn', 'comet', 'eclipse', 'bridge_day', 'bridge_night', 'street'];
  var SCENE_NAME = { lh_day: 'a lighthouse by day', lh_night: 'a lighthouse by night', sea_day: 'a ship under sail', sea_storm: 'a ship in a storm',
    ice: 'icebergs', aurora: 'the aurora', bear: 'a white bear', cot_sum: 'a cottage in summer', cot_snow: 'a cottage in snow', church: 'a church at night',
    moon: 'the Moon', saturn: 'Saturn', comet: 'a comet', eclipse: 'an eclipse', bridge_day: 'a bridge by day', bridge_night: 'a bridge by night',
    street: 'a street in snow', title: 'the title', end: 'Good night' };

  var day = null, offset = 0;

  function buildDay(off) {
    var d = dateFor(off);
    var R = rng(seedFor(d));
    var hall = HALLS[int(R, 0, HALLS.length - 1)];
    var show = pick(R, SHOWS);
    var lec = pick(R, LECTURERS);
    var lime = pick(R, LIMES);
    day = {
      date: d, seed: seedFor(d), hall: hall, year: int(R, hall[2], hall[3]), show: show, lec: lec, lime: lime,
      pace: lec[2] * (0.92 + R() * 0.16),
      creep: [(R() < 0.5 ? -1 : 1) * (0.035 + R() * 0.04), (R() < 0.5 ? -1 : 1) * (0.035 + R() * 0.04)],
      reg: [[(R() - 0.5) * 6, (R() - 0.5) * 6], [(R() - 0.5) * 6, (R() - 0.5) * 6]]
    };
  }

  /* ---------- painting the slides ---------- */
  var SZ = 300, cache = {}, TAU = Math.PI * 2;
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }

  function sky(g, c1, c2, h) { var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, SZ, h); }
  function stars(g, R, n, h) { for (var i = 0; i < n; i++) { var s = 0.7 + R() * 1.4; g.fillStyle = 'rgba(255,252,230,' + (0.35 + R() * 0.65) + ')'; g.fillRect(R() * SZ, R() * h, s, s); } }
  function glow(g, x, y, r, col) { var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  function moonDisc(g, x, y, r) { glow(g, x, y, r * 3, 'rgba(255,250,215,.25)'); g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function sea(g, y, c1, c2, R, amp, n) {
    var gr = g.createLinearGradient(0, y, 0, SZ); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fillRect(0, y, SZ, SZ - y);
    g.lineWidth = 1.2;
    for (var j = 0; j < n; j++) {
      var yy = y + 4 + (j / n) * (SZ - y), a = amp * (0.3 + j / n);
      g.strokeStyle = 'rgba(255,255,255,' + (0.08 + R() * 0.18) + ')';
      g.beginPath();
      var ph = R() * 6;
      for (var x = 0; x <= SZ; x += 6) { var v = yy + Math.sin(x * 0.06 + ph) * a; if (x === 0) g.moveTo(x, v); else g.lineTo(x, v); }
      g.stroke();
    }
  }
  function hills(g, y, col, R, amp) {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, SZ);
    var p1 = R() * 6, p2 = R() * 6;
    for (var x = 0; x <= SZ; x += 5) g.lineTo(x, y - Math.sin(x * 0.012 + p1) * amp - Math.sin(x * 0.031 + p2) * amp * 0.4);
    g.lineTo(SZ, SZ); g.closePath(); g.fill();
  }
  function snowfall(g, R, n) { for (var i = 0; i < n; i++) { var r = 0.6 + R() * 1.6; g.fillStyle = 'rgba(255,255,255,' + (0.5 + R() * 0.5) + ')'; g.beginPath(); g.arc(R() * SZ, R() * SZ, r, 0, TAU); g.fill(); } }

  function ship(g, x, y, s, tilt, night) {
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
    g.fillStyle = night ? '#1b130c' : '#4a2c16';
    g.beginPath(); g.moveTo(-62, -4); g.lineTo(64, -6); g.lineTo(50, 14); g.lineTo(-52, 14); g.closePath(); g.fill();
    g.fillStyle = night ? '#3a2a18' : '#c9a24a'; g.fillRect(-56, -2, 110, 3);
    g.strokeStyle = night ? '#100b06' : '#2b1a0c'; g.lineWidth = 2.2;
    var masts = [[-28, 74], [8, 92], [40, 64]];
    masts.forEach(function (m) { g.beginPath(); g.moveTo(m[0], -4); g.lineTo(m[0], -4 - m[1]); g.stroke(); });
    g.beginPath(); g.moveTo(62, -6); g.lineTo(96, -24); g.stroke();
    var sail = night ? '#6d7a8c' : '#f3ead2';
    masts.forEach(function (m) {
      for (var k = 0; k < 3; k++) {
        var w = 30 - k * 7, top = -4 - m[1] * (0.32 + k * 0.24) - m[1] * 0.2, bot = top + m[1] * 0.2;
        g.fillStyle = sail; g.beginPath();
        g.moveTo(m[0] - w / 2, top); g.lineTo(m[0] + w / 2, top);
        g.quadraticCurveTo(m[0] + w / 2 + 4, (top + bot) / 2, m[0] + w / 2 + 2, bot);
        g.lineTo(m[0] - w / 2 - 2, bot); g.quadraticCurveTo(m[0] - w / 2 + 2, (top + bot) / 2, m[0] - w / 2, top);
        g.fill();
      }
    });
    g.fillStyle = sail; g.beginPath(); g.moveTo(44, -60); g.lineTo(94, -23); g.lineTo(46, -12); g.closePath(); g.fill();
    g.fillStyle = '#b8222a'; g.fillRect(8, -100, 12, 6);
    if (night) { glow(g, 54, -14, 14, 'rgba(255,200,90,.9)'); }
    g.restore();
  }
  function lighthouse(g, x, y, s, night) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = night ? '#141a22' : '#4f4a44';
    g.beginPath(); g.moveTo(-60, 10); g.quadraticCurveTo(-40, -22, 0, -18); g.quadraticCurveTo(44, -24, 66, 10); g.closePath(); g.fill();
    for (var i = 0; i < 6; i++) {
      var y0 = -18 - i * 22, y1 = y0 - 22, w0 = 22 - i * 1.8, w1 = 22 - (i + 1) * 1.8;
      g.fillStyle = i % 2 ? (night ? '#5a2026' : '#c3282f') : (night ? '#8a8f99' : '#f4efe4');
      g.beginPath(); g.moveTo(-w0, y0); g.lineTo(w0, y0); g.lineTo(w1, y1); g.lineTo(-w1, y1); g.closePath(); g.fill();
    }
    var top = -18 - 6 * 22;
    g.fillStyle = '#222'; g.fillRect(-16, top - 4, 32, 4);
    g.fillStyle = night ? '#ffe9a0' : '#9fb7c4'; g.fillRect(-10, top - 20, 20, 16);
    g.fillStyle = '#222'; g.beginPath(); g.moveTo(-12, top - 20); g.lineTo(0, top - 32); g.lineTo(12, top - 20); g.closePath(); g.fill();
    if (night) {
      glow(g, 0, top - 12, 46, 'rgba(255,236,160,.95)');
      g.fillStyle = 'rgba(255,240,190,.22)';
      g.beginPath(); g.moveTo(0, top - 12); g.lineTo(-260, top - 60); g.lineTo(-260, top + 30); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,240,190,.10)';
      g.beginPath(); g.moveTo(0, top - 12); g.lineTo(220, top - 40); g.lineTo(220, top + 4); g.closePath(); g.fill();
    }
    g.restore();
  }
  function cottage(g, x, y, s, snow, lit) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = lit ? '#3c4660' : '#efe2c0'; g.fillRect(-50, -40, 100, 40);
    g.fillStyle = snow ? '#f4f7ff' : '#9a6a2e';
    g.beginPath(); g.moveTo(-60, -38); g.lineTo(-30, -78); g.lineTo(32, -78); g.lineTo(62, -38); g.closePath(); g.fill();
    g.fillStyle = lit ? '#2a2f40' : '#7a5a44'; g.fillRect(22, -96, 12, 22);
    if (snow) { g.fillStyle = '#f4f7ff'; g.fillRect(20, -98, 16, 4); }
    g.fillStyle = 'rgba(200,200,210,.35)';
    g.beginPath(); g.arc(30, -106, 6, 0, TAU); g.arc(36, -118, 8, 0, TAU); g.arc(44, -132, 10, 0, TAU); g.fill();
    g.fillStyle = lit ? '#2a1a0e' : '#5e3b1e'; g.fillRect(-8, -26, 16, 26);
    [[-34, -28], [22, -28]].forEach(function (w) {
      g.fillStyle = lit ? '#ffcf5a' : '#3a4a5a'; g.fillRect(w[0], w[1], 14, 12);
      if (lit) glow(g, w[0] + 7, w[1] + 6, 26, 'rgba(255,190,80,.45)');
      g.strokeStyle = lit ? '#6a4a1a' : '#e8dcc0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(w[0] + 7, w[1]); g.lineTo(w[0] + 7, w[1] + 12); g.moveTo(w[0], w[1] + 6); g.lineTo(w[0] + 14, w[1] + 6); g.stroke();
    });
    g.restore();
  }
  function tree(g, x, y, s, bare, snow, R) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = bare ? '#1a1612' : '#4a3320'; g.lineCap = 'round';
    function br(len, ang, w, d) {
      if (d === 0) return;
      g.lineWidth = w; g.beginPath(); g.moveTo(0, 0);
      var ex = Math.sin(ang) * len, ey = -Math.cos(ang) * len; g.lineTo(ex, ey); g.stroke();
      if (snow && d < 4) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = w * 0.45; g.beginPath(); g.moveTo(0, -1); g.lineTo(ex, ey - 1); g.stroke(); g.strokeStyle = '#1a1612'; }
      g.save(); g.translate(ex, ey);
      br(len * 0.72, ang - 0.45 - R() * 0.2, w * 0.68, d - 1);
      br(len * 0.7, ang + 0.4 + R() * 0.2, w * 0.68, d - 1);
      g.restore();
    }
    if (bare) br(44, 0, 6, 6);
    else {
      g.fillStyle = '#4a3320'; g.fillRect(-4, -46, 8, 46);
      [['#2f6b2a', 0, -70, 30], ['#3f8a35', -18, -58, 22], ['#3f8a35', 18, -60, 22], ['#56a443', -6, -82, 18]].forEach(function (b) {
        g.fillStyle = b[0]; g.beginPath(); g.arc(b[1], b[2], b[3], 0, TAU); g.fill();
      });
    }
    g.restore();
  }
  function church(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = '#2b3146'; g.fillRect(-70, -50, 100, 50);
    g.fillStyle = '#eef2ff'; g.beginPath(); g.moveTo(-76, -48); g.lineTo(-20, -82); g.lineTo(36, -48); g.closePath(); g.fill();
    g.fillStyle = '#262b3e'; g.fillRect(30, -110, 36, 110);
    g.fillStyle = '#222738'; g.beginPath(); g.moveTo(26, -110); g.lineTo(48, -180); g.lineTo(70, -110); g.closePath(); g.fill();
    g.fillStyle = '#eef2ff'; g.beginPath(); g.moveTo(26, -110); g.lineTo(33, -132); g.lineTo(48, -128); g.lineTo(63, -132); g.lineTo(70, -110); g.closePath(); g.fill();
    function win(wx, wy, w, h) {
      g.fillStyle = '#ffc45a'; g.beginPath(); g.moveTo(wx, wy + h); g.lineTo(wx, wy + w / 2); g.arc(wx + w / 2, wy + w / 2, w / 2, Math.PI, 0); g.lineTo(wx + w, wy + h); g.closePath(); g.fill();
      glow(g, wx + w / 2, wy + h / 2, 22, 'rgba(255,180,70,.4)');
    }
    win(-58, -40, 10, 24); win(-38, -40, 10, 24); win(-18, -40, 10, 24); win(43, -90, 10, 22);
    g.fillStyle = '#3a1e10'; g.beginPath(); g.moveTo(40, 0); g.lineTo(40, -22); g.arc(48, -22, 8, Math.PI, 0); g.lineTo(56, 0); g.closePath(); g.fill();
    g.restore();
  }
  function iceberg(g, x, y, s, light, dark, R) {
    g.save(); g.translate(x, y); g.scale(s, s);
    var pts = [[-60, 0], [-48, -30], [-30, -38], [-20, -70], [-4, -60], [10, -96], [24, -64], [40, -50], [52, -22], [66, 0]];
    g.fillStyle = light; g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.fill();
    g.fillStyle = dark; g.beginPath(); g.moveTo(10, -96); g.lineTo(24, -64); g.lineTo(40, -50); g.lineTo(52, -22); g.lineTo(66, 0); g.lineTo(14, 0); g.closePath(); g.fill();
    g.globalAlpha = 0.35; g.scale(1, -0.45); g.fillStyle = light; g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.fill();
    g.restore();
  }
  function bridge(g, y, night) {
    g.fillStyle = night ? '#1d2330' : '#8c8070'; g.fillRect(0, y - 26, SZ, 30);
    g.fillStyle = night ? '#141821' : '#6c6254'; g.fillRect(0, y - 32, SZ, 7);
    var water = night ? '#0a0f1c' : '#6f8ea0';
    for (var i = 0; i < 5; i++) {
      var cx = 30 + i * 60; g.fillStyle = water; g.beginPath(); g.ellipse(cx, y + 4, 24, 22, 0, Math.PI, 0); g.fill();
    }
    if (night) {
      for (var j = 0; j < 9; j++) {
        var lx = 8 + j * 36;
        g.fillStyle = '#111'; g.fillRect(lx - 1, y - 46, 2, 14);
        glow(g, lx, y - 48, 12, 'rgba(255,210,120,.95)');
        var gr = g.createLinearGradient(0, y + 6, 0, SZ); gr.addColorStop(0, 'rgba(255,200,110,.5)'); gr.addColorStop(1, 'rgba(255,200,110,0)');
        g.fillStyle = gr; g.fillRect(lx - 2, y + 6, 4, SZ - y);
      }
    }
  }
  function dome(g, x, y, s, col) {
    g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col;
    g.fillRect(-60, -20, 120, 20); g.fillRect(-30, -50, 60, 30);
    g.beginPath(); g.arc(0, -50, 30, Math.PI, 0); g.fill(); g.fillRect(-4, -96, 8, 18);
    g.beginPath(); g.arc(0, -98, 4, 0, TAU); g.fill();
    g.fillRect(-54, -54, 12, 34); g.fillRect(42, -54, 12, 34);
    g.restore();
  }
  function bear(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = '#f2ecd8';
    g.beginPath(); g.ellipse(0, -22, 40, 20, 0, 0, TAU); g.fill();
    [[-28, -6], [-14, -4], [16, -4], [30, -6]].forEach(function (l) { g.fillRect(l[0] - 5, -14, 10, 14 + (l[1] + 6)); });
    g.beginPath(); g.ellipse(46, -30, 16, 10, -0.3, 0, TAU); g.fill();
    g.beginPath(); g.arc(40, -40, 4, 0, TAU); g.fill();
    g.fillStyle = '#d9d0b6'; g.beginPath(); g.ellipse(4, -14, 34, 8, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(60, -32, 2.4, 0, TAU); g.fill(); g.beginPath(); g.arc(48, -33, 1.6, 0, TAU); g.fill();
    g.restore();
  }
  function wrapText(g, text, x, y, maxW, lh) {
    var words = text.split(' '), line = '', lines = [];
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    lines.push(line);
    var y0 = y - (lines.length - 1) * lh / 2;
    lines.forEach(function (l, i) { g.fillText(l, x, y0 + i * lh); });
  }
  function border(g) {
    g.strokeStyle = '#d9b25a'; g.lineWidth = 3; g.beginPath(); g.arc(150, 150, 132, 0, TAU); g.stroke();
    g.lineWidth = 1; g.beginPath(); g.arc(150, 150, 124, 0, TAU); g.stroke();
    for (var i = 0; i < 24; i++) { var a = i / 24 * Math.PI * 2; g.fillStyle = '#d9b25a'; g.beginPath(); g.arc(150 + Math.cos(a) * 128, 150 + Math.sin(a) * 128, 2.2, 0, TAU); g.fill(); }
  }

  var SCENES = {
    title: function (g) {
      var gr = g.createRadialGradient(150, 150, 10, 150, 150, 170); gr.addColorStop(0, '#6a1820'); gr.addColorStop(1, '#1c0608');
      g.fillStyle = gr; g.fillRect(0, 0, SZ, SZ); border(g);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#e9cf8a'; g.font = '600 11px Georgia, serif'; g.fillText('D I S S O L V I N G   V I E W S', 150, 82);
      g.fillStyle = '#fff1cf'; g.font = 'italic 600 25px Georgia, serif'; wrapText(g, day.show.name, 150, 146, 200, 30);
      g.fillStyle = '#e9cf8a'; g.font = 'italic 12px Georgia, serif'; g.fillText(day.show.sub, 150, 206);
      g.font = '11px Georgia, serif'; g.fillText('\u2726  ' + day.year + '  \u2726', 150, 226);
    },
    end: function (g) {
      var gr = g.createRadialGradient(150, 150, 10, 150, 150, 170); gr.addColorStop(0, '#16305a'); gr.addColorStop(1, '#050b18');
      g.fillStyle = gr; g.fillRect(0, 0, SZ, SZ); border(g);
      var R = rng(77); stars(g, R, 40, SZ);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff1cf'; g.font = 'italic 600 38px Georgia, serif'; g.fillText('Good Night', 150, 138);
      g.fillStyle = '#e9cf8a'; g.font = 'italic 13px Georgia, serif'; g.fillText('and a Happy New Year', 150, 178);
    },
    lh_day: function (g, R) {
      sky(g, '#5c9ad6', '#cfe6f2', 200); glow(g, 230, 60, 40, 'rgba(255,255,230,.8)');
      g.fillStyle = 'rgba(255,255,255,.8)'; [[60, 60, 18], [80, 54, 22], [104, 62, 16], [200, 100, 14], [220, 96, 18]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], c[2], 0, TAU); g.fill(); });
      sea(g, 200, '#2f6f8f', '#173a52', R, 2, 10);
      lighthouse(g, 170, 220, 0.9, false);
      g.strokeStyle = '#333'; g.lineWidth = 1.4; [[90, 110], [110, 124], [250, 140]].forEach(function (b) { g.beginPath(); g.moveTo(b[0] - 6, b[1]); g.quadraticCurveTo(b[0] - 3, b[1] - 4, b[0], b[1]); g.quadraticCurveTo(b[0] + 3, b[1] - 4, b[0] + 6, b[1]); g.stroke(); });
    },
    lh_night: function (g, R) {
      sky(g, '#050a1c', '#1a2a48', 200); stars(g, R, 70, 190);
      sea(g, 200, '#0d1a2c', '#03070e', R, 2.4, 10);
      lighthouse(g, 170, 220, 0.9, true);
    },
    sea_day: function (g, R) {
      sky(g, '#6aa6dc', '#e9f1f0', 190);
      g.fillStyle = 'rgba(255,255,255,.85)'; [[50, 70, 20], [76, 62, 26], [104, 72, 18], [210, 50, 16], [232, 44, 22]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], c[2], 0, TAU); g.fill(); });
      sea(g, 190, '#3d86a8', '#15405e', R, 2, 12);
      ship(g, 150, 206, 1.1, -0.02, false);
    },
    sea_storm: function (g, R) {
      sky(g, '#0c0f18', '#3a4150', SZ);
      g.strokeStyle = '#f6f2ff'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(220, 20); g.lineTo(206, 66); g.lineTo(218, 66); g.lineTo(196, 124); g.stroke();
      glow(g, 210, 60, 70, 'rgba(200,210,255,.25)');
      ship(g, 140, 200, 1.0, -0.26, true);
      g.fillStyle = '#1c2a36';
      g.beginPath(); g.moveTo(0, SZ);
      for (var x = 0; x <= SZ; x += 4) g.lineTo(x, 200 + Math.sin(x * 0.03) * 22 + Math.sin(x * 0.09 + 1) * 8);
      g.lineTo(SZ, SZ); g.closePath(); g.fill();
      g.fillStyle = 'rgba(235,240,245,.75)';
      for (var i = 0; i < 40; i++) { var px = R() * SZ, py = 190 + R() * 30; g.beginPath(); g.arc(px, py + Math.sin(px * 0.03) * 22, 1 + R() * 3, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(180,190,210,.25)'; g.lineWidth = 1;
      for (var j = 0; j < 60; j++) { var rx = R() * SZ, ry = R() * SZ; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 8, ry + 18); g.stroke(); }
    },
    ice: function (g, R) {
      sky(g, '#f2c79a', '#b9d6e6', 190); glow(g, 70, 176, 50, 'rgba(255,220,160,.9)');
      sea(g, 190, '#4b7f9a', '#1c3e52', R, 1.6, 10);
      iceberg(g, 70, 200, 1.0, '#f3f8ff', '#a9c4dc', R); iceberg(g, 240, 196, 0.7, '#eaf2ff', '#9cb8d2', R);
      ship(g, 170, 206, 0.45, 0, false);
    },
    aurora: function (g, R) {
      sky(g, '#020611', '#0c1a2e', 200); stars(g, R, 80, 190);
      g.save(); g.globalCompositeOperation = 'lighter';
      [['rgba(90,255,160,', 70], ['rgba(120,255,200,', 96], ['rgba(255,110,170,', 54]].forEach(function (b, k) {
        for (var w = 0; w < 14; w++) {
          g.strokeStyle = b[0] + (0.06 - w * 0.003) + ')'; g.lineWidth = 6 + w * 3; g.beginPath();
          for (var x = -10; x <= SZ + 10; x += 8) { var yy = b[1] + Math.sin(x * 0.02 + k * 2) * 20 + Math.sin(x * 0.05 + k) * 8; if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy); }
          g.stroke();
        }
      });
      g.restore();
      sea(g, 205, '#0a1424', '#02050a', R, 1.2, 8);
      iceberg(g, 230, 210, 0.8, '#3d5a78', '#24384e', R);
      ship(g, 110, 214, 0.5, 0, true);
    },
    bear: function (g, R) {
      sky(g, '#8fb8d6', '#e2e8ec', 180);
      g.fillStyle = '#e8f0f6'; g.beginPath(); g.moveTo(0, 186); g.lineTo(80, 170); g.lineTo(200, 176); g.lineTo(SZ, 166); g.lineTo(SZ, SZ); g.lineTo(0, SZ); g.closePath(); g.fill();
      g.fillStyle = '#b8cfe0'; g.fillRect(0, 230, SZ, 70);
      sea(g, 246, '#36667f', '#16364a', R, 1.2, 6);
      iceberg(g, 250, 168, 0.6, '#f4f9ff', '#bcd2e4', R);
      bear(g, 130, 214, 1.15);
    },
    cot_sum: function (g, R) {
      sky(g, '#6db0e6', '#eaf4f0', 200); glow(g, 230, 60, 36, 'rgba(255,255,220,.95)');
      hills(g, 180, '#7cb85a', R, 14); hills(g, 214, '#5a9a3e', R, 8);
      g.fillStyle = '#d8c48e'; g.beginPath(); g.moveTo(140, 300); g.quadraticCurveTo(150, 250, 150, 226); g.lineTo(158, 226); g.quadraticCurveTo(170, 260, 190, 300); g.closePath(); g.fill();
      cottage(g, 150, 228, 1.0, false, false);
      tree(g, 64, 236, 1.1, false, false, R);
      g.fillStyle = '#e44'; for (var i = 0; i < 18; i++) { g.beginPath(); g.arc(R() * SZ, 240 + R() * 60, 1.6, 0, TAU); g.fill(); }
    },
    cot_snow: function (g, R) {
      sky(g, '#07102a', '#2c3a64', 200); stars(g, R, 50, 160); moonDisc(g, 230, 60, 16);
      hills(g, 180, '#cfd8ec', R, 14); hills(g, 214, '#e6ecf8', R, 8);
      cottage(g, 150, 228, 1.0, true, true);
      tree(g, 64, 236, 1.1, true, true, R);
      snowfall(g, R, 110);
    },
    church: function (g, R) {
      sky(g, '#070c22', '#25335a', 220); stars(g, R, 60, 160); moonDisc(g, 60, 54, 12);
      hills(g, 236, '#dfe6f4', R, 6);
      church(g, 150, 244, 1.0);
      g.fillStyle = '#1a1c26'; [[90, 268], [104, 270], [200, 266]].forEach(function (p) { g.beginPath(); g.ellipse(p[0], p[1] - 12, 4, 12, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(p[0], p[1] - 27, 4, 0, TAU); g.fill(); });
      snowfall(g, R, 60);
    },
    moon: function (g, R) {
      g.fillStyle = '#000'; g.fillRect(0, 0, SZ, SZ); stars(g, R, 30, SZ);
      var gr = g.createRadialGradient(130, 130, 10, 150, 150, 110); gr.addColorStop(0, '#f1ecdc'); gr.addColorStop(1, '#8e887a');
      g.fillStyle = gr; g.beginPath(); g.arc(150, 150, 104, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.arc(150, 150, 104, 0, TAU); g.clip();
      g.fillStyle = 'rgba(80,78,72,.45)'; [[120, 110, 30], [170, 130, 24], [110, 170, 22], [190, 180, 18]].forEach(function (m) { g.beginPath(); g.ellipse(m[0], m[1], m[2] * 1.3, m[2], 0.4, 0, TAU); g.fill(); });
      for (var i = 0; i < 34; i++) {
        var a = R() * 6.28, d = Math.sqrt(R()) * 96, x = 150 + Math.cos(a) * d, y = 150 + Math.sin(a) * d, r = 2 + R() * 9;
        g.fillStyle = 'rgba(60,58,52,.5)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(255,252,240,.55)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 2.4, 5.6); g.stroke();
      }
      var sh = g.createLinearGradient(180, 0, 260, 0); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.95)');
      g.fillStyle = sh; g.fillRect(170, 40, 100, 220);
      g.restore();
    },
    saturn: function (g, R) {
      g.fillStyle = '#000'; g.fillRect(0, 0, SZ, SZ); stars(g, R, 90, SZ);
      g.strokeStyle = 'rgba(230,210,160,.9)';
      function ring(from, to) { [[112, 30, 7], [98, 26, 5], [86, 22, 3]].forEach(function (r) { g.lineWidth = r[2]; g.beginPath(); g.ellipse(150, 150, r[0], r[1], -0.3, from, to); g.stroke(); }); }
      ring(Math.PI, Math.PI * 2);
      var gr = g.createRadialGradient(136, 136, 6, 150, 150, 60); gr.addColorStop(0, '#f6e2a8'); gr.addColorStop(1, '#a07a3a');
      g.fillStyle = gr; g.beginPath(); g.arc(150, 150, 54, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.arc(150, 150, 54, 0, TAU); g.clip(); g.translate(150, 150); g.rotate(-0.3);
      g.fillStyle = 'rgba(140,100,50,.35)'; [-30, -12, 8, 26].forEach(function (y) { g.fillRect(-60, y, 120, 6); });
      g.restore();
      ring(0, Math.PI);
    },
    comet: function (g, R) {
      sky(g, '#020512', '#172848', SZ); stars(g, R, 90, 220);
      g.save(); g.translate(200, 190); g.rotate(-2.3);
      var gr = g.createLinearGradient(0, 0, 190, 0); gr.addColorStop(0, 'rgba(255,250,220,.9)'); gr.addColorStop(1, 'rgba(255,250,220,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(90, -30, 190, -46); g.lineTo(190, 30); g.quadraticCurveTo(90, 14, 0, 3); g.closePath(); g.fill();
      g.restore();
      glow(g, 200, 190, 12, 'rgba(255,255,240,1)');
      hills(g, 250, '#06080e', R, 12);
      g.fillStyle = '#ffcf5a'; g.fillRect(70, 252, 4, 4); g.fillRect(84, 254, 4, 4);
    },
    eclipse: function (g, R) {
      g.fillStyle = '#000'; g.fillRect(0, 0, SZ, SZ); stars(g, R, 20, SZ);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 40; i++) { var a = R() * 6.28, l = 60 + R() * 70; g.strokeStyle = 'rgba(220,230,255,' + (0.05 + R() * 0.12) + ')'; g.lineWidth = 2 + R() * 6; g.beginPath(); g.moveTo(150 + Math.cos(a) * 48, 150 + Math.sin(a) * 48); g.lineTo(150 + Math.cos(a) * l, 150 + Math.sin(a) * l); g.stroke(); }
      glow(g, 150, 150, 110, 'rgba(230,236,255,.6)');
      g.restore();
      g.fillStyle = '#000'; g.beginPath(); g.arc(150, 150, 48, 0, TAU); g.fill();
      g.fillStyle = '#ff5a6a'; g.beginPath(); g.arc(112, 128, 4, 0, TAU); g.fill(); g.beginPath(); g.arc(186, 176, 3, 0, TAU); g.fill();
    },
    bridge_day: function (g, R) {
      sky(g, '#b7c4c8', '#e6dcc4', 190);
      dome(g, 220, 160, 0.9, '#8a8f94'); dome(g, 60, 168, 0.4, '#9aa0a4');
      g.fillStyle = 'rgba(200,190,170,.6)'; g.fillRect(0, 150, SZ, 20);
      sea(g, 190, '#6f8ea0', '#3a5566', R, 1.2, 10);
      bridge(g, 196, false);
      ship(g, 80, 250, 0.35, 0, false);
      g.fillStyle = '#3a2a1a'; g.fillRect(190, 252, 50, 8); g.fillStyle = '#222'; g.fillRect(220, 228, 6, 24);
      g.fillStyle = 'rgba(120,120,120,.6)'; g.beginPath(); g.arc(224, 222, 7, 0, TAU); g.arc(232, 210, 9, 0, TAU); g.fill();
    },
    bridge_night: function (g, R) {
      sky(g, '#050816', '#1f2638', 190); stars(g, R, 30, 120); moonDisc(g, 70, 50, 12);
      dome(g, 220, 160, 0.9, '#141820'); dome(g, 60, 168, 0.4, '#141820');
      sea(g, 190, '#0b1424', '#03070e', R, 1.2, 10);
      bridge(g, 196, true);
      g.fillStyle = 'rgba(160,170,190,.08)'; g.fillRect(0, 140, SZ, 60);
    },
    street: function (g, R) {
      sky(g, '#0a0f22', '#2a3150', 120);
      var x = 0, cols = ['#3a2c2a', '#2e3040', '#40302a', '#2c3434'];
      for (var i = 0; i < 5; i++) {
        var w = 60, h = 130 + (i % 2) * 20;
        g.fillStyle = cols[i % 4]; g.fillRect(x, 230 - h, w, h);
        g.fillStyle = '#eef2ff'; g.fillRect(x - 2, 230 - h - 4, w + 4, 6);
        g.fillStyle = '#ffd27a'; g.fillRect(x + 8, 180, w - 16, 40); glow(g, x + w / 2, 200, 40, 'rgba(255,200,100,.35)');
        g.fillStyle = '#6a3a1a'; for (var k = 0; k < 3; k++) { g.beginPath(); g.arc(x + 16 + k * 14, 212, 4, 0, TAU); g.fill(); }
        g.fillStyle = '#ff9a2a'; for (var m = 0; m < 4; m++) { g.beginPath(); g.arc(x + 14 + m * 10, 198, 3, 0, TAU); g.fill(); }
        g.fillStyle = '#ffeab0'; g.fillRect(x + 12, 230 - h + 20, 12, 16); g.fillRect(x + 36, 230 - h + 20, 12, 16);
        x += w;
      }
      g.fillStyle = '#e8eef8'; g.fillRect(0, 230, SZ, 70);
      g.fillStyle = 'rgba(150,160,190,.5)'; g.fillRect(0, 254, SZ, 3);
      [40, 160, 270].forEach(function (lx) { g.fillStyle = '#111'; g.fillRect(lx - 2, 170, 4, 74); g.fillRect(lx - 6, 162, 12, 10); glow(g, lx, 166, 26, 'rgba(255,220,140,.9)'); });
      g.fillStyle = '#16161c'; [[100, 262], [116, 264], [210, 258]].forEach(function (p) { g.beginPath(); g.ellipse(p[0], p[1] - 13, 5, 13, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(p[0], p[1] - 30, 4.5, 0, TAU); g.fill(); });
      snowfall(g, R, 120);
    }
  };

  function slideCanvas(id) {
    if (cache[id]) return cache[id];
    var c = mk(SZ), g = c.getContext('2d');
    var R = rng(day.seed ^ (id.length * 7919 + id.charCodeAt(0) * 131 + id.charCodeAt(id.length - 1)));
    g.save(); SCENES[id](g, R); g.restore();
    // the painted look: warm varnish, a darkened edge, and the black paper mask
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(255,244,226)'; g.fillRect(0, 0, SZ, SZ);
    g.globalCompositeOperation = 'source-over';
    var v = g.createRadialGradient(150, 150, 90, 150, 150, 150); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = v; g.fillRect(0, 0, SZ, SZ);
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath(); g.arc(150, 150, 146, 0, TAU); g.fill();
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#000'; g.fillRect(0, 0, SZ, SZ);
    g.globalCompositeOperation = 'source-over';
    cache[id] = c;
    return c;
  }

  /* ---------- the show ---------- */
  var DISS_T = 1.7;          // seconds for a full swing of the tap, held all the way
  var S = null;               // the running show
  var cv = $('sheet'), ctx = cv.getContext('2d');
  var W = 640, H = 420, PX = 320, PY = 166, PR = 146;
  var tmp = [mk(SZ), mk(SZ)], small = mk(SZ);
  var hasFilter = typeof ctx.filter === 'string';
  var keys = { d: false, fin: false, fout: false };
  var audience = [];

  function makeAudience() {
    var R = rng(day.seed ^ 0x77), a = [];
    for (var row = 0; row < 2; row++) {
      var n = row ? 9 : 11;
      for (var i = 0; i < n; i++) a.push({ x: (i + 0.5 + (R() - 0.5) * 0.5) * W / n, y: row ? 418 : 380, s: (row ? 1.25 : 0.95) * (0.8 + R() * 0.4), ph: R() * 6, child: R() < 0.55, turn: 0 });
    }
    audience = a.sort(function (p, q) { return p.y - q.y; });
  }

  function lineDur(text) { return text.split(/\s+/).length / day.pace + 0.9; }

  function newLantern(slide, inv) { return { slide: slide, inv: inv, focus: 0, pit: 0, flick: 0, heat: 0, judged: false }; }

  function reset() {
    var sl = day.show.slides;
    S = {
      state: 'ready', t: 0, cap: 0, mix: 0, rest: 0, dissStart: null, pendingCue: null,
      lan: [newLantern(sl[0][0], true), newLantern(null, false)],
      si: 0, li: 0, lineT: 0, waiting: false, cueT: 0,
      cues: [], faults: [], mood: 0.65, laugh: 0, murmur: '', murmurT: 0,
      qSum: 0, qT: 0, sel: -1, tray: []
    };
    S.lan[0].judged = true;
    refreshTray();
  }

  function refreshTray() {
    var sl = day.show.slides, R = rng(day.seed ^ (S.si * 977 + 13));
    var need = S.si + 1 < sl.length ? sl[S.si + 1][0] : null;
    var used = sl.map(function (s) { return s[0]; });
    var others = ALL_SCENES.filter(function (id) { return used.indexOf(id) < 0; });
    var later = sl.slice(S.si + 2).map(function (s) { return s[0]; }).filter(function (id) { return id !== need; });
    var ids = [];
    if (need) ids.push(need);
    if (later.length) ids.push(pick(R, later));
    while (ids.length < 3) { var o = pick(R, others.length ? others : ALL_SCENES); if (ids.indexOf(o) < 0) ids.push(o); }
    S.tray = shuffle(R, ids).map(function (id) { return { id: id, inv: R() < 0.5 }; });
    S.sel = -1;
    drawTray();
  }

  function slideNo(id) {
    var sl = day.show.slides;
    for (var i = 0; i < sl.length; i++) if (sl[i][0] === id) return 'No. ' + (i + 1);
    return 'not this set';
  }

  function drawTray() {
    var box = $('tray'); box.innerHTML = '';
    S.tray.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'card' + (c.inv ? ' inv' : '') + (i === S.sel ? ' sel' : '');
      var t = mk(84); t.getContext('2d').drawImage(slideCanvas(c.id), 0, 0, 84, 84);
      b.appendChild(t);
      var lab = document.createElement('span'); lab.textContent = (i + 1) + ' \u00b7 ' + (c.inv ? 'upside down' : 'right way up');
      b.appendChild(lab);
      b.setAttribute('aria-label', 'Slide ' + (i + 1) + ', ' + SCENE_NAME[c.id] + ', lying ' + (c.inv ? 'upside down' : 'the right way up'));
      b.addEventListener('click', function () { S.sel = i; drawTray(); });
      box.appendChild(b);
    });
  }

  function dark() { return S.mix < 0.03 ? 1 : S.mix > 0.97 ? 0 : -1; }

  function turnSlide() {
    if (!S || S.sel < 0) { say('Pick a slide out of the box first (keys 1 to 4).'); return; }
    S.tray[S.sel].inv = !S.tray[S.sel].inv; drawTray();
  }
  function loadSlide() {
    if (!S || S.state === 'done') return;
    if (S.sel < 0) { say('Pick a slide out of the box first (keys 1 to 4).'); return; }
    var k = dark();
    if (k < 0) { say('Not during a dissolve: both lanterns are lit, and the audience would see you change the slide. Finish swinging the tap first.'); return; }
    var card = S.tray[S.sel], L = S.lan[k];
    if (L.slide) S.tray.splice(S.sel, 1, { id: L.slide, inv: L.inv });
    else S.tray.splice(S.sel, 1);
    var R = Math.random;
    S.lan[k] = newLantern(card.id, card.inv);
    S.lan[k].focus = (R() - 0.5) * 1.0;
    S.lan[k].pit = L.pit; S.lan[k].heat = L.heat;
    S.sel = -1; drawTray();
    say('Slide dropped into the ' + (k ? 'lower' : 'upper') + ' lantern, ' + (card.inv ? 'upside down.' : 'the right way up.'));
  }
  function turnLime() {
    if (!S || S.state !== 'show') return;
    var k = S.mix < 0.5 ? 0 : 1, L = S.lan[k];
    if (L.flick > 0.2) return;
    L.pit = 0; L.flick = 1;
  }

  function say(t) { $('msg').innerHTML = t ? esc(t) : ''; }

  function start() {
    if (!S || S.state !== 'ready') reset();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    S.state = 'show';
    $('bStart').style.display = 'none'; $('bAgain').style.display = 'none';
    $('bDiss').disabled = false;
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    say('The gas in the hall goes down. Turn the limelight up\u2026');
  }

  function fault(kind, text) {
    S.faults.push({ kind: kind, slide: S.si });
    S.murmur = text; S.murmurT = 2.6;
    if (kind === 'upside') S.laugh = 2.6;
    S.mood = clamp(S.mood - 0.12, 0, 1);
  }

  function advance(k) {
    var sl = day.show.slides, cue = { title: sl[S.si + 1][1], delay: 0, early: 0, dur: null };
    if (S.waiting) cue.delay = Math.max(0, (S.dissStart !== null ? S.dissStart : S.t) - S.cueT);
    else {
      var rem = lineDur(sl[S.si][2][S.li]) - S.lineT;
      for (var j = S.li + 1; j < sl[S.si][2].length; j++) rem += lineDur(sl[S.si][2][j]);
      cue.early = Math.max(0, rem);
    }
    S.cues.push(cue); S.pendingCue = cue;
    if (S.dissStart === null && cue.dur === null) cue.dur = S.lastDur || 0;
    S.si++; S.li = 0; S.lineT = 0; S.waiting = false;
    if (cue.early > 2) { S.murmur = '(the lecturer hurries to catch up)'; S.murmurT = 2.4; S.mood = clamp(S.mood - 0.06, 0, 1); }
    else if (cue.delay < 1.5) S.mood = clamp(S.mood + 0.07, 0, 1);
    refreshTray();
  }

  function judgeShown() {
    var k = S.mix < 0.12 ? 0 : S.mix > 0.88 ? 1 : -1;
    if (k < 0) return;
    var L = S.lan[k];
    if (L.judged) return;
    L.judged = true;
    var sl = day.show.slides, cur = sl[S.si][0], next = S.si + 1 < sl.length ? sl[S.si + 1][0] : null;
    if (!L.slide) { fault('blank', '(a bare white circle on the sheet: somebody giggles)'); return; }
    if (L.slide === next) {
      if (!L.inv) { fault('upside', '(roars of laughter: it is upside down)'); return; }
      advance(k); return;
    }
    if (L.slide === cur) { if (!L.inv) fault('upside', '(laughter: upside down)'); return; }
    fault('wrong', '(\u201cThat is not the next slide, I think\u201d)');
  }

  function update(dt) {
    S.t += dt;
    var sl = day.show.slides;
    if (S.state === 'show') S.cap = Math.min(1, S.cap + dt / 1.4);
    if (S.state === 'closing') { S.cap = Math.max(0, S.cap - dt / 1.6); if (S.cap <= 0) finish(); }

    // the dissolving tap
    if (keys.d && S.state === 'show' && S.cap >= 1) {
      var target = S.rest === 0 ? 1 : 0;
      if (S.dissStart === null) S.dissStart = S.t;
      S.mix += (target ? 1 : -1) * dt / DISS_T;
      if ((target === 1 && S.mix >= 1) || (target === 0 && S.mix <= 0)) {
        S.mix = target; S.rest = target;
        S.lastDur = S.t - S.dissStart; S.dissStart = null;
        if (S.pendingCue && S.pendingCue.dur === null) S.pendingCue.dur = S.lastDur;
        S.pendingCue = null;
      }
    }
    var w = [1 - S.mix, S.mix], main = S.mix < 0.5 ? 0 : 1;

    // focus, heat, lime
    var f = (keys.fin ? 1 : 0) - (keys.fout ? 1 : 0);
    S.lan[main].focus += f * dt * 0.8;
    for (var i = 0; i < 2; i++) {
      var L = S.lan[i];
      if (S.state === 'show' || S.state === 'closing') {
        L.heat = Math.min(1, L.heat + dt * w[i] / 70);
        L.focus += day.creep[i] * dt * (0.35 + L.heat) * w[i];
        L.pit = Math.min(1, L.pit + dt * day.lime.rate * (0.15 + 0.85 * w[i]));
      }
      L.flick = Math.max(0, L.flick - dt / 1.1);
    }

    // the lecturer
    if (S.state === 'show' && S.cap >= 1) {
      judgeShown();
      var lines = sl[S.si][2];
      if (!S.waiting) {
        S.lineT += dt;
        if (S.lineT >= lineDur(lines[S.li])) {
          S.lineT = 0; S.li++;
          if (S.li >= lines.length) {
            S.li = lines.length - 1; S.lineT = lineDur(lines[S.li]);
            if (S.si >= sl.length - 1) { S.state = 'closing'; say('The lecturer bows. Let the light down gently.'); }
            else { S.waiting = true; S.cueT = S.t; }
          }
        }
      } else {
        var wt = S.t - S.cueT;
        if (wt > 2) S.mood = clamp(S.mood - dt * 0.035, 0, 1);
        if (wt > 5 && S.murmurT <= 0) { S.murmur = pick(Math.random, ['(somebody coughs)', '(a bench creaks)', '(\u201cNext slide, please!\u201d)', '(a child asks if it is over)']); S.murmurT = 2.2; }
      }
      // picture quality
      var q = quality();
      S.qSum += q * dt; S.qT += dt;
      if (q > 0.8) S.mood = clamp(S.mood + dt * 0.006, 0, 1); else if (q < 0.5) S.mood = clamp(S.mood - dt * 0.012, 0, 1);
    }
    S.laugh = Math.max(0, S.laugh - dt);
    S.murmurT = Math.max(0, S.murmurT - dt);
  }

  function blurOf(L) { return Math.abs(L.focus) * 7; }
  function brightOf(L) { return day.lime.base * (1 - 0.62 * Math.pow(L.pit, 1.3)) * (1 - 0.55 * L.flick * (0.6 + 0.4 * Math.sin(S.t * 47))); }
  function quality() {
    var main = S.mix < 0.5 ? 0 : 1, L = S.lan[main];
    var sharp = 1 - Math.min(1, blurOf(L) / 7);
    return 0.55 * sharp + 0.45 * clamp(brightOf(L) / day.lime.base, 0, 1);
  }

  /* ---------- drawing ---------- */
  function prepare(k) {
    var L = S.lan[k], c = tmp[k], g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = '#000'; g.fillRect(0, 0, SZ, SZ);
    if (!L.slide) {
      g.fillStyle = '#fff'; g.beginPath(); g.arc(150, 150, 146, 0, TAU); g.fill();
    } else {
      var src = slideCanvas(L.slide), b = blurOf(L);
      if (!L.inv) { g.translate(SZ, SZ); g.rotate(Math.PI); }
      if (b < 0.4) g.drawImage(src, 0, 0);
      else if (hasFilter) { g.filter = 'blur(' + b.toFixed(1) + 'px)'; g.drawImage(src, 0, 0); g.filter = 'none'; }
      else {
        var s = Math.max(12, Math.round(SZ / (1 + b * 0.8))), sg = small.getContext('2d');
        sg.clearRect(0, 0, SZ, SZ); sg.drawImage(src, 0, 0, s, s);
        g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, s, s, 0, 0, SZ, SZ);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    var p = L.pit;
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = 'rgb(255,' + Math.round(248 - 48 * p) + ',' + Math.round(232 - 120 * p) + ')';
    g.fillRect(0, 0, SZ, SZ);
    g.globalCompositeOperation = 'source-over';
    return c;
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#050608'; ctx.fillRect(0, 0, W, H);
    var lit = 0;
    // the sheet
    var sx0 = 64, sy0 = 10, sw = 512, sh = 316;
    ctx.fillStyle = '#0d0e11'; ctx.fillRect(sx0, sy0, sw, sh);
    ctx.fillStyle = '#18130c'; ctx.fillRect(sx0 - 6, sy0 - 4, sw + 12, 5);
    if (S) {
      var w = [1 - S.mix, S.mix];
      ctx.save(); ctx.beginPath(); ctx.rect(sx0, sy0, sw, sh); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      for (var k = 0; k < 2; k++) {
        var L = S.lan[k], e = w[k] * S.cap * brightOf(L);
        if (e < 0.004) continue;
        lit += e;
        ctx.globalAlpha = clamp(e, 0, 1);
        var halo = ctx.createRadialGradient(PX, PY, PR * 0.9, PX, PY, PR * 1.6);
        halo.addColorStop(0, 'rgba(255,240,210,.09)'); halo.addColorStop(1, 'rgba(255,240,210,0)');
        ctx.fillStyle = halo; ctx.fillRect(sx0, sy0, sw, sh);
        ctx.drawImage(prepare(k), PX - PR + day.reg[k][0], PY - PR + day.reg[k][1], PR * 2, PR * 2);
      }
      ctx.restore();
      // the beam through the dusty hall
      if (lit > 0.01) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, lit) * 0.5;
        var bg = ctx.createLinearGradient(0, H, 0, PY);
        bg.addColorStop(0, 'rgba(255,240,210,.10)'); bg.addColorStop(1, 'rgba(255,240,210,.015)');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(PX - 6, H + 20); ctx.lineTo(PX - PR, PY); ctx.lineTo(PX + PR, PY); ctx.lineTo(PX + 6, H + 20); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    // the audience
    var rim = Math.min(1, lit) * 0.6;
    audience.forEach(function (p, i) {
      var bob = 0, t = S ? S.t : 0;
      if (S && S.laugh > 0) bob = Math.abs(Math.sin(t * 9 + p.ph)) * 5 * (S.laugh / 2.6);
      else bob = Math.sin(t * 0.7 + p.ph) * 0.8;
      var restless = S && S.waiting && S.t - S.cueT > 3 && (i % 3 === 0);
      var tx = restless ? Math.sin(t * 1.3 + p.ph) * 4 : 0;
      var s = p.s * (p.child ? 0.82 : 1);
      ctx.save(); ctx.translate(p.x + tx, p.y - bob);
      ctx.fillStyle = '#020203';
      ctx.beginPath(); ctx.ellipse(0, 10 * s, 30 * s, 22 * s, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -18 * s, 12 * s, 14 * s, 0, 0, TAU); ctx.fill();
      if (!p.child && i % 4 === 1) { ctx.fillRect(-15 * s, -30 * s, 30 * s, 4 * s); ctx.fillRect(-9 * s, -46 * s, 18 * s, 17 * s); }
      if (p.child && i % 3 === 2) { ctx.beginPath(); ctx.arc(-11 * s, -16 * s, 5 * s, 0, TAU); ctx.arc(11 * s, -16 * s, 5 * s, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = 'rgba(255,236,200,' + (rim * 0.5).toFixed(3) + ')'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(0, -18 * s, 12 * s, 14 * s, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.restore();
    });
    if (S && S.murmurT > 0 && S.murmur) {
      ctx.globalAlpha = Math.min(1, S.murmurT); ctx.fillStyle = '#e8d9b0'; ctx.font = 'italic 15px Georgia, serif'; ctx.textAlign = 'left';
      ctx.fillText(S.murmur, 18, H - 12); ctx.globalAlpha = 1;
    }
    if (!S || S.state === 'ready') {
      ctx.fillStyle = 'rgba(232,217,176,.7)'; ctx.font = 'italic 16px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('The hall is dark. The lantern is ready.', PX, PY);
    }
  }

  var MOODS = ['restless', 'fidgeting', 'patient', 'pleased', 'enchanted'];
  function lanText(k) {
    var L = S.lan[k];
    var name = L.slide ? slideNo(L.slide) + (L.inv ? '' : ' (wrong way up)') : 'empty';
    return name + ' \u00b7 lime ' + Math.round((1 - L.pit) * 100) + '%';
  }
  function hud() {
    if (!S) return;
    var sl = day.show.slides;
    $('hUpper').textContent = lanText(0); $('hLower').textContent = lanText(1);
    $('hU').className = S.mix < 0.5 ? 'lit' : ''; $('hL').className = S.mix >= 0.5 ? 'lit' : '';
    $('hTap').textContent = S.mix <= 0.001 ? 'all to the upper' : S.mix >= 0.999 ? 'all to the lower' : Math.round(S.mix * 100) + '% to the lower';
    $('hMood').textContent = MOODS[clamp(Math.floor(S.mood * 5), 0, 4)];
    $('hM').className = S.mood < 0.35 ? 'hot' : '';
    var sayEl = $('say');
    if (S.state === 'ready') { $('sayText').textContent = 'Waiting for the lights to go down.'; sayEl.className = 'say'; $('sayBar').style.width = '0'; $('nextUp').innerHTML = ''; return; }
    if (S.state === 'done') return;
    var lines = sl[S.si][2];
    if (S.waiting) {
      $('sayText').innerHTML = esc(lines[lines.length - 1]) + ' <i>Next slide, please.</i>';
      sayEl.className = 'say cue';
      $('sayBar').style.width = '100%';
    } else if (S.cap >= 1) {
      $('sayText').textContent = lines[S.li];
      sayEl.className = 'say';
      var tot = 0, done = 0;
      lines.forEach(function (l, i) { var d = lineDur(l); tot += d; if (i < S.li) done += d; });
      $('sayBar').style.width = Math.round(100 * (done + S.lineT) / tot) + '%';
    }
    $('say').querySelector('b').textContent = day.lec[0];
    var nx = S.si + 1 < sl.length ? sl[S.si + 1] : null;
    $('nextUp').innerHTML = nx ? 'On the sheet: <b>' + esc(sl[S.si][1]) + '</b> &middot; next in the reading: <b>' + esc(nx[1]) + '</b>' : 'On the sheet: <b>' + esc(sl[S.si][1]) + '</b>, the last slide.';
  }

  /* ---------- the notice in the paper ---------- */
  function finish() {
    S.state = 'done';
    keys.d = false;
    $('bDiss').disabled = true; $('bAgain').style.display = '';
    var cues = S.cues, sl = day.show.slides, n = sl.length - 1;
    var tScore = 0;
    cues.forEach(function (c) {
      var s = c.early > 0 ? Math.max(0, 1 - c.early / 6) : (c.delay <= 1.2 ? 1 : Math.max(0, 1 - (c.delay - 1.2) / 7));
      if (c.dur !== null && c.dur < 0.6) s *= 0.8;
      c.score = s; tScore += s;
    });
    var timing = Math.round(10 * tScore / n);
    var picture = Math.round(10 * (S.qT ? S.qSum / S.qT : 0));
    var slides = Math.max(0, 10 - 2 * S.faults.length - 2 * (n - cues.length));
    var total = timing + picture + slides;
    var notices = [
      [27, 'The dissolving views were as fine as any seen in the town, melting one into another without a flicker, and the children could not be got home.'],
      [22, 'The views were excellent and well managed, and the lecturer was warmly applauded. One or two pictures were not quite so sharp as the rest.'],
      [16, 'A pleasant evening, though the lantern was not always ready when the lecturer was, and there was some restlessness at the back.'],
      [9, 'The lecturer did his best, but the pictures came late, dim or upside down, and the hall\u2019s patience was sorely tried.'],
      [-1, 'Of the lantern the less said the better. The audience was in fits for most of the evening, though not always where the lecturer intended.']
    ];
    var notice = notices.filter(function (x) { return total > x[0]; })[0][1];
    var rows = cues.map(function (c) {
      var when = c.early > 0.3 ? c.early.toFixed(1) + ' s early' : c.delay <= 1.2 ? 'on the word' : c.delay.toFixed(1) + ' s late';
      var dd = c.dur === null ? '&mdash;' : c.dur < 0.6 ? 'snapped, ' + c.dur.toFixed(1) + ' s' : c.dur.toFixed(1) + ' s';
      return '<tr><td>' + esc(c.title) + '</td><td>' + when + '</td><td>' + dd + '</td></tr>';
    }).join('');
    var fk = { upside: 'upside down', wrong: 'wrong slide', blank: 'blank white circle' };
    var faults = S.faults.length ? S.faults.map(function (f) { return fk[f.kind]; }).join(', ') : 'none';
    var v = $('verdict');
    v.className = 'verdict ' + (total >= 22 ? 'good' : 'warn');
    v.innerHTML = '<p><b>' + esc(day.show.name) + '</b>, at ' + esc(day.hall[0]) + ', Christmas week ' + day.year + '.</p>' +
      '<div class="marks"><div class="mark"><span>Timing</span><b>' + timing + '</b><small>out of 10</small></div>' +
      '<div class="mark"><span>Picture</span><b>' + picture + '</b><small>sharp and bright</small></div>' +
      '<div class="mark"><span>Slides</span><b>' + slides + '</b><small>right ones, right way up</small></div></div>' +
      '<p class="notice">\u201c' + esc(notice) + '\u201d <br><small>&mdash; from the local paper, the following Saturday</small></p>' +
      '<table class="tally"><tr><th>Slide</th><th>Dissolve came</th><th>Dissolve took</th></tr>' + rows + '</table>' +
      '<p>Mishaps: ' + esc(faults) + '. ' + (n - cues.length > 0 ? esc(String(n - cues.length)) + ' slide' + (n - cues.length > 1 ? 's were' : ' was') + ' never shown. ' : '') + 'Total ' + total + ' out of 30.</p>';
    $('say').className = 'say'; $('sayText').textContent = 'Thank you, ladies and gentlemen. Good night.'; $('nextUp').innerHTML = '';
    say('');
  }

  /* ---------- the plaque ---------- */
  function showDay() {
    $('pWho').textContent = 'Christmas week, ' + day.year + ' \u00b7 dissolving views by limelight';
    $('pName').textContent = day.hall[0].charAt(0).toUpperCase() + day.hall[0].slice(1);
    $('pBlurb').innerHTML = esc(day.hall[1]) + ' <b>Tonight&rsquo;s show is &ldquo;' + esc(day.show.name) + '&rdquo;, ' + esc(day.show.sub) + '.</b>';
    var facts = [
      ['Lecturer', day.lec[0] + ', who ' + day.lec[1]],
      ['The light', day.lime.name],
      ['The lantern', 'a mahogany biunial with brass tubes; the upper lens creeps ' + (day.creep[0] > 0 ? 'out' : 'in') + ' as it warms, the lower ' + (day.creep[1] > 0 ? 'out' : 'in')],
      ['Slides', (day.show.slides.length) + ' painted views, numbered in the order of the reading']
    ];
    $('facts').innerHTML = facts.map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('dayOut').textContent = day.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (offset === 0 ? ' (today)' : '');
  }

  function setDay(off) {
    offset = off;
    buildDay(off);
    cache = {};
    makeAudience();
    reset();
    $('bStart').style.display = ''; $('bAgain').style.display = 'none'; $('bDiss').disabled = true;
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    say('');
    showDay(); hud();
  }

  /* ---------- input ---------- */
  $('bStart').addEventListener('click', start);
  $('bAgain').addEventListener('click', start);
  $('bTurnSlide').addEventListener('click', turnSlide);
  $('bLoad').addEventListener('click', loadSlide);
  $('bLime').addEventListener('click', turnLime);
  function holdBtn(id, k) {
    var b = $(id);
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); keys[k] = true; b.setPointerCapture && b.setPointerCapture(e.pointerId); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { keys[k] = false; }); });
  }
  holdBtn('bDiss', 'd'); holdBtn('bFin', 'fin'); holdBtn('bFout', 'fout');

  function running() { return S && (S.state === 'show' || S.state === 'closing'); }
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var k = e.key;
    if (k === ' ' || k === 'Spacebar') { if (running()) { e.preventDefault(); keys.d = true; } }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') { if (running()) { e.preventDefault(); keys.fin = true; } }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { if (running()) { e.preventDefault(); keys.fout = true; } }
    else if (k === 't' || k === 'T') { if (running() && !e.repeat) turnLime(); }
    else if (k === 'r' || k === 'R') { if (S && !e.repeat) turnSlide(); }
    else if (k === 'Enter') { if (S && S.state !== 'done' && !e.repeat) { e.preventDefault(); loadSlide(); } }
    else if (k >= '1' && k <= '4') { if (S && S.tray[+k - 1]) { S.sel = +k - 1; drawTray(); } }
  });
  document.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === ' ' || k === 'Spacebar') { keys.d = false; if (running()) e.preventDefault(); }
    if (k === 'ArrowUp' || k === 'w' || k === 'W') keys.fin = false;
    if (k === 'ArrowDown' || k === 's' || k === 'S') keys.fout = false;
  });
  window.addEventListener('blur', function () { keys.d = keys.fin = keys.fout = false; });

  $('btnDayPrev').addEventListener('click', function () { setDay(offset - 1); });
  $('btnDayToday').addEventListener('click', function () { setDay(0); });
  $('btnDayNext').addEventListener('click', function () { setDay(offset + 1); });

  var last = 0;
  function loop(now) {
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (S && (S.state === 'show' || S.state === 'closing')) update(dt);
    render(); hud();
    requestAnimationFrame(loop);
  }

  setDay(0);
  requestAnimationFrame(loop);
})();
