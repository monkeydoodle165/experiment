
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
