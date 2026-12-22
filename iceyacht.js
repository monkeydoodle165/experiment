/* Drift — The Ice Yacht
   A match race on a frozen river or lake in the 1870s-90s. The player steers a stern-steering ice yacht and works
   the main sheet; a rival from the next club sails the same course with the same physics. The sail is a flat wing:
   lift and drag from the apparent wind (true wind minus the yacht's own motion), so on ice a yacht reaches four or
   five times the speed of the wind and has to tack downwind as well as up. Too much side force lifts the windward
   runner; far too much and she spins out. The day's number picks the venue, the year, the wind and its shifts,
   the squalls, the snow patches, the air holes and the cracks. */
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
    var h = s ^ 0x1cea7c47;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x9a3f1) >>> 0;
  }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function pick(R, a) { return a[Math.floor(R() * a.length)]; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var D2R = Math.PI / 180, TAU = Math.PI * 2;
  function wrap(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  /* ---------- the physics ---------- */
  var K = 0.012;          // sail force per (m/s)^2 of apparent wind, per unit coefficient, per tonne of yacht and crew
  var MU = 0.12;          // runner friction on black ice, m/s^2
  var MU_SNOW = 0.5;      // through a snow patch
  var CDH = 0.0006;       // hull and crew drag along the track
  var HIKE = 12;          // side force (m/s^2) at which the windward runner lifts
  var SPIN = 1.5;         // ratio beyond which, held for a moment, she spins out
  var SHEET_RATE = 55 * D2R;
  var MPH = 2.23694;

  function CL(a) {
    if (a <= 0) return 0;
    if (a <= 18 * D2R) return 1.4 * Math.sin(a / (18 * D2R) * Math.PI / 2);
    return Math.max(0.5, 1.4 - (a - 18 * D2R) / (72 * D2R) * 0.9);
  }
  function CD(a) { var s = Math.sin(Math.max(a, 0)); return 0.12 + 1.15 * s * s; }

  /* heading h clockwise from north; wind blowing FROM wf at speed w; boom let out at most dmax */
  function forces(h, v, wf, w, dmax, eff) {
    var fx = Math.sin(h), fy = Math.cos(h), rx = Math.cos(h), ry = -Math.sin(h);
    var ax = -Math.sin(wf) * w - v * fx, ay = -Math.cos(wf) * w - v * fy;
    var A = Math.hypot(ax, ay) || 1e-6;
    var beta = Math.atan2(-(ax * rx + ay * ry), -(ax * fx + ay * fy));
    var ab = Math.abs(beta), alpha = ab - dmax;
    var ux = ax / A, uy = ay / A, px = -uy, py = ux;
    if (px * fx + py * fy < 0) { px = -px; py = -py; }
    var cl = alpha > 0 ? CL(alpha) * (eff || 1) : 0;
    var cd = alpha > 0 ? CD(alpha) : 0.27;
    var q = K * A * A;
    var Fx = q * (cl * px + cd * ux), Fy = q * (cl * py + cd * uy);
    return { ff: Fx * fx + Fy * fy, fr: Fx * rx + Fy * ry, beta: beta, A: A, alpha: alpha, boom: Math.min(dmax, ab) };
  }

  /* ---------- the world ---------- */
  var VENUES = [
    ['the Hudson off Poughkeepsie', 'river', 470, 'Two miles of black ice between the bluffs, the railway along the east shore and the ferry track long since frozen over.'],
    ['the Hudson at Hyde Park', 'river', 600, 'The river widens below the big houses, and the club&rsquo;s yachts are dragged out of the boathouses at first light.'],
    ['Orange Lake, near Newburgh', 'lake', 900, 'A small lake in the hills west of the river, sheltered, often the first ice of the winter to bear.'],
    ['the North Shrewsbury at Red Bank', 'river', 380, 'A narrow tidal river on the Jersey shore, its ice rough near the banks where the tide works it.'],
    ['Toronto Bay, behind the Island', 'lake', 1100, 'The harbour freezes behind the long sandbar of the Island, and half the city walks out to watch.'],
    ['Lake Winnebago, off Oshkosh', 'lake', 1500, 'Thirty miles of lake ice in Wisconsin, flat enough that the yachts vanish over its curve.'],
    ['the M&uuml;ggelsee, east of Berlin', 'lake', 1000, 'A broad lake among pine woods on the Spree, newly taken up by Berlin&rsquo;s sailing clubs.']
  ];
  var YACHTS = ['Snowbird', 'Northern Light', 'Whiff', 'Flurry', 'Comet', 'Wraith', 'Kestrel', 'Hoarfrost', 'Scud', 'Gossamer', 'Petrel', 'Swallow', 'Rime', 'Will-o&rsquo;-the-Wisp', 'Zephyr', 'Arrow'];
  var POINTS = ['north', 'north-north-east', 'north-east', 'east-north-east', 'east', 'east-south-east', 'south-east', 'south-south-east', 'south', 'south-south-west', 'south-west', 'west-south-west', 'west', 'west-north-west', 'north-west', 'north-north-west'];
  function point(a) { var d = ((a / D2R) % 360 + 360) % 360; return POINTS[Math.round(d / 22.5) % 16]; }

  function build(seed) {
    var R = rng(seed);
    var v = VENUES[Math.floor(R() * VENUES.length)];
    var W = { venue: v[0], kind: v[1], hw: v[2], blurb: v[3] };
    W.year = int(R, 1871, 1899);
    W.wf0 = R() * TAU;
    W.w0 = 5.2 + R() * 3.6;                        // 12 to 20 mph
    W.D = int(R, 11, 17) * 100;                    // to the windward mark
    W.ra = W.wf0 + (R() - 0.5) * 22 * D2R;         // the river's axis, roughly along the wind
    W.ax = Math.sin(W.ra); W.ay = Math.cos(W.ra);
    makeFrame(W);
    var b1 = R() * 6.3, b2 = R() * 6.3, k1 = W.kind === 'river' ? 120 + R() * 110 : 60 + R() * 200, k2 = 40 + R() * 60;
    W.wob = function (s) { return k1 * Math.sin(s / 900 + b1) + k2 * Math.sin(s / 330 + b2) - k1 * Math.sin(b1) - k2 * Math.sin(b2); };
    var n1 = R() * 6.3, n2 = R() * 6.3;
    W.half = function (s) { return W.hw * (1 + 0.16 * Math.sin(s / 520 + n1) + 0.08 * Math.sin(s / 210 + n2)); };
    W.amp = (3 + R() * 9) * D2R; W.per = 50 + R() * 70; W.ph = R() * TAU;
    W.amp2 = (1 + R() * 3) * D2R; W.per2 = 13 + R() * 10; W.ph2 = R() * TAU;
    W.mark = W.pt(W.D, W.wob(W.D));
    W.start = W.pt(0, 0);
    var lx = W.ay, ly = -W.ax;
    W.lineA = { x: W.start.x - lx * 45, y: W.start.y - ly * 45 };
    W.lineB = { x: W.start.x + lx * 45, y: W.start.y + ly * 45 };
    /* squalls drifting down with the wind */
    W.gusts = [];
    for (var i = 0, n = int(R, 7, 12); i < n; i++) {
      W.gusts.push({ s: -500 + R() * (W.D + 1000), c: (R() - 0.5) * 2 * W.hw, r: 110 + R() * 190, k: (R() < 0.75 ? 1 : -0.6) * (0.18 + R() * 0.3) });
    }
    /* snow patches, air holes, cracks */
    W.snow = [];
    for (i = 0, n = int(R, 8, 15); i < n; i++) {
      var s = 80 + R() * (W.D - 80), c = W.wob(s) + (R() - 0.5) * 1.7 * W.half(s);
      W.snow.push({ p: W.pt(s, c), rx: 30 + R() * 90, ry: 18 + R() * 45, rot: R() * Math.PI, seed: R() * 1000 });
    }
    W.holes = [];
    var tries = 0;
    for (i = 0, n = int(R, 3, 6); i < n && tries < 200; tries++) {
      s = 180 + R() * (W.D - 360); c = W.wob(s) + (R() - 0.5) * 1.6 * W.half(s);
      var p = W.pt(s, c), r = 10 + R() * 22;
      if (dist(p, W.mark) < 160 || dist(p, W.start) < 160) continue;
      W.holes.push({ p: p, r: r }); i++;
    }
    W.cracks = [];
    for (i = 0, n = int(R, 1, 2); i < n; i++) {
      s = W.D * (0.25 + R() * 0.5);
      var pts = [], tilt = (R() - 0.5) * 0.5, wv = R() * 6.3;
      for (var cc = -1.3; cc <= 1.3001; cc += 0.05) {
        var cx = W.wob(s) + cc * W.half(s);
        pts.push(W.pt(s + cc * W.hw * tilt + 18 * Math.sin(cc * 9 + wv), cx));
      }
      W.cracks.push(pts);
    }
    W.mine = pick(R, YACHTS);
    do { W.theirs = pick(R, YACHTS); } while (W.theirs === W.mine);
    W.skill = 0.9 + R() * 0.07;
    W.mineSide = R() < 0.5 ? -1 : 1;
    return W;
  }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  /* along-axis s and cross c to world x,y and back */
  function makeFrame(W) {
    W.pt = function (s, c) { return { x: W.ax * s + W.ay * c, y: W.ay * s - W.ax * c }; };
    W.sc = function (x, y) { return { s: x * W.ax + y * W.ay, c: x * W.ay - y * W.ax }; };
  }
  function onIce(W, x, y) {
    var q = W.sc(x, y);
    return Math.abs(q.c - W.wob(q.s)) < W.half(q.s) && q.s > -900 && q.s < W.D + 900;
  }
  function windAt(W, x, y, t) {
    var wf = W.wf0 + W.amp * Math.sin(TAU * t / W.per + W.ph) + W.amp2 * Math.sin(TAU * t / W.per2 + W.ph2);
    var k = 1, g, dx, dy;
    for (var i = 0; i < W.gusts.length; i++) {
      g = W.gp[i]; dx = x - g.x; dy = y - g.y;
      k += W.gusts[i].k * Math.exp(-(dx * dx + dy * dy) / (g.r * g.r));
    }
    return { wf: wf, w: W.w0 * Math.max(0.35, k) };
  }
  function moveGusts(W, t) {
    var L = W.D + 1400, dn = { x: -Math.sin(W.wf0), y: -Math.cos(W.wf0) }, sp = W.w0 * 0.55;
    W.gp = W.gusts.map(function (g) {
      var s = ((g.s - sp * t * 1) % L + L) % L - 500;   // drifting down the course, wrapping round
      var base = W.pt(0, g.c);
      var up = { x: -dn.x, y: -dn.y };
      return { x: base.x + up.x * s, y: base.y + up.y * s, r: g.r };
    });
  }
  function inSnow(W, x, y) {
    for (var i = 0; i < W.snow.length; i++) {
      var p = W.snow[i], dx = x - p.p.x, dy = y - p.p.y, c = Math.cos(p.rot), s = Math.sin(p.rot);
      var u = (dx * c + dy * s) / p.rx, w = (-dx * s + dy * c) / p.ry;
      if (u * u + w * w < 1) return true;
    }
    return false;
  }
  function inHole(W, x, y) {
    for (var i = 0; i < W.holes.length; i++) if (dist({ x: x, y: y }, W.holes[i].p) < W.holes[i].r) return true;
    return false;
  }
  function segX(a, b, c, d) {
    var r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y };
    var den = r.x * s.y - r.y * s.x;
    if (Math.abs(den) < 1e-9) return false;
    var t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den, u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }
  /* returns how squarely the track crossed a crack (1 = at right angles), or 0 if it did not */
  function crossedCrack(W, a, b) {
    for (var i = 0; i < W.cracks.length; i++) {
      var P = W.cracks[i];
      for (var j = 1; j < P.length; j++) if (segX(a, b, P[j - 1], P[j])) {
        var cx = P[j].x - P[j - 1].x, cy = P[j].y - P[j - 1].y, mx = b.x - a.x, my = b.y - a.y;
        return Math.abs(cx * my - cy * mx) / (Math.hypot(cx, cy) * Math.hypot(mx, my) || 1) || 0.001;
      }
    }
    return 0;
  }

  /* ---------- a yacht ---------- */
  function yacht(W, side, eff) {
    var lx = W.ay, ly = -W.ax;
    return {
      x: W.start.x + lx * 22 * side - W.ax * 25, y: W.start.y + ly * 22 * side - W.ay * 25,
      h: W.wf0 + side * 72 * D2R, v: 0, d: 30 * D2R, steer: 0,
      leg: 0, t: null, out: null, spin: 0, over: 0, lift: 0, beta: 0, boom: 0, luff: false,
      eff: eff, tack: side, trail: [], snow: false, tacks: 0, spins: 0, banks: 0
    };
  }

  function stepYacht(W, Y, dt, t, ctl) {
    if (Y.out || Y.t !== null) { Y.v = Math.max(0, Y.v - 6 * dt); advance(Y, dt); return; }
    var wd = windAt(W, Y.x, Y.y, t);
    Y.wf = wd.wf; Y.w = wd.w;
    /* helm and sheet */
    if (Y.spin > 0) {
      Y.spin -= dt; Y.h += Y.spinDir * 1.6 * dt * Math.max(0, Y.spin);
    } else {
      var om = Math.min(0.9, 9 / Math.max(Y.v, 1)) * ctl.steer;
      Y.h = wrap(Y.h + om * dt);
      Y.v -= 0.07 * Y.v * Math.abs(om) * dt;
      Y.d = clamp(Y.d + ctl.sheet * SHEET_RATE * dt, 0, 85 * D2R);
    }
    var F = forces(Y.h, Y.v, wd.wf, wd.w, Y.d, Y.eff);
    Y.beta = F.beta; Y.boom = F.boom; Y.luff = F.alpha <= 0;
    Y.snow = inSnow(W, Y.x, Y.y);
    var mu = Y.snow ? MU_SNOW : MU;
    var push = t < 3 && Y.v < 4 ? 2.2 : Y.v < 2 ? 1.0 : 0;   // the crew run her off the line, or out of trouble
    Y.v += (F.ff + push - (Y.v > 0 ? mu : 0) - CDH * Y.v * Y.v) * dt;
    if (Y.v < 0) Y.v = 0;
    Y.lift = Math.abs(F.fr) / HIKE;
    if (Y.lift > SPIN && Y.spin <= 0) { Y.over += dt; if (Y.over > 0.45) spinOut(Y, 'over'); }
    else Y.over = Math.max(0, Y.over - dt * 2);
    var ox = Y.x, oy = Y.y;
    advance(Y, dt);
    /* the ice itself */
    var sq = crossedCrack(W, { x: ox, y: oy }, Y);
    if (sq && sq < 0.7 && Y.v > 22 && Y.spin <= 0) spinOut(Y, 'crack');
    if (inHole(W, Y.x, Y.y)) { Y.out = 'hole'; Y.v = 0; return; }
    if (!onIce(W, Y.x, Y.y)) {
      Y.x = ox; Y.y = oy; Y.v = 0; Y.banks++;
      var q = W.sc(ox, oy), mid = W.pt(q.s, W.wob(q.s));
      var a = Math.atan2(mid.x - ox, mid.y - oy);
      Y.h = a; Y.bump = 1.2;
    }
    /* the course */
    if (Y.leg === 0 && dist(Y, W.mark) < 30) { Y.leg = 1; Y.markT = t; }
    if (Y.leg === 1 && segX({ x: ox, y: oy }, Y, W.lineA, W.lineB)) {
      var dn = (Y.x - ox) * -W.ax + (Y.y - oy) * -W.ay;
      if (dn > 0) Y.t = t;
    }
  }
  function advance(Y, dt) {
    Y.x += Math.sin(Y.h) * Y.v * dt; Y.y += Math.cos(Y.h) * Y.v * dt;
    if (Y.bump) Y.bump = Math.max(0, Y.bump - dt);
  }
  function spinOut(Y, why) {
    Y.spin = 1.6; Y.over = 0; Y.v *= 0.28; Y.spins++;
    Y.spinDir = Y.beta > 0 ? 1 : -1; Y.why = why;
  }

  /* the rival's helmsman: beat at 45, reach direct, gybe down at 130, trim for lift, stay off the holes and banks */
  function rivalCtl(W, Y, t) {
    if (Y.spin > 0 || Y.out || Y.t !== null) return { steer: 0, sheet: 0 };
    var wd = windAt(W, Y.x, Y.y, t);
    var goal = Y.leg === 0 ? W.mark : W.start;
    var b = Math.atan2(goal.x - Y.x, goal.y - Y.y), rel = wrap(b - wd.wf), want;
    var UP = 46 * D2R, DN = 128 * D2R;
    if (Math.abs(rel) < UP) {
      if (Y.mode !== 'beat') { Y.mode = 'beat'; Y.tack = rel >= 0 ? 1 : -1; }
      if (Y.tack * rel < -UP + 2 * D2R) Y.tack = -Y.tack;
      want = wd.wf + Y.tack * UP;
    } else if (Math.abs(rel) > DN) {
      if (Y.mode !== 'run') { Y.mode = 'run'; Y.tack = rel >= 0 ? 1 : -1; }
      want = wd.wf + Y.tack * DN;
    } else { Y.mode = 'reach'; want = b; }
    var look = function (h, L) {
      for (var k = 40; k <= L; k += 40) {
        var px = Y.x + Math.sin(h) * k, py = Y.y + Math.cos(h) * k;
        if (!onIce(W, px, py)) return 2;
        for (var i = 0; i < W.holes.length; i++) if (dist({ x: px, y: py }, W.holes[i].p) < W.holes[i].r + 35) return 1;
      }
      return 0;
    };
    var L = 80 + Y.v * 4;
    var blocked = look(want, L);
    if (blocked === 2 && Y.mode !== 'reach') {
      Y.tack = -Y.tack; want = wd.wf + Y.tack * (Y.mode === 'beat' ? UP : DN);
    } else if (blocked) {
      var offs = [20, -20, 40, -40, 60, -60], found = false;
      for (var j = 0; j < offs.length && !found; j++) {
        var cand = want + offs[j] * D2R, off = Math.abs(wrap(cand - wd.wf));
        if (off < 42 * D2R || off > 150 * D2R) continue;
        if (!look(cand, L)) { want = cand; found = true; }
      }
      if (!found && Y.mode !== 'reach') { Y.tack = -Y.tack; want = wd.wf + Y.tack * (Y.mode === 'beat' ? UP : DN); }
    }
    var err = wrap(want - Y.h);
    var steer = clamp(err * 4, -1, 1);
    /* trim: the best drive that keeps the runner down */
    var bestD = Y.d, bestF = -1e9;
    for (var dd = 0; dd <= 85; dd += 4) {
      var F = forces(Y.h, Y.v, wd.wf, wd.w, dd * D2R, Y.eff);
      var score = F.ff - (Math.abs(F.fr) > HIKE * 1.15 ? 50 : 0);
      if (score > bestF) { bestF = score; bestD = dd * D2R; }
    }
    var sheet = clamp((bestD - Y.d) / (SHEET_RATE * 0.12), -1, 1);
    return { steer: steer, sheet: sheet };
  }

  /* the player's crew, if trusted with the sheet */
  function crewTrim(W, Y, t) {
    var wd = windAt(W, Y.x, Y.y, t), bestD = Y.d, bestF = -1e9;
    for (var dd = 0; dd <= 85; dd += 4) {
      var F = forces(Y.h, Y.v, wd.wf, wd.w, dd * D2R, Y.eff);
      var score = F.ff - (Math.abs(F.fr) > HIKE * 1.2 ? 50 : 0);
      if (score > bestF) { bestF = score; bestD = dd * D2R; }
    }
    return clamp((bestD - Y.d) / (SHEET_RATE * 0.15), -1, 1);
  }

  /* ---------- state ---------- */
  var cv = $('ice'), ctx = cv.getContext('2d');
  var W, dayOffset = 0, raf = 0, last = 0, acc = 0;
  var st;
  var keys = {}, held = { l: 0, r: 0, i: 0, o: 0 };

  function fresh() {
    moveGusts(W, 0);
    return {
      phase: 'ready', t: 0, count: 0,
      me: yacht(W, W.mineSide, 1),
      them: yacht(W, -W.mineSide, W.skill),
      cam: null
    };
  }

  function ctlMe() {
    var steer = (keys.ArrowRight || keys.d || keys.D || held.r ? 1 : 0) - (keys.ArrowLeft || keys.a || keys.A || held.l ? 1 : 0);
    var sheet = (keys.ArrowDown || keys.s || keys.S || held.o ? 1 : 0) - (keys.ArrowUp || keys.w || keys.W || held.i ? 1 : 0);
    if ($('crew').checked) sheet = crewTrim(W, st.me, st.t);
    return { steer: steer, sheet: sheet };
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (st.phase === 'count') {
      st.count -= dt;
      if (st.count <= 0) { st.phase = 'race'; st.t = 0; msg('<b>Bang.</b> The gun from the clubhouse, and the crews run her off the line.'); }
    } else if (st.phase === 'race') {
      acc += dt;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        st.t += 1 / 60;
        moveGusts(W, st.t);
        var prevDone = st.me.t !== null, prevLegMe = st.me.leg, prevSpin = st.me.spins, prevBanks = st.me.banks, prevLegThem = st.them.leg;
        stepYacht(W, st.me, 1 / 60, st.t, ctlMe());
        stepYacht(W, st.them, 1 / 60, st.t, rivalCtl(W, st.them, st.t));
        if (st.me.leg && !prevLegMe) msg('Round the mark' + (st.them.leg ? ', behind <i>' + W.theirs + '</i>' : ', ahead of <i>' + W.theirs + '</i>') + '. Now the run home: an ice yacht is slow dead before the wind, so <b>gybe down</b> with the wind on the quarter.');
        if (st.me.t !== null && !prevDone && st.them.t === null && !st.them.out) msg('<b>Across the line in ' + fmtT(st.me.t) + '.</b> The crew sit up on the plank and watch for <i>' + W.theirs + '</i>.');
        if (st.them.leg && !prevLegThem && !st.me.leg) msg('<i>' + W.theirs + '</i> has rounded the windward mark.');
        if (st.me.spins > prevSpin) msg(st.me.why === 'crack' ? '<b>A crack.</b> She hit it at speed, the runners jumped and she slewed round. Cross cracks square on, or slowly.' : '<b>She spun out.</b> The windward runner went up too high and she slid round on the other two. Ease the sheet when she starts to lift.');
        if (st.me.banks > prevBanks) msg('<b>Into the shore ice.</b> Rough and snowy near the bank; the crew drag her back and push off again.');
        trail(st.me); trail(st.them);
        if (st.me.out || st.me.t !== null) {
          if (st.them.t !== null || st.them.out || st.t > (st.me.t || st.t) + 90 || st.me.out) { finish(); break; }
        }
        if (st.t > 900) { st.me.out = st.me.out || 'time'; finish(); break; }
      }
    }
    render();
    hud();
  }
  function trail(Y) {
    if (!Y.trail.length || dist(Y.trail[Y.trail.length - 1], Y) > 8) {
      Y.trail.push({ x: Y.x, y: Y.y });
      if (Y.trail.length > 600) Y.trail.shift();
    }
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function go() { stop(); last = performance.now(); acc = 0; raf = requestAnimationFrame(tick); }

  /* ---------- drawing ---------- */
  var S = 1.0;   // pixels per metre
  function render() {
    var w = cv.width, h = cv.height, me = st.me;
    if (!st.cam) st.cam = { x: me.x, y: me.y };
    var ahead = { x: me.x + Math.sin(me.h) * me.v * 2.2, y: me.y + Math.cos(me.h) * me.v * 2.2 };
    st.cam.x += (ahead.x - st.cam.x) * 0.08; st.cam.y += (ahead.y - st.cam.y) * 0.08;
    var cx = st.cam.x, cy = st.cam.y;
    S = w / 620;
    function X(x) { return w / 2 + (x - cx) * S; }
    function Yy(y) { return h / 2 - (y - cy) * S; }
    /* shore */
    ctx.fillStyle = '#26231f'; ctx.fillRect(0, 0, w, h);
    var q0 = W.sc(cx, cy), span = Math.hypot(w, h) / S / 2 + 40;
    ctx.beginPath();
    var s, c, p, first = true;
    for (s = q0.s - span; s <= q0.s + span; s += 12) { p = W.pt(s, W.wob(s) - W.half(s)); first ? ctx.moveTo(X(p.x), Yy(p.y)) : ctx.lineTo(X(p.x), Yy(p.y)); first = false; }
    for (s = q0.s + span; s >= q0.s - span; s -= 12) { p = W.pt(s, W.wob(s) + W.half(s)); ctx.lineTo(X(p.x), Yy(p.y)); }
    ctx.closePath();
    ctx.fillStyle = '#9fb3c4'; ctx.fill();
    ctx.save(); ctx.clip();
    /* black ice, scratches and specks fixed to the world so the speed shows */
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#8ea6b9'); g.addColorStop(1, '#7f98ad');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    var cell = 40, gx0 = Math.floor((cx - w / 2 / S) / cell) - 1, gx1 = Math.ceil((cx + w / 2 / S) / cell) + 1;
    var gy0 = Math.floor((cy - h / 2 / S) / cell) - 1, gy1 = Math.ceil((cy + h / 2 / S) / cell) + 1;
    ctx.strokeStyle = 'rgba(235,245,255,.24)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = gx0; gx <= gx1; gx++) for (var gy = gy0; gy <= gy1; gy++) {
      var hsh = Math.imul(gx * 73856093 ^ gy * 19349663, 2654435761) >>> 0;
      var fx = (hsh & 255) / 255, fy = ((hsh >> 8) & 255) / 255, fa = ((hsh >> 16) & 255) / 255 * Math.PI;
      var px = X(gx * cell + fx * cell), py = Yy(gy * cell + fy * cell), ln = 3 + ((hsh >> 24) & 15);
      ctx.moveTo(px - Math.cos(fa) * ln, py - Math.sin(fa) * ln); ctx.lineTo(px + Math.cos(fa) * ln, py + Math.sin(fa) * ln);
    }
    ctx.stroke();
    /* squalls: snow dust skating ahead of the gusts */
    W.gp.forEach(function (gp, i) {
      var k = W.gusts[i].k, r = gp.r * S;
      var gg = ctx.createRadialGradient(X(gp.x), Yy(gp.y), 0, X(gp.x), Yy(gp.y), r);
      gg.addColorStop(0, k > 0 ? 'rgba(30,50,75,' + (0.32 * k / 0.48 + 0.08) + ')' : 'rgba(255,255,255,.14)');
      gg.addColorStop(1, 'rgba(30,50,75,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(X(gp.x), Yy(gp.y), r, 0, TAU); ctx.fill();
    });
    /* snow patches */
    W.snow.forEach(function (sp) {
      ctx.save(); ctx.translate(X(sp.p.x), Yy(sp.p.y)); ctx.rotate(-sp.rot);
      ctx.fillStyle = 'rgba(244,248,252,.88)';
      ctx.beginPath(); ctx.ellipse(0, 0, sp.rx * S, sp.ry * S, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(244,248,252,.5)';
      ctx.beginPath(); ctx.ellipse(sp.rx * 0.5 * S, sp.ry * 0.3 * S, sp.rx * 0.7 * S, sp.ry * 0.8 * S, 0.3, 0, TAU); ctx.fill();
      ctx.restore();
    });
    /* cracks */
    ctx.strokeStyle = 'rgba(25,40,58,.75)'; ctx.lineWidth = 1.6;
    W.cracks.forEach(function (P) {
      ctx.beginPath(); P.forEach(function (pt, j) { j ? ctx.lineTo(X(pt.x), Yy(pt.y)) : ctx.moveTo(X(pt.x), Yy(pt.y)); }); ctx.stroke();
    });
    /* air holes */
    W.holes.forEach(function (ho) {
      ctx.fillStyle = 'rgba(232,240,248,.9)'; ctx.beginPath(); ctx.arc(X(ho.p.x), Yy(ho.p.y), (ho.r + 4) * S, 0, TAU); ctx.fill();
      ctx.fillStyle = '#10202e'; ctx.beginPath(); ctx.arc(X(ho.p.x), Yy(ho.p.y), ho.r * S, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X(ho.p.x) + (ho.r + 10) * S, Yy(ho.p.y)); ctx.lineTo(X(ho.p.x) + (ho.r + 10) * S, Yy(ho.p.y) - 14); ctx.stroke();
    });
    ctx.restore();
    /* shore edge */
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
    [-1, 1].forEach(function (sd) {
      ctx.beginPath(); first = true;
      for (s = q0.s - span; s <= q0.s + span; s += 12) { p = W.pt(s, W.wob(s) + sd * W.half(s)); first ? ctx.moveTo(X(p.x), Yy(p.y)) : ctx.lineTo(X(p.x), Yy(p.y)); first = false; }
      ctx.stroke();
    });
    /* the course */
    ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(192,57,43,.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X(W.lineA.x), Yy(W.lineA.y)); ctx.lineTo(X(W.lineB.x), Yy(W.lineB.y)); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(W.mark.x), Yy(W.mark.y), 30 * S, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    flag(X(W.lineA.x), Yy(W.lineA.y), '#c0392b'); flag(X(W.lineB.x), Yy(W.lineB.y), '#c0392b');
    flag(X(W.mark.x), Yy(W.mark.y), '#f1c40f');
    /* tracks */
    [[st.them, 'rgba(120,60,40,.45)'], [me, 'rgba(20,35,60,.5)']].forEach(function (z) {
      var T = z[0].trail; if (T.length < 2) return;
      ctx.strokeStyle = z[1]; ctx.lineWidth = 1;
      ctx.beginPath(); T.forEach(function (pt, j) { j ? ctx.lineTo(X(pt.x), Yy(pt.y)) : ctx.moveTo(X(pt.x), Yy(pt.y)); });
      ctx.lineTo(X(z[0].x), Yy(z[0].y)); ctx.stroke();
    });
    drawYacht(st.them, X(st.them.x), Yy(st.them.y), '#7a2f1f', '#f3e6d0');
    drawYacht(me, X(me.x), Yy(me.y), '#14243a', '#fffaf0');
    /* wind arrow and pointer to the next mark */
    var wd = windAt(W, me.x, me.y, st.t);
    ctx.save(); ctx.translate(w - 44, 44);
    ctx.fillStyle = 'rgba(11,15,26,.72)'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.fill();
    ctx.rotate(wd.wf);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 20); ctx.moveTo(-7, 11); ctx.lineTo(0, 20); ctx.lineTo(7, 11); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = '600 10px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
    ctx.fillText('WIND', w - 44, 92);
    var goal = me.leg === 0 ? W.mark : W.start, gd = dist(me, goal);
    if (gd * S > Math.min(w, h) / 2 - 20) {
      var ga = Math.atan2(goal.x - me.x, goal.y - me.y);
      var ex = w / 2 + Math.sin(ga) * (h / 2 - 26), ey = h / 2 - Math.cos(ga) * (h / 2 - 26);
      ex = clamp(ex, 26, w - 26);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(ga);
      ctx.fillStyle = me.leg === 0 ? '#f1c40f' : '#c0392b';
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, 6); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#0b0f1a'; ctx.font = '600 11px ui-monospace,Menlo,monospace';
      ctx.fillText(Math.round(gd) + ' m', ex, ey + 22);
    }
    minimap(w, h);
    if (st.phase === 'count') banner(Math.ceil(st.count) + '');
    else if (st.phase === 'ready') banner('Ready');
  }
  function flag(x, y, col) {
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 18); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x + 11, y - 14); ctx.lineTo(x, y - 10); ctx.closePath(); ctx.fill();
  }
  function banner(t) {
    ctx.fillStyle = 'rgba(11,15,26,.6)'; ctx.fillRect(cv.width / 2 - 70, cv.height / 2 - 70, 140, 44);
    ctx.fillStyle = '#ffd56a'; ctx.font = '700 24px Georgia,serif'; ctx.textAlign = 'center';
    ctx.fillText(t, cv.width / 2, cv.height / 2 - 40);
  }
  function drawYacht(Y, x, y, hull, sail) {
    var k = S * 1.7;   // drawn larger than life so it reads
    ctx.save(); ctx.translate(x, y);
    if (Y.out === 'hole') {
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5;
      for (var r = 1; r <= 3; r++) { ctx.beginPath(); ctx.arc(0, 0, r * 6, 0, TAU); ctx.stroke(); }
      ctx.restore(); return;
    }
    ctx.rotate(Y.h);
    var lw = (Y.beta > 0 ? 1 : -1);   // windward side in the boat's frame: + is starboard (right)
    var lift = clamp(Y.lift - 1, 0, 0.8);
    /* shadow, displaced when the windward runner is in the air */
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(lw * lift * 3 * k, 2 * k, 4 * k, 7 * k, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    /* backbone and runner plank */
    ctx.strokeStyle = hull; ctx.lineWidth = Math.max(2, 0.45 * k); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -7 * k); ctx.lineTo(0, 6 * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3.6 * k, -1 * k); ctx.lineTo(3.6 * k, -1 * k); ctx.stroke();
    ctx.fillStyle = hull;
    [-3.6, 3.6].forEach(function (rx) {
      var up = Math.sign(rx) === lw && lift > 0;
      ctx.globalAlpha = up ? 0.45 : 1;
      ctx.fillRect(rx * k - 0.25 * k, -2.4 * k, 0.5 * k, 2.8 * k);
      ctx.globalAlpha = 1;
    });
    ctx.fillRect(-0.25 * k, 4.8 * k, 0.5 * k, 2.4 * k);
    /* cockpit */
    ctx.fillStyle = sail; ctx.strokeStyle = hull; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 4.2 * k, 0.9 * k, 1.4 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
    /* the sail along the boom, swung to leeward */
    var bm = Y.boom * -lw;
    ctx.save(); ctx.translate(0, -3 * k); ctx.rotate(bm);
    ctx.strokeStyle = sail; ctx.lineWidth = Math.max(2, 0.6 * k);
    ctx.beginPath(); ctx.moveTo(0, 0);
    if (Y.luff) { for (var i = 1; i <= 6; i++) ctx.lineTo(Math.sin(i * 2 + performance.now() / 60) * 0.5 * k, i * 1.25 * k); }
    else ctx.quadraticCurveTo(-lw * -0.9 * k, 4 * k, 0, 8 * k);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = hull; ctx.beginPath(); ctx.arc(0, -3 * k, 0.45 * k + 1, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function minimap(w, h) {
    var mw = 112, mh = 150, ox = 10, oy = h - mh - 10;
    ctx.fillStyle = 'rgba(11,15,26,.72)'; ctx.fillRect(ox, oy, mw, mh);
    var span = W.D + 500, sc = (mh - 16) / span;
    function M(p) {
      var q = W.sc(p.x, p.y);
      return { x: ox + mw / 2 + (q.c) * sc, y: oy + mh - 8 - (q.s + 250) * sc };
    }
    ctx.strokeStyle = 'rgba(160,185,205,.7)'; ctx.lineWidth = 1;
    [-1, 1].forEach(function (sd) {
      ctx.beginPath();
      for (var s = -250; s <= W.D + 250; s += 40) { var m = M(W.pt(s, W.wob(s) + sd * W.half(s))); m.x = clamp(m.x, ox, ox + mw); s === -250 ? ctx.moveTo(m.x, m.y) : ctx.lineTo(m.x, m.y); }
      ctx.stroke();
    });
    ctx.fillStyle = '#10202e';
    W.holes.forEach(function (ho) { var m = M(ho.p); ctx.beginPath(); ctx.arc(m.x, m.y, 2, 0, TAU); ctx.fill(); });
    var mk = M(W.mark), s0 = M(W.start);
    ctx.fillStyle = '#f1c40f'; ctx.fillRect(mk.x - 2, mk.y - 2, 4, 4);
    ctx.fillStyle = '#c0392b'; ctx.fillRect(s0.x - 5, s0.y - 1, 10, 2);
    [[st.them, '#e07a5f'], [st.me, '#ffffff']].forEach(function (z) {
      var m = M(z[0]); ctx.fillStyle = z[1]; ctx.beginPath(); ctx.arc(clamp(m.x, ox, ox + mw), m.y, 2.6, 0, TAU); ctx.fill();
    });
  }

  /* ---------- the read-outs ---------- */
  function fmtT(t) { var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
  function hud() {
    var me = st.me, wd = windAt(W, me.x, me.y, st.t);
    $('hTime').textContent = st.phase === 'race' || st.phase === 'done' ? fmtT(me.t !== null ? me.t : st.t) : '—';
    $('hSpeed').textContent = Math.round(me.v * MPH) + ' mph';
    $('hWind').textContent = Math.round(wd.w * MPH) + ' mph from the ' + point(wd.wf);
    $('hSheet').textContent = me.luff && me.v > 1 ? 'luffing' : Math.round(me.d / D2R) + '° out';
    var lf = Math.round(me.lift * 100);
    $('hLift').textContent = me.spin > 0 ? 'spun out' : me.lift > 1 ? 'runner up' + (me.lift > SPIN ? '!' : '') : 'down (' + lf + '%)';
    $('hLiftBox').className = me.lift > SPIN || me.spin > 0 ? 'bad' : me.lift > 1 ? 'warn' : '';
    $('hLeg').textContent = me.t !== null ? 'finished' : me.leg === 0 ? 'beat to the mark' : 'run home';
    var gap;
    if (st.phase !== 'race' && st.phase !== 'done') gap = '—';
    else {
      var rem = function (Y) { return Y.t !== null ? -1e6 + Y.t : (Y.leg === 0 ? W.D + dist(Y, W.mark) : dist(Y, W.start)); };
      var a = rem(me), b = rem(st.them);
      if (me.t !== null && st.them.t !== null) gap = me.t < st.them.t ? 'won' : 'lost';
      else if (me.t !== null) gap = 'home first';
      else if (st.them.t !== null) gap = 'she is home';
      else if (st.them.out) gap = 'she went through';
      else gap = a < b ? Math.round(b - a) + ' m ahead' : Math.round(a - b) + ' m behind';
    }
    $('hGap').textContent = gap;
  }
  function msg(h) { $('msg').innerHTML = h; }

  function finish() {
    st.phase = 'done';
    var me = st.me, th = st.them, v = $('verdict'), extra = [];
    if (me.spins) extra.push(me.spins === 1 ? 'one spin-out' : me.spins + ' spin-outs');
    if (me.banks) extra.push(me.banks === 1 ? 'one run into the shore ice' : me.banks + ' runs into the shore ice');
    var notes = extra.length ? ' Along the way: ' + extra.join(' and ') + '.' : '';
    var crew = $('crew').checked ? ' (Your crew worked the sheet.)' : '';
    if (me.out === 'hole') {
      v.className = 'verdict warn';
      v.innerHTML = '<p><b>Through an air hole.</b> The front runners dropped into open water and <i>' + W.mine + '</i> went in to her plank. The crew are out, soaked and freezing, and the club will be dragging the yacht out with ropes until dark.</p><p>Air holes are where springs or current keep the ice thin. They were flagged this morning; at seventy miles an hour they come up fast.</p>';
    } else if (me.out === 'time') {
      v.className = 'verdict warn';
      v.innerHTML = '<p><b>The committee called it off.</b> The light is going and the yacht is still out on the course.</p>';
    } else if (th.t === null) {
      v.className = 'verdict good';
      v.innerHTML = '<p><b>Won, ' + fmtT(me.t) + '.</b> <i>' + W.theirs + '</i> ' + (th.out ? 'went through an air hole on the way and her crew are being hauled out' : 'is still out on the course') + '.' + notes + crew + '</p>';
    } else if (me.t < th.t) {
      v.className = 'verdict good';
      v.innerHTML = '<p><b>Won by ' + (th.t - me.t).toFixed(1) + ' seconds</b>, ' + fmtT(me.t) + ' against ' + fmtT(th.t) + '.' + notes + crew + '</p>' +
        '<p>That is about ' + (W.D * 2 / me.t * MPH).toFixed(0) + ' mph made good over a course of ' + (W.D * 2 / 1609).toFixed(1) + ' miles there and back, in a ' + Math.round(W.w0 * MPH) + ' mph wind.</p>';
    } else {
      v.className = 'verdict warn';
      v.innerHTML = '<p><b>Beaten by ' + (me.t - th.t).toFixed(1) + ' seconds</b>, ' + fmtT(me.t) + ' against <i>' + W.theirs + '</i>&rsquo;s ' + fmtT(th.t) + '.' + notes + crew + '</p>' +
        '<p>Her helmsman beat at about 45&deg; off the wind and ran home with it 50&deg; over the quarter, and tacked or gybed on the shifts. Sailing straight at either mark is the slow way.</p>';
    }
    $('bStart').disabled = false; $('bStart').firstChild.textContent = 'Sail the race again';
    $('bStart').querySelector('small').textContent = 'Same ice, same wind, same rival.';
  }

  /* ---------- loading ---------- */
  function load() {
    stop();
    var d = dateFor(dayOffset);
    W = build(seedFor(d));
    st = fresh();
    var dl = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    $('pWho').textContent = 'Christmas week, ' + W.year + ' · a match race';
    $('pName').innerHTML = '<i>' + W.mine + '</i> against <i>' + W.theirs + '</i>, on ' + W.venue;
    $('pBlurb').innerHTML = W.blurb + ' <b>Beat ' + (W.D / 1000).toFixed(1) + ' km to the yellow flag, round it, and run back through the line.</b>';
    $('facts').innerHTML = [
      ['The wind', Math.round(W.w0 * MPH) + ' mph from the ' + point(W.wf0) + ', shifting ' + (W.amp / D2R < 6 ? 'a little' : W.amp / D2R < 9 ? 'a good deal' : 'all over the place') + ', with ' + W.gusts.filter(function (g) { return g.k > 0; }).length + ' squalls coming down the ice'],
      ['The ice', W.snow.length + ' snow patches, ' + W.holes.length + ' flagged air holes, ' + (W.cracks.length === 1 ? 'one crack' : 'two cracks') + ' across the ' + W.kind],
      ['Your yacht', 'Stern-steerer, 40 ft backbone, 600 sq ft of sail, a crew of three lying on the plank'],
      ['The rival', 'Same build, from the next club up, with a helmsman who knows these waters']
    ].map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('bStart').disabled = false; $('bStart').firstChild.textContent = 'Fire the starting gun';
    $('bStart').querySelector('small').textContent = 'A three-second count, then the crew push her off.';
    msg('The yachts stand on the line, sails shaking. The wind blows from the arrow in the corner. <b>You cannot sail straight into it:</b> beat up in zigzags about 45&deg; either side, and keep the windward runner down.');
    go();
  }
  function restart() {
    stop();
    st = fresh();
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    st.phase = 'count'; st.count = 3;
    $('bStart').disabled = true;
    msg('Back to the line. The ice and the wind will do exactly what they did last time; the rival will too.');
    go();
  }

  /* ---------- wiring ---------- */
  $('bStart').addEventListener('click', function () {
    if (st.phase === 'done') { restart(); return; }
    if (st.phase !== 'ready') return;
    st.phase = 'count'; st.count = 3; $('bStart').disabled = true;
    msg('Three. Two. One&hellip;');
    cv.focus();
  });
  var GAME = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, a: 1, d: 1, w: 1, s: 1, A: 1, D: 1, W: 1, S: 1 };
  window.addEventListener('keydown', function (e) {
    if (!GAME[e.key]) return;
    if (st && (st.phase === 'race' || st.phase === 'count') && e.target.tagName !== 'INPUT') { keys[e.key] = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', function (e) { if (GAME[e.key]) keys[e.key] = false; });
  window.addEventListener('blur', function () { keys = {}; held = { l: 0, r: 0, i: 0, o: 0 }; });
  document.querySelectorAll('[data-hold]').forEach(function (b) {
    var k = b.getAttribute('data-hold');
    var on = function (e) { held[k] = 1; e.preventDefault(); }, off = function () { held[k] = 0; };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); });
  $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); });
  $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); });

  load();
})();
