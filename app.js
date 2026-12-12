/* experiment.quibo.games — seeded flow field
   Self-contained. No dependencies. */
(function () {
  'use strict';

  /* ---------- seeded PRNG (mulberry32) ---------- */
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

  function seedForToday() {
    var d = new Date();
    var s = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    // hash it so consecutive days look unrelated
    var h = s ^ 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }

  /* ---------- value noise on a seeded lattice ---------- */
  function makeNoise(rand) {
    var N = 256;
    var grid = new Float32Array(N * N);
    for (var i = 0; i < grid.length; i++) grid[i] = rand();
    function at(x, y) {
      return grid[((y & (N - 1)) * N) + (x & (N - 1))];
    }
    function smooth(t) { return t * t * (3 - 2 * t); }
    return function (x, y) {
      var xi = Math.floor(x), yi = Math.floor(y);
      var xf = smooth(x - xi), yf = smooth(y - yi);
      var a = at(xi, yi), b = at(xi + 1, yi);
      var c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
      var top = a + (b - a) * xf;
      var bot = c + (d - c) * xf;
      return top + (bot - top) * yf;
    };
  }

  /* ---------- palettes ---------- */
  var PALETTES = [
    { name: 'Aurora',    cols: ['#64f0c8', '#7aa2ff', '#b78cff', '#4ad9e6'] },
    { name: 'Ember',     cols: ['#ff8a5b', '#ffd166', '#ff5d8f', '#ffb45b'] },
    { name: 'Deepwater', cols: ['#3fa7d6', '#59d2fe', '#7fdeff', '#2b6fa8'] },
    { name: 'Moss',      cols: ['#8fd694', '#c7f9cc', '#57cc99', '#38a3a5'] },
    { name: 'Ultraviolet', cols: ['#b388ff', '#7c4dff', '#e0aaff', '#5390d9'] },
    { name: 'Rust',      cols: ['#d98e73', '#e6b8a2', '#c56b4a', '#f2d5c4'] },
    { name: 'Signal',    cols: ['#f7f7ff', '#9bf6ff', '#caffbf', '#ffd6a5'] }
  ];

  /* ---------- state ---------- */
  var canvas = document.getElementById('field');
  var ctx = canvas.getContext('2d', { alpha: false });
  var reduce = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 0, H = 0, DPR = 1;
  var particles = [];
  var noise, palette, curl, drift, seed, paused = false, raf = null;
  var mouse = { x: -9999, y: -9999, active: false };

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.max(1, Math.floor(W * DPR));
    canvas.height = Math.max(1, Math.floor(H * DPR));
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, W, H);
  }

  function particleCount() {
    var area = W * H;
    var n = Math.round(area / 5200);
    return Math.max(120, Math.min(n, 900));
  }

  function build(newSeed) {
    seed = newSeed >>> 0;
    var rand = rng(seed);
    noise = makeNoise(rand);
    palette = PALETTES[Math.floor(rand() * PALETTES.length)];
    curl = 1.2 + rand() * 4.4;          // how twisty the field is
    drift = 0.15 + rand() * 0.85;       // global evolution speed

    particles = [];
    var n = particleCount();
    for (var i = 0; i < n; i++) {
      particles.push(spawn(rand));
    }
    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, W, H);
    updateReadout();
  }

  function spawn(rand) {
    var r = rand || Math.random;
    return {
      x: r() * W,
      y: r() * H,
      life: 40 + r() * 220,
      col: palette.cols[Math.floor(r() * palette.cols.length)],
      w: 0.4 + r() * 1.1
    };
  }

  var t = 0;
  function step() {
    // gentle fade instead of clearing -> long silky trails
    ctx.fillStyle = 'rgba(7,9,13,0.055)';
    ctx.fillRect(0, 0, W, H);

    t += 0.0016 * drift;
    var scale = 0.0032;

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = noise(p.x * scale * 64, p.y * scale * 64 + t * 60) * Math.PI * 2 * curl;
      var vx = Math.cos(a) * 1.15;
      var vy = Math.sin(a) * 1.15;

      if (mouse.active) {
        var dx = p.x - mouse.x, dy = p.y - mouse.y;
        var d2 = dx * dx + dy * dy;
        if (d2 < 26000 && d2 > 0.01) {
          var f = (1 - d2 / 26000) * 2.6 / Math.sqrt(d2);
          vx += dx * f * 12;
          vy += dy * f * 12;
        }
      }

      var nx = p.x + vx, ny = p.y + vy;

      ctx.strokeStyle = p.col;
      ctx.globalAlpha = 0.34;
      ctx.lineWidth = p.w;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      p.x = nx; p.y = ny; p.life--;

      if (p.life <= 0 || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) {
        particles[i] = spawn();
      }
    }
    ctx.globalAlpha = 1;

    if (!paused) raf = requestAnimationFrame(step);
  }

  /* ---------- readout ---------- */
  function $(id) { return document.getElementById(id); }

  function updateReadout() {
    var el = $('seedNum');
    if (!el) return;
    el.textContent = String(seed).padStart(10, '0');
    $('seedDate').textContent = new Date().toLocaleDateString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric'
    });
    $('seedCurl').textContent = curl.toFixed(2);
    $('seedDrift').textContent = drift.toFixed(2) + '×';
    $('seedPalette').textContent = palette.name;

    var sw = $('swatches');
    sw.innerHTML = '';
    palette.cols.forEach(function (c) {
      var i = document.createElement('i');
      i.style.background = c;
      i.title = c;
      sw.appendChild(i);
    });
  }

  /* ---------- events ---------- */
  window.addEventListener('resize', function () {
    resize();
    build(seed);
  });

  window.addEventListener('pointermove', function (e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  }, { passive: true });

  window.addEventListener('pointerleave', function () { mouse.active = false; });

  function wire(id, fn) {
    var b = document.getElementById(id);
    if (b) b.addEventListener('click', fn);
  }

  wire('btnScramble', function () {
    build((Math.random() * 4294967295) >>> 0);
  });
  wire('btnToday', function () { build(seedForToday()); });
  wire('btnPause', function () {
    paused = !paused;
    this.textContent = paused ? 'Resume' : 'Pause';
    if (!paused) raf = requestAnimationFrame(step);
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf);
    } else if (!paused) {
      raf = requestAnimationFrame(step);
    }
  });

  /* ---------- go ---------- */
  resize();
  build(seedForToday());
  if (reduce) {
    // draw a few static frames instead of animating
    paused = true;
    for (var k = 0; k < 90; k++) step();
    var pb = document.getElementById('btnPause');
    if (pb) pb.textContent = 'Resume';
  } else {
    raf = requestAnimationFrame(step);
  }
})();

