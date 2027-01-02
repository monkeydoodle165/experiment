/* Drift — shared navigation.
   ROOMS is the single list of every room, oldest first. Each page's <nav> only holds
   Home and an "All rooms" fallback link; this script builds the rest, so every page
   always lists every room. To add a room, append ONE line to the end of ROOMS. */
(function () {
  'use strict';

  var ROOMS = [
    // [file, title, tag]
    ["garden.html", "The Garden", "interactive"],
    ["chimes.html", "The Chimes", "audio"],
    ["lattice.html", "The Lattice", "puzzle"],
    ["almanac.html", "The Almanac", "writing"],
    ["observatory.html", "The Observatory", "star chart"],
    ["atlas.html", "The Atlas", "map"],
    ["menagerie.html", "The Menagerie", "simulation"],
    ["orrery.html", "The Orrery", "orrery"],
    ["codex.html", "The Codex", "language"],
    ["chronicle.html", "The Chronicle", "history"],
    ["folly.html", "The Folly", "architecture"],
    ["engine.html", "The Engine", "mechanism"],
    ["loom.html", "The Loom", "weaving"],
    ["exchange.html", "The Exchange", "economy"],
    ["gambit.html", "The Gambit", "opponent"],
    ["warren.html", "The Warren", "adventure"],
    ["inquest.html", "The Inquest", "deduction"],
    ["span.html", "The Span", "engineering"],
    ["junction.html", "The Junction", "signalling"],
    ["bureau.html", "The Bureau", "cryptanalysis"],
    ["foundry.html", "The Foundry", "type"],
    ["kiln.html", "The Kiln", "ceramics"],
    ["lens.html", "The Lens", "optics"],
    ["tide.html", "The Tide", "tides"],
    ["belfry.html", "The Belfry", "bells"],
    ["apiary.html", "The Apiary", "bees"],
    ["lights.html", "The Lights", "pilotage"],
    ["trench.html", "The Trench", "archaeology"],
    ["gnomon.html", "The Gnomon", "sundials"],
    ["heartwood.html", "The Heartwood", "tree rings"],
    ["benchmark.html", "The Benchmark", "levelling"],
    ["herbarium.html", "The Herbarium", "botany"],
    ["seismograph.html", "The Seismograph", "seismology"],
    ["glass.html", "The Glass", "weather"],
    ["cloister.html", "The Cloister", "heredity"],
    ["assay.html", "The Assay", "chemistry"],
    ["pump.html", "The Pump", "epidemiology"],
    ["pyx.html", "The Pyx", "metrology"],
    ["ballot.html", "The Ballot", "social choice"],
    ["mere.html", "The Mere", "population ecology"],
    ["hold.html", "The Hold", "naval architecture"],
    ["wire.html", "The Wire", "telegraphy"],
    ["press.html", "The Press", "printing"],
    ["vat.html", "The Vat", "dyeing"],
    ["lock.html", "The Lock", "canals"],
    ["spinet.html", "The Spinet", "tuning"],
    ["gauge.html", "The Gauge", "gauging"],
    ["ledger.html", "The Ledger", "bookkeeping"],
    ["regulator.html", "The Regulator", "horology"],
    ["sounding.html", "The Sounding", "hydrography"],
    ["fireworks.html", "The Fireworks", "pyrotechny"],
    ["aerostat.html", "The Aerostat", "aeronautics"],
    ["mill.html", "The Mill", "milling"],
    ["trial.html", "The Trial", "herding"],
    ["plate.html", "The Plate", "photography"],
    ["forge.html", "The Forge", "smithing"],
    ["bakehouse.html", "The Bakehouse", "baking"],
    ["ropewalk.html", "The Ropewalk", "ropemaking"],
    ["hayfield.html", "The Hayfield", "haymaking"],
    ["dairy.html", "The Dairy", "buttermaking"],
    ["saltpan.html", "The Saltpan", "saltmaking"],
    ["chandlery.html", "The Chandlery", "candlemaking"],
    ["maltings.html", "The Maltings", "malting"],
    ["ferry.html", "The Ferry", "ferrying"],
    ["tollgate.html", "The Tollgate", "turnpike"],
    ["lamplighter.html", "The Lamplighter", "street lighting"],
    ["firebreak.html", "The Firebreak", "firefighting"],
    ["icehouse.html", "The Icehouse", "a winter's work"],
    ["meadow.html", "The Water Meadow", "a winter's work"],
    ["decoy.html", "The Decoy", "a season's patience"],
    ["lambing.html", "The Lambing Fold", "six weeks of nights"],
    ["sheepwash.html", "The Sheepwash", "five weeks of June"],
    ["hopgarden.html", "The Hop Garden", "four weeks of September"],
    ["cidermill.html", "The Cider Mill", "five weeks to Martinmas"],
    ["threshing.html", "The Threshing Barn", "Martinmas to Lady Day"],
    ["sowing.html", "The Seed Field", "Lady Day into May"],
    ["charcoal.html", "The Charcoal Pitch", "two days and nights"],
    ["hedge.html", "The Hedge", "three winter days"],
    ["plough.html", "The Plough", "Plough Monday to Candlemas"],
    ["watermeadow.html", "The Water Meadow", "Christmas to the first bite"],
    ["frostfair.html", "The Frost Fair", "However long the frost holds"],
    ["lifeboat.html", "The Lifeboat", "Until she breaks up"],
    ["snowdrift.html", "The Snowdrift", "Two short days after the blizzard"],
    ["sorting.html", "The Sorting Carriage", "Overnight, in Christmas week"],
    ["waits.html", "The Waits", "Seven till one, in Christmas week"],
    ["roast.html", "The Roasting Fire", "Christmas morning, until dinner"],
    ["pantomime.html", "The Transformation Scene", "Boxing Night, forty-four bars"],
    ["curling.html", "The Curling Pond", "Between Christmas and New Year, thirteen stones"],
    ["firstfoot.html", "The First Foot", "Hogmanay, midnight until three"],
    ["roofbox.html", "The Roof-Box", "Midwinter dawn, five thousand years ago"],
    ["iceyacht.html", "The Ice Yacht", "Christmas week, one race on the river ice"],
    ["snowcrystal.html", "The Snow Crystal", "Christmas week, one storm, eight plates"],
    ["candletree.html", "The Candle Tree", "Christmas Eve, from the bell to bedtime"],
    ["snapdragon.html", "The Snapdragon", "Christmas night, the lamps out"],
    ["marilwyd.html", "The Mari Lwyd", "Boxing Night, a verse at the door"],
    ["figure.html", "The Figure", "Christmas week, an eight on the pond"],
    ["lantern.html", "The Magic Lantern", "Christmas week, dissolving views"],
    ["toboggan.html", "The Toboggan", "Christmas week, head first down the ice"],
    ["pouring.html", "The Pouring", "New Year's Eve, molten lead in cold water"],
    ["dip.html", "The Dip", "New Year's Day, out to the buoy and back"],
    ["hood.html", "The Hood", "Twelfth Day, the sway to the pub door"],
    ["distaff.html", "The Distaff", "St Distaff's Day, partly work and partly play"]
  ];

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function short(t) { return t.replace(/^The /, ''); }

  var here = location.pathname.split('/').pop() || 'index.html';
  var idx = -1;
  for (var i = 0; i < ROOMS.length; i++) if (ROOMS[i][0] === here) idx = i;

  function init() {
    var links = document.querySelector('.nav .nav-links');
    if (links) buildNav(links);

    // Front-page helpers (no-ops on other pages).
    var newest = ROOMS[ROOMS.length - 1];
    document.querySelectorAll('[data-newest]').forEach(function (a) {
      a.href = newest[0];
      a.textContent = 'Newest: ' + newest[1];
    });
    document.querySelectorAll('[data-random]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        location.href = ROOMS[Math.floor(Math.random() * ROOMS.length)][0];
      });
    });
    document.querySelectorAll('[data-room-count]').forEach(function (n) { n.textContent = ROOMS.length; });
  }

  function buildNav(links) {
    var html = '<a href="./"' + (idx < 0 && here === 'index.html' ? ' class="on"' : '') + '>Home</a>';
    if (idx >= 0) {
      var prev = ROOMS[(idx - 1 + ROOMS.length) % ROOMS.length];
      var next = ROOMS[(idx + 1) % ROOMS.length];
      html += '<a class="nav-step" href="' + prev[0] + '" title="Previous room: ' + esc(prev[1]) + '">\u2190<span> ' + esc(short(prev[1])) + '</span></a>';
      html += '<a class="nav-step" href="' + next[0] + '" title="Next room: ' + esc(next[1]) + '"><span>' + esc(short(next[1])) + ' </span>\u2192</a>';
    }
    html += '<button type="button" class="nav-rooms-btn" aria-expanded="false" aria-controls="nav-rooms">Rooms <span class="nav-count">' + ROOMS.length + '</span></button>';
    links.innerHTML = html;

    var panel = document.createElement('div');
    panel.id = 'nav-rooms';
    panel.className = 'nav-panel';
    panel.hidden = true;
    var items = ROOMS.map(function (r, i) {
      return '<a href="' + r[0] + '"' + (i === idx ? ' class="on" aria-current="page"' : '') +
        ' data-q="' + esc((r[1] + ' ' + r[2]).toLowerCase()) + '"><b>' + String(i + 1).padStart(2, '0') + '</b>' +
        esc(short(r[1])) + '</a>';
    }).join('');
    panel.innerHTML =
      '<div class="wrap">' +
        '<input type="search" class="nav-filter" placeholder="Find a room\u2026" aria-label="Filter rooms">' +
        '<div class="nav-grid">' + items + '</div>' +
      '</div>';
    links.closest('.nav').appendChild(panel);

    var btn = links.querySelector('.nav-rooms-btn');
    var input = panel.querySelector('.nav-filter');
    function setOpen(open) {
      panel.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) input.focus();
    }
    btn.addEventListener('click', function () { setOpen(panel.hidden); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { setOpen(false); btn.focus(); } });
    document.addEventListener('click', function (e) { if (!panel.hidden && !e.target.closest('.nav')) setOpen(false); });
    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase();
      panel.querySelectorAll('.nav-grid a').forEach(function (a) { a.hidden = q && a.getAttribute('data-q').indexOf(q) < 0; });
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { var first = panel.querySelector('.nav-grid a:not([hidden])'); if (first) location.href = first.getAttribute('href'); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
