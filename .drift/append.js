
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
