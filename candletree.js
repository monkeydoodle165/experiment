/* Drift — The Candle Tree
   Christmas Eve, some time in the nineteenth century, with real candles on a real fir. The player clips a box of
   candles on to the boughs, lights them, rings the bell for the family to come in, and keeps the tree alight (and
   not alight) until bedtime. Every flame sends up a plume of hot air; every cluster of needles above it warms
   towards the point where it browns, then smoulders, then catches. Drafts from the door lean the flames, candles
   flare as they gutter, and a dry tree catches far sooner than a fresh one. You have one pair of hands: a taper,
   a snuffer, and a wet sponge on a stick. The day's number picks the house, the year, the tree, how long ago it
   was cut, the candles, the length of the evening and who comes through the door. */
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
    var h = s ^ 0x7ce1d1e5;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x3a7f1) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function pick(R, a) { return a[Math.floor(R() * a.length)]; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- constants ---------- */
  var CW = 640, CH = 600;
  var PX = 2.6;               // canvas pixels per centimetre
  var CX = 320;               // trunk
  var TABLE = 532;            // table top
  var G = 0.8, COOL = 0.33;   // heating gain and cooling rate (per second): steady heat = 2.4 x plume
  var CANDLE_H = 21;          // a new candle, px (8 cm)
  var SMOULDER_T = 2.5;       // seconds smouldering before it bursts into flame
  var BURN_T = 4.5;           // seconds of open flame before the whole tree goes
  var EVE_SECONDS = 110;      // real seconds for the evening at normal speed
  var HAND = { light: 0.7, snuff: 0.45, sponge: 1.0 };

  /* ---------- the world ---------- */
  var PLACES = [
    ['a merchant\u2019s parlour in Leipzig', 1838, 1862, 'The double doors of the best room have been locked since dinner. Behind them the tree stands on a side table, and the children have been told to wait in the kitchen for the bell.'],
    ['a pastor\u2019s house outside Strasbourg', 1840, 1868, 'Alsace was dressing firs for Christmas before almost anyone. This one came down from the Vosges on the carrier\u2019s cart and stands by the stove.'],
    ['a farmhouse in Lancaster County, Pennsylvania', 1848, 1885, 'The tree was cut from the woodlot and stands on the kitchen table, hung with cookies, apples and paper cornucopias for the children to take down.'],
    ['a terraced house in Manchester', 1858, 1895, 'The illustrated papers have made the German tree fashionable, and this one came from the market on Shudehill. The front room is opened up once a year.'],
    ['a timber house above the harbour in Bergen', 1868, 1905, 'The ship\u2019s-chandler next door sold the candles; the tree came over the fjord on a boat. The family will join hands and walk round it singing.'],
    ['a flat off the Ringstrasse in Vienna', 1862, 1900, 'The drawing room has been shut all day while the tree was dressed. The parquet has been polished, which does nothing for the drafts under the doors.'],
    ['a stone house in Fredericksburg, Texas', 1852, 1895, 'There are no firs here, so this is a cedar brought in from the hills and dressed the way the grandparents did it in Nassau.']
  ];
  var TREES = [
    { name: 'Norway spruce', note: 'bushy and cheap, but drops its needles as soon as it dries', tiers: [7, 9], droop: 0.22, dry: 1.3, col: ['#1d4630', '#285a3b', '#163a27', '#2f6a45'], len: 6 },
    { name: 'silver fir', note: 'flat, stiff boughs that hold their needles for weeks', tiers: [6, 8], droop: 0.09, dry: 0.7, col: ['#1b4a3d', '#286350', '#123428', '#33745d'], len: 5 },
    { name: 'Scots pine', note: 'long blue-green needles, open and airy, sticky with resin', tiers: [6, 7], droop: 0.15, dry: 1.05, col: ['#36573a', '#476b45', '#284430', '#557a50'], len: 9 }
  ];
  var CANDLES = [
    { name: 'beeswax', note: 'bright, slow and honey-scented', life: [55, 72], f: 0.95, cols: ['#e8c36a', '#e2b95a', '#edcc7c'] },
    { name: 'stearin', note: 'white, hard and clean-burning', life: [44, 60], f: 1.0, cols: ['#f3efe4', '#ece6d6', '#f7f3ea'] },
    { name: 'paraffin', note: 'cheap and coloured, quick, with a taller flame', life: [32, 46], f: 1.15, cols: ['#d9534f', '#e8d35a', '#5b8fd9', '#f0f0e8', '#e48ab0'] }
  ];
  var WHO = [
    'The children come tumbling in',
    'Grandmother arrives with the cold still on her coat',
    'The neighbours look in with their lantern',
    'The maid comes through with the punch',
    'Father opens a window; the room is too hot',
    'The carol singers are at the front door',
    'Uncle goes out for more coal',
    'A late parcel comes, and the door is left open',
    'The little one runs out to fetch the dog'
  ];

  function build(seed) {
    var R = rng(seed);
    var pl = pick(R, PLACES), tr = pick(R, TREES), cd = pick(R, CANDLES);
    var W = {
      place: pl[0], blurb: pl[3], year: int(R, pl[1], pl[2]),
      tree: tr, cand: cd,
      days: int(R, 3, 21),
      box: int(R, 10, 16),
      E: int(R, 36, 58)
    };
    if (W.year < 1850 && cd.name === 'paraffin') W.cand = cd = CANDLES[0];
    W.ign = clamp(1.0 - 0.022 * (W.days - 3) * tr.dry, 0.55, 1.0);

    // who comes through the door, and when
    var k = int(R, 3, 6), times = [], tries = 0;
    while (times.length < k && tries++ < 200) {
      var t = 3 + R() * (W.E - 7);
      if (times.every(function (u) { return Math.abs(u - t) > 4.5; })) times.push(t);
    }
    times.sort(function (a, b) { return a - b; });
    var whos = WHO.slice();
    W.events = times.map(function (t, i) {
      var w = i === 0 ? whos.splice(0, 1)[0] : whos.splice(1 + Math.floor(R() * (whos.length - 1)), 1)[0];
      return { t: t, dir: R() < 0.5 ? -1 : 1, s: 0.45 + R() * 0.55, dur: 1.2 + R() * 2.2, who: w };
    });

    // the tree
    var n = int(R, tr.tiers[0], tr.tiers[1]);
    var top = 84, bottom = 512, maxR = int(R, 182, 214);
    W.top = top - 26;
    var branches = [], nodes = [], clips = [];
    for (var ti = 0; ti < n; ti++) {
      var fr = ti / n;
      var yt = bottom - (bottom - top) * fr + (R() - 0.5) * 10;
      var base = maxR * Math.pow(1 - fr, 1.05) + 14;
      for (var side = -1; side <= 1; side += 2) {
        for (var j = 0; j < 2; j++) {
          var L = base * (j ? 0.62 + R() * 0.22 : 0.86 + R() * 0.26);
          var y0 = yt - j * (11 + R() * 7);
          var dr = L * tr.droop * (0.8 + R() * 0.5);
          var br = { side: side, L: L, y0: y0, dr: dr, back: j === 1, nodes: [] };
          for (var i = 0; i < 7; i++) {
            var s = 0.16 + i * (0.84 / 6);
            var p = bez(br, s);
            var nd = { x: p.x, y: p.y, s: s, rf: 3 + 4 + 8 * (1 - s) * Math.min(1, L / 90), T: 0, st: 0, ch: 0, sm: 0, bt: 0, wet: 0, br: br, seen: 0 };
            br.nodes.push(nd); nodes.push(nd);
          }
          var cs = L >= 95 ? [1, 0.8, 0.58] : L >= 55 ? [1, 0.64] : L >= 26 ? [1] : [];
          cs.forEach(function (s) {
            var p = bez(br, s);
            clips.push({ x: p.x, y: p.y - 2, br: br, tip: s === 1, life: W.cand.life[0] + R() * (W.cand.life[1] - W.cand.life[0]), col: pick(R, W.cand.cols) });
          });
          branches.push(br);
        }
      }
    }
    // the leader
    for (var q = 0; q < 4; q++) {
      var ly = top - 4 - q * 7;
      nodes.push({ x: CX, y: ly, s: 1, rf: 5 - q * 0.7, T: 0, st: 0, ch: 0, sm: 0, bt: 0, wet: 0, br: null, seen: 0 });
    }
    W.branches = branches; W.nodes = nodes; W.clips = clips;

    // ornaments (drawn only)
    W.orn = [];
    nodes.forEach(function (nd) {
      if (!nd.br || nd.s < 0.35 || nd.s > 0.95 || R() > 0.22) return;
      var kind = R();
      W.orn.push({ x: nd.x + (R() - 0.5) * 6, y: nd.y + nd.rf * 0.6 + 4, k: kind < 0.4 ? 'apple' : kind < 0.65 ? 'nut' : kind < 0.85 ? 'star' : 'cone', r: R() });
    });
    W.chains = [];
    for (var c = 0; c < 3; c++) {
      var cy = bottom - 70 - c * 120 + R() * 20;
      var half = maxR * Math.pow(1 - (bottom - cy) / (bottom - top), 1.05) * 0.8;
      W.chains.push({ y: cy, half: half, sag: 14 + R() * 8 });
    }
    W.gifts = [];
    for (var g = 0; g < 5; g++) W.gifts.push({ x: CX - 190 + g * 78 + R() * 22, w: 34 + R() * 30, h: 18 + R() * 20, c: pick(R, ['#8a2f2f', '#2f5a8a', '#7a6a2f', '#5a2f7a', '#2f7a55']) });
    W.treeImg = paintTree(W, R);
    return W;
  }

  function bez(br, s) {
    var x0 = CX, y0 = br.y0;
    var x1 = CX + br.side * br.L * 0.5, y1 = br.y0 + br.dr * 1.2;
    var x2 = CX + br.side * br.L, y2 = br.y0 + br.dr * 0.35;
    var u = 1 - s;
    return { x: u * u * x0 + 2 * u * s * x1 + s * s * x2, y: u * u * y0 + 2 * u * s * y1 + s * s * y2 };
  }

  function paintTree(W, R) {
    var cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    var g = cv.getContext('2d');
    var tr = W.tree;
    // trunk
    g.fillStyle = '#3b2a1c';
    g.beginPath(); g.moveTo(CX - 7, TABLE - 6); g.lineTo(CX - 2, W.top + 30); g.lineTo(CX + 2, W.top + 30); g.lineTo(CX + 7, TABLE - 6); g.fill();
    // boughs: back ones first and darker
    var order = W.branches.slice().sort(function (a, b) { return (b.back ? 1 : 0) - (a.back ? 1 : 0); });
    order.forEach(function (br) {
      g.strokeStyle = '#3a2a1b'; g.lineWidth = 2.2;
      g.beginPath();
      for (var s = 0; s <= 1.001; s += 0.05) { var p = bez(br, s); if (s === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); }
      g.stroke();
      var cols = tr.col;
      var steps = Math.max(8, Math.round(br.L / 3));
      for (var k = 0; k <= steps; k++) {
        var s2 = 0.05 + 0.95 * k / steps;
        var p2 = bez(br, s2), pn = bez(br, Math.min(1, s2 + 0.02));
        var ang = Math.atan2(pn.y - p2.y, pn.x - p2.x);
        var thick = 3 + 9 * (1 - s2) * Math.min(1, br.L / 90) + 3;
        var m = 5 + Math.round(thick * 0.6);
        for (var q = 0; q < m; q++) {
          var off = (R() - 0.5) * 2 * thick;
          var bx = p2.x - Math.sin(ang) * off * 0.3, by = p2.y + off * 0.55;
          var la = ang + (R() - 0.5) * 1.6 + 0.35 * br.side * (off > 0 ? 1 : -1) * 0.5;
          var len = tr.len * (0.6 + R() * 0.7);
          var ci = Math.floor(R() * cols.length);
          g.strokeStyle = br.back ? shade(cols[ci], 0.72) : cols[ci];
          g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(la) * len, by + Math.sin(la) * len + len * 0.35 * tr.droop * 4); g.stroke();
        }
      }
    });
    // leader
    for (var y = W.top + 34; y > W.top; y -= 2) {
      for (var q2 = 0; q2 < 3; q2++) {
        g.strokeStyle = tr.col[q2 % tr.col.length]; g.lineWidth = 1.1;
        var a = (R() - 0.5) * 2.4 - Math.PI / 2 + (q2 - 1) * 1.2;
        g.beginPath(); g.moveTo(CX, y); g.lineTo(CX + Math.cos(a) * 5, y + Math.abs(Math.sin(a)) * 3 + 2); g.stroke();
      }
    }
    // paper chains
    W.chains.forEach(function (ch) {
      for (var t = 0; t <= 1; t += 0.035) {
        var x = CX - ch.half + 2 * ch.half * t;
        var y2 = ch.y + Math.sin(Math.PI * t) * ch.sag - 18 * (t - 0.5);
        g.strokeStyle = (Math.round(t / 0.035) % 2) ? '#c94b4b' : '#e6c75a';
        g.lineWidth = 2;
        g.beginPath(); g.ellipse(x, y2, 3.4, 2.2, 0.3, 0, Math.PI * 2); g.stroke();
      }
    });
    // ornaments
    W.orn.forEach(function (o) {
      g.strokeStyle = 'rgba(220,210,180,.5)'; g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(o.x, o.y - 6); g.lineTo(o.x, o.y - 1); g.stroke();
      if (o.k === 'apple') {
        g.fillStyle = o.r < 0.5 ? '#b3302c' : '#c9572a';
        g.beginPath(); g.arc(o.x, o.y + 3, 4.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(o.x - 1.6, o.y + 1.6, 1.3, 0, Math.PI * 2); g.fill();
      } else if (o.k === 'nut') {
        g.fillStyle = '#d8b44a'; g.beginPath(); g.ellipse(o.x, o.y + 3, 3, 3.8, 0, 0, Math.PI * 2); g.fill();
      } else if (o.k === 'star') {
        g.strokeStyle = '#e8d49a'; g.lineWidth = 1.1;
        for (var a2 = 0; a2 < 4; a2++) { var an = a2 * Math.PI / 4; g.beginPath(); g.moveTo(o.x - Math.cos(an) * 5, o.y + 4 - Math.sin(an) * 5); g.lineTo(o.x + Math.cos(an) * 5, o.y + 4 + Math.sin(an) * 5); g.stroke(); }
      } else {
        g.fillStyle = '#7a5532'; g.beginPath(); g.ellipse(o.x, o.y + 4, 2.6, 4.6, 0, 0, Math.PI * 2); g.fill();
      }
    });
    // the star on top
    g.fillStyle = '#ecd27a';
    g.beginPath();
    for (var p = 0; p < 10; p++) {
      var rr = p % 2 ? 4.5 : 11, aa = -Math.PI / 2 + p * Math.PI / 5;
      g.lineTo(CX + Math.cos(aa) * rr, W.top + Math.sin(aa) * rr);
    }
    g.closePath(); g.fill();
    return cv;
  }
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.round(((n >> 16) & 255) * k), gg = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
    return 'rgb(' + r + ',' + gg + ',' + b + ')';
  }

  /* ---------- state ---------- */
  var W, st, dayOffset = 0, raf = 0, last = 0;
  var cv = $('tree'), ctx = cv.getContext('2d');
  var ch = $('chart'), cx2 = ch.getContext('2d');

  function fresh() {
    W.nodes.forEach(function (n) { n.T = 0; n.st = 0; n.ch = 0; n.sm = 0; n.bt = 0; n.wet = 0; n.seen = 0; });
    return {
      phase: 'dress', candles: [], clock: 0, eve: 0, speed: 1, hover: null,
      hand: null, lean: 0, ev: 0, warned: -1, litMin: 0, cuffs: 0, smoulders: 0, flames: 0, sponges: 0,
      samples: [], sampleT: 0, fire: false, bedAt: 0, peak: 0, t: 0
    };
  }

  function candleH(c) { return 4 + (CANDLE_H - 4) * Math.max(0, c.rem) / c.life; }
  function flameF(c) {
    var g = c.rem / c.life < 0.12 ? 1.6 : 1;
    return W.cand.f * g;
  }
  function flameXY(c) { return { x: c.x, y: c.y - candleH(c) - 5 }; }
  function litCount() { return st.candles.filter(function (c) { return c.lit; }).length; }

  /* ---------- physics ---------- */
  function leanNow() {
    var a = 0, warn = null;
    for (var i = 0; i < W.events.length; i++) {
      var e = W.events[i];
      var u = (st.eve - e.t) / e.dur;
      if (u >= 0 && u <= 1) a += e.dir * e.s * Math.sin(Math.PI * Math.min(1, u * 1.6)) * (u > 0.6 ? (1 - u) / 0.4 : 1);
    }
    return a * 0.4;    // radians, up to about 23 degrees
  }

  function step(dt) {
    var rate = st.phase === 'light' ? 0.3 : W.E / EVE_SECONDS;
    var dg = dt * rate;
    st.t += dt;
    st.clock += dg;
    if (st.phase === 'evening' || st.phase === 'bed') st.eve += dg;
    st.lean = (st.phase === 'evening' || st.phase === 'bed') ? leanNow() : 0;
    var flick = 0.03 * Math.sin(st.t * 7.3) + 0.02 * Math.sin(st.t * 13.1);
    var lean = st.lean + flick;
    var gust = Math.min(1, Math.abs(st.lean) * 2);

    // candles burn
    var sources = [];
    st.candles.forEach(function (c) {
      if (!c.lit) return;
      c.rem -= dg;
      if (c.rem <= 0) { c.rem = 0; c.lit = false; c.burnt = true; return; }
      var p = flameXY(c);
      sources.push({ x: p.x, y: p.y, f: flameF(c) * (1 + 0.2 * gust), node: null });
    });
    W.nodes.forEach(function (n) { if (n.st === 2) sources.push({ x: n.x, y: n.y - 4, f: 2.4, node: n }); });

    // heat
    var tan = Math.tan(lean);
    var maxr = 0;
    W.nodes.forEach(function (n) {
      var flux = 0;
      for (var i = 0; i < sources.length; i++) {
        var s = sources[i];
        if (s.node === n) continue;
        var dy = s.y - (n.y + n.rf * 0.5);
        if (dy < -n.rf) continue;
        var dyc = Math.max(dy, 1) / PX;
        var px = s.x + tan * Math.max(dy, 0);
        var dxc = Math.max(0, Math.abs(n.x - px) - n.rf) / PX;
        if (dxc > 30) continue;
        var w = 2 + 0.22 * dyc, q = dyc / 12;
        flux += s.f / (1 + q * q) * Math.exp(-(dxc / w) * (dxc / w));
      }
      n.T += (G * flux - COOL * n.T) * dt;
      if (n.wet > 0) n.wet -= dt;
      var ign = W.ign * (n.wet > 0 ? 2 : 1);
      if (n.T > 0.6 * ign) n.ch = Math.max(n.ch, Math.min(1, (n.T - 0.6 * ign) / (0.4 * ign)));
      if (n.st === 0 && n.T > ign) { n.st = 1; n.sm = 0; if (!n.seen) { n.seen = 1; st.smoulders++; } setMsg('<b>The needles are smouldering.</b> A curl of smoke over the ' + where(n) + '. Get the sponge to it.'); }
      else if (n.st === 1) {
        n.sm += n.T > ign * 0.85 ? dt : -2 * dt;
        n.ch = 1;
        if (n.sm < 0) { n.st = 0; n.sm = 0; }
        else if (n.sm > SMOULDER_T) { n.st = 2; n.bt = 0; st.flames++; setMsg('<b>Flame!</b> A bough over the ' + where(n) + ' has caught. Sponge it now.'); }
      } else if (n.st === 2) {
        n.bt += dt; n.T = Math.max(n.T, 2.5);
        if (n.bt > BURN_T) st.fire = true;
      }
      var r = n.T / ign; if (r > maxr) maxr = r;
    });
    st.peak = Math.max(st.peak, maxr);

    // the evening
    if (st.phase === 'evening') {
      st.litMin += litCount() * dg;
      for (var k = 0; k < W.events.length; k++) {
        var e = W.events[k];
        if (st.warned < k && st.eve > e.t - 0.9) { st.warned = k; setMsg('Footsteps in the hall\u2026'); }
        if (st.ev <= k && st.eve >= e.t) {
          st.ev = k + 1;
          setMsg('<b>' + esc(e.who) + '.</b> The door swings open and every flame leans ' + (e.dir < 0 ? 'left' : 'right') + '.');
        }
      }
      if (st.eve >= W.E) {
        st.phase = 'bed'; st.bedAt = st.eve;
        setMsg('<b>Bedtime.</b> The presents are open and the little ones are asleep on the sofa. Put every candle out, from the bottom up.');
        syncButtons();
      }
    }
    // samples for the chart
    if (st.phase === 'evening' || st.phase === 'bed') {
      st.sampleT += dg;
      if (st.sampleT >= 0.4) { st.sampleT = 0; st.samples.push({ t: st.eve, lit: litCount(), heat: maxr }); }
    }

    // hands
    if (st.hand) {
      st.hand.t -= dt;
      if (st.hand.t <= 0) { finishHand(st.hand); st.hand = null; }
    }

    if (st.fire) return finish();
    if (st.phase === 'bed' && !litCount() && !W.nodes.some(function (n) { return n.st > 0; }) && !st.hand) finish();
  }

  function where(n) {
    var c = null, bd = 1e9;
    st.candles.forEach(function (k) { var d = Math.abs(k.x - n.x) + Math.abs(k.y - n.y); if (k.lit && d < bd) { bd = d; c = k; } });
    var side = n.x < CX - 15 ? 'left' : n.x > CX + 15 ? 'right' : 'middle';
    var h = n.y < 200 ? 'top' : n.y < 370 ? 'middle' : 'bottom';
    return (h === 'middle' && side === 'middle') ? 'middle of the tree' : h + ' ' + (side === 'middle' ? 'of the tree' : side);
  }

  /* ---------- hands ---------- */
  function startHand(kind, target, x, y) {
    if (st.hand) { setMsg('One pair of hands. Finish what you are doing first.'); return; }
    if (kind === 'light' || kind === 'snuff') {
      var f = flameXY(target);
      var below = st.candles.filter(function (c) {
        if (c === target || !c.lit) return false;
        var p = flameXY(c);
        return p.y > f.y + 12 && Math.abs(p.x - f.x) < 22;
      });
      if (below.length) {
        st.cuffs++;
        setMsg('<b>Ouch.</b> You reached over a lit candle and singed your cuff. Light from the top down, put out from the bottom up.');
      }
    }
    st.hand = { kind: kind, target: target, x: x, y: y, t: HAND[kind], T0: HAND[kind] };
  }
  function finishHand(h) {
    if (h.kind === 'light') {
      if (!h.target.burnt) h.target.lit = true;
    } else if (h.kind === 'snuff') {
      h.target.lit = false;
    } else if (h.kind === 'sponge') {
      st.sponges++;
      W.nodes.forEach(function (n) {
        var d = Math.hypot(n.x - h.x, n.y - h.y);
        if (d < 36) { n.T = 0; n.st = 0; n.sm = 0; n.bt = 0; n.wet = 20; }
      });
      // a wet sponge puts out any candle it touches
      st.candles.forEach(function (c) { var p = flameXY(c); if (c.lit && Math.hypot(p.x - h.x, p.y - h.y) < 14) c.lit = false; });
    }
  }

  /* ---------- input ---------- */
  function canvasXY(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * CW / r.width, y: (e.clientY - r.top) * CH / r.height };
  }
  function nearestClip(p) {
    var best = null, bd = 13;
    W.clips.forEach(function (c) { var d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } });
    return best;
  }
  function nearestCandle(p) {
    var best = null, bd = 15;
    st.candles.forEach(function (c) {
      var h = candleH(c);
      var d = Math.min(Math.hypot(c.x - p.x, c.y - h / 2 - p.y), Math.hypot(c.x - p.x, c.y - h - 6 - p.y));
      if (d < bd) { bd = d; best = c; }
    });
    return best;
  }
  function nearestHot(p) {
    var best = null, bd = 32;
    W.nodes.forEach(function (n) {
      if (!(n.st > 0 || n.T > 0.4 * W.ign)) return;
      var d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < bd) { bd = d; best = n; }
    });
    return best;
  }
  cv.addEventListener('mousemove', function (e) {
    var p = canvasXY(e);
    st.hover = st.phase === 'dress' ? nearestClip(p) : null;
    st.mouse = p;
    cv.style.cursor = (st.phase === 'dress' && st.hover) || (st.phase !== 'dress' && st.phase !== 'done' && (nearestCandle(p) || nearestHot(p))) ? 'pointer' : 'default';
    if (!raf) render();
  });
  cv.addEventListener('mouseleave', function () { st.hover = null; st.mouse = null; if (!raf) render(); });
  cv.addEventListener('click', function (e) {
    var p = canvasXY(e);
    if (st.phase === 'dress') {
      var c = nearestClip(p);
      if (!c) return;
      var i = st.candles.findIndex(function (k) { return k.clip === c; });
      if (i >= 0) st.candles.splice(i, 1);
      else if (st.candles.length >= W.box) { setMsg('The box is empty: all ' + W.box + ' candles are on the tree. Click one to take it off again.'); return; }
      else st.candles.push({ clip: c, x: c.x, y: c.y, life: c.life, rem: c.life, lit: false, burnt: false, col: c.col });
      syncHud(); syncButtons(); render();
      return;
    }
    if (st.phase === 'done') return;
    var hot = nearestHot(p), cd = nearestCandle(p);
    if (hot && (hot.st > 0 || !cd)) { startHand('sponge', null, hot.x, hot.y); return; }
    if (cd) {
      if (cd.lit) startHand('snuff', cd, cd.x, cd.y - candleH(cd));
      else if (cd.burnt) setMsg('That one has burnt right down to the holder.');
      else if (st.phase === 'bed') setMsg('It is bedtime. Nobody wants it lit again now.');
      else startHand('light', cd, cd.x, cd.y - candleH(cd));
    }
  });

  /* ---------- drawing ---------- */
  function render() {
    var g = ctx;
    var lit = st.phase === 'dress' ? 0 : litCount();
    // room
    var wall = g.createLinearGradient(0, 0, 0, CH);
    wall.addColorStop(0, '#3a2c24'); wall.addColorStop(1, '#241a15');
    g.fillStyle = wall; g.fillRect(0, 0, CW, CH);
    g.fillStyle = 'rgba(0,0,0,.18)';
    for (var x = 0; x < CW; x += 32) g.fillRect(x, 0, 14, 470);
    g.fillStyle = '#2a1d16'; g.fillRect(0, 470, CW, 130);
    g.fillStyle = '#3d2a1e'; g.fillRect(0, 466, CW, 6);
    // window with snow
    g.fillStyle = '#16233a'; g.fillRect(28, 120, 92, 160);
    g.fillStyle = 'rgba(230,240,255,.65)';
    for (var sI = 0; sI < 26; sI++) {
      var sx = 30 + ((sI * 37) % 88), sy = 122 + ((sI * 53 + st.t * 14 * (1 + sI % 3)) % 156);
      g.fillRect(sx, sy, 1.6, 1.6);
    }
    g.fillStyle = 'rgba(240,245,255,.8)'; g.fillRect(28, 268, 92, 12);
    g.strokeStyle = '#4a3527'; g.lineWidth = 6; g.strokeRect(28, 120, 92, 160);
    g.lineWidth = 3; g.beginPath(); g.moveTo(74, 120); g.lineTo(74, 280); g.moveTo(28, 200); g.lineTo(120, 200); g.stroke();
    // table and gifts
    g.fillStyle = '#e9e2d0'; g.fillRect(CX - 230, TABLE, 460, 10);
    g.fillStyle = '#d8cfba'; g.fillRect(CX - 230, TABLE + 10, 460, 18);
    g.fillStyle = '#4b3324'; g.fillRect(CX - 220, TABLE + 28, 12, 44); g.fillRect(CX + 208, TABLE + 28, 12, 44);
    g.fillStyle = '#5a3d27'; g.fillRect(CX - 22, TABLE - 14, 44, 16);
    g.drawImage(W.treeImg, 0, 0);
    W.gifts.forEach(function (gf) {
      g.fillStyle = gf.c; g.fillRect(gf.x, TABLE - gf.h, gf.w, gf.h);
      g.fillStyle = '#e8d49a'; g.fillRect(gf.x + gf.w / 2 - 2, TABLE - gf.h, 4, gf.h); g.fillRect(gf.x, TABLE - gf.h / 2 - 2, gf.w, 4);
    });
    // scorch and smoulder
    W.nodes.forEach(function (n) {
      if (n.ch > 0.05) {
        g.fillStyle = 'rgba(' + Math.round(120 - 60 * n.ch) + ',' + Math.round(80 - 50 * n.ch) + ',30,' + (0.25 + 0.6 * n.ch) + ')';
        g.beginPath(); g.ellipse(n.x, n.y, n.rf * 0.95, n.rf * 0.7, 0, 0, Math.PI * 2); g.fill();
      }
    });
    // candles
    st.candles.forEach(function (c) {
      var h = candleH(c);
      g.fillStyle = '#8f8f88'; g.fillRect(c.x - 4, c.y - 3, 8, 4);
      if (h > 4.1 || !c.burnt) { g.fillStyle = c.col; g.fillRect(c.x - 2.5, c.y - h, 5, h - 2); }
      g.strokeStyle = '#222'; g.lineWidth = 1; g.beginPath(); g.moveTo(c.x, c.y - h); g.lineTo(c.x, c.y - h - 3); g.stroke();
    });
    // dark
    var dark = st.phase === 'dress' ? 0.12 : 0.74 * (1 - 0.72 * Math.min(1, lit / 14));
    g.fillStyle = 'rgba(6,4,8,' + dark + ')'; g.fillRect(0, 0, CW, CH);

    // glows
    g.save(); g.globalCompositeOperation = 'lighter';
    st.candles.forEach(function (c) {
      if (!c.lit) return;
      var p = flameXY(c);
      var rg = g.createRadialGradient(p.x, p.y, 1, p.x, p.y, 70);
      rg.addColorStop(0, 'rgba(255,190,90,.26)'); rg.addColorStop(1, 'rgba(255,150,60,0)');
      g.fillStyle = rg; g.fillRect(p.x - 70, p.y - 70, 140, 140);
    });
    W.nodes.forEach(function (n) {
      if (n.st === 0) return;
      var rad = n.st === 2 ? 46 : 16;
      var rg = g.createRadialGradient(n.x, n.y, 1, n.x, n.y, rad);
      rg.addColorStop(0, n.st === 2 ? 'rgba(255,140,40,.6)' : 'rgba(255,60,20,.45)'); rg.addColorStop(1, 'rgba(255,60,20,0)');
      g.fillStyle = rg; g.fillRect(n.x - rad, n.y - rad, rad * 2, rad * 2);
    });
    g.restore();
    // flames
    var fl = st.lean;
    st.candles.forEach(function (c) {
      if (!c.lit) return;
      var p = flameXY(c), f = flameF(c);
      var len = 9 * f * (1 + 0.08 * Math.sin(st.t * 11 + c.x));
      drawFlame(g, p.x, p.y + 4, len, 2.6 * f, fl + 0.05 * Math.sin(st.t * 9 + c.y));
    });
    W.nodes.forEach(function (n) {
      if (n.st === 2) {
        for (var k = 0; k < 3; k++) drawFlame(g, n.x + (k - 1) * 6, n.y + 2, 18 + 6 * Math.sin(st.t * 13 + k), 5, fl + 0.2 * Math.sin(st.t * 7 + k));
      }
      if (n.st >= 1) {
        for (var w = 0; w < 4; w++) {
          var ph = (st.t * 0.9 + w * 0.25 + n.x * 0.01) % 1;
          g.fillStyle = 'rgba(170,170,170,' + (0.35 * (1 - ph)) + ')';
          g.beginPath(); g.arc(n.x + Math.sin(ph * 6 + w) * 5 + Math.tan(fl) * ph * 40, n.y - ph * 44, 3 + ph * 7, 0, Math.PI * 2); g.fill();
        }
      }
    });
    // hover cone while dressing
    if (st.phase === 'dress' && st.hover) {
      var hc = st.hover, top = hc.y - CANDLE_H - 5;
      var cg = g.createLinearGradient(0, top, 0, top - 30 * PX);
      cg.addColorStop(0, 'rgba(255,150,60,.42)'); cg.addColorStop(1, 'rgba(255,150,60,0)');
      g.fillStyle = cg;
      g.beginPath(); g.moveTo(hc.x - 4, top); g.lineTo(hc.x - 4 - 8.6 * PX, top - 30 * PX); g.lineTo(hc.x + 4 + 8.6 * PX, top - 30 * PX); g.lineTo(hc.x + 4, top); g.fill();
      g.strokeStyle = '#ffd56a'; g.lineWidth = 1.5; g.beginPath(); g.arc(hc.x, hc.y, 7, 0, Math.PI * 2); g.stroke();
    }
    if (st.phase === 'dress') {
      W.clips.forEach(function (c) {
        if (st.candles.some(function (k) { return k.clip === c; })) return;
        g.fillStyle = 'rgba(255,213,106,.55)';
        g.beginPath(); g.arc(c.x, c.y, 2.2, 0, Math.PI * 2); g.fill();
      });
    }
    // the hand
    if (st.hand) {
      var hx = st.hand.x, hy = st.hand.y, u = 1 - st.hand.t / st.hand.T0;
      var ox = hx > CX ? CW - 10 : 10, oy = CH;
      var ex = ox + (hx - ox) * Math.min(1, u * 2.2), ey = oy + (hy - oy) * Math.min(1, u * 2.2);
      g.strokeStyle = st.hand.kind === 'sponge' ? '#8a7a5a' : '#b59a6a'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(ox, oy); g.lineTo(ex, ey); g.stroke();
      if (st.hand.kind === 'sponge') { g.fillStyle = '#c9b77a'; g.beginPath(); g.ellipse(ex, ey, 9, 7, 0, 0, Math.PI * 2); g.fill(); }
      else if (st.hand.kind === 'snuff') { g.fillStyle = '#9a9aa0'; g.beginPath(); g.moveTo(ex - 5, ey + 2); g.lineTo(ex, ey - 8); g.lineTo(ex + 5, ey + 2); g.fill(); }
      else drawFlame(g, ex, ey, 7, 2, 0);
    }
  }

  function drawFlame(g, x, y, len, wid, lean) {
    g.save();
    g.translate(x, y); g.rotate(lean);
    var gr = g.createLinearGradient(0, 0, 0, -len);
    gr.addColorStop(0, 'rgba(120,160,255,.85)'); gr.addColorStop(0.25, 'rgba(255,230,150,.98)'); gr.addColorStop(1, 'rgba(255,150,50,.25)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, -len);
    g.quadraticCurveTo(wid * 1.3, -len * 0.35, 0, 1);
    g.quadraticCurveTo(-wid * 1.3, -len * 0.35, 0, -len);
    g.fill();
    g.restore();
  }

  function renderChart() {
    var g = cx2, w = ch.width, h = ch.height, L = 44, Rm = 14, T = 16, B = 30;
    g.fillStyle = '#0b0f1a'; g.fillRect(0, 0, w, h);
    var span = Math.max(W.E + 6, st.eve + 0.5);
    function X(t) { return L + (w - L - Rm) * t / span; }
    var maxLit = Math.max(4, st.candles.length);
    function Y(v) { return h - B - (h - B - T) * v / maxLit; }
    function YH(v) { return h - B - (h - B - T) * Math.min(1.6, v) / 1.6; }
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
    g.font = '10px ui-monospace,Menlo,monospace'; g.fillStyle = '#8a93a6';
    for (var m = 0; m <= span; m += 10) { g.beginPath(); g.moveTo(X(m), T); g.lineTo(X(m), h - B); g.stroke(); g.fillText(clockStr(m + 0.0001, true), X(m) - 14, h - 12); }
    g.fillText(maxLit + ' lit', 4, T + 8); g.fillText('0', 30, h - B);
    // events
    W.events.forEach(function (e) {
      if (e.t > st.eve) return;
      g.fillStyle = 'rgba(140,180,255,.16)'; g.fillRect(X(e.t), T, Math.max(2, X(e.t + e.dur) - X(e.t)), h - B - T);
    });
    if (st.bedAt) { g.strokeStyle = 'rgba(255,255,255,.4)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(st.bedAt), T); g.lineTo(X(st.bedAt), h - B); g.stroke(); g.setLineDash([]); g.fillStyle = '#c9cfdb'; g.fillText('bedtime', X(st.bedAt) + 4, T + 10); }
    // ignition line
    g.strokeStyle = 'rgba(255,90,60,.35)'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(L, YH(1)); g.lineTo(w - Rm, YH(1)); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(255,120,90,.8)'; g.fillText('catches', w - Rm - 48, YH(1) - 4);
    if (!st.samples.length) return;
    g.fillStyle = 'rgba(255,213,106,.28)'; g.strokeStyle = '#ffd56a'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(X(st.samples[0].t), Y(0));
    st.samples.forEach(function (s) { g.lineTo(X(s.t), Y(s.lit)); });
    g.lineTo(X(st.samples[st.samples.length - 1].t), Y(0)); g.closePath(); g.fill();
    g.beginPath(); st.samples.forEach(function (s, i) { if (i) g.lineTo(X(s.t), Y(s.lit)); else g.moveTo(X(s.t), Y(s.lit)); }); g.stroke();
    g.strokeStyle = '#ff6a4a'; g.lineWidth = 1.3;
    g.beginPath(); st.samples.forEach(function (s, i) { if (i) g.lineTo(X(s.t), YH(s.heat)); else g.moveTo(X(s.t), YH(s.heat)); }); g.stroke();
  }

  /* ---------- the HUD ---------- */
  function clockStr(min, sinceBell) {
    var base = sinceBell ? 17 * 60 + 30 : 17 * 60 + 10;
    var t = Math.floor(base + min);
    var hh = Math.floor(t / 60) % 24, mm = t % 60;
    return ((hh + 11) % 12 + 1) + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function marks() { return W.nodes.filter(function (n) { return n.ch >= 0.3; }).length; }
  function syncHud() {
    var lit = st.phase === 'dress' ? 0 : litCount();
    $('hClock').textContent = st.phase === 'dress' ? 'Afternoon' : st.phase === 'light' ? clockStr(st.clock, false) + ' pm' : clockStr(st.eve, true) + ' pm';
    $('hCand').textContent = st.phase === 'dress' ? st.candles.length + ' of ' + W.box + ' on' : lit + ' of ' + st.candles.length + ' lit';
    $('hLight').textContent = st.phase === 'evening' || st.phase === 'bed' || st.phase === 'done' ? Math.round(100 * lightFrac()) + '%' : '\u2014';
    $('hMarks').textContent = marks() + (st.cuffs ? ' \u00b7 ' + st.cuffs + ' cuff' + (st.cuffs > 1 ? 's' : '') : '');
    $('hLightBox').className = lit ? 'lit' : '';
  }
  function lightFrac() { return st.litMin / (W.box * W.E); }
  function setMsg(h) { $('msg').innerHTML = h; }
  function syncButtons() {
    $('bLight').style.display = st.phase === 'dress' ? '' : 'none';
    $('bBell').style.display = st.phase === 'light' ? '' : 'none';
    $('bFast').style.display = st.phase === 'evening' || st.phase === 'bed' ? '' : 'none';
    $('bFast').textContent = st.speed > 1 ? 'Back to normal speed' : 'Hurry the evening along (\u00d73)';
    $('bAgain').style.display = st.phase === 'done' ? '' : 'none';
    $('bLight').disabled = !st.candles.length;
  }

  /* ---------- the loop ---------- */
  function frame(ts) {
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
    last = ts;
    var n = st.speed, sub = dt * n / Math.ceil(n * 1.5);
    for (var i = 0; i < Math.ceil(n * 1.5) && st.phase !== 'done'; i++) step(sub);
    render(); syncHud();
    if (st.phase !== 'done' && st.phase !== 'dress') raf = requestAnimationFrame(frame);
    else raf = 0;
  }
  function run() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function finish() {
    var wasFire = st.fire;
    st.phase = 'done';
    st.hand = null;
    syncButtons(); syncHud();
    var lf = lightFrac(), mk = marks();
    var v = $('verdict');
    var words;
    if (wasFire) {
      words = 'The bough went up with a soft roar, and then the next one. Father had the rug off the floor and over it before anyone screamed, and the tree went out on to the snow in the yard still smoking. Nobody was hurt. Nobody will forget it either.';
    } else if (lf >= 0.5 && mk <= 3 && st.cuffs === 0) {
      words = 'The best tree anyone can remember. It blazed from the bell to bedtime, and the only smell in the room is warm wax and resin.';
    } else if (lf >= 0.35 && mk <= 8) {
      words = 'A good Christmas Eve. The tree shone, the children sang round it, and the brown patches will not show once the tree is in the yard.';
    } else if (lf < 0.2) {
      words = 'A safe tree, and a dim one. The little ones were more interested in the presents than the candles, which is a pity, because that was the point.';
    } else {
      words = 'The tree shone, and it scared you more than once. Grandmother has said, twice, that in her day they kept a bucket by it.';
    }
    v.className = 'verdict ' + (!wasFire && lf >= 0.35 && mk <= 8 ? 'good' : 'warn');
    v.innerHTML = '<p>' + esc(words) + '</p><p>Candle-light: <b>' + Math.round(st.litMin) + ' candle-minutes</b> between the bell and bedtime, ' +
      '<b>' + Math.round(100 * lf) + '%</b> of what a full box burning the whole evening could give. ' +
      'Scorch marks: <b>' + mk + '</b> brown patches on the boughs. Smoulders: <b>' + st.smoulders + '</b>' + (st.flames ? ', of which <b>' + st.flames + '</b> burst into flame' : '') +
      '. Sponge dabs: <b>' + st.sponges + '</b>. Singed cuffs: <b>' + st.cuffs + '</b>.</p>' +
      '<p>The hottest any bough got was <b>' + Math.round(100 * st.peak) + '%</b> of the heat that sets this tree alight. Cut ' + W.days + ' days ago, it needed ' +
      (W.ign > 0.85 ? 'a flame about 18 cm below it, held there, to catch.' : W.ign > 0.7 ? 'a flame about 22 cm below it to catch.' : 'only a flame a good 25 cm below it to catch: it was dry.') + '</p>';
    $('chartBox').style.display = '';
    renderChart();
    render();
  }

  /* ---------- loading ---------- */
  function load() {
    stop();
    var d = dateFor(dayOffset);
    W = build(seedFor(d));
    st = fresh();
    var dl = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    $('pWho').textContent = 'Christmas Eve, ' + W.year;
    $('pName').textContent = 'A tree in ' + W.place;
    $('pBlurb').innerHTML = esc(W.blurb) + ' <b>You have a box of ' + W.box + ' ' + W.cand.name + ' candles, a taper, a snuffer, and a sponge on a stick in a bowl of water.</b>';
    $('facts').innerHTML = [
      ['The tree', 'A ' + W.tree.name + ': ' + W.tree.note + '. Cut ' + W.days + ' days ago' + (W.days > 14 ? ', and it is dropping needles on the cloth.' : W.days > 8 ? ', and starting to dry.' : ', still fresh and springy.')],
      ['The candles', W.box + ' ' + W.cand.name + ' candles, ' + W.cand.note + '. Each burns about ' + W.cand.life[0] + '\u2013' + W.cand.life[1] + ' minutes.'],
      ['The evening', 'From the bell at half past five to bedtime: ' + W.E + ' minutes.'],
      ['The doors', W.events.length + ' times somebody will come or go, and every flame will lean in the draft.']
    ].map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('chartBox').style.display = 'none';
    setMsg('Click the gold dots to clip candles on to the boughs; click again to take one off. Hovering shows the column of hot air each flame will send up. <b>Nothing should be in it.</b>');
    syncButtons(); syncHud(); render();
  }
  function restart() {
    stop();
    st = fresh();
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('chartBox').style.display = 'none';
    setMsg('A fresh tree from the same market, dressed the same way. The candles are back in the box.');
    syncButtons(); syncHud(); render();
  }

  /* ---------- wiring ---------- */
  $('bLight').addEventListener('click', function () {
    if (st.phase !== 'dress' || !st.candles.length) return;
    st.phase = 'light'; st.hover = null;
    setMsg('The room is dark and the children are in the kitchen. Click each candle to light it with the taper. <b>Start at the top.</b> Ring the bell when you are ready.');
    syncButtons(); run();
  });
  $('bBell').addEventListener('click', function () {
    if (st.phase !== 'light') return;
    st.phase = 'evening';
    setMsg('<b>The bell!</b> The doors open. Keep it shining until bedtime; click a candle to snuff or relight it, and click smoke to sponge it.');
    syncButtons();
  });
  $('bFast').addEventListener('click', function () { st.speed = st.speed > 1 ? 1 : 3; syncButtons(); });
  $('bAgain').addEventListener('click', restart);
  $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); });
  $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); });
  $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); });

  load();
})();
