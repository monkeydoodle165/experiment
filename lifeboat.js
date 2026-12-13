/* Drift — The Lifeboat
   A ship has struck a sandbank in a winter gale and her crew are in the rigging. Pull a twelve-oared lifeboat off
   the beach against the wind, get to windward of the wreck, let go the anchor and veer down on the cable until you
   lie under her lee, take the people off, and bring them ashore before she breaks up. The day’s number picks the
   station, the ship, the banks, the wind, the tide and the hour the wreck will go. No dice after that. */
(function () {
  'use strict';

  /* ---------- the day’s number ---------- */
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
    var h = s ^ 0x6c1fb0a7;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x11fe8b) >>> 0;
  }
  function between(R, a, b) { return a + R() * (b - a); }
  function int(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function choose(R, arr) { return arr[Math.floor(R() * arr.length)]; }

  /* ---------- the world ---------- */
  var W = 16, H = 11, SHORE = 9.85, CAP = 14, LAST = 36, MIN = 10;
  var POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  var DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  function point(b) { return POINTS[Math.round((((b % 360) + 360) % 360) / 22.5) % 16]; }
  function vec(b) { var r = b * Math.PI / 180; return { x: Math.sin(r), y: -Math.cos(r) }; }

  var STATIONS = [
    ['Cromer', 'Norfolk', 'the Haisborough Sand'], ['Caister', 'Norfolk', 'the Barber Sands'],
    ['Aldeburgh', 'Suffolk', 'the Shipwash'], ['Whitby', 'Yorkshire', 'the Scar'],
    ['Tynemouth', 'Northumberland', 'the Black Middens'], ['Deal', 'Kent', 'the Goodwin Sands'],
    ['Ramsgate', 'Kent', 'the Brake Sand'], ['Padstow', 'Cornwall', 'the Doom Bar'],
    ['Appledore', 'Devon', 'the Bideford Bar'], ['Moelfre', 'Anglesey', 'the Dulas ledges'],
    ['Wells', 'Norfolk', 'the bar of the harbour'], ['Lytham', 'Lancashire', 'the Salthouse Bank']
  ];
  var BOATS = ['Good Intent', 'Providence', 'Charity', 'Two Sisters', 'Benefactor', 'Sailor’s Friend',
    'Hope', 'Endeavour', 'Mary and Ann', 'Brothers', 'Forester', 'Gleaner'];
  var SHIPS = [
    { kind: 'collier brig', from: 'Sunderland, deep with coal for London', n: [8, 11] },
    { kind: 'schooner', from: 'Fowey with china clay', n: [5, 7] },
    { kind: 'barque', from: 'Riga with timber', n: [12, 17] },
    { kind: 'brigantine', from: 'Shields in ballast', n: [7, 9] },
    { kind: 'emigrant ship', from: 'Hamburg, bound out with families for New York', n: [19, 25] },
    { kind: 'iron screw steamer', from: 'Rotterdam with general cargo', n: [15, 21] },
    { kind: 'Norwegian barque', from: 'Drammen with deals', n: [11, 14] }
  ];
  var SHIPNAMES = ['Ellen', 'Thomas and Jane', 'Alert', 'Zephyr', 'Margaret', 'Prospect', 'Olive Branch',
    'Unity', 'Fortuna', 'Cygnet', 'Harmony', 'Industry', 'Lively', 'Sarah Ann', 'Hebe', 'Ocean Queen'];
  var WINDS = [0, 22.5, -22.5, 45, -45, 67.5, -67.5, 0, 22.5, -22.5];

  function build(seed) {
    var R = rng(seed);
    var st = choose(R, STATIONS), ship = choose(R, SHIPS);
    var G = {
      seed: seed,
      station: st[0], county: st[1], bankName: st[2],
      year: int(R, 1838, 1906),
      boat: choose(R, BOATS),
      ship: ship, shipName: choose(R, SHIPNAMES),
      people: int(R, ship.n[0], ship.n[1]),
      windFrom: choose(R, WINDS),
      force: choose(R, [7, 7, 8, 8, 8, 9, 9, 10]),
      shiftAt: int(R, 7, 15),
      shift: R() < 0.5 ? 45 : -45,
      tide: between(R, 0.14, 0.3) * (R() < 0.5 ? 1 : -1),
      tideTurn: int(R, 6, 15),
      breakAt: int(R, 20, 28),
      startMin: int(R, 0, 23) * 60 + int(R, 0, 5) * 10,
      sx: between(R, 3, 13)
    };
    // the wreck stands on the edge of the outer bank
    G.wx = between(R, 2.5, 13.5);
    G.wy = between(R, 2.6, 4.2);
    var main = { cx: G.wx + between(R, -1, 1), cy: G.wy + between(R, 0.2, 0.55), rx: between(R, 1.6, 2.6), ry: between(R, 0.75, 1.05) };
    G.banks = [main];
    var more = int(R, 1, 2);
    for (var i = 0; i < more; i++) {
      G.banks.push({ cx: between(R, 1.5, 14.5), cy: between(R, 5.6, 7.6), rx: between(R, 1.1, 2.4), ry: between(R, 0.5, 0.85) });
    }
    // keep the slipway clear of the inner banks
    G.streaks = [];
    for (var s = 0; s < 70; s++) G.streaks.push({ x: R() * W, y: R() * SHORE, l: between(R, 0.25, 0.6), p: R() });
    var shiftTo = G.windFrom + G.shift;
    if (shiftTo > 90 || shiftTo < -90) G.shift = -G.shift;
    return G;
  }

  function windAt(G, turn) { return turn >= G.shiftAt ? G.windFrom + G.shift : G.windFrom; }
  function tideAt(G, turn) { return turn >= G.tideTurn ? -G.tide : G.tide; }
  function downwind(G, turn) { return vec(windAt(G, turn) + 180); }
  function onBank(G, x, y) {
    for (var i = 0; i < G.banks.length; i++) {
      var b = G.banks[i], dx = (x - b.cx) / b.rx, dy = (y - b.cy) / b.ry;
      if (dx * dx + dy * dy <= 1) return true;
    }
    return false;
  }
  function wreckDist(G, S) { return Math.hypot(S.x - G.wx, S.y - G.wy); }

  function fresh(G) {
    return {
      x: G.sx, y: 9.55, heading: 0, strength: 100, sail: false, anchor: null,
      aboard: 0, onWreck: G.people, landed: 0, drowned: 0, broken: false,
      turn: 0, track: [[G.sx, 9.55]], log: [], over: false, trips: 0, cable: 0, seas: 0
    };
  }

  function clampBoat(S) {
    S.x = Math.max(0.3, Math.min(W - 0.3, S.x));
    S.y = Math.max(0.3, Math.min(SHORE, S.y));
  }
  function anchoredPos(G, S) {
    var d = downwind(G, S.turn), A = S.anchor;
    S.x = A.x + d.x * A.len - d.y * A.sheer;
    S.y = A.y + d.y * A.len + d.x * A.sheer;
    clampBoat(S);
  }

  /* One turn: ten minutes. Returns a line for the log, or null if the order could not be carried out. */
  function step(G, S, act) {
    if (S.over) return null;
    var F = G.force, d = downwind(G, S.turn), t = tideAt(G, S.turn), drift = 0.07 * (F - 5), msg = '';
    if (act.type === 'dir') {
      var v = vec(act.k * 45), head = -(v.x * d.x + v.y * d.y);
      S.heading = act.k * 45;
      if (S.anchor) {
        var A = S.anchor, along = v.x * d.x + v.y * d.y;
        if (along > 0.6) {
          if (A.len >= 4) return 'All the cable is out. Weigh the anchor, or take them off from here.';
          A.len += 1; S.strength -= 1; S.cable++; msg = 'Veered a length of cable and dropped down towards her.';
        } else if (along < -0.6) {
          if (A.len <= 1) return 'She is right up over the anchor. Weigh it, or veer.';
          if (S.strength < 10) return 'The crew are spent. They cannot haul her up on the cable now.';
          A.len -= 1; S.strength -= Math.round(1 + (F - 5) * 0.8); S.cable++; msg = 'Hauled in a length of cable against the sea.';
        } else {
          var side = -(v.x * d.y) + v.y * d.x; // component across the wind
          var ns = Math.max(-1.5, Math.min(1.5, A.sheer + (side > 0 ? 0.5 : -0.5)));
          if (ns === A.sheer) return 'She will sheer no further on this cable.';
          A.sheer = ns; S.strength -= 1; msg = 'Sheered her across on the cable with the rudder and the oars.';
        }
        anchoredPos(G, S);
      } else if (S.sail) {
        if (head > 0.45) return 'She will not sail that close to the wind. Bear away, or out oars.';
        var sp = Math.min(1.5, 0.18 * F) * (1 - 0.5 * Math.max(0, head));
        S.x += v.x * sp + d.x * drift * 0.6 + t; S.y += v.y * sp + d.y * drift * 0.6;
        S.strength += 2; msg = 'Under sail, ' + DIRS[act.k] + ', the crew sitting to windward.';
      } else {
        var speed = 1.05 * (0.5 + 0.5 * Math.max(0, S.strength) / 100);
        S.x += v.x * speed + d.x * drift + t; S.y += v.y * speed + d.y * drift;
        S.strength -= Math.round(2 + Math.max(0, head) * (F - 5) * 0.8);
        msg = head > 0.6 ? 'Pulled ' + DIRS[act.k] + ', into the teeth of it.' : 'Pulled ' + DIRS[act.k] + '.';
      }
    } else if (act.type === 'rest') {
      if (S.anchor) { S.strength += 6; msg = 'Lay to the anchor and got breath back.'; }
      else { S.x += d.x * drift + t; S.y += d.y * drift; S.strength += 4; msg = 'Lay on the oars and drove to leeward.'; }
    } else if (act.type === 'anchor') {
      if (S.anchor) {
        if (S.strength < 8) return 'The crew are spent. They cannot get the anchor up.';
        S.strength -= 2 + 2 * S.anchor.len; S.anchor = null; S.cable++;
        msg = 'Weighed the anchor.';
      } else {
        if (S.sail) S.sail = false;
        S.anchor = { x: S.x, y: S.y, len: 1, sheer: 0 }; S.cable++;
        anchoredPos(G, S); msg = 'Let go the anchor; she brought up and swung head to sea.';
      }
    } else if (act.type === 'sail') {
      if (S.anchor) return 'Weigh the anchor before you make sail.';
      S.sail = !S.sail;
      return S.sail ? 'Set the lugsail. Choose a heading with the wind abeam or astern.' : 'Down sail, out oars.';
    } else if (act.type === 'take') {
      if (S.broken || S.onWreck === 0) return 'There is no one left on her.';
      if (wreckDist(G, S) > 0.8) return 'Too far off. Get within a boat’s length of her first.';
      if (S.aboard >= CAP) return 'The boat is full. Take these ashore.';
      var n = Math.min(S.anchor ? 6 : 2, S.onWreck, CAP - S.aboard);
      S.onWreck -= n; S.aboard += n;
      if (S.anchor) { S.strength -= 1; msg = 'Lying to the cable under her lee, got ' + n + ' down the ropes and into the boat.'; }
      else { S.strength -= 5; msg = 'Thrown against her side with no anchor to hold off by: got ' + n + ' in, and stove two oars.'; }
    }

    if (!S.anchor) clampBoat(S);
    // breaking water on the banks
    if (onBank(G, S.x, S.y)) {
      var hit = S.anchor ? 1 : Math.round((F - 5) * 1.5);
      S.strength -= hit; S.seas++;
      if (!S.anchor) msg += ' A sea broke aboard on the bank: everyone baling.';
    }
    S.strength = Math.max(0, Math.min(100, S.strength));

    // the shore
    if (!S.anchor && S.y >= SHORE - 0.02) {
      if (S.aboard > 0) {
        var near = Math.abs(S.x - G.sx) < 1.2;
        msg += ' Ran her up the beach' + (near ? ' by the boathouse' : '') + ' and landed ' + S.aboard + '.';
        S.landed += S.aboard; S.aboard = 0; S.trips++;
        S.strength += near ? 15 : 8;
      }
      S.y = 9.55;
    }

    S.turn++;
    S.track.push([S.x, S.y]);
    var late = G.breakAt - 6;
    if (!S.broken && S.onWreck > 0 && S.turn >= late && S.turn < G.breakAt && (S.turn - late) % 2 === 0) {
      S.onWreck--; S.drowned++; msg += ' A sea came over her and one was washed out of the rigging.';
    }
    if (!S.broken && S.turn >= G.breakAt) {
      S.broken = true;
      if (S.onWreck > 0) { S.drowned += S.onWreck; msg += ' She broke up on the bank and ' + S.onWreck + ' went with her.'; S.onWreck = 0; }
      else msg += ' Behind you she broke up on the bank. She was empty.';
    }
    if (S.turn === G.shiftAt) msg += ' The wind has gone round to ' + point(windAt(G, S.turn)) + '.';
    if (S.turn === G.tideTurn) msg += ' The tide has turned.';
    if ((S.onWreck === 0 && S.aboard === 0) || S.turn >= LAST) S.over = true;
    if (S.turn >= LAST && S.aboard > 0) msg += ' Night and the crew’s strength are both gone. The ' + S.aboard + ' in the boat are put ashore at first light, alive.';
    if (S.turn >= LAST && S.aboard > 0) { S.landed += S.aboard; S.aboard = 0; }
    S.log.push(msg.trim());
    return null;
  }

  if (typeof document === 'undefined') { module.exports = { build: build, fresh: fresh, step: step, onBank: onBank, downwind: downwind }; return; }

  /* ---------- page ---------- */
  function $(id) { return document.getElementById(id); }
  var cv = $('sea'), ctx = cv.getContext('2d');
  var CW = cv.width, CH = cv.height, U = CW / W;
  var offset = 0, G, S, hover = null;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function clock(turn) {
    var m = (G.startMin + turn * MIN) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }
  function article(s) { return /^[aeiou]/i.test(s) ? 'an ' : 'a '; }

  function newGame() {
    var d = dateFor(offset);
    G = build(seedFor(d));
    S = fresh(G);
    $('dayOut').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (offset === 0 ? ' (today)' : '');
    $('rWho').textContent = G.station + ' lifeboat station · ' + G.county + ' · ' + G.year;
    $('rName').textContent = 'The ' + G.shipName + ', ' + article(G.ship.kind) + G.ship.kind + ', on ' + G.bankName;
    $('rBlurb').innerHTML = 'Out of ' + G.ship.from + ', she has driven onto the outer bank in a gale from the <b>' + point(G.windFrom) +
      '</b>, force <b>' + G.force + '</b>. Through the glass the coxswain counts <b>' + G.people + '</b> in her rigging. The maroons went at ' +
      clock(0) + '. The lifeboat is the <b>' + G.boat + '</b>, twelve oars, a lugsail, an anchor and four lengths of cable, and she can carry ' + CAP + ' besides her crew.';
    var lo = Math.max(2, Math.round((G.breakAt - 3) * MIN / 60 * 2) / 2), hi = lo + 1;
    $('rBook').textContent = '“She’ll not hold above ' + lo + ' or ' + hi + ' hours on that bank, and the glass is still dropping: the wind will shift before long. Pull out to windward of her, let go the anchor, and veer down on the cable. Don’t go in on the broken water without it.”';
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('reveal').style.display = 'none'; $('bAgain').style.display = 'none';
    $('msg').textContent = '';
    render();
  }
  function restart() { S = fresh(G); $('verdict').innerHTML = ''; $('verdict').className = 'verdict'; $('reveal').style.display = 'none'; $('bAgain').style.display = 'none'; $('msg').textContent = ''; render(); }

  function act(a) {
    if (S.over) return;
    var refusal = step(G, S, a);
    if (refusal) { if (refusal.length) $('msg').textContent = refusal; render(); return; }
    var last = S.log[S.log.length - 1];
    $('msg').innerHTML = '<b>' + clock(S.turn) + '</b> · ' + last;
    render();
    if (S.over) finish();
  }

  function render() {
    var d = downwind(G, S.turn), wb = windAt(G, S.turn), t = tideAt(G, S.turn);
    $('hWhen').textContent = clock(S.turn) + ' · ' + (S.turn * MIN) + ' min out';
    $('hWind').textContent = point(wb) + ' ' + G.force + ' · tide ' + (t > 0 ? 'E' : 'W');
    $('hCrew').textContent = Math.round(S.strength) + '%';
    $('hCrewBox').className = S.strength < 30 ? 'alarm' : '';
    $('hPeople').textContent = S.aboard + ' / ' + S.onWreck + ' / ' + S.landed;
    $('hPeopleBox').className = S.drowned ? 'alarm' : '';
    $('bSail').setAttribute('aria-pressed', S.sail ? 'true' : 'false');
    $('bSail').firstChild.nodeValue = S.sail ? 'Under sail ' : 'Under oars ';
    $('bSail').querySelector('small').textContent = S.sail ? 'tap to down sail and out oars' : 'tap to set the lugsail';
    $('bAnchor').firstChild.nodeValue = S.anchor ? 'Weigh anchor ' : 'Let go anchor ';
    $('bAnchor').querySelector('small').textContent = S.anchor ? 'costs ' + (2 + 2 * S.anchor.len) + ' strength' : 'then the pad veers, hauls and sheers';
    var dist = wreckDist(G, S);
    $('bTake').disabled = S.over || S.broken || S.onWreck === 0;
    $('bTake').querySelector('small').textContent = dist <= 0.8 ? (S.anchor ? 'six a turn on the cable' : 'two a turn, alongside, with damage') : num(dist) + ' lengths off';
    var pad = document.querySelectorAll('#pad button[data-k]');
    for (var i = 0; i < pad.length; i++) {
      var k = +pad[i].getAttribute('data-k'), v = vec(k * 45), head = -(v.x * d.x + v.y * d.y), lab;
      if (S.anchor) { var al = -head; lab = al > 0.6 ? 'veer' : al < -0.6 ? 'haul' : 'sheer'; }
      else if (S.sail) lab = head > 0.45 ? '—' : head > 0 ? 'close-hauled' : 'sail';
      else lab = head > 0.6 ? 'head sea' : head < -0.6 ? 'run' : 'pull';
      pad[i].querySelector('small').textContent = lab;
      pad[i].disabled = S.over || (S.sail && head > 0.45);
    }
    $('bRest').querySelector('small').textContent = S.anchor ? 'ride to it' : 'drift';
    $('bAnchor').disabled = S.over; $('bSail').disabled = S.over || !!S.anchor;
    $('plan').innerHTML = advice(dist);
    draw();
  }
  function num(x) { return x.toFixed(1); }

  function advice(dist) {
    if (S.over) return 'The service is over. The record is below.';
    var wb = windAt(G, S.turn);
    if (S.aboard >= CAP || (S.aboard > 0 && S.onWreck === 0)) return '<b>Boat loaded.</b> Run for the beach: <i>' + (S.anchor ? 'weigh the anchor, then ' : '') + 'pull or sail south</i>. Anywhere on the sand will do; by the boathouse the crew get more rest.';
    if (S.anchor) {
      if (dist <= 0.8) return '<b>Lying under her lee.</b> Take them off: six a turn while the cable holds you.';
      return '<b>Riding to the anchor.</b> Veer to drop down the wind towards her, sheer to slide across it. The wreck is ' + num(dist) + ' lengths off.';
    }
    var ux = G.wx - S.x, uy = G.wy - S.y, d = vec(wb + 180);
    var upwind = -(ux * d.x + uy * d.y); // how far the wreck lies to windward of you
    if (upwind > 0.4) return '<b>She lies to windward.</b> Keep working up the wind (from the ' + point(wb) + ') until you are past her, then anchor and veer down.';
    if (dist <= 0.8) return '<b>Alongside without an anchor.</b> You can snatch two a turn, but the sea will knock the boat about.';
    return '<b>You are to windward of her.</b> Let go the anchor here and veer down on up to four lengths of cable.';
  }

  /* ---------- drawing ---------- */
  var phase = 0;
  function px(x) { return x * U; }
  function draw() {
    ctx.clearRect(0, 0, CW, CH);
    var g = ctx.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, '#0d2233'); g.addColorStop(0.85, '#173a4d'); g.addColorStop(1, '#1d4255');
    ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);

    // spindrift streaks running down the wind
    var d = downwind(G, S.turn);
    ctx.strokeStyle = 'rgba(200,225,240,.18)'; ctx.lineWidth = 1.2;
    for (var i = 0; i < G.streaks.length; i++) {
      var s = G.streaks[i], p = (s.p + phase * (0.4 + G.force * 0.06)) % 1;
      var x = ((s.x + d.x * p * 2) % W + W) % W, y = ((s.y + d.y * p * 2) % SHORE + SHORE) % SHORE;
      ctx.beginPath(); ctx.moveTo(px(x), px(y)); ctx.lineTo(px(x + d.x * s.l), px(y + d.y * s.l)); ctx.stroke();
    }

    // banks and their broken water
    G.banks.forEach(function (b) {
      ctx.save(); ctx.translate(px(b.cx), px(b.cy));
      ctx.beginPath(); ctx.ellipse(0, 0, px(b.rx), px(b.ry), 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(214,196,150,.22)'; ctx.fill();
      ctx.setLineDash([3, 5]); ctx.lineDashOffset = -phase * 40;
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    });

    // the beach and the boathouse
    ctx.fillStyle = '#7d6d4c'; ctx.fillRect(0, px(SHORE + 0.15), CW, CH);
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    for (var f = 0; f < W; f += 0.5) ctx.fillRect(px(f), px(SHORE + 0.05) + Math.sin(f * 3 + phase * 6) * 2, px(0.3), 2);
    ctx.fillStyle = '#2b2219'; ctx.fillRect(px(G.sx - 0.5), px(SHORE + 0.45), px(1), px(0.55));
    ctx.beginPath(); ctx.moveTo(px(G.sx - 0.62), px(SHORE + 0.47)); ctx.lineTo(px(G.sx), px(SHORE + 0.15)); ctx.lineTo(px(G.sx + 0.62), px(SHORE + 0.47)); ctx.fillStyle = '#a33b2e'; ctx.fill();
    ctx.fillStyle = '#e8dcc0'; ctx.font = '600 11px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
    ctx.fillText(G.station.toUpperCase(), px(G.sx), CH - 4);
    ctx.textAlign = 'left';

    // the wreck
    ctx.save(); ctx.translate(px(G.wx), px(G.wy));
    if (!S.broken) {
      ctx.rotate(0.35);
      ctx.fillStyle = '#3a2a1e'; ctx.beginPath(); ctx.ellipse(0, 0, px(0.55), px(0.18), 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 2;
      [-0.22, 0.18].forEach(function (m) { ctx.beginPath(); ctx.moveTo(px(m), 0); ctx.lineTo(px(m) - 4, -px(0.62)); ctx.stroke(); });
      ctx.fillStyle = '#ffd27a';
      for (var k = 0; k < S.onWreck; k++) {
        var mast = k % 2 ? 0.18 : -0.22, hgt = 0.12 + Math.floor(k / 2) * 0.045;
        ctx.fillRect(px(mast) - 2 - hgt * 6, -px(hgt) - 2, 4, 4);
      }
    } else {
      ctx.strokeStyle = '#6b5236'; ctx.lineWidth = 3;
      for (var b = 0; b < 6; b++) { ctx.beginPath(); var a = b * 1.1; ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 8); ctx.lineTo(Math.cos(a) * 10 + 9 * Math.cos(a * 2), Math.sin(a) * 8 + 6); ctx.stroke(); }
    }
    ctx.restore();

    // track
    ctx.strokeStyle = 'rgba(255,170,90,.55)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5; ctx.beginPath();
    S.track.forEach(function (p, j) { if (j) ctx.lineTo(px(p[0]), px(p[1])); else ctx.moveTo(px(p[0]), px(p[1])); });
    ctx.stroke(); ctx.setLineDash([]);

    // anchor and cable
    if (S.anchor) {
      var ax = px(S.anchor.x), ay = px(S.anchor.y);
      ctx.strokeStyle = '#d7dde5'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(px(S.x), px(S.y)); ctx.stroke();
      ctx.beginPath(); ctx.arc(ax, ay - 5, 2.5, 0, Math.PI * 2); ctx.moveTo(ax, ay - 2.5); ctx.lineTo(ax, ay + 5);
      ctx.moveTo(ax - 5, ay + 2); ctx.quadraticCurveTo(ax, ay + 8, ax + 5, ay + 2); ctx.stroke();
    }

    // the lifeboat
    ctx.save(); ctx.translate(px(S.x), px(S.y));
    var hd = S.anchor ? Math.atan2(-d.y, -d.x) + Math.PI / 2 : S.heading * Math.PI / 180;
    ctx.rotate(hd);
    ctx.fillStyle = '#e9eef3'; ctx.beginPath(); ctx.ellipse(0, 0, 5, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f5f8b'; ctx.fillRect(-5, -2, 10, 4);
    if (S.sail) { ctx.fillStyle = '#c8553d'; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(11, 4); ctx.lineTo(0, 4); ctx.fill(); }
    else { ctx.strokeStyle = '#e9eef3'; ctx.lineWidth = 1.2; for (var o = -8; o <= 6; o += 4) { ctx.beginPath(); ctx.moveTo(-5, o); ctx.lineTo(-12, o + 2); ctx.moveTo(5, o); ctx.lineTo(12, o + 2); ctx.stroke(); } }
    ctx.fillStyle = '#ffd27a';
    for (var q = 0; q < Math.min(S.aboard, 14); q++) ctx.fillRect(-3 + (q % 3) * 2.4, -8 + Math.floor(q / 3) * 3, 1.6, 1.6);
    ctx.restore();

    // hover target
    if (hover !== null && !S.over) {
      var hv = vec(hover * 45);
      ctx.strokeStyle = 'rgba(127,196,255,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px(S.x + hv.x * 0.5), px(S.y + hv.y * 0.5)); ctx.lineTo(px(S.x + hv.x * 1.2), px(S.y + hv.y * 1.2)); ctx.stroke();
    }

    // wind rose
    ctx.fillStyle = 'rgba(11,15,22,.75)'; ctx.fillRect(8, 8, 128, 54);
    ctx.strokeStyle = '#f2d36b'; ctx.lineWidth = 2.5;
    var cx = 34, cy = 35;
    ctx.beginPath(); ctx.moveTo(cx - d.x * 16, cy - d.y * 16); ctx.lineTo(cx + d.x * 16, cy + d.y * 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + d.x * 16, cy + d.y * 16);
    ctx.lineTo(cx + d.x * 9 - d.y * 6, cy + d.y * 9 + d.x * 6); ctx.lineTo(cx + d.x * 9 + d.y * 6, cy + d.y * 9 - d.x * 6); ctx.closePath();
    ctx.fillStyle = '#f2d36b'; ctx.fill();
    ctx.fillStyle = '#e6edf3'; ctx.font = '600 11px ui-monospace,Menlo,monospace';
    ctx.fillText(point(windAt(G, S.turn)) + ' ' + G.force, 58, 30);
    ctx.fillStyle = '#9fb3c4';
    ctx.fillText('tide ' + (tideAt(G, S.turn) > 0 ? '→ E' : '← W'), 58, 46);
    ctx.fillText('north ↑', 58, 58);
  }

  function loop() { phase = (phase + 0.0025) % 1; draw(); requestAnimationFrame(loop); }

  function finish() {
    var saved = S.landed, all = G.people;
    var v = $('verdict');
    var tone = saved === all ? 'good' : saved >= all / 2 ? 'warn' : '';
    v.className = 'verdict ' + tone;
    var head = saved === all ? 'Every soul off her.' : saved === 0 ? 'No one brought ashore.' : saved + ' of ' + all + ' brought ashore.';
    v.innerHTML = '<p><b>' + head + '</b> The ' + G.boat + ' was out ' + Math.floor(S.turn * MIN / 60) + ' h ' + (S.turn * MIN % 60) + ' min and made ' + S.trips + ' landing' + (S.trips === 1 ? '' : 's') + '.</p>' +
      '<p>' + (S.drowned ? S.drowned + ' were lost with the ' + G.shipName + '. ' : '') +
      (S.seas ? 'Seas broke aboard ' + S.seas + ' time' + (S.seas === 1 ? '' : 's') + ' on the banks. ' : 'You kept her out of the broken water. ') +
      'The crew came back with ' + Math.round(S.strength) + '% of their strength.</p>';
    $('bAgain').style.display = '';
    var r = $('reveal');
    var best = Math.ceil(all / CAP);
    r.innerHTML = '<h5>What the day’s number had decided</h5>' +
      '<table class="card"><tr><th>Item</th><th>Value</th></tr>' +
      '<tr><td>The wreck breaks up</td><td class="n">' + clock(G.breakAt) + '</td></tr>' +
      '<tr><td>People first washed out of the rigging</td><td class="n">' + clock(G.breakAt - 6) + '</td></tr>' +
      '<tr><td>Wind shifted, ' + point(G.windFrom) + ' to ' + point(G.windFrom + G.shift) + '</td><td class="n">' + clock(G.shiftAt) + '</td></tr>' +
      '<tr><td>Tide turned</td><td class="n">' + clock(G.tideTurn) + '</td></tr>' +
      '<tr><td>Trips needed with a boat for ' + CAP + '</td><td class="n">' + best + '</td></tr></table>' +
      '<p>The orange dashes on the chart are the whole of your track.</p>';
    r.style.display = '';
    render();
  }

  /* ---------- input ---------- */
  function dirAt(ev) {
    var r = cv.getBoundingClientRect();
    var x = (ev.clientX - r.left) * CW / r.width / U - S.x, y = (ev.clientY - r.top) * CH / r.height / U - S.y;
    if (Math.hypot(x, y) < 0.35) return null;
    var b = Math.atan2(x, -y) * 180 / Math.PI;
    return ((Math.round(b / 45) % 8) + 8) % 8;
  }
  cv.addEventListener('mousemove', function (ev) {
    hover = dirAt(ev);
    var r = cv.getBoundingClientRect();
    var x = (ev.clientX - r.left) * CW / r.width / U, y = (ev.clientY - r.top) * CH / r.height / U;
    var here = y > SHORE ? 'the beach' : onBank(G, x, y) ? 'broken water on the bank' : 'deep water';
    $('cellOut').textContent = (hover === null ? 'Click around the boat to choose a heading.' : 'Click to head ' + DIRS[hover] + '.') + ' Under the pointer: ' + here + ', ' + num(Math.hypot(x - G.wx, y - G.wy)) + ' lengths from the wreck.';
    if (still) draw();
  });
  cv.addEventListener('mouseleave', function () { hover = null; if (still) draw(); });
  cv.addEventListener('click', function (ev) {
    var k = dirAt(ev);
    if (k === null) act({ type: 'rest' }); else act({ type: 'dir', k: k });
  });
  document.querySelectorAll('#pad button[data-k]').forEach(function (b) {
    b.addEventListener('click', function () { act({ type: 'dir', k: +b.getAttribute('data-k') }); });
  });
  $('bRest').addEventListener('click', function () { act({ type: 'rest' }); });
  $('bAnchor').addEventListener('click', function () { act({ type: 'anchor' }); });
  $('bSail').addEventListener('click', function () { act({ type: 'sail' }); });
  $('bTake').addEventListener('click', function () { act({ type: 'take' }); });
  $('bAgain').addEventListener('click', restart);
  $('btnDayPrev').addEventListener('click', function () { offset--; newGame(); });
  $('btnDayNext').addEventListener('click', function () { offset++; newGame(); });
  $('btnDayToday').addEventListener('click', function () { offset = 0; newGame(); });
  var KEYS = { '8': 0, '9': 1, '6': 2, '3': 3, '2': 4, '1': 5, '4': 6, '7': 7, ArrowUp: 0, ArrowRight: 2, ArrowDown: 4, ArrowLeft: 6 };
  document.addEventListener('keydown', function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var k = ev.key;
    if (k in KEYS) { act({ type: 'dir', k: KEYS[k] }); ev.preventDefault(); }
    else if (k === '5' || k === ' ') { if (tag === 'BUTTON' && k === ' ') return; act({ type: 'rest' }); ev.preventDefault(); }
    else if (k === 'a' || k === 'A') { act({ type: 'anchor' }); ev.preventDefault(); }
    else if (k === 's' || k === 'S') { act({ type: 'sail' }); ev.preventDefault(); }
    else if (k === 't' || k === 'T') { act({ type: 'take' }); ev.preventDefault(); }
  });

  newGame();
  $('cellOut').textContent = 'Click around the boat to choose a heading. Click the boat itself to lie to and rest.';
  if (!still) requestAnimationFrame(loop);
})();
