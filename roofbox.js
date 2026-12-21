/* Drift — The Roof-Box
   Midwinter at a Neolithic passage tomb. The player watches the autumn dawns from the mound (the clear ones, anyway),
   then fixes the bearing of a straight stone passage and how far its floor climbs to the chamber. Light can only reach
   the chamber through the slot of the roof-box above the entrance and the low mouth at the far end, so the passage
   sees one small rectangle of sky. On the solstice morning the sun is worked out minute by minute for the site's
   latitude, with the Earth's tilt as it was about 3200 BC and refraction near the horizon, and the page counts the
   minutes it spends inside that rectangle and above the hills. The day's number picks the landscape, the skyline,
   the passage length, the autumn weather and the day the capstones must go on. */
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
    var h = s ^ 0x5017a1ce;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x2b0c5) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var D2R = Math.PI / 180;

  /* ---------- the world ---------- */
  var SITES = [
    ['a terrace above a bend of the Boyne', 53.69, 'The river loops below the ridge, and the white quartz for the kerb has been carried from the Wicklow mountains.'],
    ['the summit of the Loughcrew hills', 53.74, 'Cairns already crown the neighbouring tops, and the whole of the midlands lies open to the east.'],
    ['a headland in the Gulf of Morbihan', 47.58, 'A sheltered inland sea full of islands, and standing stones in rows across the heath behind you.'],
    ['a rise in Anglesey above the Menai Strait', 53.21, 'The mountains of Eryri wall in the south-east, so the midwinter sun has a long way to climb.'],
    ['the plain below Knocknarea', 54.25, 'A plain thick with little stone circles, between the mountain and the bay.'],
    ['the shore of the Bay of Firth, Orkney', 58.99, 'So far north that the midwinter sun barely clears the hills of Hoy and is down again by three.'],
    ['a gravel terrace in Strathnairn', 57.45, 'A river terrace near the Moray Firth, with the hills of the Monadhliath to the south.']
  ];
  var EPS = 24.02;            // obliquity of the ecliptic about 3200 BC, degrees
  var BOX_LO = 1.95, BOX_HI = 2.15;   // roof-box slot, metres above the entrance floor
  var MOUTH = 0.6;            // height of the chamber mouth above its floor
  var LAT = 0.55;             // half box width + half mouth width, metres
  var CHAMBER = 3;            // depth of the chamber beyond the mouth
  var FIRST = -50;            // first morning watched, days before midwinter
  var STEP = 0.25;            // minutes per track point

  function decl(day) { return -EPS * Math.cos(2 * Math.PI * day / 365.24); }
  function refract(h) {
    var hh = Math.max(h, -1.5);
    return (1 / Math.tan((hh + 7.31 / (hh + 4.4)) * D2R)) / 60;
  }
  function sunAt(phi, dec, H) {
    var p = phi * D2R, d = dec * D2R, h = H * D2R;
    var alt = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h)) / D2R;
    var az = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(p) - Math.tan(d) * Math.cos(p)) / D2R + 180;
    return { alt: alt + refract(alt), az: az };
  }

  function build(seed) {
    var R = rng(seed);
    var site = SITES[Math.floor(R() * SITES.length)];
    var W = {
      site: site[0], phi: site[1], blurb: site[2],
      L: int(R, 14, 24),
      deadline: -int(R, 14, 26)
    };
    W.year = 2900 + int(R, 0, 50) * 10;
    var base = 0.25 + R() * 1.1, a1 = R() * 1.8, a2 = R() * 0.8, a3 = R() * 0.3;
    var p1 = R() * 6.3, p2 = R() * 6.3, p3 = R() * 6.3;
    W.hz = function (az) {
      return Math.max(0.05, base + a1 * (0.5 + 0.5 * Math.sin(az / 7.3 + p1)) +
        a2 * (0.5 + 0.5 * Math.sin(az / 2.9 + p2)) + a3 * (0.5 + 0.5 * Math.sin(az / 1.1 + p3)));
    };
    /* the autumn weather */
    W.mornings = [];
    for (var d = FIRST; d <= W.deadline; d++) W.mornings.push({ day: d, clear: R() < 0.36 });
    W.mornings[int(R, 0, 6)].clear = true;
    var clear = W.mornings.filter(function (m) { return m.clear; }).length;
    while (clear < 4) { var m = W.mornings[int(R, 0, W.mornings.length - 1)]; if (!m.clear) { m.clear = true; clear++; } }
    W.mornings.forEach(function (m) { if (m.clear) { m.track = track(W, m.day); m.rise = m.track.rise; } });
    W.sol = track(W, 0);
    W.center = W.sol.rise.az + (R() - 0.5) * 6;
    W.sol.visible = W.sol.pts.map(function (p) { return p.alt > W.hz(p.az); });
    best(W);
    return W;
  }

  function track(W, day) {
    var dec = decl(day);
    var H0 = Math.acos(-Math.tan(W.phi * D2R) * Math.tan(dec * D2R)) / D2R;
    var pts = [], rise = null;
    for (var H = -H0 - 1.6; H < -H0 + 45; H += STEP / 4) {
      var s = sunAt(W.phi, dec, H);
      s.H = H;
      pts.push(s);
      if (!rise && s.alt > W.hz(s.az)) rise = s;
      if (s.alt > 9) break;
    }
    return { day: day, dec: dec, pts: pts, rise: rise };
  }

  /* the patch of sky the passage sees */
  function windowOf(W, bear, rise) {
    var wA = Math.atan(LAT / W.L) / D2R;
    return {
      a0: bear - wA, a1: bear + wA,
      h0: Math.atan((BOX_LO - rise - MOUTH) / W.L) / D2R,
      h1: Math.atan((BOX_HI - rise) / W.L) / D2R
    };
  }
  function inWin(w, p) { return p.az >= w.a0 && p.az <= w.a1 && p.alt >= w.h0 && p.alt <= w.h1; }
  function litMinutes(W, bear, rise) {
    var w = windowOf(W, bear, rise), n = 0, pts = W.sol.pts, vis = W.sol.visible;
    for (var i = 0; i < pts.length; i++) if (vis[i] && inWin(w, pts[i])) n++;
    return n * STEP;
  }
  function best(W) {
    var top = -1, bb = 0, br = 0, c = W.sol.rise.az;
    for (var b = c - 2; b <= c + 8; b += 0.1) {
      for (var r = 0; r <= 3.0001; r += 0.05) {
        var m = litMinutes(W, b, r);
        if (m > top) { top = m; bb = b; br = r; }
      }
    }
    W.best = { min: top, bear: bb, rise: br };
  }

  /* ---------- state ---------- */
  var dayOffset = 0, W = null, st = null, raf = 0;
  function fresh() { return { phase: 'plan', bear: 0, rise: 1.2, i: -1, lit: 0, deep: 0 }; }

  function fmtDay(d) {
    var x = new Date(2026, 11, 21 + d);
    return x.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }
  function clock(H) {
    var m = Math.round(720 + H * 4);
    return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2);
  }
  function deg(x) { return x.toFixed(1) + '°'; }

  /* ---------- drawing ---------- */
  var sky = $('sky'), ctx = sky.getContext('2d');
  var chart = $('chart'), cx2 = chart.getContext('2d');
  var SPAN = 30, A_LO = -1.5, A_HI = 8.5, SKY_H = 250;
  function sx(az) { return 320 + (az - W.center) * (640 / SPAN); }
  function sy(alt) { return SKY_H - (alt - A_LO) / (A_HI - A_LO) * SKY_H; }

  function sunNow() { return st.i >= 0 ? W.sol.pts[st.i] : null; }

  function draw() {
    var sun = sunNow();
    var glow = sun ? Math.max(0, Math.min(1, (sun.alt + 1.5) / 7)) : 0;
    ctx.clearRect(0, 0, 640, 430);
    var g = ctx.createLinearGradient(0, 0, 0, SKY_H);
    g.addColorStop(0, 'rgb(' + Math.round(12 + 50 * glow) + ',' + Math.round(17 + 60 * glow) + ',' + Math.round(34 + 80 * glow) + ')');
    g.addColorStop(1, 'rgb(' + Math.round(40 + 190 * glow) + ',' + Math.round(36 + 110 * glow) + ',' + Math.round(52 + 40 * glow) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 640, SKY_H);

    /* degree grid */
    ctx.font = '10px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
    for (var a = Math.ceil(W.center - SPAN / 2); a <= W.center + SPAN / 2; a++) {
      if (a % 2) continue;
      var x = sx(a);
      ctx.strokeStyle = 'rgba(255,255,255,' + (a % 10 ? 0.04 : 0.1) + ')';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, SKY_H); ctx.stroke();
      if (a % 4 === 0) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillText(a + '°', x, 12); }
    }

    /* tracks of the clear mornings */
    W.mornings.forEach(function (m) {
      if (!m.clear) return;
      var f = (m.day - FIRST) / (W.deadline - FIRST);
      ctx.strokeStyle = 'rgba(255,200,120,' + (0.10 + 0.22 * f) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      m.track.pts.forEach(function (p, k) { if (k % 4) return; var X = sx(p.az), Y = sy(p.alt); if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
      ctx.stroke();
    });
    if (st.phase !== 'plan') {
      ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(255,230,160,.6)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      W.sol.pts.forEach(function (p, k) { if (k % 4) return; var X = sx(p.az), Y = sy(p.alt); if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
      ctx.stroke(); ctx.setLineDash([]);
    }

    /* the sun */
    if (sun) {
      var X = sx(sun.az), Y = sy(sun.alt), rad = 0.27 * 640 / SPAN;
      var sg = ctx.createRadialGradient(X, Y, 0, X, Y, rad * 6);
      sg.addColorStop(0, 'rgba(255,230,160,.55)'); sg.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(X, Y, rad * 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff1c4'; ctx.beginPath(); ctx.arc(X, Y, rad, 0, 7); ctx.fill();
    }

    /* the hills */
    ctx.fillStyle = '#121722';
    ctx.beginPath(); ctx.moveTo(0, SKY_H);
    for (var px = 0; px <= 640; px += 2) ctx.lineTo(px, sy(W.hz(W.center + (px - 320) * SPAN / 640)));
    ctx.lineTo(640, SKY_H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,175,200,.35)'; ctx.lineWidth = 1; ctx.stroke();

    /* the window */
    var w = windowOf(W, st.bear, st.rise);
    var lit = sun && sun.alt > W.hz(sun.az) && inWin(w, sun);
    ctx.fillStyle = lit ? 'rgba(255,213,106,.30)' : 'rgba(255,213,106,.12)';
    ctx.strokeStyle = 'rgba(255,213,106,.9)'; ctx.lineWidth = 1.5;
    ctx.fillRect(sx(w.a0), sy(w.h1), sx(w.a1) - sx(w.a0), sy(w.h0) - sy(w.h1));
    ctx.strokeRect(sx(w.a0), sy(w.h1), sx(w.a1) - sx(w.a0), sy(w.h0) - sy(w.h1));

    /* stakes */
    ctx.textAlign = 'center';
    var lastLabel = 1e9;
    W.mornings.slice().reverse().forEach(function (m) {
      if (!m.clear) return;
      var X = sx(m.rise.az), Y = sy(m.rise.alt);
      if (X < 4) {
        ctx.fillStyle = 'rgba(255,200,120,.6)';
        ctx.beginPath(); ctx.moveTo(4, Y); ctx.lineTo(12, Y - 4); ctx.lineTo(12, Y + 4); ctx.fill();
        return;
      }
      if (X > 636) return;
      ctx.strokeStyle = '#ffcf70'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X, Y + 14); ctx.stroke();
      if (lastLabel - X > 44) { ctx.fillStyle = 'rgba(255,220,160,.8)'; ctx.fillText(fmtDay(m.day), X, Y + 25); lastLabel = X; }
    });
    if (st.phase !== 'plan') {
      var r0 = W.sol.rise; ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx(r0.az), sy(r0.alt)); ctx.lineTo(sx(r0.az), sy(r0.alt) + 14); ctx.stroke();
      ctx.fillStyle = '#fff1c4'; ctx.fillText('midwinter', sx(r0.az), sy(r0.alt) + 25);
    }

    drawPassage(sun, lit);
  }

  function beam(sun) {
    /* for each ray through the slot, how far it gets: [section stops per y0, plan stops per u0] */
    if (!sun || sun.alt <= W.hz(sun.az)) return null;
    var L = W.L, R = st.rise, ta = Math.tan(sun.alt * D2R), td = Math.tan((sun.az - st.bear) * D2R);
    var ys = [], us = [], i;
    for (i = 0; i <= 5; i++) ys.push(BOX_LO + (BOX_HI - BOX_LO) * i / 5);
    for (i = 0; i <= 5; i++) us.push(-0.25 + 0.5 * i / 5);
    function sec(y0) {
      for (var x = 0; x <= L + CHAMBER; x += 0.05) {
        var y = y0 - x * ta;
        var fl = x < L ? R * x / L : R, rf = x < L ? 2.2 + (R + MOUTH - 2.2) * x / L : R + 3;
        if (y < fl || y > rf) return x;
      }
      return L + CHAMBER;
    }
    function pl(u0) {
      for (var x = 0; x <= L + CHAMBER; x += 0.05) {
        var u = u0 + x * td, hw = x < L ? 0.5 - 0.2 * x / L : 1.5;
        if (Math.abs(u) > hw) return x;
      }
      return L + CHAMBER;
    }
    var S = ys.map(sec), P = us.map(pl);
    var ySt = S.map(function (s) { return Math.min(s, Math.max.apply(null, P)); });
    var uSt = P.map(function (p) { return Math.min(p, Math.max.apply(null, S)); });
    return { ys: ys, us: us, ySt: ySt, uSt: uSt, ta: ta, td: td };
  }

  function drawPassage(sun, lit) {
    var L = W.L, R = st.rise, tot = L + CHAMBER;
    var X0 = 50, XS = 560 / (tot + 1);
    function px(x) { return X0 + x * XS; }
    /* section */
    var BASE = 340, VS = 16;
    function py(y) { return BASE - y * VS; }
    ctx.fillStyle = '#0b0f1a'; ctx.fillRect(0, SKY_H, 640, 180);
    ctx.font = '10px ui-monospace,Menlo,monospace'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.fillText('SECTION', 8, 266); ctx.fillText('PLAN', 8, 358);
    /* mound */
    ctx.fillStyle = '#1b2230';
    ctx.beginPath(); ctx.moveTo(px(-0.6), py(-0.3));
    ctx.lineTo(px(-0.6), py(2.6)); ctx.lineTo(px(tot + 0.6), py(R + 3.6)); ctx.lineTo(px(tot + 0.6), py(-0.3)); ctx.closePath(); ctx.fill();
    /* passage void */
    ctx.fillStyle = '#05070c';
    ctx.beginPath(); ctx.moveTo(px(0), py(0)); ctx.lineTo(px(L), py(R)); ctx.lineTo(px(tot), py(R));
    ctx.lineTo(px(tot), py(R + 3)); ctx.lineTo(px(L), py(R + 3)); ctx.lineTo(px(L), py(R + MOUTH)); ctx.lineTo(px(0), py(2.2)); ctx.closePath(); ctx.fill();
    /* lintel and roof-box */
    ctx.fillStyle = '#3a4456'; ctx.fillRect(px(-0.6), py(BOX_LO), px(0.6) - px(-0.6), py(1.6) - py(BOX_LO));
    ctx.fillRect(px(-0.6), py(2.6), px(0.6) - px(-0.6), py(BOX_HI) - py(2.6));
    ctx.fillStyle = '#05070c'; ctx.fillRect(px(-0.6), py(BOX_HI), px(0.6) - px(-0.6), py(BOX_LO) - py(BOX_HI));
    /* the plan */
    var MID = 392, HS = 18;
    function pu(u) { return MID + u * HS; }
    ctx.fillStyle = '#1b2230'; ctx.fillRect(px(-0.6), MID - 34, px(tot + 0.6) - px(-0.6), 68);
    ctx.fillStyle = '#05070c';
    ctx.beginPath(); ctx.moveTo(px(0), pu(-0.5)); ctx.lineTo(px(L), pu(-0.3)); ctx.lineTo(px(L), pu(-1.5)); ctx.lineTo(px(tot), pu(-1.5));
    ctx.lineTo(px(tot), pu(1.5)); ctx.lineTo(px(L), pu(1.5)); ctx.lineTo(px(L), pu(0.3)); ctx.lineTo(px(0), pu(0.5)); ctx.closePath(); ctx.fill();
    /* basin stone */
    ctx.fillStyle = '#4a5466';
    ctx.fillRect(px(tot - 1.1), py(R + 0.4), px(tot - 0.2) - px(tot - 1.1), py(R) - py(R + 0.4));
    ctx.beginPath(); ctx.arc(px(tot - 0.65), MID, 7, 0, 7); ctx.fill();

    var b = beam(sun);
    if (b) {
      ctx.strokeStyle = lit ? 'rgba(255,213,106,.55)' : 'rgba(255,213,106,.28)'; ctx.lineWidth = 1.4;
      b.ys.forEach(function (y0, k) {
        var e = b.ySt[k];
        ctx.beginPath(); ctx.moveTo(px(-0.6), py(y0 + 0.6 * b.ta)); ctx.lineTo(px(e), py(y0 - e * b.ta)); ctx.stroke();
      });
      b.us.forEach(function (u0, k) {
        var e = b.uSt[k];
        ctx.beginPath(); ctx.moveTo(px(0), pu(u0)); ctx.lineTo(px(e), pu(u0 + e * b.td)); ctx.stroke();
      });
      if (lit) {
        var deep = Math.max.apply(null, b.ySt);
        var gl = ctx.createRadialGradient(px(deep), py(R), 0, px(deep), py(R), 40);
        gl.addColorStop(0, 'rgba(255,220,140,.6)'); gl.addColorStop(1, 'rgba(255,220,140,0)');
        ctx.fillStyle = gl; ctx.fillRect(px(L), py(R + 3), px(tot) - px(L), py(R) - py(R + 3));
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.textAlign = 'right';
    ctx.fillText(L + ' m of passage, floor rising ' + R.toFixed(2) + ' m · chamber ' + CHAMBER + ' m', 632, 266);
  }

  function drawChart() {
    var c = cx2; c.clearRect(0, 0, 640, 220);
    var x0 = 46, x1 = 624, y0 = 14, y1 = 190;
    var lo = W.sol.rise.az - 26, hi = W.sol.rise.az + 4;
    W.mornings.forEach(function (m) { if (m.clear) lo = Math.min(lo, m.rise.az - 1); });
    lo = Math.floor(lo); hi = Math.ceil(hi);
    function X(d) { return x0 + (d - FIRST) / (2 - FIRST) * (x1 - x0); }
    function Y(a) { return y1 - (a - lo) / (hi - lo) * (y1 - y0); }
    c.font = '10px ui-monospace,Menlo,monospace'; c.fillStyle = 'rgba(255,255,255,.4)'; c.strokeStyle = 'rgba(255,255,255,.08)';
    c.textAlign = 'right';
    for (var a = lo; a <= hi; a++) {
      if (a % 5) continue;
      c.beginPath(); c.moveTo(x0, Y(a)); c.lineTo(x1, Y(a)); c.stroke(); c.fillText(a + '°', x0 - 6, Y(a) + 3);
    }
    c.textAlign = 'center';
    for (var d = FIRST; d <= 0; d += 10) { c.fillText(fmtDay(d), X(d), 206); }
    c.fillText('midwinter', X(0), 218 - 2);
    /* cloudy mornings */
    W.mornings.forEach(function (m) {
      if (m.clear) return;
      c.fillStyle = 'rgba(150,160,180,.18)'; c.fillRect(X(m.day) - 2, y0, 4, y1 - y0);
    });
    /* deadline */
    c.strokeStyle = 'rgba(255,122,138,.6)'; c.setLineDash([3, 3]);
    c.beginPath(); c.moveTo(X(W.deadline + 0.5), y0); c.lineTo(X(W.deadline + 0.5), y1); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(255,122,138,.8)'; c.textAlign = 'left'; c.fillText('capstones on', X(W.deadline + 0.5) + 4, y0 + 10);
    /* your bearing */
    var wA = Math.atan(LAT / W.L) / D2R;
    c.fillStyle = 'rgba(255,213,106,.12)'; c.fillRect(x0, Y(st.bear + wA), x1 - x0, Y(st.bear - wA) - Y(st.bear + wA));
    c.strokeStyle = 'rgba(255,213,106,.8)'; c.beginPath(); c.moveTo(x0, Y(st.bear)); c.lineTo(x1, Y(st.bear)); c.stroke();
    /* the truth, after */
    if (st.phase !== 'plan') {
      c.strokeStyle = 'rgba(255,241,196,.7)'; c.setLineDash([5, 4]); c.beginPath();
      if (!W.curve) { W.curve = []; for (var dd = FIRST; dd <= 2; dd++) W.curve.push([dd, track(W, dd).rise.az]); }
      W.curve.forEach(function (q, k) { if (k) c.lineTo(X(q[0]), Y(q[1])); else c.moveTo(X(q[0]), Y(q[1])); });
      c.stroke(); c.setLineDash([]);
    }
    W.mornings.forEach(function (m) {
      if (!m.clear) return;
      c.fillStyle = '#ffcf70'; c.beginPath(); c.arc(X(m.day), Y(m.rise.az), 3.5, 0, 7); c.fill();
    });
  }

  function hud() {
    var sun = sunNow();
    $('hDay').textContent = st.phase === 'plan' ? 'Planning' : 'Midwinter';
    $('hTime').textContent = sun ? clock(sun.H) : '—';
    $('hLit').textContent = st.phase === 'plan' ? '—' : st.lit.toFixed(st.lit % 1 ? 1 : 0) + ' min';
    $('hLitBox').className = (sun && st.lit > 0) ? 'lit' : '';
    $('hDead').textContent = fmtDay(W.deadline) + ' (' + (-W.deadline) + ' days to go)';
    $('oBear').textContent = deg(st.bear);
    $('oRise').textContent = st.rise.toFixed(2) + ' m';
  }
  function render() { draw(); drawChart(); hud(); }

  /* ---------- the morning ---------- */
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function play() {
    stop();
    st.i = 0; st.lit = 0;
    var w = windowOf(W, st.bear, st.rise), acc = 0;
    $('msg').innerHTML = 'Midwinter morning. Everyone who built the mound is inside, in the dark, watching the end of the passage.';
    function frame() {
      var pts = W.sol.pts, p = pts[st.i];
      var on = W.sol.visible[st.i] && inWin(w, p);
      acc += on ? 0.35 : 2;
      while (acc >= 1 && st.i < pts.length - 1) {
        acc -= 1; st.i++;
        if (W.sol.visible[st.i] && inWin(w, pts[st.i])) st.lit += STEP;
      }
      render();
      if (st.i < pts.length - 1) raf = requestAnimationFrame(frame);
      else { raf = 0; finish(); }
    }
    raf = requestAnimationFrame(frame);
  }

  function finish() {
    st.phase = 'done';
    var mins = litMinutes(W, st.bear, st.rise), b = W.best;
    st.lit = mins;
    var v = $('verdict'), ratio = b.min ? mins / b.min : 0;
    var words = mins === 0 ? 'The chamber stayed dark. Somebody will have to explain that to the people who carried the stones.' :
      ratio >= 0.9 ? 'The beam ran the length of the passage and lay across the floor of the chamber. It will do it every midwinter for five thousand years.' :
      ratio >= 0.5 ? 'Light reached the chamber, if not for as long as it could have. Nobody inside is complaining.' :
      'A brief gleam at the back, gone almost before anyone was sure of it.';
    v.className = 'verdict ' + (ratio >= 0.5 ? 'good' : 'warn');
    v.innerHTML = '<p>' + esc(words) + '</p><p>The sun lit the chamber for <b>' + mins + ' minutes</b>. The best this passage could manage, aimed at <b>' +
      deg(b.bear) + '</b> with the floor rising <b>' + b.rise.toFixed(2) + ' m</b>, was <b>' + b.min + ' minutes</b>. You aimed at ' + deg(st.bear) +
      ' with a ' + st.rise.toFixed(2) + ' m rise.</p>';
    var last = W.mornings.filter(function (m) { return m.clear; }).pop();
    var rv = $('reveal'); rv.style.display = '';
    rv.innerHTML = '<h5>What the sun did</h5><p>On the solstice it first showed over the hills at <b>' + deg(W.sol.rise.az) + '</b>, at ' + clock(W.sol.rise.H) +
      ' by the sun, ' + W.sol.rise.alt.toFixed(1) + '° above level. Your last clear dawn, on ' + fmtDay(last.day) + ', was at ' + deg(last.rise.az) +
      ': the sun still had ' + (W.sol.rise.az - last.rise.az).toFixed(1) + '° to travel along the skyline, and it covered that in ' + (-last.day) +
      ' days, slowing all the way. The dashed line on each picture is the true midwinter track.</p>' +
      '<p>The passage could see ' + (2 * Math.atan(LAT / W.L) / D2R).toFixed(1) + '° of sky side to side and ' +
      ((Math.atan((BOX_HI) / W.L) - Math.atan((BOX_LO - MOUTH) / W.L)) / D2R).toFixed(1) + '° top to bottom: a longer passage is a narrower window.</p>';
    $('bReplay').style.display = ''; $('bAgain').style.display = '';
    $('bBuild').disabled = true;
    $('sBear').disabled = true; $('sRise').disabled = true;
    render();
  }

  /* ---------- loading ---------- */
  function setBear(v) { st.bear = W.center + v / 10 * 1; }
  function load() {
    stop();
    var d = dateFor(dayOffset);
    W = build(seedFor(d));
    st = fresh();
    var last = W.mornings.filter(function (m) { return m.clear; }).pop();
    var tick = Math.round((last.rise.az - W.center) * 10);
    tick = Math.max(-100, Math.min(100, tick));
    $('sBear').value = tick; setBear(tick);
    $('sRise').value = 120; st.rise = 1.2;
    var dl = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    $('pWho').textContent = 'About ' + W.year + ' BC · ' + Math.abs(W.phi).toFixed(1) + '° north';
    $('pName').textContent = 'A mound on ' + W.site;
    $('pBlurb').innerHTML = esc(W.blurb) + ' <b>The passage will be ' + W.L + ' metres long, and the capstones go on ' + (-W.deadline) + ' days before midwinter.</b>';
    var clear = W.mornings.filter(function (m) { return m.clear; }).length;
    $('facts').innerHTML = [
      ['Mornings watched', clear + ' clear of ' + W.mornings.length + ', from ' + fmtDay(FIRST) + ' to ' + fmtDay(W.deadline) + ' by our calendar'],
      ['Last clear dawn', fmtDay(last.day) + ', ' + (-last.day) + ' days short of midwinter, at ' + deg(last.rise.az)],
      ['The roof-box', 'A slot ' + Math.round((BOX_HI - BOX_LO) * 100) + ' cm high and 50 cm wide over the lintel'],
      ['The chamber mouth', Math.round(MOUTH * 100) + ' cm high and 60 cm wide, ' + W.L + ' m in']
    ].map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('bReplay').style.display = 'none'; $('bAgain').style.display = 'none';
    $('bBuild').disabled = false; $('sBear').disabled = false; $('sRise').disabled = false;
    $('msg').innerHTML = 'The stakes on the ridge mark where the sun came up on each clear morning this autumn, with the date beside them. It is still moving south. <b>Where will it stop?</b>';
    render();
  }
  function restart() {
    stop();
    var b = st.bear, r = st.rise;
    st = fresh(); st.bear = b; st.rise = r;
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('bReplay').style.display = 'none'; $('bAgain').style.display = 'none';
    $('bBuild').disabled = false; $('sBear').disabled = false; $('sRise').disabled = false;
    $('msg').innerHTML = 'The stones come up again. The autumn is the same autumn; only you know more than you did.';
    render();
  }

  /* ---------- wiring ---------- */
  $('sBear').addEventListener('input', function () { if (st.phase !== 'plan') return; setBear(+this.value); render(); });
  $('sRise').addEventListener('input', function () { if (st.phase !== 'plan') return; st.rise = +this.value / 100; render(); });
  $('bBuild').addEventListener('click', function () {
    if (st.phase !== 'plan') return;
    st.phase = 'run'; $('bBuild').disabled = true; $('sBear').disabled = true; $('sRise').disabled = true;
    play();
  });
  $('bReplay').addEventListener('click', function () { st.phase = 'run'; play(); });
  $('bAgain').addEventListener('click', restart);
  $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); });
  $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); });
  $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); });

  load();
})();
