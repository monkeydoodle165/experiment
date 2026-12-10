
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
