/* Drift — The Mari Lwyd
   Boxing Night in a Glamorgan village, some time in the nineteenth century. A party of men comes to the door with
   the Mari Lwyd, a horse's skull on a pole under a white sheet, and sings a verse demanding to be let in. The
   household must sing one back. This contest, the pwnco, goes on until one side runs out of verses.
   Here the party sings four-line verses in English, and you answer each with a couplet built from an opening and
   an ending. Both lines must rhyme with the last line they sang, nobody may use a rhyme word twice in the night,
   each line must have seven beats, and the first line must answer what they sang. Every fault, and every silence,
   turns the crowd in the lane towards the Mari. The day's number picks the village, the year, the weather, the
   leader of the party, how many verses he knows, how long he will wait for you, and the order he sings them in. */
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
    var h = s ^ 0x3b71a9c5;
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^ (h >>> 16)) ^ 0x4e1f7) >>> 0;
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
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  var BEATS = 7;

  /* ---------- the world ---------- */
  var PLACES = [
    ['Llangynwyd, above the Llynfi valley', 'The old village on the hill, where they say the Mari has come round every Christmas since anyone can remember. The church clock has just struck nine.'],
    ['Pencoed, on the edge of the Vale', 'A long street of cottages and a smithy. Your house is the last before the common, so they will have been drinking at every door on the way.'],
    ['Llantrisant, on its hilltop', 'The lane up from the Bull Ring is steep and iced, and you heard them coming a long while before you saw the lantern.'],
    ['St Fagans, outside Cardiff', 'A thatched cottage by the castle wall. The fire is banked up and the cakes are on the dresser, but nobody is supposed to know that yet.'],
    ['Cowbridge, in the Vale of Glamorgan', 'A farmhouse just off the high street. The farm men are inside with you, and all of them are on the side of the lane.'],
    ['Llantwit Major, near the sea', 'The wind is off the Channel and the lantern keeps guttering. Your father won the pwnco at this door three years running, and everybody knows it.'],
    ['a farm above Pontypridd', 'Half a mile from the nearest neighbour. They have come up the track in the dark with the Mari on somebody\u2019s shoulder, singing all the way.']
  ];
  var LEADERS = [
    ['Twm the carter', 'knows a great many verses, but sings slowly', 6, 70],
    ['Shoni the harper', 'is quick, and plays a run on the harp between verses', 6, 55],
    ['Dai the smith', 'has a voice like a bull and not much patience', 5, 48],
    ['Ianto the cobbler', 'is famous for his verses and gives nobody long to answer', 7, 46],
    ['Morgan the tailor', 'is a gentle man who only does this once a year', 5, 75],
    ['Evan the miller', 'has been drinking since dinner, and keeps forgetting whose turn it is', 6, 64],
    ['old Wil from the quarry', 'has led the Mari round for thirty winters', 7, 58]
  ];
  var WEATHER = [
    { name: 'a hard frost and every star out', snow: 0, stars: 1 },
    { name: 'thin snow falling, and more to come', snow: 0.6, stars: 0 },
    { name: 'a thick fall of snow that has been coming down since tea', snow: 1, stars: 0 },
    { name: 'a clear cold night, with snow lying from last week', snow: 0.1, stars: 1 }
  ];
  var HOUSE = ['your mother', 'your grandmother', 'your wife', 'your sister', 'your uncle', 'the old lodger', 'your father'];
  var RIBBONS = [['#d44', '#e9c33b', '#3a9a55'], ['#3b6ed4', '#e9e9e9', '#d44'], ['#d47a3b', '#8a3bd4', '#e9c33b'], ['#3ad4b8', '#d43b9a', '#e9e9e9']];

  /* ---------- the verses ----------
     Rhyme families, judged by ear. Each ending carries its words, its beats and its rhyme word.
     Traps are endings that look as if they rhyme on paper but do not when sung. */
  var FAM = {
    NIGHT: { label: '-ight', tails: [
      ['and say goodnight', 4, 'goodnight'], ['by candlelight', 4, 'candlelight'], ['it\u2019s only right', 4, 'right'],
      ['till morning light', 4, 'light'], ['with all your might', 4, 'might'], ['not a bite', 3, 'bite'],
      ['a sorry sight', 4, 'sight'], ['the stars are bright', 4, 'bright'], ['in the frost so white', 5, 'white'],
      ['into the night', 4, 'night'], ['hold on tight', 3, 'tight'], ['pack up and take flight', 5, 'flight']
    ], traps: [['a heavy weight', 4, 'weight'], ['a load of freight', 4, 'freight']] },
    DOOR: { label: '-ore', tails: [
      ['outside my door', 4, 'door'], ['on the floor', 3, 'floor'], ['and ask no more', 4, 'more'],
      ['as before', 3, 'before'], ['your throats are sore', 4, 'sore'], ['a dreadful roar', 4, 'roar'],
      ['on the shore', 3, 'shore'], ['since days of yore', 4, 'yore'], ['a grunting boar', 4, 'boar'],
      ['what a bore', 3, 'bore'], ['the clock strikes four', 4, 'four']
    ], traps: [['at this late hour', 4, 'hour']] },
    COLD: { label: '-old', tails: [
      ['out in the cold', 4, 'cold'], ['you\u2019ve been told', 3, 'told'], ['brave and bold', 3, 'bold'],
      ['grey and old', 3, 'old'], ['for all your gold', 4, 'gold'], ['I\u2019ll keep my hold', 4, 'hold'],
      ['back to the fold', 4, 'fold'], ['the mare is sold', 4, 'sold'], ['the bells have tolled', 4, 'tolled']
    ], traps: [['the whole wide world', 4, 'world'], ['what I could', 3, 'could']] },
    BEER: { label: '-eer', tails: [
      ['and get no beer', 4, 'beer'], ['you\u2019ll not come here', 4, 'here'], ['full of cheer', 3, 'cheer'],
      ['never fear', 3, 'fear'], ['loud and clear', 3, 'clear'], ['come not near', 3, 'near'],
      ['all the year', 3, 'year'], ['like a frightened deer', 5, 'deer'], ['you old dear', 3, 'dear'],
      ['a buccaneer', 4, 'buccaneer'], ['and disappear', 4, 'disappear']
    ], traps: [['a dancing bear', 4, 'bear']] },
    SING: { label: '-ing', tails: [
      ['the song you sing', 4, 'sing'], ['a sorry thing', 4, 'thing'], ['the bells may ring', 4, 'ring'],
      ['till the spring', 3, 'spring'], ['fit for a king', 4, 'king'], ['the gifts you bring', 4, 'bring'],
      ['a broken wing', 4, 'wing'], ['on a string', 3, 'string'], ['everything', 3, 'everything'],
      ['and feel the sting', 4, 'sting']
    ], traps: [['your tune is thin', 4, 'thin']] },
    SNOW: { label: '-ow', tails: [
      ['in the snow', 3, 'snow'], ['high and low', 3, 'low'], ['the winds will blow', 4, 'blow'],
      ['the cock will crow', 4, 'crow'], ['the answer\u2019s no', 4, 'no'], ['to and fro', 3, 'fro'],
      ['long ago', 3, 'ago'], ['you\u2019re far too slow', 4, 'slow'], ['as you well know', 4, 'know'],
      ['where the rivers flow', 5, 'flow'], ['row on row', 3, 'row']
    ], traps: [['here and now', 3, 'now'], ['behind the plough', 4, 'plough']] },
    BREAD: { label: '-ed', tails: [
      ['go to bed', 3, 'bed'], ['from your head', 3, 'head'], ['as I have said', 4, 'said'],
      ['and won\u2019t be fed', 4, 'fed'], ['the sky is red', 4, 'red'], ['for a crust of bread', 5, 'bread'],
      ['your mare is dead', 4, 'dead'], ['your wits have fled', 4, 'fled'], ['go home instead', 4, 'instead'],
      ['by a thread', 3, 'thread']
    ], traps: [['a jug of mead', 4, 'mead']] },
    MOON: { label: '-oon', tails: [
      ['under the moon', 4, 'moon'], ['out of tune', 3, 'tune'], ['a silver spoon', 4, 'spoon'],
      ['the dawn comes soon', 4, 'soon'], ['you old buffoon', 4, 'buffoon'], ['before the noon', 4, 'noon'],
      ['like a loon', 3, 'loon'], ['in a big balloon', 5, 'balloon'], ['afternoon', 3, 'afternoon'],
      ['in a swoon', 3, 'swoon'], ['by the end of June', 5, 'June']
    ], traps: [['a sudden flood', 4, 'flood']] }
  };

  // what each verse of theirs is about, and the openings that answer it
  var TOPICS = {
    entry: { say: 'they want to be let in', heads: [['The bolt is shot', 4], ['Not one step in', 4], ['Door stays shut', 3], ['Not tonight', 3]] },
    drink: { say: 'they want drink', heads: [['The barrel\u2019s dry', 4], ['Drink the rain', 3], ['Not a drop', 3], ['The cask is cold', 4]] },
    singing: { say: 'they are boasting of their singing', heads: [['Croaking crows', 3], ['Your tune is cracked', 4], ['Hoarse as geese', 3], ['You bray like mules', 4]] },
    horse: { say: 'they are boasting of the Mari', heads: [['Bag of bones', 3], ['Your nag is lame', 4], ['Mangy mare', 3], ['That skull is cracked', 4]] },
    cold: { say: 'they say they are frozen', heads: [['Then go home', 3], ['Stamp your feet', 3], ['Warm yourselves', 3], ['Then run back home', 4]] },
    threat: { say: 'they are threatening you with the Mari', heads: [['Snap away', 3], ['Toothless jaws', 3], ['Your teeth are loose', 4], ['Bite the wall', 3]] },
    food: { say: 'they want food', heads: [['The loaf is gone', 4], ['Eat the snow', 3], ['Not a crumb', 3], ['The pantry\u2019s bare', 4]] },
    insult: { say: 'they are insulting the house', heads: [['Look at you', 3], ['Mind your own', 3], ['Better than yours', 4], ['Mend your manners', 4]] }
  };
  var SHORT = { entry: 'letting them in', drink: 'drink', singing: 'their singing', horse: 'the Mari', cold: 'the cold', threat: 'the Mari biting', food: 'food', insult: 'your house' };
  var GENERIC = [
    ['So I say', 3], ['Off you go', 3], ['Hear me now', 3], ['Turn around', 3], ['Go and sleep', 3], ['Take your mare', 3],
    ['Tell your bard', 3], ['Wish you well', 3], ['Away with you', 4], ['Now get you gone', 4], ['Go back again', 4],
    ['And mark my word', 4], ['And so', 2], ['Be off with you now', 5]
  ];

  // [topic, first-couplet family, its words, last-couplet family, its words, the four lines]
  var VERSES = [
    ['entry', 'NIGHT', ['night', 'white'], 'DOOR', ['pour', 'floor'], ['Here we come through frost and night,', 'Cold and hungry, wet and white;', 'Open up and let us pour', 'Singing in across your floor.']],
    ['drink', 'SNOW', ['snow', 'row'], 'BEER', ['cheer', 'beer'], ['We have tramped through miles of snow,', 'Every lane and every row;', 'Now we\u2019ve come for Christmas cheer:', 'Fill our jugs with your best beer.']],
    ['singing', 'COLD', ['bold', 'told'], 'SING', ['sing', 'spring'], ['We are singers, brave and bold,', 'Finest voices ever told;', 'Hear the noble songs we sing,', 'Sweeter than a lark in spring.']],
    ['horse', 'MOON', ['moon', 'tune'], 'BREAD', ['head', 'red'], ['See our Mari by the moon,', 'Dancing to the harper\u2019s tune;', 'Ribbons dangle from her head,', 'Bells and baubles, green and red.']],
    ['cold', 'DOOR', ['door', 'moor'], 'COLD', ['cold', 'old'], ['We are shivering at your door,', 'Snow lies deep upon the moor;', 'Let us in out of the cold,', 'We are tired and growing old.']],
    ['threat', 'BREAD', ['bread', 'instead'], 'NIGHT', ['might', 'night'], ['If you will not give us bread,', 'Mari\u2019s jaws will snap instead;', 'She will bite with all her might', 'And have your nose off in the night.']],
    ['food', 'SING', ['everything', 'king'], 'BREAD', ['bread', 'bed'], ['Bring us cake and everything,', 'Gifts as fit for any king;', 'Butter, cheese and loaves of bread,', 'Or we\u2019ll never go to bed.']],
    ['insult', 'BEER', ['here', 'cheer'], 'SNOW', ['low', 'slow'], ['What a mean old house is here,', 'Not a candle, not a cheer,', 'Not a fire but one burnt low,', 'And the master\u2019s wits are slow.']],
    ['singing', 'NIGHT', ['night', 'right'], 'MOON', ['tune', 'noon'], ['We have practised day and night,', 'Every harmony is right;', 'You could never match our tune,', 'Croaking like a frog at noon.']],
    ['entry', 'COLD', ['bold', 'cold'], 'SNOW', ['go', 'snow'], ['Open now, for we are bold', 'And we will not stand in the cold;', 'Let us in, or we won\u2019t go,', 'We will sing here in the snow.']],
    ['drink', 'DOOR', ['door', 'more'], 'NIGHT', ['night', 'right'], ['Bring a jug out to the door,', 'Ale or cider, nothing more!', 'Pour a cup to warm the night,', 'Fill it up and fill it right.']],
    ['horse', 'SING', ['thing', 'ring'], 'COLD', ['old', 'gold'], ['Mari Lwyd\u2019s a lovely thing,', 'Hear her bells and harness ring;', 'She is grey and very old,', 'Worth her weight in shining gold.']],
    ['insult', 'BREAD', ['said', 'bread'], 'BEER', ['beer', 'near'], ['You are stingy, so it\u2019s said,', 'Mean with cheese and mean with bread;', 'You would charge the mice for beer,', 'So they say from far and near.']],
    ['threat', 'SNOW', ['row', 'snow'], 'MOON', ['soon', 'moon'], ['Mari\u2019s teeth are in a row,', 'Sharp as icicles in snow;', 'She will have your door down soon,', 'Snapping by the winter moon.']],
    ['cold', 'BEER', ['ear', 'year'], 'SING', ['sing', 'anything'], ['Frost has nipped us, ear by ear,', 'Coldest night of all the year;', 'Our numb lips can hardly sing,', 'Fingers stiff as anything.']],
    ['food', 'DOOR', ['door', 'more'], 'MOON', ['spoon', 'afternoon'], ['Bring us pudding to the door,', 'Mince pies and a dozen more;', 'Bring a ladle, bring a spoon,', 'We will eat till afternoon.']]
  ];

  var CLEAN = [
    'A groan goes up from the lane. %L takes his hat off and scratches his head.',
    'Somebody in the lane laughs before he can stop himself, and gets an elbow for it.',
    'The Mari\u2019s jaw hangs open. Even the men holding her seem to think that was a good one.',
    'Your household cheer behind you. Out in the lane they go into a huddle round the lantern.',
    'Punch shouts that it was a borrowed verse. Nobody believes him.'
  ];
  var FAULTY = [
    'The lane roars. The Mari clacks her jaw at you through the half-door.',
    'Judy shrieks with laughter and bangs her broom on the step.',
    '%L sings it back at you, mockingly, and the lane joins in.',
    'A snowball hits the door frame. The Mari rears up and snaps at the lintel.'
  ];

  /* ---------- build the night ---------- */
  var W, st, dayOffset = 0;
  function build(seed) {
    var R = rng(seed);
    var P = pick(R, PLACES), L = pick(R, LEADERS);
    var w = {
      R: R, seed: seed,
      place: P[0], blurb: P[1],
      year: int(R, 1820, 1908),
      leader: L[0], leaderNote: L[1], rounds: L[2], wait: L[3],
      weather: pick(R, WEATHER),
      house: pick(R, HOUSE),
      ribbons: pick(R, RIBBONS),
      party: int(R, 4, 6),
      order: shuffle(R, VERSES)
    };
    return w;
  }

  function fresh() {
    var R = rng(W.seed ^ 0x9e3779b9);
    var used = {};
    var s = {
      R: R, phase: 'ready', round: 0, meter: 0, used: used, log: [], queue: W.order.slice(),
      verse: null, offers: null, sel: { h1: null, t1: null, h2: null, t2: null }, focus: 1,
      shown: 0, tSing: 0, tReply: 0, left: W.wait, jaw: 0, clack: 0, flash: 0, t: 0
    };
    return s;
  }

  function wordUsed(w) { return !!st.used[w.toLowerCase()]; }
  function useWord(w) { st.used[w.toLowerCase()] = true; }

  // a verse is singable tonight if its words are fresh and the house still has a way to answer it
  function pickVerse() {
    for (var i = 0; i < st.queue.length; i++) {
      var v = st.queue[i];
      var words = v[2].concat(v[4]);
      if (words.some(wordUsed)) continue;
      st.queue.splice(i, 1);
      words.forEach(useWord);
      var off = makeOffers(v);
      if (!off) continue;
      return { v: v, off: off };
    }
    return null;
  }

  function makeOffers(v) {
    var R = st.R, F = FAM[v[3]], topic = TOPICS[v[0]];
    var fresh = F.tails.filter(function (t) { return !wordUsed(t[2]); });
    if (fresh.length < 2) return null;
    // a guaranteed answer: an answering opening and an ending that make seven, and a second line that does too
    var ans = shuffle(R, topic.heads), h1 = null, t1 = null;
    for (var i = 0; i < ans.length && !h1; i++) {
      var c = fresh.filter(function (t) { return t[1] + ans[i][1] === BEATS; });
      if (c.length) { h1 = ans[i]; t1 = pick(R, c); }
    }
    if (!h1) return null;
    var rest = fresh.filter(function (t) { return t !== t1; });
    var gen = shuffle(R, GENERIC), h2 = null, t2 = null;
    for (i = 0; i < gen.length && !h2; i++) {
      var c2 = rest.filter(function (t) { return t[1] + gen[i][1] === BEATS; });
      if (c2.length) { h2 = gen[i]; t2 = pick(R, c2); }
    }
    if (!h2) return null;
    // openings for line one: two that answer, three that answer something else
    var other = [];
    Object.keys(TOPICS).forEach(function (k) {
      if (k !== v[0]) TOPICS[k].heads.forEach(function (h) { other.push([h[0], h[1], k]); });
    });
    var l1 = [[h1[0], h1[1], v[0]]];
    var a2 = topic.heads.filter(function (h) { return h !== h1; });
    l1.push([pick(R, a2)[0], 0, v[0]]); l1[1][1] = topic.heads.filter(function (h) { return h[0] === l1[1][0]; })[0][1];
    shuffle(R, other).slice(0, 3).forEach(function (h) { l1.push(h); });
    var l2 = [h2].concat(shuffle(R, GENERIC.filter(function (g) { return g !== h2; })).slice(0, 4));
    // endings: the two that work, two or three more that rhyme, a trap if there is one, and two from elsewhere
    var tails = [t1, t2].map(function (t) { return { x: t[0], s: t[1], w: t[2], fam: v[3] }; });
    shuffle(R, rest.filter(function (t) { return t !== t2; })).slice(0, int(R, 2, 3)).forEach(function (t) {
      tails.push({ x: t[0], s: t[1], w: t[2], fam: v[3] });
    });
    // and one the party has already used tonight, if there is one, to catch the unwary
    var stale = F.tails.filter(function (t) { return wordUsed(t[2]); });
    if (stale.length && R() < 0.75) { var sx = pick(R, stale); tails.push({ x: sx[0], s: sx[1], w: sx[2], fam: v[3] }); }
    if (F.traps.length) { var tr = pick(R, F.traps); tails.push({ x: tr[0], s: tr[1], w: tr[2], fam: 'TRAP' }); }
    var fams = shuffle(R, Object.keys(FAM).filter(function (k) { return k !== v[3]; })).slice(0, 2);
    fams.forEach(function (k) { var t = pick(R, FAM[k].tails); tails.push({ x: t[0], s: t[1], w: t[2], fam: k }); });
    return {
      l1: shuffle(R, l1).map(function (h) { return { x: h[0], s: h[1], topic: h[2] }; }),
      l2: shuffle(R, l2).map(function (h) { return { x: h[0], s: h[1] }; }),
      tails: shuffle(R, tails)
    };
  }

  /* ---------- the contest ---------- */
  var timer = null;
  function startRound() {
    var nv = st.round < W.rounds ? pickVerse() : null;
    if (!nv) { finish(true); return; }
    st.round++;
    st.verse = nv.v; st.offers = nv.off;
    st.sel = { h1: null, t1: null, h2: null, t2: null }; st.focus = 1;
    st.phase = 'singing'; st.shown = 0; st.tSing = st.t;
    $('song').innerHTML = '';
    $('builder').style.display = 'none';
    setMsg(cap(W.leader) + ' strikes up the ' + ordinal(st.round) + ' verse.');
    syncHud();
  }
  function ordinal(n) { return ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][n - 1] || (n + 'th'); }

  function showLine(i) {
    var v = st.verse;
    var p = document.createElement('p');
    var line = v[5][i];
    if (i >= 2) {
      // underline the rhyme word they want answered
      var w = v[4][i - 2];
      var k = line.toLowerCase().lastIndexOf(w);
      p.innerHTML = k >= 0 ? esc(line.slice(0, k)) + '<u>' + esc(line.slice(k, k + w.length)) + '</u>' + esc(line.slice(k + w.length)) : esc(line);
    } else p.textContent = line;
    $('song').appendChild(p);
  }

  function beginReply() {
    st.phase = 'reply'; st.tReply = st.t; st.left = W.wait;
    $('builder').style.display = '';
    var fam = FAM[st.verse[3]];
    setMsg('Your turn. In that verse <b>' + esc(TOPICS[st.verse[0]].say) + '</b>, so your first line must answer that, and both lines must rhyme on <b>' +
      esc(fam.label) + '</b>, like <i>' + esc(st.verse[4][1]) + '</i>. Seven beats a line, and no word anyone has rhymed on tonight.');
    renderBuilder();
  }

  function lineBeats(h, t) { return (h ? h.s : 0) + (t ? t.s : 0); }
  function lineText(h, t) {
    if (!h && !t) return '';
    return (h ? h.x : '\u2026') + ', ' + (t ? t.x : '\u2026');
  }

  function renderBuilder() {
    var o = st.offers, s = st.sel;
    function chip(kind, i, it, on, extra) {
      return '<button type="button" class="chip' + (on ? ' on' : '') + (extra || '') + '" data-k="' + kind + '" data-i="' + i + '">' +
        esc(it.x) + '<small>' + it.s + '</small></button>';
    }
    var takenBy = function (t) { return s.t1 === t ? 1 : s.t2 === t ? 2 : 0; };
    $('c1').innerHTML = o.l1.map(function (h, i) { return chip('h1', i, h, s.h1 === h); }).join('');
    $('c2').innerHTML = o.l2.map(function (h, i) { return chip('h2', i, h, s.h2 === h); }).join('');
    $('ct').innerHTML = o.tails.map(function (t, i) {
      var tb = takenBy(t);
      return chip('t', i, t, tb > 0, tb ? ' l' + tb : '');
    }).join('');
    [1, 2].forEach(function (n) {
      var h = s['h' + n], t = s['t' + n], b = lineBeats(h, t);
      var row = $('line' + n);
      row.className = 'line' + (st.focus === n ? ' focus' : '');
      row.querySelector('.ltext').innerHTML = (h || t) ? esc(cap(lineText(h, t))) + (n === 1 ? ',' : '.') : '<span class="ph">choose an opening and an ending</span>';
      var dots = '';
      for (var k = 0; k < Math.max(BEATS, b); k++) dots += '<i class="' + (k < b ? (k < BEATS ? 'f' : 'x') : '') + '"></i>';
      row.querySelector('.beats').innerHTML = dots;
    });
    $('bSing').disabled = !(s.h1 && s.t1 && s.h2 && s.t2);
  }

  function onChip(e) {
    var b = e.target.closest('button.chip');
    if (!b || st.phase !== 'reply') return;
    var k = b.getAttribute('data-k'), i = +b.getAttribute('data-i'), s = st.sel, o = st.offers;
    if (k === 'h1') { s.h1 = s.h1 === o.l1[i] ? null : o.l1[i]; st.focus = 1; }
    else if (k === 'h2') { s.h2 = s.h2 === o.l2[i] ? null : o.l2[i]; st.focus = 2; }
    else {
      var t = o.tails[i];
      if (s.t1 === t) { s.t1 = null; st.focus = 1; }
      else if (s.t2 === t) { s.t2 = null; st.focus = 2; }
      else {
        var n = st.focus;
        if (s['t' + n] && !s['t' + (3 - n)]) n = 3 - n;
        s['t' + n] = t;
        if (n === 1 && !s.t2) st.focus = 2;
      }
    }
    if (st.focus === 1 && s.h1 && s.t1 && !(s.h2 && s.t2)) st.focus = 2;
    renderBuilder();
  }

  function judge(silent) {
    var v = st.verse, s = st.sel, F = v[3], faults = [];
    if (silent) {
      faults.push('You stood there with your mouth open until they started counting. Silence is the worst fault of all.');
    } else {
      if (s.h1.topic !== v[0]) faults.push('<b>' + esc(s.h1.x) + '</b> answers a verse they did not sing: ' + esc(TOPICS[v[0]].say) + '.');
      [[s.h1, s.t1, 'first'], [s.h2, s.t2, 'second']].forEach(function (L) {
        var b = lineBeats(L[0], L[1]);
        if (b !== BEATS) faults.push('Your ' + L[2] + ' line has ' + b + ' beats, not seven, and it limps' + (b > BEATS ? ' over the end of the tune.' : ' before the tune is done.'));
        var t = L[1];
        if (t.fam === 'TRAP') faults.push('<b>' + esc(t.w) + '</b> looks as though it rhymes on paper. Sung, it does not, and the lane hears it at once.');
        else if (t.fam !== F) faults.push('<b>' + esc(t.w) + '</b> does not rhyme with <i>' + esc(v[4][1]) + '</i> at all.');
        else if (wordUsed(t.w)) faults.push('<b>' + esc(t.w) + '</b> has been rhymed on already tonight. No word may be used twice.');
      });
    }
    var dt = st.t - st.tReply;
    var line = silent ? '' : cap(lineText(s.h1, s.t1)) + ', / ' + cap(lineText(s.h2, s.t2)) + '.';
    if (!silent) { useWord(s.t1.w); useWord(s.t2.w); }
    var swing;
    if (!faults.length) swing = -(0.2 + 0.18 * clamp(st.left / W.wait, 0, 1));
    else swing = silent ? 0.42 : 0.14 + 0.12 * faults.length;
    st.meter = clamp(st.meter + swing, -1, 1.2);
    st.log.push({ n: st.round, verse: v, line: line, faults: faults.length, silent: silent, secs: Math.round(dt) });
    st.flash = 1;
    if (faults.length) st.clack = 1.2;
    var react = (faults.length ? pick(st.R, FAULTY) : pick(st.R, CLEAN)).replace('%L', cap(W.leader));
    var html = faults.length
      ? '<b>A fault.</b> ' + faults.join(' ') + ' ' + esc(react)
      : '<b>A clean answer</b>, sung in ' + Math.round(dt) + ' seconds. ' + esc(react);
    if (!silent) {
      var p = document.createElement('p'); p.className = 'you';
      p.innerHTML = esc(cap(lineText(s.h1, s.t1))) + ',<br>' + esc(cap(lineText(s.h2, s.t2))) + '.';
      $('song').appendChild(p);
    }
    $('builder').style.display = 'none';
    st.phase = 'judged';
    setMsg(html);
    syncHud();
    clearTimeout(timer);
    if (st.meter >= 1) timer = setTimeout(function () { finish(false); }, 2600);
    else timer = setTimeout(startRound, 3800);
  }

  function finish(held) {
    st.phase = 'over';
    $('builder').style.display = 'none';
    var clean = st.log.filter(function (l) { return !l.faults && !l.silent; }).length;
    var vd = $('verdict');
    var parts = [];
    if (held) {
      parts.push('<p><b>' + esc(cap(W.leader)) + ' has run out of verses.</b> You held the Mari on the doorstep through ' + st.log.length +
        ' verses, and answered ' + clean + ' of them clean. By custom you have won the pwnco. By custom, too, you now open the door: the party troops in stamping the snow off their boots, the Mari chases ' +
        esc(W.house) + ' round the kitchen, and the cakes come down off the dresser.</p>');
      vd.className = 'verdict good';
    } else {
      parts.push('<p><b>The lane has had enough of you.</b> After ' + st.log.length + ' verses the crowd is so plainly on the Mari\u2019s side that ' + esc(W.house) +
        ' lifts the latch, and in she comes, snapping at everyone. You answered ' + clean + ' clean. Nobody minds much: this is how most nights ended anyway, with cakes, beer and a song by the fire.</p>');
      vd.className = 'verdict warn';
    }
    parts.push('<table class="tally"><tr><th>Verse</th><th>They sang about</th><th>Your answer</th><th>Time</th></tr>' +
      st.log.map(function (l) {
        return '<tr class="' + (l.faults || l.silent ? 'bad' : 'you') + '"><td>' + l.n + '</td><td>' + esc(SHORT[l.verse[0]]) +
          '</td><td>' + (l.silent ? '<i>silence</i>' : esc(l.line)) + (l.faults ? ' <span class="ft">' + l.faults + ' fault' + (l.faults > 1 ? 's' : '') + '</span>' : '') +
          '</td><td>' + (l.silent ? '&mdash;' : l.secs + ' s') + '</td></tr>';
      }).join('') + '</table>');
    vd.innerHTML = parts.join('');
    setMsg(held ? 'The door is open. Listen to them in the kitchen.' : 'The door is open, and the Mari is in.');
    st.open = 0;
    syncButtons(); syncHud();
  }

  /* ---------- the scene ---------- */
  var cv = $('scene'), g = cv.getContext('2d');
  var CW = 640, CH = 380;
  var flakes = [];
  for (var fi = 0; fi < 160; fi++) flakes.push([Math.random() * CW, Math.random() * CH, 0.4 + Math.random() * 1.6, Math.random() * 6]);
  var starsXY = [];
  for (var si = 0; si < 90; si++) starsXY.push([Math.random() * CW, Math.random() * 180, Math.random()]);

  function drawFigure(x, y, sc, hat, col, face) {
    g.save(); g.translate(x, y); g.scale(sc, sc);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(-22, 0); g.quadraticCurveTo(-24, -70, -14, -92); g.lineTo(14, -92); g.quadraticCurveTo(24, -70, 22, 0); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, -104, 13, 0, 7); g.fillStyle = face; g.fill();
    g.fillStyle = col;
    if (hat === 1) { g.fillRect(-16, -118, 32, 4); g.fillRect(-10, -136, 20, 18); }
    else if (hat === 2) { g.beginPath(); g.moveTo(-14, -112); g.lineTo(0, -140); g.lineTo(14, -112); g.fill(); }
    else if (hat === 3) { g.beginPath(); g.arc(0, -112, 14, Math.PI, 0); g.fill(); }
    g.restore();
  }

  function drawMari(x, y, jaw, sway) {
    g.save(); g.translate(x, y); g.rotate(sway * 0.05);
    // the sheet, with a man under it
    var sg = g.createLinearGradient(0, -150, 0, 0);
    sg.addColorStop(0, '#e9e6dc'); sg.addColorStop(1, '#a9a69c');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(-10, -150); g.bezierCurveTo(-40, -120, -46, -40, -50, 0);
    g.lineTo(50, 0); g.bezierCurveTo(46, -40, 40, -120, 10, -150); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 1.5;
    for (var k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(k * 6, -130); g.quadraticCurveTo(k * 14, -60, k * 20, 0); g.stroke(); }
    // ribbons from the back of the skull
    for (var r = 0; r < 9; r++) {
      g.strokeStyle = W.ribbons[r % 3]; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-6 + r, -160);
      var len = 60 + (r % 4) * 14;
      g.bezierCurveTo(-18 - r * 3, -130, -10 - r * 4 + Math.sin(st.t * 2 + r) * 6, -110, -22 - r * 3 + Math.sin(st.t * 1.6 + r) * 8, -160 + len);
      g.stroke();
    }
    // the skull: a long horse's head looking down at the door
    g.save(); g.translate(0, -160); g.rotate(-0.35);
    g.fillStyle = '#efe8d6';
    g.beginPath();
    g.moveTo(-14, -16); g.quadraticCurveTo(10, -26, 38, -18); g.quadraticCurveTo(76, -10, 92, -2);
    g.quadraticCurveTo(96, 4, 90, 6); g.lineTo(30, 6); g.quadraticCurveTo(-8, 12, -16, 2); g.closePath(); g.fill();
    // ears of the sheet / ribbons tied
    g.fillStyle = W.ribbons[0];
    g.beginPath(); g.moveTo(-6, -18); g.lineTo(-2, -36); g.lineTo(6, -20); g.fill();
    g.fillStyle = W.ribbons[1];
    g.beginPath(); g.moveTo(4, -21); g.lineTo(12, -38); g.lineTo(16, -21); g.fill();
    // the eye, a bottle bottom catching the lantern
    var eg = g.createRadialGradient(22, -10, 1, 22, -10, 9);
    eg.addColorStop(0, '#d8ffb8'); eg.addColorStop(0.4, '#5fae5a'); eg.addColorStop(1, '#173a1c');
    g.fillStyle = eg; g.beginPath(); g.arc(22, -10, 8, 0, 7); g.fill();
    g.fillStyle = 'rgba(30,20,10,0.5)';
    g.beginPath(); g.ellipse(86, -4, 3, 2, 0, 0, 7); g.fill();
    // upper teeth
    g.fillStyle = '#fffbe9';
    for (var tt = 0; tt < 6; tt++) g.fillRect(48 + tt * 7, 5, 4, 5);
    // the lower jaw, worked by a string from inside the sheet
    g.save(); g.translate(18, 6); g.rotate(jaw);
    g.fillStyle = '#e4dcc6';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(72, 0); g.quadraticCurveTo(76, 6, 68, 9); g.quadraticCurveTo(30, 14, 2, 12); g.closePath(); g.fill();
    g.fillStyle = '#fffbe9';
    for (tt = 0; tt < 6; tt++) g.fillRect(30 + tt * 7, -4, 4, 5);
    g.restore();
    g.restore();
    g.restore();
  }

  function render() {
    var w = CW, h = CH, t = st.t;
    g.clearRect(0, 0, w, h);
    // the sky
    var sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#05070f'); sky.addColorStop(0.6, '#0e1628'); sky.addColorStop(1, '#1a2236');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    if (W.weather.stars) {
      starsXY.forEach(function (s) { g.fillStyle = 'rgba(230,235,255,' + (0.3 + 0.5 * Math.abs(Math.sin(t * 0.7 + s[2] * 9))) + ')'; g.fillRect(s[0], s[1], 1.4, 1.4); });
    }
    // far hills and a cottage roof across the lane
    g.fillStyle = '#121a2a';
    g.beginPath(); g.moveTo(0, 210); g.quadraticCurveTo(160, 170, 320, 196); g.quadraticCurveTo(480, 220, 640, 180); g.lineTo(640, 260); g.lineTo(0, 260); g.fill();
    g.fillStyle = '#1b2030';
    g.beginPath(); g.moveTo(400, 230); g.lineTo(470, 190); g.lineTo(560, 230); g.closePath(); g.fill();
    g.fillRect(410, 228, 140, 40);
    g.fillStyle = 'rgba(255,196,110,0.55)'; g.fillRect(440, 240, 14, 14); g.fillRect(506, 240, 14, 14);
    // the lane, white with snow
    var lane = g.createLinearGradient(0, 250, 0, h);
    lane.addColorStop(0, '#5a6478'); lane.addColorStop(1, '#8a93a6');
    g.fillStyle = lane; g.fillRect(0, 252, w, h - 252);
    // the lantern's glow
    var lx = 200 + Math.sin(t * 1.3) * 3, ly = 220;
    var lg = g.createRadialGradient(lx, ly, 4, lx, ly, 260);
    lg.addColorStop(0, 'rgba(255,190,100,0.40)'); lg.addColorStop(1, 'rgba(255,190,100,0)');
    g.fillStyle = lg; g.fillRect(0, 0, w, h);
    // the party
    var face = '#d9a074', col = '#191512';
    var spots = [[120, 345, 0.95, 1], [262, 338, 0.9, 2], [420, 348, 1.0, 3], [500, 336, 0.85, 1], [560, 350, 0.95, 2], [80, 330, 0.8, 3]];
    for (var i = 0; i < W.party - 1 && i < spots.length; i++) {
      var sp = spots[i], bob = Math.sin(t * 2 + i) * (st.phase === 'singing' ? 2.5 : 0.8);
      drawFigure(sp[0], sp[1] + bob, sp[2], sp[3], col, i === 0 ? '#e7b080' : face);
    }
    // the leader's lantern on its pole
    g.strokeStyle = '#2a2018'; g.lineWidth = 3; g.beginPath(); g.moveTo(150, 330); g.lineTo(lx, ly + 10); g.stroke();
    g.fillStyle = '#ffd27a'; g.fillRect(lx - 6, ly - 8, 12, 16);
    g.strokeStyle = '#3a2a1a'; g.strokeRect(lx - 6, ly - 8, 12, 16);
    // the Mari herself, in the middle, nearest the door
    var jaw;
    if (st.phase === 'singing') jaw = 0.18 + 0.18 * Math.abs(Math.sin(t * 9));
    else if (st.clack > 0) jaw = 0.42 * Math.abs(Math.sin(st.clack * 14));
    else if (st.phase === 'reply') jaw = 0.06 + 0.04 * Math.sin(t * 1.5);
    else jaw = 0.04;
    var lean = st.phase === 'over' ? 0 : st.meter;
    drawMari(330 + lean * 30, 372 - Math.max(0, lean) * 8, jaw, Math.sin(t * 1.7) + (st.clack > 0 ? 2 : 0));
    // snow
    if (W.weather.snow > 0) {
      var n = Math.round(flakes.length * W.weather.snow);
      g.fillStyle = 'rgba(240,244,255,0.85)';
      for (i = 0; i < n; i++) { var f = flakes[i]; g.beginPath(); g.arc(f[0], f[1], f[2], 0, 7); g.fill(); }
    }
    // the doorway you are looking out of: posts, lintel, and the closed lower half of the door
    var open = st.phase === 'over' ? clamp(st.open || 0, 0, 1) : 0;
    g.fillStyle = '#20140c';
    g.fillRect(0, 0, 46, h); g.fillRect(w - 46, 0, 46, h); g.fillRect(0, 0, w, 30);
    var dw = (w - 92) * (1 - open);
    var dg = g.createLinearGradient(0, 300, 0, h);
    dg.addColorStop(0, '#4a3020'); dg.addColorStop(1, '#2a1a10');
    g.fillStyle = dg; g.fillRect(46, 300, dw, h - 300);
    if (dw > 4) {
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 2;
      for (var pl = 46 + 50; pl < 46 + dw; pl += 62) { g.beginPath(); g.moveTo(pl, 302); g.lineTo(pl, h); g.stroke(); }
      g.fillStyle = '#5a3c26'; g.fillRect(46, 296, dw, 8);
      g.fillStyle = '#8a8a8a'; if (dw > 120) g.fillRect(46 + dw - 40, 330, 18, 6);
    }
    // the firelight behind you on the frame
    var fl = 0.12 + 0.04 * Math.sin(t * 7) + 0.03 * Math.sin(t * 13);
    g.fillStyle = 'rgba(255,140,60,' + fl + ')'; g.fillRect(0, 0, 46, h); g.fillRect(w - 46, 0, 46, h);
    // which way the lane is leaning
    var mx = 70, mw = w - 140, my = 42;
    g.fillStyle = 'rgba(8,10,16,0.65)'; g.fillRect(mx - 6, my - 14, mw + 12, 30);
    g.fillStyle = 'rgba(200,210,230,0.8)'; g.font = '10px ui-monospace,Menlo,monospace';
    g.textAlign = 'left'; g.fillText('THE HOUSE', mx, my - 3); g.textAlign = 'right'; g.fillText('THE LANE', mx + mw, my - 3);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(mx, my + 2, mw, 6);
    var cx = mx + mw / 2, px = cx + clamp(st.meter, -1, 1) * mw / 2;
    g.fillStyle = st.meter > 0 ? '#ff8a6a' : '#ffd56a';
    g.fillRect(Math.min(cx, px), my + 2, Math.abs(px - cx), 6);
    g.fillStyle = '#fff'; g.fillRect(cx - 1, my, 2, 10);
    if (st.flash > 0) { g.fillStyle = 'rgba(255,255,255,' + (st.flash * 0.12) + ')'; g.fillRect(0, 0, w, h); }
  }

  /* ---------- the clock ---------- */
  var last = 0;
  function frame(ts) {
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts;
    st.t += dt;
    if (st.clack > 0) st.clack = Math.max(0, st.clack - dt);
    if (st.flash > 0) st.flash = Math.max(0, st.flash - dt * 2);
    if (st.phase === 'over') st.open = (st.open || 0) + dt * 0.4;
    flakes.forEach(function (f) {
      f[1] += (20 + f[2] * 24) * dt; f[0] += Math.sin(st.t + f[3]) * 10 * dt;
      if (f[1] > CH) { f[1] = -4; f[0] = Math.random() * CW; }
    });
    if (st.phase === 'singing') {
      var due = Math.floor((st.t - st.tSing) / 1.7);
      while (st.shown < 4 && st.shown <= due) { showLine(st.shown); st.shown++; }
      if (st.shown >= 4 && st.t - st.tSing > 4 * 1.7 + 0.6) beginReply();
    } else if (st.phase === 'reply') {
      st.left = W.wait - (st.t - st.tReply);
      if (st.left <= 0) { st.left = 0; judge(true); }
      syncClock();
    }
    render();
    requestAnimationFrame(frame);
  }

  /* ---------- the page ---------- */
  function setMsg(h) { $('msg').innerHTML = h; }
  function syncClock() {
    var f = clamp(st.left / W.wait, 0, 1);
    $('clockBar').style.width = (f * 100) + '%';
    $('clockBar').className = f < 0.25 ? 'low' : '';
    $('hTime').textContent = st.phase === 'reply' ? Math.ceil(st.left) + ' s' : '\u2014';
  }
  function syncHud() {
    $('hVerse').textContent = st.round ? st.round + ' of ' + W.rounds : '\u2014';
    var clean = st.log.filter(function (l) { return !l.faults && !l.silent; }).length;
    $('hClean').textContent = st.log.length ? clean + ' of ' + st.log.length : '\u2014';
    var m = st.meter;
    $('hLane').textContent = m < -0.4 ? 'with you' : m < -0.05 ? 'leaning your way' : m < 0.3 ? 'undecided' : m < 0.7 ? 'for the Mari' : 'about to push';
    $('hLaneBox').className = m >= 0.3 ? 'hot' : m < -0.05 ? 'lit' : '';
    syncClock();
  }
  function syncButtons() {
    $('bStart').style.display = st.phase === 'ready' ? '' : 'none';
    $('bAgain').style.display = st.phase === 'over' ? '' : 'none';
  }

  function load() {
    clearTimeout(timer);
    var d = dateFor(dayOffset);
    W = build(seedFor(d));
    st = fresh();
    var dl = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    $('dayOut').textContent = (dayOffset === 0 ? 'Today, ' : '') + dl;
    $('pWho').textContent = 'Christmas week, ' + W.year;
    $('pName').textContent = 'The Mari Lwyd at ' + W.place;
    $('pBlurb').innerHTML = esc(W.blurb) + ' <b>Behind you in the kitchen: ' + esc(W.house) + ', the fire, and the cakes.</b>';
    $('facts').innerHTML = [
      ['The leader', cap(W.leader) + ' ' + W.leaderNote + '. He knows ' + W.rounds + ' verses and will give you about ' + W.wait + ' seconds to answer each.'],
      ['The party', W.party + ' of them with the Mari: the leader with the lantern, Punch, Judy with her broom, and the man under the sheet working the jaw.'],
      ['The weather', cap(W.weather.name) + '.'],
      ['The rules', 'Both your lines rhyme on their last line. Seven beats a line. The first line answers what they sang. No rhyme word twice in one night.']
    ].map(function (f) { return '<div class="crew"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }).join('');
    $('verdict').innerHTML = ''; $('verdict').className = 'verdict';
    $('song').innerHTML = '<p class="ph">There is singing coming up the lane, and a lantern. Somebody is knocking on the half-door with a stick.</p>';
    $('builder').style.display = 'none';
    setMsg('The Mari Lwyd is outside. When you are ready, open the top half of the door and let them sing.');
    syncButtons(); syncHud();
  }

  $('bStart').addEventListener('click', function () {
    if (st.phase !== 'ready') return;
    syncButtons();
    startRound();
    syncButtons();
  });
  $('bAgain').addEventListener('click', function () { clearTimeout(timer); st = fresh(); $('verdict').innerHTML = ''; $('verdict').className = 'verdict'; $('song').innerHTML = ''; setMsg('They go back down the path, turn round and come up again, knocking. Same leader, same verses, a fresh start.'); syncButtons(); syncHud(); });
  $('bSing').addEventListener('click', function () {
    var s = st.sel;
    if (st.phase !== 'reply' || !(s.h1 && s.t1 && s.h2 && s.t2)) return;
    judge(false);
  });
  $('bClear').addEventListener('click', function () {
    if (st.phase !== 'reply') return;
    st.sel = { h1: null, t1: null, h2: null, t2: null }; st.focus = 1; renderBuilder();
  });
  $('builder').addEventListener('click', onChip);
  $('line1').addEventListener('click', function () { if (st.phase === 'reply') { st.focus = 1; renderBuilder(); } });
  $('line2').addEventListener('click', function () { if (st.phase === 'reply') { st.focus = 2; renderBuilder(); } });
  $('btnDayPrev').addEventListener('click', function () { dayOffset--; load(); });
  $('btnDayToday').addEventListener('click', function () { dayOffset = 0; load(); });
  $('btnDayNext').addEventListener('click', function () { dayOffset++; load(); });

  load();
  requestAnimationFrame(frame);
})();
