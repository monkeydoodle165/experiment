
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
