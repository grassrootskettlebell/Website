/* Home page: next competitions and league leaders */
(function () {
  var G = window.GKL, el = G.el;
  G.data().then(function (d) {
    var today = new Date().toISOString().slice(0, 10);
    var next = d.competitions.filter(function (c) { return c.date >= today && c.status !== 'Cancelled'; }).slice(0, 3);
    var box = document.getElementById('next'); box.innerHTML = '';
    if (!next.length) box.appendChild(el('p', null, 'New dates are on their way. Check back soon, or follow us on Facebook.'));
    else box.appendChild(G.compList(next));
    var seasons = Object.keys(d.table || {}).sort().reverse(), lb = document.getElementById('leaders'); lb.innerHTML = '';
    var t = seasons.length ? d.table[seasons[0]] : null;
    if (!t || !(t.female.length || t.male.length)) { lb.appendChild(el('p', null, 'The table starts with the season’s first results.')); return; }
    lb.appendChild(el('p', 'muted', seasons[0] + ' season, top 3'));
    var g = el('div', 'grid');
    [['Women', t.female], ['Men', t.male], ['Clubs', t.clubs]].forEach(function (x) {
      if (!x[1].length) return;
      var box = el('div'); box.appendChild(el('h3', null, x[0]));
      box.appendChild(x[0] === 'Clubs' ? G.leagueTable(x[1].slice(0, 3), true) : G.leagueTable(x[1].slice(0, 3)));
      g.appendChild(box);
    });
    lb.appendChild(g);
  }).catch(function () { G.failed(document.getElementById('next')); document.getElementById('leaders').innerHTML = ''; });
})();