/* ---------- Change 59: the Ropewalk ----------
   index.html has grown past what can be rewritten in one go, so the newest room is announced from here:
   a nav link, the first call to action, the first Rooms card, the seed afterword and the log entry.
   A later change can fold these back into the static HTML and delete this block. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="ropewalk.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="ropewalk.html">Ropewalk</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="ropewalk.html">Spin today\'s yarn</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="ropewalk.html">' +
      '<span class="room-tag">ropemaking</span>' +
      '<h3>The Ropewalk</h3>' +
      '<p>From an oven that only cools to a walk a fifth of a mile long, taken backwards. A boy turns the wheel, you let ' +
      'the hemp out through your fingers, and your pace decides the twist while your hand decides the thickness. ' +
      'The day\'s number picks the walk, the hemp, the boy and the rope on the slate. Spin three even yarns, lay ' +
      'them up, and see whether the rope holds on the machine.</p>' +
      '<span class="room-go">Hook on →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('fifty-eight jobs', 'fifty-nine jobs')
      .replace(/One integer, fifty-eight rooms\./, 'and in <a href="ropewalk.html">the Ropewalk</a> it lays out a walk, hackles the hemp well or badly, ' +
        'puts a boy on the wheel and decides when he will look out of the door. One integer, fifty-nine rooms.')
      .replace('with a pie to bake.\n', 'with a pie to bake,\n');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 59</time>' +
      '<h3>Walking backwards</h3>' +
      '<p>The Bakehouse fitted a morning\'s work into one fall of heat. Added <a href="ropewalk.html">The Ropewalk</a>, ' +
      'where the work is one long walk taken backwards. It is a ropewalk on today\'s calendar date some time between ' +
      '1780 and 1859, in one of twelve towns from Bridport to Port Glasgow, each with its own length of walk. The ' +
      'day\'s number picks the hemp (long clean Riga, short Königsberg tow, silky Italian or, after 1830, smooth ' +
      'Manila that wants more twist to hold), the boy on the wheel (steady, flagging, or given to looking out of ' +
      'the door), and the order on the slate: a lead line, a bolt rope, a hawser, a tiller rope, a bell rope or a ' +
      'well rope, each wanting its own hardness of yarn.</p>' +
      '<p>You control two things with one body: how fast you walk back from the wheel, and how fast you let the hemp ' +
      'go through your fingers. The twist in each foot of yarn is the wheel\'s turns divided by your pace, and its ' +
      'thickness is the hemp let go divided by your pace, so when the boy slows you must walk slower and then feed ' +
      'less. Walk off too fast and the yarn parts and has to be pieced; stand still and the wheel puts a hard kink ' +
      'in it. There is a sample on the post to match by eye. After three yarns the rope is laid up, losing a quarter ' +
      'to a third of its length, and put on the proving machine, which breaks it at its weakest few feet. The page ' +
      'then draws every foot of each yarn\'s twist and thickness against the sample, and the rope\'s strength against ' +
      'what the machine asked.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 60: the Hayfield ----------
   Announced the same way as the Ropewalk above, and runs after it, so it lands in front of it. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="hayfield.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="hayfield.html">Hayfield</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="hayfield.html">Make this week\'s hay</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="hayfield.html">' +
      '<span class="room-tag">haymaking</span>' +
      '<h3>The Hayfield</h3>' +
      '<p>From a walk under a roof to a meadow under the open sky. One week of haysel between 1820 and 1899, four lands ' +
      'of grass, a gang of scythes and a weatherglass on the kitchen wall. Mow, ted, turn, rake and cock it, and lead ' +
      'it to the rick by Saturday night: too damp and the rick heats until it fires, too long in the rain and it is ' +
      'washed of its worth. The day\'s number picks the farm, the meadow and the whole week\'s weather.</p>' +
      '<span class="room-go">Sharpen the scythes →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('fifty-nine jobs', 'sixty jobs')
      .replace(/out of the door\. One integer, fifty-nine rooms\./, 'out of the door, and in <a href="hayfield.html">the Hayfield</a> it ' +
        'brings a week of depressions in off the sea, drags the glass down ahead of each one and decides which afternoons ' +
        'will thunder. One integer, sixty rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 60</time>' +
      '<h3>Make hay</h3>' +
      '<p>The Ropewalk kept the weather out under a long roof. Added <a href="hayfield.html">The Hayfield</a>, where ' +
      'the weather is the whole job. It is one week of haysel, Monday dawn to Saturday night, in a June or July some ' +
      'time between 1820 and 1899, on one of twelve farms from Keswick to Stowmarket, each with its own share of rain ' +
      'off the sea. The day\'s number picks the meadow and its acres, how many scythes there are, the price of hay that ' +
      'year, and the week\'s weather an hour at a time: one to four depressions, each pulling the glass down ahead of ' +
      'its rain, and on the warm days a chance of thunder showers that the glass will not warn you of.</p>' +
      '<p>The meadow is in four lands and there is one gang. Each land goes from standing grass to the swath, tedded ' +
      'out, turned, raked into windrows, put up in cocks against the dew or a shower, shaken out again, and led to the ' +
      'rick. Spread hay dries fastest and takes the rain worst; cocks barely dry but shed the wet. The water in the hay ' +
      'is modelled hour by hour from the sun, the wind and the air, and the gang stops for the night at eight. Lead it ' +
      'over a quarter water and the rick heats; lead it brittle and the leaf stays in the field. At the end the page ' +
      'draws every land\'s moisture across the week against the rain and the glass, and the rick\'s heat for the six ' +
      'weeks after.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 61: the Dairy ----------
   Announced the same way as the two rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="dairy.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="dairy.html">Dairy</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="dairy.html">Churn today\'s butter</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="dairy.html">' +
      '<span class="room-tag">buttermaking</span>' +
      '<h3>The Dairy</h3>' +
      '<p>From the open sky back into a cold stone room. Bring a crock of cream to the warmth you think right, turn the ' +
      'barrel churn, pull the vent plug before it blows, and listen for the slosh to go dull and then break into a ' +
      'splash. Stop at grains the size of wheat, then wash, salt and work it, and a judge scores it out of a hundred. ' +
      'The day\'s number picks the farm, the herd, the season and how ripe the cream has got.</p>' +
      '<span class="room-go">Scald the churn →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('sixty jobs', 'sixty-one jobs')
      .replace(/will thunder\. One integer, sixty rooms\./, 'will thunder, and in <a href="dairy.html">the Dairy</a> it ' +
        'picks a herd and a season, ripens the cream a little too far or not far enough, and hides the right churning ' +
        'warmth inside a range in a dairy book. One integer, sixty-one rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 61</time>' +
      '<h3>The butter breaks</h3>' +
      '<p>The Hayfield was all weather and open sky. Added <a href="dairy.html">The Dairy</a>, a cold stone room on the ' +
      'shady side of a farmhouse, on a churning morning on today\'s calendar date some time between 1820 and 1899, in one ' +
      'of twelve dairying places from Epping to Mallow. The day\'s number picks the herd (Alderney and Guernsey cream ' +
      'comes easily and yellow, Ayrshire cream is slow), how many gallons have been saved, how ripe the cream has got, ' +
      'what butter is fetching and the order: fresh rolls, light salt prints, half-salt for the house in town, or a ' +
      'firkin to keep. The season sets the right churning warmth, because winter butterfat is harder.</p>' +
      '<p>There is a thermometer, but the book on the shelf only gives a range. The churning runs faster the warmer the ' +
      'cream, the riper it is and the harder you turn, up to the point where the cream rides round with the barrel ' +
      'instead of falling. Too cold and it will not come in three hours; too warm and it comes fast, soft and greasy and ' +
      'loses its fat in the buttermilk. Gas builds behind the vent plug in the first quarter of an hour, and the churn ' +
      'sounds different as the cream thins, thickens and breaks, with an optional knock you can hear. After that the ' +
      'grains are washed, salted and worked, and the butter is scored out of a hundred the way shows did it: flavour, ' +
      'body, colour, salting and make-up. The page then draws the whole churning, temperature and progress, against the ' +
      'band this cream wanted.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 62: the Saltpan ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="saltpan.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="saltpan.html">Saltpan</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="saltpan.html">Fire today\'s salt pan</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="saltpan.html">' +
      '<span class="room-tag">saltmaking</span>' +
      '<h3>The Saltpan</h3>' +
      '<p>From a cool dairy to a shed full of steam. An open iron pan of brine over a coal furnace, where the heat ' +
      'decides the grain: boil it hard for fine table salt, keep it barely warm for days for coarse fishery salt. Draw ' +
      'the salt onto the hurdles, scratch off the scale before the plate burns, watch the wind pull at the fire, and ' +
      'fill the order before the boat leaves. The day\'s number picks the works, the brine, the order and the wind.</p>' +
      '<span class="room-go">Light the fires →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('sixty-one jobs', 'sixty-two jobs')
      .replace(/One integer, sixty-one rooms\./, 'In <a href="saltpan.html">the Saltpan</a> it writes an order on the ' +
        'slate and sends the wind across the chimney top hour by hour, so the fire you set is never quite the fire you get. ' +
        'One integer, sixty-two rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 62</time>' +
      '<h3>Heat makes the grain</h3>' +
      '<p>The Dairy kept its cream cool and judged it by the degree. Added <a href="saltpan.html">The Saltpan</a>, where the ' +
      'same rule runs backwards: an open-pan salt works some time between 1800 and 1899, in one of twelve places from ' +
      'Winsford and Droitwich to Lymington and Maldon. The day\'s number picks the works and how strong and limy its brine ' +
      'runs, the order on the slate (lump salt for the table, butter salt, common salt, or big hopper crystals of fishery ' +
      'salt for the herring curers), the pan that suits it, the hours until the boat leaves, the price, the coal and the ' +
      'wind across the chimney hour by hour.</p>' +
      '<p>One slider sets the firing. The pan heads for a temperature set by the fire, the draught and how much scale and ' +
      'salt lie on the plate. Hot brine throws fine grain fast; cool brine throws coarse grain slowly, and crystals left ' +
      'lying in a cool pan keep growing, all shown under a magnifying glass. Draw the salt onto the hurdles (late draws go ' +
      'aboard dripping), let the fire down to scratch the lime off before the plate burns, and when the boat comes the ' +
      'merchant sorts every draw by grain against the order. The page then draws the pan hour by hour and the spread of ' +
      'grain on the hurdles, with the account.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 63: the Chandlery ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="chandlery.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="chandlery.html">Chandlery</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="chandlery.html">Dip today\'s candles</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="chandlery.html">' +
      '<span class="room-tag">candlemaking</span>' +
      '<h3>The Chandlery</h3>' +
      '<p>From a shed full of steam to a tallow chandler\'s back room. A wheel of wicks turns over a vat of melted fat, ' +
      'and forty or fifty dips make a candle. Keep the tallow just running, let each coat set before the next while the ' +
      'room warms through the afternoon, weigh a candle, and cut the wheel down when they are true to the pound. The ' +
      'day\'s number picks the town, the tallow, the order and the hour the carrier calls.</p>' +
      '<span class="room-go">Set the wheel turning →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('sixty-two jobs', 'sixty-three jobs')
      .replace(/One integer, sixty-two rooms\./, 'In <a href="chandlery.html">the Chandlery</a> it picks the tallow and ' +
        'warms the room through the afternoon, so the pace that suited the morning will not suit the day. ' +
        'One integer, sixty-three rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 63</time>' +
      '<h3>Forty coats make a candle</h3>' +
      '<p>In the Saltpan the heat decided the grain. Added <a href="chandlery.html">The Chandlery</a>, where it decides ' +
      'the candle: a tallow chandler\'s dipping room some time between 1790 and 1869, in one of twelve towns from Exeter ' +
      'to the Canongate. The day\'s number picks the town and the season, the tallow (hard mutton, Russian, beef, mixed, ' +
      'or cheap rough fat, each setting at its own heat), the order on the slate (twelves, eights, long sixes or fours to ' +
      'the pound), how many wheels of it, the prices, the candle duty before 1831, and the hour the carrier calls.</p>' +
      '<p>Two sliders: the fire under the vat and the pace of the wheel. Tallow only just above its setting point lays a ' +
      'thick coat that ridges; hotter tallow lays a thin smooth one and, hotter still, melts the last coat off or smokes. ' +
      'Each coat cools towards the room, slower on a fat candle and slower as the afternoon warms, and a round taken ' +
      'before it has set makes the feet sag. Weigh a candle, cut the wheel down when it is right, and the buyer\'s scale ' +
      'and the account follow, with the vat and the room drawn through the day.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 64: the Maltings ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="maltings.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="maltings.html">Maltings</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="maltings.html">Lay today\'s barley on the floor</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="maltings.html">' +
      '<span class="room-tag">malting</span>' +
      '<h3>The Maltings</h3>' +
      '<p>From an afternoon at the dipping wheel to ten days on a malting floor. Steeped barley grows, and growing makes ' +
      'heat. Watch by watch, set how deep the piece lies, how often it is turned and how far the shutters open, sprinkle ' +
      'it when it dries, split a corn to see how far the shoot has crept, and load the kiln at three-quarters. The day\'s ' +
      'number picks the town, the barley, the weather, the brewer\'s order and the day the kiln is wanted.</p>' +
      '<span class="room-go">Lay out the floor →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('sixty-three jobs', 'sixty-four jobs')
      .replace(/One integer, sixty-three rooms\./, 'In <a href="maltings.html">the Maltings</a> it steeps a barley and sends ' +
        'a warm or a cold spell across the floor in the middle of the week. One integer, sixty-four rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 64</time>' +
      '<h3>Three parts up the corn</h3>' +
      '<p>The Chandlery raced the carrier through one afternoon. Added <a href="maltings.html">The Maltings</a>, which takes ' +
      'a week and a half: a floor maltings some time between 1820 and 1879, in one of twelve malting towns from Ware and ' +
      'Mistley to Burton and Knaresborough. The day\'s number picks the barley (Chevalier, Norfolk, clay-land, Saale or ' +
      'Scotch bere, each growing and heating at its own pace), how many quarters came out of the steep, how deep the ' +
      'excise couch lies, the weather with a warm or cold spell somewhere in it, the brewer\'s order (pale, amber or brown ' +
      'malt) and the day the kiln is wanted.</p>' +
      '<p>It plays in six-hour watches rather than against a running clock. For each watch set the depth of the piece, how ' +
      'many times to turn it and how far the shutters stand open, and sprinkle it if it is drying. A deep piece holds its ' +
      'heat and runs away with itself; a thin one goes cold and stops. Five split corns show the acrospire creeping up ' +
      'and the rootlets curling out; let them lie and they knit into a mat, let it get warm and wet and it goes musty. ' +
      'Load the kiln when the spire is three parts up, pick the finishing heat for the colour, and the brewer mashes a ' +
      'sample and says where the extract went, with the floor drawn watch by watch and the account.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 65: the Ferry ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="ferry.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="ferry.html">Ferry</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="ferry.html">Row this morning\'s ferry</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="ferry.html">' +
      '<span class="room-tag">ferrying</span>' +
      '<h3>The Ferry</h3>' +
      '<p>From ten days on a malting floor to a morning on moving water. Row a ferry between two stairs across a tidal ' +
      'river while the stream slides under you: point the bow up into it and crab across, creep up the slack under the ' +
      'bank when you have been set down, and keep clear of the barges and tugs coming down on the tide. The day\'s number ' +
      'picks the river, the boat, the fare, the time of high water, the wind and everyone who comes down to the water.</p>' +
      '<span class="room-go">Take the oars →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('sixty-four jobs', 'sixty-five jobs')
      .replace(/One integer, sixty-four rooms\./, 'At <a href="ferry.html">the Ferry</a> it sets the hour of high water ' +
        'and turns the wind against the tide or with it. One integer, sixty-five rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 65</time>' +
      '<h3>Point her where the stair will be</h3>' +
      '<p>The Maltings took a week and a half and never moved. Added <a href="ferry.html">The Ferry</a>, a morning on ' +
      'moving water: a rowing ferry across a tidal river some time between 1800 and 1879, on one of twelve crossings from ' +
      'Wapping Old Stairs and the Shields to Dartmouth, Polruan and Felixstowe Ferry. The day\'s number picks the river ' +
      'and how wide it is, where its deep channel runs, the boat (a sculler\'s skiff, a pair-oared wherry or the old ' +
      'ferry boat), the fare, the hour of high water, springs or neaps, the wind, a market day, and a fixed run of ' +
      'passengers and vessels for the morning.</p>' +
      '<p>It runs in real time, a minute of the morning every five seconds. Swing the bow and set the pull; the boat\'s ' +
      'track over the ground is its own speed through the water plus a stream that is strongest over the channel and ' +
      'dies away under the banks, rising and falling with the tide. Land on a stair to set people down and take up ' +
      'whoever is waiting, before they lose patience and walk round. Wind against tide raises a chop, tired arms slow ' +
      'the boat, and a barge or a tug that catches you leaves everyone aboard wet and unwilling to pay. At the end the ' +
      'page draws every crossing over the ground, the tide through the morning and the account.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 66: the Tollgate ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="tollgate.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="tollgate.html">Tollgate</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="tollgate.html">Keep this morning\'s gate</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="tollgate.html">' +
      '<span class="room-tag">turnpike</span>' +
      '<h3>The Tollgate</h3>' +
      '<p>From a morning on moving water to a morning standing still while the road comes to you. Keep a turnpike gate: ' +
      'count the horses, measure the wheels, read the weighing engine and the tickets, take exactly what the board says, ' +
      'let the Mail and the funerals through free, and lift the dung on the cart that says it is only muck. The day\'s ' +
      'number paints the board and sends everyone down the road.</p>' +
      '<span class="room-go">Open the toll house →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('sixty-five jobs', 'sixty-six jobs')
      .replace(/One integer, sixty-five rooms\./, 'At <a href="tollgate.html">the Tollgate</a> it paints the board, picks ' +
        'the day of the week and decides which cart of dung is really dung. One integer, sixty-six rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 66</time>' +
      '<h3>Lift the dung</h3>' +
      '<p>The Ferry was all motion. Added <a href="tollgate.html">The Tollgate</a>, a morning keeping a turnpike gate on ' +
      'one of twelve roads from the Great North Road at Stilton to the Carmarthen road at Efail-wen, some time between ' +
      '1770 and 1840. The day\'s number paints the board (so much a coach horse, less a waggon horse on broad wheels and ' +
      'more on narrow, droves by the score, a weighing engine with its limits, and which loads go free), sets the year and ' +
      'so the day of the week and whether the Mail runs yet, and sends a fixed run of travellers down the road.</p>' +
      '<p>It runs in real time. Read what is at the gate, drop the right coins in the till and open, or let them through ' +
      'free. Soldiers, funerals, stone for the road and Sunday churchgoers owe nothing; a churchgoer on a Wednesday does. ' +
      'A ticket from the next gate clears you, yesterday\'s does not, and some of the dung is a skin over sacks of malt. ' +
      'Charge short and the money is gone, overcharge and the trustees\' clerk hears of it, and keep the Mail waiting at ' +
      'your peril. At the end the page draws the morning, settles the account against the rent and shows every toll the ' +
      'board and the till disagreed on.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 67: the Lamplighter ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="lamplighter.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="lamplighter.html">Lamplighter</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="lamplighter.html">Light this evening\'s lamps</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="lamplighter.html">' +
      '<span class="room-tag">street lighting</span>' +
      '<h3>The Lamplighter</h3>' +
      '<p>From a morning standing at a gate to an evening running through the streets. Light every gas lamp in a Victorian ' +
      'district before lighting-up time, with a pole, a plan and the real sunset for that town and date coming down on you. ' +
      'Gusts put out lamps with cracked panes, moon nights take the back streets off the list, and the inspector comes ' +
      'round a quarter of an hour later. At the end the page draws your round beside a good one.</p>' +
      '<span class="room-go">Shoulder the pole →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('sixty-six jobs', 'sixty-seven jobs')
      .replace(/One integer, sixty-six rooms\./, 'At <a href="lamplighter.html">the Lamplighter</a> it lays out the streets ' +
        'and cracks a pane or two, and leaves the sunset to the calendar. One integer, sixty-seven rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 67</time>' +
      '<h3>Before the dark comes down</h3>' +
      '<p>The Tollgate stood still and let the road come to it. Added <a href="lamplighter.html">The Lamplighter</a>, an ' +
      'evening lighting the gas lamps of one district in one of twelve towns from Westminster and Bath to Glasgow and ' +
      'Aberdeen, some time between 1832 and 1897. The day\'s number lays out the streets (a rough grid with some links ' +
      'built over), stands two or three dozen lamps along them, picks the wind and the cracked panes, and decides whether ' +
      'the parish keeps a moon table. The calendar date does the rest: sunset, twilight and the moon are worked out from ' +
      'the sun\'s real position at that town\'s latitude, so a December round in Aberdeen starts before four.</p>' +
      '<p>Click lamps to plan the round; the lamplighter takes the shortest way through the streets to each in turn, and ' +
      'the town darkens around him as he goes, windows coming on and pools of light spreading where he has been. Every ' +
      'lamp on the list must be burning by lighting-up time, and the inspector finds whatever has gone out since. At the ' +
      'end the page draws the route you walked over a good one worked out from the same map, the lamps burning against ' +
      'the failing light, and the account.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 68: the Firebreak ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="firebreak.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="firebreak.html">Firebreak</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="firebreak.html">Fight tonight\'s fire</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="firebreak.html">' +
      '<span class="room-tag">firefighting</span>' +
      '<h3>The Firebreak</h3>' +
      '<p>From lighting the lamps to the night one gets loose. A roof is alight in an eighteenth-century market town and ' +
      'the wind is up. Aim the parish engine where its bucket chain can keep it fed, send the hook crew to pull houses down ' +
      'ahead of the flames, and wait for the engine from the next town. In the morning the page sets your night beside the ' +
      'same fire left alone.</p>' +
      '<span class="room-go">Ring the fire bell →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('sixty-seven jobs', 'sixty-eight jobs')
      .replace(/One integer, sixty-seven rooms\./, 'At <a href="firebreak.html">the Firebreak</a> it lays out a town of ' +
        'thatch, timber and brick, starts a fire in the wrong stable and decides which way the burning thatch will blow. ' +
        'One integer, sixty-eight rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 68</time>' +
      '<h3>Pull it down</h3>' +
      '<p>The Lamplighter carried a small flame round a town to keep it safe. Added <a href="firebreak.html">The ' +
      'Firebreak</a>, the night a flame gets loose: a fire in the small hours in one of twelve market towns from Blandford ' +
      'Forum and Tiverton to Wymondham and Bungay, some time between 1700 and 1789. The day\'s number lays out the town (a ' +
      'main street, a cross street down to the river, a market place and hall, a church in its yard, frontages of thatch, ' +
      'timber and brick, and barns, yards and hay ricks behind), sinks the wells, picks the wind and the hour it backs or ' +
      'veers, and chooses where the fire starts, from several houses upwind of the market, so that left alone it would ' +
      'take a good part of the town but not all of it.</p>' +
      '<p>Fire passes from roof to roof as heat, far faster downwind, and burning thatch is thrown over the streets ahead of ' +
      'it. Houses glow before they catch. The parish engine cools and quenches the block it is aimed at, but only as hard as ' +
      'the bucket chain from the nearest well or the river can feed it; the hook crew pulls down whatever you click, in ' +
      'order, at the parish\'s expense; and a second engine arrives from the next town later in the night. When the last ' +
      'roof is out the page runs the same fire again with nobody out of bed, and shows the two towns at first light, the ' +
      'roofs alight minute by minute, and the vestry\'s account.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 69: the Icehouse ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="icehouse.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="icehouse.html">Icehouse</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="icehouse.html">Fill this winter\'s ice house</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="icehouse.html">' +
      '<span class="room-tag">a winter\'s work</span>' +
      '<h3>The Icehouse</h3>' +
      '<p>From one night of too much heat to a whole winter spent hoarding cold. Watch the estate pond freeze night by ' +
      'night and decide each day whether to send the gang out to cut, or wait for thicker ice and risk a thaw. Thin, wet ' +
      'ice melts all summer. In September the page sets your year beside one planned knowing all the weather.</p>' +
      '<span class="room-go">Read the glass →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('sixty-eight jobs', 'sixty-nine jobs')
      .replace(/One integer, sixty-eight rooms\./, 'At <a href="icehouse.html">the Icehouse</a> it chooses a winter, ' +
        'freezes a pond a night at a time and decides who is coming to dinner in August. One integer, sixty-nine rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 69</time>' +
      '<h3>Put by the cold</h3>' +
      '<p>The Firebreak was one night of too much heat. Added <a href="icehouse.html">The Icehouse</a>, a winter on a ' +
      'country estate near one of twelve towns from Tavistock and Blandford to Hexham and Perth, some time between 1780 and ' +
      '1879. The day\'s number picks a hard, ordinary or mild winter with its cold spells, thaws and snow, the pond and the ' +
      'springs that keep its ice thin, the gang and their wages, the size of the ice house, and the summer to come: hot ' +
      'spells, whether the family goes up to town for the Season, and the ball or dinner that will make a hole in the store in a ' +
      'day.</p>' +
      '<p>Ice thickens on the pond as the square root of the frost added up night by night, and goes again in a thaw. From ' +
      'the first of December you choose each day to cut and cart the thickest squares or to wait; the barometer gives a ' +
      'hint of tomorrow, and nobody works on a Sunday. Thin ice and ice cut in a thaw take more room and melt faster. After ' +
      'the tenth of March the merchant offers Norway ice, if it is 1822 or later, and then the year runs to Michaelmas. The ' +
      'page charts the store against the cheapest of a family of plans made knowing the whole year\'s weather, and adds ' +
      'up wages, Norway ice and what the kitchen had to fetch from town.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 70: the Water Meadow ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="meadow.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="meadow.html">Meadow</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="meadow.html">Drown this winter\'s meadow</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="meadow.html">' +
      '<span class="room-tag">a winter\'s work</span>' +
      '<h3>The Water Meadow</h3>' +
      '<p>From hoarding the cold to keeping it off. Flood a chalk-valley meadow bed by bed from December to March, so a thin ' +
      'sheet of spring water keeps the grass growing through the frost. Leave a bed under too long and it goes sour; leave ' +
      'it dry in a hard frost and the grass browns. In March the ewes come down, and the meadow has to feed them.</p>' +
      '<span class="room-go">Draw the first hatch →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('sixty-nine jobs', 'seventy jobs')
      .replace(/One integer, sixty-nine rooms\./, 'At <a href="meadow.html">the Water Meadow</a> it chooses a river and a ' +
        'winter, sends rain up on the downs and counts the ewes. One integer, seventy rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 70</time>' +
      '<h3>Keep the water moving</h3>' +
      '<p>The Icehouse spent a winter hoarding cold. Added <a href="meadow.html">The Water Meadow</a>, a winter spent keeping ' +
      'it off: a floated meadow on one of twelve chalk streams from the Wylye at Wilton and the Test at Wherwell to the ' +
      'Kennet at Hungerford and the Piddle at Puddletown, some time between 1780 and 1859. The day\'s number picks a hard, ' +
      'ordinary or mild winter with its frosts, mild spells and rain up on the downs, the eight beds off the main carrier ' +
      'and their acres, how much water the river will spare, the flock that comes down in March and the days it must be ' +
      'fed, and the price of hay.</p>' +
      '<p>Each day you draw or drop the hatch on each bed. The carrier fills the nearest beds first, so open too many and ' +
      'the water never reaches the bottom of the last ones. Grass under a thin, moving sheet keeps growing, faster on the ' +
      'thick water after rain; a bed left under too long goes sour, quickly in mild weather and slowly in frost, and a bed ' +
      'left dry, or under too thin a sheet, is browned by a hard frost. On the sixteenth of March the ewes go in, and the ' +
      'page sets your winter beside the drowner\'s rule worked on the same weather, every hatch open, and the meadow left ' +
      'dry, with the shepherd\'s account of grass, keep and hay.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 71: the Decoy ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="decoy.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="decoy.html">Decoy</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="decoy.html">Work this season\'s decoy</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="decoy.html">' +
      '<span class="room-tag">a season\'s patience</span>' +
      '<h3>The Decoy</h3>' +
      '<p>From the sheep to the fowl. A pond hidden in a wood, netted pipes curving away from it, and a little dog the ' +
      'wild duck will follow anywhere. Each morning read the wind and work the pipe that looks into it, or keep away and ' +
      'let the pond fill. Go to the wrong pipe and the whole pond smells you.</p>' +
      '<span class="room-go">Send the dog in →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('seventy jobs', 'seventy-one jobs')
      .replace(/One integer, seventy rooms\./, 'At <a href="decoy.html">the Decoy</a> it lays out the pipes, sets the ' +
        'wind and sends the frost that brings the fowl over the sea. One integer, seventy-one rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 71</time>' +
      '<h3>Work the pipe that looks into the wind</h3>' +
      '<p>The Water Meadow spent a winter feeding sheep. Added <a href="decoy.html">The Decoy</a>, the same winter spent on ' +
      'the wild fowl: a duck decoy at one of twelve real decoys from Borough Fen and Ashby to Nacton, Steeple and Orielton, ' +
      'some time between 1800 and 1879. The day\'s number lays out four to six netted pipes round the pond, names the dog, ' +
      'and runs the weather from November to the end of January: the wind and its strength, the frosts that bring fowl ' +
      'over from the Continent, the mornings a punt-gun goes off beyond the wood, and the price at Leadenhall.</p>' +
      '<p>Each morning you read the vane and choose a pipe, or keep away. Fowl swim up after the dog and rise into the ' +
      'wind, so only a pipe the wind blows down will take them; work one with the wind at your back and the pond smells ' +
      'you and half of it goes. Every drive makes the fowl that stay warier, and only quiet days settle them, so a worked ' +
      'pond empties and a quiet one fills. At the end of January the page sets your season beside the decoyman\'s rule, ' +
      'the best pipe worked every day, and one pipe worked whatever the wind.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 72: the Lambing Fold ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="lambing.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="lambing.html">Lambing</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="lambing.html">Keep this spring\'s lambing fold</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="lambing.html">' +
      '<span class="room-tag">six weeks of nights</span>' +
      '<h3>The Lambing Fold</h3>' +
      '<p>From the fowl to the flock. A fold of hurdles on the down, a row of thatched pens and a hut on wheels. Each ' +
      'evening look at the sky and the ewes and choose how many times to go out with the lantern. A lamb born into a frost ' +
      'has to be found; a shepherd who never sleeps finds nothing.</p>' +
      '<span class="room-go">Light the lantern →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('seventy-one jobs', 'seventy-two jobs')
      .replace(/One integer, seventy-one rooms\./, 'At <a href="lambing.html">the Lambing Fold</a> it decides which ewe ' +
        'lambs at two in the morning, and whether it freezes. One integer, seventy-two rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 72</time>' +
      '<h3>Go out with the lantern, and sleep when you can</h3>' +
      '<p>The Decoy spent a winter waiting on the wild fowl. Added <a href="lambing.html">The Lambing Fold</a>, the end of ' +
      'that winter: six weeks of nights in a downland lambing fold at one of twelve sheep countries from Ditchling and ' +
      'Stockbridge to Cerne Abbas, Romney Marsh, the Cotswolds and the Long Mynd, some time between 1820 and 1879. The ' +
      'day\'s number picks the breed, the size of the flock and how many thatched pens the fold has, the weather of every ' +
      'night, and the night and hour each ewe lambs, single or twins, and whether the lamb comes the wrong way.</p>' +
      '<p>Each evening you see the sky and count the ewes that look close, and choose from none to four rounds of the ' +
      'fold. A lamb found soon is rubbed dry and penned; one left in a frost or a wet night may be dead by dawn, and a ' +
      'lamb laid wrong needs a hand within the hour. A full night\'s sleep sets the shepherd up again and every extra ' +
      'round wears him down, until he walks past the ewe he came to find. A strip shows last night hour by hour, and at ' +
      'the end the page sets your lambs per hundred ewes beside the shepherd\'s rule, four rounds every night, one round ' +
      'every night, and sleeping every night through.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 73: the Sheepwash ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="sheepwash.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="sheepwash.html">Sheepwash</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="sheepwash.html">Wash and clip this June\'s flock</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="sheepwash.html">' +
      '<span class="room-tag">five weeks of June</span>' +
      '<h3>The Sheepwash</h3>' +
      '<p>From the lambing fold to the river. Wash the flock in the pool, let the yolk rise back into the wool, and have ' +
      'the shearing gang clip it on the days they are booked to you. Clip too soon and the fleece is harsh and light; ' +
      'wait too long and it is dirty again, or the fly has found it. And a night\'s thunder can put the river over the pool.</p>' +
      '<span class="room-go">Into the pool →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('seventy-two jobs', 'seventy-three jobs')
      .replace(/One integer, seventy-two rooms\./, 'At <a href="sheepwash.html">the Sheepwash</a> it decides when the ' +
        'thunder puts the river over the pool, and which week the gang comes. One integer, seventy-three rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 73</time>' +
      '<h3>Wash ten days afore the shears</h3>' +
      '<p>The Lambing Fold kept the flock through the spring nights. Added <a href="sheepwash.html">The Sheepwash</a>, the ' +
      'end of that year\'s work on it: five weeks of June at a sheepwash on one of twelve rivers, from the Wye at ' +
      'Ashford-in-the-Water and the Coln at Bibury to the Ure at Hawes, the Greta at Keswick and the Tweed at Kelso, some ' +
      'time between 1830 and 1879. The day\'s number picks the breed, the flock, how many hands can wash in a day, the ' +
      'shearing gang and the days it is booked to you, the price of wool that year, and every day\'s weather and the ' +
      'river that answers to it.</p>' +
      '<p>Each morning you see the sky and the river and choose to wash a batch, have the gang shear what is ready, do ' +
      'both, or leave them. A fleece needs three days out of the pool to dry and is at its best from a week to a ' +
      'fortnight; clip it sooner and it is harsh and light, later and it is dirty again. The gang will not shear a wet ' +
      'sheep, the pool cannot be worked when the river is over it, and warm days bring the fly to anything still in its ' +
      'wool. A strip shows the five weeks day by day, and at the end the page sets your clip beside the farmer\'s rule ' +
      'and a farmer in a hurry, on the same flock and the same weather.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 74: the Hop Garden ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="hopgarden.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="hopgarden.html">Hop Garden</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="hopgarden.html">Get this September\'s hops in</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="hopgarden.html">' +
      '<span class="room-tag">four weeks of September</span>' +
      '<h3>The Hop Garden</h3>' +
      '<p>From the June wash to the September picking. A farm\'s gardens of Golding, Fuggle, Grape and Colegate come ripe ' +
      'in their own weeks, and every morning you choose which one the pickers strip. Too early and it dries light; a week ' +
      'late and it browns and shatters. Watch the glass: a warm wet spell lets the mould in, and a gale can lay a garden flat in a night.</p>' +
      '<span class="room-go">Into the gardens →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('seventy-three jobs', 'seventy-four jobs')
      .replace(/One integer, seventy-three rooms\./, 'In <a href="hopgarden.html">the Hop Garden</a> it decides which ' +
        'gardens come ripe in the same week, and the night the glass goes down. One integer, seventy-four rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 74</time>' +
      '<h3>When they rustle and leave the yellow on your fingers</h3>' +
      '<p>The Sheepwash took the wool off in June. Added <a href="hopgarden.html">The Hop Garden</a>, the other harvest of ' +
      'the southern counties: four weeks of September picking on a farm in one of twelve hop parishes, from Goudhurst, ' +
      'Yalding and Faversham to Bodiam, Farnham, Bromyard and Tenbury, some time between 1850 and 1899. The day\'s number ' +
      'lays out four to seven gardens with their varieties, acres and the day each comes ripe, brings the pickers down on ' +
      'the hopping trains at so many bushels to the shilling, builds the oast with its kilns, sets the price of hops, and ' +
      'runs the weather: the rain, the close muggy days that let the mould in, and the gales.</p>' +
      '<p>Each morning you read the sky and the glass and send the pickers to one garden, or stand them down and lose a ' +
      'few families to the next farm. A strip shows every garden\'s ripeness day by day with its best window outlined, so ' +
      'you can see three of them coming on together and only one set of bins. At the end the page sets your season ' +
      'beside the bailiff\'s rule, ripest first, and picking the gardens in turn, on the same farm and the same weather.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 75: the Cider Mill ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="cidermill.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="cidermill.html">Cider Mill</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="cidermill.html">Make this autumn\'s cider</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="cidermill.html">' +
      '<span class="room-tag">five weeks to Martinmas</span>' +
      '<h3>The Cider Mill</h3>' +
      '<p>From the hop picking to the apple harvest. The orchards drop Redstreak, Kingston Black and Foxwhelp into the ' +
      'grass, and every day you choose to gather or to grind. Tump the fruit to sweat a fortnight before the horse goes ' +
      'round the mill; leave it lying and the grass rots it, and a clear night brings the frost.</p>' +
      '<span class="room-go">Into the orchard →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('seventy-four jobs', 'seventy-five jobs')
      .replace(/One integer, seventy-four rooms\./, 'At <a href="cidermill.html">the Cider Mill</a> it decides which ' +
        'orchards come down together, and the clear night the frost gets into the grass. One integer, seventy-five rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 75</time>' +
      '<h3>Till you can push your thumb in</h3>' +
      '<p>The Hop Garden got the hops in in September. Added <a href="cidermill.html">The Cider Mill</a>, the harvest after ' +
      'it: five weeks of October and November on a cider farm in one of twelve cider parishes, from Much Marcle, Dymock ' +
      'and Ombersley to Kingsbury Episcopi, Wedmore, Whimple and Stoke Gabriel, some time between 1840 and 1899. The ' +
      'day\'s number plants three to five orchards with the apples of that country and the week each comes down, finds ' +
      'the women to gather, sizes the horse mill and press in the yard, sets the price of cider, and runs the weather of ' +
      'every day and night: the rain, the gales that shake the trees, and the clear nights that bring the frost.</p>' +
      '<p>One crew, one job a day: gather in an orchard, or grind and press the oldest tumps. Fruit in the grass rots and ' +
      'frosts; fruit in the yard needs a week or more to sweat before it makes good cider, and goes bad after three. The ' +
      'canvas shows the trees emptying, the tumps turning from green to russet, and the horse going round the stone on ' +
      'pressing days, and at Martinmas the page sets your cellar beside the old cider maker\'s rule and gathering and ' +
      'pressing by turns, on the same orchards and the same weather.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 76: the Threshing Barn ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="threshing.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="threshing.html">Threshing</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="threshing.html">Thresh this winter\'s corn</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="threshing.html">' +
      '<span class="room-tag">Martinmas to Lady Day</span>' +
      '<h3>The Threshing Barn</h3>' +
      '<p>After the cider, the corn. Ricks of wheat, barley, oats and beans stand in the yard, the rats eat them all ' +
      'winter, and the men beat them out on the barn floor with flails a few quarters a week. Choose the rick, choose ' +
      'the week to sell, find the rent by Christmas, and decide whether to let the threshing machine in.</p>' +
      '<span class="room-go">Onto the barn floor →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('seventy-five jobs', 'seventy-six jobs')
      .replace(/One integer, seventy-five rooms\./, 'At <a href="threshing.html">the Threshing Barn</a> it decides ' +
        'whether corn rises or falls towards spring, and the week the snow shuts the roads to market. One integer, seventy-six rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 76</time>' +
      '<h3>Wheat first, for the rent</h3>' +
      '<p>The Cider Mill ended at Martinmas, when the men were wanted for the threshing. Added <a href="threshing.html">The ' +
      'Threshing Barn</a>, that threshing: nineteen weeks from Martinmas to Lady Day on a corn farm in one of twelve arable ' +
      'parishes, from Great Coxwell and Cressing to Holkham, Sledmere and Bishop\'s Cleeve, some time between 1820 and ' +
      '1869. The day\'s number stacks three to five ricks of wheat, barley, oats and beans in the yard, some on staddle ' +
      'stones, finds the men to thresh them, books the travelling threshing machine to the parish, sets the rent, and ' +
      'runs the winter and the corn market week by week: frosts that drive the rats into the ricks, snow and floods that ' +
      'shut the roads, and a trade that climbs, sinks or wanders.</p>' +
      '<p>One floor, so one rick a week; sell whatever is threshed at that week\'s price whenever the roads are open. The ' +
      'canvas shows the flails swinging, the ricks going down, the sacks piling in the granary and the machine and its ' +
      'horses when you hire it, with the winter\'s prices drawn underneath; and at Lady Day the page sets your winter ' +
      'beside the old farmer\'s way and selling as you go, on the same ricks and the same market. In 1830, the winter of ' +
      'the Swing riots, no machine comes at all.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 77: the Seed Field ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="sowing.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="sowing.html">Sowing</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="sowing.html">Sow the spring corn</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="sowing.html">' +
      '<span class="room-tag">Lady Day into May</span>' +
      '<h3>The Seed Field</h3>' +
      '<p>After the threshing, the sowing. Three or four fields of clay, loam, chalk or sand, each drying at its own pace, ' +
      'and one team to sow them a field a week. Wait for the ground to crumble in the hand, beat the frost and the rooks, ' +
      'and decide whether the drill is worth its hire.</p>' +
      '<span class="room-go">Into the field →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('seventy-six jobs', 'seventy-seven jobs')
      .replace(/One integer, seventy-six rooms\./, 'At <a href="sowing.html">the Seed Field</a> it decides which field dries ' +
        'first and the week the frost finds the young barley. One integer, seventy-seven rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 77</time>' +
      '<h3>When the ground crumbles in the hand</h3>' +
      '<p>The Threshing Barn ended at Lady Day. Added <a href="sowing.html">The Seed Field</a>, the spring that follows: ' +
      'eight weeks of sowing barley and oats from Lady Day on a farm in one of twelve corn parishes, from Burwell and ' +
      'Wymondham to Aldbourne and Hunmanby, some time between 1820 and 1869. The day\'s number lays out three or four ' +
      'fields of heavy clay, loam, thin chalk or light sand, picks a kind, wet, dry or late and cold spring, books the ' +
      'drill man to the parish for a week or two (or not at all), and sets the price of corn.</p>' +
      '<p>One team, so one field a week. Each field dries at its own pace: sow it sticky and the seed rots, sow it dry and ' +
      'it waits for rain, sow it cold or late and the crop never catches up, and the rooks follow whoever broadcasts by ' +
      'hand unless a crow-boy is paid to walk the field. The canvas shows the fields darkening and drying, the sower ' +
      'crossing them and the corn coming up green, with the spring\'s rain, warmth and frosts drawn underneath; at the end ' +
      'the page sets your spring beside sowing by the calendar, waiting on the soil, and the best anyone could have done ' +
      'knowing the weather.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 78: the Charcoal Pitch ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="charcoal.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="charcoal.html">Charcoal</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="charcoal.html">Mind the charcoal pitch</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="charcoal.html">' +
      '<span class="room-tag">two days and nights</span>' +
      '<h3>The Charcoal Pitch</h3>' +
      '<p>From the field into the wood. A mound of cordwood buried under turf, lit down the middle, and eight vents round ' +
      'its foot. Read the smoke, open and shut them, stake the hurdles against the wind, throw turf on the cover when it ' +
      'blows, and have it charred before the carts come.</p>' +
      '<span class="room-go">Into the coppice →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('seventy-seven jobs', 'seventy-eight jobs')
      .replace(/One integer, seventy-seven rooms\./, 'At <a href="charcoal.html">the Charcoal Pitch</a> it decides how dry ' +
        'the wood was stacked and which way the wind goes round in the night. One integer, seventy-eight rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 78</time>' +
      '<h3>Reading the smoke</h3>' +
      '<p>The Seed Field stayed out in the open. Added <a href="charcoal.html">The Charcoal Pitch</a>, which goes into the ' +
      'wood: two or three days and nights minding a charcoal pitch in one of twelve coppice woods, from Wyre Forest, Dean ' +
      'and Ashdown to High Furness, the Blean and the Duddon valley, some time between 1760 and 1849. The day\'s number ' +
      'stacks eight to sixteen cords of oak, ash, beech, birch, hazel or mixed coppice (alder, if the gunpowder mill is ' +
      'buying), decides whether it was cut green or stacked two summers, finds the buyer (the ironmaster, the smiths, the ' +
      'hop growers or the powder mill) and his price, sets the hour his carts come, and blows the weather for the whole burn: ' +
      'settled, a wind going round the compass, squalls and showers, or a gale on the second night.</p>' +
      '<p>The pitch burns as eight sides, each at its own pace. Every open vent, and every gust on to a vent, lets air into ' +
      'that side: it chars faster, but a hot burn eats wood to ash, and too much air at once blows the cover and lets the ' +
      'flame in until you patch it. The only way to see inside is the smoke, thick white while the wood sweats, yellow-grey ' +
      'while it chars and thin blue when that side is done and wants shutting down. When the pitch is drawn the page sets ' +
      'your coal beside a pitch left to itself and the old collier\'s rules, on the same wood and the same weather.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 79: the Hedge ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="hedge.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="hedge.html">Hedge</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="hedge.html">Lay the hedge</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="hedge.html">' +
      '<span class="room-tag">three winter days</span>' +
      '<h3>The Hedge</h3>' +
      '<p>Out of the wood and on to its edge. A chain of hedge grown up into thin trees, with daylight under it and the ' +
      'stock due in by Lady Day. Cut each stem to a hinge and lay it along the line, have the elder out, keep one good ' +
      'tree, stake and bind, and keep the brittle wood for a day without frost.</p>' +
      '<span class="room-go">Take up the billhook →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('seventy-eight jobs', 'seventy-nine jobs')
      .replace(/One integer, seventy-eight rooms\./, 'At <a href="hedge.html">the Hedge</a> it decides which stems are ' +
        'hazel and which blackthorn, and whether the frost comes on the day you meant to lay. One integer, seventy-nine rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 79</time>' +
      '<h3>A good hinge</h3>' +
      '<p>The Charcoal Pitch was in the wood. Added <a href="hedge.html">The Hedge</a>, on its edge: three short days in ' +
      'December, January or February laying one chain of overgrown hedge, in one of eight counties and its own style, from ' +
      'the Midland bullock hedges of Leicestershire and Northamptonshire to the South of England, the Welsh Border, ' +
      'Derbyshire, Westmorland and the North Riding, some time between 1790 and 1899. The day\'s number grows sixteen stems ' +
      'of hawthorn, blackthorn, hazel, maple, ash, oak, elder and dead wood, decides whether the farmer turns cattle or sheep ' +
      'into the field, leaves a bundle of stakes and binders at the gate, and sends an open, a hard or a mixed winter.</p>' +
      '<p>Every stem is a choice: lay it with a thin, a good or a thick hinge, cut it out for stakes and binders and let the ' +
      'stool shoot, or keep it as a hedgerow tree. Thin hinges bend but may die; thick ones split and stand up, leaving the ' +
      'bottom open; brittle wood snaps in a hard frost. Under the hedge, eleven bars show how thick the bottom is growing. ' +
      'At the end a judge\'s card sets your chain beside an old hedger\'s on the same stems and the same weather, and ' +
      'beside the hedge left alone.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 80: the Plough ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="plough.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="plough.html">Plough</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="plough.html">Turn the stubble</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="plough.html">' +
      '<span class="room-tag">Plough Monday to Candlemas</span>' +
      '<h3>The Plough</h3>' +
      '<p>After the hedge, the field behind it. Eighteen working days to turn a field of stubble so the frost can get into ' +
      'it: plough shallow, fair or deep, rest the team, or take the share to the smith, and never plough clay wet ' +
      'unless you have to.</p>' +
      '<span class="room-go">Take the plough handles →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('seventy-nine jobs', 'eighty jobs')
      .replace(/One integer, seventy-nine rooms\./, 'At <a href="plough.html">the Plough</a> it decides what soil lies under ' +
        'the stubble and which January mornings the ground is iron. One integer, eighty rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 80</time>' +
      '<h3>The frost is the best ploughman</h3>' +
      '<p>The Hedge was laid in the dead of winter. Added <a href="plough.html">The Plough</a>, which starts on Plough Monday, ' +
      'the first Monday after Twelfth Day, and runs eighteen working days to Candlemas: one field of eight to twelve acres of ' +
      'wheat stubble to turn before spring, in one of ten counties from Essex, Suffolk and Laxton clay to Norfolk sand, ' +
      'Wiltshire and Wold chalk and Lincolnshire loam, some time between 1800 and 1879. The day\'s number picks the soil, ' +
      'the team (a pair, three horses at length, or four Sussex oxen), the plough, how wet the ground starts and every ' +
      'day\'s weather of an open, hard or mixed winter.</p>' +
      '<p>Each working day is one choice: plough shallow, at a fair depth or deep, rest the team, or take the share to the ' +
      'smith. Clay ploughed wet comes off the mouldboard in slices that set like brick; a tired team walks slow and crooked; ' +
      'a blunt share tears the slice; and every hard frost that falls on a land after it is turned crumbles it for the ' +
      'barley. The canvas draws the field from above, stubble going under furrow by furrow and frost-mould whitening the ' +
      'early lands, over a calendar of the weather and what you did. At Candlemas the page sets your field beside ploughing ' +
      'every day the ground allows and beside an old ploughman\'s rules, on the same soil and the same winter.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 81: the Water Meadow ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="watermeadow.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="watermeadow.html">Water Meadow</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="watermeadow.html">Open the hatches</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="watermeadow.html">' +
      '<span class="room-tag">Christmas to the first bite</span>' +
      '<h3>The Water Meadow</h3>' +
      '<p>While the clay is ploughed for the frost, the chalk valleys keep it off. Ten weeks to float a thin sheet of ' +
      'moving river water over six beds of grass: open too few hatches and the frost burns it, leave the water standing ' +
      'and it goes sour, open too many on a low river and none of them gets enough.</p>' +
      '<span class="room-go">Pull up the hatch boards →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('eighty jobs', 'eighty-one jobs')
      .replace('One integer, eighty rooms.', 'At <a href="watermeadow.html">the Water Meadow</a> it decides how high the ' +
        'river runs and which weeks the downs go white. One integer, eighty-one rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 81</time>' +
      '<h3>Water that stands is water that rots</h3>' +
      '<p>The Plough turned the clay so the frost could get into it. Added <a href="watermeadow.html">The Water Meadow</a>, ' +
      'which goes down into the chalk valleys where the frost is kept out: ten weeks from the Monday after Christmas to the ' +
      'first week of March in a floated meadow on the Wylye, the Hampshire Avon, the Test, the Itchen, the Dorset Frome, ' +
      'the Piddle or the Kennet, some time between 1770 and 1880. The day\'s number picks the valley, the meadow and its six ' +
      'beds, the size of the flock waiting on the downs, and every week\'s weather and river.</p>' +
      '<p>Each week you set the hatches, bed by bed, and let the week run. Chalk-spring water is warmer than the air, so grass ' +
      'under a moving sheet keeps growing through a frost and takes silt from a flood; but the river only covers so many ' +
      'beds, water left standing brings up a white scum, a bed shut in a hard frost is burnt black, and carriers choke ' +
      'with silt and can only be dug out dry. The canvas draws the meadow from above, hatches, carriers, sheen, scum and ' +
      'all, over a calendar of the weather and the river. In March the page counts the ewe-days of first bite and sets ' +
      'them beside an old drowner\'s rules and beside never drowning the meadow at all, on the same winter.</p>' +
    '</li>'), log.firstChild);
})();

/* ---------- Change 82: the Frost Fair ----------
   Announced the same way as the rooms above, and runs after them, so it lands in front of them. */
(function () {
  'use strict';
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  if (document.querySelector('a.room[href="frostfair.html"]')) return;

  var nav = document.querySelector('.nav-links');
  if (nav) nav.appendChild(el('<a href="frostfair.html">Frost Fair</a>'));

  var cta = document.querySelector('.cta-row');
  if (cta) {
    var first = cta.querySelector('.btn:not(.ghost)');
    if (first) first.classList.add('ghost');
    cta.insertBefore(el('<a class="btn" href="frostfair.html">Walk out onto the ice</a>'), cta.firstChild);
  }

  var rooms = document.querySelector('#rooms .rooms');
  if (rooms) rooms.insertBefore(el(
    '<a class="room" href="frostfair.html">' +
      '<span class="room-tag">However long the frost holds</span>' +
      '<h3>The Frost Fair</h3>' +
      '<p>The Thames has frozen above London Bridge and the town has walked out onto it. A waterman with no fares, one booth ' +
      'and four stretches of ice: pitch where the crowd is, buy in for the day, and at every dusk decide whether to leave the ' +
      'booth standing or carry it ashore before one soft night sends it down the river.</p>' +
      '<span class="room-go">Pitch a booth on the river →</span>' +
    '</a>'), rooms.firstChild);

  var after = document.querySelector('#seed .afterword');
  if (after) {
    after.innerHTML = after.innerHTML
      .replace('eighty-one jobs', 'eighty-two jobs')
      .replace('One integer, eighty-one rooms.', 'At <a href="frostfair.html">the Frost Fair</a> it decides how long the ' +
        'Thames stays frozen and which night the tide takes it back. One integer, eighty-two rooms.');
  }

  var log = document.querySelector('#log .log');
  if (log) log.insertBefore(el(
    '<li>' +
      '<time>Change 82</time>' +
      '<h3>A street for a fortnight, gone in a night</h3>' +
      '<p>The Water Meadow kept the frost off the grass. Added <a href="frostfair.html">The Frost Fair</a>, which goes to the ' +
      'one place a hard enough winter could stop: the Thames above old London Bridge, whose narrow arches and starlings held ' +
      'the river back until it froze from bank to bank. The day\'s number picks the winter (the Great Frost of 1683&ndash;84, ' +
      '1716, 1740, 1789 or the last fair in 1814), the waterman, his trade (hot purl and gin, gingerbread and toys, or a ' +
      'printing press selling names printed on the river), how thick the ice starts, every day\'s weather, and the day the ' +
      'thaw sets in.</p>' +
      '<p>Each day you choose one of four stretches of ice, from the thick, quiet ice at Temple Stairs to the crowds of ' +
      'Freezing Street, the soft Queenhithe channel and the floes jammed against the Bridge, buy in stock and trade. Half of ' +
      'each day\'s weather falls after dark, so leaving the booth standing is a bet on tomorrow; the watermen\'s reading of ' +
      'the evening sky is right three times in four. The canvas draws the frozen river from above, booths, bridge and open ' +
      'water, over a calendar of the fair. When the ice has gone the page sets your takings beside an old waterman\'s rules ' +
      'and beside never going on the ice at all, on the same frost.</p>' +
    '</li>'), log.firstChild);
})();
